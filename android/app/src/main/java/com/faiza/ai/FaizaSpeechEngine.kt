package com.faiza.ai

import android.content.Context
import android.content.Intent
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import org.json.JSONObject
import java.util.Locale

object FaizaSpeechEngine {
    enum class VoiceState {
        IDLE,
        LISTENING,
        PROCESSING,
        EXECUTING,
        SPEAKING
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    // Robotic Android system TextToSpeech is permanently disabled.
    // All audible speech must come exclusively from the configured custom FAIZA voice engine.
    private val ttsReady = false
    private val nativeTtsDisabled = true
    private var speechRecognizer: SpeechRecognizer? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private var appContextRef: Context? = null

    @Volatile
    private var currentState: VoiceState = VoiceState.IDLE

    @Volatile
    private var continuousMode = false

    @Volatile
    private var wakeWordRequired = false

    @Volatile
    private var languageTag = "bn-BD"

    @Volatile
    private var lastTranscript = ""

    @Volatile
    private var lastTranscriptAtMs = 0L

    private var listener: SpeechEventListener? = null
    private var overlayTranscriptHandler: ((String) -> Boolean)? = null

    interface SpeechEventListener {
        fun onVoiceStateChanged(state: VoiceState, detail: String)
        fun onTranscript(text: String, isPartial: Boolean, wakeTriggered: Boolean)
        fun onSpeechError(code: Int, message: String)
    }

    private val audioFocusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
            AudioManager.AUDIOFOCUS_LOSS,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                if (currentState == VoiceState.SPEAKING) {
                    stopSpeaking()
                }
            }
        }
    }

    fun setListener(l: SpeechEventListener?) {
        listener = l
    }

    fun setOverlayTranscriptHandler(handler: ((String) -> Boolean)?) {
        overlayTranscriptHandler = handler
    }

    fun getState(): VoiceState = currentState

    fun isContinuous(): Boolean = continuousMode

    fun isTtsReady(): Boolean = ttsReady

    fun isSpeechRecognitionAvailable(context: Context): Boolean =
        SpeechRecognizer.isRecognitionAvailable(context.applicationContext)

    fun getLanguageTag(): String = languageTag

    fun setLanguageTag(tag: String) {
        if (tag.isNotBlank()) {
            val normalized = when (tag.trim().lowercase(Locale.ROOT)) {
                "auto", "bengali", "bn" -> "bn-BD"
                "english", "en" -> "en-US"
                "banglish" -> "bn-BD"
                else -> tag.trim()
            }
            languageTag = normalized
        }
    }

    fun setWakeWordRequired(required: Boolean) {
        wakeWordRequired = required
    }

    @JvmOverloads
    fun updateState(state: VoiceState, detail: String = "", customOrbState: String? = null) {
        currentState = state
        listener?.onVoiceStateChanged(state, detail)
        val orbState = customOrbState ?: when (state) {
            VoiceState.IDLE -> "IDLE"
            VoiceState.LISTENING -> "LISTENING"
            VoiceState.PROCESSING -> "THINKING"
            VoiceState.EXECUTING -> "EXECUTING"
            VoiceState.SPEAKING -> "SPEAKING"
        }
        FaizaFloatingOverlayService.updateOrbState(orbState, detail)
    }

    @JvmOverloads
    fun resolveEmotionPresetParams(preset: String, baseRate: Float = 0.94f): Pair<Float, Float> {
        val (rateMul, pitch) = when (preset.trim().lowercase(Locale.ROOT)) {
            "happy" -> 1.06f to 1.09f
            "excited" -> 1.14f to 1.16f
            "gentle" -> 0.90f to 0.98f
            "comforting" -> 0.86f to 0.95f
            "serious" -> 0.94f to 0.90f
            "professional" -> 1.00f to 0.97f
            "curious" -> 1.04f to 1.10f
            "calm" -> 0.88f to 0.94f
            "sleepy" -> 0.80f to 0.88f
            else -> 1.00f to 1.03f // Normal
        }
        return (baseRate * rateMul).coerceIn(0.65f, 1.55f) to pitch.coerceIn(0.70f, 1.40f)
    }

    private fun abandonAudioFocus(ctx: Context?) {
        val safeCtx = ctx ?: appContextRef ?: return
        val am = safeCtx.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                audioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
            } else {
                @Suppress("DEPRECATION")
                am.abandonAudioFocus(audioFocusChangeListener)
            }
        } catch (_: Exception) {
        }
    }

    @JvmOverloads
    fun ensureTts(context: Context, onReady: (() -> Unit)? = null) {
        appContextRef = context.applicationContext
        // Native Android TextToSpeech initialization is permanently disabled.
        onReady?.invoke()
    }

    @JvmOverloads
    fun speak(
        context: Context,
        text: String,
        rate: Float = 0.94f,
        pitch: Float = 1.02f,
        customOrbState: String? = null
    ) {
        // Strictly blocked: Android system/robotic TTS must never speak.
        appContextRef = context.applicationContext
        val clean = text.trim()
        if (clean.isEmpty()) return
        val detail = JSONObject().apply {
            put("blocked", true)
            put("reason", "Native Android robotic TTS is permanently disabled. Exclusive custom FAIZA voice required.")
            put("preview", clean.take(60))
        }
        FaizaNativeBridge.dispatchEvent("faiza-native-tts-blocked", detail)
    }

    @JvmOverloads
    fun speakWithPreset(
        context: Context,
        text: String,
        preset: String = "Normal",
        customOrbState: String? = null
    ) {
        speak(context, text, 1.0f, 1.0f, customOrbState)
    }

    fun stopSpeaking() {
        mainHandler.post {
            abandonAudioFocus(appContextRef)
            if (!continuousMode && currentState == VoiceState.SPEAKING) {
                updateState(VoiceState.IDLE, "")
            }
        }
    }

    @JvmOverloads
    fun startListening(
        context: Context,
        continuous: Boolean,
        requireWakeWord: Boolean,
        lang: String? = null
    ) {
        if (!lang.isNullOrBlank()) {
            setLanguageTag(lang)
        }
        continuousMode = continuous
        wakeWordRequired = requireWakeWord
        val appCtx = context.applicationContext
        appContextRef = appCtx
        mainHandler.post {
            startListeningInternal(appCtx, continuous, requireWakeWord, languageTag)
        }
    }

    private fun startListeningInternal(
        appCtx: Context,
        continuous: Boolean,
        requireWakeWord: Boolean,
        lang: String
    ) {
        if (!FaizaPermissionManager.hasMicrophonePermission(appCtx)) {
            continuousMode = false
            updateState(VoiceState.IDLE, "Microphone permission required")
            listener?.onSpeechError(-1, "Microphone permission not granted.")
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(appCtx)) {
            continuousMode = false
            updateState(VoiceState.IDLE, "Speech recognition service unavailable")
            listener?.onSpeechError(-2, "Android SpeechRecognizer service is unavailable on this device.")
            return
        }

        // Barge-in: abandon focus when starting mic (native robotic TTS is disabled)
        abandonAudioFocus(appCtx)

        try {
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        }

        val sr = SpeechRecognizer.createSpeechRecognizer(appCtx)
        speechRecognizer = sr
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                updateState(
                    VoiceState.LISTENING,
                    if (requireWakeWord) "Waiting for \"Hey Faiza\"" else "Listening..."
                )
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {
                if (currentState == VoiceState.LISTENING) {
                    updateState(VoiceState.PROCESSING, "Processing speech...")
                }
            }

            override fun onError(error: Int) {
                val msg = mapError(error)
                if (continuousMode && (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)) {
                    mainHandler.postDelayed({
                        if (continuousMode) {
                            startListeningInternal(appCtx, true, wakeWordRequired, languageTag)
                        }
                    }, 380L)
                    return
                }
                if (continuousMode && (error == SpeechRecognizer.ERROR_CLIENT || error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY)) {
                    mainHandler.postDelayed({
                        if (continuousMode) {
                            startListeningInternal(appCtx, true, wakeWordRequired, languageTag)
                        }
                    }, 700L)
                    return
                }
                continuousMode = false
                updateState(VoiceState.IDLE, msg)
                listener?.onSpeechError(error, msg)
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val spoken = matches?.firstOrNull()?.trim() ?: ""
                if (spoken.isNotEmpty()) {
                    handleRecognizedText(appCtx, spoken)
                } else if (continuousMode) {
                    mainHandler.postDelayed({
                        if (continuousMode) {
                            startListeningInternal(appCtx, true, wakeWordRequired, languageTag)
                        }
                    }, 300L)
                } else {
                    updateState(VoiceState.IDLE, "")
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val partial = partialResults
                    ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()
                    ?.trim() ?: ""
                if (partial.isNotEmpty()) {
                    listener?.onTranscript(partial, true, false)
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, appCtx.packageName)
        }
        try {
            sr.startListening(intent)
        } catch (e: Exception) {
            continuousMode = false
            updateState(VoiceState.IDLE, e.message ?: "Failed to start recognizer")
            listener?.onSpeechError(-3, e.message ?: "Failed to start recognizer")
        }
    }

    private fun handleRecognizedText(appCtx: Context, raw: String) {
        val now = System.currentTimeMillis()
        val norm = raw.lowercase(Locale.ROOT).trim()

        if (norm == lastTranscript && (now - lastTranscriptAtMs) < 1800L) {
            if (continuousMode) {
                mainHandler.postDelayed({
                    if (continuousMode) startListeningInternal(appCtx, true, wakeWordRequired, languageTag)
                }, 320L)
            } else {
                updateState(VoiceState.IDLE, "")
            }
            return
        }
        lastTranscript = norm
        lastTranscriptAtMs = now

        val wakeRegex = Regex("^(hey\\s+faiza|hi\\s+faiza|ok\\s+faiza|faiza|হে\\s*ফাইজা|ফাইজা)[,\\s!.:;-]*(.*)$", RegexOption.IGNORE_CASE)
        val match = wakeRegex.find(raw)
        val hasWakeWord = match != null

        if (wakeWordRequired && !hasWakeWord) {
            if (continuousMode) {
                mainHandler.postDelayed({
                    if (continuousMode) startListeningInternal(appCtx, true, true, languageTag)
                }, 250L)
            } else {
                updateState(VoiceState.IDLE, "")
            }
            return
        }

        val cleanedCommand = if (match != null) {
            match.groupValues[2].trim()
        } else {
            raw
        }

        if (hasWakeWord && cleanedCommand.isEmpty()) {
            updateState(VoiceState.IDLE, "Listening...")
            listener?.onTranscript(raw, false, true)
            // Do NOT speak robotic Android TTS greeting; let the exclusive custom voice engine respond if active.
            return
        }

        val finalUtterance = cleanedCommand.ifEmpty { raw }

        // If the Floating Overlay initiated this mic/talk session, handle orchestration directly even in background
        val handledByOverlay = overlayTranscriptHandler?.invoke(finalUtterance) == true
        if (handledByOverlay) {
            listener?.onTranscript(finalUtterance, false, hasWakeWord)
            return
        }

        updateState(VoiceState.EXECUTING, finalUtterance)
        listener?.onTranscript(finalUtterance, false, hasWakeWord)

        if (continuousMode && currentState != VoiceState.SPEAKING) {
            mainHandler.postDelayed({
                if (continuousMode && currentState != VoiceState.SPEAKING) {
                    startListeningInternal(appCtx, true, wakeWordRequired, languageTag)
                }
            }, 900L)
        } else if (!continuousMode) {
            updateState(VoiceState.IDLE, "")
        }
    }

    fun stopListening() {
        continuousMode = false
        mainHandler.post {
            try {
                speechRecognizer?.stopListening()
                speechRecognizer?.cancel()
                speechRecognizer?.destroy()
            } catch (_: Exception) {
            }
            speechRecognizer = null
            if (currentState != VoiceState.SPEAKING) {
                updateState(VoiceState.IDLE, "")
            }
        }
    }

    fun destroyAll() {
        stopListening()
        mainHandler.post {
            abandonAudioFocus(appContextRef)
        }
    }

    fun getStatusJson(): JSONObject {
        return JSONObject().apply {
            put("state", currentState.name)
            put("continuousMode", continuousMode)
            put("wakeWordRequired", wakeWordRequired)
            put("languageTag", languageTag)
            put("ttsReady", false)
            put("nativeTtsDisabled", nativeTtsDisabled)
        }
    }

    private fun mapError(code: Int): String = when (code) {
        SpeechRecognizer.ERROR_AUDIO -> "Microphone audio error."
        SpeechRecognizer.ERROR_CLIENT -> "Speech recognizer client reset."
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Microphone permission required."
        SpeechRecognizer.ERROR_NETWORK -> "Network unavailable for cloud speech recognition."
        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Speech recognition network timeout."
        SpeechRecognizer.ERROR_NO_MATCH -> "Didn't catch clear speech."
        SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "Speech recognizer busy."
        SpeechRecognizer.ERROR_SERVER -> "Speech server error."
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech detected."
        else -> "Speech recognition error ($code)."
    }
}
