# YUBAO LANG — TRẠNG THÁI PHÁT HÀNH v20 (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên**.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEYS`, `R2_*`, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Đã hoàn tất v19 → v20 (Giáo trình 1→2→3 · ASR · Từ điển Trung–Việt 6.331 từ · 100% ZH + 100% EN Speechify + R2)

- **Sửa triệt để giáo trình & bài tập cả 3 ngôn ngữ (`1c7296a8`)**:
  - Bậc học nghiêm ngặt **1 chữ đơn → 2 chữ → 3 chữ → câu ngắn** (bỏ `GREETING_OPENERS` chèn ngang bài 1 ZH, sắp xếp EN/JA theo độ phức tạp tăng dần).
  - **0% lọt từ chưa học** ở ghép cặp (`match-pairs`), nghe chọn, xếp thẻ, điền khuyết, đọc nhanh (giới thiệu 100% `focusWords` trước ghép cặp; bỏ `ZH_STAGE1_BASIC_CHARS` đặc cách Hán tự).
  - Dời toàn bộ bài xếp Hán tự / nghe-chọn / ghép câu / điền khuyết / dịch câu sang **Chặng 2+** (Chặng 1 chỉ học từ đơn, ghép cặp đúng từ đã học, đọc theo mẫu).
  - Ẩn dòng gợi ý `Nghĩa:` lộ đáp án trên bài điền khuyết (`cloze-blank`, `pattern-cloze`) trước khi người học chọn.
- **Sửa bộ chấm âm cục bộ & Micro (`1c7296a8`)**:
  - Tự tải trước model ASR cục bộ ngay khi vào bài học (không đợi tới câu nói mới hiện 96%).
  - Thêm timeout cứng cho tải script / fetch / createModel Vosk để diệt treo 96%, sửa tranh chấp mic Chrome desktop (`recorder.start()` vs Web Speech), bảo toàn tuyệt đối cổng quyền riêng tư trẻ em `DT2-007`.
- **Nâng cấp "Tra từ" thành Từ điển Trung–Việt đầy đủ (`#/dictionary`)**:
  - `public/data/zh-dictionary.json`: **`6.331` từ** (`1.587` từ giáo trình tuyển chọn + `4.744` từ HSK 1–6 / 3.0 + `10.848` ký tự Hán-Việt/Pinyin), tra 4 chiều (Hán tự / Pinyin / Hán-Việt / Nghĩa Việt), phát âm chuẩn/chậm Speechify, Bóc thanh điệu, luyện viết nét HanziWriter, bộ thủ, cảnh báo giả hữu, sổ tay từ đã lưu.
- **100% Audio Tiếng Trung Speechify `simba-3.5` / `nanxu` (`14.226` MP3 ZH, `10.493` entry `zh/manifest.json` 1:1)**:
  - Wave 2A (`d825fab4`): Đại tu **`1.513/1.513`** clip lỗi (toàn bộ `382` từ 1 chữ tốc độ `-20%` + bộ cắt khoảng lặng an toàn bảo toàn thanh 3, `128` clip bị cắt cụt, `1.003` từ/câu đọc quá nhanh) + sửa `DT2-013` & `YL-045` + đẩy R2.
  - Wave 2B–2D (`74cdd716`, `b8c7a3e5`, `7ccc6cd7`): Sinh đủ **`354`** âm tiết đơn Chặng 1–4 (*Bóc thanh điệu*) + **`100% (6.331 / 6.331)`** từ điển Trung–Việt, đẩy toàn bộ lên R2 `yubao-audio`.
- **100% Audio Tiếng Anh Speechify `simba-3.5` / `bwyneth` (`Erica`, `en-US`, giọng nữ sáng rõ chuẩn e-learning)**:
  - 4 đợt nguyên tử (`d8e8dd07`, `20d19756`, `566216cd`, `f11fb9f2`): **`4.664 / 4.664`** MP3 EN (`0` lỗi, `-18.0 dBFS`, kiểm mẫu Whisper khớp từng câu), đẩy 100% lên R2 `yubao-audio` (`89.12 MB`, `32/32` live CDN byte-parity OK).
- **Phá triệt để cache trình duyệt (`v20` / `audio-v8`)**:
  - Toàn bộ URL R2 gắn `?v=v8` (`AUDIO_ASSET_VER = 'v8'`, `SW_AUDIO_CACHE_NAME = 'yubao-lang-audio-v8'`, `RELEASE_NUM = 20`) trong `src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts` — ép 100% máy học nhận giọng mới đồng nhất ngay lập tức.

---

## 2. Việc tiếp theo

1. **Bấm Push origin trong GitHub Desktop** để CI deploy bản `v20` (`audio-v8`) lên live `yubao.online` + `yubao-lang-mirror.pages.dev`.
2. *(Tùy chọn)* Khi muốn thay tiếp giọng Tiếng Nhật (`5.139` MP3), chạy pipeline tương tự `scripts/speechify-en-build.py` → upload R2 → bump `AUDIO_ASSET_VER` (`v8 -> v9`).
