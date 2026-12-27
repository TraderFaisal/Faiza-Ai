package com.faiza.ai

import android.content.Context
import android.content.SharedPreferences
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object FaizaCompanionStore {
    private const val PREFS_NAME = "faiza_companion_ctx"
    private val networkExecutor = Executors.newCachedThreadPool()

    private fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun saveContext(context: Context, data: JSONObject) {
        val editor = prefs(context).edit()
        if (data.has("serverOrigin")) editor.putString("serverOrigin", data.optString("serverOrigin", "").trim().trimEnd('/'))
        if (data.has("authToken")) editor.putString("authToken", data.optString("authToken", "").trim())
        if (data.has("conversationId")) editor.putString("conversationId", data.optString("conversationId", "").trim())
        if (data.has("deviceId")) editor.putString("deviceId", data.optString("deviceId", "").trim())
        if (data.has("deviceProof")) editor.putString("deviceProof", data.optString("deviceProof", "").trim())
        if (data.has("gmailAccessToken")) editor.putString("gmailAccessToken", data.optString("gmailAccessToken", "").trim())
        if (data.has("languageTag")) editor.putString("languageTag", data.optString("languageTag", "bn-BD").trim())
        if (data.has("voicePreset")) editor.putString("voicePreset", data.optString("voicePreset", "Normal").trim())
        if (data.has("voiceRate")) editor.putFloat("voiceRate", data.optDouble("voiceRate", 0.92).toFloat())
        if (data.has("sleepTimeoutSec")) editor.putInt("sleepTimeoutSec", data.optInt("sleepTimeoutSec", 45).coerceIn(10, 600))
        if (data.has("floatingCompact")) editor.putBoolean("floatingCompact", data.optBoolean("floatingCompact", false))
        if (data.has("floatingSide")) editor.putString("floatingSide", data.optString("floatingSide", "right"))
        if (data.has("floatingYRatio")) editor.putFloat("floatingYRatio", data.optDouble("floatingYRatio", 0.78).toFloat().coerceIn(0.08f, 0.88f))
        if (data.has("batterySaver")) editor.putBoolean("batterySaver", data.optBoolean("batterySaver", false))
        if (data.has("wakeTouch")) editor.putBoolean("wakeTouch", data.optBoolean("wakeTouch", true))
        if (data.has("wakeVoice")) editor.putBoolean("wakeVoice", data.optBoolean("wakeVoice", true))
        if (data.has("avatarMode")) editor.putString("avatarMode", data.optString("avatarMode", "human_hologram"))
        if (data.has("userName")) editor.putString("userName", data.optString("userName", ""))
        editor.apply()

        val lang = getLanguageTag(context)
        if (lang.isNotBlank()) {
            FaizaSpeechEngine.setLanguageTag(lang)
        }
    }

    fun getServerOrigin(context: Context): String =
        prefs(context).getString("serverOrigin", "")?.trim().orEmpty()

    fun getAuthToken(context: Context): String =
        prefs(context).getString("authToken", "")?.trim().orEmpty()

    fun getConversationId(context: Context): String =
        prefs(context).getString("conversationId", "")?.trim().orEmpty()

    fun setConversationId(context: Context, convId: String) {
        if (convId.isNotBlank()) {
            prefs(context).edit().putString("conversationId", convId.trim()).apply()
        }
    }

    fun getLanguageTag(context: Context): String =
        prefs(context).getString("languageTag", "bn-BD")?.ifBlank { "bn-BD" } ?: "bn-BD"

    fun getVoicePreset(context: Context): String =
        prefs(context).getString("voicePreset", "Normal")?.ifBlank { "Normal" } ?: "Normal"

    fun getVoiceRate(context: Context): Float =
        prefs(context).getFloat("voiceRate", 0.92f).coerceIn(0.65f, 1.5f)

    fun getSleepTimeoutSec(context: Context): Int =
        prefs(context).getInt("sleepTimeoutSec", 45).coerceIn(10, 600)

    fun isFloatingCompact(context: Context): Boolean =
        prefs(context).getBoolean("floatingCompact", false)

    fun getFloatingSide(context: Context): String =
        prefs(context).getString("floatingSide", "right") ?: "right"

    fun getFloatingYRatio(context: Context): Float =
        prefs(context).getFloat("floatingYRatio", 0.78f).coerceIn(0.08f, 0.88f)

    fun saveFloatingPosition(context: Context, side: String, yRatio: Float) {
        prefs(context).edit()
            .putString("floatingSide", if (side == "left") "left" else "right")
            .putFloat("floatingYRatio", yRatio.coerceIn(0.08f, 0.88f))
            .apply()
    }

    fun isBatterySaver(context: Context): Boolean =
        prefs(context).getBoolean("batterySaver", false)

    fun isWakeTouchEnabled(context: Context): Boolean =
        prefs(context).getBoolean("wakeTouch", true)

    fun hasSyncedAuth(context: Context): Boolean =
        getServerOrigin(context).isNotBlank() && getAuthToken(context).isNotBlank()

    fun getKeyboardImeStatus(context: Context): JSONObject {
        val pkg = context.packageName
        val expectedId = "$pkg/.FaizaInputMethodService"
        val expectedFullId = "$pkg/com.faiza.ai.FaizaInputMethodService"
        var enabled = false
        var selected = false
        var activeImeId = ""

        try {
            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            val enabledList = imm?.enabledInputMethodList ?: emptyList()
            enabled = enabledList.any { info ->
                info.packageName == pkg || info.id == expectedId || info.id == expectedFullId
            }
        } catch (_: Exception) {
        }

        try {
            activeImeId = Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.DEFAULT_INPUT_METHOD
            ) ?: ""
            selected = activeImeId == expectedId ||
                    activeImeId == expectedFullId ||
                    activeImeId.startsWith("$pkg/")
        } catch (_: Exception) {
        }

        return JSONObject().apply {
            put("installed", true)
            put("enabled", enabled)
            put("selectedAsDefault", selected)
            put("activeImeId", activeImeId)
            put("packageName", pkg)
            put("serviceId", expectedFullId)
        }
    }

    data class OverlayTurnResult(
        val conversationId: String,
        val reply: String,
        val voicePreset: String,
        val avatarState: String,
        val model: String
    )

    @JvmOverloads
    fun postOverlayTurn(
        context: Context,
        message: String,
        source: String = "android_overlay",
        screenSummary: String = "",
        onSuccess: (OverlayTurnResult) -> Unit,
        onError: (String) -> Unit
    ) {
        val appCtx = context.applicationContext
        val origin = getServerOrigin(appCtx)
        val token = getAuthToken(appCtx)
        if (origin.isBlank() || token.isBlank()) {
            onError("Open FAIZA app and sign in first to sync assistant brain.")
            return
        }

        networkExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val payload = JSONObject().apply {
                    put("message", message.trim())
                    put("source", source)
                    val convId = getConversationId(appCtx)
                    if (convId.isNotBlank()) put("conversationId", convId)
                    if (screenSummary.isNotBlank()) put("screenSummary", screenSummary)
                    put("companionContext", JSONObject().apply {
                        put("inputSource", "overlay")
                        put("devicePlatform", "Android")
                    })
                }
                val url = URL("$origin/api/companion/overlay-turn")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 35000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                    val devId = prefs(appCtx).getString("deviceId", "").orEmpty()
                    val devProof = prefs(appCtx).getString("deviceProof", "").orEmpty()
                    val gmailToken = prefs(appCtx).getString("gmailAccessToken", "").orEmpty()
                    if (devId.isNotBlank()) setRequestProperty("X-Device-Id", devId)
                    if (devProof.isNotBlank()) setRequestProperty("X-Device-Proof", devProof)
                    if (gmailToken.isNotBlank()) setRequestProperty("X-Gmail-Access-Token", gmailToken)
                }
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }

                val code = conn.responseCode
                val stream = if (code >= 400) conn.errorStream else conn.inputStream
                val rawBody = if (stream != null) {
                    BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
                } else ""

                if (code !in 200..299) {
                    val errMsg = try {
                        JSONObject(rawBody).optString("error", "Server error ($code)")
                    } catch (_: Exception) {
                        "Server returned HTTP $code"
                    }
                    onError(errMsg)
                    return@execute
                }

                val json = JSONObject(rawBody)
                val convId = json.optString("conversationId", "")
                if (convId.isNotBlank()) {
                    setConversationId(appCtx, convId)
                }
                val emotion = json.optJSONObject("emotion")
                val preset = emotion?.optString("voicePreset", "Normal")?.ifBlank { "Normal" } ?: "Normal"
                val avatarState = emotion?.optString("avatarState", "SPEAKING")?.ifBlank { "SPEAKING" } ?: "SPEAKING"
                val reply = json.optString("reply", "").trim().ifEmpty { "Done." }
                val model = json.optString("model", "")

                onSuccess(OverlayTurnResult(convId, reply, preset, avatarState, model))
            } catch (e: Exception) {
                onError(e.message ?: "Unable to reach FAIZA Brain.")
            } finally {
                conn?.disconnect()
            }
        }
    }

    @JvmOverloads
    fun postKeyboardAssist(
        context: Context,
        text: String,
        action: String,
        instruction: String = "",
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        val appCtx = context.applicationContext
        val origin = getServerOrigin(appCtx)
        val token = getAuthToken(appCtx)
        if (origin.isBlank() || token.isBlank()) {
            onError("Sign in inside FAIZA app to unlock AI keyboard assistance.")
            return
        }

        networkExecutor.execute {
            var conn: HttpURLConnection? = null
            try {
                val payload = JSONObject().apply {
                    put("text", text.trim())
                    put("action", action)
                    if (instruction.isNotBlank()) put("instruction", instruction)
                }
                val url = URL("$origin/api/companion/keyboard-assist")
                conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 9000
                    readTimeout = 20000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                    val devId = prefs(appCtx).getString("deviceId", "").orEmpty()
                    val devProof = prefs(appCtx).getString("deviceProof", "").orEmpty()
                    if (devId.isNotBlank()) setRequestProperty("X-Device-Id", devId)
                    if (devProof.isNotBlank()) setRequestProperty("X-Device-Proof", devProof)
                }
                OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                    writer.write(payload.toString())
                    writer.flush()
                }
                val code = conn.responseCode
                val stream = if (code >= 400) conn.errorStream else conn.inputStream
                val rawBody = if (stream != null) {
                    BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
                } else ""
                if (code !in 200..299) {
                    val errMsg = try {
                        JSONObject(rawBody).optString("error", "AI assist failed ($code)")
                    } catch (_: Exception) {
                        "HTTP $code"
                    }
                    onError(errMsg)
                    return@execute
                }
                val suggestion = JSONObject(rawBody).optString("suggestion", text).trim()
                onSuccess(suggestion.ifEmpty { text })
            } catch (e: Exception) {
                onError(e.message ?: "AI keyboard request failed.")
            } finally {
                conn?.disconnect()
            }
        }
    }

    data class AutoReplyGenResult(
        val ok: Boolean,
        val replyText: String = "",
        val provider: String = "",
        val model: String = "",
        val failureCategory: String = "",
        val reason: String = ""
    )

    /**
     * Synchronous HTTPS call to /api/auto-reply/generate for use strictly on a bounded
     * background worker thread when the WebView is detached or suspended.
     * Never logs auth tokens, API keys, or message contents.
     */
    fun postAutoReplyGenerateSync(
        context: Context,
        appId: String,
        appName: String,
        packageName: String,
        sender: String,
        messageText: String,
        isGroup: Boolean,
        language: String,
        personality: String,
        allowSavageMode: Boolean,
        customInstruction: String,
        contextMessages: org.json.JSONArray? = null,
        autoMatchLanguage: Boolean = true,
        replyLength: String = "short",
        signatureEnabled: Boolean = false,
        signatureText: String = "Replied by Fᴀɪᴢᴀ ᴀɪ࿐"
    ): AutoReplyGenResult {
        val appCtx = context.applicationContext
        val origin = getServerOrigin(appCtx)
        val token = getAuthToken(appCtx)
        if (origin.isBlank() || token.isBlank()) {
            return AutoReplyGenResult(
                ok = false,
                failureCategory = "permission_missing",
                reason = "Open FAIZA app and sign in to enable background AI replies."
            )
        }

        var conn: HttpURLConnection? = null
        return try {
            val payload = JSONObject().apply {
                put("appId", appId.take(60))
                put("appName", appName.take(60))
                put("packageName", packageName.take(120))
                put("sender", sender.take(80))
                put("messageText", messageText.take(600))
                put("isGroup", isGroup)
                put("language", language)
                put("autoMatchLanguage", autoMatchLanguage)
                put("personality", personality)
                put("replyLength", replyLength)
                put("signatureEnabled", signatureEnabled)
                put("signatureText", signatureText.take(80))
                put("allowSavageMode", allowSavageMode)
                if (contextMessages != null && contextMessages.length() > 0) {
                    put("contextMessages", contextMessages)
                }
                if (customInstruction.isNotBlank()) {
                    put("customInstruction", customInstruction.take(400))
                }
            }
            val url = URL("$origin/api/auto-reply/generate")
            conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 9000
                readTimeout = 22000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $token")
                val devId = prefs(appCtx).getString("deviceId", "").orEmpty()
                val devProof = prefs(appCtx).getString("deviceProof", "").orEmpty()
                if (devId.isNotBlank()) setRequestProperty("X-Device-Id", devId)
                if (devProof.isNotBlank()) setRequestProperty("X-Device-Proof", devProof)
            }
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(payload.toString())
                writer.flush()
            }

            val code = conn.responseCode
            val stream = if (code >= 400) conn.errorStream else conn.inputStream
            val rawBody = if (stream != null) {
                BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
            } else ""

            val json = try {
                if (rawBody.isNotBlank()) JSONObject(rawBody) else JSONObject()
            } catch (_: Exception) {
                JSONObject()
            }

            if (code !in 200..299 || !json.optBoolean("ok", false)) {
                val (cat, reason) = FaizaNotificationParser.classifyHttpFailure(
                    code,
                    json.optString("reason", json.optString("error", ""))
                )
                return AutoReplyGenResult(
                    ok = false,
                    failureCategory = json.optString("failureCategory", cat).ifBlank { cat },
                    reason = reason
                )
            }

            val replyText = json.optString("replyText", "").trim()
            if (replyText.isEmpty()) {
                return AutoReplyGenResult(
                    ok = false,
                    failureCategory = "ai_generation_failed",
                    reason = "AI returned an empty reply."
                )
            }

            AutoReplyGenResult(
                ok = true,
                replyText = replyText,
                provider = json.optString("provider", ""),
                model = json.optString("model", "")
            )
        } catch (e: Exception) {
            val (cat, reason) = FaizaNotificationParser.classifyHttpFailure(0, e.message)
            AutoReplyGenResult(ok = false, failureCategory = cat, reason = reason)
        } finally {
            conn?.disconnect()
        }
    }
}
