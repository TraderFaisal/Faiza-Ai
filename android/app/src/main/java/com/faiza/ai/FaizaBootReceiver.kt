package com.faiza.ai

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Rebinds FAIZA's NotificationListenerService after device boot or APK update
 * strictly when the user has already granted Notification Access in Android Settings.
 * Never enables auto-reply without explicit user consent.
 */
class FaizaBootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        val ctx = context ?: return
        val action = intent?.action ?: return
        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            if (FaizaNotificationListenerService.isNotificationAccessEnabled(ctx)) {
                FaizaNotificationListenerService.requestListenerRebind(ctx)
            }
        }
    }
}
