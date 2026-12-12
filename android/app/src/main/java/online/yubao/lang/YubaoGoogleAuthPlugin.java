package online.yubao.lang;

import android.app.Activity;
import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

@CapacitorPlugin(name = "YubaoGoogleAuth")
public class YubaoGoogleAuthPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Không tìm thấy Activity hiện tại.", "auth/operation-not-supported-in-this-environment");
            return;
        }

        String webClientId = call.getString("webClientId", "").trim();
        if (webClientId.isEmpty()) {
            int resId = activity.getResources().getIdentifier("default_web_client_id", "string", activity.getPackageName());
            if (resId != 0) {
                webClientId = activity.getString(resId).trim();
            }
        }
        if (webClientId.isEmpty()) {
            call.reject(
                "Thiếu cấu hình Google Web Client ID cho Android Credential Manager.",
                "auth/operation-not-supported-in-this-environment"
            );
            return;
        }

        GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(webClientId)
            .setAutoSelectEnabled(false)
            .build();

        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build();

        CredentialManager credentialManager = CredentialManager.create(activity);
        credentialManager.getCredentialAsync(
            activity,
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(activity),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(@NonNull GetCredentialResponse result) {
                    Credential credential = result.getCredential();
                    if (credential instanceof CustomCredential &&
                        GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                        try {
                            GoogleIdTokenCredential googleCred = GoogleIdTokenCredential.createFrom(credential.getData());
                            JSObject ret = new JSObject();
                            ret.put("idToken", googleCred.getIdToken());
                            call.resolve(ret);
                            return;
                        } catch (Exception parseErr) {
                            call.reject("Không đọc được mã xác thực Google.", "auth/invalid-credential", parseErr);
                            return;
                        }
                    }
                    call.reject("Phản hồi đăng nhập Google không đúng định dạng ID Token.", "auth/invalid-credential");
                }

                @Override
                public void onError(@NonNull GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) {
                        call.reject("Đã huỷ chọn tài khoản Google.", "auth/popup-closed-by-user", e);
                    } else if (e instanceof NoCredentialException) {
                        call.reject(
                            "Thiết bị chưa có tài khoản Google hoặc chưa bật Play Services.",
                            "auth/operation-not-supported-in-this-environment",
                            e
                        );
                    } else {
                        call.reject(e.getMessage() != null ? e.getMessage() : "Đăng nhập Google thất bại.", "auth/internal-error", e);
                    }
                }
            }
        );
    }
}
