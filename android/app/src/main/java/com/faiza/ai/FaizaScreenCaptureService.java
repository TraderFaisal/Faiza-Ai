package com.faiza.ai;

import android.app.Activity;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.Looper;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

public class FaizaScreenCaptureService extends Service {
    public static final String ACTION_START = "com.faiza.ai.ACTION_START_SCREEN_CAPTURE";
    public static final String ACTION_STOP = "com.faiza.ai.ACTION_STOP_SCREEN_CAPTURE";
    public static final String EXTRA_RESULT_CODE = "EXTRA_RESULT_CODE";
    public static final String EXTRA_RESULT_DATA = "EXTRA_RESULT_DATA";

    private static final String CHANNEL_ID = "faiza_screen_vision_channel";
    private static final int NOTIF_ID = 4207;

    public interface FrameListener {
        void onFrameCaptured(String dataUrl);
        void onCaptureStateChanged(String status, String message);
    }

    private static volatile boolean captureActive = false;
    private static volatile boolean capturePaused = false;
    private static volatile String latestFrameDataUrl = "";
    private static volatile FrameListener frameListener = null;

    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private HandlerThread captureThread;
    private Handler captureHandler;
    private long lastBroadcastMs = 0L;

    public static void setFrameListener(FrameListener listener) {
        frameListener = listener;
    }

    public static boolean isCaptureActive() {
        return captureActive;
    }

    public static void setPaused(boolean paused) {
        capturePaused = paused;
        FrameListener listener = frameListener;
        if (listener != null && captureActive) {
            listener.onCaptureStateChanged(paused ? "PAUSED" : "ACTIVE", "");
        }
    }

    public static String getLatestFrameDataUrl() {
        return latestFrameDataUrl != null ? latestFrameDataUrl : "";
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        captureThread = new HandlerThread("FaizaScreenCaptureThread");
        captureThread.start();
        captureHandler = new Handler(captureThread.getLooper());
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            cleanupProjection();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(intent.getAction())) {
            try {
                Notification notification = buildNotification();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(
                            NOTIF_ID,
                            notification,
                            ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                    );
                } else {
                    startForeground(NOTIF_ID, notification);
                }

                int resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED);
                Intent resultData = getParcelableIntent(intent);
                if (resultCode != Activity.RESULT_OK || resultData == null) {
                    notifyState("OFF", "Screen capture permission data missing.");
                    stopForegroundCompat();
                    stopSelf();
                    return START_NOT_STICKY;
                }

                startProjection(resultCode, resultData);
            } catch (Throwable err) {
                cleanupProjection();
                notifyState("OFF", "Unable to start Android screen capture: " + err.getMessage());
                stopForegroundCompat();
                stopSelf();
            }
        }

        return START_NOT_STICKY;
    }

    @SuppressWarnings("deprecation")
    private Intent getParcelableIntent(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent.class);
        }
        return intent.getParcelableExtra(EXTRA_RESULT_DATA);
    }

    private void startProjection(int resultCode, Intent resultData) {
        cleanupProjection();

        MediaProjectionManager manager =
                (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (manager == null) {
            notifyState("OFF", "MediaProjectionManager unavailable on this Android device.");
            stopForegroundCompat();
            stopSelf();
            return;
        }

        mediaProjection = manager.getMediaProjection(resultCode, resultData);
        if (mediaProjection == null) {
            notifyState("OFF", "Unable to start Android screen capture session.");
            stopForegroundCompat();
            stopSelf();
            return;
        }

        // Required on Android 14+ BEFORE createVirtualDisplay
        mediaProjection.registerCallback(
                new MediaProjection.Callback() {
                    @Override
                    public void onStop() {
                        cleanupProjection();
                        stopForegroundCompat();
                        stopSelf();
                    }
                },
                captureHandler
        );

        DisplayMetrics metrics = getResources().getDisplayMetrics();
        int rawW = Math.max(360, metrics.widthPixels);
        int rawH = Math.max(640, metrics.heightPixels);
        int maxWidth = 720;
        float scale = rawW > maxWidth ? ((float) maxWidth / (float) rawW) : 1.0f;
        int width = Math.max(240, Math.round(rawW * scale));
        int height = Math.max(320, Math.round(rawH * scale));
        int density = Math.max(120, metrics.densityDpi);

        WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        if (wm != null && Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            DisplayMetrics real = new DisplayMetrics();
            wm.getDefaultDisplay().getRealMetrics(real);
            if (real.widthPixels > 0 && real.heightPixels > 0) {
                float s = real.widthPixels > maxWidth ? ((float) maxWidth / (float) real.widthPixels) : 1.0f;
                width = Math.max(240, Math.round(real.widthPixels * s));
                height = Math.max(320, Math.round(real.heightPixels * s));
            }
        }

        final int captureW = width;
        final int captureH = height;

        imageReader = ImageReader.newInstance(captureW, captureH, PixelFormat.RGBA_8888, 2);
        imageReader.setOnImageAvailableListener(reader -> {
            Image image = null;
            try {
                image = reader.acquireLatestImage();
                if (image == null || capturePaused || !captureActive) return;

                long now = System.currentTimeMillis();
                if (now - lastBroadcastMs < 750L) {
                    return;
                }
                lastBroadcastMs = now;

                Image.Plane[] planes = image.getPlanes();
                if (planes == null || planes.length == 0) return;

                ByteBuffer buffer = planes[0].getBuffer();
                int pixelStride = planes[0].getPixelStride();
                int rowStride = planes[0].getRowStride();
                int rowPadding = rowStride - pixelStride * captureW;

                Bitmap fullBitmap = Bitmap.createBitmap(
                        captureW + Math.max(0, rowPadding / Math.max(1, pixelStride)),
                        captureH,
                        Bitmap.Config.ARGB_8888
                );
                fullBitmap.copyPixelsFromBuffer(buffer);
                Bitmap cropped = Bitmap.createBitmap(fullBitmap, 0, 0, captureW, captureH);
                if (cropped != fullBitmap) {
                    fullBitmap.recycle();
                }

                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                cropped.compress(Bitmap.CompressFormat.JPEG, 72, baos);
                cropped.recycle();

                String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                String dataUrl = "data:image/jpeg;base64," + b64;
                latestFrameDataUrl = dataUrl;

                FrameListener listener = frameListener;
                if (listener != null) {
                    new Handler(Looper.getMainLooper()).post(() -> listener.onFrameCaptured(dataUrl));
                }
            } catch (Throwable ignored) {
                // Ignore transient surface resize frames
            } finally {
                if (image != null) {
                    try {
                        image.close();
                    } catch (Throwable ignored) {
                    }
                }
            }
        }, captureHandler);

        virtualDisplay = mediaProjection.createVirtualDisplay(
                "FaizaScreenVision",
                captureW,
                captureH,
                density,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                imageReader.getSurface(),
                null,
                captureHandler
        );

        captureActive = true;
        capturePaused = false;
        notifyState("ACTIVE", "Android MediaProjection active");
    }

    private void cleanupProjection() {
        boolean wasActive = captureActive;
        captureActive = false;
        capturePaused = false;
        latestFrameDataUrl = "";

        if (virtualDisplay != null) {
            try {
                virtualDisplay.release();
            } catch (Throwable ignored) {
            }
            virtualDisplay = null;
        }
        if (imageReader != null) {
            try {
                imageReader.close();
            } catch (Throwable ignored) {
            }
            imageReader = null;
        }
        if (mediaProjection != null) {
            try {
                mediaProjection.stop();
            } catch (Throwable ignored) {
            }
            mediaProjection = null;
        }
        if (wasActive) {
            notifyState("OFF", "");
        }
    }

    private void notifyState(String status, String message) {
        FrameListener listener = frameListener;
        if (listener != null) {
            new Handler(Looper.getMainLooper()).post(() -> listener.onCaptureStateChanged(status, message));
        }
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "FAIZA Screen Vision",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Active while you explicitly share your screen with FAIZA AI.");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pendingOpen = PendingIntent.getActivity(
                this,
                0,
                openIntent,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT
        );

        Intent stopIntent = new Intent(this, FaizaScreenCaptureService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent pendingStop = PendingIntent.getService(
                this,
                1,
                stopIntent,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("FAIZA Screen Vision Active")
                .setContentText("Screen capture is running with your consent. Tap Stop to end.")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setContentIntent(pendingOpen)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop Share", pendingStop)
                .setOngoing(true)
                .build();
    }

    @Override
    public void onDestroy() {
        cleanupProjection();
        if (captureThread != null) {
            captureThread.quitSafely();
            captureThread = null;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
