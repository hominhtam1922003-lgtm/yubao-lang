# YUBAO LANG — GHI CHÚ BÀN GIAO CHO PHIÊN LÀM VIỆC TIẾP THEO (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên** — cấm tuyệt đối để lại trong `staging/` (`.gitignore`) chờ phiên sau.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEY(S)`, R2 token, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Trạng thái hoàn tất Lô 1 (Speechify ZH `simba-3.5` / `nanxu`)

- **Đã xong 100% Lô 1 (`3.796 / 3.796` mục PASS)** bằng pipeline song song 3 key (`scripts/speechify-zh-lo1-build.py`), chia 4 đợt nguyên tử, đã nạp thẳng vào `public/audio/` và đồng bộ `slow-manifest.json` (`YL-045`):
  - `9cdb2760` — Đợt 1/4 (`0..949`, `950/950` PASS, đã vá `着` & `地`, đã push `origin/main`)
  - `6644750a` — Đợt 2/4 (`950..1899`, `950/950` PASS, `52/52` đa âm tự Whisper `small`)
  - `57da576e` — Đợt 3/4 (`1900..2849`, `950/950` PASS, `54/54` đa âm tự Whisper `small`)
  - `3bf12dae` — Đợt 4/4 (`2850..3795`, `946/946` PASS, `31/31` đa âm tự Whisper `small`)
- **Kho audio toàn hệ thống hiện tại**: `18.827` MP3 (`8.984` ZH · `4.664` EN · `5.139` JA · `40` VI), `14/14` cổng QA tĩnh PASS 100%.
- **Báo cáo chi tiết**: `docs/reports/speechify-zh-lo1-report.md`.

---

## 2. Việc cần làm tiếp

1. **Bấm Push origin trong GitHub Desktop** để đẩy đủ các commit Đợt 2–4 + báo cáo lên `origin/main` (100% MP3 Lô 1 đã nằm trong `public/audio/` trên git).
2. **Đẩy file Lô 1 đã thay lên Cloudflare R2 bucket `yubao-audio` để phát giọng mới lên live** (`https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`):
   - Đăng nhập `wrangler` (hoặc cấp `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` qua env).
   - Upload toàn bộ MP3 đã đổi từ `public/audio/` (gồm `4.762` file Lô 1 + `563` file `slow-*.mp3` mới) lên bucket `yubao-audio` với `Cache-Control: public, max-age=31536000, immutable`.
   - Nâng `SW_AUDIO_CACHE_NAME` lên `yubao-lang-audio-v6` (`src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts`) và bump `RELEASE_NUM` (`17 -> 18`), chạy full CI rồi commit & push.
3. **Sinh tiếp Lô 2 tiếng Trung bằng Speechify** (dùng 3 key song song, quota kết hợp còn ~`974.000` ký tự Free):
   - Bài đọc dài (`readings.json`): `96` full + `326` đoạn (`~23.338` ký tự).
   - Radio / `listeningTracks` (`lessons.json`): `336` clip (`~4.179` ký tự).
   - Hội thoại, roleplay, mẫu câu, bài tập (`lessons.json`): `2.229` clip.
   - Chia từng đợt `~800–950` mục, kiểm âm + kiểm phát âm + sync `YL-045` + nạp `public/audio/` + commit & push ngay sau mỗi đợt theo `AGENTS.md`.
