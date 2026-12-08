package com.faiza.ai

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import org.json.JSONObject
import java.util.Locale
import java.util.UUID

object FaizaSpeechEngine {
    enum class VoiceState {
        IDLE,
        LISTENING,
        PROCESSING,
        EXECUTING,
        SPEAKING
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var speechRecognizer: SpeechRecognizer? = null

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

    interface SpeechEventListener {
        fun onVoiceStateChanged(state: VoiceState, detail: String)
        fun onTranscript(text: String, isPartial: Boolean, wakeTriggered: Boolean)
        fun onSpeechError(code: Int, message: String)
    }

    fun setListener(l: SpeechEventListener?) {
        listener = l
    }

    fun getState(): VoiceState = currentState

    fun isContinuous(): Boolean = continuousMode

    fun getLanguageTag(): String = languageTag

    fun setLanguageTag(tag: String) {
        if (tag.isNotBlank()) {
            languageTag = tag.trim()
            mainHandler.post {
                applyTtsLanguage()
            }
        }
    }

    fun setWakeWordRequired(required: Boolean) {
        wakeWordRequired = required
    }

    fun updateState(state: VoiceState, detail: String = "") {
        currentState = state
        listener?.onVoiceStateChanged(state, detail)
        FaizaFloatingOverlayService.updateOrbState(
            when (state) {
                VoiceState.IDLE -> "IDLE"
                VoiceState.LISTENING -> "LISTENING"
                VoiceState.PROCESSING -> "THINKING"
                VoiceState.EXECUTING -> "EXECUTING"
                VoiceState.SPEAKING -> "SPEAKING"
            },
            detail
        )
    }

    private fun applyTtsLanguage() {
        val engine = tts ?: return
        if (!ttsReady) return
        val locale = Locale.forLanguageTag(languageTag)
        val res = engine.setLanguage(locale)
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.setLanguage(Locale.US)
        }
    }

    fun ensureTts(context: Context, onReady: (() -> Unit)? = null) {
        mainHandler.post {
            if (tts != null && ttsReady) {
                onReady?.invoke()
                return@post
            }
            if (tts != null) {
                onReady?.invoke()
                return@post
            }
            val appCtx = context.applicationContext
            tts = TextToSpeech(appCtx) { status ->
                ttsReady = (status == TextToSpeech.SUCCESS)
                if (ttsReady) {
                    applyTtsLanguage()
                    tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                        override fun onStart(utteranceId: String?) {
                            updateState(VoiceState.SPEAKING, "Speaking")
                        }

                        override fun onDone(utteranceId: String?) {
                            if (continuousMode) {
                                mainHandler.postDelayed({
                                    if (continuousMode) {
                                        startListeningInternal(appCtx, continuousMode, wakeWordRequired, languageTag)
                                    }
                                }, 260L)
                            } else {
                                updateState(VoiceState.IDLE, "")
                            }
                        }

                        @Deprecated("Deprecated in Java")
                        override fun onError(utteranceId: String?) {
                            updateState(VoiceState.IDLE, "")
                        }
                    })
                    onReady?.invoke()
                }
            }
        }
    }

    fun speak(context: Context, text: String, rate: Float = 1.0f, pitch: Float = 1.0f) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        ensureTts(context) {
            mainHandler.post {
                try {
                    val engine = tts ?: return@post
                    // Pause recognizer briefly while speaking to avoid echo loop
                    speechRecognizer?.cancel()
                    applyTtsLanguage()
                    engine.setSpeechRate(rate.coerceIn(0.6f, 1.8f))
                    engine.setPitch(pitch.coerceIn(0.6f, 1.5f))
                    val id = "faiza_${UUID.randomUUID()}"
                    engine.speak(clean, TextToSpeech.QUEUE_FLUSH, null, id)
                } catch (_: Exception) {
                    updateState(VoiceState.IDLE, "")
                }
            }
        }
    }

    fun stopSpeaking() {
        mainHandler.post {
            try {
                tts?.stop()
            } catch (_: Exception) {
            }
            if (!continuousMode && currentState == VoiceState.SPEAKING) {
                updateState(VoiceState.IDLE, "")
            }
        }
    }

    fun startListening(
        context: Context,
        continuous: Boolean,
        requireWakeWord: Boolean,
        lang: String? = null
    ) {
        if (!lang.isNullOrBlank()) {
            languageTag = lang.trim()
        }
        continuousMode = continuous
        wakeWordRequired = requireWakeWord
        val appCtx = context.applicationContext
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

        // Duplicate command prevention within 1.8 seconds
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
            // Wake word required and not heard: keep listening silently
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
            // Pure wake-word greeting!
            updateState(VoiceState.SPEAKING, "হ্যাঁ জান, বলো। আমি শুনছি।")
            listener?.onTranscript(raw, false, true)
            speak(appCtx, "হ্যাঁ জান, বলো। আমি শুনছি।")
            return
        }

        updateState(VoiceState.EXECUTING, cleanedCommand.ifEmpty { raw })
        listener?.onTranscript(cleanedCommand.ifEmpty { raw }, false, hasWakeWord)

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
            try {
                tts?.stop()
                tts?.shutdown()
            } catch (_: Exception) {
            }
            tts = null
            ttsReady = false
        }
    }

    fun getStatusJson(): JSONObject {
        return JSONObject().apply {
            put("state", currentState.name)
            put("continuousMode", continuousMode)
            put("wakeWordRequired", wakeWordRequired)
            put("languageTag", languageTag)
            put("ttsReady", ttsReady)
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
