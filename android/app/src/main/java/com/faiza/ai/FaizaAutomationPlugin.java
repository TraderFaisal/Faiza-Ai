package com.faiza.ai;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.inputmethod.InputMethodManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
        name = "FaizaAutomation",
        permissions = {
                @Permission(strings = {Manifest.permission.READ_CONTACTS}, alias = "contacts"),
                @Permission(strings = {Manifest.permission.RECORD_AUDIO}, alias = "microphone"),
                @Permission(strings = {Manifest.permission.CAMERA}, alias = "camera"),
                @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications"),
                @Permission(strings = {Manifest.permission.READ_MEDIA_IMAGES}, alias = "media"),
                @Permission(strings = {Manifest.permission.READ_EXTERNAL_STORAGE}, alias = "mediaLegacy")
        }
)
public class FaizaAutomationPlugin extends Plugin {
    private final ExecutorService executor = Executors.newCachedThreadPool();

    private static final Map<String, List<String>> APP_ALIAS_PACKAGES = new HashMap<>();

    static {
        APP_ALIAS_PACKAGES.put("youtube", Arrays.asList("com.google.android.youtube"));
        APP_ALIAS_PACKAGES.put("yt", Arrays.asList("com.google.android.youtube"));
        APP_ALIAS_PACKAGES.put("whatsapp", Arrays.asList("com.whatsapp", "com.whatsapp.w4b"));
        APP_ALIAS_PACKAGES.put("whatsapp business", Arrays.asList("com.whatsapp.w4b", "com.whatsapp"));
        APP_ALIAS_PACKAGES.put("wa business", Arrays.asList("com.whatsapp.w4b", "com.whatsapp"));
        APP_ALIAS_PACKAGES.put("wa", Arrays.asList("com.whatsapp", "com.whatsapp.w4b"));
        APP_ALIAS_PACKAGES.put("wp", Arrays.asList("com.whatsapp", "com.whatsapp.w4b"));
        APP_ALIAS_PACKAGES.put("chrome", Arrays.asList("com.android.chrome", "com.chrome.beta"));
        APP_ALIAS_PACKAGES.put("browser", Arrays.asList("com.android.chrome"));
        APP_ALIAS_PACKAGES.put("calculator", Arrays.asList(
                "com.google.android.calculator",
                "com.sec.android.app.popupcalculator",
                "com.android.calculator2",
                "com.miui.calculator",
                "com.oneplus.calculator",
                "com.coloros.calculator"
        ));
        APP_ALIAS_PACKAGES.put("calc", APP_ALIAS_PACKAGES.get("calculator"));
        APP_ALIAS_PACKAGES.put("maps", Arrays.asList("com.google.android.apps.maps"));
        APP_ALIAS_PACKAGES.put("google maps", Arrays.asList("com.google.android.apps.maps"));
        APP_ALIAS_PACKAGES.put("gmail", Arrays.asList("com.google.android.gm"));
        APP_ALIAS_PACKAGES.put("mail", Arrays.asList("com.google.android.gm"));
        APP_ALIAS_PACKAGES.put("telegram", Arrays.asList("org.telegram.messenger", "org.telegram.plus"));
        APP_ALIAS_PACKAGES.put("messenger", Arrays.asList("com.facebook.orca", "com.facebook.mlite"));
        APP_ALIAS_PACKAGES.put("imo", Arrays.asList("com.imo.android.imoim", "com.imo.android.imoim.beta"));
        APP_ALIAS_PACKAGES.put("signal", Arrays.asList("org.thoughtcrime.securesms"));
        APP_ALIAS_PACKAGES.put("tiktok", Arrays.asList("com.zhiliaoapp.musically", "com.ss.android.ugc.trill"));
        APP_ALIAS_PACKAGES.put("spotify", Arrays.asList("com.spotify.music"));
        APP_ALIAS_PACKAGES.put("instagram", Arrays.asList("com.instagram.android"));
        APP_ALIAS_PACKAGES.put("facebook", Arrays.asList("com.facebook.katana", "com.facebook.lite"));
        APP_ALIAS_PACKAGES.put("fb", Arrays.asList("com.facebook.katana", "com.facebook.lite"));
        APP_ALIAS_PACKAGES.put("play store", Arrays.asList("com.android.vending"));
        APP_ALIAS_PACKAGES.put("playstore", Arrays.asList("com.android.vending"));
        APP_ALIAS_PACKAGES.put("messages", Arrays.asList("com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms"));
        APP_ALIAS_PACKAGES.put("sms", Arrays.asList("com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms"));
        APP_ALIAS_PACKAGES.put("clock", Arrays.asList("com.google.android.deskclock", "com.sec.android.app.clockpackage"));
        APP_ALIAS_PACKAGES.put("settings", Arrays.asList("com.android.settings"));
    }

    private boolean isAccessibilityEnabledInternal() {
        if (FaizaAccessibilityService.isServiceEnabled()) return true;
        try {
            String enabledServices = Settings.Secure.getString(
                    getContext().getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            );
            return enabledServices != null && enabledServices.contains(getContext().getPackageName());
        } catch (Exception ignored) {
            return false;
        }
    }

    private boolean hasContactsPermission() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasMicrophonePermission() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean hasCameraPermission() {
        return FaizaPermissionManager.INSTANCE.hasCameraPermission(getContext());
    }

    private boolean hasNotificationPermission() {
        return FaizaPermissionManager.INSTANCE.hasNotificationPermission(getContext());
    }

    private boolean hasMediaImagesPermission() {
        return FaizaPermissionManager.INSTANCE.hasMediaImagesPermission(getContext());
    }

    private boolean hasOverlayPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return Settings.canDrawOverlays(getContext());
    }

    private JSObject buildCapabilitiesObject() {
        JSObject obj = new JSObject();
        obj.put("isNativeAndroid", true);
        obj.put("sdkInt", Build.VERSION.SDK_INT);
        obj.put("manufacturer", Build.MANUFACTURER);
        obj.put("model", Build.MODEL);
        obj.put("accessibilityEnabled", isAccessibilityEnabledInternal());
        obj.put("accessibilityServiceConnected", FaizaAccessibilityService.isServiceEnabled());
        obj.put("screenCaptureActive", FaizaScreenCaptureService.isCaptureActive());
        obj.put("canTakeAccessibilityScreenshot", Build.VERSION.SDK_INT >= Build.VERSION_CODES.R);
        obj.put("contactsPermissionGranted", hasContactsPermission());
        obj.put("microphonePermissionGranted", hasMicrophonePermission());
        obj.put("overlayPermissionGranted", hasOverlayPermission());
        return obj;
    }

    @PluginMethod
    public void getCapabilities(PluginCall call) {
        call.resolve(jsonToJsObject(FaizaPermissionManager.INSTANCE.getStatusJson(getContext())));
    }

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        call.resolve(jsonToJsObject(FaizaPermissionManager.INSTANCE.getStatusJson(getContext())));
    }

    private String optString(PluginCall call, String key, String defaultVal) {
        String val = call.getString(key, defaultVal);
        return val != null ? val : defaultVal;
    }

    private float optFloat(PluginCall call, String key, float defaultVal) {
        Float val = call.getFloat(key, defaultVal);
        return val != null ? val : defaultVal;
    }

    private int optInt(PluginCall call, String key, int defaultVal) {
        Integer val = call.getInt(key, defaultVal);
        return val != null ? val : defaultVal;
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        String permission = optString(call, "permission", "").trim().toLowerCase(Locale.ROOT);
        Context ctx = getContext();

        switch (permission) {
            case "accessibility": {
                try {
                    Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(intent);
                    JSObject res = new JSObject();
                    res.put("openedSettings", true);
                    res.put("granted", isAccessibilityEnabledInternal());
                    res.put("message", "Enable 'FAIZA Mobile Assistant' inside Android Accessibility Settings.");
                    call.resolve(res);
                } catch (Exception e) {
                    call.reject("Unable to open Accessibility Settings: " + e.getMessage());
                }
                return;
            }
            case "overlay": {
                if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    res.put("openedSettings", false);
                    call.resolve(res);
                    return;
                }
                try {
                    Intent intent = new Intent(
                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:" + ctx.getPackageName())
                    );
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(intent);
                    JSObject res = new JSObject();
                    res.put("openedSettings", true);
                    res.put("granted", Settings.canDrawOverlays(ctx));
                    call.resolve(res);
                } catch (Exception e) {
                    call.reject("Unable to open Overlay Settings: " + e.getMessage());
                }
                return;
            }
            case "screen_capture": {
                if (FaizaScreenCaptureService.isCaptureActive()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    res.put("active", true);
                    call.resolve(res);
                    return;
                }
                if (getActivity() instanceof MainActivity) {
                    ((MainActivity) getActivity()).requestScreenCaptureFromPlugin();
                    JSObject res = new JSObject();
                    res.put("prompted", true);
                    res.put("granted", FaizaScreenCaptureService.isCaptureActive());
                    call.resolve(res);
                } else {
                    call.reject("MainActivity unavailable for Screen Capture permission.");
                }
                return;
            }
            case "contacts": {
                if (getPermissionState("contacts") == PermissionState.GRANTED || hasContactsPermission()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    call.resolve(res);
                    return;
                }
                requestPermissionForAlias("contacts", call, "contactsPermissionCallback");
                return;
            }
            case "microphone": {
                if (getPermissionState("microphone") == PermissionState.GRANTED || hasMicrophonePermission()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    call.resolve(res);
                    return;
                }
                requestPermissionForAlias("microphone", call, "microphonePermissionCallback");
                return;
            }
            case "camera": {
                if (getPermissionState("camera") == PermissionState.GRANTED || hasCameraPermission()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    call.resolve(res);
                    return;
                }
                requestPermissionForAlias("camera", call, "cameraPermissionCallback");
                return;
            }
            case "media": {
                if (hasMediaImagesPermission()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    call.resolve(res);
                    return;
                }
                String alias = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ? "media" : "mediaLegacy";
                requestPermissionForAlias(alias, call, "mediaPermissionCallback");
                return;
            }
            case "battery_optimization": {
                boolean opened = FaizaPermissionManager.INSTANCE.openBatteryOptimizationSettings(ctx);
                JSObject res = new JSObject();
                res.put("openedSettings", opened);
                res.put("granted", FaizaPermissionManager.INSTANCE.isBatteryOptimizationIgnored(ctx));
                call.resolve(res);
                return;
            }
            case "notification_access": {
                boolean opened = FaizaPermissionManager.INSTANCE.openNotificationListenerSettings(ctx);
                JSObject res = new JSObject();
                res.put("openedSettings", opened);
                res.put("granted", FaizaPermissionManager.INSTANCE.isNotificationAccessEnabled(ctx));
                res.put("message", "Enable 'FAIZA Universal Auto Reply' inside Android Notification Access Settings, then return.");
                call.resolve(res);
                return;
            }
            case "app_settings": {
                boolean opened = FaizaPermissionManager.INSTANCE.openAppDetailsSettings(ctx);
                JSObject res = new JSObject();
                res.put("openedSettings", opened);
                call.resolve(res);
                return;
            }
            case "internet": {
                JSObject res = new JSObject();
                res.put("granted", FaizaPermissionManager.INSTANCE.hasInternetPermission(ctx));
                res.put("networkConnected", FaizaPermissionManager.INSTANCE.isNetworkConnected(ctx));
                call.resolve(res);
                return;
            }
            case "sms": {
                JSObject res = new JSObject();
                boolean declared = FaizaPermissionManager.INSTANCE.isSmsDeclaredInManifest(ctx);
                res.put("granted", declared && FaizaPermissionManager.INSTANCE.hasSmsPermission(ctx));
                res.put("notApplicable", !declared);
                res.put("message", declared
                        ? "SMS access is only used when SMS auto-reply is explicitly enabled."
                        : "SMS permissions are not requested in this build unless an SMS module is explicitly enabled.");
                call.resolve(res);
                return;
            }
            case "notifications": {
                if (hasNotificationPermission()) {
                    JSObject res = new JSObject();
                    res.put("granted", true);
                    res.put("openedSettings", false);
                    call.resolve(res);
                    return;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && getPermissionState("notifications") != PermissionState.DENIED) {
                    requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
                    return;
                }
                boolean opened = FaizaPermissionManager.INSTANCE.openNotificationSettings(ctx);
                JSObject res = new JSObject();
                res.put("openedSettings", opened);
                res.put("granted", hasNotificationPermission());
                call.resolve(res);
                return;
            }
            default:
                call.reject("Unknown permission key: " + permission);
        }
    }

    @PluginMethod
    public void requestAllEssentialPermissions(PluginCall call) {
        List<String> aliases = new ArrayList<>();
        if (!hasMicrophonePermission()) {
            aliases.add("microphone");
        }
        if (!hasCameraPermission()) {
            aliases.add("camera");
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !hasNotificationPermission()) {
            aliases.add("notifications");
        }
        if (!hasContactsPermission()) {
            aliases.add("contacts");
        }
        if (!hasMediaImagesPermission()) {
            aliases.add(Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ? "media" : "mediaLegacy");
        }
        if (aliases.isEmpty()) {
            JSObject status = jsonToJsObject(FaizaPermissionManager.INSTANCE.getStatusJson(getContext()));
            status.put("prompted", false);
            status.put("granted", true);
            call.resolve(status);
            return;
        }
        requestPermissionForAliases(
                aliases.toArray(new String[0]),
                call,
                "essentialPermissionsCallback"
        );
    }

    @PermissionCallback
    private void contactsPermissionCallback(PluginCall call) {
        boolean granted = hasContactsPermission() || getPermissionState("contacts") == PermissionState.GRANTED;
        JSObject res = new JSObject();
        res.put("granted", granted);
        call.resolve(res);
    }

    @PermissionCallback
    private void microphonePermissionCallback(PluginCall call) {
        boolean granted = hasMicrophonePermission() || getPermissionState("microphone") == PermissionState.GRANTED;
        JSObject res = new JSObject();
        res.put("granted", granted);
        call.resolve(res);
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        boolean granted = hasCameraPermission() || getPermissionState("camera") == PermissionState.GRANTED;
        JSObject res = new JSObject();
        res.put("granted", granted);
        call.resolve(res);
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        boolean granted = hasNotificationPermission();
        JSObject res = new JSObject();
        res.put("granted", granted);
        if (!granted) {
            res.put("openedSettings", FaizaPermissionManager.INSTANCE.openNotificationSettings(getContext()));
        }
        call.resolve(res);
    }

    @PermissionCallback
    private void mediaPermissionCallback(PluginCall call) {
        boolean granted = hasMediaImagesPermission();
        JSObject res = new JSObject();
        res.put("granted", granted);
        call.resolve(res);
    }

    @PermissionCallback
    private void essentialPermissionsCallback(PluginCall call) {
        JSObject status = jsonToJsObject(FaizaPermissionManager.INSTANCE.getStatusJson(getContext()));
        status.put("prompted", true);
        call.resolve(status);
    }

    private List<Map<String, String>> collectLaunchableApps() {
        PackageManager pm = getContext().getPackageManager();
        Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
        mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);

        List<ResolveInfo> resolved = pm.queryIntentActivities(mainIntent, 0);
        Map<String, Map<String, String>> deduped = new LinkedHashMap<>();
        for (ResolveInfo ri : resolved) {
            if (ri.activityInfo == null) continue;
            String pkg = ri.activityInfo.packageName;
            if (pkg == null || pkg.isEmpty() || deduped.containsKey(pkg)) continue;
            CharSequence labelCs = ri.loadLabel(pm);
            String label = labelCs != null ? labelCs.toString().trim() : pkg;
            Map<String, String> entry = new HashMap<>();
            entry.put("appName", label);
            entry.put("packageName", pkg);
            deduped.put(pkg, entry);
        }
        List<Map<String, String>> list = new ArrayList<>(deduped.values());
        list.sort((a, b) -> String.valueOf(a.get("appName")).compareToIgnoreCase(String.valueOf(b.get("appName"))));
        return list;
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        executor.execute(() -> {
            try {
                List<Map<String, String>> apps = collectLaunchableApps();
                JSArray arr = new JSArray();
                for (Map<String, String> app : apps) {
                    JSObject item = new JSObject();
                    item.put("appName", app.get("appName"));
                    item.put("packageName", app.get("packageName"));
                    arr.put(item);
                }
                JSObject res = new JSObject();
                res.put("apps", arr);
                res.put("count", apps.size());
                call.resolve(res);
            } catch (Exception e) {
                call.reject("Failed to list installed apps: " + e.getMessage());
            }
        });
    }

    private Map<String, String> resolveAppCandidate(String query) {
        if (query == null || query.trim().isEmpty()) return null;
        String clean = query.trim();
        String lower = clean.toLowerCase(Locale.ROOT);
        PackageManager pm = getContext().getPackageManager();

        // 1. Direct package name
        if (clean.contains(".") && !clean.contains(" ")) {
            Intent direct = pm.getLaunchIntentForPackage(clean);
            if (direct != null) {
                Map<String, String> m = new HashMap<>();
                m.put("packageName", clean);
                try {
                    CharSequence lbl = pm.getApplicationLabel(pm.getApplicationInfo(clean, 0));
                    m.put("appName", lbl != null ? lbl.toString() : clean);
                } catch (Exception ignored) {
                    m.put("appName", clean);
                }
                return m;
            }
        }

        // 2. Alias package map
        for (Map.Entry<String, List<String>> entry : APP_ALIAS_PACKAGES.entrySet()) {
            if (lower.equals(entry.getKey()) || lower.contains(entry.getKey())) {
                for (String candidatePkg : entry.getValue()) {
                    if (pm.getLaunchIntentForPackage(candidatePkg) != null) {
                        Map<String, String> m = new HashMap<>();
                        m.put("packageName", candidatePkg);
                        try {
                            CharSequence lbl = pm.getApplicationLabel(pm.getApplicationInfo(candidatePkg, 0));
                            m.put("appName", lbl != null ? lbl.toString() : candidatePkg);
                        } catch (Exception ignored) {
                            m.put("appName", candidatePkg);
                        }
                        return m;
                    }
                }
            }
        }

        // 3. Installed launcher apps fuzzy search
        List<Map<String, String>> installed = collectLaunchableApps();
        Map<String, String> exactMatch = null;
        Map<String, String> startsWithMatch = null;
        Map<String, String> containsMatch = null;

        for (Map<String, String> app : installed) {
            String name = String.valueOf(app.get("appName")).toLowerCase(Locale.ROOT);
            String pkg = String.valueOf(app.get("packageName")).toLowerCase(Locale.ROOT);
            if (name.equals(lower) || pkg.equals(lower)) {
                exactMatch = app;
                break;
            }
            if (startsWithMatch == null && name.startsWith(lower)) {
                startsWithMatch = app;
            }
            if (containsMatch == null && (name.contains(lower) || pkg.contains(lower))) {
                containsMatch = app;
            }
        }
        return exactMatch != null ? exactMatch : (startsWithMatch != null ? startsWithMatch : containsMatch);
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String appQuery = optString(call, "appNameOrPackage", "").trim();
        if (appQuery.isEmpty()) {
            call.reject("App name or package is required.");
            return;
        }
        executor.execute(() -> {
            String lower = appQuery.toLowerCase(Locale.ROOT);
            PackageManager pm = getContext().getPackageManager();

            // Special system intents (Camera, Phone Dialer, Settings)
            if (lower.contains("camera") || lower.equals("ক্যামেরা")) {
                try {
                    Intent cam = new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA);
                    cam.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(cam);
                    JSObject res = new JSObject();
                    res.put("launched", true);
                    res.put("installed", true);
                    res.put("appName", "Camera");
                    res.put("packageName", "camera.intent");
                    call.resolve(res);
                    return;
                } catch (Exception ignored) {
                }
            }
            if (lower.equals("phone") || lower.equals("dialer") || lower.equals("call")) {
                try {
                    Intent dial = new Intent(Intent.ACTION_DIAL);
                    dial.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(dial);
                    JSObject res = new JSObject();
                    res.put("launched", true);
                    res.put("installed", true);
                    res.put("appName", "Phone");
                    res.put("packageName", "dialer.intent");
                    call.resolve(res);
                    return;
                } catch (Exception ignored) {
                }
            }
            if (lower.contains("setting") || lower.equals("সেটিংস")) {
                try {
                    Intent st = new Intent(Settings.ACTION_SETTINGS);
                    st.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(st);
                    JSObject res = new JSObject();
                    res.put("launched", true);
                    res.put("installed", true);
                    res.put("appName", "Settings");
                    res.put("packageName", "com.android.settings");
                    call.resolve(res);
                    return;
                } catch (Exception ignored) {
                }
            }

            Map<String, String> target = resolveAppCandidate(appQuery);
            if (target == null) {
                JSObject res = new JSObject();
                res.put("launched", false);
                res.put("installed", false);
                res.put("error", "App \"" + appQuery + "\" is not installed on this Android device.");
                call.resolve(res);
                return;
            }

            String pkg = target.get("packageName");
            String appName = target.get("appName");
            Intent launch = pm.getLaunchIntentForPackage(pkg);
            if (launch == null) {
                JSObject res = new JSObject();
                res.put("launched", false);
                res.put("installed", false);
                res.put("packageName", pkg);
                res.put("appName", appName);
                res.put("error", appName + " has no launchable activity.");
                call.resolve(res);
                return;
            }

            try {
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                getContext().startActivity(launch);

                boolean verifiedForeground = false;
                FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
                if (svc != null) {
                    long deadline = System.currentTimeMillis() + 1800L;
                    while (System.currentTimeMillis() < deadline) {
                        JSONObject fg = svc.getForegroundAppJson();
                        if (pkg != null && pkg.equalsIgnoreCase(fg.optString("packageName", ""))) {
                            verifiedForeground = true;
                            break;
                        }
                        try {
                            Thread.sleep(160L);
                        } catch (InterruptedException ignored) {
                            break;
                        }
                    }
                }

                JSObject res = new JSObject();
                res.put("launched", true);
                res.put("installed", true);
                res.put("packageName", pkg);
                res.put("appName", appName);
                res.put("verifiedForeground", verifiedForeground);
                call.resolve(res);
            } catch (Exception e) {
                JSObject res = new JSObject();
                res.put("launched", false);
                res.put("installed", true);
                res.put("packageName", pkg);
                res.put("appName", appName);
                res.put("error", e.getMessage());
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void openWhatsAppChat(PluginCall call) {
        String phone = optString(call, "phone", "").trim();
        String message = optString(call, "message", "");
        String cleanPhone = phone.replaceAll("[^0-9+]", "");
        if (cleanPhone.startsWith("+")) {
            cleanPhone = cleanPhone.substring(1);
        }

        PackageManager pm = getContext().getPackageManager();
        String waPkg = pm.getLaunchIntentForPackage("com.whatsapp") != null
                ? "com.whatsapp"
                : (pm.getLaunchIntentForPackage("com.whatsapp.w4b") != null ? "com.whatsapp.w4b" : null);

        if (waPkg == null) {
            JSObject res = new JSObject();
            res.put("opened", false);
            res.put("installed", false);
            res.put("error", "WhatsApp is not installed on this device.");
            call.resolve(res);
            return;
        }

        try {
            StringBuilder uriBuilder = new StringBuilder("https://api.whatsapp.com/send?");
            boolean hasParam = false;
            if (!cleanPhone.isEmpty()) {
                uriBuilder.append("phone=").append(URLEncoder.encode(cleanPhone, "UTF-8"));
                hasParam = true;
            }
            if (message != null && !message.isEmpty()) {
                if (hasParam) uriBuilder.append("&");
                uriBuilder.append("text=").append(URLEncoder.encode(message, "UTF-8"));
            }

            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(uriBuilder.toString()));
            intent.setPackage(waPkg);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject res = new JSObject();
            res.put("opened", true);
            res.put("installed", true);
            res.put("packageName", waPkg);
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("opened", false);
            res.put("installed", true);
            res.put("error", e.getMessage());
            call.resolve(res);
        }
    }

    @PluginMethod
    public void searchContacts(PluginCall call) {
        String query = optString(call, "query", "").trim();
        if (!hasContactsPermission()) {
            JSObject res = new JSObject();
            res.put("granted", false);
            res.put("contacts", new JSArray());
            call.resolve(res);
            return;
        }

        executor.execute(() -> {
            Set<String> whatsappContactIds = new HashSet<>();
            try (Cursor waCursor = getContext().getContentResolver().query(
                    ContactsContract.Data.CONTENT_URI,
                    new String[]{ContactsContract.Data.CONTACT_ID},
                    ContactsContract.Data.MIMETYPE + " = ?",
                    new String[]{"vnd.android.cursor.item/vnd.whatsapp.profile"},
                    null
            )) {
                if (waCursor != null) {
                    int idx = waCursor.getColumnIndex(ContactsContract.Data.CONTACT_ID);
                    while (waCursor.moveToNext()) {
                        if (idx >= 0) whatsappContactIds.add(waCursor.getString(idx));
                    }
                }
            } catch (Exception ignored) {
            }

            JSArray results = new JSArray();
            Set<String> seenKeys = new HashSet<>();

            String[] projection = new String[]{
                    ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
            };

            String selection = null;
            String[] selectionArgs = null;
            if (!query.isEmpty()) {
                selection = ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " LIKE ?";
                selectionArgs = new String[]{"%" + query + "%"};
            }

            try (Cursor cursor = getContext().getContentResolver().query(
                    ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                    projection,
                    selection,
                    selectionArgs,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
            )) {
                if (cursor != null) {
                    int idIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.CONTACT_ID);
                    int nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                    int numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                    while (cursor.moveToNext() && results.length() < 15) {
                        String id = idIdx >= 0 ? cursor.getString(idIdx) : "";
                        String name = nameIdx >= 0 ? cursor.getString(nameIdx) : "";
                        String rawNumber = numIdx >= 0 ? cursor.getString(numIdx) : "";
                        if (name == null || rawNumber == null) continue;
                        String normPhone = rawNumber.replaceAll("[^0-9+]", "");
                        if (normPhone.isEmpty()) continue;
                        String dedup = name.toLowerCase(Locale.ROOT) + "|" + normPhone;
                        if (seenKeys.contains(dedup)) continue;
                        seenKeys.add(dedup);

                        JSObject row = new JSObject();
                        row.put("id", id);
                        row.put("displayName", name.trim());
                        row.put("phoneNumber", rawNumber.trim());
                        row.put("normalizedPhone", normPhone);
                        row.put("hasWhatsApp", whatsappContactIds.contains(id));
                        results.put(row);
                    }
                }
            } catch (Exception e) {
                call.reject("Contact lookup failed: " + e.getMessage());
                return;
            }

            JSObject res = new JSObject();
            res.put("granted", true);
            res.put("contacts", results);
            call.resolve(res);
        });
    }

    private FaizaAccessibilityService requireAccessibility(PluginCall call) {
        FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
        if (svc == null) {
            call.reject("ACCESSIBILITY_DISABLED");
            return null;
        }
        svc.resetEmergencyCancel();
        return svc;
    }

    private JSObject jsonToJsObject(JSONObject json) {
        try {
            return JSObject.fromJSONObject(json);
        } catch (Exception e) {
            return new JSObject();
        }
    }

    @PluginMethod
    public void getForegroundApp(PluginCall call) {
        FaizaAccessibilityService svc = FaizaAccessibilityService.getInstance();
        if (svc == null) {
            JSObject res = new JSObject();
            res.put("accessibilityEnabled", isAccessibilityEnabledInternal());
            res.put("packageName", "");
            res.put("appName", "");
            call.resolve(res);
            return;
        }
        call.resolve(jsonToJsObject(svc.getForegroundAppJson()));
    }

    @PluginMethod
    public void getScreenSnapshot(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        boolean includeScreenshot = Boolean.TRUE.equals(call.getBoolean("includeScreenshot", false));
        boolean forceFreshScreenshot = Boolean.TRUE.equals(call.getBoolean("forceFreshScreenshot", false));
        executor.execute(() -> call.resolve(jsonToJsObject(svc.getScreenSnapshotJson(includeScreenshot, forceFreshScreenshot))));
    }

    @PluginMethod
    public void getDisplayMetrics(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        call.resolve(jsonToJsObject(svc.getDisplayMetricsJson()));
    }

    @PluginMethod
    public void findElement(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject selector = call.getObject("selector", new JSObject());
        executor.execute(() -> call.resolve(jsonToJsObject(svc.findElementsJson(selector))));
    }

    @PluginMethod
    public void tapElement(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject selector = call.getObject("selector", new JSObject());
        executor.execute(() -> call.resolve(jsonToJsObject(svc.tapElementJson(selector))));
    }

    @PluginMethod
    public void longPressElement(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject selector = call.getObject("selector", new JSObject());
        executor.execute(() -> call.resolve(jsonToJsObject(svc.longPressElementJson(selector))));
    }

    @PluginMethod
    public void tapCoordinates(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        float x = optFloat(call, "x", 0f);
        float y = optFloat(call, "y", 0f);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.tapCoordinatesJson(x, y))));
    }

    @PluginMethod
    public void doubleTapCoordinates(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        float x = optFloat(call, "x", 0f);
        float y = optFloat(call, "y", 0f);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.doubleTapCoordinatesJson(x, y))));
    }

    @PluginMethod
    public void longPressCoordinates(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        float x = optFloat(call, "x", 0f);
        float y = optFloat(call, "y", 0f);
        long durationMs = optInt(call, "durationMs", 650);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.longPressCoordinatesJson(x, y, durationMs))));
    }

    @PluginMethod
    public void dragCoordinates(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        float startX = optFloat(call, "startX", 0f);
        float startY = optFloat(call, "startY", 0f);
        float endX = optFloat(call, "endX", 0f);
        float endY = optFloat(call, "endY", 0f);
        long durationMs = optInt(call, "durationMs", 320);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.dragCoordinatesJson(startX, startY, endX, endY, durationMs))));
    }

    @PluginMethod
    public void typeText(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject selector = call.getObject("selector", null);
        String text = optString(call, "text", "");
        boolean clearFirst = Boolean.TRUE.equals(call.getBoolean("clearFirst", true));
        boolean submit = Boolean.TRUE.equals(call.getBoolean("submit", false));
        executor.execute(() -> call.resolve(jsonToJsObject(svc.typeTextJson(selector, text, clearFirst, submit))));
    }

    @PluginMethod
    public void scroll(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        String direction = optString(call, "direction", "down");
        JSObject selector = call.getObject("selector", null);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.scrollJson(direction, selector))));
    }

    @PluginMethod
    public void swipe(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        String direction = optString(call, "direction", "down");
        executor.execute(() -> {
            boolean ok = svc.swipeDirection(direction);
            JSObject res = new JSObject();
            res.put("success", ok);
            call.resolve(res);
        });
    }

    @PluginMethod
    public void pressBack(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject res = new JSObject();
        res.put("success", svc.executeNamedGlobalAction("back"));
        call.resolve(res);
    }

    @PluginMethod
    public void pressHome(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject res = new JSObject();
        res.put("success", svc.executeNamedGlobalAction("home"));
        call.resolve(res);
    }

    @PluginMethod
    public void openRecents(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject res = new JSObject();
        res.put("success", svc.executeNamedGlobalAction("recents"));
        call.resolve(res);
    }

    @PluginMethod
    public void openNotifications(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject res = new JSObject();
        res.put("success", svc.executeNamedGlobalAction("notifications"));
        call.resolve(res);
    }

    @PluginMethod
    public void waitForElement(PluginCall call) {
        FaizaAccessibilityService svc = requireAccessibility(call);
        if (svc == null) return;
        JSObject selector = call.getObject("selector", new JSObject());
        long timeoutMs = optInt(call, "timeoutMs", 4000);
        executor.execute(() -> call.resolve(jsonToJsObject(svc.waitForElementJson(selector, timeoutMs))));
    }

    @PluginMethod
    public void inspectActiveField(PluginCall call) {
        executor.execute(() -> call.resolve(jsonToJsObject(FaizaKeyboardController.INSTANCE.inspectActiveField())));
    }

    @PluginMethod
    public void keyboardEdit(PluginCall call) {
        String mode = optString(call, "mode", "type");
        String text = optString(call, "text", "");
        int cursorPos = optInt(call, "cursorPosition", -1);
        boolean submit = Boolean.TRUE.equals(call.getBoolean("submit", false));
        executor.execute(() -> call.resolve(
                jsonToJsObject(FaizaKeyboardController.INSTANCE.performEdit(getContext(), mode, text, cursorPos, submit))
        ));
    }

    @PluginMethod
    public void speakNative(PluginCall call) {
        JSObject res = new JSObject();
        res.put("queued", false);
        res.put("blocked", true);
        res.put("nativeTtsDisabled", true);
        res.put("reason", "Native Android robotic TTS is permanently disabled. Use exclusive custom FAIZA voice.");
        call.resolve(res);
    }

    @PluginMethod
    public void stopNativeSpeech(PluginCall call) {
        FaizaSpeechEngine.INSTANCE.stopSpeaking();
        JSObject res = new JSObject();
        res.put("stopped", true);
        call.resolve(res);
    }

    @PluginMethod
    public void startBackgroundVoice(PluginCall call) {
        boolean continuous = Boolean.TRUE.equals(call.getBoolean("continuous", true));
        boolean wakeWord = Boolean.TRUE.equals(call.getBoolean("wakeWord", true));
        String lang = optString(call, "languageTag", FaizaSpeechEngine.INSTANCE.getLanguageTag());
        if (!FaizaPermissionManager.INSTANCE.hasMicrophonePermission(getContext())) {
            JSObject res = new JSObject();
            res.put("started", false);
            res.put("error", "Microphone permission is required for Background Voice Service.");
            call.resolve(res);
            return;
        }
        FaizaForegroundVoiceService.Companion.start(getContext(), continuous, wakeWord, lang);
        JSObject res = new JSObject();
        res.put("started", true);
        res.put("continuous", continuous);
        res.put("wakeWord", wakeWord);
        call.resolve(res);
    }

    @PluginMethod
    public void stopBackgroundVoice(PluginCall call) {
        FaizaForegroundVoiceService.Companion.stop(getContext());
        JSObject res = new JSObject();
        res.put("stopped", true);
        call.resolve(res);
    }

    @PluginMethod
    public void startSingleVoiceListen(PluginCall call) {
        String lang = optString(call, "languageTag", FaizaSpeechEngine.INSTANCE.getLanguageTag());
        if (!FaizaPermissionManager.INSTANCE.hasMicrophonePermission(getContext())) {
            JSObject res = new JSObject();
            res.put("started", false);
            res.put("error", "Microphone permission required.");
            call.resolve(res);
            return;
        }
        FaizaSpeechEngine.INSTANCE.startListening(getContext(), false, false, lang);
        JSObject res = new JSObject();
        res.put("started", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getVoiceStatus(PluginCall call) {
        JSObject res = jsonToJsObject(FaizaSpeechEngine.INSTANCE.getStatusJson());
        res.put("backgroundServiceRunning", FaizaForegroundVoiceService.Companion.isRunning());
        call.resolve(res);
    }

    @PluginMethod
    public void startFloatingOrb(PluginCall call) {
        if (!FaizaPermissionManager.INSTANCE.hasOverlayPermission(getContext())) {
            JSObject res = new JSObject();
            res.put("started", false);
            res.put("needsOverlayPermission", true);
            res.put("error", "Display over other apps permission is required.");
            call.resolve(res);
            return;
        }
        boolean started = FaizaFloatingOverlayService.Companion.start(getContext());
        JSObject res = new JSObject();
        res.put("started", started);
        res.put("state", FaizaFloatingOverlayService.Companion.getCurrentState());
        call.resolve(res);
    }

    @PluginMethod
    public void stopFloatingOrb(PluginCall call) {
        FaizaFloatingOverlayService.Companion.stop(getContext());
        JSObject res = new JSObject();
        res.put("stopped", true);
        call.resolve(res);
    }

    @PluginMethod
    public void setFloatingOrbState(PluginCall call) {
        String state = optString(call, "state", "IDLE");
        String detail = optString(call, "detail", "");
        FaizaFloatingOverlayService.Companion.updateOrbState(state, detail);
        JSObject res = new JSObject();
        res.put("state", FaizaFloatingOverlayService.Companion.getCurrentState());
        call.resolve(res);
    }

    @PluginMethod
    public void openSystemSetting(PluginCall call) {
        String key = optString(call, "settingKey", "main");
        boolean opened = FaizaAutomationEngine.INSTANCE.openSystemSetting(getContext(), key);
        JSObject res = new JSObject();
        res.put("opened", opened);
        res.put("settingKey", key);
        call.resolve(res);
    }

    @PluginMethod
    public void openChromeSearch(PluginCall call) {
        String query = optString(call, "query", "");
        executor.execute(() -> call.resolve(jsonToJsObject(FaizaAutomationEngine.INSTANCE.openChromeAndSearch(getContext(), query))));
    }

    @PluginMethod
    public void openYouTubeSearch(PluginCall call) {
        String query = optString(call, "query", "");
        executor.execute(() -> call.resolve(jsonToJsObject(FaizaAutomationEngine.INSTANCE.openYouTubeSearch(getContext(), query))));
    }

    @PluginMethod
    public void emergencyStop(PluginCall call) {
        FaizaAutomationEngine.INSTANCE.emergencyStopAll(getContext());
        JSObject res = new JSObject();
        res.put("stopped", true);
        call.resolve(res);
    }

    @PluginMethod
    public void syncCompanionContext(PluginCall call) {
        try {
            JSONObject data = new JSONObject(call.getData().toString());
            FaizaCompanionStore.INSTANCE.saveContext(getContext(), data);
            FaizaFloatingOverlayService.Companion.refreshConfig();
            JSObject res = new JSObject();
            res.put("synced", true);
            res.put("hasAuth", FaizaCompanionStore.INSTANCE.hasSyncedAuth(getContext()));
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Failed to sync companion context: " + e.getMessage());
        }
    }

    @PluginMethod
    public void speakWithPreset(PluginCall call) {
        JSObject res = new JSObject();
        res.put("queued", false);
        res.put("blocked", true);
        res.put("nativeTtsDisabled", true);
        res.put("preset", optString(call, "preset", "Normal"));
        res.put("reason", "Native Android robotic TTS is permanently disabled. Use exclusive custom FAIZA voice.");
        call.resolve(res);
    }

    @PluginMethod
    public void scheduleReminderAlarm(PluginCall call) {
        String itemId = optString(call, "itemId", "").trim();
        String title = optString(call, "title", "FAIZA Reminder");
        String body = optString(call, "body", "Scheduled reminder from FAIZA AI");
        String repeatRule = optString(call, "repeatRule", "none");
        boolean speakAloud = Boolean.TRUE.equals(call.getBoolean("speakAloud", false));
        long triggerAtMs = call.getData().optLong("triggerAtMs", System.currentTimeMillis() + 60000L);
        if (itemId.isEmpty()) {
            call.reject("itemId is required.");
            return;
        }
        boolean scheduled = FaizaReminderReceiver.Companion.scheduleAlarm(
                getContext(),
                itemId,
                title,
                body,
                triggerAtMs,
                repeatRule,
                speakAloud
        );
        JSObject res = new JSObject();
        res.put("scheduled", scheduled);
        res.put("canScheduleExact", FaizaReminderReceiver.Companion.canScheduleExact(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void cancelReminderAlarm(PluginCall call) {
        String itemId = optString(call, "itemId", "").trim();
        if (!itemId.isEmpty()) {
            FaizaReminderReceiver.Companion.cancelAlarm(getContext(), itemId);
        }
        JSObject res = new JSObject();
        res.put("cancelled", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getKeyboardImeStatus(PluginCall call) {
        call.resolve(jsonToJsObject(FaizaCompanionStore.INSTANCE.getKeyboardImeStatus(getContext())));
    }

    @PluginMethod
    public void openInputMethodSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject res = new JSObject();
            res.put("opened", true);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Unable to open Input Method Settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void openInputMethodPicker(PluginCall call) {
        try {
            InputMethodManager imm = (InputMethodManager) getContext().getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showInputMethodPicker();
                JSObject res = new JSObject();
                res.put("opened", true);
                call.resolve(res);
            } else {
                call.reject("InputMethodManager unavailable.");
            }
        } catch (Exception e) {
            call.reject("Unable to show keyboard picker: " + e.getMessage());
        }
    }

    @PluginMethod
    public void getNativeDiagnostics(PluginCall call) {
        Context ctx = getContext();
        FaizaSpeechEngine.INSTANCE.ensureTts(ctx, null);
        JSONObject perm = FaizaPermissionManager.INSTANCE.getStatusJson(ctx);
        JSONObject ime = FaizaCompanionStore.INSTANCE.getKeyboardImeStatus(ctx);

        JSObject res = jsonToJsObject(perm);
        res.put("speechRecognizerAvailable", FaizaSpeechEngine.INSTANCE.isSpeechRecognitionAvailable(ctx));
        res.put("ttsReady", false);
        res.put("nativeTtsDisabled", true);
        res.put("speechState", FaizaSpeechEngine.INSTANCE.getState().name());
        res.put("exactAlarmsPermitted", FaizaReminderReceiver.Companion.canScheduleExact(ctx));
        res.put("keyboardInstalled", ime.optBoolean("installed", true));
        res.put("keyboardEnabled", ime.optBoolean("enabled", false));
        res.put("keyboardSelected", ime.optBoolean("selectedAsDefault", false));
        res.put("companionAuthSynced", FaizaCompanionStore.INSTANCE.hasSyncedAuth(ctx));
        call.resolve(res);
    }

    @PluginMethod
    public void getAutoReplyStatus(PluginCall call) {
        call.resolve(jsonToJsObject(FaizaAutoReplyService.Companion.getStatusJson(getContext())));
    }

    @PluginMethod
    public void startAutoReplyAgent(PluginCall call) {
        boolean requireAccessibility = Boolean.TRUE.equals(call.getBoolean("requireAccessibility", false));
        boolean allowOtherCompatible = Boolean.TRUE.equals(call.getBoolean("allowOtherCompatible", false));
        List<String> allowedPackages = new ArrayList<>();
        try {
            JSArray arr = call.getArray("allowedPackages");
            if (arr != null) {
                for (int i = 0; i < arr.length(); i++) {
                    String pkg = arr.getString(i);
                    if (pkg != null && !pkg.trim().isEmpty()) {
                        allowedPackages.add(pkg.trim());
                    }
                }
            }
        } catch (Exception ignored) {
        }
        JSONObject result = FaizaAutoReplyService.Companion.start(
                getContext(),
                allowedPackages,
                requireAccessibility,
                allowOtherCompatible
        );
        call.resolve(jsonToJsObject(result));
    }

    @PluginMethod
    public void getDetectedAppCapabilities(PluginCall call) {
        JSONObject result = FaizaNotificationListenerService.Companion.getDetectedAppCapabilitiesJson(getContext());
        call.resolve(jsonToJsObject(result));
    }

    @PluginMethod
    public void stopAutoReplyAgent(PluginCall call) {
        FaizaAutoReplyService.Companion.stop(getContext());
        JSObject res = new JSObject();
        res.put("stopped", true);
        res.put("running", false);
        call.resolve(res);
    }

    @PluginMethod
    public void sendAutoReplyInline(PluginCall call) {
        String notificationKey = optString(call, "notificationKey", "").trim();
        String replyText = optString(call, "replyText", "").trim();
        if (notificationKey.isEmpty() || replyText.isEmpty()) {
            JSObject res = new JSObject();
            res.put("sent", false);
            res.put("failureCategory", "send_rejected");
            res.put("error", "notificationKey and replyText are required.");
            call.resolve(res);
            return;
        }
        JSONObject result = FaizaNotificationListenerService.Companion.sendInlineReplyDetailed(notificationKey, replyText);
        call.resolve(jsonToJsObject(result));
    }

    @PluginMethod
    public void sendAutoReplyViaAccessibility(PluginCall call) {
        String notificationKey = optString(call, "notificationKey", "").trim();
        String packageName = optString(call, "packageName", "").trim();
        String replyText = optString(call, "replyText", "").trim();
        if (notificationKey.isEmpty() || packageName.isEmpty() || replyText.isEmpty()) {
            JSObject res = new JSObject();
            res.put("sent", false);
            res.put("failureCategory", "send_rejected");
            res.put("error", "notificationKey, packageName, and replyText are required.");
            call.resolve(res);
            return;
        }

        Context ctx = getContext();
        if (!FaizaNotificationListenerService.Companion.isNotificationAccessEnabled(ctx)) {
            JSObject res = new JSObject();
            res.put("sent", false);
            res.put("failureCategory", "notification_access_disabled");
            res.put("error", "Notification Access must be enabled in Android Settings.");
            call.resolve(res);
            return;
        }

        FaizaAccessibilityService acc = FaizaAccessibilityService.getInstance();
        if (acc == null || !FaizaPermissionManager.INSTANCE.isAccessibilityEnabled(ctx)) {
            JSObject res = new JSObject();
            res.put("sent", false);
            res.put("failureCategory", "permission_missing");
            res.put("error", "Accessibility Service must be enabled in Android Settings for fallback auto-reply.");
            call.resolve(res);
            return;
        }

        JSONObject openRes = FaizaNotificationListenerService.Companion.openNotificationContentIntentDetailed(notificationKey);
        if (!openRes.optBoolean("opened", false)) {
            JSObject res = jsonToJsObject(openRes);
            res.put("sent", false);
            call.resolve(res);
            return;
        }

        String openedPkg = openRes.optString("packageName", packageName);
        JSONObject sendRes = acc.sendAutoReplyViaAccessibilityJson(openedPkg, replyText, 5000L);
        call.resolve(jsonToJsObject(sendRes));
    }

    @PluginMethod
    public void openNotificationListenerSettings(PluginCall call) {
        boolean opened = FaizaPermissionManager.INSTANCE.openNotificationListenerSettings(getContext());
        JSObject res = new JSObject();
        res.put("opened", opened);
        call.resolve(res);
    }

    @PluginMethod
    public void openAppDetailsSettings(PluginCall call) {
        boolean opened = FaizaPermissionManager.INSTANCE.openAppDetailsSettings(getContext());
        JSObject res = new JSObject();
        res.put("opened", opened);
        call.resolve(res);
    }

    @PluginMethod
    public void getMessagingDiagnostics(PluginCall call) {
        call.resolve(jsonToJsObject(FaizaMessagingDiagnostics.INSTANCE.getJson(getContext())));
    }

    @PluginMethod
    public void syncAutoReplyRules(PluginCall call) {
        try {
            JSONObject data = new JSONObject(call.getData().toString());
            FaizaAutoReplyService.Companion.syncRules(getContext(), data);
            JSObject res = new JSObject();
            res.put("synced", true);
            call.resolve(res);
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("synced", false);
            res.put("error", e.getMessage() != null ? e.getMessage() : "Failed to sync auto-reply rules.");
            call.resolve(res);
        }
    }

    @PluginMethod
    public void requestNotificationListenerRebind(PluginCall call) {
        Context ctx = getContext();
        boolean accessGranted = FaizaNotificationListenerService.Companion.isNotificationAccessEnabled(ctx);
        boolean requested = FaizaNotificationListenerService.Companion.requestListenerRebind(ctx);
        JSObject res = new JSObject();
        res.put("requested", requested);
        res.put("notificationAccessGranted", accessGranted);
        res.put("listenerConnected", FaizaNotificationListenerService.Companion.isConnected());
        if (!accessGranted) {
            res.put("error", "Notification Access is not granted in Android Settings.");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void clearAutoReplyData(PluginCall call) {
        FaizaAutoReplyService.Companion.clearStoredData(getContext());
        FaizaMessagingDiagnostics.INSTANCE.clear(getContext());
        JSObject res = new JSObject();
        res.put("cleared", true);
        call.resolve(res);
    }
}
