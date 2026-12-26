package com.faiza.ai

import android.content.Context
import org.json.JSONObject

/**
 * Privacy-safe diagnostics store for the native Android messaging & auto-reply pipeline.
 *
 * Strictly stores operational metadata and sanitized error reasons ONLY.
 * Never persists API keys, auth tokens, passwords, OTP codes, or private message text.
 */
object FaizaMessagingDiagnostics {
    private const val PREFS_NAME = "faiza_messaging_diagnostics"

    private const val KEY_INCOMING_STATUS = "incomingDetectionStatus"
    private const val KEY_AI_STATUS = "aiReplyStatus"
    private const val KEY_REMOTE_INPUT_STATUS = "remoteInputStatus"
    private const val KEY_SEND_STATUS = "messageSendStatus"
    private const val KEY_LAST_INCOMING_AT = "lastIncomingTimestamp"
    private const val KEY_LAST_REPLY_AT = "lastReplyTimestamp"
    private const val KEY_LAST_TARGET_PKG = "lastTargetPackage"
    private const val KEY_LAST_TARGET_APP = "lastTargetAppName"
    private const val KEY_LAST_FAILURE_CATEGORY = "lastFailureCategory"
    private const val KEY_LAST_FAILURE_REASON = "lastFailureReason"
    private const val KEY_LAST_ERROR = "lastError"
    private const val KEY_LAST_MECHANISM = "lastMechanism"
    private const val KEY_INCOMING_COUNT = "incomingCount"
    private const val KEY_REPLIED_COUNT = "repliedCount"
    private const val KEY_FAILED_COUNT = "failedCount"
    private const val KEY_DUPLICATE_SKIPPED_COUNT = "duplicateSkippedCount"
    private const val KEY_SENSITIVE_BLOCKED_COUNT = "sensitiveBlockedCount"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun recordIncomingDetected(
        context: Context,
        packageName: String,
        hasRemoteInput: Boolean,
        timestampMs: Long = System.currentTimeMillis()
    ) {
        val sp = prefs(context)
        sp.edit()
            .putString(KEY_INCOMING_STATUS, "Working")
            .putString(KEY_REMOTE_INPUT_STATUS, if (hasRemoteInput) "Supported" else "Unsupported")
            .putLong(KEY_LAST_INCOMING_AT, timestampMs)
            .putString(KEY_LAST_TARGET_PKG, packageName.take(120))
            .putString(KEY_LAST_TARGET_APP, FaizaNotificationParser.resolveAppName(packageName))
            .putInt(KEY_INCOMING_COUNT, sp.getInt(KEY_INCOMING_COUNT, 0) + 1)
            .apply()
    }

    fun recordDuplicateSkipped(context: Context) {
        val sp = prefs(context)
        sp.edit().putInt(KEY_DUPLICATE_SKIPPED_COUNT, sp.getInt(KEY_DUPLICATE_SKIPPED_COUNT, 0) + 1).apply()
    }

    fun recordSensitiveBlocked(context: Context, packageName: String) {
        val sp = prefs(context)
        sp.edit()
            .putString(KEY_LAST_TARGET_PKG, packageName.take(120))
            .putString(KEY_LAST_TARGET_APP, FaizaNotificationParser.resolveAppName(packageName))
            .putString(KEY_LAST_FAILURE_CATEGORY, "sensitive_message_blocked")
            .putString(KEY_LAST_FAILURE_REASON, "Blocked OTP, password, banking, or security notification.")
            .putInt(KEY_SENSITIVE_BLOCKED_COUNT, sp.getInt(KEY_SENSITIVE_BLOCKED_COUNT, 0) + 1)
            .apply()
    }

    fun recordAiResult(
        context: Context,
        ok: Boolean,
        failureCategory: String = "",
        reason: String = ""
    ) {
        val editor = prefs(context).edit()
            .putString(KEY_AI_STATUS, if (ok) "Working" else "Failed")
        if (!ok) {
            val safeReason = FaizaNotificationParser.sanitizeDiagnosticError(reason, 200)
            editor.putString(KEY_LAST_FAILURE_CATEGORY, failureCategory.take(60))
            editor.putString(KEY_LAST_FAILURE_REASON, safeReason)
            editor.putString(KEY_LAST_ERROR, safeReason)
        }
        editor.apply()
    }

    fun recordSendOutcome(
        context: Context,
        packageName: String,
        sent: Boolean,
        mechanism: String,
        failureCategory: String = "",
        reason: String = "",
        timestampMs: Long = System.currentTimeMillis()
    ) {
        val sp = prefs(context)
        val editor = sp.edit()
            .putString(KEY_SEND_STATUS, if (sent) "Success" else "Failure")
            .putString(KEY_LAST_TARGET_PKG, packageName.take(120))
            .putString(KEY_LAST_TARGET_APP, FaizaNotificationParser.resolveAppName(packageName))
            .putString(KEY_LAST_MECHANISM, mechanism.take(40))
        if (sent) {
            editor.putLong(KEY_LAST_REPLY_AT, timestampMs)
            editor.putInt(KEY_REPLIED_COUNT, sp.getInt(KEY_REPLIED_COUNT, 0) + 1)
            editor.putString(KEY_LAST_FAILURE_CATEGORY, "")
            editor.putString(KEY_LAST_FAILURE_REASON, "")
        } else {
            val safeReason = FaizaNotificationParser.sanitizeDiagnosticError(reason, 200)
            editor.putInt(KEY_FAILED_COUNT, sp.getInt(KEY_FAILED_COUNT, 0) + 1)
            editor.putString(KEY_LAST_FAILURE_CATEGORY, failureCategory.take(60))
            editor.putString(KEY_LAST_FAILURE_REASON, safeReason)
            editor.putString(KEY_LAST_ERROR, safeReason)
        }
        editor.apply()
    }

    fun recordError(context: Context, packageName: String, category: String, reason: String) {
        val safeReason = FaizaNotificationParser.sanitizeDiagnosticError(reason, 200)
        prefs(context).edit()
            .putString(KEY_LAST_TARGET_PKG, packageName.take(120))
            .putString(KEY_LAST_TARGET_APP, FaizaNotificationParser.resolveAppName(packageName))
            .putString(KEY_LAST_FAILURE_CATEGORY, category.take(60))
            .putString(KEY_LAST_FAILURE_REASON, safeReason)
            .putString(KEY_LAST_ERROR, safeReason)
            .apply()
    }

    fun clear(context: Context) {
        prefs(context).edit().clear().apply()
    }

    fun getJson(context: Context): JSONObject {
        val sp = prefs(context)
        val listenerConnected = FaizaNotificationListenerService.isConnected()
        val notifAccess = FaizaNotificationListenerService.isNotificationAccessEnabled(context)
        val accEnabled = FaizaPermissionManager.isAccessibilityEnabled(context) &&
            FaizaPermissionManager.isAccessibilityConnected()
        return JSONObject().apply {
            put("notificationAccessGranted", notifAccess)
            put("notificationListenerStatus", if (listenerConnected) "Connected" else "Disconnected")
            put("accessibilityServiceStatus", if (accEnabled) "Enabled" else "Disabled")
            put("incomingDetectionStatus", sp.getString(KEY_INCOMING_STATUS, "Idle") ?: "Idle")
            put("aiReplyStatus", sp.getString(KEY_AI_STATUS, "Idle") ?: "Idle")
            put("remoteInputStatus", sp.getString(KEY_REMOTE_INPUT_STATUS, "Unknown") ?: "Unknown")
            put("messageSendStatus", sp.getString(KEY_SEND_STATUS, "Idle") ?: "Idle")
            put("lastIncomingTimestamp", sp.getLong(KEY_LAST_INCOMING_AT, 0L))
            put("lastReplyTimestamp", sp.getLong(KEY_LAST_REPLY_AT, 0L))
            put("lastTargetPackage", sp.getString(KEY_LAST_TARGET_PKG, "") ?: "")
            put("lastTargetAppName", sp.getString(KEY_LAST_TARGET_APP, "") ?: "")
            put("lastFailureCategory", sp.getString(KEY_LAST_FAILURE_CATEGORY, "") ?: "")
            put("lastFailureReason", sp.getString(KEY_LAST_FAILURE_REASON, "") ?: "")
            put("lastError", sp.getString(KEY_LAST_ERROR, "") ?: "")
            put("lastMechanism", sp.getString(KEY_LAST_MECHANISM, "NONE") ?: "NONE")
            put("incomingCount", sp.getInt(KEY_INCOMING_COUNT, 0))
            put("repliedCount", sp.getInt(KEY_REPLIED_COUNT, 0))
            put("failedCount", sp.getInt(KEY_FAILED_COUNT, 0))
            put("duplicateSkippedCount", sp.getInt(KEY_DUPLICATE_SKIPPED_COUNT, 0))
            put("sensitiveBlockedCount", sp.getInt(KEY_SENSITIVE_BLOCKED_COUNT, 0))
            put("autoReplyServiceRunning", FaizaAutoReplyService.isRunning(context))
            put("batteryOptimizationIgnored", FaizaPermissionManager.isBatteryOptimizationIgnored(context))
            put("companionAuthSynced", FaizaCompanionStore.hasSyncedAuth(context))
            put("checkedAt", System.currentTimeMillis())
        }
    }
}
