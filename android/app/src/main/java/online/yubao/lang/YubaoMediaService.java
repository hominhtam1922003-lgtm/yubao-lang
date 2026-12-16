package online.yubao.lang;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

/**
 * Dịch vụ Foreground Media Playback cho Android (`foregroundServiceType="mediaPlayback"`):
 * Giữ tiến trình WebView không bị Android Doze Mode cắt âm thanh khi người học tắt màn hình nghe Phòng Nghe Bài Khóa.
 */
public class YubaoMediaService extends Service {
    public static final String ACTION_START = "online.yubao.lang.action.MEDIA_START";
    public static final String ACTION_STOP = "online.yubao.lang.action.MEDIA_STOP";
    public static final String EXTRA_TITLE = "extra_media_title";
    public static final String EXTRA_SUBTITLE = "extra_media_subtitle";

    private static final String CHANNEL_ID = "yubao_listening_room_channel";
    private static final int NOTIFICATION_ID = 4102;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        String title = intent != null && intent.getStringExtra(EXTRA_TITLE) != null
            ? intent.getStringExtra(EXTRA_TITLE)
            : "Yubao Lang · Phòng Nghe";
        String subtitle = intent != null && intent.getStringExtra(EXTRA_SUBTITLE) != null
            ? intent.getStringExtra(EXTRA_SUBTITLE)
            : "Đang phát bài khóa ngoại ngữ";

        ensureChannel();
        Notification notification = buildNotification(title, subtitle);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        return START_NOT_STICKY;
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Phòng nghe Yubao Lang",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Hiển thị trạng thái phát bài khóa khi tắt màn hình");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification(String title, String subtitle) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            : PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent contentPi = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        Intent stopIntent = new Intent(this, YubaoMediaService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stopIntent, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentIntent(contentPi)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .addAction(0, "Dừng nghe", stopPi)
            .build();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
