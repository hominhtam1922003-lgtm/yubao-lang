package online.yubao.lang;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    private PermissionRequest pendingAudioPermissionRequest = null;
    private ActivityResultLauncher<String> audioPermissionLauncher;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(YubaoGoogleAuthPlugin.class);
        registerPlugin(YubaoQuickLookupPlugin.class);
        captureLookupIntent(getIntent());

        audioPermissionLauncher = registerForActivityResult(
            new ActivityResultContracts.RequestPermission(),
            granted -> {
                PermissionRequest pending = pendingAudioPermissionRequest;
                pendingAudioPermissionRequest = null;
                if (pending == null) return;
                if (granted) {
                    pending.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    pending.deny();
                }
            }
        );

        super.onCreate(savedInstanceState);

        // Chống chụp/quay màn hình ở tầng hệ điều hành Android (FLAG_SECURE).
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);

        // Chỉ xin quyền RECORD_AUDIO khi người học bấm nút micro trong bài (không xin lúc mở app).
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    boolean wantsAudio = false;
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                            wantsAudio = true;
                            break;
                        }
                    }
                    if (!wantsAudio) {
                        super.onPermissionRequest(request);
                        return;
                    }
                    if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                        == PackageManager.PERMISSION_GRANTED) {
                        runOnUiThread(() -> request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }));
                        return;
                    }
                    if (pendingAudioPermissionRequest != null) {
                        pendingAudioPermissionRequest.deny();
                    }
                    pendingAudioPermissionRequest = request;
                    runOnUiThread(() -> audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO));
                }
            });
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureLookupIntent(intent);
    }

    private void captureLookupIntent(Intent intent) {
        if (intent == null) return;
        String q = intent.getStringExtra(ProcessTextActivity.EXTRA_LOOKUP_QUERY);
        String lang = intent.getStringExtra(ProcessTextActivity.EXTRA_LOOKUP_LANG);
        if (q != null && !q.trim().isEmpty()) {
            YubaoQuickLookupPlugin.setPendingInitialLookup(q, lang);
        }
    }
}
