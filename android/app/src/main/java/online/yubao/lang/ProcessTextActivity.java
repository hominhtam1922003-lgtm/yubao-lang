package online.yubao.lang;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.Button;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Activity thẻ nổi nhận `ACTION_PROCESS_TEXT` (Android 6.0+ / API 23+):
 * - Người học bôi đen đoạn tiếng Trung / Anh / Nhật ở bất kỳ app nào (Weibo, Chrome, Zalo...) -> chọn "Yubao".
 * - Giải mã ngoại tuyến `zh-dictionary.ybc` (0ms mạng, 100% riêng tư), tách từ dạng chip bấm đổi ngay,
 *   hiện Hán–Việt, Bậc/Chặng, phân tích từng chữ đơn và 3 nút: Nghe / Lưu ôn tập / Mở Yubao.
 */
public class ProcessTextActivity extends AppCompatActivity {
    public static final String PREFS_NAME = "yubao_quick_lookup_prefs";
    public static final String KEY_PENDING_SAVES = "pending_srs_saves_v1";
    public static final String EXTRA_LOOKUP_QUERY = "yubao_lookup_query";
    public static final String EXTRA_LOOKUP_LANG = "yubao_lookup_lang";
    private static final String R2_AUDIO_ORIGIN = "https://pub-f60deff3353b453b89413d9d226392b1.r2.dev";
    private static final String AUDIO_ASSET_VER = "v9";
    private static final int MAX_PROCESS_TEXT_CHARS = 240;
    private static final int MAX_PENDING_SAVES = 200;

    private final ExecutorService bgExecutor = Executors.newSingleThreadExecutor();
    private YubaoVaultDecoder.DictIndex dictIndex;
    private String detectedLang = "zh";
    private List<String> tokens;
    private String activeToken = "";
    private YubaoVaultDecoder.DictEntry activeEntry = null;

    private TextView tvMeta;
    private TextView tvWord;
    private TextView tvPhonetic;
    private TextView tvMeaning;
    private TextView tvCharBreakdown;
    private LinearLayout chipRow;
    private Button btnSave;

    private MediaPlayer mediaPlayer;
    private TextToSpeech tts;
    private boolean ttsReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        supportRequestWindowFeature(Window.FEATURE_NO_TITLE);

        CharSequence selectedCs = null;
        if (getIntent() != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                selectedCs = getIntent().getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
            }
            if (selectedCs == null) {
                selectedCs = getIntent().getCharSequenceExtra(Intent.EXTRA_TEXT);
            }
        }
        String rawText = "";
        if (selectedCs != null) {
            int cap = Math.min(selectedCs.length(), MAX_PROCESS_TEXT_CHARS);
            rawText = selectedCs.subSequence(0, cap).toString().trim();
        }
        if (rawText.isEmpty()) {
            finish();
            return;
        }

        final String safeInput = rawText;
        detectedLang = YubaoVaultDecoder.detectLang(safeInput);
        tokens = Collections.singletonList(safeInput);
        activeToken = safeInput;

        initTts();
        buildUi();
        tvMeta.setText("Đang nạp từ điển ngoại tuyến…");
        tvWord.setText(safeInput);

        bgExecutor.execute(() -> {
            YubaoVaultDecoder.DictIndex loaded = YubaoVaultDecoder.getOrLoadIndex(ProcessTextActivity.this);
            List<String> segs = YubaoVaultDecoder.segmentPassage(safeInput, detectedLang, loaded);
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                dictIndex = loaded;
                tokens = segs.isEmpty() ? Collections.singletonList(safeInput) : segs;
                activeToken = tokens.get(0);
                buildUi();
                selectToken(activeToken);
            });
        });
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    private void buildUi() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(18), dp(16), dp(18), dp(16));
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#FFFFFF"));
        bg.setCornerRadius(dp(20));
        bg.setStroke(dp(1), Color.parseColor("#E2E8F0"));
        card.setBackground(bg);

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        tvMeta = new TextView(this);
        tvMeta.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        tvMeta.setTextColor(Color.parseColor("#0F766E"));
        tvMeta.setTypeface(null, Typeface.BOLD);
        LinearLayout.LayoutParams metaLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        topRow.addView(tvMeta, metaLp);

        Button btnClose = new Button(this);
        btnClose.setText("✕");
        btnClose.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        btnClose.setBackgroundColor(Color.TRANSPARENT);
        btnClose.setTextColor(Color.parseColor("#64748B"));
        btnClose.setMinWidth(dp(36));
        btnClose.setMinHeight(dp(36));
        btnClose.setOnClickListener(v -> finish());
        topRow.addView(btnClose);
        card.addView(topRow);

        tvWord = new TextView(this);
        tvWord.setTextSize(TypedValue.COMPLEX_UNIT_SP, 30);
        tvWord.setTypeface(null, Typeface.BOLD);
        tvWord.setTextColor(Color.parseColor("#0F172A"));
        card.addView(tvWord);

        tvPhonetic = new TextView(this);
        tvPhonetic.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        tvPhonetic.setTextColor(Color.parseColor("#0284C7"));
        tvPhonetic.setTypeface(null, Typeface.BOLD);
        card.addView(tvPhonetic);

        tvMeaning = new TextView(this);
        tvMeaning.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        tvMeaning.setTextColor(Color.parseColor("#1E293B"));
        tvMeaning.setPadding(0, dp(8), 0, dp(6));
        card.addView(tvMeaning);

        tvCharBreakdown = new TextView(this);
        tvCharBreakdown.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        tvCharBreakdown.setTextColor(Color.parseColor("#475569"));
        tvCharBreakdown.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable subBg = new GradientDrawable();
        subBg.setColor(Color.parseColor("#F1F5F9"));
        subBg.setCornerRadius(dp(12));
        tvCharBreakdown.setBackground(subBg);
        card.addView(tvCharBreakdown);

        if (tokens.size() > 1) {
            TextView tvChipLbl = new TextView(this);
            tvChipLbl.setText("CÁC TỪ TRONG ĐOẠN ĐÃ CHỌN (" + tokens.size() + ")");
            tvChipLbl.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            tvChipLbl.setTypeface(null, Typeface.BOLD);
            tvChipLbl.setTextColor(Color.parseColor("#64748B"));
            tvChipLbl.setPadding(0, dp(12), 0, dp(6));
            card.addView(tvChipLbl);

            HorizontalScrollView hsv = new HorizontalScrollView(this);
            hsv.setHorizontalScrollBarEnabled(false);
            chipRow = new LinearLayout(this);
            chipRow.setOrientation(LinearLayout.HORIZONTAL);
            hsv.addView(chipRow);
            card.addView(hsv);
        }

        LinearLayout actionRow = new LinearLayout(this);
        actionRow.setOrientation(LinearLayout.HORIZONTAL);
        actionRow.setPadding(0, dp(14), 0, 0);

        Button btnListen = makeActionButton("Nghe", "#0284C7", "#FFFFFF");
        btnListen.setOnClickListener(v -> speakActiveTerm());

        btnSave = makeActionButton("+ Lưu", "#059669", "#FFFFFF");
        btnSave.setOnClickListener(v -> saveActiveTermToQueue());

        Button btnOpen = makeActionButton("Mở Yubao", "#E2E8F0", "#0F172A");
        btnOpen.setOnClickListener(v -> openMainAppForActiveTerm());

        LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(0, dp(42), 1f);
        bLp.setMargins(dp(3), 0, dp(3), 0);
        actionRow.addView(btnListen, bLp);
        actionRow.addView(btnSave, bLp);
        actionRow.addView(btnOpen, bLp);
        card.addView(actionRow);

        ScrollView scroll = new ScrollView(this);
        scroll.addView(card);
        setContentView(scroll);

        if (getWindow() != null) {
            getWindow().setLayout(
                (int) (getResources().getDisplayMetrics().widthPixels * 0.92),
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            getWindow().setGravity(Gravity.CENTER);
        }
    }

    private Button makeActionButton(String label, String bgHex, String fgHex) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        b.setTextColor(Color.parseColor(fgHex));
        b.setTypeface(null, Typeface.BOLD);
        GradientDrawable d = new GradientDrawable();
        d.setColor(Color.parseColor(bgHex));
        d.setCornerRadius(dp(12));
        b.setBackground(d);
        return b;
    }

    private void selectToken(String token) {
        activeToken = token;
        activeEntry = dictIndex != null ? dictIndex.byHanzi.get(token) : null;
        btnSave.setEnabled(true);
        btnSave.setText("+ Lưu");

        if (activeEntry != null) {
            String hv = activeEntry.hanViet.isEmpty() ? "" : " · Hán–Việt: " + activeEntry.hanViet;
            tvMeta.setText(activeEntry.levelLabel + hv);
            tvWord.setText(activeEntry.hanzi);
            tvPhonetic.setText(activeEntry.pinyin);
            tvMeaning.setText(activeEntry.meaningVi);
        } else {
            tvMeta.setText("zh".equals(detectedLang) ? "Phân tích ký tự · Yubao" : "Tra nhanh · " + detectedLang.toUpperCase(Locale.ROOT));
            tvWord.setText(token);
            tvPhonetic.setText(buildCharPinyin(token));
            tvMeaning.setText(buildCharFallbackMeaning(token));
        }

        String breakdown = buildCharBreakdownLine(token);
        if (breakdown.isEmpty()) {
            tvCharBreakdown.setVisibility(TextView.GONE);
        } else {
            tvCharBreakdown.setVisibility(TextView.VISIBLE);
            tvCharBreakdown.setText(breakdown);
        }
        rebuildChips();
    }

    private String buildCharPinyin(String token) {
        if (dictIndex == null || !"zh".equals(detectedLang)) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < token.length(); i++) {
            String ch = String.valueOf(token.charAt(i));
            String[] row = dictIndex.chars.get(ch);
            if (row != null && !row[1].isEmpty()) {
                if (sb.length() > 0) sb.append(' ');
                sb.append(row[1]);
            }
        }
        return sb.toString();
    }

    private String buildCharFallbackMeaning(String token) {
        if ("zh".equals(detectedLang)) {
            return "Từ mở rộng ngoài lõi 6.331 từ — bấm Mở Yubao để tra sâu hơn.";
        }
        return "Bấm Nghe để luyện phát âm hoặc Lưu vào sổ ôn tập FSRS.";
    }

    private String buildCharBreakdownLine(String token) {
        if (dictIndex == null || !"zh".equals(detectedLang)) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < token.length(); i++) {
            char c = token.charAt(i);
            if (c < 0x4E00 || c > 0x9FFF) continue;
            String ch = String.valueOf(c);
            YubaoVaultDecoder.DictEntry single = dictIndex.byHanzi.get(ch);
            String[] row = dictIndex.chars.get(ch);
            String hv = single != null && !single.hanViet.isEmpty()
                ? single.hanViet
                : (row != null ? row[0].toUpperCase(Locale.ROOT) : "");
            String vi = single != null ? single.meaningVi : "";
            if (sb.length() > 0) sb.append(" · ");
            sb.append(ch);
            if (!hv.isEmpty()) sb.append(" [").append(hv).append("]");
            if (!vi.isEmpty()) sb.append(" ").append(vi);
        }
        return sb.toString();
    }

    private void rebuildChips() {
        if (chipRow == null) return;
        chipRow.removeAllViews();
        for (String tok : tokens) {
            boolean isSelected = tok.equals(activeToken);
            Button chip = new Button(this);
            chip.setText(tok);
            chip.setAllCaps(false);
            chip.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
            chip.setTextColor(Color.parseColor(isSelected ? "#0F766E" : "#1E293B"));
            chip.setTypeface(null, Typeface.BOLD);
            chip.setPadding(dp(12), dp(4), dp(12), dp(4));
            chip.setMinHeight(dp(34));
            chip.setMinWidth(0);
            GradientDrawable cd = new GradientDrawable();
            cd.setColor(Color.parseColor(isSelected ? "#CCFBF1" : "#F1F5F9"));
            cd.setCornerRadius(dp(18));
            cd.setStroke(dp(1), Color.parseColor(isSelected ? "#0D9488" : "#CBD5E1"));
            chip.setBackground(cd);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            lp.setMargins(0, 0, dp(6), 0);
            chip.setOnClickListener(v -> selectToken(tok));
            chipRow.addView(chip, lp);
        }
    }

    private void initTts() {
        tts = new TextToSpeech(getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS) {
                ttsReady = true;
            }
        });
    }

    private void releaseMediaPlayer() {
        if (mediaPlayer != null) {
            try {
                mediaPlayer.stop();
                mediaPlayer.release();
            } catch (Exception ignored) {
                // ignore
            }
            mediaPlayer = null;
        }
    }

    private void speakActiveTerm() {
        releaseMediaPlayer();
        if (activeEntry != null && !activeEntry.audio.isEmpty()) {
            String cleanRel = activeEntry.audio.replaceFirst("^/+", "");
            boolean safeAudioPath =
                cleanRel.startsWith("audio/") &&
                !cleanRel.contains("..") &&
                !cleanRel.contains("://") &&
                !cleanRel.contains("\\");
            if (safeAudioPath) {
                String url = R2_AUDIO_ORIGIN + "/" + cleanRel + "?v=" + AUDIO_ASSET_VER;
                try {
                    MediaPlayer mp = new MediaPlayer();
                    mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                    );
                    mp.setDataSource(url);
                    mp.setOnPreparedListener(MediaPlayer::start);
                    mp.setOnErrorListener((m, w, e) -> {
                        speakWithDeviceTts(activeToken);
                        return true;
                    });
                    mp.prepareAsync();
                    mediaPlayer = mp;
                    return;
                } catch (Exception ignored) {
                    // fallback TTS
                }
            }
        }
        speakWithDeviceTts(activeToken);
    }

    private void speakWithDeviceTts(String text) {
        if (!ttsReady || tts == null || text == null || text.isEmpty()) return;
        Locale loc = "ja".equals(detectedLang)
            ? Locale.JAPANESE
            : "en".equals(detectedLang) ? Locale.US : Locale.SIMPLIFIED_CHINESE;
        tts.setLanguage(loc);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "yubao-pt-tts");
    }

    private void saveActiveTermToQueue() {
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PENDING_SAVES, "[]");
            JSONArray prev = new JSONArray(raw);
            JSONArray arr = new JSONArray();
            int start = Math.max(0, prev.length() - (MAX_PENDING_SAVES - 1));
            for (int i = start; i < prev.length(); i++) {
                JSONObject item = prev.optJSONObject(i);
                if (item == null) continue;
                if (activeToken.equals(item.optString("term", "")) && detectedLang.equals(item.optString("lang", ""))) {
                    continue;
                }
                arr.put(item);
            }
            JSONObject obj = new JSONObject();
            obj.put("term", activeToken);
            obj.put("lang", detectedLang);
            obj.put("phonetic", activeEntry != null ? activeEntry.pinyin : tvPhonetic.getText().toString());
            obj.put("meaningVi", activeEntry != null ? activeEntry.meaningVi : tvMeaning.getText().toString());
            obj.put("audio", activeEntry != null ? activeEntry.audio : "");
            obj.put("savedAt", String.valueOf(System.currentTimeMillis()));
            arr.put(obj);
            prefs.edit().putString(KEY_PENDING_SAVES, arr.toString()).apply();
            btnSave.setEnabled(false);
            btnSave.setText("Đã lưu");
            Toast.makeText(this, "Đã lưu vào sổ ôn tập Yubao", Toast.LENGTH_SHORT).show();
        } catch (Exception ignored) {
            Toast.makeText(this, "Không lưu được từ này", Toast.LENGTH_SHORT).show();
        }
    }

    private void openMainAppForActiveTerm() {
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra(EXTRA_LOOKUP_QUERY, activeToken);
        intent.putExtra(EXTRA_LOOKUP_LANG, detectedLang);
        startActivity(intent);
        finish();
    }

    @Override
    protected void onDestroy() {
        bgExecutor.shutdownNow();
        releaseMediaPlayer();
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
                // ignore
            }
            tts = null;
        }
        super.onDestroy();
    }
}
