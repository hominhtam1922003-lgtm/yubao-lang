# YUBAO LANG — GHI CHÚ BÀN GIAO CHO PHIÊN LÀM VIỆC TIẾP THEO (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên** — cấm tuyệt đối để lại trong `staging/` (`.gitignore`) chờ phiên sau.
> **Lưu ý bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEY`, R2 token, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Trạng thái Git & Live hiện tại

- **Repo**: `C:\Users\Administrator\Documents\GitHub\yubao-lang` (nhánh `main`, đã push đủ lên `origin/main` tới `e428a7ed`).
- **Đã lên live (`origin/main`)**:
  - `8fe4032d` — Pipeline sinh/kiểm chứng Speechify ZH Lô 1 (`scripts/speechify-zh-lo1-*.mjs/.py`) + báo cáo `docs/reports/speechify-zh-lo1-report.md`.
  - `037d1529` — 4 bản vá UAT thực tế (chặn từ bài sau lọt Chặng 1 Bài 1, hiện Pinyin trong Ôn tập Thông minh, lọc ghi chú AI giả + vá audio Phòng Sửa Lỗi, thêm 10 hit TikTok/Douyin ZH).
  - `48081d68` & `e428a7ed` — Thay `sleep` bằng `vi.waitFor` trong 2 test (`yl141PrivacyDecree13`, `yl154RetentionWaveformDrillsUi`).
- **Sự cố 15/12/2026**: `4.762` MP3 Speechify ZH Lô 1 sinh hôm 14/12 nằm trong `staging/speechify-zh-lo1/` (bị `.gitignore` bỏ qua và chưa đẩy lên R2) đã mất khi máy reset ổ `C:`. `18.264` MP3 cũ trên R2 và toàn bộ pipeline code + `scripts/tts-reading-overrides.json` vẫn còn nguyên.

---

## 2. Việc cần làm tiếp (phải đẩy thẳng lên R2 & Git ngay khi chạy xong)

1. **Nạp `SPEECHIFY_API_KEY` + dựng lại môi trường chạy (`npm ci`, Python venv `ffmpeg` + `numpy`)**.
2. **Chạy lại Speechify ZH Lô 1 (`scripts/speechify-zh-lo1-build.py` + `verify.py`)** — tốn ~`25.262` ký tự trên ~`307.713` ký tự Free còn lại (cấu hình cố định: `simba-3.5`, `voice_id: "nanxu"`, `zh-CN`, MP3 mono 24kHz 64kbps, `-18.0 dBFS`, dùng `scripts/tts-reading-overrides.json`, không truyền pinyin Latin vào `alias`).
3. **Đẩy thẳng Lô 1 lên Cloudflare R2 `yubao-audio` & cập nhật repo ngay trong cùng phiên** (tuyệt đối không để qua đêm trên ổ `C:`):
   - Ghi đè đúng 4.762 file ZH Lô 1 (hoặc đẩy trước lên R2 `yubao-audio` rồi cắt cache).
   - Upload lên Cloudflare R2 `yubao-audio` với `Cache-Control: public, max-age=31536000, immutable`.
   - Tăng `SW_AUDIO_CACHE_NAME` lên `yubao-lang-audio-v6` (`src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts`) và bump `RELEASE_NUM` (`17 -> 18`).
   - Chạy đủ QA (`qa:secrets`, `qa:audio`, `qa:readings`, `vitest`, `npm run build`, `ops:verify-dist`), commit & **push thẳng lên `origin/main`**.
4. **Sinh tiếp Lô 2 tiếng Trung bằng Speechify** (dùng phần dư ~`282.451` ký tự) — xong từng cụm **upload thẳng lên R2 ngay lập tức**.

---

## 4. Đường dẫn công cụ & hạ tầng trên máy

- **Node / npm**: `C:\Program Files\nodejs\node.exe` (`npm.cmd`, `npx.cmd`)
- **Git**: `C:\Users\Administrator\AppData\Local\GitHubDesktop\app-4.0.0\resources\app\git\cmd\git.exe`
- **Python venv (ffmpeg + numpy + faster-whisper)**: `C:\Users\Administrator\.gemini\antigravity\brain\a855f788-16ac-44b4-9d12-2083598a7747\scratch\speechify_venv\Scripts\python.exe`
- **Cloudflare R2 Audio CDN**: bucket `yubao-audio` → `https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`
- **Cloudflare Worker**: `yubao-gemini-proxy` → `https://yubao-gemini-proxy.yubao-app.workers.dev` (deploy bằng `npm.cmd run worker:deploy`, không dùng GitHub Action vì token CI chỉ có quyền Pages).
