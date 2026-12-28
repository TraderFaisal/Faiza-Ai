package com.faiza.ai

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Foreground service backing the FAIZA Universal Auto Reply Agent.
 *
 * Guarantees:
 * - Refuses to start unless all required permissions (Notification Access, Internet,
 *   Background service capability, Notification permission where applicable) are genuinely granted.
 * - Persists synced auto-reply rules so FaizaNotificationListenerService can run safely
 *   even when the WebView is detached or backgrounded.
 * - Stops immediately and notifies the user if a required permission is revoked while running.
 * - Uses official Android notification channels and foreground service type `specialUse`.
 */
class FaizaAutoReplyService : Service() {

    companion object {
        const val ACTION_START = "com.faiza.ai.ACTION_START_AUTO_REPLY"
        const val ACTION_STOP = "com.faiza.ai.ACTION_STOP_AUTO_REPLY"
        const val EXTRA_ALLOWED_PACKAGES = "allowedPackages"
        const val EXTRA_REQUIRE_ACCESSIBILITY = "requireAccessibility"

        private const val PREFS_NAME = "faiza_auto_reply_agent"
        private const val KEY_RUNNING = "running"
        private const val KEY_STARTED_AT = "startedAt"
        private const val KEY_LAST_REVOKED_KEY = "lastRevokedPermission"
        private const val KEY_LAST_REVOKED_REASON = "lastRevokedReason"
        private const val KEY_LAST_REVOKED_AT = "lastRevokedAt"
        private const val KEY_ALLOWED_PACKAGES = "allowedPackagesJson"
        private const val KEY_ALLOW_OTHER_COMPATIBLE = "allowOtherCompatible"
        private const val KEY_REQUIRE_ACCESSIBILITY = "requireAccessibility"
        private const val KEY_CONSENT_ACCEPTED = "consentAccepted"
        private const val KEY_MASTER_KILL_SWITCH = "masterKillSwitch"
        private const val KEY_MANUAL_APPROVAL_MODE = "manualApprovalMode"
        private const val KEY_LANGUAGE = "language"
        private const val KEY_PERSONALITY = "personality"
        private const val KEY_ALLOW_SAVAGE = "allowSavageMode"
        private const val KEY_CUSTOM_INSTRUCTION = "customInstruction"
        private const val KEY_IGNORE_GROUP_CHATS = "ignoreGroupChats"
        private const val KEY_IGNORE_OTP = "ignoreOtpAndSecurity"
        private const val KEY_IGNORE_SPAM = "ignoreSpamAndSuspicious"
        private const val KEY_PREVENT_LOOPS = "preventAutomatedLoops"
        private const val KEY_COOLDOWN_SEC = "cooldownSeconds"
        private const val KEY_REPLY_DELAY_SEC = "replyDelaySeconds"
        private const val KEY_MAX_REPLIES = "maxRepliesPerConversation"
        private const val KEY_WH_ENABLED = "whEnabled"
        private const val KEY_WH_START_HOUR = "whStartHour"
        private const val KEY_WH_START_MIN = "whStartMinute"
        private const val KEY_WH_END_HOUR = "whEndHour"
        private const val KEY_WH_END_MIN = "whEndMinute"
        private const val KEY_WH_DAYS = "whDaysCsv"
        private const val KEY_PAUSED = "globalAutomationPaused"
        private const val KEY_AUTO_MATCH_LANG = "autoMatchLanguage"
        private const val KEY_REPLY_LENGTH = "replyLength"
        private const val KEY_SIG_ENABLED = "signatureEnabled"
        private const val KEY_SIG_TEXT = "signatureText"
        private const val KEY_PREVENT_DUP = "preventDuplicateReplies"
        private const val KEY_QH_ENABLED = "qhEnabled"
        private const val KEY_QH_START_HOUR = "qhStartHour"
        private const val KEY_QH_START_MIN = "qhStartMinute"
        private const val KEY_QH_END_HOUR = "qhEndHour"
        private const val KEY_QH_END_MIN = "qhEndMinute"
        private const val KEY_QH_DAYS = "qhDaysCsv"
        private const val KEY_MASTER_APP_AUTOMATION = "masterAppAutomationEnabled"
        private const val KEY_AUTO_REPLY_MODE = "autoReplyMode"
        private const val KEY_CONTEXT_WINDOW_SIZE = "contextWindowSize"
        private const val KEY_SENSITIVE_APPROVAL = "sensitiveMessageApproval"
        private const val KEY_FINANCIAL_PROTECTION = "financialProtectionEnabled"
        private const val KEY_SMART_DELAY = "smartDelayEnabled"
        private const val DEFAULT_SIGNATURE = "Replied by Fᴀɪᴢᴀ ᴀɪ࿐"

        private const val CHANNEL_STATUS = "faiza_auto_reply_status"
        private const val CHANNEL_ALERTS = "faiza_auto_reply_alerts"
        private const val NOTIF_ID_RUNNING = 4310
        private const val NOTIF_ID_ALERT = 4311

        @Volatile
        private var activeInProcess = false

        data class NativeRulesSnapshot(
            val consentAccepted: Boolean,
            val masterKillSwitch: Boolean,
            val manualApprovalMode: Boolean,
            val language: String,
            val personality: String,
            val allowSavageMode: Boolean,
            val customInstruction: String,
            val ignoreGroupChats: Boolean,
            val ignoreOtpAndSecurity: Boolean,
            val ignoreSpamAndSuspicious: Boolean,
            val preventAutomatedLoops: Boolean,
            val cooldownSeconds: Int,
            val replyDelaySeconds: Int,
            val maxRepliesPerConversation: Int,
            val workingHoursEnabled: Boolean,
            val workingStartHour: Int,
            val workingStartMinute: Int,
            val workingEndHour: Int,
            val workingEndMinute: Int,
            val workingDaysCsv: String,
            val paused: Boolean = false,
            val autoMatchLanguage: Boolean = true,
            val replyLength: String = "short",
            val signatureEnabled: Boolean = false,
            val signatureText: String = DEFAULT_SIGNATURE,
            val preventDuplicateReplies: Boolean = true,
            val quietHoursEnabled: Boolean = false,
            val quietStartHour: Int = 23,
            val quietStartMinute: Int = 0,
            val quietEndHour: Int = 7,
            val quietEndMinute: Int = 0,
            val quietDaysCsv: String = "0,1,2,3,4,5,6",
            val masterAppAutomationEnabled: Boolean = true,
            val autoReplyMode: String = "MANUAL_APPROVAL",
            val contextWindowSize: Int = 4,
            val sensitiveMessageApproval: Boolean = true,
            val financialProtectionEnabled: Boolean = true,
            val smartDelayEnabled: Boolean = true
        )

        private fun prefs(context: Context) =
            context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

        fun isRunning(context: Context? = null): Boolean {
            if (activeInProcess) return true
            if (context == null) return false
            return prefs(context).getBoolean(KEY_RUNNING, false)
        }

        fun getAllowedPackages(context: Context): Set<String> {
            return try {
                val raw = prefs(context).getString(KEY_ALLOWED_PACKAGES, "[]") ?: "[]"
                val arr = JSONArray(raw)
                val out = mutableSetOf<String>()
                for (i in 0 until arr.length()) {
                    val pkg = arr.optString(i, "").trim()
                    if (pkg.isNotEmpty()) out.add(pkg)
                }
                out
            } catch (_: Exception) {
                emptySet()
            }
        }

        fun isOtherCompatibleAllowed(context: Context): Boolean {
            return prefs(context).getBoolean(KEY_ALLOW_OTHER_COMPATIBLE, false)
        }

        fun syncRules(context: Context, json: JSONObject) {
            val sp = prefs(context).edit()
            if (json.has("allowedPackages")) {
                val arr = json.optJSONArray("allowedPackages")
                sp.putString(KEY_ALLOWED_PACKAGES, arr?.toString() ?: "[]")
            }
            if (json.has("allowOtherCompatible") || json.has("allowOtherCompatibleApps")) {
                val allowOther = if (json.has("allowOtherCompatible")) {
                    json.optBoolean("allowOtherCompatible", false)
                } else {
                    json.optBoolean("allowOtherCompatibleApps", false)
                }
                sp.putBoolean(KEY_ALLOW_OTHER_COMPATIBLE, allowOther)
            }
            if (json.has("requireAccessibility")) {
                sp.putBoolean(KEY_REQUIRE_ACCESSIBILITY, json.optBoolean("requireAccessibility", false))
            }
            if (json.has("consentAccepted")) {
                sp.putBoolean(KEY_CONSENT_ACCEPTED, json.optBoolean("consentAccepted", false))
            }
            if (json.has("masterKillSwitch")) {
                sp.putBoolean(KEY_MASTER_KILL_SWITCH, json.optBoolean("masterKillSwitch", false))
            }
            if (json.has("paused") || json.has("globalAutomationPaused")) {
                val paused = if (json.has("paused")) {
                    json.optBoolean("paused", false)
                } else {
                    json.optBoolean("globalAutomationPaused", false)
                }
                sp.putBoolean(KEY_PAUSED, paused)
            }
            if (json.has("manualApprovalMode")) {
                sp.putBoolean(KEY_MANUAL_APPROVAL_MODE, json.optBoolean("manualApprovalMode", true))
            }
            if (json.has("masterAppAutomationEnabled")) {
                sp.putBoolean(KEY_MASTER_APP_AUTOMATION, json.optBoolean("masterAppAutomationEnabled", true))
            }
            if (json.has("autoReplyMode")) {
                val m = json.optString("autoReplyMode", "MANUAL_APPROVAL").uppercase()
                val valid = if (m == "OFF" || m == "MANUAL_APPROVAL" || m == "SMART_AUTO_REPLY" || m == "CUSTOM_RULES") m else "MANUAL_APPROVAL"
                sp.putString(KEY_AUTO_REPLY_MODE, valid)
            }
            if (json.has("contextWindowSize")) {
                sp.putInt(KEY_CONTEXT_WINDOW_SIZE, json.optInt("contextWindowSize", 4).coerceIn(0, 12))
            }
            if (json.has("sensitiveMessageApproval")) {
                sp.putBoolean(KEY_SENSITIVE_APPROVAL, json.optBoolean("sensitiveMessageApproval", true))
            }
            if (json.has("financialProtectionEnabled")) {
                sp.putBoolean(KEY_FINANCIAL_PROTECTION, json.optBoolean("financialProtectionEnabled", true))
            }
            if (json.has("smartDelayEnabled")) {
                sp.putBoolean(KEY_SMART_DELAY, json.optBoolean("smartDelayEnabled", true))
            }
            if (json.has("language")) {
                sp.putString(KEY_LANGUAGE, json.optString("language", "banglish").ifBlank { "banglish" })
            }
            if (json.has("autoMatchLanguage")) {
                sp.putBoolean(KEY_AUTO_MATCH_LANG, json.optBoolean("autoMatchLanguage", true))
            }
            if (json.has("personality")) {
                sp.putString(KEY_PERSONALITY, json.optString("personality", "normal").ifBlank { "normal" })
            }
            if (json.has("replyLength")) {
                val len = json.optString("replyLength", "short").lowercase()
                sp.putString(KEY_REPLY_LENGTH, if (len == "medium" || len == "detailed") len else "short")
            }
            if (json.has("signatureEnabled")) {
                sp.putBoolean(KEY_SIG_ENABLED, json.optBoolean("signatureEnabled", false))
            }
            if (json.has("signatureText")) {
                sp.putString(
                    KEY_SIG_TEXT,
                    json.optString("signatureText", DEFAULT_SIGNATURE).trim().take(80).ifBlank { DEFAULT_SIGNATURE }
                )
            }
            if (json.has("allowSavageMode")) {
                sp.putBoolean(KEY_ALLOW_SAVAGE, json.optBoolean("allowSavageMode", false))
            }
            if (json.has("customInstruction")) {
                sp.putString(KEY_CUSTOM_INSTRUCTION, json.optString("customInstruction", "").take(400))
            }
            if (json.has("ignoreGroupChats")) {
                sp.putBoolean(KEY_IGNORE_GROUP_CHATS, json.optBoolean("ignoreGroupChats", true))
            }
            if (json.has("ignoreOtpAndSecurity")) {
                sp.putBoolean(KEY_IGNORE_OTP, json.optBoolean("ignoreOtpAndSecurity", true))
            }
            if (json.has("ignoreSpamAndSuspicious")) {
                sp.putBoolean(KEY_IGNORE_SPAM, json.optBoolean("ignoreSpamAndSuspicious", true))
            }
            if (json.has("preventAutomatedLoops")) {
                sp.putBoolean(KEY_PREVENT_LOOPS, json.optBoolean("preventAutomatedLoops", true))
            }
            if (json.has("preventDuplicateReplies")) {
                sp.putBoolean(KEY_PREVENT_DUP, json.optBoolean("preventDuplicateReplies", true))
            }
            if (json.has("cooldownSeconds")) {
                sp.putInt(KEY_COOLDOWN_SEC, json.optInt("cooldownSeconds", 20).coerceIn(5, 3600))
            }
            if (json.has("replyDelaySeconds")) {
                sp.putInt(KEY_REPLY_DELAY_SEC, json.optInt("replyDelaySeconds", 2).coerceIn(0, 120))
            }
            if (json.has("maxRepliesPerConversation")) {
                sp.putInt(KEY_MAX_REPLIES, json.optInt("maxRepliesPerConversation", 5).coerceIn(1, 50))
            }
            // Accept BOTH nested workingHours JSON AND flat workingHoursEnabled fields
            val wh = json.optJSONObject("workingHours")
            if (wh != null) {
                sp.putBoolean(KEY_WH_ENABLED, wh.optBoolean("enabled", false))
                sp.putInt(KEY_WH_START_HOUR, wh.optInt("startHour", 9).coerceIn(0, 23))
                sp.putInt(KEY_WH_START_MIN, wh.optInt("startMinute", 0).coerceIn(0, 59))
                sp.putInt(KEY_WH_END_HOUR, wh.optInt("endHour", 22).coerceIn(0, 23))
                sp.putInt(KEY_WH_END_MIN, wh.optInt("endMinute", 0).coerceIn(0, 59))
                val daysArr = wh.optJSONArray("days")
                if (daysArr != null) {
                    val csv = (0 until daysArr.length()).map { daysArr.optInt(it) }.joinToString(",")
                    sp.putString(KEY_WH_DAYS, csv)
                }
            } else if (json.has("workingHoursEnabled")) {
                sp.putBoolean(KEY_WH_ENABLED, json.optBoolean("workingHoursEnabled", false))
                if (json.has("workingStartHour")) sp.putInt(KEY_WH_START_HOUR, json.optInt("workingStartHour", 9).coerceIn(0, 23))
                if (json.has("workingStartMinute")) sp.putInt(KEY_WH_START_MIN, json.optInt("workingStartMinute", 0).coerceIn(0, 59))
                if (json.has("workingEndHour")) sp.putInt(KEY_WH_END_HOUR, json.optInt("workingEndHour", 22).coerceIn(0, 23))
                if (json.has("workingEndMinute")) sp.putInt(KEY_WH_END_MIN, json.optInt("workingEndMinute", 0).coerceIn(0, 59))
                if (json.has("workingDaysCsv")) sp.putString(KEY_WH_DAYS, json.optString("workingDaysCsv", "0,1,2,3,4,5,6"))
            }
            // Accept BOTH nested quietHours JSON AND flat quietHoursEnabled fields
            val qh = json.optJSONObject("quietHours")
            if (qh != null) {
                sp.putBoolean(KEY_QH_ENABLED, qh.optBoolean("enabled", false))
                sp.putInt(KEY_QH_START_HOUR, qh.optInt("startHour", 23).coerceIn(0, 23))
                sp.putInt(KEY_QH_START_MIN, qh.optInt("startMinute", 0).coerceIn(0, 59))
                sp.putInt(KEY_QH_END_HOUR, qh.optInt("endHour", 7).coerceIn(0, 23))
                sp.putInt(KEY_QH_END_MIN, qh.optInt("endMinute", 0).coerceIn(0, 59))
                val daysArr = qh.optJSONArray("days")
                if (daysArr != null) {
                    val csv = (0 until daysArr.length()).map { daysArr.optInt(it) }.joinToString(",")
                    sp.putString(KEY_QH_DAYS, csv)
                }
            } else if (json.has("quietHoursEnabled")) {
                sp.putBoolean(KEY_QH_ENABLED, json.optBoolean("quietHoursEnabled", false))
                if (json.has("quietStartHour")) sp.putInt(KEY_QH_START_HOUR, json.optInt("quietStartHour", 23).coerceIn(0, 23))
                if (json.has("quietStartMinute")) sp.putInt(KEY_QH_START_MIN, json.optInt("quietStartMinute", 0).coerceIn(0, 59))
                if (json.has("quietEndHour")) sp.putInt(KEY_QH_END_HOUR, json.optInt("quietEndHour", 7).coerceIn(0, 23))
                if (json.has("quietEndMinute")) sp.putInt(KEY_QH_END_MIN, json.optInt("quietEndMinute", 0).coerceIn(0, 59))
                if (json.has("quietDaysCsv")) sp.putString(KEY_QH_DAYS, json.optString("quietDaysCsv", "0,1,2,3,4,5,6"))
            }
            sp.apply()
        }

        fun setKillSwitch(context: Context, engaged: Boolean) {
            prefs(context).edit().putBoolean(KEY_MASTER_KILL_SWITCH, engaged).apply()
        }

        fun setPaused(context: Context, paused: Boolean) {
            prefs(context).edit().putBoolean(KEY_PAUSED, paused).apply()
        }

        fun getNativeRulesSnapshot(context: Context): NativeRulesSnapshot {
            val sp = prefs(context)
            return NativeRulesSnapshot(
                consentAccepted = sp.getBoolean(KEY_CONSENT_ACCEPTED, false),
                masterKillSwitch = sp.getBoolean(KEY_MASTER_KILL_SWITCH, false),
                manualApprovalMode = sp.getBoolean(KEY_MANUAL_APPROVAL_MODE, true),
                language = sp.getString(KEY_LANGUAGE, "banglish") ?: "banglish",
                personality = sp.getString(KEY_PERSONALITY, "normal") ?: "normal",
                allowSavageMode = sp.getBoolean(KEY_ALLOW_SAVAGE, false),
                customInstruction = sp.getString(KEY_CUSTOM_INSTRUCTION, "") ?: "",
                ignoreGroupChats = sp.getBoolean(KEY_IGNORE_GROUP_CHATS, true),
                ignoreOtpAndSecurity = sp.getBoolean(KEY_IGNORE_OTP, true),
                ignoreSpamAndSuspicious = sp.getBoolean(KEY_IGNORE_SPAM, true),
                preventAutomatedLoops = sp.getBoolean(KEY_PREVENT_LOOPS, true),
                cooldownSeconds = sp.getInt(KEY_COOLDOWN_SEC, 20),
                replyDelaySeconds = sp.getInt(KEY_REPLY_DELAY_SEC, 2),
                maxRepliesPerConversation = sp.getInt(KEY_MAX_REPLIES, 5),
                workingHoursEnabled = sp.getBoolean(KEY_WH_ENABLED, false),
                workingStartHour = sp.getInt(KEY_WH_START_HOUR, 9),
                workingStartMinute = sp.getInt(KEY_WH_START_MIN, 0),
                workingEndHour = sp.getInt(KEY_WH_END_HOUR, 22),
                workingEndMinute = sp.getInt(KEY_WH_END_MIN, 0),
                workingDaysCsv = sp.getString(KEY_WH_DAYS, "0,1,2,3,4,5,6") ?: "0,1,2,3,4,5,6",
                paused = sp.getBoolean(KEY_PAUSED, false),
                autoMatchLanguage = sp.getBoolean(KEY_AUTO_MATCH_LANG, true),
                replyLength = sp.getString(KEY_REPLY_LENGTH, "short") ?: "short",
                signatureEnabled = sp.getBoolean(KEY_SIG_ENABLED, false),
                signatureText = sp.getString(KEY_SIG_TEXT, DEFAULT_SIGNATURE) ?: DEFAULT_SIGNATURE,
                preventDuplicateReplies = sp.getBoolean(KEY_PREVENT_DUP, true),
                quietHoursEnabled = sp.getBoolean(KEY_QH_ENABLED, false),
                quietStartHour = sp.getInt(KEY_QH_START_HOUR, 23),
                quietStartMinute = sp.getInt(KEY_QH_START_MIN, 0),
                quietEndHour = sp.getInt(KEY_QH_END_HOUR, 7),
                quietEndMinute = sp.getInt(KEY_QH_END_MIN, 0),
                quietDaysCsv = sp.getString(KEY_QH_DAYS, "0,1,2,3,4,5,6") ?: "0,1,2,3,4,5,6",
                masterAppAutomationEnabled = sp.getBoolean(KEY_MASTER_APP_AUTOMATION, true),
                autoReplyMode = sp.getString(KEY_AUTO_REPLY_MODE, "MANUAL_APPROVAL") ?: "MANUAL_APPROVAL",
                contextWindowSize = sp.getInt(KEY_CONTEXT_WINDOW_SIZE, 4).coerceIn(0, 12),
                sensitiveMessageApproval = sp.getBoolean(KEY_SENSITIVE_APPROVAL, true),
                financialProtectionEnabled = sp.getBoolean(KEY_FINANCIAL_PROTECTION, true),
                smartDelayEnabled = sp.getBoolean(KEY_SMART_DELAY, true)
            )
        }

        fun getMissingRequiredPermissions(
            context: Context,
            requireAccessibility: Boolean = false
        ): List<String> {
            val missing = mutableListOf<String>()
            if (!FaizaNotificationListenerService.isNotificationAccessEnabled(context)) {
                missing.add("notification_access")
            }
            if (!FaizaPermissionManager.hasInternetPermission(context)) {
                missing.add("internet")
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                !FaizaPermissionManager.hasNotificationPermission(context)
            ) {
                missing.add("notifications")
            }
            if (requireAccessibility &&
                (!FaizaPermissionManager.isAccessibilityEnabled(context) ||
                    !FaizaPermissionManager.isAccessibilityConnected())
            ) {
                missing.add("accessibility")
            }
            return missing
        }

        fun start(
            context: Context,
            allowedPackages: List<String> = emptyList(),
            requireAccessibility: Boolean = false,
            allowOtherCompatible: Boolean = false
        ): JSONObject {
            val missing = getMissingRequiredPermissions(context, requireAccessibility)
            if (missing.isNotEmpty()) {
                val errArr = JSONArray()
                missing.forEach { errArr.put(it) }
                FaizaMessagingDiagnostics.recordError(
                    context,
                    "",
                    "permission_missing",
                    "Missing required permissions: ${missing.joinToString(", ")}"
                )
                return JSONObject().apply {
                    put("started", false)
                    put("missingPermissions", errArr)
                    put("error", "Cannot start Universal Auto Reply Agent: missing ${missing.joinToString(", ")}.")
                }
            }

            val pkgJson = JSONArray()
            allowedPackages.filter { it.isNotBlank() }.forEach { pkgJson.put(it.trim()) }
            prefs(context).edit()
                .putString(KEY_ALLOWED_PACKAGES, pkgJson.toString())
                .putBoolean(KEY_ALLOW_OTHER_COMPATIBLE, allowOtherCompatible)
                .putBoolean(KEY_REQUIRE_ACCESSIBILITY, requireAccessibility)
                .putBoolean(KEY_MASTER_KILL_SWITCH, false)
                .remove(KEY_LAST_REVOKED_KEY)
                .remove(KEY_LAST_REVOKED_REASON)
                .remove(KEY_LAST_REVOKED_AT)
                .apply()

            // Proactively request listener rebind if OS has not connected it yet
            if (!FaizaNotificationListenerService.isConnected()) {
                FaizaNotificationListenerService.requestListenerRebind(context)
            }

            val intent = Intent(context, FaizaAutoReplyService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_REQUIRE_ACCESSIBILITY, requireAccessibility)
            }
            return try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
                JSONObject().apply {
                    put("started", true)
                    put("missingPermissions", JSONArray())
                }
            } catch (e: Exception) {
                val safeErr = FaizaNotificationParser.sanitizeDiagnosticError(e.message)
                FaizaMessagingDiagnostics.recordError(context, "", "permission_missing", safeErr)
                JSONObject().apply {
                    put("started", false)
                    put("error", safeErr.ifBlank { "Unable to start Auto Reply foreground service." })
                }
            }
        }

        fun stop(context: Context) {
            activeInProcess = false
            prefs(context).edit().putBoolean(KEY_RUNNING, false).apply()
            try {
                val intent = Intent(context, FaizaAutoReplyService::class.java).apply {
                    action = ACTION_STOP
                }
                context.startService(intent)
            } catch (_: Exception) {
            }
        }

        fun clearStoredData(context: Context) {
            stop(context)
            prefs(context).edit().clear().apply()
            FaizaMessagingDiagnostics.clear(context)
        }

        fun handlePermissionRevoked(
            context: Context,
            permissionKey: String,
            reason: String
        ) {
            if (!isRunning(context)) return
            activeInProcess = false
            val now = System.currentTimeMillis()
            prefs(context).edit()
                .putBoolean(KEY_RUNNING, false)
                .putString(KEY_LAST_REVOKED_KEY, permissionKey)
                .putString(KEY_LAST_REVOKED_REASON, reason)
                .putLong(KEY_LAST_REVOKED_AT, now)
                .apply()

            FaizaMessagingDiagnostics.recordError(context, "", permissionKey, reason)

            try {
                val stopIntent = Intent(context, FaizaAutoReplyService::class.java).apply {
                    action = ACTION_STOP
                }
                context.startService(stopIntent)
            } catch (_: Exception) {
            }

            postRevocationAlert(context, permissionKey, reason)

            val payload = JSONObject().apply {
                put("permissionKey", permissionKey)
                put("reason", reason)
                put("timestamp", now)
                put("agentRunning", false)
            }
            FaizaNativeBridge.dispatchEvent("faiza-auto-reply-revoked", payload)
        }

        fun postManualApprovalNotice(context: Context, appName: String) {
            if (!FaizaPermissionManager.hasNotificationPermission(context)) return
            ensureChannels(context)
            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            }
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val pi = PendingIntent.getActivity(context, 4315, openAppIntent, flags)
            val notif = NotificationCompat.Builder(context, CHANNEL_ALERTS)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("FAIZA Auto Reply Draft Ready")
                .setContentText("New $appName message detected while manual approval mode is ON.")
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build()
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            try {
                nm.notify(NOTIF_ID_ALERT, notif)
            } catch (_: SecurityException) {
            }
        }

        fun verifyRunningPermissions(context: Context) {
            if (!isRunning(context)) return
            val requireAcc = prefs(context).getBoolean(KEY_REQUIRE_ACCESSIBILITY, false)
            val missing = getMissingRequiredPermissions(context, requireAcc)
            if (missing.isNotEmpty()) {
                val first = missing.first()
                val label = when (first) {
                    "notification_access" -> "Notification Access"
                    "accessibility" -> "Accessibility Service"
                    "notifications" -> "Notification Permission"
                    "internet" -> "Internet Access"
                    else -> first
                }
                handlePermissionRevoked(
                    context,
                    first,
                    "$label was revoked while Universal Auto Reply Agent was running. The Agent stopped safely."
                )
            }
        }

        fun getStatusJson(context: Context): JSONObject {
            val sp = prefs(context)
            val requireAcc = sp.getBoolean(KEY_REQUIRE_ACCESSIBILITY, false)
            val missing = getMissingRequiredPermissions(context, requireAcc)
            val missingArr = JSONArray()
            missing.forEach { missingArr.put(it) }
            return JSONObject().apply {
                put("running", isRunning(context))
                put("startedAt", sp.getLong(KEY_STARTED_AT, 0L))
                put("requireAccessibility", requireAcc)
                put("missingPermissions", missingArr)
                put("lastRevokedPermission", sp.getString(KEY_LAST_REVOKED_KEY, "") ?: "")
                put("lastRevokedReason", sp.getString(KEY_LAST_REVOKED_REASON, "") ?: "")
                put("lastRevokedAt", sp.getLong(KEY_LAST_REVOKED_AT, 0L))
                put("notificationListenerConnected", FaizaNotificationListenerService.isConnected())
                put("batteryOptimizationIgnored", FaizaPermissionManager.isBatteryOptimizationIgnored(context))
                put("allowedPackages", JSONArray(sp.getString(KEY_ALLOWED_PACKAGES, "[]") ?: "[]"))
                put("allowOtherCompatible", sp.getBoolean(KEY_ALLOW_OTHER_COMPATIBLE, false))
                put("paused", sp.getBoolean(KEY_PAUSED, false))
                put("masterAppAutomationEnabled", sp.getBoolean(KEY_MASTER_APP_AUTOMATION, true))
                put("autoReplyMode", sp.getString(KEY_AUTO_REPLY_MODE, "MANUAL_APPROVAL") ?: "MANUAL_APPROVAL")
                put("contextWindowSize", sp.getInt(KEY_CONTEXT_WINDOW_SIZE, 4))
                put("sensitiveMessageApproval", sp.getBoolean(KEY_SENSITIVE_APPROVAL, true))
                put("financialProtectionEnabled", sp.getBoolean(KEY_FINANCIAL_PROTECTION, true))
                put("smartDelayEnabled", sp.getBoolean(KEY_SMART_DELAY, true))
                put("autoMatchLanguage", sp.getBoolean(KEY_AUTO_MATCH_LANG, true))
                put("replyLength", sp.getString(KEY_REPLY_LENGTH, "short") ?: "short")
                put("signatureEnabled", sp.getBoolean(KEY_SIG_ENABLED, false))
                put("diagnostics", FaizaMessagingDiagnostics.getJson(context))
                put(
                    "osRestrictionNote",
                    "Android battery optimization and OEM task killers may pause background listeners. Disable battery optimization for best reliability."
                )
            }
        }

        private fun ensureChannels(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            val statusChannel = NotificationChannel(
                CHANNEL_STATUS,
                "FAIZA Auto Reply Status",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shows when FAIZA Universal Auto Reply Agent is active."
            }
            val alertChannel = NotificationChannel(
                CHANNEL_ALERTS,
                "FAIZA Agent Safety Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Alerts when a required permission is revoked or a reply fails."
            }
            nm.createNotificationChannel(statusChannel)
            nm.createNotificationChannel(alertChannel)
        }

        private fun postRevocationAlert(context: Context, permissionKey: String, reason: String) {
            if (!FaizaPermissionManager.hasNotificationPermission(context)) return
            ensureChannels(context)
            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                putExtra("openPermissionCenter", true)
                putExtra("restorePermissionKey", permissionKey)
            }
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            val pi = PendingIntent.getActivity(context, 4312, openAppIntent, flags)
            val notif = NotificationCompat.Builder(context, CHANNEL_ALERTS)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("FAIZA Auto Reply Agent Stopped")
                .setContentText(reason)
                .setStyle(NotificationCompat.BigTextStyle().bigText(reason))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .addAction(0, "Restore Permission", pi)
                .build()
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
            try {
                nm.notify(NOTIF_ID_ALERT, notif)
            } catch (_: SecurityException) {
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        ensureChannels(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START
        if (action == ACTION_STOP) {
            activeInProcess = false
            prefs(this).edit().putBoolean(KEY_RUNNING, false).apply()
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        val requireAcc = intent?.getBooleanExtra(EXTRA_REQUIRE_ACCESSIBILITY, false)
            ?: prefs(this).getBoolean(KEY_REQUIRE_ACCESSIBILITY, false)
        val missing = getMissingRequiredPermissions(this, requireAcc)
        if (missing.isNotEmpty()) {
            activeInProcess = false
            prefs(this).edit().putBoolean(KEY_RUNNING, false).apply()
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        val notif = buildRunningNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(
                    NOTIF_ID_RUNNING,
                    notif,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                )
            } else {
                startForeground(NOTIF_ID_RUNNING, notif)
            }
        } catch (_: Throwable) {
            activeInProcess = false
            prefs(this).edit().putBoolean(KEY_RUNNING, false).apply()
            stopSelf()
            return START_NOT_STICKY
        }

        activeInProcess = true
        prefs(this).edit()
            .putBoolean(KEY_RUNNING, true)
            .putLong(KEY_STARTED_AT, System.currentTimeMillis())
            .apply()
        if (!FaizaNotificationListenerService.isConnected()) {
            FaizaNotificationListenerService.requestListenerRebind(this)
        }
        return START_STICKY
    }

    override fun onDestroy() {
        activeInProcess = false
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE)
            } else {
                @Suppress("DEPRECATION")
                stopForeground(true)
            }
        } catch (_: Exception) {
        }
    }

    private fun buildRunningNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        }
        val stopIntent = Intent(this, FaizaAutoReplyService::class.java).apply {
            action = ACTION_STOP
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val openPi = PendingIntent.getActivity(this, 4310, openIntent, flags)
        val stopPi = PendingIntent.getService(this, 4311, stopIntent, flags)
        return NotificationCompat.Builder(this, CHANNEL_STATUS)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("FAIZA Auto Reply Agent Active")
            .setContentText("Monitoring supported messaging notifications using inline replies.")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openPi)
            .addAction(0, "Disable Agent", stopPi)
            .build()
    }
}
