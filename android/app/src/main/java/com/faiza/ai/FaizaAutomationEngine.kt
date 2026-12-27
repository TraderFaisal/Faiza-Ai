package com.faiza.ai

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import org.json.JSONObject
import java.net.URLEncoder

object FaizaAutomationEngine {
    fun openSystemSetting(context: Context, settingKey: String?): Boolean {
        val key = (settingKey ?: "main").trim().lowercase()
        val action = when (key) {
            "wifi", "wi-fi" -> Settings.ACTION_WIFI_SETTINGS
            "bluetooth" -> Settings.ACTION_BLUETOOTH_SETTINGS
            "display", "brightness" -> Settings.ACTION_DISPLAY_SETTINGS
            "sound", "volume" -> Settings.ACTION_SOUND_SETTINGS
            "accessibility" -> Settings.ACTION_ACCESSIBILITY_SETTINGS
            "battery" -> Settings.ACTION_BATTERY_SAVER_SETTINGS
            "location" -> Settings.ACTION_LOCATION_SOURCE_SETTINGS
            "apps", "applications" -> Settings.ACTION_APPLICATION_SETTINGS
            "overlay" -> return FaizaPermissionManager.openOverlaySettings(context)
            "app_details" -> return FaizaPermissionManager.openAppDetailsSettings(context)
            else -> Settings.ACTION_SETTINGS
        }
        return try {
            val intent = Intent(action).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun openChromeAndSearch(context: Context, query: String): JSONObject {
        val clean = query.trim()
        val pm = context.packageManager
        val chromePkg = listOf("com.android.chrome", "com.chrome.beta", "com.sec.android.app.sbrowser")
            .firstOrNull { pm.getLaunchIntentForPackage(it) != null }

        return try {
            val targetUrl = if (clean.isEmpty()) {
                "https://www.google.com"
            } else {
                "https://www.google.com/search?q=" + URLEncoder.encode(clean, "UTF-8")
            }
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(targetUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (chromePkg != null) setPackage(chromePkg)
            }
            context.startActivity(intent)
            JSONObject().apply {
                put("launched", true)
                put("url", targetUrl)
                put("packageName", chromePkg ?: "default.browser")
            }
        } catch (e: Exception) {
            JSONObject().apply {
                put("launched", false)
                put("error", e.message ?: "Unable to open browser.")
            }
        }
    }

    fun openYouTubeSearch(context: Context, query: String): JSONObject {
        val clean = query.trim()
        val pm = context.packageManager
        val ytPackage = "com.google.android.youtube"
        val hasYouTubeApp = try {
            pm.getLaunchIntentForPackage(ytPackage) != null
        } catch (_: Exception) {
            false
        }

        val searchUrl = if (clean.isEmpty()) {
            "https://www.youtube.com"
        } else {
            "https://www.youtube.com/results?search_query=" + URLEncoder.encode(clean, "UTF-8")
        }

        if (hasYouTubeApp) {
            // Try official YouTube ACTION_VIEW results URL scoped to YouTube app first
            try {
                val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(searchUrl)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
                    setPackage(ytPackage)
                }
                context.startActivity(viewIntent)
                return JSONObject().apply {
                    put("launched", true)
                    put("installed", true)
                    put("usedFallbackBrowser", false)
                    put("packageName", ytPackage)
                    put("url", searchUrl)
                }
            } catch (_: Exception) {
                // Fall through to ACTION_SEARCH scoped to YouTube
            }

            if (clean.isNotEmpty()) {
                try {
                    val searchIntent = Intent(Intent.ACTION_SEARCH).apply {
                        setPackage(ytPackage)
                        putExtra("query", clean)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
                    }
                    context.startActivity(searchIntent)
                    return JSONObject().apply {
                        put("launched", true)
                        put("installed", true)
                        put("usedFallbackBrowser", false)
                        put("packageName", ytPackage)
                        put("url", searchUrl)
                    }
                } catch (_: Exception) {
                    // Fall through to generic browser fallback below
                }
            }
        }

        return try {
            val browserIntent = Intent(Intent.ACTION_VIEW, Uri.parse(searchUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(browserIntent)
            JSONObject().apply {
                put("launched", true)
                put("installed", hasYouTubeApp)
                put("usedFallbackBrowser", true)
                put("packageName", "default.browser")
                put("url", searchUrl)
            }
        } catch (e: Exception) {
            JSONObject().apply {
                put("launched", false)
                put("installed", hasYouTubeApp)
                put("usedFallbackBrowser", false)
                put("error", e.message ?: "Unable to open YouTube search.")
            }
        }
    }

    fun computeBackoffMs(attempt: Int, baseMs: Long = 750L, maxMs: Long = 15_000L): Long {
        val safeAttempt = attempt.coerceIn(0, 8)
        val factor = 1L shl safeAttempt
        return (baseMs * factor).coerceAtMost(maxMs)
    }

    fun setAutomationPaused(context: Context, paused: Boolean) {
        FaizaAutoReplyService.setPaused(context, paused)
        if (paused) {
            FaizaFloatingOverlayService.updateOrbState("IDLE", "Paused")
        }
    }

    fun emergencyStopAll(context: Context) {
        FaizaAccessibilityService.getInstance()?.emergencyCancel()
        FaizaAutoReplyService.setKillSwitch(context, true)
        FaizaAutoReplyService.stop(context)
        FaizaSpeechEngine.stopSpeaking()
        FaizaSpeechEngine.stopListening()
        if (FaizaForegroundVoiceService.isRunning()) {
            FaizaForegroundVoiceService.stop(context)
        }
        FaizaFloatingOverlayService.updateOrbState("IDLE", "Stopped")
        FaizaNativeBridge.emitEmergencyStop("Native Emergency Stop")
    }
}
