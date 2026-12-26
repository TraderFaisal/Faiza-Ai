package com.faiza.ai;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioManager;
import android.media.projection.MediaProjectionManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.os.StatFs;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_RUNTIME_PERMISSIONS = 1001;
    private String pendingAuthUrl = null;
    private volatile boolean torchEnabled = false;
    private ActivityResultLauncher<Intent> screenCaptureLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FaizaAutomationPlugin.class);

        screenCaptureLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                        Intent svc = new Intent(this, FaizaScreenCaptureService.class);
                        svc.setAction(FaizaScreenCaptureService.ACTION_START);
                        svc.putExtra(FaizaScreenCaptureService.EXTRA_RESULT_CODE, result.getResultCode());
                        svc.putExtra(FaizaScreenCaptureService.EXTRA_RESULT_DATA, result.getData());
                        ContextCompat.startForegroundService(this, svc);
                    } else {
                        dispatchScreenStatus("DENIED", "Android screen capture permission was cancelled.");
                    }
                }
        );

        super.onCreate(savedInstanceState);

        // SystemBars (Capacitor 8) handles IME padding on DecorView. Apply only non-IME safe-area
        // insets (status bar, cutout, and bottom nav bar when IME is hidden) to rootContent so
        // keyboard height is never double-counted, and strip IME/systemBar insets for WebView
        // without returning CONSUMED (which breaks Chromium inset recalculation).
        getWindow().getDecorView().setBackgroundColor(0xFF070810);
        View rootContent = findViewById(android.R.id.content);
        if (rootContent != null) {
            rootContent.setBackgroundColor(0xFF070810);
            ViewCompat.setOnApplyWindowInsetsListener(rootContent, (v, windowInsets) -> {
                Insets safeBars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars()
                                | WindowInsetsCompat.Type.displayCutout()
                );
                boolean imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime());
                v.setPadding(
                        safeBars.left,
                        safeBars.top,
                        safeBars.right,
                        imeVisible ? 0 : safeBars.bottom
                );
                return new WindowInsetsCompat.Builder(windowInsets)
                        .setInsets(
                                WindowInsetsCompat.Type.systemBars()
                                        | WindowInsetsCompat.Type.displayCutout(),
                                Insets.NONE
                        )
                        .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                        .setVisible(WindowInsetsCompat.Type.ime(), false)
                        .build();
            });
            ViewCompat.requestApplyInsets(rootContent);
        }
        try {
            WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(false);
                controller.setAppearanceLightNavigationBars(false);
            }
        } catch (Exception ignored) {
        }

        captureAuthIntent(getIntent());

        List<String> neededPermissions = new ArrayList<>();
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            neededPermissions.add(Manifest.permission.RECORD_AUDIO);
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            neededPermissions.add(Manifest.permission.CAMERA);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            neededPermissions.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (!neededPermissions.isEmpty()) {
            ActivityCompat.requestPermissions(
                    this,
                    neededPermissions.toArray(new String[0]),
                    REQUEST_RUNTIME_PERMISSIONS
            );
        }

        FaizaScreenCaptureService.setFrameListener(new FaizaScreenCaptureService.FrameListener() {
            @Override
            public void onFrameCaptured(String dataUrl) {
                dispatchScreenFrame(dataUrl);
            }

            @Override
            public void onCaptureStateChanged(String status, String message) {
                dispatchScreenStatus(status, message);
            }
        });

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setBackgroundColor(0xFF070810);
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setSupportMultipleWindows(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            String ua = settings.getUserAgentString();
            if (ua != null) {
                settings.setUserAgentString(ua.replace("; wv", ""));
            }

            webView.addJavascriptInterface(new NativeAuthBridge(), "FaizaNativeAuth");
            webView.addJavascriptInterface(new NativeScreenBridge(), "FaizaScreenBridge");
            webView.addJavascriptInterface(new NativeMobileControlBridge(), "FaizaMobileControlBridge");
            webView.addJavascriptInterface(new NativeMediaBridge(), "FaizaMediaBridge");
            FaizaNativeBridge.INSTANCE.attachWebView(webView);

            webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> request.grant(request.getResources()));
                }

                @Override
                public boolean onCreateWindow(
                        WebView view,
                        boolean isDialog,
                        boolean isUserGesture,
                        Message resultMsg
                ) {
                    WebView tempWebView = new WebView(view.getContext());
                    tempWebView.setWebViewClient(new WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                            if (request != null && request.getUrl() != null) {
                                openExternalBrowser(request.getUrl().toString());
                            }
                            v.destroy();
                            return true;
                        }
                    });
                    WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                    transport.setWebView(tempWebView);
                    resultMsg.sendToTarget();
                    return true;
                }
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureAuthIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (pendingAuthUrl != null) {
            dispatchAuthUrlToWebView(pendingAuthUrl);
        }
        // Automatically re-verify permissions and rebind listener when returning from Android Settings
        try {
            if (FaizaNotificationListenerService.Companion.isNotificationAccessEnabled(getApplicationContext())
                    && !FaizaNotificationListenerService.Companion.isConnected()) {
                FaizaNotificationListenerService.Companion.requestListenerRebind(getApplicationContext());
            }
            FaizaAutoReplyService.Companion.verifyRunningPermissions(getApplicationContext());
            JSONObject status = FaizaPermissionManager.INSTANCE.getStatusJson(getApplicationContext());
            FaizaNativeBridge.INSTANCE.dispatchEvent("faiza-permissions-changed", status);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onDestroy() {
        FaizaScreenCaptureService.setFrameListener(null);
        FaizaNativeBridge.INSTANCE.detach();
        super.onDestroy();
    }

    private void captureAuthIntent(Intent intent) {
        if (intent == null) return;
        String overlayAction = intent.getStringExtra("overlayAction");
        if (overlayAction != null && !overlayAction.isEmpty()) {
            try {
                JSONObject detail = new JSONObject();
                detail.put("action", overlayAction);
                FaizaNativeBridge.INSTANCE.dispatchEvent("faiza-overlay-action", detail);
            } catch (Exception ignored) {
            }
        }
        if (intent.getBooleanExtra("openPermissionCenter", false)) {
            try {
                JSONObject detail = new JSONObject();
                String restoreKey = intent.getStringExtra("restorePermissionKey");
                if (restoreKey != null && !restoreKey.isEmpty()) {
                    detail.put("restorePermissionKey", restoreKey);
                }
                FaizaNativeBridge.INSTANCE.dispatchEvent("faiza:open-permission-center", detail);
            } catch (Exception ignored) {
            }
        }
        Uri data = intent.getData();
        if (data == null) return;
        if ("com.faiza.ai".equals(data.getScheme()) && "auth".equals(data.getHost())) {
            String fullUrl = data.toString();
            pendingAuthUrl = fullUrl;
            dispatchAuthUrlToWebView(fullUrl);
        }
    }

    private void dispatchAuthUrlToWebView(String url) {
        if (this.bridge == null || this.bridge.getWebView() == null || url == null) return;
        String quoted = JSONObject.quote(url);
        String js = "window.dispatchEvent(new CustomEvent('faiza-native-auth-callback', { detail: { url: "
                + quoted + " } }));";
        runOnUiThread(() -> this.bridge.getWebView().evaluateJavascript(js, null));
    }

    private void dispatchScreenFrame(String dataUrl) {
        if (this.bridge == null || this.bridge.getWebView() == null || dataUrl == null) return;
        String quoted = JSONObject.quote(dataUrl);
        String js = "window.dispatchEvent(new CustomEvent('faiza-native-screen-frame', { detail: { dataUrl: "
                + quoted + " } }));";
        runOnUiThread(() -> this.bridge.getWebView().evaluateJavascript(js, null));
    }

    private void dispatchScreenStatus(String status, String message) {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        String qStatus = JSONObject.quote(status != null ? status : "OFF");
        String qMessage = JSONObject.quote(message != null ? message : "");
        String js = "window.dispatchEvent(new CustomEvent('faiza-native-screen-status', { detail: { status: "
                + qStatus + ", message: " + qMessage + " } }));";
        runOnUiThread(() -> this.bridge.getWebView().evaluateJavascript(js, null));
    }

    private void openExternalBrowser(String url) {
        if (url == null || url.trim().isEmpty()) return;
        try {
            Intent customTab = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            customTab.putExtra("android.support.customtabs.extra.SESSION", (Bundle) null);
            customTab.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xFF070911);
            // Keep Custom Tab in history stack so Google Auth popups/redirects can return cleanly to com.faiza.ai://auth
            startActivity(customTab);
        } catch (Exception ignored) {
            try {
                Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(fallback);
            } catch (Exception ignored2) {
                // No browser installed
            }
        }
    }

    public void requestScreenCaptureFromPlugin() {
        runOnUiThread(() -> {
            MediaProjectionManager mpm =
                    (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) {
                dispatchScreenStatus("OFF", "MediaProjection unavailable on this Android device.");
                return;
            }
            screenCaptureLauncher.launch(mpm.createScreenCaptureIntent());
        });
    }

    private boolean isAccessibilityActive() {
        if (FaizaAccessibilityService.isServiceEnabled()) return true;
        try {
            String enabledServices = Settings.Secure.getString(
                    getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            );
            return enabledServices != null && enabledServices.contains(getPackageName());
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean launchAppByQuery(String appQuery) {
        if (appQuery == null || appQuery.trim().isEmpty()) return false;
        String key = appQuery.trim().toLowerCase();
        PackageManager pm = getPackageManager();

        String packageName = null;
        if (key.contains(".") && !key.contains(" ")) {
            packageName = appQuery.trim();
        } else if (key.contains("youtube")) {
            packageName = "com.google.android.youtube";
        } else if (key.contains("whatsapp business") || key.contains("wa business")) {
            packageName = pm.getLaunchIntentForPackage("com.whatsapp.w4b") != null
                    ? "com.whatsapp.w4b"
                    : "com.whatsapp";
        } else if (key.contains("whatsapp")) {
            packageName = pm.getLaunchIntentForPackage("com.whatsapp") != null
                    ? "com.whatsapp"
                    : "com.whatsapp.w4b";
        } else if (key.contains("chrome") || key.contains("browser")) {
            packageName = "com.android.chrome";
        } else if (key.contains("map")) {
            packageName = "com.google.android.apps.maps";
        } else if (key.contains("gmail") || key.contains("mail")) {
            packageName = "com.google.android.gm";
        } else if (key.contains("telegram")) {
            packageName = pm.getLaunchIntentForPackage("org.telegram.messenger") != null
                    ? "org.telegram.messenger"
                    : "org.telegram.plus";
        } else if (key.contains("messenger")) {
            packageName = pm.getLaunchIntentForPackage("com.facebook.orca") != null
                    ? "com.facebook.orca"
                    : "com.facebook.mlite";
        } else if (key.equals("imo") || key.contains(" imo") || key.contains("imo ")) {
            packageName = pm.getLaunchIntentForPackage("com.imo.android.imoim") != null
                    ? "com.imo.android.imoim"
                    : "com.imo.android.imoim.beta";
        } else if (key.contains("signal")) {
            packageName = "org.thoughtcrime.securesms";
        } else if (key.contains("tiktok")) {
            packageName = pm.getLaunchIntentForPackage("com.zhiliaoapp.musically") != null
                    ? "com.zhiliaoapp.musically"
                    : "com.ss.android.ugc.trill";
        } else if (key.equals("sms") || key.contains("messages")) {
            for (String smsPkg : new String[]{
                    "com.google.android.apps.messaging",
                    "com.samsung.android.messaging",
                    "com.android.mms"
            }) {
                if (pm.getLaunchIntentForPackage(smsPkg) != null) {
                    packageName = smsPkg;
                    break;
                }
            }
        } else if (key.contains("spotify") || key.contains("music")) {
            packageName = "com.spotify.music";
        } else if (key.contains("instagram")) {
            packageName = "com.instagram.android";
        } else if (key.contains("facebook")) {
            packageName = pm.getLaunchIntentForPackage("com.facebook.katana") != null
                    ? "com.facebook.katana"
                    : "com.facebook.lite";
        } else if (key.contains("calculator") || key.equals("calc")) {
            for (String calcPkg : new String[]{
                    "com.google.android.calculator",
                    "com.sec.android.app.popupcalculator",
                    "com.android.calculator2",
                    "com.miui.calculator"
            }) {
                if (pm.getLaunchIntentForPackage(calcPkg) != null) {
                    packageName = calcPkg;
                    break;
                }
            }
        } else if (key.contains("play store") || key.contains("playstore")) {
            packageName = "com.android.vending";
        } else if (key.contains("setting")) {
            return openSystemSettingScreen("main");
        } else if (key.contains("camera")) {
            try {
                Intent cam = new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA);
                cam.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(cam);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        } else if (key.contains("phone") || key.contains("dial")) {
            try {
                Intent dial = new Intent(Intent.ACTION_DIAL);
                dial.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(dial);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        if (packageName != null) {
            try {
                Intent launch = pm.getLaunchIntentForPackage(packageName);
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(launch);
                    return true;
                }
            } catch (Exception ignored) {
                // fall through
            }
        }

        return false;
    }

    private boolean openSystemSettingScreen(String key) {
        String action = Settings.ACTION_SETTINGS;
        if (key != null) {
            switch (key.trim().toLowerCase()) {
                case "wifi":
                    action = Settings.ACTION_WIFI_SETTINGS;
                    break;
                case "bluetooth":
                    action = Settings.ACTION_BLUETOOTH_SETTINGS;
                    break;
                case "display":
                    action = Settings.ACTION_DISPLAY_SETTINGS;
                    break;
                case "sound":
                case "volume":
                    action = Settings.ACTION_SOUND_SETTINGS;
                    break;
                case "accessibility":
                    action = Settings.ACTION_ACCESSIBILITY_SETTINGS;
                    break;
                case "battery":
                    action = Settings.ACTION_BATTERY_SAVER_SETTINGS;
                    break;
                case "location":
                    action = Settings.ACTION_LOCATION_SOURCE_SETTINGS;
                    break;
                case "apps":
                    action = Settings.ACTION_APPLICATION_SETTINGS;
                    break;
                default:
                    action = Settings.ACTION_SETTINGS;
                    break;
            }
        }
        try {
            Intent intent = new Intent(action);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private class NativeAuthBridge {
        @JavascriptInterface
        public void openAuthUrl(String url) {
            runOnUiThread(() -> openExternalBrowser(url));
        }

        @JavascriptInterface
        public String consumePendingAuthUrl() {
            String value = pendingAuthUrl;
            pendingAuthUrl = null;
            return value != null ? value : "";
        }

        @JavascriptInterface
        public String probeServerStatus(String baseUrl) {
            JSONObject result = new JSONObject();
            HttpURLConnection conn = null;
            try {
                if (baseUrl == null || baseUrl.trim().isEmpty()) {
                    result.put("ok", false);
                    result.put("status", 0);
                    result.put("error", "Empty server URL");
                    return result.toString();
                }
                String trimmed = baseUrl.trim().replaceAll("/+$", "");
                if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
                    trimmed = "https://" + trimmed;
                }
                URL target = new URL(trimmed + "/api/auth/mobile-status");
                conn = (HttpURLConnection) target.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(4500);
                conn.setReadTimeout(4500);
                conn.setInstanceFollowRedirects(false);
                conn.setRequestProperty("Accept", "application/json");
                int code = conn.getResponseCode();
                String contentType = conn.getContentType() != null ? conn.getContentType() : "";
                String location = conn.getHeaderField("Location");
                StringBuilder bodySnippet = new StringBuilder();
                try {
                    InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                    if (is != null) {
                        BufferedReader br = new BufferedReader(new InputStreamReader(is));
                        char[] buf = new char[256];
                        int read = br.read(buf, 0, buf.length);
                        if (read > 0) bodySnippet.append(buf, 0, read);
                        br.close();
                    }
                } catch (Exception ignored) {
                }
                String body = bodySnippet.toString();
                boolean isMobileBridge = code == 200
                        && contentType.contains("application/json")
                        && body.contains("mobileBridge");
                result.put("ok", isMobileBridge);
                result.put("status", code);
                result.put("contentType", contentType);
                if (location != null) result.put("location", location);
                return result.toString();
            } catch (Exception e) {
                try {
                    result.put("ok", false);
                    result.put("status", 0);
                    result.put("error", e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName());
                } catch (Exception ignored) {
                }
                return result.toString();
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
    }

    private class NativeScreenBridge {
        @JavascriptInterface
        public boolean isSupported() {
            return true;
        }

        @JavascriptInterface
        public boolean isActive() {
            return FaizaScreenCaptureService.isCaptureActive();
        }

        @JavascriptInterface
        public void startCapture() {
            requestScreenCaptureFromPlugin();
        }

        @JavascriptInterface
        public void stopCapture() {
            runOnUiThread(() -> {
                if (FaizaScreenCaptureService.isCaptureActive()) {
                    try {
                        Intent svc = new Intent(MainActivity.this, FaizaScreenCaptureService.class);
                        svc.setAction(FaizaScreenCaptureService.ACTION_STOP);
                        startService(svc);
                    } catch (Exception ignored) {
                    }
                }
                dispatchScreenStatus("OFF", "");
            });
        }

        @JavascriptInterface
        public void pauseCapture() {
            FaizaScreenCaptureService.setPaused(true);
        }

        @JavascriptInterface
        public void resumeCapture() {
            FaizaScreenCaptureService.setPaused(false);
        }

        @JavascriptInterface
        public String getLatestFrame() {
            return FaizaScreenCaptureService.getLatestFrameDataUrl();
        }
    }

    private class NativeMobileControlBridge {
        @JavascriptInterface
        public boolean isSupported() {
            return true;
        }

        @JavascriptInterface
        public boolean isAccessibilityEnabled() {
            return isAccessibilityActive();
        }

        @JavascriptInterface
        public String getDeviceStatusJson() {
            try {
                Intent batteryStatus = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                int batteryPct = 100;
                boolean isCharging = false;
                if (batteryStatus != null) {
                    int level = batteryStatus.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                    int scale = batteryStatus.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                    if (level >= 0 && scale > 0) {
                        batteryPct = Math.round((level * 100f) / scale);
                    }
                    int status = batteryStatus.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                    isCharging = status == BatteryManager.BATTERY_STATUS_CHARGING
                            || status == BatteryManager.BATTERY_STATUS_FULL;
                }

                boolean networkConnected = false;
                String networkType = "Offline";
                ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
                if (cm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    Network net = cm.getActiveNetwork();
                    NetworkCapabilities caps = net != null ? cm.getNetworkCapabilities(net) : null;
                    if (caps != null) {
                        networkConnected = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
                        if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                            networkType = "Wi-Fi";
                        } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) {
                            networkType = "Mobile Data";
                        } else {
                            networkType = "Connected";
                        }
                    }
                }

                int ramUsedPct = -1;
                try {
                    ActivityManager actMgr = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
                    if (actMgr != null) {
                        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                        actMgr.getMemoryInfo(mi);
                        if (mi.totalMem > 0) {
                            long used = mi.totalMem - mi.availMem;
                            ramUsedPct = Math.max(1, Math.min(100, Math.round((used * 100f) / mi.totalMem)));
                        }
                    }
                } catch (Exception ignored) {
                    // unavailable
                }

                int storageUsedPct = -1;
                try {
                    StatFs stat = new StatFs(Environment.getDataDirectory().getPath());
                    long totalBytes = stat.getTotalBytes();
                    long availBytes = stat.getAvailableBytes();
                    if (totalBytes > 0) {
                        long usedBytes = totalBytes - availBytes;
                        storageUsedPct = Math.max(1, Math.min(100, Math.round((usedBytes * 100f) / totalBytes)));
                    }
                } catch (Exception ignored) {
                    // unavailable
                }

                DisplayMetrics dm = getResources().getDisplayMetrics();
                JSONObject json = new JSONObject();
                json.put("supported", true);
                json.put("platform", "ANDROID");
                json.put("model", Build.MANUFACTURER + " " + Build.MODEL);
                json.put("osVersion", "Android " + Build.VERSION.RELEASE);
                json.put("batteryPct", batteryPct);
                json.put("isCharging", isCharging);
                json.put("networkConnected", networkConnected);
                json.put("networkType", networkType);
                json.put("accessibilityEnabled", isAccessibilityActive());
                json.put("torchOn", torchEnabled);
                json.put("screenWidth", dm.widthPixels);
                json.put("screenHeight", dm.heightPixels);
                if (ramUsedPct >= 0) json.put("ramUsedPct", ramUsedPct);
                if (storageUsedPct >= 0) json.put("storageUsedPct", storageUsedPct);
                return json.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public boolean openApp(String appQuery) {
            return launchAppByQuery(appQuery);
        }

        @JavascriptInterface
        public boolean openSystemSetting(String settingKey) {
            return FaizaAutomationEngine.INSTANCE.openSystemSetting(MainActivity.this, settingKey);
        }

        @JavascriptInterface
        public boolean adjustVolume(String direction) {
            try {
                AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am == null) return false;
                String dir = direction != null ? direction.trim().toLowerCase() : "up";
                int flags = AudioManager.FLAG_SHOW_UI;
                if ("down".equals(dir)) {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, flags);
                } else if ("mute".equals(dir)) {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_MUTE, flags);
                } else if ("unmute".equals(dir)) {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, flags);
                } else {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, flags);
                }
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean toggleFlashlight(boolean on) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return false;
            try {
                CameraManager camMgr = (CameraManager) getSystemService(Context.CAMERA_SERVICE);
                if (camMgr == null) return false;
                for (String id : camMgr.getCameraIdList()) {
                    CameraCharacteristics chars = camMgr.getCameraCharacteristics(id);
                    Boolean hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                    Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
                    if (Boolean.TRUE.equals(hasFlash)
                            && (facing == null || facing == CameraCharacteristics.LENS_FACING_BACK)) {
                        camMgr.setTorchMode(id, on);
                        torchEnabled = on;
                        return true;
                    }
                }
                return false;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean setClipboardText(String text) {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm == null) return false;
                cm.setPrimaryClip(ClipData.newPlainText("FAIZA", text != null ? text : ""));
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean performGlobalAction(String actionName) {
            FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
            return svc != null && svc.executeNamedGlobalAction(actionName);
        }

        @JavascriptInterface
        public boolean performSwipe(String direction) {
            FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
            return svc != null && svc.swipeDirection(direction);
        }

        @JavascriptInterface
        public boolean performTap(double xPct, double yPct) {
            FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
            return svc != null && svc.tapPercent((float) xPct, (float) yPct);
        }

        @JavascriptInterface
        public boolean typeFocusedText(String text) {
            FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
            return svc != null && svc.setFocusedText(text);
        }
    }

    private class NativeMediaBridge {
        private byte[] decodeDataUrl(String dataUrl) {
            if (dataUrl == null || dataUrl.isEmpty()) return null;
            int commaIdx = dataUrl.indexOf(',');
            String base64 = commaIdx >= 0 ? dataUrl.substring(commaIdx + 1) : dataUrl;
            try {
                return Base64.decode(base64.trim(), Base64.DEFAULT);
            } catch (Exception ignored) {
                return null;
            }
        }

        private String sanitizeFilename(String filename, String mimeType) {
            String ext = "png";
            if (mimeType != null) {
                String lower = mimeType.toLowerCase();
                if (lower.contains("jpeg") || lower.contains("jpg")) ext = "jpg";
                else if (lower.contains("webp")) ext = "webp";
            }
            String clean = (filename != null ? filename : "faiza-design")
                    .replaceAll("[^a-zA-Z0-9._-]", "_");
            if (clean.isEmpty()) clean = "faiza-design";
            if (!clean.toLowerCase().endsWith("." + ext)) {
                clean = clean + "." + ext;
            }
            return clean;
        }

        @JavascriptInterface
        public String saveImageToGallery(String dataUrl, String filename, String mimeType) {
            JSONObject resp = new JSONObject();
            try {
                byte[] bytes = decodeDataUrl(dataUrl);
                if (bytes == null || bytes.length == 0) {
                    resp.put("ok", false);
                    resp.put("message", "Invalid image data.");
                    return resp.toString();
                }
                String safeMime = (mimeType != null && mimeType.startsWith("image/")) ? mimeType : "image/png";
                String safeName = sanitizeFilename(filename, safeMime);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Images.Media.MIME_TYPE, safeMime);
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/FAIZA AI");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);

                    Uri uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        resp.put("ok", false);
                        resp.put("message", "Could not create MediaStore entry.");
                        return resp.toString();
                    }
                    try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                        if (out == null) throw new IllegalStateException("OutputStream unavailable");
                        out.write(bytes);
                        out.flush();
                    } catch (Exception writeErr) {
                        getContentResolver().delete(uri, null, null);
                        throw writeErr;
                    }
                    values.clear();
                    values.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, values, null, null);

                    resp.put("ok", true);
                    resp.put("uri", uri.toString());
                    resp.put("message", "Saved to Pictures/FAIZA AI");
                    return resp.toString();
                } else {
                    File pictures = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
                    File dir = new File(pictures, "FAIZA AI");
                    if (!dir.exists() && !dir.mkdirs()) {
                        resp.put("ok", false);
                        resp.put("message", "Could not create FAIZA AI Pictures directory.");
                        return resp.toString();
                    }
                    File outFile = new File(dir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    MediaScannerConnection.scanFile(
                            MainActivity.this,
                            new String[] { outFile.getAbsolutePath() },
                            new String[] { safeMime },
                            null
                    );
                    resp.put("ok", true);
                    resp.put("uri", Uri.fromFile(outFile).toString());
                    resp.put("message", "Saved to Pictures/FAIZA AI");
                    return resp.toString();
                }
            } catch (Exception e) {
                try {
                    resp.put("ok", false);
                    resp.put("message", e.getMessage() != null ? e.getMessage() : "Gallery save failed.");
                } catch (Exception ignored) {
                }
                return resp.toString();
            }
        }

        @JavascriptInterface
        public String shareImage(String dataUrl, String filename, String mimeType, String title) {
            JSONObject resp = new JSONObject();
            try {
                byte[] bytes = decodeDataUrl(dataUrl);
                if (bytes == null || bytes.length == 0) {
                    resp.put("ok", false);
                    resp.put("message", "Invalid image data.");
                    return resp.toString();
                }
                String safeMime = (mimeType != null && mimeType.startsWith("image/")) ? mimeType : "image/png";
                String safeName = sanitizeFilename(filename, safeMime);
                File shareDir = new File(getCacheDir(), "faiza_exports");
                if (!shareDir.exists() && !shareDir.mkdirs()) {
                    resp.put("ok", false);
                    resp.put("message", "Could not prepare share cache.");
                    return resp.toString();
                }
                File outFile = new File(shareDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                Uri contentUri = FileProvider.getUriForFile(
                        MainActivity.this,
                        getPackageName() + ".fileprovider",
                        outFile
                );
                String shareTitle = (title != null && !title.isEmpty()) ? title : "FAIZA AI Design";
                runOnUiThread(() -> {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.setType(safeMime);
                    sendIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                    sendIntent.putExtra(Intent.EXTRA_SUBJECT, shareTitle);
                    sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(sendIntent, shareTitle);
                    chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(chooser);
                });
                resp.put("ok", true);
                resp.put("uri", contentUri.toString());
                resp.put("message", "Share sheet opened.");
                return resp.toString();
            } catch (Exception e) {
                try {
                    resp.put("ok", false);
                    resp.put("message", e.getMessage() != null ? e.getMessage() : "Share failed.");
                } catch (Exception ignored) {
                }
                return resp.toString();
            }
        }
    }
}
