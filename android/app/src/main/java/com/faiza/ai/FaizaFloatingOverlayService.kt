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
import android.view.animation.DecelerateInterpolator
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import org.json.JSONObject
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
            if (!running && activeInstance == null) return
            val intent = Intent(context, FaizaFloatingOverlayService::class.java).apply {
                action = ACTION_HIDE
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {
                running = false
            }
        }

        @JvmOverloads
        fun updateOrbState(state: String, detail: String = "") {
            currentOrbState = state.uppercase()
            activeInstance?.applyStateVisual(currentOrbState, detail)
        }

        fun refreshConfig() {
            activeInstance?.applyCompanionPreferences()
        }
    }

    private var windowManager: WindowManager? = null
    private var rootContainer: LinearLayout? = null
    private var orbCoreView: FrameLayout? = null
    private var petImageView: ImageView? = null
    private var compactBadgeView: TextView? = null
    private var orbLabel: TextView? = null
    private var responseView: TextView? = null
    private var menuPanel: LinearLayout? = null
    private var typeBar: LinearLayout? = null
    private var typeInput: EditText? = null
    private var avatarChipView: TextView? = null
    private var talkChipView: TextView? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var pulseAnimator: ObjectAnimator? = null
    private var snapAnimator: ValueAnimator? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var menuVisible = false
    private var typeVisible = false
    private var avatarRingVisible = true
    private var overlayMicActive = false
    private var continuousTalkActive = false
    private var lastTapMs = 0L

    private val sleepRunnable = Runnable {
        if (running && !menuVisible && !overlayMicActive && !continuousTalkActive &&
            FaizaSpeechEngine.getState() == FaizaSpeechEngine.VoiceState.IDLE
        ) {
            updateOrbState("SLEEPING", "Tap to wake")
        }
    }

    override fun onCreate() {
        super.onCreate()
        activeInstance = this
        createChannel()
        FaizaSpeechEngine.ensureTts(this)
        FaizaSpeechEngine.setOverlayTranscriptHandler { text ->
            if (!overlayMicActive && !continuousTalkActive) {
                false
            } else {
                if (!continuousTalkActive) {
                    overlayMicActive = false
                }
                dispatchQueryToUnifiedBrain(text, source = if (continuousTalkActive) "overlay_talk" else "overlay_mic")
                true
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_HIDE) {
            overlayMicActive = false
            continuousTalkActive = false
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
            resetSleepTimer()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(sleepRunnable)
        FaizaSpeechEngine.setOverlayTranscriptHandler(null)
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

    private fun resetSleepTimer() {
        mainHandler.removeCallbacks(sleepRunnable)
        val timeoutSec = FaizaCompanionStore.getSleepTimeoutSec(this)
        mainHandler.postDelayed(sleepRunnable, timeoutSec * 1000L)
    }

    private fun applyCompanionPreferences() {
        mainHandler.post {
            val compact = FaizaCompanionStore.isFloatingCompact(this)
            compactBadgeView?.visibility = if (compact) View.GONE else View.VISIBLE
            startPulseAnimation()
            resetSleepTimer()
        }
    }

    private fun setOverlayFocusable(focusable: Boolean) {
        val wm = windowManager ?: return
        val lp = layoutParams ?: return
        val container = rootContainer ?: return
        val desiredFlags = if (focusable) {
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        } else {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
        }
        if (lp.flags != desiredFlags) {
            lp.flags = desiredFlags
            try {
                wm.updateViewLayout(container, lp)
            } catch (_: Exception) {
            }
        }
    }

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

        val screenW = resources.displayMetrics.widthPixels
        val screenH = resources.displayMetrics.heightPixels
        val orbSize = dp(64)
        val savedSide = FaizaCompanionStore.getFloatingSide(this)
        val savedYRatio = FaizaCompanionStore.getFloatingYRatio(this)

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = if (savedSide == "left") dp(12) else (screenW - orbSize - dp(12)).coerceAtLeast(dp(12))
            y = (screenH * savedYRatio).toInt().coerceIn(dp(64), (screenH - orbSize - dp(90)).coerceAtLeast(dp(80)))
        }
        layoutParams = params

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        // Left: Compact Floating Companion Stage
        val orbColumn = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }

        val orbFrame = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(orbSize, orbSize)
            setBackgroundColor(Color.TRANSPARENT)
        }

        val core = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(orbSize, orbSize)
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#1A9870FF"))
                setStroke(dp(2), Color.parseColor("#B78CFF"))
            }
            elevation = dp(8).toFloat()
            setPadding(dp(4), dp(4), dp(4), dp(4))
        }
        orbCoreView = core

        val mascot = ImageView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setImageResource(R.drawable.faiza_floating_pet)
            scaleType = ImageView.ScaleType.FIT_CENTER
            contentDescription = "FAIZA Floating Companion"
        }
        petImageView = mascot
        core.addView(mascot)
        orbFrame.addView(core)
        orbColumn.addView(orbFrame)

        val compactBadge = TextView(this).apply {
            text = "READY"
            textSize = 9f
            setTextColor(Color.parseColor("#77DDF7"))
            setPadding(dp(6), dp(2), dp(6), dp(2))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#CC0A0F1F"))
                cornerRadius = dp(8).toFloat()
                setStroke(1, Color.parseColor("#6677DDF7"))
            }
            visibility = if (FaizaCompanionStore.isFloatingCompact(this@FaizaFloatingOverlayService)) View.GONE else View.VISIBLE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                topMargin = dp(3)
            }
        }
        compactBadgeView = compactBadge
        orbColumn.addView(compactBadge)

        // Right: Expanded Assistant Control Panel
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            setPadding(dp(10), dp(10), dp(10), dp(10))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F00A0E1E"))
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), Color.parseColor("#889870FF"))
            }
            layoutParams = LinearLayout.LayoutParams(
                dp(276),
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(8)
            }
        }

        val stateHeader = TextView(this).apply {
            text = "FAIZA AI · READY"
            textSize = 11f
            setTextColor(Color.parseColor("#C4A5FF"))
            setPadding(dp(2), 0, dp(2), dp(4))
            paint.isFakeBoldText = true
        }
        orbLabel = stateHeader
        panel.addView(stateHeader)

        val responseBox = TextView(this).apply {
            text = "Tap Mic, Talk, Type, or Screen to work with FAIZA anywhere."
            textSize = 11f
            setTextColor(Color.parseColor("#D8E2F5"))
            setPadding(dp(8), dp(6), dp(8), dp(6))
            maxLines = 4
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#18FFFFFF"))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(8)
            }
        }
        responseView = responseBox
        panel.addView(responseBox)

        // Inline focusable Type input bar (collapsed until Type is tapped)
        val inputRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(8)
            }
        }
        val editBox = EditText(this).apply {
            hint = "Ask FAIZA anything..."
            setHintTextColor(Color.parseColor("#7D8BA8"))
            setTextColor(Color.parseColor("#EAF0FA"))
            textSize = 12f
            imeOptions = EditorInfo.IME_ACTION_SEND
            maxLines = 2
            setPadding(dp(8), dp(6), dp(8), dp(6))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#0F172A"))
                cornerRadius = dp(10).toFloat()
                setStroke(1, Color.parseColor("#6677DDF7"))
            }
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_SEND || actionId == EditorInfo.IME_ACTION_DONE) {
                    submitTypedOverlayQuery()
                    true
                } else false
            }
        }
        typeInput = editBox
        inputRow.addView(editBox)

        val sendBtn = TextView(this).apply {
            text = "Send"
            textSize = 11f
            paint.isFakeBoldText = true
            setTextColor(Color.parseColor("#070911"))
            setPadding(dp(10), dp(7), dp(10), dp(7))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#77DDF7"))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginStart = dp(6)
            }
            setOnClickListener { submitTypedOverlayQuery() }
        }
        inputRow.addView(sendBtn)
        typeBar = inputRow
        panel.addView(inputRow)

        fun makeActionChip(label: String, colorHex: String, onClick: (TextView) -> Unit): TextView {
            lateinit var tv: TextView
            tv = TextView(this).apply {
                text = label
                textSize = 10.5f
                gravity = Gravity.CENTER
                paint.isFakeBoldText = true
                setTextColor(Color.parseColor(colorHex))
                setPadding(dp(6), dp(6), dp(6), dp(6))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#20FFFFFF"))
                    cornerRadius = dp(9).toFloat()
                    setStroke(1, Color.parseColor("#25FFFFFF"))
                }
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = dp(4)
                }
                setOnClickListener {
                    resetSleepTimer()
                    onClick(tv)
                }
            }
            return tv
        }

        // Row 1: Mic, Talk, Type, Screen, Search
        val row1 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(5)
            }
        }
        row1.addView(makeActionChip("Mic", "#C4A5FF") {
            startSingleOverlayMic()
        })
        val talkBtn = makeActionChip("Talk", "#77DDF7") {
            toggleContinuousOverlayTalk()
        }
        talkChipView = talkBtn
        row1.addView(talkBtn)
        row1.addView(makeActionChip("Type", "#EAF0FA") {
            toggleTypeBar(!typeVisible)
        })
        row1.addView(makeActionChip("Screen", "#67DFFF") {
            runOverlayScreenAnalysis()
        })
        row1.addView(makeActionChip("Search", "#34D399") {
            runOverlaySearch()
        })
        panel.addView(row1)

        // Row 2: Quick Action, Avatar, Stop, App, Hide
        val row2 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        row2.addView(makeActionChip("Quick", "#FBBF24") {
            dispatchQueryToUnifiedBrain("Give me a quick personal briefing of my pending tasks and top focus right now.", "overlay_quick")
        })
        val avatarBtn = makeActionChip("Avatar", "#B78CFF") {
            avatarRingVisible = !avatarRingVisible
            orbCoreView?.background = if (avatarRingVisible) {
                GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#1A9870FF"))
                    setStroke(dp(2), Color.parseColor("#B78CFF"))
                }
            } else {
                GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.TRANSPARENT)
                }
            }
            avatarChipView?.text = if (avatarRingVisible) "Avatar" else "RingOff"
        }
        avatarChipView = avatarBtn
        row2.addView(avatarBtn)
        row2.addView(makeActionChip("Stop", "#FB7185") {
            overlayMicActive = false
            continuousTalkActive = false
            talkChipView?.text = "Talk"
            FaizaAutomationEngine.emergencyStopAll(this)
            responseView?.text = "Stopped voice, speech, and active actions."
        })
        row2.addView(makeActionChip("App", "#34D399") {
            toggleMenu(false)
            openMainApp("open_app")
        })
        row2.addView(makeActionChip("Hide", "#94A3B8") {
            stop(this)
        })
        panel.addView(row2)

        menuPanel = panel
        container.addView(orbColumn)
        container.addView(panel)

        // Drag + Magnetic Edge Snap + Double-Tap Mic + Single-Tap Expand/Wake
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        orbFrame.setOnTouchListener { _, event ->
            val lp = layoutParams ?: return@setOnTouchListener false
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    snapAnimator?.cancel()
                    resetSleepTimer()
                    if (currentOrbState == "SLEEPING" && FaizaCompanionStore.isWakeTouchEnabled(this)) {
                        updateOrbState("WAKING", "Hello!")
                    }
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
                    if (moved) {
                        snapOverlayToEdge(wm, container, lp, orbSize)
                    } else {
                        val now = System.currentTimeMillis()
                        if (now - lastTapMs < 260L) {
                            lastTapMs = 0L
                            toggleMenu(true)
                            startSingleOverlayMic()
                        } else {
                            lastTapMs = now
                            toggleMenu(!menuVisible)
                        }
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

    private fun startSingleOverlayMic() {
        if (!FaizaPermissionManager.hasMicrophonePermission(this)) {
            responseView?.text = "Microphone permission required. Open App to grant access."
            updateOrbState("ERROR", "Mic needed")
            return
        }
        continuousTalkActive = false
        talkChipView?.text = "Talk"
        if (overlayMicActive && FaizaSpeechEngine.getState() == FaizaSpeechEngine.VoiceState.LISTENING) {
            overlayMicActive = false
            FaizaSpeechEngine.stopListening()
        } else {
            overlayMicActive = true
            responseView?.text = "Listening... speak now"
            FaizaSpeechEngine.startListening(
                this,
                continuous = false,
                requireWakeWord = false,
                lang = FaizaCompanionStore.getLanguageTag(this)
            )
        }
        actionListener?.onOverlayAction("toggle_mic")
    }

    private fun toggleContinuousOverlayTalk() {
        if (!FaizaPermissionManager.hasMicrophonePermission(this)) {
            responseView?.text = "Microphone permission required."
            return
        }
        if (continuousTalkActive) {
            continuousTalkActive = false
            overlayMicActive = false
            talkChipView?.text = "Talk"
            FaizaSpeechEngine.stopListening()
            responseView?.text = "Talk mode paused."
        } else {
            continuousTalkActive = true
            overlayMicActive = true
            talkChipView?.text = "Live.."
            responseView?.text = "Live Talk active — speak anytime."
            FaizaSpeechEngine.startListening(
                this,
                continuous = true,
                requireWakeWord = false,
                lang = FaizaCompanionStore.getLanguageTag(this)
            )
        }
    }

    private fun toggleTypeBar(show: Boolean) {
        typeVisible = show
        typeBar?.visibility = if (show) View.VISIBLE else View.GONE
        if (show) {
            setOverlayFocusable(true)
            typeInput?.requestFocus()
            mainHandler.postDelayed({
                try {
                    val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                    typeInput?.let { imm?.showSoftInput(it, InputMethodManager.SHOW_IMPLICIT) }
                } catch (_: Exception) {
                }
            }, 90L)
        } else {
            try {
                val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                typeInput?.windowToken?.let { imm?.hideSoftInputFromWindow(it, 0) }
            } catch (_: Exception) {
            }
            setOverlayFocusable(false)
        }
    }

    private fun submitTypedOverlayQuery() {
        val query = typeInput?.text?.toString()?.trim().orEmpty()
        if (query.isEmpty()) return
        typeInput?.setText("")
        toggleTypeBar(false)
        dispatchQueryToUnifiedBrain(query, source = "overlay_type")
    }

    private fun runOverlaySearch() {
        val typed = typeInput?.text?.toString()?.trim().orEmpty()
        if (typed.isNotEmpty()) {
            typeInput?.setText("")
            toggleTypeBar(false)
            FaizaAutomationEngine.openChromeAndSearch(this, typed)
            responseView?.text = "Searching in Chrome: $typed"
            return
        }
        toggleTypeBar(true)
        typeInput?.hint = "Type query & tap Send, or tap Search again..."
        responseView?.text = "Enter a query below and tap Search or Send."
    }

    private fun runOverlayScreenAnalysis() {
        val acc = FaizaAccessibilityService.getInstance()
        if (acc != null) {
            val summaryObj = FaizaScreenInspector.readVisibleSummaryText(18)
            val appName = summaryObj.optString("appName", "current screen")
            val textSummary = summaryObj.optString("summaryText", "")
            val prompt = if (textSummary.isNotBlank()) {
                "Summarize what is on my current screen ($appName) and suggest the best next step."
            } else {
                "Inspect the foreground app ($appName) and guide me."
            }
            dispatchQueryToUnifiedBrain(
                prompt,
                source = "overlay_screen",
                screenSummary = "App=$appName | Visible=${textSummary.take(900)}"
            )
        } else {
            responseView?.text = "Accessibility not enabled — opening Screen Vision inside FAIZA."
            openMainApp("read_screen")
        }
        actionListener?.onOverlayAction("read_screen")
    }

    private fun dispatchQueryToUnifiedBrain(
        text: String,
        source: String,
        screenSummary: String = ""
    ) {
        mainHandler.post {
            updateOrbState("THINKING", text.take(22))
            responseView?.text = "Thinking..."
        }
        FaizaCompanionStore.postOverlayTurn(
            context = this,
            message = text,
            source = source,
            screenSummary = screenSummary,
            onSuccess = { result ->
                mainHandler.post {
                    responseView?.text = result.reply
                    resetSleepTimer()
                    FaizaSpeechEngine.speakWithPreset(
                        this,
                        result.reply,
                        result.voicePreset,
                        result.avatarState
                    )
                    // Sync updated turn into WebView if active
                    val detail = JSONObject().apply {
                        put("action", "overlay_turn_completed")
                        put("conversationId", result.conversationId)
                        put("userMessage", text)
                        put("reply", result.reply)
                    }
                    FaizaNativeBridge.dispatchEvent("faiza-overlay-action", detail)
                }
            },
            onError = { err ->
                mainHandler.post {
                    updateOrbState("ERROR", "Sync error")
                    responseView?.text = err
                    FaizaSpeechEngine.speakWithPreset(this, err, "Gentle", "ERROR")
                }
            }
        )
    }

    private fun snapOverlayToEdge(
        wm: WindowManager,
        container: View,
        lp: WindowManager.LayoutParams,
        orbSize: Int
    ) {
        val screenW = resources.displayMetrics.widthPixels
        val screenH = resources.displayMetrics.heightPixels.coerceAtLeast(1)
        val margin = dp(12)
        val isLeft = lp.x + orbSize / 2 < screenW / 2
        val targetX = if (isLeft) margin else (screenW - orbSize - margin).coerceAtLeast(margin)
        val clampedY = lp.y.coerceIn(dp(48), (screenH - orbSize - dp(80)).coerceAtLeast(dp(64)))
        lp.y = clampedY
        FaizaCompanionStore.saveFloatingPosition(
            this,
            if (isLeft) "left" else "right",
            clampedY.toFloat() / screenH.toFloat()
        )
        val startX = lp.x
        snapAnimator?.cancel()
        snapAnimator = ValueAnimator.ofInt(startX, targetX).apply {
            duration = 260L
            interpolator = DecelerateInterpolator()
            addUpdateListener { anim ->
                lp.x = anim.animatedValue as Int
                try {
                    wm.updateViewLayout(container, lp)
                } catch (_: Exception) {
                }
            }
            start()
        }
    }

    private fun toggleMenu(show: Boolean) {
        menuVisible = show
        menuPanel?.visibility = if (show) View.VISIBLE else View.GONE
        if (!show && typeVisible) {
            toggleTypeBar(false)
        }
        resetSleepTimer()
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
        val saver = FaizaCompanionStore.isBatterySaver(this)
        if (saver) {
            v.translationY = 0f
            v.scaleX = 1.0f
            v.scaleY = 1.0f
            return
        }
        pulseAnimator = ObjectAnimator.ofPropertyValuesHolder(
            v,
            PropertyValuesHolder.ofFloat(View.TRANSLATION_Y, 0f, -dp(5).toFloat()),
            PropertyValuesHolder.ofFloat(View.SCALE_X, 1.0f, 1.045f),
            PropertyValuesHolder.ofFloat(View.SCALE_Y, 1.0f, 1.045f)
        ).apply {
            duration = 1600L
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            start()
        }
    }

    private fun applyStateVisual(state: String, detail: String) {
        mainHandler.post {
            val (strokeHex, fillHex) = when (state) {
                "LISTENING" -> "#C084FC" to "#2E9870FF"
                "THINKING", "EXECUTING", "FOCUSED" -> "#A78BFA" to "#2A7C3AED"
                "SPEAKING" -> "#67DFFF" to "#2A9870FF"
                "HAPPY" -> "#34D399" to "#2610B981"
                "EXCITED" -> "#F472B6" to "#2EE879F9"
                "CURIOUS", "SURPRISED" -> "#38BDF8" to "#280EA5E9"
                "COMFORTING", "SAD" -> "#A78BFA" to "#248B5CF6"
                "PROFESSIONAL" -> "#60A5FA" to "#262563EB"
                "WAKING" -> "#77DDF7" to "#2E77DDF7"
                "SUCCESS" -> "#34D399" to "#2610B981"
                "ERROR" -> "#FB7185" to "#26F43F5E"
                "SLEEPING" -> "#6D28D9" to "#144C1D95"
                else -> "#B78CFF" to "#1A9870FF"
            }
            if (avatarRingVisible) {
                orbCoreView?.background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor(fillHex))
                    setStroke(dp(2), Color.parseColor(strokeHex))
                }
            }
            petImageView?.alpha = if (state == "SLEEPING") 0.72f else 1.0f
            compactBadgeView?.text = state
            orbLabel?.text = if (detail.isNotBlank()) "FAIZA AI · $state · ${detail.take(22)}" else "FAIZA AI · $state"
        }
    }

    private fun removeOverlay() {
        mainHandler.post {
            snapAnimator?.cancel()
            snapAnimator = null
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
            petImageView = null
            compactBadgeView = null
            orbLabel = null
            responseView = null
            menuPanel = null
            typeBar = null
            typeInput = null
            avatarChipView = null
            talkChipView = null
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
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val stopPi = PendingIntent.getService(this, 202, stopIntent, piFlags)

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("FAIZA Floating Assistant")
            .setContentText("System-wide assistant overlay is active")
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .addAction(0, "Hide Orb", stopPi)
            .build()
    }
}
