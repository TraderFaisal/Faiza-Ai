package com.faiza.ai

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Bundle
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

object FaizaKeyboardController {

    private data class LocatedField(
        val node: AccessibilityNodeInfo,
        val isFocused: Boolean
    )

    private fun safeText(node: AccessibilityNodeInfo?): String {
        val raw = node?.text?.toString() ?: ""
        return raw
    }

    private fun safeHint(node: AccessibilityNodeInfo?): String {
        if (node == null) return ""
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val h = node.hintText?.toString()?.trim()
            if (!h.isNullOrEmpty()) return h
        }
        return node.contentDescription?.toString()?.trim() ?: ""
    }

    private fun findFirstEditable(node: AccessibilityNodeInfo?, depth: Int = 0): AccessibilityNodeInfo? {
        if (node == null || depth > 24) return null
        if (node.isEditable && node.isVisibleToUser && node.isEnabled) {
            return AccessibilityNodeInfo.obtain(node)
        }
        val count = node.childCount
        for (i in 0 until count) {
            val child = node.getChild(i) ?: continue
            try {
                val hit = findFirstEditable(child, depth + 1)
                if (hit != null) return hit
            } finally {
                child.recycle()
            }
        }
        return null
    }

    private fun locateActiveInput(svc: FaizaAccessibilityService): LocatedField? {
        val root = svc.getBestRootNode() ?: return null
        try {
            val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
            if (focused != null && focused.isVisibleToUser) {
                if (focused.isEditable) {
                    return LocatedField(focused, true)
                }
                focused.recycle()
            }
            val firstEditable = findFirstEditable(root)
            if (firstEditable != null) {
                return LocatedField(firstEditable, false)
            }
            return null
        } finally {
            root.recycle()
        }
    }

    fun inspectActiveField(): JSONObject {
        val svc = FaizaAccessibilityService.getInstance()
            ?: return JSONObject().apply {
                put("hasEditableField", false)
                put("accessibilityEnabled", false)
                put("reason", "Enable FAIZA Mobile Assistant in Android Accessibility Settings.")
            }

        val fg = svc.getForegroundAppJson()
        val located = locateActiveInput(svc)
            ?: return JSONObject().apply {
                put("hasEditableField", false)
                put("accessibilityEnabled", true)
                put("activePackage", fg.optString("packageName", ""))
                put("activeAppName", fg.optString("appName", ""))
                put("reason", "No editable input field is currently focused or visible on screen.")
            }

        val node = located.node
        return try {
            val isPassword = node.isPassword
            val currentText = if (isPassword) "" else safeText(node)
            val selStart = if (node.textSelectionStart >= 0) node.textSelectionStart else currentText.length
            val selEnd = if (node.textSelectionEnd >= 0) node.textSelectionEnd else selStart
            JSONObject().apply {
                put("hasEditableField", true)
                put("accessibilityEnabled", true)
                put("isFocused", located.isFocused)
                put("isPassword", isPassword)
                put("activePackage", node.packageName?.toString() ?: fg.optString("packageName", ""))
                put("activeAppName", fg.optString("appName", ""))
                put("viewId", node.viewIdResourceName ?: "")
                put("fieldHint", safeHint(node))
                put("currentText", currentText)
                put("textLength", currentText.length)
                put("selectionStart", selStart)
                put("selectionEnd", selEnd)
            }
        } finally {
            node.recycle()
        }
    }

    private fun readbackNode(svc: FaizaAccessibilityService, expectedViewId: String): String? {
        return try {
            Thread.sleep(90L)
            val root = svc.getBestRootNode() ?: return null
            try {
                val focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
                if (focused != null) {
                    return try {
                        if (focused.isPassword) null else (focused.text?.toString() ?: "")
                    } finally {
                        focused.recycle()
                    }
                }
                val first = findFirstEditable(root)
                if (first != null) {
                    return try {
                        if (expectedViewId.isNotEmpty() && first.viewIdResourceName != expectedViewId) {
                            first.text?.toString() ?: ""
                        } else {
                            first.text?.toString() ?: ""
                        }
                    } finally {
                        first.recycle()
                    }
                }
                null
            } finally {
                root.recycle()
            }
        } catch (_: Exception) {
            null
        }
    }

    @JvmOverloads
    fun performEdit(
        context: Context,
        mode: String,
        text: String,
        cursorPosition: Int = -1,
        submit: Boolean = false
    ): JSONObject {
        val svc = FaizaAccessibilityService.getInstance()
            ?: return JSONObject().apply {
                put("success", false)
                put("verified", false)
                put("reason", "Accessibility Service is disabled. Enable FAIZA Mobile Assistant first.")
            }

        val fg = svc.getForegroundAppJson()
        val located = locateActiveInput(svc)
            ?: return JSONObject().apply {
                put("success", false)
                put("verified", false)
                put("activePackage", fg.optString("packageName", ""))
                put("activeAppName", fg.optString("appName", ""))
                put("reason", "No editable input field found or focused in the active app.")
            }

        val node = located.node
        try {
            if (node.isPassword) {
                return JSONObject().apply {
                    put("success", false)
                    put("verified", false)
                    put("isPassword", true)
                    put("activePackage", fg.optString("packageName", ""))
                    put("activeAppName", fg.optString("appName", ""))
                    put("reason", "Protected password fields cannot be modified by FAIZA for security.")
                }
            }

            if (!node.isEnabled) {
                return JSONObject().apply {
                    put("success", false)
                    put("verified", false)
                    put("reason", "Target input field is currently disabled.")
                }
            }

            node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            node.performAction(AccessibilityNodeInfo.ACTION_FOCUS)

            val existing = safeText(node)
            val viewId = node.viewIdResourceName ?: ""
            val normalizedMode = mode.trim().lowercase()

            var desiredText: String? = null
            var actionAccepted = false
            var verified = false
            var note = ""

            when (normalizedMode) {
                "replace", "set", "type", "select_all_replace" -> {
                    desiredText = text
                    if (existing.isNotEmpty()) {
                        val selArgs = Bundle().apply {
                            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, 0)
                            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, existing.length)
                        }
                        node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs)
                    }
                    val args = Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, desiredText)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                }

                "append" -> {
                    desiredText = existing + text
                    val args = Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, desiredText)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                }

                "newline", "line_break" -> {
                    desiredText = if (existing.isEmpty()) "\n" else "$existing\n$text"
                    val args = Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, desiredText)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                }

                "clear", "delete_all" -> {
                    desiredText = ""
                    val args = Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "")
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                }

                "delete_last_word", "backspace_word" -> {
                    val trimmed = existing.trimEnd()
                    val lastSpace = trimmed.lastIndexOf(' ')
                    desiredText = if (lastSpace > 0) trimmed.substring(0, lastSpace) else ""
                    val args = Bundle().apply {
                        putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, desiredText)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                }

                "select_all" -> {
                    val selArgs = Bundle().apply {
                        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, 0)
                        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, existing.length)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs)
                    verified = actionAccepted
                    note = if (actionAccepted) "Selected all text (${existing.length} chars)." else "Selection rejected by target view."
                }

                "set_cursor" -> {
                    val clamped = cursorPosition.coerceIn(0, existing.length)
                    val selArgs = Bundle().apply {
                        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, clamped)
                        putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, clamped)
                    }
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs)
                    verified = actionAccepted
                    note = if (actionAccepted) "Moved cursor to position $clamped." else "Cursor move rejected by target view."
                }

                "copy" -> {
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_COPY)
                    if (!actionAccepted && existing.isNotEmpty()) {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                        if (cm != null) {
                            cm.setPrimaryClip(ClipData.newPlainText("FAIZA", existing))
                            actionAccepted = true
                        }
                    }
                    verified = actionAccepted
                    note = if (actionAccepted) "Copied text to clipboard." else "Copy not permitted on active field."
                }

                "paste" -> {
                    actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_PASTE)
                    if (!actionAccepted) {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                        val clip = cm?.primaryClip?.getItemAt(0)?.coerceToText(context)?.toString()
                        if (!clip.isNullOrEmpty()) {
                            desiredText = existing + clip
                            val args = Bundle().apply {
                                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, desiredText)
                            }
                            actionAccepted = node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
                        }
                    } else {
                        verified = true
                    }
                    note = if (actionAccepted) "Pasted clipboard content." else "Paste rejected or clipboard empty."
                }

                else -> {
                    return JSONObject().apply {
                        put("success", false)
                        put("verified", false)
                        put("reason", "Unsupported keyboard mode: $mode")
                    }
                }
            }

            var actualAfter = existing
            if (desiredText != null) {
                val readback = readbackNode(svc, viewId)
                if (readback != null) {
                    actualAfter = readback
                    verified = if (desiredText.isEmpty()) {
                        readback.isEmpty() || readback == safeHint(node)
                    } else {
                        readback == desiredText || readback.contains(desiredText)
                    }
                } else {
                    verified = false
                }

                if (actionAccepted && verified && submit && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    node.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.id)
                }

                note = when {
                    !actionAccepted -> "Target field rejected keyboard input action."
                    verified -> "Keyboard input verified in active field."
                    else -> "Android reported action accepted, but live field readback did not match expected text."
                }
            }

            val overallSuccess = actionAccepted && verified
            return JSONObject().apply {
                put("success", overallSuccess)
                put("verified", verified)
                put("mode", normalizedMode)
                put("activePackage", node.packageName?.toString() ?: fg.optString("packageName", ""))
                put("activeAppName", fg.optString("appName", ""))
                put("fieldHint", safeHint(node))
                put("currentText", actualAfter)
                put("reason", note)
            }
        } catch (e: Exception) {
            return JSONObject().apply {
                put("success", false)
                put("verified", false)
                put("reason", e.message ?: "Keyboard controller exception")
            }
        } finally {
            node.recycle()
        }
    }
}
