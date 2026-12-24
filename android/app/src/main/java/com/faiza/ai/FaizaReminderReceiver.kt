package com.faiza.ai

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Calendar

class FaizaReminderReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_FIRE = "com.faiza.ai.ACTION_REMINDER_FIRE"
        const val ACTION_SNOOZE = "com.faiza.ai.ACTION_REMINDER_SNOOZE"
        const val ACTION_DONE = "com.faiza.ai.ACTION_REMINDER_DONE"
        const val CHANNEL_ID = "faiza_reminders"
        private const val EXTRA_ITEM_ID = "itemId"
        private const val EXTRA_TITLE = "title"
        private const val EXTRA_BODY = "body"
        private const val EXTRA_REPEAT = "repeatRule"
        private const val EXTRA_SPEAK = "speakAloud"

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(NotificationManager::class.java) ?: return
                if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                    val ch = NotificationChannel(
                        CHANNEL_ID,
                        "FAIZA Reminders & Alarms",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Scheduled reminders, daily briefings, and recurring companion notifications."
                        enableVibration(true)
                    }
                    nm.createNotificationChannel(ch)
                }
            }
        }

        private fun requestCodeFor(itemId: String): Int =
            (itemId.hashCode() and 0x0FFFFFFF).coerceAtLeast(1000)

        @JvmOverloads
        fun scheduleAlarm(
            context: Context,
            itemId: String,
            title: String,
            body: String,
            triggerAtMs: Long,
            repeatRule: String = "none",
            speakAloud: Boolean = false
        ): Boolean {
            ensureChannel(context)
            val appCtx = context.applicationContext
            val alarmMgr = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
            val fireAt = triggerAtMs.coerceAtLeast(System.currentTimeMillis() + 5000L)

            val intent = Intent(appCtx, FaizaReminderReceiver::class.java).apply {
                action = ACTION_FIRE
                putExtra(EXTRA_ITEM_ID, itemId)
                putExtra(EXTRA_TITLE, title)
                putExtra(EXTRA_BODY, body)
                putExtra(EXTRA_REPEAT, repeatRule)
                putExtra(EXTRA_SPEAK, speakAloud)
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val pi = PendingIntent.getBroadcast(appCtx, requestCodeFor(itemId), intent, flags)

            return try {
                val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    alarmMgr.canScheduleExactAlarms()
                } else {
                    true
                }
                if (canExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmMgr.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmMgr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
                } else {
                    alarmMgr.set(AlarmManager.RTC_WAKEUP, fireAt, pi)
                }
                true
            } catch (_: SecurityException) {
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        alarmMgr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fireAt, pi)
                    } else {
                        alarmMgr.set(AlarmManager.RTC_WAKEUP, fireAt, pi)
                    }
                    true
                } catch (_: Exception) {
                    false
                }
            } catch (_: Exception) {
                false
            }
        }

        fun cancelAlarm(context: Context, itemId: String) {
            val appCtx = context.applicationContext
            val alarmMgr = appCtx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val intent = Intent(appCtx, FaizaReminderReceiver::class.java).apply {
                action = ACTION_FIRE
            }
            val flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            val pi = PendingIntent.getBroadcast(appCtx, requestCodeFor(itemId), intent, flags)
            if (pi != null) {
                alarmMgr.cancel(pi)
                pi.cancel()
            }
        }

        fun canScheduleExact(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
            return am.canScheduleExactAlarms()
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        ensureChannel(context)
        val action = intent.action ?: return
        val itemId = intent.getStringExtra(EXTRA_ITEM_ID) ?: "reminder"
        val title = intent.getStringExtra(EXTRA_TITLE) ?: "FAIZA Reminder"
        val body = intent.getStringExtra(EXTRA_BODY) ?: "You have a scheduled task reminder."
        val repeatRule = intent.getStringExtra(EXTRA_REPEAT) ?: "none"
        val speakAloud = intent.getBooleanExtra(EXTRA_SPEAK, false)
        val notifId = requestCodeFor(itemId)

        when (action) {
            ACTION_DONE -> {
                NotificationManagerCompat.from(context).cancel(notifId)
                return
            }

            ACTION_SNOOZE -> {
                NotificationManagerCompat.from(context).cancel(notifId)
                val snoozeAt = System.currentTimeMillis() + 10 * 60 * 1000L
                scheduleAlarm(context, itemId, title, body, snoozeAt, repeatRule, speakAloud)
                return
            }

            ACTION_FIRE -> {
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                val openIntent = Intent(context, MainActivity::class.java).apply {
                    this.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                    putExtra("overlayAction", "open_tasks")
                }
                val openPi = PendingIntent.getActivity(context, notifId + 1, openIntent, flags)

                val snoozeIntent = Intent(context, FaizaReminderReceiver::class.java).apply {
                    this.action = ACTION_SNOOZE
                    putExtra(EXTRA_ITEM_ID, itemId)
                    putExtra(EXTRA_TITLE, title)
                    putExtra(EXTRA_BODY, body)
                    putExtra(EXTRA_REPEAT, repeatRule)
                    putExtra(EXTRA_SPEAK, speakAloud)
                }
                val snoozePi = PendingIntent.getBroadcast(context, notifId + 2, snoozeIntent, flags)

                val doneIntent = Intent(context, FaizaReminderReceiver::class.java).apply {
                    this.action = ACTION_DONE
                    putExtra(EXTRA_ITEM_ID, itemId)
                }
                val donePi = PendingIntent.getBroadcast(context, notifId + 3, doneIntent, flags)

                if (FaizaPermissionManager.hasNotificationPermission(context)) {
                    val notif = NotificationCompat.Builder(context, CHANNEL_ID)
                        .setSmallIcon(R.mipmap.ic_launcher)
                        .setContentTitle(title)
                        .setContentText(body)
                        .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setAutoCancel(true)
                        .setContentIntent(openPi)
                        .addAction(0, "Snooze 10m", snoozePi)
                        .addAction(0, "Done", donePi)
                        .build()
                    try {
                        NotificationManagerCompat.from(context).notify(notifId, notif)
                    } catch (_: SecurityException) {
                    }
                }

                // Native robotic TTS is permanently disabled; reminders alert via system notification only.
                if (speakAloud) {
                    FaizaNativeBridge.dispatchEvent(
                        "faiza-custom-voice-reminder",
                        org.json.JSONObject().apply {
                            put("title", title)
                            put("body", body)
                        }
                    )
                }

                // Auto-reschedule recurring reminders
                val nextTrigger = computeNextOccurrence(repeatRule)
                if (nextTrigger != null) {
                    scheduleAlarm(context, itemId, title, body, nextTrigger, repeatRule, speakAloud)
                }
            }
        }
    }

    private fun computeNextOccurrence(repeatRule: String): Long? {
        val cal = Calendar.getInstance()
        return when (repeatRule.lowercase()) {
            "daily" -> {
                cal.add(Calendar.DAY_OF_YEAR, 1)
                cal.timeInMillis
            }
            "weekly" -> {
                cal.add(Calendar.WEEK_OF_YEAR, 1)
                cal.timeInMillis
            }
            "weekdays" -> {
                do {
                    cal.add(Calendar.DAY_OF_YEAR, 1)
                    val dow = cal.get(Calendar.DAY_OF_WEEK)
                } while (dow == Calendar.SATURDAY || dow == Calendar.SUNDAY)
                cal.timeInMillis
            }
            else -> null
        }
    }
}
