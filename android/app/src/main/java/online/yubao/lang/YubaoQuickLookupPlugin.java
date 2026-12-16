package online.yubao.lang;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Cầu nối Capacitor cho Tra từ toàn hệ thống (`ProcessTextActivity`) và Phòng nghe phát nền (`YubaoMediaService`).
 */
@CapacitorPlugin(name = "YubaoQuickLookup")
public class YubaoQuickLookupPlugin extends Plugin {
    private static volatile YubaoQuickLookupPlugin activeInstance = null;
    private static volatile String pendingInitialQuery = null;
    private static volatile String pendingInitialLang = "zh";

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    public static void setPendingInitialLookup(String query, String lang) {
        if (query != null && !query.trim().isEmpty()) {
            String cleanQ = query.trim();
            String cleanLang = (lang != null && !lang.trim().isEmpty()) ? lang.trim() : "zh";
            pendingInitialQuery = cleanQ;
            pendingInitialLang = cleanLang;
            YubaoQuickLookupPlugin inst = activeInstance;
            if (inst != null) {
                JSObject payload = new JSObject();
                payload.put("query", cleanQ);
                payload.put("lang", cleanLang);
                inst.notifyListeners("lookupIntent", payload, true);
            }
        }
    }

    @PluginMethod
    public void drainPendingSaves(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        JSArray out = new JSArray();
        if (ctx != null) {
            SharedPreferences prefs = ctx.getSharedPreferences(ProcessTextActivity.PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(ProcessTextActivity.KEY_PENDING_SAVES, "[]");
            try {
                JSONArray arr = new JSONArray(raw);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item != null) out.put(item);
                }
                if (arr.length() > 0) {
                    prefs.edit().putString(ProcessTextActivity.KEY_PENDING_SAVES, "[]").apply();
                }
            } catch (Exception ignored) {
                prefs.edit().putString(ProcessTextActivity.KEY_PENDING_SAVES, "[]").apply();
            }
        }
        ret.put("items", out);
        call.resolve(ret);
    }

    @PluginMethod
    public void consumeInitialLookup(PluginCall call) {
        JSObject ret = new JSObject();
        String q = pendingInitialQuery;
        String lang = pendingInitialLang;
        pendingInitialQuery = null;
        if (q != null) {
            ret.put("query", q);
            ret.put("lang", lang);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void startMediaService(PluginCall call) {
        Context ctx = getContext();
        if (ctx != null) {
            Intent intent = new Intent(ctx, YubaoMediaService.class);
            intent.setAction(YubaoMediaService.ACTION_START);
            intent.putExtra(YubaoMediaService.EXTRA_TITLE, call.getString("title", "Yubao Lang · Phòng Nghe"));
            intent.putExtra(YubaoMediaService.EXTRA_SUBTITLE, call.getString("subtitle", "Đang phát bài khóa"));
            try {
                ContextCompat.startForegroundService(ctx, intent);
            } catch (Exception ignored) {
                // Tránh crash nếu Android 12+ chặn startForeground từ background
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void stopMediaService(PluginCall call) {
        Context ctx = getContext();
        if (ctx != null) {
            Intent intent = new Intent(ctx, YubaoMediaService.class);
            intent.setAction(YubaoMediaService.ACTION_STOP);
            try {
                ctx.startService(intent);
            } catch (Exception ignored) {
                // ignore
            }
        }
        call.resolve();
    }
}
