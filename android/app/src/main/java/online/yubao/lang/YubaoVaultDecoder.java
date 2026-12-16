package online.yubao.lang;

import android.content.Context;
import android.content.res.AssetManager;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Bộ giải mã ngoại tuyến `public/data/zh-dictionary.ybc` (tương thích 1:1 với `src/services/contentVault.ts`)
 * và bộ tách từ Longest-Match FMM cho `ProcessTextActivity` (0ms mạng, 100% riêng tư).
 */
public final class YubaoVaultDecoder {
    private static final byte[] MAGIC = new byte[] { 0x59, 0x42, 0x43, 0x31 }; // "YBC1"
    private static final String VAULT_SEED = "yb-atelier-vault-2026-v1";
    private static final String DICT_PATH_KEY = "data/zh-dictionary.json";
    private static final String DICT_ASSET_YBC = "public/data/zh-dictionary.ybc";
    private static final String DICT_ASSET_JSON = "public/data/zh-dictionary.json";

    public static final class DictEntry {
        public final String hanzi;
        public final String traditional;
        public final String pinyin;
        public final String meaningVi;
        public final String hanViet;
        public final String levelLabel;
        public final String audio;

        public DictEntry(
            String hanzi,
            String traditional,
            String pinyin,
            String meaningVi,
            String hanViet,
            String levelLabel,
            String audio
        ) {
            this.hanzi = hanzi;
            this.traditional = traditional;
            this.pinyin = pinyin;
            this.meaningVi = meaningVi;
            this.hanViet = hanViet;
            this.levelLabel = levelLabel;
            this.audio = audio;
        }
    }

    public static final class DictIndex {
        public final Map<String, DictEntry> byHanzi = new HashMap<>();
        public final Map<String, String[]> chars = new HashMap<>();
    }

    private static volatile DictIndex cachedIndex = null;

    private YubaoVaultDecoder() {}

    public static String unsealBytesToJson(String pathKey, byte[] bytes) {
        if (bytes == null || bytes.length <= MAGIC.length) return null;
        for (int i = 0; i < MAGIC.length; i++) {
            if (bytes[i] != MAGIC[i]) return null;
        }
        String normKey = pathKey.replaceFirst("^/+", "").replaceFirst("\\.ybc$", ".json");
        String fullKey = VAULT_SEED + ":" + normKey;
        int kLen = fullKey.length();
        int[] codes = new int[kLen];
        for (int i = 0; i < kLen; i++) {
            codes[i] = fullKey.charAt(i);
        }
        int plainLen = bytes.length - MAGIC.length;
        byte[] plain = new byte[plainLen];
        for (int i = 0; i < plainLen; i++) {
            int c1 = codes[i % kLen];
            int c2 = codes[(i * 7 + 3) % kLen];
            int b = ((c1 ^ ((c2 + i * 31) & 0xff)) + ((i * 13) & 0xff)) & 0xff;
            plain[i] = (byte) ((bytes[MAGIC.length + i] & 0xff) ^ b);
        }
        return new String(plain, StandardCharsets.UTF_8);
    }

    private static byte[] readAssetBytes(AssetManager assets, String assetPath) {
        try (InputStream is = assets.open(assetPath); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (Exception ignored) {
            return null;
        }
    }

    private static String formatCleanLevel(String rawLvl, String rawHsk) {
        String s = (rawHsk != null && !rawHsk.isEmpty()) ? rawHsk.trim() : (rawLvl != null ? rawLvl.trim() : "");
        if (s.isEmpty()) return "Phổ thông";
        if (s.contains("3.0-")) {
            int idx = s.indexOf("3.0-") + 4;
            if (idx < s.length()) return "Bậc " + s.charAt(idx);
        }
        if (s.startsWith("HSK ")) {
            String tail = s.substring(4).trim();
            if (tail.length() == 1 && Character.isDigit(tail.charAt(0))) {
                return "Bậc " + tail;
            }
        }
        return (rawLvl != null && !rawLvl.isEmpty()) ? rawLvl.trim() : s;
    }

    public static synchronized DictIndex getOrLoadIndex(Context context) {
        if (cachedIndex != null) return cachedIndex;
        DictIndex idx = new DictIndex();
        AssetManager assets = context.getApplicationContext().getAssets();
        String jsonText = null;
        byte[] ybcBytes = readAssetBytes(assets, DICT_ASSET_YBC);
        if (ybcBytes != null) {
            jsonText = unsealBytesToJson(DICT_PATH_KEY, ybcBytes);
        }
        if (jsonText == null) {
            byte[] rawJson = readAssetBytes(assets, DICT_ASSET_JSON);
            if (rawJson != null) {
                jsonText = new String(rawJson, StandardCharsets.UTF_8);
            }
        }
        if (jsonText != null) {
            try {
                JSONObject root = new JSONObject(jsonText);
                JSONArray words = root.optJSONArray("words");
                if (words != null) {
                    for (int i = 0; i < words.length(); i++) {
                        JSONObject w = words.optJSONObject(i);
                        if (w == null) continue;
                        String h = w.optString("h", "").trim();
                        if (h.isEmpty()) continue;
                        DictEntry entry = new DictEntry(
                            h,
                            w.optString("t", ""),
                            w.optString("p", ""),
                            w.optString("v", ""),
                            w.optString("hv", ""),
                            formatCleanLevel(w.optString("lvl", ""), w.optString("hsk", "")),
                            w.optString("a", "")
                        );
                        if (!idx.byHanzi.containsKey(h)) idx.byHanzi.put(h, entry);
                        if (!entry.traditional.isEmpty() && !idx.byHanzi.containsKey(entry.traditional)) {
                            idx.byHanzi.put(entry.traditional, entry);
                        }
                    }
                }
                JSONObject charsObj = root.optJSONObject("chars");
                if (charsObj != null) {
                    JSONArray names = charsObj.names();
                    if (names != null) {
                        for (int i = 0; i < names.length(); i++) {
                            String ch = names.optString(i, "");
                            JSONArray arr = charsObj.optJSONArray(ch);
                            if (!ch.isEmpty() && arr != null && arr.length() >= 2) {
                                idx.chars.put(ch, new String[] { arr.optString(0, ""), arr.optString(1, "") });
                            }
                        }
                    }
                }
            } catch (Exception ignored) {
                // Keep partial index if any
            }
        }
        cachedIndex = idx;
        return idx;
    }

    public static String detectLang(String text) {
        if (text == null) return "zh";
        boolean hasKana = false;
        boolean hasHan = false;
        boolean hasLatin = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if ((c >= 0x3040 && c <= 0x30FF)) hasKana = true;
            else if (c >= 0x4E00 && c <= 0x9FFF) hasHan = true;
            else if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) hasLatin = true;
        }
        if (hasKana) return "ja";
        if (hasHan) return "zh";
        if (hasLatin) return "en";
        return "zh";
    }

    public static List<String> segmentPassage(String rawText, String lang, DictIndex idx) {
        LinkedHashSet<String> out = new LinkedHashSet<>();
        if (rawText == null) return new ArrayList<>();
        String clean = rawText.trim();
        if (clean.length() > 120) clean = clean.substring(0, 120);
        if ("en".equals(lang)) {
            String[] parts = clean.replaceAll("[^A-Za-z'\\-]+", " ").trim().split("\\s+");
            for (String p : parts) {
                if (!p.isEmpty() && out.size() < 20) out.add(p);
            }
            return new ArrayList<>(out);
        }

        int n = clean.length();
        int i = 0;
        while (i < n && out.size() < 24) {
            char c = clean.charAt(i);
            boolean isCjk = (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0x3040 && c <= 0x30FF);
            if (!isCjk) {
                i++;
                continue;
            }
            String matched = null;
            int maxLen = Math.min(4, n - i);
            for (int len = maxLen; len >= 2; len--) {
                String slice = clean.substring(i, i + len);
                if (idx != null && idx.byHanzi.containsKey(slice)) {
                    matched = slice;
                    break;
                }
            }
            if (matched != null) {
                out.add(matched);
                i += matched.length();
            } else {
                out.add(String.valueOf(c));
                i++;
            }
        }
        return new ArrayList<>(out);
    }
}
