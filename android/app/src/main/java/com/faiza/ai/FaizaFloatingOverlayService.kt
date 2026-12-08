package com.faiza.ai

import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import kotlin.math.abs

class FaizaFloatingOverlayService : Service() {

    companion object {
        const val ACTION_SHOW = "com.faiza.ai.ACTION_SHOW_ORB"
        const val ACTION_HIDE = "com.faiza.ai.ACTION_HIDE_ORB"
        private const val CHANNEL_ID = "faiza_floating_orb_channel"
        private const val NOTIF_ID = 4215

        @Volatile
        private var running = false

        @Volatile
        private var currentOrbState = "IDLE"

        @Volatile
        private var activeInstance: FaizaFloatingOverlayService? = null

        private var actionListener: OverlayActionListener? = null

        interface OverlayActionListener {
            fun onOverlayAction(action: String)
        }

        fun setActionListener(listener: OverlayActionListener?) {
            actionListener = listener
        }

        fun isRunning(): Boolean = running

        fun getCurrentState(): String = currentOrbState

        fun start(context: Context): Boolean {
            if (!FaizaPermissionManager.hasOverlayPermission(context)) return false
            val intent = Intent(context, FaizaFloatingOverlayService::class.java).apply {
                action = ACTION_SHOW
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
            return true
        }

        fun stop(context: Context) {
            val intent = Intent(context, FaizaFloatingOverlayService::class.java).apply {
                action = ACTION_HIDE
            }
            context.startService(intent)
        }

        fun updateOrbState(state: String, detail: String = "") {
            currentOrbState = state.uppercase()
            activeInstance?.applyStateVisual(currentOrbState, detail)
        }
    }

    private var windowManager: WindowManager? = null
    private var rootContainer: LinearLayout? = null
    private var orbCoreView: View? = null
    private var orbLabel: TextView? = null
    private var menuPanel: LinearLayout? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var pulseAnimator: ObjectAnimator? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var menuVisible = false

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        createChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_HIDE) {
            removeOverlay()
            stopForegroundCompat()
            running = false
            stopSelf()
            return START_NOT_STICKY
        }

        if (!FaizaPermissionManager.hasOverlayPermission(this)) {
            running = false
            stopSelf()
            return START_NOT_STICKY
        }

        val notif = buildNotification()
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
            } else {
                startForeground(NOTIF_ID, notif)
            }
        } catch (_: Throwable) {
            running = false
            stopSelf()
            return START_NOT_STICKY
        }

        running = true
        mainHandler.post {
            ensureOverlayCreated()
            applyStateVisual(currentOrbState, "")
        }
        return START_STICKY
    }

    override fun onDestroy() {
        activeInstance = null
        running = false
        removeOverlay()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    private fun ensureOverlayCreated() {
        if (rootContainer != null) return
        val wm = getSystemService(Context.WINDOW_SERVICE) as? WindowManager ?: return
        windowManager = wm

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(18)
            y = dp(180)
        }
        layoutParams = params

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        // Holographic Orb Badge
        val orbSize = dp(58)
        val orbFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(orbSize, orbSize)
        }

        val glowDrawable = GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(Color.parseColor("#67DFFF"), Color.parseColor("#9870FF"))
        ).apply {
            shape = GradientDrawable.OVAL
            setStroke(dp(2), Color.parseColor("#CCF4FF"))
        }

        val core = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(orbSize, orbSize)
            background = glowDrawable
            elevation = dp(10).toFloat()
        }
        orbCoreView = core

        val glyph = TextView(this).apply {
            text = "F"
            textSize = 18f
            setTextColor(Color.parseColor("#070911"))
            gravity = Gravity.CENTER
            paint.isFakeBoldText = true
        }
        core.addView(glyph)
        orbFrame.addView(core)

        // Compact Pill Action Menu (hidden until orb tapped)
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            setPadding(dp(10), dp(8), dp(10), dp(8))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#E60B1020"))
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), Color.parseColor("#6667DFFF"))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(8)
            }
        }

        val stateHeader = TextView(this).apply {
            text = "FAIZA · IDLE"
            textSize = 11f
            setTextColor(Color.parseColor("#77DDF7"))
            setPadding(dp(4), dp(2), dp(4), dp(6))
            paint.isFakeBoldText = true
        }
        orbLabel = stateHeader
        panel.addView(stateHeader)

        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }

        fun addActionChip(label: String, colorHex: String, onClick: () -> Unit) {
            val btn = TextView(this).apply {
                text = label
                textSize = 11f
                setTextColor(Color.parseColor(colorHex))
                setPadding(dp(9), dp(6), dp(9), dp(6))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#22FFFFFF"))
                    cornerRadius = dp(10).toFloat()
                }
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    marginEnd = dp(5)
                }
                setOnClickListener {
                    onClick()
                    toggleMenu(false)
                }
            }
            row.addView(btn)
        }

        addActionChip("Mic", "#67DFFF") {
            if (FaizaSpeechEngine.getState() == FaizaSpeechEngine.VoiceState.LISTENING) {
                FaizaSpeechEngine.stopListening()
            } else {
                FaizaSpeechEngine.startListening(this, continuous = false, requireWakeWord = false)
            }
            actionListener?.onOverlayAction("toggle_mic")
        }

        addActionChip("Screen", "#C4A5FF") {
            actionListener?.onOverlayAction("read_screen")
            openMainApp("read_screen")
        }

        addActionChip("Stop", "#FB7185") {
            FaizaAutomationEngine.emergencyStopAll(this)
            actionListener?.onOverlayAction("emergency_stop")
        }

        addActionChip("App", "#34D399") {
            openMainApp("open_app")
        }

        addActionChip("Hide", "#94A3B8") {
            stop(this)
        }

        panel.addView(row)
        menuPanel = panel

        container.addView(orbFrame)
        container.addView(panel)

        // Draggable + Tap to expand
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        orbFrame.setOnTouchListener { _, event ->
            val lp = layoutParams ?: return@setOnTouchListener false
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = lp.x
                    initialY = lp.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).toInt()
                    val dy = (event.rawY - touchY).toInt()
                    if (abs(dx) > 10 || abs(dy) > 10) moved = true
                    lp.x = initialX + dx
                    lp.y = initialY + dy
                    try {
                        wm.updateViewLayout(container, lp)
                    } catch (_: Exception) {
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) {
                        toggleMenu(!menuVisible)
                    }
                    true
                }
                else -> false
            }
        }

        rootContainer = container
        try {
            wm.addView(container, params)
            startPulseAnimation()
        } catch (_: Exception) {
            rootContainer = null
        }
    }

    private fun toggleMenu(show: Boolean) {
        menuVisible = show
        menuPanel?.visibility = if (show) View.VISIBLE else View.GONE
    }

    private fun openMainApp(overlayAction: String) {
        try {
            val intent = Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("overlayAction", overlayAction)
            }
            startActivity(intent)
        } catch (_: Exception) {
        }
    }

    private fun startPulseAnimation() {
        val v = orbCoreView ?: return
        pulseAnimator?.cancel()
        pulseAnimator = ObjectAnimator.ofPropertyValuesHolder(
            v,
            PropertyValuesHolder.ofFloat(View.SCALE_X, 1.0f, 1.08f),
            PropertyValuesHolder.ofFloat(View.SCALE_Y, 1.0f, 1.08f)
        ).apply {
            duration = 950L
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }
    }

    private fun applyStateVisual(state: String, detail: String) {
        mainHandler.post {
            val colors = when (state) {
                "LISTENING" -> intArrayOf(Color.parseColor("#22D3EE"), Color.parseColor("#0EA5E9"))
                "THINKING" -> intArrayOf(Color.parseColor("#A78BFA"), Color.parseColor("#7C3AED"))
                "EXECUTING" -> intArrayOf(Color.parseColor("#F59E0B"), Color.parseColor("#EC4899"))
                "SPEAKING" -> intArrayOf(Color.parseColor("#34D399"), Color.parseColor("#06B6D4"))
                "SUCCESS" -> intArrayOf(Color.parseColor("#10B981"), Color.parseColor("#34D399"))
                "ERROR" -> intArrayOf(Color.parseColor("#F43F5E"), Color.parseColor("#E11D48"))
                else -> intArrayOf(Color.parseColor("#67DFFF"), Color.parseColor("#9870FF"))
            }
            orbCoreView?.background = GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                colors
            ).apply {
                shape = GradientDrawable.OVAL
                setStroke(dp(2), Color.parseColor("#EEF9FF"))
            }
            orbLabel?.text = if (detail.isNotBlank()) "FAIZA · $state · ${detail.take(26)}" else "FAIZA · $state"
        }
    }

    private fun removeOverlay() {
        mainHandler.post {
            pulseAnimator?.cancel()
            pulseAnimator = null
            val v = rootContainer
            if (v != null) {
                try {
                    windowManager?.removeView(v)
                } catch (_: Exception) {
                }
            }
            rootContainer = null
            orbCoreView = null
            orbLabel = null
            menuPanel = null
        }
    }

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
                    "FAIZA Floating Orb",
                    NotificationManager.IMPORTANCE_MIN
                ).apply {
                    description = "Keeps the draggable FAIZA Floating AI Orb active above other apps."
                    setShowBadge(false)
                }
                nm.createNotificationChannel(ch)
            }
        }
    }

    private fun buildNotification(): Notification {
        val stopIntent = Intent(this, FaizaFloatingOverlayService::class.java).apply {
            action = ACTION_HIDE
        }
        val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        val stopPi = PendingIntent.getService(this, 202, stopIntent, piFlags)

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("FAIZA Floating Assistant")
            .setContentText("Holographic Orb overlay is active")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .addAction(0, "Hide Orb", stopPi)
            .build()
    }
}
