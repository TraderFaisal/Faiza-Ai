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

class FaizaForegroundVoiceService : Service() {

    companion object {
        const val ACTION_START = "com.faiza.ai.ACTION_START_BG_VOICE"
        const val ACTION_STOP = "com.faiza.ai.ACTION_STOP_BG_VOICE"
        const val ACTION_PTT = "com.faiza.ai.ACTION_PTT_VOICE"
        const val EXTRA_WAKE_WORD = "wakeWord"
        const val EXTRA_LANG = "lang"
        const val EXTRA_CONTINUOUS = "continuous"

        private const val CHANNEL_ID = "faiza_background_voice_channel"
        private const val NOTIF_ID = 4211

        @Volatile
        private var running = false

        fun isRunning(): Boolean = running

        fun start(context: Context, continuous: Boolean, wakeWord: Boolean, lang: String) {
            val intent = Intent(context, FaizaForegroundVoiceService::class.java).apply {
                action = ACTION_START
                putExtra(EXTRA_CONTINUOUS, continuous)
                putExtra(EXTRA_WAKE_WORD, wakeWord)
                putExtra(EXTRA_LANG, lang)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            if (!running) return
            val intent = Intent(context, FaizaForegroundVoiceService::class.java).apply {
                action = ACTION_STOP
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {
                running = false
                FaizaSpeechEngine.stopListening()
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START
        if (action == ACTION_STOP) {
            running = false
            FaizaSpeechEngine.stopListening()
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        if (!FaizaPermissionManager.hasMicrophonePermission(this)) {
            running = false
            stopForegroundCompat()
            stopSelf()
            return START_NOT_STICKY
        }

        val wakeWord = intent?.getBooleanExtra(EXTRA_WAKE_WORD, true) ?: true
        val continuous = if (action == ACTION_PTT) false else (intent?.getBooleanExtra(EXTRA_CONTINUOUS, true) ?: true)
        val lang = intent?.getStringExtra(EXTRA_LANG) ?: FaizaSpeechEngine.getLanguageTag()

        val notif = buildNotification(wakeWord, continuous)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (_: Throwable) {
            running = false
            stopSelf()
            return START_NOT_STICKY
        }

        running = true
        FaizaSpeechEngine.ensureTts(this)
        FaizaSpeechEngine.startListening(this, continuous, wakeWord, lang)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        FaizaSpeechEngine.stopListening()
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

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java) ?: return
            if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                val ch = NotificationChannel(
                    CHANNEL_ID,
                    "FAIZA Voice Assistant",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Visible notification shown while FAIZA voice microphone service is active."
                    setShowBadge(false)
                }
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun buildNotification(wakeWord: Boolean, continuous: Boolean): Notification {
        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val openPi = PendingIntent.getActivity(this, 101, openAppIntent, piFlags)

        val stopIntent = Intent(this, FaizaForegroundVoiceService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPi = PendingIntent.getService(this, 102, stopIntent, piFlags)

        val statusText = when {
            !continuous -> "Push-to-Talk active — listening once"
            wakeWord -> "Background Listening active · Say \"Hey Faiza\""
            else -> "Continuous Voice Listening active"
        }

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("FAIZA Voice Assistant Active")
            .setContentText(statusText)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openPi)
            .addAction(0, "Stop Mic", stopPi)
            .build()
    }
}
