package com.faiza.ai;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.Intent;
import android.graphics.Path;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

public class FaizaAccessibilityService extends AccessibilityService {
    private static volatile FaizaAccessibilityService instance = null;

    public static FaizaAccessibilityService getInstance() {
        return instance;
    }

    public static boolean isServiceEnabled() {
        return instance != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Event-driven only when user issues explicit mobile control gestures
    }

    @Override
    public void onInterrupt() {
        // Required override
    }

    @Override
    public boolean onUnbind(Intent intent) {
        if (instance == this) {
            instance = null;
        }
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        if (instance == this) {
            instance = null;
        }
        super.onDestroy();
    }

    public boolean executeNamedGlobalAction(String actionName) {
        if (actionName == null) return false;
        switch (actionName.trim().toLowerCase()) {
            case "home":
                return performGlobalAction(GLOBAL_ACTION_HOME);
            case "back":
                return performGlobalAction(GLOBAL_ACTION_BACK);
            case "recents":
                return performGlobalAction(GLOBAL_ACTION_RECENTS);
            case "notifications":
                return performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS);
            case "quick_settings":
                return performGlobalAction(GLOBAL_ACTION_QUICK_SETTINGS);
            case "screenshot":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    return performGlobalAction(GLOBAL_ACTION_TAKE_SCREENSHOT);
                }
                return false;
            case "lock_screen":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    return performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN);
                }
                return false;
            default:
                return false;
        }
    }

    public boolean tapPercent(float xPct, float yPct) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float x = Math.max(4f, Math.min(dm.widthPixels - 4f, (xPct / 100f) * dm.widthPixels));
        float y = Math.max(4f, Math.min(dm.heightPixels - 4f, (yPct / 100f) * dm.heightPixels));

        Path path = new Path();
        path.moveTo(x, y);
        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0L, 65L);
        return dispatchGesture(
                new GestureDescription.Builder().addStroke(stroke).build(),
                null,
                null
        );
    }

    public boolean swipeDirection(String direction) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || direction == null) return false;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float cx = dm.widthPixels * 0.5f;
        float cy = dm.heightPixels * 0.5f;
        float dx = dm.widthPixels * 0.34f;
        float dy = dm.heightPixels * 0.28f;

        Path path = new Path();
        switch (direction.trim().toLowerCase()) {
            case "down":
                // Scroll page down -> finger moves up
                path.moveTo(cx, cy + dy);
                path.lineTo(cx, cy - dy);
                break;
            case "up":
                // Scroll page up -> finger moves down
                path.moveTo(cx, cy - dy);
                path.lineTo(cx, cy + dy);
                break;
            case "left":
                path.moveTo(cx + dx, cy);
                path.lineTo(cx - dx, cy);
                break;
            case "right":
                path.moveTo(cx - dx, cy);
                path.lineTo(cx + dx, cy);
                break;
            default:
                return false;
        }

        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0L, 280L);
        return dispatchGesture(
                new GestureDescription.Builder().addStroke(stroke).build(),
                null,
                null
        );
    }

    public boolean setFocusedText(String text) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        AccessibilityNodeInfo focused = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (focused == null) {
            root.recycle();
            return false;
        }
        try {
            Bundle args = new Bundle();
            args.putCharSequence(
                    AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                    text != null ? text : ""
            );
            return focused.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
        } finally {
            focused.recycle();
            root.recycle();
        }
    }
}
