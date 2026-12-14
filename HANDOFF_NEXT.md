# YUBAO LANG — GHI CHÚ BÀN GIAO CHO PHIÊN LÀM VIỆC TIẾP THEO (14/12/2026)

> **Lưu ý bảo mật**: `SPEECHIFY_API_KEY` đã được lưu bền trong **Windows User Environment Variable (`SPEECHIFY_API_KEY`)** — tự tồn tại sau khi khởi động lại máy, **KHÔNG ghi plaintext key vào repo/file/git** (luật cứng YL-134 & `qa:secrets`).
> Kiểm tra nhanh trong PowerShell: `[bool][Environment]::GetEnvironmentVariable('SPEECHIFY_API_KEY','User')` (phải trả `True`).

---

## 1. Trạng thái Git & Live hiện tại

- **Repo**: `C:\Users\Administrator\Documents\GitHub\yubao-lang` (nhánh `main`)
- **Live hiện tại (`origin/main`)**: `114c1831` — CI `#175` XANH 100% (`yubao.online` + `yubao-lang-mirror.pages.dev` + R2 CDN `18.264` MP3 + Worker KV `bbe7f54d`).
- **2 commit local mới trên `main` (CHƯA PUSH — user tự bấm Push origin)**:
  1. `8fe4032d` — Pipeline sinh/kiểm chứng Speechify ZH Lô 1 (`scripts/speechify-zh-lo1-*.mjs/.py`) + báo cáo `docs/reports/speechify-zh-lo1-report.md` + `.gitignore` (`staging/`, `__pycache__/`).
  2. `037d1529` — Vá 4 lỗi UAT thực tế:
     - Chặn từ/mẫu câu bài sau (`没关系`/`对不起` bài 6) lọt vào Chặng 1 Bài 1 (`DuoLessonScreen.ts`, `duoSessionGenerator.ts`).
     - Hiện Pinyin 4 thanh / IPA / Furigana+Romaji ngay mặt trước thẻ Ôn tập Thông minh + nút gạt `Pinyin: Bật/Tắt` & phím `P` (`ReviewScreen.ts`).
     - Chặn & tự lọc sạch ghi chú AI giả (`"Phát âm / Thanh điệu"` / `"Ghi chú sửa phát âm từ Yubao"`) khỏi Phòng Sửa Lỗi + tự vá `audio` từ kho từ vựng thật (`yubaoLiveCallService.ts`, `mistakeBank.ts`, `duoSessionGenerator.ts`, `DuoLessonScreen.ts`).
     - Thêm 10 siêu hit TikTok/Douyin 2024–2026 (`跳楼机`, `大展宏图`, `在加纳共和国离婚`, `悬溺`, `若把你`, `一笑江湖`, `如果爱忘了`, `向云端`, `苹果香`, `就让这大雨全都落下` — tổng 39 bài ZH) và đẩy nhạc hot lên đầu trước nhạc cổ (`zhHotSongsExtra.ts`, `songCatalog.ts`).

---

## 2. Trạng thái Speechify Audio Tiếng Trung — Lô 1 (STAGING)

- **Cấu hình đã chốt (không đổi)**: `model: "simba-3.5"`, `voice_id: "nanxu"`, `language: "zh-CN"`, `MP3 mono 24kHz 64kbps`, `-18.0 dBFS`.
- **Thư mục staging**: `C:\Users\Administrator\Documents\GitHub\yubao-lang\staging\speechify-zh-lo1`
  - Audio MP3 staging: `staging/speechify-zh-lo1/files/` (`4.762` file MP3 = `3.807` normal + `955` slow 0.78×, **`69.92 MB`** / `73.311.416` bytes).
  - Manifest đối chiếu: `staging/speechify-zh-lo1/staging-manifest.json`
  - Kiểm kê đầy đủ: `staging/speechify-zh-lo1/lo1-inventory.json`
  - Báo cáo kiểm định JSON: `staging/speechify-zh-lo1/verification-report.json`
  - Báo cáo Markdown: `docs/reports/speechify-zh-lo1-report.md`
- **Kết quả kiểm chứng Lô 1**:
  - Mẫu số khớp tuyệt đối: **`3.796 / 3.796` mục duy nhất đạt kiểm âm học & định dạng** (`0` lỗi, `117` clip đã cắt bỏ tiếng phụ sau khoảng lặng, đệm đầu TB `98.8ms` / đuôi TB `143.3ms`).
  - Đa âm tự đã ép bằng chữ Hán đồng âm đơn trị (`scripts/tts-reading-overrides.json`): `9` mục (`了`, `只`, `得`, `教`, `长`, `种`, `行`, `干`, `脏`); `0` mục thiếu/mâu thuẫn pinyin.
  - **Lưu ý thực nghiệm `simba-3.5`**: KHÔNG truyền pinyin Latin vào `pronunciations[].alias` (gây méo tiếng thành âm lạ); chỉ dùng chữ Hán đồng âm đơn trị cho đa âm tự dễ lệch.
  - **ASR Whisper 100% (`zh`)**: **CHƯA CHẠY XONG** (đã dừng do quá chậm trên CPU máy này — chưa kết luận đạt ASR).
  - **Hạn mức Speechify tháng này**: đã dùng **`25.287` ký tự** (`25.262` Lô 1 + `25` test hiệu chuẩn) / `333.000` ký tự Free (`simba-3.5`) → **còn khoảng `~307.713` ký tự**.
- **Chưa làm (đang giữ an toàn)**: chưa ghi đè `public/audio/`, chưa upload lên Cloudflare R2 `yubao-audio`.

---

## 3. Việc cần làm tiếp vào ngày mai (theo thứ tự)

1. **Bấm Push origin** để đưa 4 bản vá UAT (`037d1529`) lên live `yubao.online` + `yubao-lang-mirror.pages.dev` (CI chạy ~9 phút).
2. **Nghe duyệt mẫu Lô 1 trong `staging/speechify-zh-lo1/files/audio/`**:
   - Nghe mẫu chữ đơn 1 âm tiết (kiểm tra cắt đầu/đuôi & không tiếng phụ).
   - Nghe 9 đa âm tự đã ép (`了`, `只`, `得`, `教`, `长`, `种`, `行`, `干`, `脏`) và vài câu ví dụ dài.
3. **Sau khi user duyệt đạt Lô 1 — Thay audio & đẩy lên R2**:
   - Copy `staging/speechify-zh-lo1/files/audio/**` ghi đè vào `public/audio/` (chỉ đè đúng 4.762 file ZH Lô 1, giữ nguyên EN/JA/VI và ZH lô sau).
   - Upload các file Lô 1 đã thay lên Cloudflare R2 bucket `yubao-audio` (`https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`) với `Cache-Control: public, max-age=31536000, immutable`.
   - Tăng `SW_AUDIO_CACHE_NAME` lên `yubao-lang-audio-v6` (`src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts`) và bump `RELEASE_NUM` (`17 -> 18`) để mọi thiết bị tự tải giọng Speechify mới thay cache Edge cũ.
   - Chạy đủ CI (`qa:audio`, `qa:readings`, `vitest`, `npm run build`, `ops:verify-dist`) rồi commit & push.
4. **Sinh tiếp Lô 2 tiếng Trung bằng Speechify** (khi sẵn sàng, dùng phần dư `~307.713` ký tự trong tháng):
   - Bài đọc dài (`readings.json`): `96` full + `326` đoạn (`~23.338` ký tự).
   - Radio / `listeningTracks` (`lessons.json`): `336` clip (`~4.179` ký tự).
   - Hội thoại, roleplay, mẫu câu, bài tập (`lessons.json`): `2.229` clip.
   - Chạy cùng nhịp an toàn Free tier (`--workers 2 --interval 1.12`) để không dính HTTP 429.

---

## 4. Đường dẫn công cụ & hạ tầng trên máy

- **Node / npm**: `C:\Program Files\nodejs\node.exe` (`npm.cmd`, `npx.cmd`)
- **Git**: `C:\Users\Administrator\AppData\Local\GitHubDesktop\app-4.0.0\resources\app\git\cmd\git.exe`
- **Python venv (ffmpeg + numpy + faster-whisper)**: `C:\Users\Administrator\.gemini\antigravity\brain\a855f788-16ac-44b4-9d12-2083598a7747\scratch\speechify_venv\Scripts\python.exe`
- **Cloudflare R2 Audio CDN**: bucket `yubao-audio` → `https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`
- **Cloudflare Worker**: `yubao-gemini-proxy` → `https://yubao-gemini-proxy.yubao-app.workers.dev` (deploy bằng `npm.cmd run worker:deploy`, không dùng GitHub Action vì token CI chỉ có quyền Pages).
