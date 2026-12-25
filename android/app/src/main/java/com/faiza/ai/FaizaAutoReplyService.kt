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

        private const val CHANNEL_STATUS = "faiza_auto_reply_status"
        private const val CHANNEL_ALERTS = "faiza_auto_reply_alerts"
        private const val NOTIF_ID_RUNNING = 4310
        private const val NOTIF_ID_ALERT = 4311

        @Volatile
        private var activeInProcess = false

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
                return JSONObject().apply {
                    put("started", false)
                    put("missingPermissions", errArr)
                    put("error", "Cannot start Universal Auto Reply Agent: missing required permissions.")
                }
            }

            val pkgJson = JSONArray()
            allowedPackages.filter { it.isNotBlank() }.forEach { pkgJson.put(it.trim()) }
            prefs(context).edit()
                .putString(KEY_ALLOWED_PACKAGES, pkgJson.toString())
                .putBoolean(KEY_ALLOW_OTHER_COMPATIBLE, allowOtherCompatible)
                .putBoolean(KEY_REQUIRE_ACCESSIBILITY, requireAccessibility)
                .remove(KEY_LAST_REVOKED_KEY)
                .remove(KEY_LAST_REVOKED_REASON)
                .remove(KEY_LAST_REVOKED_AT)
                .apply()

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
                JSONObject().apply {
                    put("started", false)
                    put("error", e.message ?: "Unable to start Auto Reply foreground service.")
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
                // Service may already be stopped
            }
        }

        fun clearStoredData(context: Context) {
            stop(context)
            prefs(context).edit().clear().apply()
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
