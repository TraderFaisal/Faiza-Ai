package com.faiza.ai

import java.util.Locale

/**
 * Pure JVM-testable parser, safety filter, deduplicator, and diagnostic sanitizer
 * for FAIZA AI's native Android messaging and auto-reply pipeline.
 *
 * Security & Privacy guarantees:
 * - Zero raw API keys, tokens, OTP codes, passwords, or private message text in diagnostics.
 * - Blocks English and Bangla OTP, verification, password, banking, wallet, and payment cues.
 * - Allows genuinely new repeat messages ("Hi" -> "Hi") while deduping exact notification reposts.
 */
object FaizaNotificationParser {

    val BLOCKED_AUTH_PACKAGES: Set<String> = setOf(
        "com.google.android.apps.authenticator2",
        "com.azure.authenticator",
        "com.authy.authy",
        "com.okta.android.auth",
        "com.duo.mobile",
        "com.lastpass.authenticator",
        "com.paypal.android.p2pmobile",
        "com.bKash.customerapp",
        "com.konasl.nagad",
        "com.dbbl.nexus.pay",
        "com.bracbank.astha",
        "com.citybank.citytouch",
        "com.sonalibank.eWallet",
        "com.ebl.skybanking",
        "com.dutchbanglabank.rocket",
        "com.sslwireless.upay"
    )

    val SUPPORTED_DISCOVERY_PACKAGES: Set<String> = setOf(
        "com.whatsapp",
        "com.whatsapp.w4b",
        "org.telegram.messenger",
        "org.telegram.plus",
        "com.facebook.orca",
        "com.facebook.mlite",
        "com.instagram.android",
        "org.thoughtcrime.securesms",
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.mms",
        "com.imo.android.imoim",
        "com.imo.android.imoim.beta",
        "com.zhiliaoapp.musically",
        "com.ss.android.ugc.trill"
    )

    private val SENSITIVE_AUTH_PATTERNS: List<Regex> = listOf(
        Regex("\\botp\\b", RegexOption.IGNORE_CASE),
        Regex("\\bverification\\s+code\\b", RegexOption.IGNORE_CASE),
        Regex("\\bone[- ]time\\s+(password|code|pin)\\b", RegexOption.IGNORE_CASE),
        Regex("\\bsecurity\\s+code\\b", RegexOption.IGNORE_CASE),
        Regex("\\blogin\\s+code\\b", RegexOption.IGNORE_CASE),
        Regex("\\b2fa\\b", RegexOption.IGNORE_CASE),
        Regex("\\bpin\\b", RegexOption.IGNORE_CASE),
        Regex("\\bcvv\\b", RegexOption.IGNORE_CASE),
        Regex("\\bcvc\\b", RegexOption.IGNORE_CASE),
        Regex("\\bpasscode\\b", RegexOption.IGNORE_CASE),
        Regex("\\bpassword\\b", RegexOption.IGNORE_CASE),
        Regex("\\bbank\\s+(alert|otp|login|transaction)\\b", RegexOption.IGNORE_CASE),
        Regex("\\bauth(entication)?\\s+code\\b", RegexOption.IGNORE_CASE),
        Regex("\\bdo not share\\b.{0,24}\\bcode\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(bkash|nagad|rocket|upay|upi)\\b.{0,24}\\b(pin|otp|code|password)\\b", RegexOption.IGNORE_CASE),
        Regex("\\bcard\\s*(number|no|ending)\\b", RegexOption.IGNORE_CASE),
        // Bangla sensitive keywords
        Regex("(ওটিপি|ভেরিফিকেশন\\s*কোড|পাসওয়ার্ড|পাসওয়ার্ড|পিন\\s*কোড|গোপন\\s*কোড|লগইন\\s*কোড|নিরাপত্তা\\s*কোড)")
    )

    private val HIDDEN_CONTENT_MARKERS: List<String> = listOf(
        "sensitive notification content hidden",
        "contents hidden",
        "content hidden",
        "hidden content",
        "message hidden",
        "new message",
        "you have a new message",
        "checking for new messages",
        "no name or message"
    )

    private val SUSPICIOUS_SPAM_PATTERNS: List<Regex> = listOf(
        Regex("\\b(claim|won|winner|lottery|prize|jackpot)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(urgent|immediately).{0,24}\\b(account|suspended|verify|bank|transfer)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(crypto|bitcoin|usdt|forex).{0,24}\\b(guaranteed|double|profit|airdrop)\\b", RegexOption.IGNORE_CASE),
        Regex("https?://(bit\\.ly|tinyurl\\.com|t\\.co|shorturl\\.)", RegexOption.IGNORE_CASE)
    )

    private val AUTOMATED_LOOP_PATTERNS: List<Regex> = listOf(
        Regex("\\bauto[- ]?repl(y|ied)\\b", RegexOption.IGNORE_CASE),
        Regex("\\bout of (the )?office\\b", RegexOption.IGNORE_CASE),
        Regex("\\bautomated (message|response)\\b", RegexOption.IGNORE_CASE),
        Regex("\\bthis is an automatic\\b", RegexOption.IGNORE_CASE),
        Regex("\\[faiza auto[- ]?reply\\]", RegexOption.IGNORE_CASE)
    )

    private val HIGH_RISK_MANUAL_APPROVAL_PATTERNS: List<Regex> = listOf(
        Regex("\\b(send\\s+(me\\s+)?money|transfer\\s+(\\d+|money|funds|cash|amount)|pay\\s+(me|now|today|asap)|wire\\s+transfer|invoice\\s+due|payment\\s+(request|required|urgent|link)|cash\\s*out)\\b", RegexOption.IGNORE_CASE),
        Regex("(টাকা\\s*পাঠাও|টাকা\\s*পাঠান|টাকা\\s*লাগবে|পেমেন্ট\\s*করো|পেমেন্ট\\s*করুন|সেন্ড\\s*মানি|taka\\s*pathao|taka\\s*pathan|taka\\s*lagbe)", RegexOption.IGNORE_CASE),
        Regex("\\b(contract|agreement|legal\\s+(notice|action|document)|court|lawsuit|sign\\s+the\\s+document|agree\\s+to\\s+pay|affidavit|deed)\\b", RegexOption.IGNORE_CASE),
        Regex("(আইনি|চুক্তি|চুক্তিপত্র|মামলা|আদালত|সাক্ষর\\s*করুন|স্বাক্ষর\\s*করুন)"),
        Regex("\\b(nid|national\\s+id|passport(\\s+number|\\s+no)?|ssn|social\\s+security|driving\\s+licen[cs]e|birth\\s+certificate|bank\\s+account\\s+(number|no))\\b", RegexOption.IGNORE_CASE),
        Regex("(জাতীয়\\s*পরিচয়পত্র|জাতীয়\\s*পরিচয়পত্র|পাসপোর্ট|জন্ম\\s*নিবন্ধন|ব্যাংক\\s*একাউন্ট)")
    )

    private val SECRET_REDACTION_PATTERNS: List<Regex> = listOf(
        Regex("(?i)bearer\\s+[a-z0-9._\\-]{10,}"),
        Regex("(?i)(api[_-]?key|token|secret|password|passwd|otp)\\s*[:=]\\s*\\S+"),
        Regex("\\bAIza[0-9A-Za-z_\\-]{20,}\\b"),
        Regex("\\bsk-[0-9A-Za-z_\\-]{16,}\\b"),
        Regex("\\bgsk_[0-9A-Za-z_\\-]{16,}\\b"),
        Regex("\\bxai-[0-9A-Za-z_\\-]{16,}\\b"),
        Regex("\\b\\d{12,19}\\b")
    )

    fun resolveAppName(packageName: String): String {
        return when (packageName.lowercase(Locale.ROOT).trim()) {
            "com.whatsapp" -> "WhatsApp"
            "com.whatsapp.w4b" -> "WhatsApp Business"
            "org.telegram.messenger", "org.telegram.plus" -> "Telegram"
            "com.facebook.orca", "com.facebook.mlite" -> "Facebook Messenger"
            "com.instagram.android" -> "Instagram"
            "org.thoughtcrime.securesms" -> "Signal"
            "com.imo.android.imoim", "com.imo.android.imoim.beta" -> "IMO"
            "com.google.android.apps.messaging",
            "com.samsung.android.messaging",
            "com.android.mms" -> "SMS / Messages"
            "com.zhiliaoapp.musically",
            "com.ss.android.ugc.trill" -> "TikTok"
            else -> packageName.ifBlank { "Unknown App" }
        }
    }

    fun isSensitiveOrAuthNotification(packageName: String, title: String, text: String): Boolean {
        val pkgLower = packageName.lowercase(Locale.ROOT)
        if (BLOCKED_AUTH_PACKAGES.any { pkgLower.equals(it, ignoreCase = true) }) {
            return true
        }
        if (pkgLower.contains("bank") || pkgLower.contains("wallet") ||
            pkgLower.contains("authenticator") || pkgLower.contains("bkash") ||
            pkgLower.contains("nagad") || pkgLower.contains("rocket") ||
            pkgLower.contains("payment") || pkgLower.contains("upi")
        ) {
            return true
        }
        val combined = "$title\n$text"
        return SENSITIVE_AUTH_PATTERNS.any { it.containsMatchIn(combined) }
    }

    fun isHiddenPlaceholder(text: String): Boolean {
        val normalized = text.trim().lowercase(Locale.ROOT)
        if (normalized.isEmpty()) return true
        return HIDDEN_CONTENT_MARKERS.any {
            normalized == it || normalized.contains("sensitive notification content hidden")
        }
    }

    fun isSuspiciousMessage(text: String): Boolean {
        return SUSPICIOUS_SPAM_PATTERNS.any { it.containsMatchIn(text) }
    }

    fun looksLikeAutomatedReply(text: String): Boolean {
        return AUTOMATED_LOOP_PATTERNS.any { it.containsMatchIn(text) }
    }

    fun isHighRiskManualApprovalMessage(text: String): Boolean {
        if (text.isBlank()) return false
        return HIGH_RISK_MANUAL_APPROVAL_PATTERNS.any { it.containsMatchIn(text) }
    }

    fun shouldSkipSelfMessage(
        title: String,
        text: String,
        senderName: String,
        selfName: String,
        personIsNull: Boolean
    ): Boolean {
        if (title.equals("You", ignoreCase = true) ||
            text.startsWith("You:", ignoreCase = true)
        ) {
            return true
        }
        if (selfName.isNotEmpty() && senderName.equals(selfName, ignoreCase = true)) {
            return true
        }
        // Only treat null person as self when the message is from a MessagingStyle chat
        // where sender is also absent and title indicates self/outgoing echo.
        if (personIsNull && senderName.isEmpty() && title.equals("Me", ignoreCase = true)) {
            return true
        }
        return false
    }

    /**
     * Exact notification repost fingerprint.
     * Includes notificationKey + postTime so rapid genuine messages ("Hi" then "Hi")
     * with distinct postTimes are NOT falsely discarded as duplicates.
     */
    fun buildFingerprint(
        packageName: String,
        notificationKey: String,
        title: String,
        text: String,
        postTimeMs: Long
    ): String {
        val safeKey = notificationKey.trim().lowercase(Locale.ROOT)
        val safeTitle = title.trim().lowercase(Locale.ROOT)
        val textHash = text.trim().take(120).hashCode()
        return "$packageName|$safeKey|$safeTitle|$textHash|$postTimeMs"
    }

    fun isDuplicateAndRecord(
        fingerprint: String,
        nowMs: Long,
        cache: MutableMap<String, Long>,
        windowMs: Long = 45_000L,
        maxEntries: Int = 250
    ): Boolean {
        if (cache.size >= maxEntries) {
            val iter = cache.entries.iterator()
            while (iter.hasNext()) {
                val entry = iter.next()
                if (nowMs - entry.value > windowMs) iter.remove()
            }
            if (cache.size >= maxEntries) cache.clear()
        }
        val prev = cache.put(fingerprint, nowMs)
        return prev != null && (nowMs - prev) < windowMs
    }

    fun isWithinWorkingHours(
        enabled: Boolean,
        startHour: Int,
        startMinute: Int,
        endHour: Int,
        endMinute: Int,
        allowedDaysCsv: String,
        dhakaHour: Int,
        dhakaMinute: Int,
        dhakaWeekday: Int
    ): Boolean {
        if (!enabled) return true
        val days = allowedDaysCsv.split(',')
            .mapNotNull { it.trim().toIntOrNull() }
            .toSet()
        if (days.isNotEmpty() && !days.contains(dhakaWeekday)) return false
        val nowMin = dhakaHour * 60 + dhakaMinute
        val startMin = startHour * 60 + startMinute
        val endMin = endHour * 60 + endMinute
        return if (startMin <= endMin) {
            nowMin in startMin..endMin
        } else {
            nowMin >= startMin || nowMin <= endMin
        }
    }

    fun isWithinQuietHours(
        enabled: Boolean,
        startHour: Int,
        startMinute: Int,
        endHour: Int,
        endMinute: Int,
        allowedDaysCsv: String,
        dhakaHour: Int,
        dhakaMinute: Int,
        dhakaWeekday: Int
    ): Boolean {
        if (!enabled) return false
        val days = allowedDaysCsv.split(',')
            .mapNotNull { it.trim().toIntOrNull() }
            .toSet()
        if (days.isNotEmpty() && !days.contains(dhakaWeekday)) return false
        val nowMin = dhakaHour * 60 + dhakaMinute
        val startMin = startHour * 60 + startMinute
        val endMin = endHour * 60 + endMinute
        return if (startMin <= endMin) {
            nowMin in startMin..endMin
        } else {
            nowMin >= startMin || nowMin <= endMin
        }
    }

    fun sanitizeDiagnosticError(raw: String?, maxLen: Int = 200): String {
        if (raw.isNullOrBlank()) return ""
        var cleaned = raw.trim()
        for (rx in SECRET_REDACTION_PATTERNS) {
            cleaned = rx.replace(cleaned, "[redacted]")
        }
        return cleaned.take(maxLen)
    }

    fun classifyHttpFailure(httpCode: Int, errorMessage: String?): Pair<String, String> {
        val safeErr = sanitizeDiagnosticError(errorMessage, 160)
        return when {
            httpCode == 429 -> "rate_limit_reached" to (safeErr.ifBlank { "AI provider rate limit reached (HTTP 429)." })
            httpCode == 402 -> "quota_exhausted" to (safeErr.ifBlank { "AI provider quota exhausted (HTTP 402)." })
            httpCode == 401 || httpCode == 403 -> "permission_missing" to (safeErr.ifBlank { "FAIZA authentication expired. Open the app and sign in again." })
            httpCode == 409 -> "auto_reply_disabled" to (safeErr.ifBlank { "Auto reply is paused or kill switch is active." })
            httpCode == 0 -> "network_unavailable" to (safeErr.ifBlank { "Could not reach FAIZA AI backend. Check internet connectivity." })
            httpCode >= 500 -> "ai_generation_failed" to (safeErr.ifBlank { "FAIZA AI backend returned a temporary server error (HTTP $httpCode)." })
            else -> "ai_generation_failed" to (safeErr.ifBlank { "AI reply generation failed (HTTP $httpCode)." })
        }
    }
}
