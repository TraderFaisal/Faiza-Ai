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
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * Official Android NotificationListenerService for FAIZA Universal Smart Auto Reply Agent.
 *
 * Security & Privacy guarantees:
 * - Uses official Notification.Action + RemoteInput inline reply mechanism only.
 * - Never logs raw message text or sender contents to Logcat.
 * - Never auto-replies to OTP, verification codes, banking, wallet, or authentication alerts.
 * - Never processes notifications when the user has not explicitly activated the Agent.
 * - Detects group chats, hidden/redacted notification content, self/outgoing messages,
 *   duplicate reposts, and missing RemoteInput actions and reports structured diagnostics.
 */
class FaizaNotificationListenerService : NotificationListenerService() {

    companion object {
        @Volatile
        private var instance: FaizaNotificationListenerService? = null

        @Volatile
        private var connected = false

        private const val MIN_REPLY_COOLDOWN_MS = 12_000L
        private const val DEDUPE_WINDOW_MS = 45_000L
        private const val MAX_CACHE_ENTRIES = 250
        private const val MAX_CONTEXT_MESSAGES = 4

        private val lastReplyTimestamps = ConcurrentHashMap<String, Long>()
        private val seenFingerprints = ConcurrentHashMap<String, Long>()

        private val BLOCKED_AUTH_PACKAGES = setOf(
            "com.google.android.apps.authenticator2",
            "com.azure.authenticator",
            "com.authy.authy",
            "com.okta.android.auth",
            "com.duo.mobile",
            "com.lastpass.authenticator",
            "com.paypal.android.p2pmobile",
            "com.bKash.customerapp",
            "com.konasl.nagad",
            "com.dbbl.nexus.pay",
            "com.bracbank.astha",
            "com.citybank.citytouch",
            "com.sonalibank.eWallet",
            "com.ebl.skybanking"
        )

        private val SUPPORTED_DISCOVERY_PACKAGES = setOf(
            "com.whatsapp",
            "com.whatsapp.w4b",
            "org.telegram.messenger",
            "org.telegram.plus",
            "com.facebook.orca",
            "com.facebook.mlite",
            "com.instagram.android",
            "org.thoughtcrime.securesms",
            "com.google.android.apps.messaging",
            "com.samsung.android.messaging",
            "com.android.mms",
            "com.imo.android.imoim",
            "com.zhiliaoapp.musically",
            "com.ss.android.ugc.trill"
        )

        private val SENSITIVE_AUTH_PATTERNS = listOf(
            Regex("\\botp\\b", RegexOption.IGNORE_CASE),
            Regex("\\bverification\\s+code\\b", RegexOption.IGNORE_CASE),
            Regex("\\bone[- ]time\\s+(password|code|pin)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bsecurity\\s+code\\b", RegexOption.IGNORE_CASE),
            Regex("\\blogin\\s+code\\b", RegexOption.IGNORE_CASE),
            Regex("\\b2fa\\b", RegexOption.IGNORE_CASE),
            Regex("\\bpin\\b", RegexOption.IGNORE_CASE),
            Regex("\\bcvv\\b", RegexOption.IGNORE_CASE),
            Regex("\\bpasscode\\b", RegexOption.IGNORE_CASE),
            Regex("\\bpassword\\b", RegexOption.IGNORE_CASE),
            Regex("\\bbank\\s+(alert|otp|login|transaction)\\b", RegexOption.IGNORE_CASE),
            Regex("\\bauth(entication)?\\s+code\\b", RegexOption.IGNORE_CASE),
            Regex("\\bdo not share\\b.{0,24}\\bcode\\b", RegexOption.IGNORE_CASE)
        )

        private val HIDDEN_CONTENT_MARKERS = listOf(
            "sensitive notification content hidden",
            "contents hidden",
            "content hidden",
            "hidden content",
            "message hidden",
            "new message",
            "you have a new message",
            "checking for new messages"
        )

        private val SUSPICIOUS_SPAM_PATTERNS = listOf(
            Regex("\\b(claim|won|winner|lottery|prize|jackpot)\\b", RegexOption.IGNORE_CASE),
            Regex("\\b(urgent|immediately).{0,24}\\b(account|suspended|verify|bank|transfer)\\b", RegexOption.IGNORE_CASE),
            Regex("\\b(crypto|bitcoin|usdt|forex).{0,24}\\b(guaranteed|double|profit|airdrop)\\b", RegexOption.IGNORE_CASE),
            Regex("https?://(bit\\.ly|tinyurl\\.com|t\\.co|shorturl\\.)", RegexOption.IGNORE_CASE)
        )

        fun getInstance(): FaizaNotificationListenerService? = instance

        fun isConnected(): Boolean = connected && instance != null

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

        fun isSensitiveOrAuthNotification(packageName: String, title: String, text: String): Boolean {
            val pkgLower = packageName.lowercase(Locale.ROOT)
            if (BLOCKED_AUTH_PACKAGES.any { pkgLower.equals(it, ignoreCase = true) }) {
                return true
            }
            if (pkgLower.contains("bank") || pkgLower.contains("wallet") || pkgLower.contains("authenticator")) {
                return true
            }
            val combined = "$title\n$text"
            return SENSITIVE_AUTH_PATTERNS.any { it.containsMatchIn(combined) }
        }

        fun isHiddenPlaceholder(text: String): Boolean {
            val normalized = text.trim().lowercase(Locale.ROOT)
            if (normalized.isEmpty()) return true
            return HIDDEN_CONTENT_MARKERS.any { normalized == it || normalized.contains("sensitive notification content hidden") }
        }

        fun isSuspiciousMessage(text: String): Boolean {
            return SUSPICIOUS_SPAM_PATTERNS.any { it.containsMatchIn(text) }
        }

        fun sendInlineReply(sbnKey: String, replyText: String): Boolean {
            return sendInlineReplyDetailed(sbnKey, replyText).optBoolean("sent", false)
        }

        /**
         * Dispatches a reply strictly via official Android Notification.Action + RemoteInput.
         * Returns structured status and failureCategory without fabricating delivery confirmation.
         */
        fun sendInlineReplyDetailed(sbnKey: String, replyText: String): JSONObject {
            val svc = instance ?: return JSONObject().apply {
                put("sent", false)
                put("failureCategory", "notification_access_disabled")
                put("error", "Notification Access listener is not connected.")
            }
            val cleanReply = replyText.trim()
            if (cleanReply.isEmpty()) {
                return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "send_rejected")
                    put("error", "Reply text is empty.")
                }
            }
            if (!isNotificationAccessEnabled(svc.applicationContext)) {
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
                val actions = notification.actions ?: return JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "no_reply_action")
                    put("error", "This notification does not expose an inline RemoteInput reply action.")
                }

                val extras = notification.extras ?: Bundle()
                val titleCheck = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
                val textCheck = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
                    ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
                if (isSensitiveOrAuthNotification(target.packageName, titleCheck, textCheck)) {
                    return JSONObject().apply {
                        put("sent", false)
                        put("failureCategory", "sensitive_message_blocked")
                        put("error", "Refused to reply to a sensitive OTP, banking, or security notification.")
                    }
                }

                var foundRemoteInput = false
                var foundChoiceOnlyRemoteInput = false
                for (action in actions) {
                    val inputs = action.remoteInputs ?: continue
                    if (inputs.isEmpty()) continue
                    foundRemoteInput = true
                    val targetInput = inputs.firstOrNull { it.allowFreeFormInput }
                    if (targetInput == null) {
                        foundChoiceOnlyRemoteInput = true
                        continue
                    }
                    val actionIntent = action.actionIntent ?: continue
                    val replyIntent = Intent()
                    val bundle = Bundle()
                    bundle.putCharSequence(targetInput.resultKey, cleanReply)
                    RemoteInput.addResultsToIntent(inputs, replyIntent, bundle)
                    try {
                        actionIntent.send(svc, 0, replyIntent)
                        val senderTitle = titleCheck
                        lastReplyTimestamps["${target.packageName}:$senderTitle"] = System.currentTimeMillis()
                        return JSONObject().apply {
                            put("sent", true)
                            put("mechanism", "REMOTE_INPUT")
                            put("packageName", target.packageName)
                        }
                    } catch (canceled: PendingIntent.CanceledException) {
                        return JSONObject().apply {
                            put("sent", false)
                            put("failureCategory", "reply_action_expired")
                            put("error", "Reply PendingIntent expired or was canceled by the messaging app.")
                        }
                    } catch (sec: SecurityException) {
                        return JSONObject().apply {
                            put("sent", false)
                            put("failureCategory", "send_rejected")
                            put("error", "Target app rejected the inline reply action.")
                        }
                    }
                }

                JSONObject().apply {
                    put("sent", false)
                    put(
                        "failureCategory",
                        when {
                            foundChoiceOnlyRemoteInput -> "no_reply_action"
                            foundRemoteInput -> "reply_action_expired"
                            else -> "no_reply_action"
                        }
                    )
                    put(
                        "error",
                        when {
                            foundChoiceOnlyRemoteInput -> "This notification only provides preset quick replies, not free-form RemoteInput text."
                            foundRemoteInput -> "Reply action intent is unavailable or expired."
                            else -> "This app notification does not provide an inline reply button."
                        }
                    )
                }
            } catch (_: Exception) {
                JSONObject().apply {
                    put("sent", false)
                    put("failureCategory", "send_rejected")
                    put("error", "Inline reply dispatch failed unexpectedly.")
                }
            }
        }

        /**
         * Opens the target notification's contentIntent for the opt-in Accessibility fallback
         * when an app (e.g., IMO, TikTok) does not expose a free-form RemoteInput action.
         * Never opens sensitive/OTP/banking notifications.
         */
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
                    lastReplyTimestamps["${target.packageName}:$titleCheck"] = System.currentTimeMillis()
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

        /**
         * Inspects currently active notifications for RemoteInput reply support without
         * exposing any message text, sender names, or notification contents.
         */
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

                val hasAnyRemoteInput = n.actions?.any { action ->
                    val inputs = action.remoteInputs
                    inputs != null && inputs.isNotEmpty() && action.actionIntent != null
                } == true
                val hasFreeFormInput = n.actions?.any { action ->
                    val inputs = action.remoteInputs
                    inputs != null && inputs.any { it.allowFreeFormInput } && action.actionIntent != null
                } == true
                val isKnownMessaging = SUPPORTED_DISCOVERY_PACKAGES.contains(pkg)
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

        private fun pruneCaches(now: Long) {
            if (seenFingerprints.size > MAX_CACHE_ENTRIES) {
                val iter = seenFingerprints.entries.iterator()
                while (iter.hasNext()) {
                    val e = iter.next()
                    if (now - e.value > DEDUPE_WINDOW_MS) iter.remove()
                }
                if (seenFingerprints.size > MAX_CACHE_ENTRIES) {
                    seenFingerprints.clear()
                }
            }
            if (lastReplyTimestamps.size > MAX_CACHE_ENTRIES) {
                val iter = lastReplyTimestamps.entries.iterator()
                while (iter.hasNext()) {
                    val e = iter.next()
                    if (now - e.value > 300_000L) iter.remove()
                }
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
        // Never inspect notifications when the user has not explicitly enabled the Agent
        if (!FaizaAutoReplyService.isRunning(applicationContext)) return
        if (sbn.packageName == packageName) return
        if (sbn.isOngoing) return

        val notification = sbn.notification ?: return
        if ((notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        // Restrict processing to user-allowed apps, or dynamic RemoteInput messaging apps when explicitly opted in
        val allowedApps = FaizaAutoReplyService.getAllowedPackages(applicationContext)
        val allowOtherCompatible = FaizaAutoReplyService.isOtherCompatibleAllowed(applicationContext)
        val isExplicitlyAllowed = allowedApps.contains(sbn.packageName)
        val hasInlineReply = notification.actions?.any { action ->
            val inputs = action.remoteInputs
            inputs != null && inputs.any { it.allowFreeFormInput } && action.actionIntent != null
        } == true

        val allowedViaOther = allowOtherCompatible && hasInlineReply
        if (allowedApps.isNotEmpty() && !isExplicitlyAllowed && !allowedViaOther) return
        if (allowedApps.isEmpty() && !SUPPORTED_DISCOVERY_PACKAGES.contains(sbn.packageName) && !hasInlineReply) {
            return
        }

        val extras = notification.extras ?: Bundle()
        var title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        var text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
            ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.trim().orEmpty()
        val conversationTitle = extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)?.toString()?.trim().orEmpty()
        val selfDisplayName = extras.getCharSequence(Notification.EXTRA_SELF_DISPLAY_NAME)?.toString()?.trim().orEmpty()

        var isGroup = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
            extras.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false)) ||
            conversationTitle.isNotEmpty()
        var isSelfMessage = false
        val contextArray = JSONArray()

        // Prefer MessagingStyle when provided for accurate sender, group, and self-message detection
        try {
            val style = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(notification)
            if (style != null) {
                if (style.isGroupConversation) {
                    isGroup = true
                }
                val convTitle = style.conversationTitle?.toString()?.trim().orEmpty()
                val messages = style.messages
                if (messages.isNotEmpty()) {
                    val lastMsg = messages.last()
                    val lastSender = lastMsg.person?.name?.toString()?.trim().orEmpty()
                    val lastText = lastMsg.text?.toString()?.trim().orEmpty()
                    val selfName = if (selfDisplayName.isNotEmpty()) selfDisplayName else style.user.name?.toString()?.trim().orEmpty()

                    if (lastMsg.person == null ||
                        (selfName.isNotEmpty() && lastSender.equals(selfName, ignoreCase = true)) ||
                        lastSender.equals("You", ignoreCase = true)
                    ) {
                        isSelfMessage = true
                    }

                    if (lastText.isNotEmpty()) text = lastText
                    if (isGroup && convTitle.isNotEmpty()) {
                        title = convTitle
                    } else if (lastSender.isNotEmpty() && !isSelfMessage) {
                        title = lastSender
                    }

                    val startIdx = (messages.size - MAX_CONTEXT_MESSAGES).coerceAtLeast(0)
                    for (i in startIdx until messages.size) {
                        val m = messages[i]
                        val mSender = m.person?.name?.toString()?.trim() ?: "You"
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
            // Fall back cleanly to standard extras
        }

        // Ignore obvious outgoing self-message echoes
        if (title.equals("You", ignoreCase = true) ||
            text.startsWith("You:", ignoreCase = true)
        ) {
            isSelfMessage = true
        }
        if (isSelfMessage) return

        // Detect hidden/redacted notification content
        val isPrivateVisibility = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            notification.visibility == Notification.VISIBILITY_SECRET
        } else {
            false
        }
        val contentHidden = isPrivateVisibility || isHiddenPlaceholder(text)

        // Filter out non-message empty updates unless it came from a known messaging app
        if (title.isEmpty() && text.isEmpty() && !hasInlineReply && !SUPPORTED_DISCOVERY_PACKAGES.contains(sbn.packageName)) {
            return
        }

        // Duplicate detection fingerprint
        val now = System.currentTimeMillis()
        pruneCaches(now)
        val bucket = sbn.postTime / 15_000L
        val fingerprint = "${sbn.packageName}|${title.lowercase(Locale.ROOT)}|${text.take(80).hashCode()}|$bucket"
        val prevSeen = seenFingerprints.put(fingerprint, now)
        val isDuplicate = prevSeen != null && (now - prevSeen) < DEDUPE_WINDOW_MS
        if (isDuplicate) return

        val isSensitive = isSensitiveOrAuthNotification(sbn.packageName, title, text)
        val isSuspicious = !contentHidden && isSuspiciousMessage(text)

        val senderKey = "${sbn.packageName}:$title"
        val prevReplyAt = lastReplyTimestamps[senderKey] ?: 0L
        val inCooldown = (now - prevReplyAt) < MIN_REPLY_COOLDOWN_MS

        // Never forward raw message content for sensitive OTP/banking notifications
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
    }

    private fun emitStateUpdate() {
        val status = FaizaPermissionManager.getStatusJson(applicationContext)
        FaizaNativeBridge.dispatchEvent("faiza-permissions-changed", status)
    }
}
