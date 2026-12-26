package com.faiza.ai

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FaizaNotificationParserTest {

    @Test
    fun blocksEnglishAndBanglaSensitiveNotifications() {
        assertTrue(FaizaNotificationParser.isSensitiveOrAuthNotification("com.bKash.customerapp", "bKash", "Payment confirmed"))
        assertTrue(FaizaNotificationParser.isSensitiveOrAuthNotification("com.whatsapp", "Bank", "Your OTP is 482910"))
        assertTrue(FaizaNotificationParser.isSensitiveOrAuthNotification("com.whatsapp", "Alert", "আপনার ওটিপি কোড 123456"))
        assertTrue(FaizaNotificationParser.isSensitiveOrAuthNotification("com.whatsapp", "Notice", "পাসওয়ার্ড পরিবর্তন করবেন না"))
        assertTrue(FaizaNotificationParser.isSensitiveOrAuthNotification("com.whatsapp", "Nagad", "Do not share your Nagad PIN"))
        assertFalse(FaizaNotificationParser.isSensitiveOrAuthNotification("com.whatsapp", "Rahim", "Hey bro, kemon acho?"))
    }

    @Test
    fun detectsHiddenPlaceholdersAndNormalText() {
        assertTrue(FaizaNotificationParser.isHiddenPlaceholder(""))
        assertTrue(FaizaNotificationParser.isHiddenPlaceholder("Sensitive notification content hidden"))
        assertTrue(FaizaNotificationParser.isHiddenPlaceholder("You have a new message"))
        assertTrue(FaizaNotificationParser.isHiddenPlaceholder("Checking for new messages"))
        assertFalse(FaizaNotificationParser.isHiddenPlaceholder("Assalamu Alaikum, free tonight?"))
    }

    @Test
    fun detectsSpamAndAutomatedLoops() {
        assertTrue(FaizaNotificationParser.isSuspiciousMessage("Congratulations! You won a lottery prize!"))
        assertTrue(FaizaNotificationParser.isSuspiciousMessage("Visit https://bit.ly/claim-now"))
        assertFalse(FaizaNotificationParser.isSuspiciousMessage("See you at 5 PM at the cafe"))

        assertTrue(FaizaNotificationParser.looksLikeAutomatedReply("This is an automatic out of office response."))
        assertTrue(FaizaNotificationParser.looksLikeAutomatedReply("[FAIZA Auto-Reply] I am busy right now."))
        assertFalse(FaizaNotificationParser.looksLikeAutomatedReply("Thanks, I will call you later."))
    }

    @Test
    fun guardsAgainstSelfMessagesOnlyWhenAppropriate() {
        assertTrue(FaizaNotificationParser.shouldSkipSelfMessage("You", "Hi", "", "Faisal", false))
        assertTrue(FaizaNotificationParser.shouldSkipSelfMessage("Chat", "You: ok", "", "Faisal", false))
        assertTrue(FaizaNotificationParser.shouldSkipSelfMessage("Chat", "ok", "Faisal", "Faisal", false))
        assertTrue(FaizaNotificationParser.shouldSkipSelfMessage("Me", "hi", "", "Faisal", true))
        assertFalse(FaizaNotificationParser.shouldSkipSelfMessage("Rahim", "Hello", "Rahim", "Faisal", false))
    }

    @Test
    fun allowsRapidIdenticalMessagesWithDifferentPostTimesWhileDedupingReposts() {
        val fp1 = FaizaNotificationParser.buildFingerprint("com.whatsapp", "key1", "Rahim", "Hi", 1000L)
        val fp2 = FaizaNotificationParser.buildFingerprint("com.whatsapp", "key1", "Rahim", "Hi", 5000L)
        assertNotEquals(fp1, fp2)

        val cache = mutableMapOf<String, Long>()
        assertFalse(FaizaNotificationParser.isDuplicateAndRecord(fp1, 10_000L, cache))
        // Exact same repost within window is skipped
        assertTrue(FaizaNotificationParser.isDuplicateAndRecord(fp1, 15_000L, cache))
        // Genuine second "Hi" with a newer postTime is NOT dropped
        assertFalse(FaizaNotificationParser.isDuplicateAndRecord(fp2, 16_000L, cache))
    }

    @Test
    fun evaluatesWorkingHoursIncludingOvernightWindow() {
        // Always allowed when disabled
        assertTrue(FaizaNotificationParser.isWithinWorkingHours(false, 9, 0, 17, 0, "1,2,3", 23, 0, 6))
        // Standard daytime window (09:00 -> 17:00)
        assertTrue(FaizaNotificationParser.isWithinWorkingHours(true, 9, 0, 17, 0, "1,2,3,4,5", 10, 30, 2))
        assertFalse(FaizaNotificationParser.isWithinWorkingHours(true, 9, 0, 17, 0, "1,2,3,4,5", 20, 0, 2))
        assertFalse(FaizaNotificationParser.isWithinWorkingHours(true, 9, 0, 17, 0, "1,2,3,4,5", 10, 30, 0))
        // Overnight window (22:00 -> 07:00)
        assertTrue(FaizaNotificationParser.isWithinWorkingHours(true, 22, 0, 7, 0, "0,1,2,3,4,5,6", 23, 15, 1))
        assertTrue(FaizaNotificationParser.isWithinWorkingHours(true, 22, 0, 7, 0, "0,1,2,3,4,5,6", 6, 45, 1))
        assertFalse(FaizaNotificationParser.isWithinWorkingHours(true, 22, 0, 7, 0, "0,1,2,3,4,5,6", 12, 0, 1))
    }

    @Test
    fun redactsSecretsAndClassifiesHttpFailures() {
        val raw = "Failed with Bearer abcdefghijklmnopqrstuvwxyz123456 and AIzaSyD1234567890123456789012345 and card 4111222233334444"
        val sanitized = FaizaNotificationParser.sanitizeDiagnosticError(raw, 200)
        assertFalse(sanitized.contains("abcdefghijklmnopqrstuvwxyz"))
        assertFalse(sanitized.contains("AIzaSyD1234567890123456789012345"))
        assertFalse(sanitized.contains("4111222233334444"))
        assertTrue(sanitized.contains("[redacted]"))

        assertEquals("rate_limit_reached", FaizaNotificationParser.classifyHttpFailure(429, null).first)
        assertEquals("quota_exhausted", FaizaNotificationParser.classifyHttpFailure(402, null).first)
        assertEquals("permission_missing", FaizaNotificationParser.classifyHttpFailure(401, null).first)
        assertEquals("auto_reply_disabled", FaizaNotificationParser.classifyHttpFailure(409, null).first)
        assertEquals("network_unavailable", FaizaNotificationParser.classifyHttpFailure(0, null).first)
        assertEquals("ai_generation_failed", FaizaNotificationParser.classifyHttpFailure(503, null).first)
    }

    @Test
    fun resolvesKnownMessagingAppNames() {
        assertEquals("WhatsApp", FaizaNotificationParser.resolveAppName("com.whatsapp"))
        assertEquals("WhatsApp Business", FaizaNotificationParser.resolveAppName("com.whatsapp.w4b"))
        assertEquals("Telegram", FaizaNotificationParser.resolveAppName("org.telegram.plus"))
        assertEquals("Facebook Messenger", FaizaNotificationParser.resolveAppName("com.facebook.orca"))
        assertEquals("IMO", FaizaNotificationParser.resolveAppName("com.imo.android.imoim"))
        assertEquals("Signal", FaizaNotificationParser.resolveAppName("org.thoughtcrime.securesms"))
    }
}
