package com.faiza.ai;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Message;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQUEST_AUDIO_PERMISSION = 1001;
    private String pendingAuthUrl = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        captureAuthIntent(getIntent());

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                    this,
                    new String[] { Manifest.permission.RECORD_AUDIO },
                    REQUEST_AUDIO_PERMISSION
            );
        }

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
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
                    // Open target="_blank" external links safely in Android browser instead of breaking WebView
                    WebView tempWebView = new WebView(view.getContext());
                    tempWebView.setWebViewClient(new WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                            openExternalBrowser(request.getUrl().toString());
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

    private void captureAuthIntent(Intent intent) {
        if (intent == null) return;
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

    private void openExternalBrowser(String url) {
        if (url == null || url.trim().isEmpty()) return;
        try {
            Intent customTab = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            customTab.putExtra("android.support.customtabs.extra.SESSION", (Bundle) null);
            customTab.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xFF070911);
            customTab.addFlags(Intent.FLAG_ACTIVITY_NO_HISTORY | Intent.FLAG_ACTIVITY_NEW_TASK);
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
    }
}
