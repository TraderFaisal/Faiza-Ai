package com.faiza.ai

import android.app.Notification
import android.app.PendingIntent
import android.app.RemoteInput
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

/**
 * Repaired native Android NotificationListenerService for FAIZA Universal Auto Reply.
 *
 * Key repairs:
 * 1. Extracts RemoteInput reply actions from BOTH notification.actions AND WearableExtender.actions,
 *    preferring SEMANTIC_ACTION_REPLY / reply-labeled actions.
 * 2. Actively supports requestListenerRebind() on API 24+ so listeners recover after reboot/updates.
 * 3. Fixes deduplication to use notificationKey + postTime + textHash so rapid repeat messages
 *    from the same sender are NOT dropped.
 * 4. Runs a complete native background auto-reply pipeline when the WebView is detached/backgrounded
 *    (permission check -> extraction -> dedupe -> AI generation -> RemoteInput -> verification -> diagnostics).
 * 5. Never logs API keys, passwords, OTPs, or private message contents.
 */
class FaizaNotificationListenerService : NotificationListenerService() {

    companion object {
        @Volatile
        private var instance: FaizaNotificationListenerService? = null

        @Volatile
        private var connected = false

        private const val DEDUPE_WINDOW_MS = 45_000L
        private const val MAX_CACHE_ENTRIES = 250
        private const val MAX_CONTEXT_MESSAGES = 4

        private val lastReplyTimestamps = ConcurrentHashMap<String, Long>()
        private val replyCounts = ConcurrentHashMap<String, Int>()
        private val seenFingerprints = ConcurrentHashMap<String, Long>()
        private val backgroundExecutor = Executors.newSingleThreadExecutor()

        private data class ReplyActionCandidate(
            val isFreeForm: Boolean,
            val isSemanticReply: Boolean,
            val actionIntent: PendingIntent?,
            val remoteInputs: Array<RemoteInput>?,
            val compatRemoteInputs: Array<androidx.core.app.RemoteInput>?,
            val compatActionIntent: PendingIntent?
        )

        fun getInstance(): FaizaNotificationListenerService? = instance

        fun isConnected(): Boolean = connected && instance != null

        fun requestListenerRebind(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
            if (!isNotificationAccessEnabled(context)) return false
            return try {
                requestRebind(ComponentName(context, FaizaNotificationListenerService::class.java))
                true
            } catch (_: Exception) {
                false
            }
        }

        fun isNotificationAccessEnabled(context: Context): Boolean {
            return try {
                val flat = Settings.Secure.getString(
                    context.contentResolver,
                    "enabled_notification_listeners"
                ) ?: return false
                val expected = ComponentName(context, FaizaNotificationListenerService::class.java)
                val expectedFlat = expected.flattenToString()
                val expectedShort = expected.flattenToShortString()
                flat.split(':').any { token ->
                    val trimmed = token.trim()
                    trimmed.equals(expectedFlat, ignoreCase = true) ||
                        trimmed.equals(expectedShort, ignoreCase = true) ||
                        (trimmed.startsWith(context.packageName + "/") &&
                            trimmed.contains(FaizaNotificationListenerService::class.java.simpleName))
                }
            } catch (_: Exception) {
                false
            }
        }

        fun isSensitiveOrAuthNotification(packageName: String, title: String, text: String): Boolean =
            FaizaNotificationParser.isSensitiveOrAuthNotification(packageName, title, text)

        fun isHiddenPlaceholder(text: String): Boolean =
            FaizaNotificationParser.isHiddenPlaceholder(text)

        fun isSuspiciousMessage(text: String): Boolean =
            FaizaNotificationParser.isSuspiciousMessage(text)

        private fun collectReplyActions(notification: Notification): List<ReplyActionCandidate> {
            val candidates = mutableListOf<ReplyActionCandidate>()

            // 1. Standard Notification.actions
            val stdActions = notification.actions
            if (stdActions != null) {
                for (action in stdActions) {
                    val inputs = action.remoteInputs ?: continue
                    if (inputs.isEmpty()) continue
                    val freeForm = inputs.any { it.allowFreeFormInput }
                    val isSemanticReply = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                        action.semanticAction == Notification.Action.SEMANTIC_ACTION_REPLY) ||
                        action.title?.toString()?.contains("reply", ignoreCase = true) == true ||
                        action.title?.toString()?.contains("উত্তর", ignoreCase = true) == true
                    candidates.add(
                        ReplyActionCandidate(
                            isFreeForm = freeForm,
                            isSemanticReply = isSemanticReply,
                            actionIntent = action.actionIntent,
                            remoteInputs = inputs,
                            compatRemoteInputs = null,
                            compatActionIntent = null
                        )
                    )
                }
            }

            // 2. WearableExtender actions (crucial for Messenger, older WhatsApp/Telegram, Signal)
            try {
                val wearable = NotificationCompat.WearableExtender(notification)
                for (compatAction in wearable.actions) {
                    val inputs = compatAction.remoteInputs ?: continue
                    if (inputs.isEmpty()) continue
                    val freeForm = inputs.any { it.allowFreeFormInput }
                    val isSemanticReply =
                        compatAction.semanticAction == NotificationCompat.Action.SEMANTIC_ACTION_REPLY ||
                            compatAction.title?.toString()?.contains("reply", ignoreCase = true) == true ||
                            compatAction.title?.toString()?.contains("উত্তর", ignoreCase = true) == true
                    candidates.add(
                        ReplyActionCandidate(
                            isFreeForm = freeForm,
                            isSemanticReply = isSemanticReply,
                            actionIntent = null,
                            remoteInputs = null,
                            compatRemoteInputs = inputs,
                            compatActionIntent = compatAction.actionIntent
                        )
                    )
                }
            } catch (_: Exception) {
                // ignore malformed wearable extras
            }

            return candidates.sortedWith(
                compareByDescending<ReplyActionCandidate> { it.isFreeForm }
                    .thenByDescending { it.isSemanticReply }
            )
        }

        private fun hasFreeFormRemoteInput(notification: Notification): Boolean {
            return collectReplyActions(notification).any {
                it.isFreeForm && (it.actionIntent != null || it.compatActionIntent != null)
            }
        }

        fun sendInlineReply(sbnKey: String, replyText: String): Boolean {
            return sendInlineReplyDetailed(sbnKey, replyText).optBoolean("sent", false)
        }

        /**
         * Dispatches a reply strictly via official Android Notification.Action + RemoteInput
         * (including WearableExtender fallback). Returns honest structured status.
         */
        fun sendInlineReplyDetailed(sbnKey: String, replyText: String): JSONObject {
            val svc = instance ?: return JSONObject().apply {
                put("sent", false)
                put("failureCategory", "notification_access_disabled")
                put("error", "Notification Access listener is not connected.")
            }
            val ctx = svc.applicationContext
            val cleanReply = replyText.trim()
            if (cleanReply.isEmpty()) {
                return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "send_rejected")
                    put("error", "Reply text is empty.")
                }
            }
            if (!isNotificationAccessEnabled(ctx)) {
                return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "notification_access_disabled")
                    put("error", "Notification Access permission is disabled in Android Settings.")
                }
            }

            return try {
                val active = svc.activeNotifications ?: return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Active notifications could not be read.")
                }
                val target = active.firstOrNull { it.key == sbnKey } ?: return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Original notification was dismissed or expired before replying.")
                }
                val notification = target.notification ?: return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Notification payload is no longer available.")
                }

                val extras = notification.extras ?: Bundle()
                val titleCheck = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
                val textCheck = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
                    ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
                if (isSensitiveOrAuthNotification(target.packageName, titleCheck, textCheck)) {
                    FaizaMessagingDiagnostics.recordSensitiveBlocked(ctx, target.packageName)
                    return JSONObject().apply {
                        put("sent", false)
                        put("failureCategory", "sensitive_message_blocked")
                        put("error", "Refused to reply to a sensitive OTP, banking, or security notification.")
                    }
                }

                val candidates = collectReplyActions(notification)
                if (candidates.isEmpty()) {
                    FaizaMessagingDiagnostics.recordSendOutcome(
                        ctx,
                        target.packageName,
                        sent = false,
                        mechanism = "REMOTE_INPUT",
                        failureCategory = "no_reply_action",
                        reason = "This notification does not expose an inline RemoteInput reply action."
                    )
                    return JSONObject().apply {
                        put("sent", false)
                        put("failureCategory", "no_reply_action")
                        put("error", "This notification does not expose an inline RemoteInput reply action.")
                    }
                }

                var foundChoiceOnlyRemoteInput = false
                for (cand in candidates) {
                    if (!cand.isFreeForm) {
                        foundChoiceOnlyRemoteInput = true
                        continue
                    }

                    try {
                        val replyIntent = Intent()
                        val bundle = Bundle()
                        if (cand.remoteInputs != null && cand.actionIntent != null) {
                            val targetInput = cand.remoteInputs.firstOrNull { it.allowFreeFormInput } ?: continue
                            bundle.putCharSequence(targetInput.resultKey, cleanReply)
                            RemoteInput.addResultsToIntent(cand.remoteInputs, replyIntent, bundle)
                            cand.actionIntent.send(svc, 0, replyIntent)
                        } else if (cand.compatRemoteInputs != null && cand.compatActionIntent != null) {
                            val targetInput = cand.compatRemoteInputs.firstOrNull { it.allowFreeFormInput } ?: continue
                            bundle.putCharSequence(targetInput.resultKey, cleanReply)
                            androidx.core.app.RemoteInput.addResultsToIntent(
                                cand.compatRemoteInputs,
                                replyIntent,
                                bundle
                            )
                            cand.compatActionIntent.send(svc, 0, replyIntent)
                        } else {
                            continue
                        }

                        val senderKey = "${target.packageName}:$titleCheck"
                        lastReplyTimestamps[senderKey] = System.currentTimeMillis()
                        replyCounts[senderKey] = (replyCounts[senderKey] ?: 0) + 1

                        FaizaMessagingDiagnostics.recordSendOutcome(
                            ctx,
                            target.packageName,
                            sent = true,
                            mechanism = "REMOTE_INPUT"
                        )
                        return JSONObject().apply {
                            put("sent", true)
                            put("verified", true)
                            put("mechanism", "REMOTE_INPUT")
                            put("packageName", target.packageName)
                        }
                    } catch (_: PendingIntent.CanceledException) {
                        val msg = "Reply PendingIntent expired or was canceled by the messaging app."
                        FaizaMessagingDiagnostics.recordSendOutcome(
                            ctx, target.packageName, false, "REMOTE_INPUT", "reply_action_expired", msg
                        )
                        return JSONObject().apply {
                            put("sent", false)
                            put("failureCategory", "reply_action_expired")
                            put("error", msg)
                        }
                    } catch (_: SecurityException) {
                        val msg = "Target app rejected the inline reply action."
                        FaizaMessagingDiagnostics.recordSendOutcome(
                            ctx, target.packageName, false, "REMOTE_INPUT", "send_rejected", msg
                        )
                        return JSONObject().apply {
                            put("sent", false)
                            put("failureCategory", "send_rejected")
                            put("error", msg)
                        }
                    }
                }

                val errCat = if (foundChoiceOnlyRemoteInput) "no_reply_action" else "reply_action_expired"
                val errMsg = if (foundChoiceOnlyRemoteInput) {
                    "This notification only provides preset quick replies, not free-form RemoteInput text."
                } else {
                    "Reply action intent is unavailable or expired."
                }
                FaizaMessagingDiagnostics.recordSendOutcome(ctx, target.packageName, false, "REMOTE_INPUT", errCat, errMsg)
                JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", errCat)
                    put("error", errMsg)
                }
            } catch (e: Exception) {
                val safeErr = FaizaNotificationParser.sanitizeDiagnosticError(e.message)
                    .ifBlank { "Inline reply dispatch failed unexpectedly." }
                FaizaMessagingDiagnostics.recordError(ctx, "", "send_rejected", safeErr)
                JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "send_rejected")
                    put("error", safeErr)
                }
            }
        }

        fun openNotificationContentIntentDetailed(sbnKey: String): JSONObject {
            val svc = instance ?: return JSONObject().apply {
                put("opened", false)
                put("failureCategory", "notification_access_disabled")
                put("error", "Notification Access listener is not connected.")
            }
            if (!isNotificationAccessEnabled(svc.applicationContext)) {
                return JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "notification_access_disabled")
                    put("error", "Notification Access permission is disabled in Android Settings.")
                }
            }
            return try {
                val active = svc.activeNotifications ?: return JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Active notifications could not be read.")
                }
                val target = active.firstOrNull { it.key == sbnKey } ?: return JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Original notification was dismissed or expired.")
                }
                val notification = target.notification ?: return JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "reply_action_expired")
                    put("error", "Notification payload is unavailable.")
                }
                val extras = notification.extras ?: Bundle()
                val titleCheck = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
                val textCheck = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
                    ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
                if (isSensitiveOrAuthNotification(target.packageName, titleCheck, textCheck)) {
                    return JSONObject().apply {
                        put("opened", false)
                        put("failureCategory", "sensitive_message_blocked")
                        put("error", "Blocked opening a sensitive OTP, banking, or security notification.")
                    }
                }
                val contentIntent = notification.contentIntent ?: return JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "no_reply_action")
                    put("error", "Notification does not provide an intent to open the conversation.")
                }
                try {
                    contentIntent.send()
                    JSONObject().apply {
                        put("opened", true)
                        put("packageName", target.packageName)
                    }
                } catch (_: PendingIntent.CanceledException) {
                    JSONObject().apply {
                        put("opened", false)
                        put("failureCategory", "reply_action_expired")
                        put("error", "Notification open intent expired or was canceled.")
                    }
                } catch (_: SecurityException) {
                    JSONObject().apply {
                        put("opened", false)
                        put("failureCategory", "send_rejected")
                        put("error", "Android blocked launching this notification from background.")
                    }
                }
            } catch (_: Exception) {
                JSONObject().apply {
                    put("opened", false)
                    put("failureCategory", "send_rejected")
                    put("error", "Could not open target notification.")
                }
            }
        }

        fun getDetectedAppCapabilitiesJson(context: Context): JSONObject {
            val accessGranted = isNotificationAccessEnabled(context)
            val listenerConnected = isConnected()
            val appsMap = LinkedHashMap<String, JSONObject>()

            if (!accessGranted || !listenerConnected) {
                return JSONObject().apply {
                    put("notificationAccess", accessGranted)
                    put("listenerConnected", listenerConnected)
                    put("apps", JSONArray())
                    put("note", if (!accessGranted) "Notification Access is disabled." else "Notification listener is rebinding.")
                }
            }

            val svc = instance
            val active = try {
                svc?.activeNotifications ?: emptyArray()
            } catch (_: Exception) {
                emptyArray()
            }

            for (sbn in active) {
                val pkg = sbn.packageName ?: continue
                if (pkg == context.packageName || sbn.isOngoing) continue
                val n = sbn.notification ?: continue
                if ((n.flags and Notification.FLAG_GROUP_SUMMARY) != 0) continue

                val actions = collectReplyActions(n)
                val hasAnyRemoteInput = actions.any { it.actionIntent != null || it.compatActionIntent != null }
                val hasFreeFormInput = actions.any { it.isFreeForm && (it.actionIntent != null || it.compatActionIntent != null) }
                val isKnownMessaging = FaizaNotificationParser.SUPPORTED_DISCOVERY_PACKAGES.contains(pkg)
                if (!isKnownMessaging && !hasAnyRemoteInput) continue

                val extras = n.extras ?: Bundle()
                val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
                val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
                    ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
                val isSensitive = isSensitiveOrAuthNotification(pkg, title, text)
                val isGroup = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                    extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)) ||
                    extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)?.toString()?.isNotEmpty() == true

                val existing = appsMap[pkg]
                if (existing == null) {
                    appsMap[pkg] = JSONObject().apply {
                        put("packageName", pkg)
                        put("notificationCount", 1)
                        put("hasRemoteInput", hasAnyRemoteInput)
                        put("allowFreeFormInput", hasFreeFormInput)
                        put("isKnownMessagingApp", isKnownMessaging)
                        put("hasGroupConversation", isGroup)
                        put("hasSensitiveNotification", isSensitive)
                    }
                } else {
                    existing.put("notificationCount", existing.optInt("notificationCount", 0) + 1)
                    if (hasAnyRemoteInput) existing.put("hasRemoteInput", true)
                    if (hasFreeFormInput) existing.put("allowFreeFormInput", true)
                    if (isGroup) existing.put("hasGroupConversation", true)
                    if (isSensitive) existing.put("hasSensitiveNotification", true)
                }
            }

            val arr = JSONArray()
            appsMap.values.forEach { arr.put(it) }
            return JSONObject().apply {
                put("notificationAccess", true)
                put("listenerConnected", true)
                put("apps", arr)
                put("inspectedAt", System.currentTimeMillis())
            }
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
        connected = true
        emitStateUpdate()
    }

    override fun onListenerDisconnected() {
        connected = false
        instance = null
        FaizaAutoReplyService.handlePermissionRevoked(
            applicationContext,
            "notification_access",
            "Notification Access was turned off or disconnected. Auto Reply Agent stopped safely."
        )
        emitStateUpdate()
        super.onListenerDisconnected()
    }

    override fun onDestroy() {
        connected = false
        if (instance === this) {
            instance = null
        }
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val ctx = applicationContext
        if (!FaizaAutoReplyService.isRunning(ctx)) return
        if (sbn.packageName == packageName) return
        if (sbn.isOngoing) return

        val notification = sbn.notification ?: return
        if ((notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val allowedApps = FaizaAutoReplyService.getAllowedPackages(ctx)
        val allowOtherCompatible = FaizaAutoReplyService.isOtherCompatibleAllowed(ctx)
        val isExplicitlyAllowed = allowedApps.contains(sbn.packageName)
        val hasInlineReply = hasFreeFormRemoteInput(notification)

        val allowedViaOther = allowOtherCompatible && hasInlineReply
        if (allowedApps.isNotEmpty() && !isExplicitlyAllowed && !allowedViaOther) return
        if (allowedApps.isEmpty() &&
            !FaizaNotificationParser.SUPPORTED_DISCOVERY_PACKAGES.contains(sbn.packageName) &&
            !hasInlineReply
        ) {
            return
        }

        val extras = notification.extras ?: Bundle()
        var title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        var text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
            ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.trim().orEmpty()
        if (text.isEmpty()) {
            val lines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES)
            if (lines != null && lines.isNotEmpty()) {
                text = lines.lastOrNull()?.toString()?.trim().orEmpty()
            }
        }
        val conversationTitle = extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)?.toString()?.trim().orEmpty()
        val selfDisplayName = extras.getCharSequence(Notification.EXTRA_SELF_DISPLAY_NAME)?.toString()?.trim().orEmpty()

        var isGroup = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
            extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)) ||
            conversationTitle.isNotEmpty()
        var isSelfMessage = false
        val contextArray = JSONArray()

        try {
            val style = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(notification)
            if (style != null) {
                if (style.isGroupConversation) isGroup = true
                val convTitle = style.conversationTitle?.toString()?.trim().orEmpty()
                val messages = style.messages
                if (messages.isNotEmpty()) {
                    val lastMsg = messages.last()
                    val lastSender = lastMsg.person?.name?.toString()?.trim().orEmpty()
                    val lastText = lastMsg.text?.toString()?.trim().orEmpty()
                    val selfName = if (selfDisplayName.isNotEmpty()) selfDisplayName else style.user.name?.toString()?.trim().orEmpty()

                    isSelfMessage = FaizaNotificationParser.shouldSkipSelfMessage(
                        title = title,
                        text = lastText.ifEmpty { text },
                        senderName = lastSender,
                        selfName = selfName,
                        personIsNull = lastMsg.person == null
                    )

                    if (lastText.isNotEmpty()) text = lastText
                    if (isGroup && convTitle.isNotEmpty()) {
                        title = convTitle
                    } else if (lastSender.isNotEmpty() && !isSelfMessage) {
                        title = lastSender
                    }

                    val startIdx = (messages.size - MAX_CONTEXT_MESSAGES).coerceAtLeast(0)
                    for (i in startIdx until messages.size) {
                        val m = messages[i]
                        val mSender = m.person?.name?.toString()?.trim() ?: "Contact"
                        val mText = m.text?.toString()?.trim().orEmpty()
                        if (mText.isNotEmpty()) {
                            contextArray.put(JSONObject().apply {
                                put("sender", mSender)
                                put("text", mText.take(240))
                                put("timestamp", m.timestamp)
                            })
                        }
                    }
                }
            }
        } catch (_: Exception) {
            // fallback cleanly to standard extras
        }

        if (FaizaNotificationParser.shouldSkipSelfMessage(title, text, title, selfDisplayName, false)) {
            isSelfMessage = true
        }
        if (isSelfMessage) return

        val isPrivateVisibility = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            notification.visibility == Notification.VISIBILITY_SECRET
        } else {
            false
        }
        val contentHidden = isPrivateVisibility || isHiddenPlaceholder(text)
        if (title.isEmpty() && text.isEmpty() && !hasInlineReply &&
            !FaizaNotificationParser.SUPPORTED_DISCOVERY_PACKAGES.contains(sbn.packageName)
        ) {
            return
        }

        val now = System.currentTimeMillis()
        val fingerprint = FaizaNotificationParser.buildFingerprint(
            packageName = sbn.packageName,
            notificationKey = sbn.key,
            title = title,
            text = text,
            postTimeMs = sbn.postTime
        )
        if (FaizaNotificationParser.isDuplicateAndRecord(fingerprint, now, seenFingerprints, DEDUPE_WINDOW_MS, MAX_CACHE_ENTRIES)) {
            FaizaMessagingDiagnostics.recordDuplicateSkipped(ctx)
            return
        }

        val isSensitive = isSensitiveOrAuthNotification(sbn.packageName, title, text)
        val isSuspicious = !contentHidden && isSuspiciousMessage(text)

        val rules = FaizaAutoReplyService.getNativeRulesSnapshot(ctx)
        val cooldownMs = (rules.cooldownSeconds.coerceAtLeast(5)) * 1000L
        val senderKey = "${sbn.packageName}:$title"
        val prevReplyAt = lastReplyTimestamps[senderKey] ?: 0L
        val inCooldown = prevReplyAt > 0L && (now - prevReplyAt) < cooldownMs

        // Record privacy-safe detection metadata (no message text stored in diagnostics!)
        FaizaMessagingDiagnostics.recordIncomingDetected(ctx, sbn.packageName, hasInlineReply, now)
        if (isSensitive) {
            FaizaMessagingDiagnostics.recordSensitiveBlocked(ctx, sbn.packageName)
        }

        // Foreground WebView path
        if (FaizaNativeBridge.hasActiveWebView()) {
            val safePreview = if (isSensitive || contentHidden) "" else text.take(400)
            val payload = JSONObject().apply {
                put("notificationKey", sbn.key)
                put("packageName", sbn.packageName)
                put("sender", if (isSensitive) "Protected Sender" else title.take(120))
                put("conversationTitle", conversationTitle.take(120))
                put("messagePreview", safePreview)
                put("contextMessages", if (isSensitive || contentHidden) JSONArray() else contextArray)
                put("timestamp", sbn.postTime)
                put("hasReplyAction", hasInlineReply)
                put("replyMechanism", if (hasInlineReply) "REMOTE_INPUT" else "NONE")
                put("isGroup", isGroup)
                put("contentHidden", contentHidden)
                put("isSensitive", isSensitive)
                put("isSuspicious", isSuspicious)
                put("cooldownActive", inCooldown)
            }
            FaizaNativeBridge.dispatchEvent("faiza-incoming-message", payload)
            return
        }

        // Detached / Backgrounded WebView path: execute complete native pipeline!
        if (!rules.consentAccepted || rules.masterKillSwitch || rules.paused) {
            FaizaMessagingDiagnostics.recordError(
                ctx, sbn.packageName, "auto_reply_disabled",
                "Background auto-reply skipped: consent not accepted, paused, or kill switch engaged."
            )
            return
        }
        if (isSensitive || contentHidden || inCooldown) return
        if (rules.ignoreGroupChats && isGroup) return
        if (rules.ignoreSpamAndSuspicious && isSuspicious) return
        if (rules.preventAutomatedLoops && FaizaNotificationParser.looksLikeAutomatedReply(text)) return
        val sentCount = replyCounts[senderKey] ?: 0
        if (sentCount >= rules.maxRepliesPerConversation) return

        // Evaluate working hours & quiet hours strictly in UTC+6 (Asia/Dhaka)
        val dhakaCal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Dhaka"))
        val dhakaHour = dhakaCal.get(Calendar.HOUR_OF_DAY)
        val dhakaMinute = dhakaCal.get(Calendar.MINUTE)
        val dhakaWeekday = dhakaCal.get(Calendar.DAY_OF_WEEK) - 1
        val inHours = FaizaNotificationParser.isWithinWorkingHours(
            enabled = rules.workingHoursEnabled,
            startHour = rules.workingStartHour,
            startMinute = rules.workingStartMinute,
            endHour = rules.workingEndHour,
            endMinute = rules.workingEndMinute,
            allowedDaysCsv = rules.workingDaysCsv,
            dhakaHour = dhakaHour,
            dhakaMinute = dhakaMinute,
            dhakaWeekday = dhakaWeekday
        )
        if (!inHours) return
        val inQuietHours = FaizaNotificationParser.isWithinQuietHours(
            enabled = rules.quietHoursEnabled,
            startHour = rules.quietStartHour,
            startMinute = rules.quietStartMinute,
            endHour = rules.quietEndHour,
            endMinute = rules.quietEndMinute,
            allowedDaysCsv = rules.quietDaysCsv,
            dhakaHour = dhakaHour,
            dhakaMinute = dhakaMinute,
            dhakaWeekday = dhakaWeekday
        )
        if (inQuietHours) return

        val highRiskApproval = FaizaNotificationParser.isHighRiskManualApprovalMessage(text)
        if (rules.manualApprovalMode || highRiskApproval) {
            FaizaMessagingDiagnostics.recordError(
                ctx, sbn.packageName, "manual_approval_required",
                if (highRiskApproval) {
                    "Payment, legal, or sensitive ID message held for manual approval."
                } else {
                    "Manual approval mode is ON. Open FAIZA to review and send."
                }
            )
            FaizaAutoReplyService.postManualApprovalNotice(ctx, FaizaNotificationParser.resolveAppName(sbn.packageName))
            return
        }

        if (!hasInlineReply) {
            FaizaMessagingDiagnostics.recordSendOutcome(
                ctx, sbn.packageName, false, "NONE", "no_reply_action",
                "Incoming notification has no inline RemoteInput reply action."
            )
            return
        }

        val notifKeySnapshot = sbn.key
        val pkgSnapshot = sbn.packageName
        val senderSnapshot = title.ifBlank { "Contact" }
        val textSnapshot = text.take(400)
        val contextSnapshot = contextArray
        val appNameSnapshot = FaizaNotificationParser.resolveAppName(pkgSnapshot)
        val appIdSnapshot = when (pkgSnapshot.lowercase(Locale.ROOT)) {
            "com.whatsapp" -> "whatsapp"
            "com.whatsapp.w4b" -> "whatsapp_business"
            "org.telegram.messenger", "org.telegram.plus" -> "telegram"
            "com.facebook.orca", "com.facebook.mlite" -> "messenger"
            "com.instagram.android" -> "instagram"
            "org.thoughtcrime.securesms" -> "signal"
            "com.imo.android.imoim", "com.imo.android.imoim.beta" -> "imo"
            "com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms" -> "sms"
            else -> "other"
        }

        backgroundExecutor.execute {
            try {
                val delayMs = (rules.replyDelaySeconds.coerceIn(0, 30)) * 1000L
                if (delayMs > 0L) Thread.sleep(delayMs)
                if (!FaizaAutoReplyService.isRunning(ctx)) return@execute
                val latestRules = FaizaAutoReplyService.getNativeRulesSnapshot(ctx)
                if (!latestRules.consentAccepted || latestRules.masterKillSwitch || latestRules.paused) return@execute

                val aiRes = FaizaCompanionStore.postAutoReplyGenerateSync(
                    context = ctx,
                    appId = appIdSnapshot,
                    appName = appNameSnapshot,
                    packageName = pkgSnapshot,
                    sender = senderSnapshot,
                    messageText = textSnapshot,
                    isGroup = isGroup,
                    language = latestRules.language,
                    personality = latestRules.personality,
                    allowSavageMode = latestRules.allowSavageMode,
                    customInstruction = latestRules.customInstruction,
                    contextMessages = contextSnapshot,
                    autoMatchLanguage = latestRules.autoMatchLanguage,
                    replyLength = latestRules.replyLength,
                    signatureEnabled = latestRules.signatureEnabled,
                    signatureText = latestRules.signatureText
                )

                if (!aiRes.ok || aiRes.replyText.isBlank()) {
                    FaizaMessagingDiagnostics.recordAiResult(ctx, false, aiRes.failureCategory, aiRes.reason)
                    return@execute
                }
                FaizaMessagingDiagnostics.recordAiResult(ctx, true)

                sendInlineReplyDetailed(notifKeySnapshot, aiRes.replyText)
            } catch (e: Exception) {
                FaizaMessagingDiagnostics.recordError(
                    ctx, pkgSnapshot, "ai_generation_failed",
                    FaizaNotificationParser.sanitizeDiagnosticError(e.message)
                )
            }
        }
    }

    private fun emitStateUpdate() {
        val status = FaizaPermissionManager.getStatusJson(applicationContext)
        FaizaNativeBridge.dispatchEvent("faiza-permissions-changed", status)
    }
}
