package com.faiza.ai;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Insets;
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
import android.view.Surface;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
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
    private volatile int lastScreenshotWidth = 0;
    private volatile int lastScreenshotHeight = 0;
    private HandlerThread workerThread;
    private Handler workerHandler;

    private synchronized Handler ensureWorkerHandler() {
        if (workerThread == null || !workerThread.isAlive()) {
            workerThread = new HandlerThread("FaizaAccWorker");
            workerThread.start();
            workerHandler = new Handler(workerThread.getLooper());
        } else if (workerHandler == null) {
            workerHandler = new Handler(workerThread.getLooper());
        }
        return workerHandler;
    }

    public static FaizaAccessibilityService getInstance() {
        return instance;
    }

    public static boolean isServiceEnabled() {
        return instance != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        ensureWorkerHandler();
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
            "rocket",
            "upay",
            "dbbl",
            "nexus.pay",
            "citytouch",
            "bracbank",
            "paypal",
            "paytm",
            "phonepe",
            "wallet",
            "payment",
            "upi",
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
            "one time",
            "verification code",
            "pin",
            "cvv",
            "cvc",
            "2fa",
            "security code",
            "card number",
            "credit card",
            "debit card",
            "payment",
            "upi",
            "routing",
            "bkash",
            "nagad",
            "rocket",
            "upay",
            "ওটিপি",
            "পাসওয়ার্ড",
            "পাসওয়ার্ড",
            "পিন",
            "বিকাশ",
            "নগদ",
            "রকেট",
            "পেমেন্ট",
            "কার্ড"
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

    public JSONObject getDisplayMetricsJson() {
        JSONObject res = new JSONObject();
        int realW = 1080;
        int realH = 2400;
        int statusBarH = 0;
        int navBarH = 0;
        int rotationDeg = 0;
        DisplayMetrics dm = getResources().getDisplayMetrics();
        try {
            WindowManager wm = (WindowManager) getSystemService(WINDOW_SERVICE);
            if (wm != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    WindowMetrics metrics = wm.getCurrentWindowMetrics();
                    Rect bounds = metrics.getBounds();
                    realW = Math.max(1, bounds.width());
                    realH = Math.max(1, bounds.height());
                    Insets sysBars = metrics.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.systemBars());
                    statusBarH = Math.max(0, sysBars.top);
                    navBarH = Math.max(0, sysBars.bottom);
                } else {
                    DisplayMetrics real = new DisplayMetrics();
                    wm.getDefaultDisplay().getRealMetrics(real);
                    realW = Math.max(1, real.widthPixels);
                    realH = Math.max(1, real.heightPixels);
                }
                int rot = wm.getDefaultDisplay().getRotation();
                if (rot == Surface.ROTATION_90) rotationDeg = 90;
                else if (rot == Surface.ROTATION_180) rotationDeg = 180;
                else if (rot == Surface.ROTATION_270) rotationDeg = 270;
            } else {
                realW = Math.max(1, dm.widthPixels);
                realH = Math.max(1, dm.heightPixels);
            }
            int orientation = getResources().getConfiguration().orientation;
            String orientStr = orientation == Configuration.ORIENTATION_LANDSCAPE ? "landscape" : "portrait";
            res.put("realWidth", realW);
            res.put("realHeight", realH);
            res.put("usableWidth", Math.max(1, dm.widthPixels));
            res.put("usableHeight", Math.max(1, dm.heightPixels));
            res.put("density", dm.density);
            res.put("densityDpi", dm.densityDpi);
            res.put("statusBarHeight", statusBarH);
            res.put("navigationBarHeight", navBarH);
            res.put("rotationDegrees", rotationDeg);
            res.put("orientation", orientStr);
            res.put("screenshotWidth", lastScreenshotWidth > 0 ? lastScreenshotWidth : realW);
            res.put("screenshotHeight", lastScreenshotHeight > 0 ? lastScreenshotHeight : realH);
            res.put("keyboardVisible", isKeyboardVisibleInternal());
        } catch (Exception ignored) {
        }
        return res;
    }

    private boolean isKeyboardVisibleInternal() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return false;
        try {
            List<AccessibilityWindowInfo> windows = getWindows();
            if (windows != null) {
                for (AccessibilityWindowInfo w : windows) {
                    if (w != null && w.getType() == AccessibilityWindowInfo.TYPE_INPUT_METHOD) {
                        return true;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return false;
    }

    private int[] getRealScreenSize() {
        JSONObject m = getDisplayMetricsJson();
        return new int[]{
                Math.max(1, m.optInt("realWidth", getResources().getDisplayMetrics().widthPixels)),
                Math.max(1, m.optInt("realHeight", getResources().getDisplayMetrics().heightPixels))
        };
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
        if (text.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            text = safeStr(node.getHintText());
        }
        if (desc.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            desc = safeStr(node.getTooltipText());
        }

        boolean hasClickAction = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            List<AccessibilityNodeInfo.AccessibilityAction> actionList = node.getActionList();
            if (actionList != null) {
                for (AccessibilityNodeInfo.AccessibilityAction act : actionList) {
                    if (act.getId() == AccessibilityNodeInfo.ACTION_CLICK) {
                        hasClickAction = true;
                        break;
                    }
                }
            }
        }

        boolean meaningful = visible && (
                !text.isEmpty()
                        || !desc.isEmpty()
                        || node.isClickable()
                        || hasClickAction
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

    private String captureAccessibilityScreenshotDataUrl(boolean forceFresh) {
        if (!forceFresh) {
            String existing = FaizaScreenCaptureService.getLatestFrameDataUrl();
            if (FaizaScreenCaptureService.isCaptureActive() && existing != null && !existing.isEmpty()) {
                return existing;
            }
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || Looper.myLooper() == Looper.getMainLooper()) {
            String fallback = FaizaScreenCaptureService.getLatestFrameDataUrl();
            return (FaizaScreenCaptureService.isCaptureActive() && fallback != null) ? fallback : "";
        }
        final CountDownLatch latch = new CountDownLatch(1);
        final AtomicReference<String> dataUrlRef = new AtomicReference<>("");
        final Handler h = ensureWorkerHandler();
        try {
            takeScreenshot(
                    Display.DEFAULT_DISPLAY,
                    command -> h.post(command),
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
                                    int hPx = swBitmap.getHeight();
                                    int maxW = 720;
                                    Bitmap target = swBitmap;
                                    if (w > maxW) {
                                        int newH = Math.max(120, Math.round((hPx * (float) maxW) / (float) w));
                                        scaled = Bitmap.createScaledBitmap(swBitmap, maxW, newH, true);
                                        target = scaled;
                                    }
                                    lastScreenshotWidth = target.getWidth();
                                    lastScreenshotHeight = target.getHeight();
                                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                                    target.compress(Bitmap.CompressFormat.JPEG, 72, baos);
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
                            String fallback = FaizaScreenCaptureService.getLatestFrameDataUrl();
                            if (FaizaScreenCaptureService.isCaptureActive() && fallback != null && !fallback.isEmpty()) {
                                dataUrlRef.set(fallback);
                            }
                            latch.countDown();
                        }
                    }
            );
            latch.await(1500, TimeUnit.MILLISECONDS);
        } catch (Throwable ignored) {
        }
        return dataUrlRef.get();
    }

    public JSONObject getScreenSnapshotJson(boolean includeScreenshot) {
        return getScreenSnapshotJson(includeScreenshot, false);
    }

    public JSONObject getScreenSnapshotJson(boolean includeScreenshot, boolean forceFreshScreenshot) {
        JSONObject out = new JSONObject();
        int[] realSize = getRealScreenSize();
        int screenW = realSize[0];
        int screenH = realSize[1];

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
            boolean hasEditable = false;
            for (NodeCandidate c : candidates) {
                if (c.editable) hasEditable = true;
                elements.put(c.toJson());
            }
            boolean isSensitivePkg = isSensitiveAuthPackage(pkg);
            JSONObject metrics = getDisplayMetricsJson();
            out.put("packageName", pkg != null ? pkg : "");
            out.put("appName", resolveAppLabel(pkg));
            out.put("windowTitle", lastWindowTitle != null ? lastWindowTitle : "");
            out.put("generation", screenGeneration.get());
            out.put("screenWidth", screenW);
            out.put("screenHeight", screenH);
            out.put("densityDpi", metrics.optInt("densityDpi", 0));
            out.put("statusBarHeight", metrics.optInt("statusBarHeight", 0));
            out.put("navigationBarHeight", metrics.optInt("navigationBarHeight", 0));
            out.put("rotationDegrees", metrics.optInt("rotationDegrees", 0));
            out.put("orientation", metrics.optString("orientation", "portrait"));
            out.put("keyboardVisible", metrics.optBoolean("keyboardVisible", false));
            out.put("isSensitivePackage", isSensitivePkg);
            out.put("hasEditableField", hasEditable);
            out.put("uiAccessible", root != null && !isSensitivePkg);
            out.put("elementCount", elements.length());
            out.put("elements", elements);
            if (includeScreenshot && !isSensitivePkg) {
                String dataUrl = captureAccessibilityScreenshotDataUrl(forceFreshScreenshot);
                if (dataUrl != null && !dataUrl.isEmpty()) {
                    out.put("screenshotDataUrl", dataUrl);
                    out.put("screenshotWidth", lastScreenshotWidth > 0 ? lastScreenshotWidth : screenW);
                    out.put("screenshotHeight", lastScreenshotHeight > 0 ? lastScreenshotHeight : screenH);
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
        Handler h = ensureWorkerHandler();
        if (Looper.myLooper() == Looper.getMainLooper()) {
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
                    h
            );
            if (!started) return false;
            try {
                latch.await(Math.min(timeoutMs, 1200L), TimeUnit.MILLISECONDS);
            } catch (InterruptedException ignored) {
                return false;
            }
            return ok.get() && !emergencyCancelled;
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
                h
        );
        if (!started) return false;
        try {
            latch.await(timeoutMs, TimeUnit.MILLISECONDS);
        } catch (InterruptedException ignored) {
            return false;
        }
        return ok.get() && !emergencyCancelled;
    }

    private boolean waitForGenerationChange(long beforeGen, long maxWaitMs) {
        long deadline = System.currentTimeMillis() + maxWaitMs;
        while (System.currentTimeMillis() < deadline && !emergencyCancelled) {
            if (screenGeneration.get() > beforeGen) return true;
            try {
                Thread.sleep(45L);
            } catch (InterruptedException ignored) {
                break;
            }
        }
        return screenGeneration.get() > beforeGen;
    }

    public JSONObject tapElementJson(JSONObject selector) {
        JSONObject res = new JSONObject();
        if (emergencyCancelled) {
            try {
                res.put("success", false);
                res.put("error", "Cancelled by user.");
                res.put("errorCategory", "cancelled");
            } catch (Exception ignored) {
            }
            return res;
        }

        long beforeGen = screenGeneration.get();
        List<NodeCandidate> matched = findMatchingCandidates(selector);
        boolean stalePathFallback = false;

        // If nodePath became stale after a UI update, fall back to semantic fields automatically
        if (matched.isEmpty() && selector != null && selector.has("nodePath")) {
            try {
                JSONObject semanticSel = new JSONObject(selector.toString());
                semanticSel.remove("nodePath");
                if (semanticSel.length() > 0) {
                    matched = findMatchingCandidates(semanticSel);
                    stalePathFallback = !matched.isEmpty();
                }
            } catch (Exception ignored) {
            }
        }

        if (matched.isEmpty()) {
            try {
                res.put("success", false);
                res.put("errorCategory", "target_not_found");
                res.put("beforeGeneration", beforeGen);
                res.put("newGeneration", screenGeneration.get());
                res.put("error", "Target UI element not found on current screen.");
            } catch (Exception ignored) {
            }
            return res;
        }

        NodeCandidate target = matched.get(0);
        try {
            boolean clicked = false;
            boolean fallbackUsed = stalePathFallback;
            String method = "ACTION_CLICK";

            // 1. Try ACTION_CLICK on target or up to 7 clickable ancestors
            AccessibilityNodeInfo cursor = AccessibilityNodeInfo.obtain(target.node);
            int depth = 0;
            while (cursor != null && depth < 7) {
                if (cursor.isEnabled() && (cursor.isClickable() || depth == 0)) {
                    clicked = cursor.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    if (clicked) {
                        method = depth == 0 ? "ACTION_CLICK" : "ACTION_CLICK_ANCESTOR";
                        cursor.recycle();
                        cursor = null;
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

            // 2. Fallback to coordinate gesture tap at real screen bounds center
            if (!clicked) {
                fallbackUsed = true;
                clicked = tapCoordinatesInternal(target.bounds.centerX(), target.bounds.centerY(), 70L);
                method = "GESTURE_TAP";
            }

            boolean screenChanged = clicked && waitForGenerationChange(beforeGen, 260L);
            res.put("success", clicked);
            res.put("method", method);
            res.put("fallbackUsed", fallbackUsed);
            res.put("beforeGeneration", beforeGen);
            res.put("newGeneration", screenGeneration.get());
            res.put("screenChanged", screenChanged);
            res.put("element", target.toJson());
            if (!clicked) {
                res.put("errorCategory", "action_rejected");
                res.put("error", "Accessibility ACTION_CLICK and gesture tap were both declined by the target view.");
            }
        } catch (Exception e) {
            try {
                res.put("success", false);
                res.put("errorCategory", "exception");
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
        long beforeGen = screenGeneration.get();
        List<NodeCandidate> matched = findMatchingCandidates(selector);
        if (matched.isEmpty()) {
            try {
                res.put("success", false);
                res.put("errorCategory", "target_not_found");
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
                ok = tapCoordinatesInternal(target.bounds.centerX(), target.bounds.centerY(), 640L);
                method = "GESTURE_LONG_PRESS";
            }
            boolean screenChanged = ok && waitForGenerationChange(beforeGen, 260L);
            res.put("success", ok);
            res.put("method", method);
            res.put("screenChanged", screenChanged);
            res.put("beforeGeneration", beforeGen);
            res.put("newGeneration", screenGeneration.get());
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

    private float[] clampToRealScreen(float xPx, float yPx) {
        int[] real = getRealScreenSize();
        float x = Math.max(4f, Math.min(real[0] - 4f, xPx));
        float y = Math.max(4f, Math.min(real[1] - 4f, yPx));
        return new float[]{x, y, real[0], real[1]};
    }

    private boolean tapCoordinatesInternal(float xPx, float yPx, long durationMs) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || emergencyCancelled) return false;
        float[] c = clampToRealScreen(xPx, yPx);
        Path path = new Path();
        path.moveTo(c[0], c[1]);
        GestureDescription.StrokeDescription stroke =
                new GestureDescription.StrokeDescription(path, 0L, durationMs);
        return dispatchGestureSync(new GestureDescription.Builder().addStroke(stroke).build(), durationMs + 900L);
    }

    public JSONObject tapCoordinatesJson(float xPx, float yPx) {
        long beforeGen = screenGeneration.get();
        float[] c = clampToRealScreen(xPx, yPx);
        boolean ok = tapCoordinatesInternal(c[0], c[1], 70L);
        boolean changed = ok && waitForGenerationChange(beforeGen, 260L);
        JSONObject res = new JSONObject();
        try {
            res.put("success", ok);
            res.put("method", "GESTURE_TAP");
            res.put("x", c[0]);
            res.put("y", c[1]);
            res.put("screenWidth", (int) c[2]);
            res.put("screenHeight", (int) c[3]);
            res.put("beforeGeneration", beforeGen);
            res.put("newGeneration", screenGeneration.get());
            res.put("screenChanged", changed);
            if (!ok) {
                res.put("error", "Gesture tap was cancelled or rejected by Android.");
            }
        } catch (Exception ignored) {
        }
        return res;
    }

    public JSONObject doubleTapCoordinatesJson(float xPx, float yPx) {
        JSONObject res = new JSONObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || emergencyCancelled) {
            try {
                res.put("success", false);
                res.put("error", "Double tap requires Android 8.0+ and active Accessibility Service.");
            } catch (Exception ignored) {
            }
            return res;
        }
        long beforeGen = screenGeneration.get();
        float[] c = clampToRealScreen(xPx, yPx);
        Path p1 = new Path();
        p1.moveTo(c[0], c[1]);
        Path p2 = new Path();
        p2.moveTo(c[0], c[1]);
        GestureDescription.Builder builder = new GestureDescription.Builder();
        builder.addStroke(new GestureDescription.StrokeDescription(p1, 0L, 50L));
        builder.addStroke(new GestureDescription.StrokeDescription(p2, 110L, 50L));
        boolean ok = dispatchGestureSync(builder.build(), 1200L);
        boolean changed = ok && waitForGenerationChange(beforeGen, 260L);
        try {
            res.put("success", ok);
            res.put("method", "GESTURE_DOUBLE_TAP");
            res.put("x", c[0]);
            res.put("y", c[1]);
            res.put("screenChanged", changed);
        } catch (Exception ignored) {
        }
        return res;
    }

    public JSONObject longPressCoordinatesJson(float xPx, float yPx, long durationMs) {
        long dur = Math.max(450L, Math.min(2500L, durationMs > 0 ? durationMs : 650L));
        long beforeGen = screenGeneration.get();
        float[] c = clampToRealScreen(xPx, yPx);
        boolean ok = tapCoordinatesInternal(c[0], c[1], dur);
        boolean changed = ok && waitForGenerationChange(beforeGen, 260L);
        JSONObject res = new JSONObject();
        try {
            res.put("success", ok);
            res.put("method", "GESTURE_LONG_PRESS");
            res.put("x", c[0]);
            res.put("y", c[1]);
            res.put("durationMs", dur);
            res.put("screenChanged", changed);
        } catch (Exception ignored) {
        }
        return res;
    }

    public JSONObject dragCoordinatesJson(float startX, float startY, float endX, float endY, long durationMs) {
        JSONObject res = new JSONObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N || emergencyCancelled) {
            try {
                res.put("success", false);
                res.put("error", "Drag/swipe requires Android 7.0+ and active Accessibility Service.");
            } catch (Exception ignored) {
            }
            return res;
        }
        long dur = Math.max(120L, Math.min(2000L, durationMs > 0 ? durationMs : 320L));
        long beforeGen = screenGeneration.get();
        float[] s = clampToRealScreen(startX, startY);
        float[] e = clampToRealScreen(endX, endY);
        Path path = new Path();
        path.moveTo(s[0], s[1]);
        path.lineTo(e[0], e[1]);
        GestureDescription.StrokeDescription stroke = new GestureDescription.StrokeDescription(path, 0L, dur);
        boolean ok = dispatchGestureSync(new GestureDescription.Builder().addStroke(stroke).build(), dur + 900L);
        boolean changed = ok && waitForGenerationChange(beforeGen, 280L);
        try {
            res.put("success", ok);
            res.put("method", "GESTURE_DRAG");
            res.put("startX", s[0]);
            res.put("startY", s[1]);
            res.put("endX", e[0]);
            res.put("endY", e[1]);
            res.put("durationMs", dur);
            res.put("screenChanged", changed);
        } catch (Exception ignored) {
        }
        return res;
    }

    public boolean tapPercent(float xPct, float yPct) {
        int[] real = getRealScreenSize();
        float x = (xPct / 100f) * real[0];
        float y = (yPct / 100f) * real[1];
        return tapCoordinatesInternal(x, y, 70L);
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
        int[] real = getRealScreenSize();
        float cx = real[0] * 0.5f;
        float cy = real[1] * 0.5f;
        float dx = real[0] * 0.34f;
        float dy = real[1] * 0.28f;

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
        return dispatchGestureSync(new GestureDescription.Builder().addStroke(stroke).build(), 1050L);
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

    private boolean isSearchLikeInput(AccessibilityNodeInfo node) {
        if (node == null) return false;
        String viewId = safeStr(node.getViewIdResourceName()).toLowerCase(Locale.ROOT);
        String hint = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? safeStr(node.getHintText()).toLowerCase(Locale.ROOT)
                : "";
        String desc = safeStr(node.getContentDescription()).toLowerCase(Locale.ROOT);
        String combined = viewId + " " + hint + " " + desc;
        return combined.contains("search")
                || combined.contains("find")
                || combined.contains("খুঁজুন")
                || combined.contains("সার্চ");
    }

    private boolean isSendButtonNode(AccessibilityNodeInfo node) {
        if (node == null) return false;
        if (!node.isClickable() && !node.isEnabled()) return false;
        String viewId = safeStr(node.getViewIdResourceName()).toLowerCase(Locale.ROOT);
        String text = safeStr(node.getText()).trim().toLowerCase(Locale.ROOT);
        String desc = safeStr(node.getContentDescription()).trim().toLowerCase(Locale.ROOT);
        if (viewId.contains("send_btn")
                || viewId.contains("btn_send")
                || viewId.contains("send_button")
                || viewId.contains("chat_send")
                || viewId.contains("im_send")
                || viewId.endsWith(":id/send")
                || viewId.endsWith(":id/send_msg")) {
            return true;
        }
        return text.equals("send")
                || text.equals("পাঠান")
                || desc.equals("send")
                || desc.equals("send message")
                || desc.equals("পাঠান")
                || desc.startsWith("send ");
    }

    private void collectAutoReplyNodes(
            AccessibilityNodeInfo node,
            List<AccessibilityNodeInfo> editables,
            List<AccessibilityNodeInfo> sendButtons,
            int depth
    ) {
        if (node == null || depth > 28) return;
        if (node.isVisibleToUser()) {
            String cls = safeStr(node.getClassName()).toLowerCase(Locale.ROOT);
            boolean isEditable = node.isEditable() || cls.contains("edittext");
            if (isEditable && !isSensitiveInputNode(node) && !isSearchLikeInput(node)) {
                editables.add(AccessibilityNodeInfo.obtain(node));
            } else if (isSendButtonNode(node)) {
                sendButtons.add(AccessibilityNodeInfo.obtain(node));
            }
        }
        int count = node.getChildCount();
        for (int i = 0; i < count; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null) {
                collectAutoReplyNodes(child, editables, sendButtons, depth + 1);
                child.recycle();
            }
        }
    }

    /**
     * Opt-in Accessibility UI fallback for messaging apps that do not expose RemoteInput
     * (e.g., IMO, TikTok). Strictly refuses locked screens, sensitive auth apps, password/OTP
     * fields, and search boxes. Never logs message contents and reports honest verification status.
     */
    public JSONObject sendAutoReplyViaAccessibilityJson(
            String targetPackage,
            String replyText,
            long waitTimeoutMs
    ) {
        JSONObject res = new JSONObject();
        try {
            if (emergencyCancelled) {
                res.put("sent", false);
                res.put("failureCategory", "auto_reply_disabled");
                res.put("error", "Cancelled by user emergency stop.");
                return res;
            }
            String expectedPkg = targetPackage != null ? targetPackage.trim() : "";
            String cleanReply = replyText != null ? replyText.trim() : "";
            if (expectedPkg.isEmpty() || cleanReply.isEmpty()) {
                res.put("sent", false);
                res.put("failureCategory", "send_rejected");
                res.put("error", "Target package and reply text are required.");
                return res;
            }
            if (isSensitiveAuthPackage(expectedPkg)) {
                res.put("sent", false);
                res.put("failureCategory", "sensitive_message_blocked");
                res.put("error", "Blocked for security: never automates banking or authenticator apps.");
                return res;
            }
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null && km.isKeyguardLocked()) {
                res.put("sent", false);
                res.put("failureCategory", "send_rejected");
                res.put("error", "Phone screen is locked. Accessibility fallback only runs when unlocked.");
                return res;
            }

            long timeout = Math.max(1500L, Math.min(8000L, waitTimeoutMs));
            long deadline = System.currentTimeMillis() + timeout;
            AccessibilityNodeInfo matchedRoot = null;
            while (System.currentTimeMillis() < deadline && !emergencyCancelled) {
                AccessibilityNodeInfo r = getBestRootNode();
                if (r != null) {
                    String activePkg = safeStr(r.getPackageName());
                    if (expectedPkg.equalsIgnoreCase(activePkg)) {
                        matchedRoot = r;
                        break;
                    }
                    r.recycle();
                }
                try {
                    Thread.sleep(180L);
                } catch (InterruptedException ignored) {
                    break;
                }
            }

            if (matchedRoot == null) {
                res.put("sent", false);
                res.put("failureCategory", "send_rejected");
                res.put("error", "Target messaging app did not open to the foreground in time.");
                return res;
            }

            List<AccessibilityNodeInfo> editables = new ArrayList<>();
            List<AccessibilityNodeInfo> sendButtons = new ArrayList<>();
            try {
                // Allow chat composer view to finish inflating after opening notification
                Thread.sleep(320L);
                AccessibilityNodeInfo freshRoot = getBestRootNode();
                if (freshRoot != null && expectedPkg.equalsIgnoreCase(safeStr(freshRoot.getPackageName()))) {
                    matchedRoot.recycle();
                    matchedRoot = freshRoot;
                } else if (freshRoot != null) {
                    freshRoot.recycle();
                }

                collectAutoReplyNodes(matchedRoot, editables, sendButtons, 0);
                if (editables.isEmpty()) {
                    res.put("sent", false);
                    res.put("failureCategory", "no_reply_action");
                    res.put("error", "No safe message input box was found on the opened screen.");
                    return res;
                }

                // Prefer the lowest editable field (chat composer sits near the bottom)
                int[] realSize = getRealScreenSize();
                int bestIdx = 0;
                int bestBottom = -1;
                Rect rect = new Rect();
                for (int i = 0; i < editables.size(); i++) {
                    editables.get(i).getBoundsInScreen(rect);
                    if (rect.bottom > bestBottom) {
                        bestBottom = rect.bottom;
                        bestIdx = i;
                    }
                }
                AccessibilityNodeInfo inputNode = editables.get(bestIdx);
                if (bestBottom < realSize[1] / 3 && editables.size() == 1) {
                    res.put("sent", false);
                    res.put("failureCategory", "no_reply_action");
                    res.put("error", "Visible input box is near the top (likely search), refusing to type reply.");
                    return res;
                }

                Bundle args = new Bundle();
                args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, cleanReply);
                inputNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
                boolean setOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
                if (!setOk) {
                    inputNode.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                    Thread.sleep(150L);
                    setOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
                }
                if (!setOk) {
                    res.put("sent", false);
                    res.put("failureCategory", "send_rejected");
                    res.put("error", "Target chat input rejected text entry.");
                    return res;
                }

                // Re-scan briefly for a Send button that becomes enabled/visible after typing
                Thread.sleep(220L);
                for (AccessibilityNodeInfo b : sendButtons) b.recycle();
                sendButtons.clear();
                List<AccessibilityNodeInfo> tempEdits = new ArrayList<>();
                AccessibilityNodeInfo postTypeRoot = getBestRootNode();
                if (postTypeRoot != null && expectedPkg.equalsIgnoreCase(safeStr(postTypeRoot.getPackageName()))) {
                    collectAutoReplyNodes(postTypeRoot, tempEdits, sendButtons, 0);
                    for (AccessibilityNodeInfo e : tempEdits) e.recycle();
                    postTypeRoot.recycle();
                } else if (postTypeRoot != null) {
                    postTypeRoot.recycle();
                }

                boolean triggered = false;
                String method = "";
                if (!sendButtons.isEmpty()) {
                    AccessibilityNodeInfo sendBtn = sendButtons.get(sendButtons.size() - 1);
                    if (sendBtn.isClickable() && sendBtn.isEnabled()) {
                        triggered = sendBtn.performAction(AccessibilityNodeInfo.ACTION_CLICK);
                        method = "send_button";
                    }
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    triggered = inputNode.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.getId());
                    method = "ime_enter";
                }

                if (!triggered) {
                    res.put("sent", false);
                    res.put("verified", false);
                    res.put("failureCategory", "send_rejected");
                    res.put("error", "Typed reply but could not click a verified Send button (blind coordinate tapping disabled for safety).");
                    FaizaMessagingDiagnostics.INSTANCE.recordSendOutcome(
                            getApplicationContext(), expectedPkg, false, "ACCESSIBILITY_FALLBACK",
                            "send_rejected", "Could not click a verified Send button.", System.currentTimeMillis()
                    );
                    return res;
                }

                Thread.sleep(360L);
                boolean verifiedCleared = false;
                try {
                    if (inputNode.refresh()) {
                        String after = safeStr(inputNode.getText()).trim();
                        verifiedCleared = after.isEmpty() || !after.equals(cleanReply);
                    }
                } catch (Exception ignored) {
                }

                if (!verifiedCleared) {
                    res.put("sent", false);
                    res.put("verified", false);
                    res.put("mechanism", "ACCESSIBILITY_FALLBACK");
                    res.put("method", method);
                    res.put("packageName", expectedPkg);
                    res.put("failureCategory", "send_rejected");
                    res.put("error", "Send was triggered, but the message composer did not clear. Reply was not verified as sent.");
                    FaizaMessagingDiagnostics.INSTANCE.recordSendOutcome(
                            getApplicationContext(), expectedPkg, false, "ACCESSIBILITY_FALLBACK",
                            "send_rejected", "Message composer did not clear after clicking Send.", System.currentTimeMillis()
                    );
                    return res;
                }

                res.put("sent", true);
                res.put("verified", true);
                res.put("mechanism", "ACCESSIBILITY_FALLBACK");
                res.put("method", method);
                res.put("packageName", expectedPkg);
                FaizaMessagingDiagnostics.INSTANCE.recordSendOutcome(
                        getApplicationContext(), expectedPkg, true, "ACCESSIBILITY_FALLBACK",
                        "", "", System.currentTimeMillis()
                );
                return res;
            } finally {
                matchedRoot.recycle();
                for (AccessibilityNodeInfo e : editables) e.recycle();
                for (AccessibilityNodeInfo b : sendButtons) b.recycle();
            }
        } catch (Exception e) {
            try {
                res.put("sent", false);
                res.put("failureCategory", "send_rejected");
                res.put("error", e.getMessage() != null ? e.getMessage() : "Accessibility fallback failed.");
            } catch (Exception ignored) {
            }
            return res;
        }
    }
}
