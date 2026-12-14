package com.faiza.ai

import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.inputmethodservice.InputMethodService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.TextView

class FaizaInputMethodService : InputMethodService() {

    private enum class KbLang { EN, BN, BANGLISH }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var currentLang: KbLang = KbLang.EN
    private var shifted = false
    private var symbolsMode = false
    private var speechRecognizer: SpeechRecognizer? = null
    private var isDictating = false

    private var rootLayout: LinearLayout? = null
    private var keysContainer: LinearLayout? = null
    private var statusLabel: TextView? = null
    private var langToggleBtn: TextView? = null
    private var micBtn: TextView? = null
    private var previewStrip: LinearLayout? = null
    private var previewTextView: TextView? = null
    private var pendingPreviewText: String = ""

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            resources.displayMetrics
        ).toInt()

    override fun onCreateInputView(): View {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#080C18"))
            setPadding(dp(6), dp(6), dp(6), dp(10))
        }
        rootLayout = root

        // 1. Top FAIZA AI Toolbar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), dp(2), dp(4), dp(6))
        }

        val langBtn = makeToolbarPill("EN", "#77DDF7", "#142238") {
            currentLang = when (currentLang) {
                KbLang.EN -> KbLang.BN
                KbLang.BN -> KbLang.BANGLISH
                KbLang.BANGLISH -> KbLang.EN
            }
            symbolsMode = false
            updateLangBadge()
            rebuildKeyboardRows()
        }
        langToggleBtn = langBtn
        topBar.addView(langBtn)

        val voiceBtn = makeToolbarPill("Mic", "#C4A5FF", "#1E1638") {
            toggleDictation()
        }
        micBtn = voiceBtn
        topBar.addView(voiceBtn)

        val aiScroller = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val aiRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        aiRow.addView(makeToolbarPill("Grammar", "#77DDF7", "#111A2E") { runAiAssist("grammar") })
        aiRow.addView(makeToolbarPill("Friendly", "#A78BFA", "#1B1330") { runAiAssist("rewrite_friendly") })
        aiRow.addView(makeToolbarPill("Formal", "#77DDF7", "#111A2E") { runAiAssist("rewrite_formal") })
        aiRow.addView(makeToolbarPill("→ বাংলা", "#34D399", "#0D2420") { runAiAssist("translate_bn") })
        aiRow.addView(makeToolbarPill("→ EN", "#34D399", "#0D2420") { runAiAssist("translate_en") })
        aiRow.addView(makeToolbarPill("Reply", "#F472B6", "#2B1228") { runAiAssist("reply_suggestion") })
        aiScroller.addView(aiRow)
        topBar.addView(aiScroller)

        root.addView(topBar)

        // Status Line
        val statusTv = TextView(this).apply {
            text = "FAIZA AI Keyboard · Tap Grammar or Translate for editable preview"
            textSize = 10.5f
            setTextColor(Color.parseColor("#8FA1C4"))
            setPadding(dp(8), 0, dp(8), dp(4))
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        statusLabel = statusTv
        root.addView(statusTv)

        // 2. Manual AI / Dictation Preview Strip (requires explicit Insert tap)
        val preview = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            setPadding(dp(8), dp(6), dp(8), dp(6))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#13192D"))
                cornerRadius = dp(12).toFloat()
                setStroke(dp(1), Color.parseColor("#77DDF7"))
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(6)
            }
        }
        val previewTv = TextView(this).apply {
            textSize = 12.5f
            setTextColor(Color.parseColor("#EAF0FA"))
            maxLines = 3
            ellipsize = TextUtils.TruncateAt.END
        }
        previewTextView = previewTv
        preview.addView(previewTv)

        val previewActions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.END
            setPadding(0, dp(5), 0, 0)
        }
        previewActions.addView(makeToolbarPill("Replace", "#070911", "#77DDF7") {
            commitPreview(replaceExisting = true)
        })
        previewActions.addView(makeToolbarPill("Insert", "#070911", "#B78CFF") {
            commitPreview(replaceExisting = false)
        })
        previewActions.addView(makeToolbarPill("Dismiss", "#CBD5E1", "#242B3D") {
            hidePreview()
        })
        preview.addView(previewActions)
        previewStrip = preview
        root.addView(preview)

        // 3. Key Grid Container
        val keysBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        keysContainer = keysBox
        root.addView(keysBox)

        updateLangBadge()
        rebuildKeyboardRows()
        return root
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        updateLangBadge()
    }

    override fun onDestroy() {
        stopDictation()
        super.onDestroy()
    }

    private fun makeToolbarPill(
        label: String,
        fgHex: String,
        bgHex: String,
        onClick: () -> Unit
    ): TextView {
        return TextView(this).apply {
            text = label
            textSize = 11f
            paint.isFakeBoldText = true
            setTextColor(Color.parseColor(fgHex))
            setPadding(dp(10), dp(6), dp(10), dp(6))
            background = GradientDrawable().apply {
                setColor(Color.parseColor(bgHex))
                cornerRadius = dp(10).toFloat()
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = dp(5)
            }
            setOnClickListener { onClick() }
        }
    }

    private fun updateLangBadge() {
        langToggleBtn?.text = when (currentLang) {
            KbLang.EN -> "EN"
            KbLang.BN -> "বাংলা"
            KbLang.BANGLISH -> "Banglish"
        }
    }

    private fun showPreview(text: String, note: String) {
        pendingPreviewText = text
        mainHandler.post {
            previewTextView?.text = text
            previewStrip?.visibility = View.VISIBLE
            statusLabel?.text = note
        }
    }

    private fun hidePreview() {
        pendingPreviewText = ""
        mainHandler.post {
            previewStrip?.visibility = View.GONE
            statusLabel?.text = "FAIZA AI Keyboard · Ready (${currentLang.name})"
        }
    }

    private fun commitPreview(replaceExisting: Boolean) {
        val text = pendingPreviewText
        if (text.isBlank()) return
        val ic = currentInputConnection ?: return
        if (replaceExisting) {
            val before = ic.getTextBeforeCursor(500, 0)?.length ?: 0
            val after = ic.getTextAfterCursor(500, 0)?.length ?: 0
            ic.deleteSurroundingText(before, after)
        }
        ic.commitText(text, 1)
        hidePreview()
    }

    private fun runAiAssist(action: String) {
        val ic = currentInputConnection
        val before = ic?.getTextBeforeCursor(600, 0)?.toString().orEmpty()
        val after = ic?.getTextAfterCursor(300, 0)?.toString().orEmpty()
        val combined = (pendingPreviewText.ifBlank { before + after }).trim()

        if (combined.isEmpty()) {
            statusLabel?.text = "Type or dictate some text first, then tap an AI tool."
            return
        }

        statusLabel?.text = "FAIZA AI thinking..."
        FaizaCompanionStore.postKeyboardAssist(
            context = this,
            text = combined,
            action = action,
            onSuccess = { suggestion ->
                showPreview(suggestion, "AI ready — tap Insert or Replace to commit")
            },
            onError = { err ->
                mainHandler.post {
                    statusLabel?.text = err
                }
            }
        )
    }

    private fun toggleDictation() {
        if (isDictating) {
            stopDictation()
            return
        }
        if (!FaizaPermissionManager.hasMicrophonePermission(this)) {
            statusLabel?.text = "Microphone permission needed (grant inside FAIZA app)."
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            statusLabel?.text = "Speech recognizer unavailable on this device."
            return
        }

        isDictating = true
        micBtn?.text = "Stop Mic"
        statusLabel?.text = if (currentLang == KbLang.BN) "Listening (বাংলা)..." else "Listening..."

        try {
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        }
        val sr = SpeechRecognizer.createSpeechRecognizer(this)
        speechRecognizer = sr
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {
                statusLabel?.text = "Transcribing..."
            }

            override fun onError(error: Int) {
                isDictating = false
                micBtn?.text = "Mic"
                statusLabel?.text = "Voice capture ended."
            }

            override fun onResults(results: Bundle?) {
                isDictating = false
                micBtn?.text = "Mic"
                val spoken = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()?.trim().orEmpty()
                if (spoken.isNotEmpty()) {
                    showPreview(spoken, "Dictated — tap Insert or refine with AI")
                } else {
                    statusLabel?.text = "No clear speech heard."
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {
                val p = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    ?.firstOrNull()?.trim().orEmpty()
                if (p.isNotEmpty()) {
                    statusLabel?.text = p
                }
            }

            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val lang = if (currentLang == KbLang.BN) "bn-BD" else "en-US"
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, packageName)
        }
        try {
            sr.startListening(intent)
        } catch (_: Exception) {
            isDictating = false
            micBtn?.text = "Mic"
            statusLabel?.text = "Could not start voice dictation."
        }
    }

    private fun stopDictation() {
        isDictating = false
        mainHandler.post { micBtn?.text = "Mic" }
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.cancel()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
        }
        speechRecognizer = null
    }

    private fun rebuildKeyboardRows() {
        val box = keysContainer ?: return
        box.removeAllViews()

        val rows: List<List<String>> = when {
            symbolsMode -> listOf(
                listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
                listOf("@", "#", "$", "_", "&", "-", "+", "(", ")", "/"),
                listOf("*", "\"", "'", ":", ";", "!", "?", ",", "⌫"),
                listOf("ABC", "SPACE", ".", "↵")
            )

            currentLang == KbLang.BN -> listOf(
                listOf("অ", "আ", "ই", "ঈ", "উ", "এ", "ও", "া", "ি", "ু", "ে", "ো"),
                listOf("ক", "খ", "গ", "ঘ", "চ", "জ", "ট", "ত", "দ", "ধ", "ন"),
                listOf("প", "ফ", "ব", "ভ", "ম", "য", "র", "ল", "শ", "স", "হ"),
                listOf("123", "ং", "্", "SPACE", "।", "⌫", "↵")
            )

            else -> {
                val r1 = listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")
                val r2 = listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")
                val r3 = listOf("⇧", "z", "x", "c", "v", "b", "n", "m", "⌫")
                val r4 = listOf("123", ",", "SPACE", ".", "↵")
                listOf(
                    r1.map { if (shifted) it.uppercase() else it },
                    r2.map { if (shifted) it.uppercase() else it },
                    r3.map { if (shifted && it.length == 1 && it[0].isLetter()) it.uppercase() else it },
                    r4
                )
            }
        }

        for (rowKeys in rows) {
            val rowLayout = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    topMargin = dp(4)
                }
            }

            for (keyLabel in rowKeys) {
                val weight = when (keyLabel) {
                    "SPACE" -> 3.6f
                    "⇧", "⌫", "123", "ABC", "↵" -> 1.45f
                    else -> 1.0f
                }
                val isAction = keyLabel in setOf("⇧", "⌫", "123", "ABC", "↵")
                val bgHex = when (keyLabel) {
                    "↵" -> "#7C3AED"
                    "⇧" -> if (shifted) "#3B2870" else "#171E33"
                    else -> if (isAction) "#171E33" else "#101627"
                }
                val btn = TextView(this).apply {
                    text = if (keyLabel == "SPACE") {
                        if (currentLang == KbLang.BN) "স্পেস (FAIZA)" else "FAIZA Space"
                    } else {
                        keyLabel
                    }
                    textSize = if (keyLabel == "SPACE") 12f else 15f
                    gravity = Gravity.CENTER
                    setTextColor(Color.parseColor("#EAF0FA"))
                    setPadding(0, dp(10), 0, dp(10))
                    background = GradientDrawable().apply {
                        setColor(Color.parseColor(bgHex))
                        cornerRadius = dp(8).toFloat()
                        setStroke(1, Color.parseColor("#284060"))
                    }
                    layoutParams = LinearLayout.LayoutParams(
                        0,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        weight
                    ).apply {
                        marginStart = dp(2)
                        marginEnd = dp(2)
                    }
                    setOnClickListener { handleKeyPress(keyLabel) }
                }
                rowLayout.addView(btn)
            }
            box.addView(rowLayout)
        }
    }

    private fun handleKeyPress(key: String) {
        val ic = currentInputConnection ?: return
        when (key) {
            "SPACE" -> ic.commitText(" ", 1)
            "⌫" -> ic.deleteSurroundingText(1, 0)
            "↵" -> {
                val actionId = currentInputEditorInfo?.imeOptions?.and(EditorInfo.IME_MASK_ACTION) ?: EditorInfo.IME_ACTION_NONE
                if (actionId == EditorInfo.IME_ACTION_SEND ||
                    actionId == EditorInfo.IME_ACTION_SEARCH ||
                    actionId == EditorInfo.IME_ACTION_GO ||
                    actionId == EditorInfo.IME_ACTION_DONE
                ) {
                    ic.performEditorAction(actionId)
                } else {
                    ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
                    ic.sendKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ENTER))
                }
            }
            "⇧" -> {
                shifted = !shifted
                rebuildKeyboardRows()
            }
            "123" -> {
                symbolsMode = true
                rebuildKeyboardRows()
            }
            "ABC" -> {
                symbolsMode = false
                rebuildKeyboardRows()
            }
            else -> {
                ic.commitText(key, 1)
                if (shifted && currentLang != KbLang.BN) {
                    shifted = false
                    rebuildKeyboardRows()
                }
            }
        }
    }
}
