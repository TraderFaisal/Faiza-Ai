package com.faiza.ai;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Path;
import android.graphics.Rect;
import android.hardware.HardwareBuffer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.accessibility.AccessibilityWindowInfo;
import androidx.annotation.NonNull;
import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;

public class FaizaAccessibilityService extends AccessibilityService {
    private static volatile FaizaAccessibilityService instance = null;
    private static final int MAX_SNAPSHOT_NODES = 160;
    private static final int MAX_TREE_DEPTH = 28;

    private final AtomicLong screenGeneration = new AtomicLong(0L);
    private volatile String lastPackageName = "";
    private volatile String lastWindowTitle = "";
    private volatile boolean emergencyCancelled = false;
    private HandlerThread workerThread;
    private Handler workerHandler;

    public static FaizaAccessibilityService getInstance() {
        return instance;
    }

    public static boolean isServiceEnabled() {
        return instance != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        if (workerThread == null) {
            workerThread = new HandlerThread("FaizaAccWorker");
            workerThread.start();
            workerHandler = new Handler(workerThread.getLooper());
        }
        instance = this;
        emergencyCancelled = false;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null) return;
        int type = event.getEventType();
        if (type == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                || type == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED
                || type == AccessibilityEvent.TYPE_VIEW_SCROLLED
                || type == AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED) {
            screenGeneration.incrementAndGet();
        }
        CharSequence pkg = event.getPackageName();
        if (pkg != null && pkg.length() > 0) {
            lastPackageName = pkg.toString();
        }
        if (type == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED && event.getText() != null && !event.getText().isEmpty()) {
            CharSequence first = event.getText().get(0);
            if (first != null && first.length() > 0) {
                lastWindowTitle = first.toString();
            }
        }
    }

    @Override
    public void onInterrupt() {
        // Required override
    }

    private static final String[] SENSITIVE_PACKAGE_KEYWORDS = new String[]{
            "authenticator",
            "banking",
            "bkash",
            "nagad",
            "nexus.pay",
            "citytouch",
            "bracbank",
            "paypal",
            "lastpass",
            "1password",
            "bitwarden",
            "keepass"
    };

    private static final String[] SENSITIVE_FIELD_KEYWORDS = new String[]{
            "password",
            "passwd",
            "passcode",
            "otp",
            "one-time",
            "verification code",
            "pin",
            "cvv",
            "2fa",
            "security code"
    };

    private boolean isSensitiveAuthPackage(String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        String lower = pkg.toLowerCase(Locale.ROOT);
        for (String kw : SENSITIVE_PACKAGE_KEYWORDS) {
            if (lower.contains(kw)) return true;
        }
        return false;
    }

    private boolean isSensitiveInputNode(AccessibilityNodeInfo node) {
        if (node == null) return false;
        if (node.isPassword()) return true;
        String viewId = safeStr(node.getViewIdResourceName()).toLowerCase(Locale.ROOT);
        String desc = safeStr(node.getContentDescription()).toLowerCase(Locale.ROOT);
        String hint = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? safeStr(node.getHintText()).toLowerCase(Locale.ROOT)
                : "";
        String combined = viewId + " " + desc + " " + hint;
        for (String kw : SENSITIVE_FIELD_KEYWORDS) {
            if (combined.contains(kw)) return true;
        }
        return false;
    }

    @Override
    public boolean onUnbind(Intent intent) {
        if (instance == this) {
            instance = null;
        }
        FaizaAutoReplyService.Companion.verifyRunningPermissions(getApplicationContext());
        FaizaNativeBridge.INSTANCE.dispatchEvent(
                "faiza-permissions-changed",
                FaizaPermissionManager.INSTANCE.getStatusJson(getApplicationContext())
        );
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        if (instance == this) {
            instance = null;
        }
        FaizaAutoReplyService.Companion.verifyRunningPermissions(getApplicationContext());
        if (workerThread != null) {
            workerThread.quitSafely();
            workerThread = null;
            workerHandler = null;
        }
        super.onDestroy();
    }

    public void resetEmergencyCancel() {
        emergencyCancelled = false;
    }

    public void emergencyCancel() {
        emergencyCancelled = true;
    }

    public long getScreenGeneration() {
        return screenGeneration.get();
    }

    private String resolveAppLabel(String packageName) {
        if (packageName == null || packageName.isEmpty()) return "";
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(packageName, 0);
            CharSequence label = pm.getApplicationLabel(ai);
            return label != null ? label.toString() : packageName;
        } catch (Exception ignored) {
            return packageName;
        }
    }

    public AccessibilityNodeInfo getBestRootNode() {
        AccessibilityNodeInfo active = getRootInActiveWindow();
        if (active != null) return active;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            List<AccessibilityWindowInfo> windows = getWindows();
            if (windows != null) {
                for (AccessibilityWindowInfo w : windows) {
                    if (w != null && w.getType() == AccessibilityWindowInfo.TYPE_APPLICATION) {
                        AccessibilityNodeInfo root = w.getRoot();
                        if (root != null) return root;
                    }
                }
            }
        }
        return null;
    }

    public JSONObject getForegroundAppJson() {
        JSONObject res = new JSONObject();
        AccessibilityNodeInfo root = getBestRootNode();
        String pkg = lastPackageName;
        if (root != null) {
            try {
                CharSequence p = root.getPackageName();
                if (p != null && p.length() > 0) {
                    pkg = p.toString();
                }
            } finally {
                root.recycle();
            }
        }
        try {
            res.put("packageName", pkg != null ? pkg : "");
            res.put("appName", resolveAppLabel(pkg));
            res.put("windowTitle", lastWindowTitle != null ? lastWindowTitle : "");
            res.put("generation", screenGeneration.get());
            res.put("accessibilityEnabled", true);
        } catch (Exception ignored) {
        }
        return res;
    }

    private static class NodeCandidate {
        AccessibilityNodeInfo node;
        String path;
        String text;
        String contentDesc;
        String viewId;
        String className;
        String packageName;
        Rect bounds;
        boolean clickable;
        boolean editable;
        boolean scrollable;
        boolean checked;
        boolean focused;
        boolean enabled;
        boolean selected;
        int score;

        void recycle() {
            if (node != null) {
                try {
                    node.recycle();
                } catch (Exception ignored) {
                }
                node = null;
            }
        }

        JSONObject toJson() {
            JSONObject obj = new JSONObject();
            try {
                obj.put("nodePath", path);
                obj.put("text", text);
                obj.put("contentDescription", contentDesc);
                obj.put("viewId", viewId);
                obj.put("className", className);
                obj.put("packageName", packageName);
                obj.put("clickable", clickable);
                obj.put("editable", editable);
                obj.put("scrollable", scrollable);
                obj.put("checked", checked);
                obj.put("focused", focused);
                obj.put("enabled", enabled);
                obj.put("selected", selected);
                JSONObject b = new JSONObject();
                b.put("left", bounds.left);
                b.put("top", bounds.top);
                b.put("right", bounds.right);
                b.put("bottom", bounds.bottom);
                b.put("centerX", bounds.centerX());
                b.put("centerY", bounds.centerY());
                obj.put("bounds", b);
            } catch (Exception ignored) {
            }
            return obj;
        }
    }

    private static String safeStr(CharSequence cs) {
        return cs != null ? cs.toString().trim() : "";
    }

    private void collectCandidates(
            AccessibilityNodeInfo node,
            String path,
            int depth,
            int screenW,
            int screenH,
            List<NodeCandidate> out,
            boolean keepAllForSearch
    ) {
        if (node == null || depth > MAX_TREE_DEPTH) return;
        if (!keepAllForSearch && out.size() >= MAX_SNAPSHOT_NODES) return;

        Rect rect = new Rect();
        node.getBoundsInScreen(rect);
        boolean visible = node.isVisibleToUser()
                && rect.width() > 1
                && rect.height() > 1
                && rect.right > 0
                && rect.bottom > 0
                && rect.left < screenW
                && rect.top < screenH;

        String viewId = safeStr(node.getViewIdResourceName());
        String cls = safeStr(node.getClassName());
        String pkg = safeStr(node.getPackageName());

        // Security guardrail: never inspect banking/auth apps or password/OTP/PIN fields
        if (isSensitiveAuthPackage(pkg) || isSensitiveInputNode(node)) {
            return;
        }

        String text = safeStr(node.getText());
        String desc = safeStr(node.getContentDescription());

        boolean meaningful = visible && (
                !text.isEmpty()
                        || !desc.isEmpty()
                        || node.isClickable()
                        || node.isEditable()
                        || node.isScrollable()
                        || node.isFocused()
        );

        if (meaningful) {
            NodeCandidate c = new NodeCandidate();
            c.node = AccessibilityNodeInfo.obtain(node);
            c.path = path;
            c.text = text.length() > 300 ? text.substring(0, 300) : text;
            c.contentDesc = desc.length() > 300 ? desc.substring(0, 300) : desc;
            c.viewId = viewId;
            c.className = cls;
            c.packageName = pkg;
            c.bounds = rect;
            c.clickable = node.isClickable();
            c.editable = node.isEditable();
            c.scrollable = node.isScrollable();
            c.checked = node.isChecked();
            c.focused = node.isFocused();
            c.enabled = node.isEnabled();
            c.selected = node.isSelected();
            out.add(c);
        }

        int childCount = node.getChildCount();
        for (int i = 0; i < childCount; i++) {
            if (!keepAllForSearch && out.size() >= MAX_SNAPSHOT_NODES) break;
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null) {
                try {
                    collectCandidates(child, path + "." + i, depth + 1, screenW, screenH, out, keepAllForSearch);
                } finally {
                    child.recycle();
                }
            }
        }
    }

    private void recycleCandidates(List<NodeCandidate> list) {
        if (list == null) return;
        for (NodeCandidate c : list) {
            c.recycle();
        }
    }

    private String captureAccessibilityScreenshotDataUrl() {
        String existing = FaizaScreenCaptureService.getLatestFrameDataUrl();
        if (FaizaScreenCaptureService.isCaptureActive() && existing != null && !existing.isEmpty()) {
            return existing;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || Looper.myLooper() == Looper.getMainLooper()) {
            return "";
        }
        final CountDownLatch latch = new CountDownLatch(1);
        final AtomicReference<String> dataUrlRef = new AtomicReference<>("");
        try {
            takeScreenshot(
                    Display.DEFAULT_DISPLAY,
                    command -> {
                        if (workerHandler != null) {
                            workerHandler.post(command);
                        } else {
                            getMainExecutor().execute(command);
                        }
                    },
                    new TakeScreenshotCallback() {
                        @Override
                        public void onSuccess(@NonNull ScreenshotResult screenshot) {
                            Bitmap hwBitmap = null;
                            Bitmap swBitmap = null;
                            Bitmap scaled = null;
                            try {
                                HardwareBuffer hb = screenshot.getHardwareBuffer();
                                hwBitmap = Bitmap.wrapHardwareBuffer(hb, screenshot.getColorSpace());
                                hb.close();
                                if (hwBitmap != null) {
                                    swBitmap = hwBitmap.copy(Bitmap.Config.ARGB_8888, false);
                                    int w = swBitmap.getWidth();
                                    int h = swBitmap.getHeight();
                                    int maxW = 720;
                                    Bitmap target = swBitmap;
                                    if (w > maxW) {
                                        int newH = Math.max(120, Math.round((h * (float) maxW) / (float) w));
                                        scaled = Bitmap.createScaledBitmap(swBitmap, maxW, newH, true);
                                        target = scaled;
                                    }
                                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                                    target.compress(Bitmap.CompressFormat.JPEG, 70, baos);
                                    String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                                    dataUrlRef.set("data:image/jpeg;base64," + b64);
                                }
                            } catch (Throwable ignored) {
                            } finally {
                                if (scaled != null) scaled.recycle();
                                if (swBitmap != null) swBitmap.recycle();
                                if (hwBitmap != null) hwBitmap.recycle();
                                latch.countDown();
                            }
                        }

                        @Override
                        public void onFailure(int errorCode) {
                            latch.countDown();
                        }
                    }
            );
            latch.await(1100, TimeUnit.MILLISECONDS);
        } catch (Throwable ignored) {
        }
        return dataUrlRef.get();
    }

    public JSONObject getScreenSnapshotJson(boolean includeScreenshot) {
        JSONObject out = new JSONObject();
        DisplayMetrics dm = getResources().getDisplayMetrics();
        int screenW = Math.max(1, dm.widthPixels);
        int screenH = Math.max(1, dm.heightPixels);

        AccessibilityNodeInfo root = getBestRootNode();
        List<NodeCandidate> candidates = new ArrayList<>();
        String pkg = lastPackageName;

        if (root != null) {
            try {
                CharSequence p = root.getPackageName();
                if (p != null && p.length() > 0) pkg = p.toString();
                collectCandidates(root, "0", 0, screenW, screenH, candidates, false);
            } finally {
                root.recycle();
            }
        }

        try {
            JSONArray elements = new JSONArray();
            for (NodeCandidate c : candidates) {
                elements.put(c.toJson());
            }
            out.put("packageName", pkg != null ? pkg : "");
            out.put("appName", resolveAppLabel(pkg));
            out.put("windowTitle", lastWindowTitle != null ? lastWindowTitle : "");
            out.put("generation", screenGeneration.get());
            out.put("screenWidth", screenW);
            out.put("screenHeight", screenH);
            out.put("elementCount", elements.length());
            out.put("elements", elements);
            if (includeScreenshot) {
                String dataUrl = captureAccessibilityScreenshotDataUrl();
                if (dataUrl != null && !dataUrl.isEmpty()) {
                    out.put("screenshotDataUrl", dataUrl);
                }
            }
        } catch (Exception ignored) {
        } finally {
            recycleCandidates(candidates);
        }
        return out;
    }

    private List<NodeCandidate> findMatchingCandidates(JSONObject selector) {
        AccessibilityNodeInfo root = getBestRootNode();
        if (root == null) return Collections.emptyList();

        DisplayMetrics dm = getResources().getDisplayMetrics();
        List<NodeCandidate> all = new ArrayList<>();
        try {
            collectCandidates(root, "0", 0, Math.max(1, dm.widthPixels), Math.max(1, dm.heightPixels), all, true);
        } finally {
            root.recycle();
        }

        String nodePath = selector != null ? selector.optString("nodePath", "").trim() : "";
        String textQuery = selector != null ? selector.optString("text", "").trim().toLowerCase(Locale.ROOT) : "";
        String descQuery = selector != null ? selector.optString("contentDescription", "").trim().toLowerCase(Locale.ROOT) : "";
        String viewIdQuery = selector != null ? selector.optString("viewId", "").trim().toLowerCase(Locale.ROOT) : "";
        String classQuery = selector != null ? selector.optString("className", "").trim().toLowerCase(Locale.ROOT) : "";
        String anyQuery = selector != null ? selector.optString("query", "").trim().toLowerCase(Locale.ROOT) : "";
        boolean clickableOnly = selector != null && selector.optBoolean("clickableOnly", false);
        boolean editableOnly = selector != null && selector.optBoolean("editableOnly", false);
        boolean scrollableOnly = selector != null && selector.optBoolean("scrollableOnly", false);
        boolean exactOnly = selector != null && selector.optBoolean("exact", false);

        List<NodeCandidate> matched = new ArrayList<>();
        for (NodeCandidate c : all) {
            if (clickableOnly && !c.clickable) {
                c.recycle();
                continue;
            }
            if (editableOnly && !c.editable) {
                c.recycle();
                continue;
            }
            if (scrollableOnly && !c.scrollable) {
                c.recycle();
                continue;
            }

            int score = 0;
            String tLower = c.text.toLowerCase(Locale.ROOT);
            String dLower = c.contentDesc.toLowerCase(Locale.ROOT);
            String vLower = c.viewId.toLowerCase(Locale.ROOT);
            String clsLower = c.className.toLowerCase(Locale.ROOT);

            if (!nodePath.isEmpty()) {
                if (c.path.equals(nodePath)) {
                    score += 1000;
                } else {
                    c.recycle();
                    continue;
                }
            }

            if (!viewIdQuery.isEmpty()) {
                if (vLower.equals(viewIdQuery) || vLower.endsWith(":id/" + viewIdQuery)) {
                    score += 220;
                } else if (!exactOnly && vLower.contains(viewIdQuery)) {
                    score += 110;
                } else {
                    c.recycle();
                    continue;
                }
            }

            if (!textQuery.isEmpty()) {
                if (tLower.equals(textQuery)) {
                    score += 200;
                } else if (!exactOnly && tLower.contains(textQuery)) {
                    score += 100;
                } else if (!exactOnly && dLower.contains(textQuery)) {
                    score += 80;
                } else {
                    c.recycle();
                    continue;
                }
            }

            if (!descQuery.isEmpty()) {
                if (dLower.equals(descQuery)) {
                    score += 180;
                } else if (!exactOnly && dLower.contains(descQuery)) {
                    score += 90;
                } else if (!exactOnly && tLower.contains(descQuery)) {
                    score += 70;
                } else {
                    c.recycle();
                    continue;
                }
            }

            if (!classQuery.isEmpty()) {
                if (!clsLower.contains(classQuery)) {
                    c.recycle();
                    continue;
                }
                score += 40;
            }

            if (!anyQuery.isEmpty()) {
                if (tLower.equals(anyQuery) || dLower.equals(anyQuery)) {
                    score += 210;
                } else if (vLower.endsWith(":id/" + anyQuery)) {
                    score += 190;
                } else if (tLower.contains(anyQuery) || dLower.contains(anyQuery) || vLower.contains(anyQuery)) {
                    score += 100;
                } else {
                    c.recycle();
                    continue;
                }
            }

            if (score == 0 && (clickableOnly || editableOnly || scrollableOnly)) {
                score = c.focused ? 90 : 50;
            }

            if (score > 0) {
                if (c.clickable) score += 15;
                if (c.enabled) score += 10;
                c.score = score;
                matched.add(c);
            } else {
                c.recycle();
            }
        }

        matched.sort((a, b) -> Integer.compare(b.score, a.score));
        return matched;
    }

    public JSONObject findElementsJson(JSONObject selector) {
        JSONObject res = new JSONObject();
        List<NodeCandidate> matched = findMatchingCandidates(selector);
        try {
            JSONArray arr = new JSONArray();
            int limit = Math.min(20, matched.size());
            for (int i = 0; i < limit; i++) {
                arr.put(matched.get(i).toJson());
            }
            res.put("found", !matched.isEmpty());
            res.put("count", matched.size());
            res.put("elements", arr);
        } catch (Exception ignored) {
        } finally {
            recycleCandidates(matched);
        }
        return res;
    }

    private boolean dispatchGestureSync(GestureDescription gesture, long timeoutMs) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || emergencyCancelled) return false;
        if (Looper.myLooper() == Looper.getMainLooper()) {
            return dispatchGesture(gesture, null, workerHandler);
        }
        final CountDownLatch latch = new CountDownLatch(1);
        final AtomicBoolean ok = new AtomicBoolean(false);
        boolean started = dispatchGesture(
                gesture,
                new GestureResultCallback() {
                    @Override
                    public void onCompleted(GestureDescription gestureDescription) {
                        ok.set(true);
                        latch.countDown();
                    }

                    @Override
                    public void onCancelled(GestureDescription gestureDescription) {
                        ok.set(false);
                        latch.countDown();
                    }
                },
                workerHandler
        );
        if (!started) return false;
        try {
            latch.await(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException ignored) {
            return false;
        }
        return ok.get() && !emergencyCancelled;
    }

    public JSONObject tapElementJson(JSONObject selector) {
        JSONObject res = new JSONObject();
        if (emergencyCancelled) {
            try {
                res.put("success", false);
                res.put("error", "Cancelled by user.");
            } catch (Exception ignored) {
            }
            return res;
        }

        List<NodeCandidate> matched = findMatchingCandidates(selector);
        if (matched.isEmpty()) {
            try {
                res.put("success", false);
                res.put("error", "Target UI element not found on current screen.");
            } catch (Exception ignored) {
            }
            return res;
        }

        NodeCandidate target = matched.get(0);
        try {
            boolean clicked = false;
            AccessibilityNodeInfo cursor = AccessibilityNodeInfo.obtain(target.node);
            int depth = 0;
            while (cursor != null && depth < 7) {
                if (cursor.isClickable()) {
                    clicked = cursor.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    if (clicked) {
                        cursor.recycle();
                        break;
                    }
                }
                AccessibilityNodeInfo parent = cursor.getParent();
                cursor.recycle();
                cursor = parent;
                depth++;
            }
            if (!clicked && cursor != null) {
                cursor.recycle();
            }

            String method = "ACTION_CLICK";
            if (!clicked) {
                clicked = tapCoordinatesInternal(target.bounds.centerX(), target.bounds.centerY(), 65L);
                method = "GESTURE_TAP";
            }

            res.put("success", clicked);
            res.put("method", method);
            res.put("element", target.toJson());
            if (!clicked) {
                res.put("error", "Accessibility click and gesture tap were declined by the target view.");
            }
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("error", e.getMessage());
            } catch (Exception ignored) {
            }
        } finally {
            recycleCandidates(matched);
        }
        return res;
    }

    public JSONObject longPressElementJson(JSONObject selector) {
        JSONObject res = new JSONObject();
        List<NodeCandidate> matched = findMatchingCandidates(selector);
        if (matched.isEmpty()) {
            try {
                res.put("success", false);
                res.put("error", "Target UI element not found for long press.");
            } catch (Exception ignored) {
            }
            return res;
        }

        NodeCandidate target = matched.get(0);
        try {
            boolean ok = target.node.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK);
            String method = "ACTION_LONG_CLICK";
            if (!ok) {
                ok = tapCoordinatesInternal(target.bounds.centerX(), target.bounds.centerY(), 620L);
                method = "GESTURE_LONG_PRESS";
            }
            res.put("success", ok);
            res.put("method", method);
            res.put("element", target.toJson());
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("error", e.getMessage());
            } catch (Exception ignored) {
            }
        } finally {
            recycleCandidates(matched);
        }
        return res;
    }

    private boolean tapCoordinatesInternal(float xPx, float yPx, long durationMs) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || emergencyCancelled) return false;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float x = Math.max(4f, Math.min(dm.widthPixels - 4f, xPx));
        float y = Math.max(4f, Math.min(dm.heightPixels - 4f, yPx));
        Path path = new Path();
        path.moveTo(x, y);
        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0L, durationMs);
        return dispatchGestureSync(new GestureDescription.Builder().addStroke(stroke).build(), durationMs + 750L);
    }

    public JSONObject tapCoordinatesJson(float xPx, float yPx) {
        boolean ok = tapCoordinatesInternal(xPx, yPx, 65L);
        JSONObject res = new JSONObject();
        try {
            res.put("success", ok);
            res.put("x", xPx);
            res.put("y", yPx);
        } catch (Exception ignored) {
        }
        return res;
    }

    public boolean tapPercent(float xPct, float yPct) {
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float x = (xPct / 100f) * dm.widthPixels;
        float y = (yPct / 100f) * dm.heightPixels;
        return tapCoordinatesInternal(x, y, 65L);
    }

    public JSONObject typeTextJson(JSONObject selector, String text, boolean clearFirst, boolean submit) {
        JSONObject res = new JSONObject();
        if (emergencyCancelled) {
            try {
                res.put("success", false);
                res.put("error", "Cancelled by user.");
            } catch (Exception ignored) {
            }
            return res;
        }

        AccessibilityNodeInfo targetNode = null;
        AccessibilityNodeInfo root = getBestRootNode();
        List<NodeCandidate> matched = Collections.emptyList();

        try {
            if (selector != null && selector.length() > 0) {
                matched = findMatchingCandidates(selector);
                if (!matched.isEmpty()) {
                    targetNode = AccessibilityNodeInfo.obtain(matched.get(0).node);
                }
            }

            if (targetNode == null && root != null) {
                targetNode = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
            }

            if (targetNode == null) {
                JSONObject editableSel = new JSONObject();
                editableSel.put("editableOnly", true);
                matched = findMatchingCandidates(editableSel);
                if (!matched.isEmpty()) {
                    targetNode = AccessibilityNodeInfo.obtain(matched.get(0).node);
                }
            }

            if (targetNode == null) {
                res.put("success", false);
                res.put("error", "No editable input field found on screen.");
                return res;
            }

            if (isSensitiveInputNode(targetNode) || isSensitiveAuthPackage(safeStr(targetNode.getPackageName()))) {
                res.put("success", false);
                res.put("error", "Blocked for your privacy: FAIZA never types into password, OTP, PIN, or banking authentication fields.");
                return res;
            }

            if (!targetNode.isFocused()) {
                targetNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
            }

            if (clearFirst) {
                Bundle clearArgs = new Bundle();
                clearArgs.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "");
                targetNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, clearArgs);
            }

            Bundle args = new Bundle();
            args.putCharSequence(
                    AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                    text != null ? text : ""
            );
            boolean setOk = targetNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            if (!setOk) {
                targetNode.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                targetNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
                setOk = targetNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            }

            boolean submitted = false;
            if (setOk && submit && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                submitted = targetNode.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.getId());
            }

            res.put("success", setOk);
            res.put("submitted", submitted);
            res.put("typedText", text != null ? text : "");
            if (!setOk) {
                res.put("error", "Target field did not accept ACTION_SET_TEXT.");
            }
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("error", e.getMessage());
            } catch (Exception ignored) {
            }
        } finally {
            if (targetNode != null) targetNode.recycle();
            if (root != null) root.recycle();
            recycleCandidates(matched);
        }
        return res;
    }

    public boolean setFocusedText(String text) {
        JSONObject out = typeTextJson(null, text, true, false);
        return out.optBoolean("success", false);
    }

    public JSONObject scrollJson(String direction, JSONObject selector) {
        JSONObject res = new JSONObject();
        String dir = direction != null ? direction.trim().toLowerCase(Locale.ROOT) : "down";
        JSONObject scrollSel = selector != null ? selector : new JSONObject();
        try {
            scrollSel.put("scrollableOnly", true);
        } catch (Exception ignored) {
        }

        List<NodeCandidate> matched = findMatchingCandidates(scrollSel);
        boolean didNodeScroll = false;
        try {
            if (!matched.isEmpty()) {
                AccessibilityNodeInfo node = matched.get(0).node;
                int action = ("up".equals(dir) || "left".equals(dir))
                        ? AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD
                        : AccessibilityNodeInfo.ACTION_SCROLL_FORWARD;
                didNodeScroll = node.performAction(action);
            }
            if (didNodeScroll) {
                res.put("success", true);
                res.put("method", "ACCESSIBILITY_SCROLL");
                res.put("direction", dir);
                return res;
            }
        } catch (Exception ignored) {
        } finally {
            recycleCandidates(matched);
        }

        boolean swipeOk = swipeDirection(dir);
        try {
            res.put("success", swipeOk);
            res.put("method", "GESTURE_SWIPE");
            res.put("direction", dir);
        } catch (Exception ignored) {
        }
        return res;
    }

    public boolean swipeDirection(String direction) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || direction == null || emergencyCancelled) return false;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        float cx = dm.widthPixels * 0.5f;
        float cy = dm.heightPixels * 0.5f;
        float dx = dm.widthPixels * 0.34f;
        float dy = dm.heightPixels * 0.28f;

        Path path = new Path();
        switch (direction.trim().toLowerCase(Locale.ROOT)) {
            case "down":
                path.moveTo(cx, cy + dy);
                path.lineTo(cx, cy - dy);
                break;
            case "up":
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
        return dispatchGestureSync(new GestureDescription.Builder().addStroke(stroke).build(), 950L);
    }

    public JSONObject waitForElementJson(JSONObject selector, long timeoutMs) {
        long deadline = System.currentTimeMillis() + Math.max(300L, Math.min(12000L, timeoutMs));
        while (System.currentTimeMillis() < deadline && !emergencyCancelled) {
            JSONObject found = findElementsJson(selector);
            if (found.optBoolean("found", false)) {
                return found;
            }
            try {
                Thread.sleep(160L);
            } catch (InterruptedException ignored) {
                break;
            }
        }
        JSONObject timeoutRes = new JSONObject();
        try {
            timeoutRes.put("found", false);
            timeoutRes.put("count", 0);
            timeoutRes.put("elements", new JSONArray());
            timeoutRes.put("timedOut", true);
        } catch (Exception ignored) {
        }
        return timeoutRes;
    }

    public boolean executeNamedGlobalAction(String actionName) {
        if (actionName == null) return false;
        switch (actionName.trim().toLowerCase(Locale.ROOT)) {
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
}
