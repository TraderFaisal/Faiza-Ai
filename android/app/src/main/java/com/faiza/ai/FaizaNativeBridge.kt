package com.faiza.ai

import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import org.json.JSONObject
import java.lang.ref.WeakReference

object FaizaNativeBridge {
    private val mainHandler = Handler(Looper.getMainLooper())
    private var webViewRef: WeakReference<WebView>? = null
    private var attached = false

    fun attachWebView(webView: WebView?) {
        webViewRef = if (webView != null) WeakReference(webView) else null
        if (attached || webView == null) return
        attached = true

        FaizaSpeechEngine.setListener(object : FaizaSpeechEngine.SpeechEventListener {
            override fun onVoiceStateChanged(state: FaizaSpeechEngine.VoiceState, detail: String) {
                val payload = JSONObject().apply {
                    put("state", state.name)
                    put("detail", detail)
                    put("continuous", FaizaSpeechEngine.isContinuous())
                }
                dispatchEvent("faiza-voice-state", payload)
            }

            override fun onTranscript(text: String, isPartial: Boolean, wakeTriggered: Boolean) {
                val payload = JSONObject().apply {
                    put("text", text)
                    put("isPartial", isPartial)
                    put("wakeTriggered", wakeTriggered)
                    put("languageTag", FaizaSpeechEngine.getLanguageTag())
                }
                dispatchEvent("faiza-voice-transcript", payload)
            }

            override fun onSpeechError(code: Int, message: String) {
                val payload = JSONObject().apply {
                    put("code", code)
                    put("message", message)
                }
                dispatchEvent("faiza-voice-error", payload)
            }
        })

        FaizaFloatingOverlayService.setActionListener(object : FaizaFloatingOverlayService.Companion.OverlayActionListener {
            override fun onOverlayAction(action: String) {
                val payload = JSONObject().apply {
                    put("action", action)
                }
                dispatchEvent("faiza-overlay-action", payload)
            }
        })
    }

    fun detach() {
        webViewRef = null
    }

    fun hasActiveWebView(): Boolean = webViewRef?.get() != null

    fun emitEmergencyStop(reason: String) {
        val payload = JSONObject().apply {
            put("reason", reason)
        }
        dispatchEvent("faiza-emergency-stop", payload)
    }

    fun dispatchEvent(eventName: String, detail: JSONObject) {
        val wv = webViewRef?.get() ?: return
        val js = "window.dispatchEvent(new CustomEvent(${JSONObject.quote(eventName)}, { detail: ${detail} }));"
        mainHandler.post {
            try {
                wv.evaluateJavascript(js, null)
            } catch (_: Exception) {
            }
        }
    }
}
