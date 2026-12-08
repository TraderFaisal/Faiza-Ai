package com.faiza.ai

import org.json.JSONArray
import org.json.JSONObject

object FaizaScreenInspector {
    fun getForegroundAppInfo(): JSONObject {
        val svc = FaizaAccessibilityService.getInstance()
            ?: return JSONObject().apply {
                put("accessibilityEnabled", false)
                put("packageName", "")
                put("appName", "")
                put("windowTitle", "")
            }
        return svc.getForegroundAppJson()
    }

    fun captureVisibleTree(includeScreenshot: Boolean): JSONObject {
        val svc = FaizaAccessibilityService.getInstance()
            ?: return JSONObject().apply {
                put("error", "ACCESSIBILITY_DISABLED")
                put("elementCount", 0)
                put("elements", JSONArray())
            }
        return svc.getScreenSnapshotJson(includeScreenshot)
    }

    fun findVisibleNodes(selector: JSONObject?): JSONObject {
        val svc = FaizaAccessibilityService.getInstance()
            ?: return JSONObject().apply {
                put("found", false)
                put("count", 0)
                put("elements", JSONArray())
                put("error", "ACCESSIBILITY_DISABLED")
            }
        return svc.findElementsJson(selector ?: JSONObject())
    }

    fun readVisibleSummaryText(maxItems: Int = 18): JSONObject {
        val snap = captureVisibleTree(false)
        val elements = snap.optJSONArray("elements") ?: JSONArray()
        val lines = mutableListOf<String>()
        val seen = HashSet<String>()
        for (i in 0 until elements.length()) {
            val el = elements.optJSONObject(i) ?: continue
            val t = el.optString("text", "").trim().ifEmpty {
                el.optString("contentDescription", "").trim()
            }
            if (t.isNotEmpty() && seen.add(t)) {
                lines.add(t)
                if (lines.size >= maxItems) break
            }
        }
        return JSONObject().apply {
            put("packageName", snap.optString("packageName", ""))
            put("appName", snap.optString("appName", ""))
            put("windowTitle", snap.optString("windowTitle", ""))
            put("elementCount", snap.optInt("elementCount", 0))
            put("visibleTexts", JSONArray(lines))
            put("summaryText", lines.joinToString(" | "))
        }
    }
}
