# YUBAO LANG — TRẠNG THÁI PHÁT HÀNH v22 (16/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên**.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEYS`, `R2_*`, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Đã hoàn tất v21 → v22 (16/12/2026)

- **Cutover 100% âm thanh dạy học lên Cloudflare R2 (`audio-v9`) + Sao lưu bản cũ lên Google Drive:**
  - Kéo toàn bộ `24.069/24.069` MP3 bản `v8` cũ (`440,39 MB`, `0` lỗi) đóng gói thành `yubao-audio-r2-backup-v8-2026-12-16.tar` và đẩy lên Google Drive thư mục `Yubao-Audio-Backup-R2` (`1GTTSxbnjeIdwrRFQjJTk4GOguZa11sQF`, File ID: `1eyirl1aOCfo47hANvHHfj_vZVsWMeJoc`).
  - Đồng bộ MD5 lên Cloudflare R2 bucket `yubao-audio`: **`18.919/18.919` file mới/đã đổi (`352,04 MB`) upload PASS + `5.150` file trùng khớp giữ nguyên = `24.069/24.069` khớp 100%**, xác minh live CDN `HTTP 200` khớp từng byte (`的`/`我`/`着`).
  - Nâng `RELEASE_NUM = 22`, `AUDIO_ASSET_VER = 'v9'` trong `src/config/releaseVersion.ts` và `public/sw.js` (`yubao-lang-v22`, `yubao-lang-audio-v9`).
- **Phòng Nghe Bài Khóa & Trình Phát Karaoke 3 Dòng (`5691542a2`):**
  - `src/services/listeningRoomService.ts` + `src/components/KaraokeListeningRoom.ts` + Media Session tập trung trong `src/services/audioPlayer.ts`, gắn vào `StoriesScreen`, `RadioScreen`, `LangStoriesScreen`, `LangRadioScreen` cho cả 3 ngôn ngữ ZH/EN/JA (3 chế độ Nghe liền / Nghe – nhại / Chỉ tiếng đích, tốc độ, lặp câu, yêu thích, hẹn giờ ngủ, đếm phút nghe hôm nay).
- **Tra từ bôi đen & chạm từ toàn app + Android Native `ACTION_PROCESS_TEXT` + Quy chuẩn iOS App Store:**
  - `src/services/dictionaryLookupService.ts` + `src/components/QuickLookupSheet.ts` + `src/services/nativeQuickLookup.ts`.
  - Android Capacitor 7 Java: `ProcessTextActivity.java`, `YubaoVaultDecoder.java` (giải mã offline `zh-dictionary.ybc`), `YubaoMediaService.java` (`FOREGROUND_SERVICE_MEDIA_PLAYBACK`), `YubaoQuickLookupPlugin.java`.
  - Quy chuẩn vượt kiểm định Apple App Store & kiến trúc iOS Action Extension / `AVAudioSession`: `docs/ops/MOBILE-ANDROID-IOS-SPEC.md`.

---

## 2. Việc tiếp theo

1. **Bấm Push origin trong GitHub Desktop** để CI tự động deploy bản `v22` (`audio-v9` + Karaoke + QuickLookup) lên live `yubao.online`.
2. Sau khi workflow `Deploy Yubao Lang to GitHub Pages` xanh, mở `https://yubao.online/#/stories` và `#/dictionary` (Hard Reload `Ctrl+Shift+R`) xác nhận live nhận `audio-v9` và Phòng Nghe Karaoke.
