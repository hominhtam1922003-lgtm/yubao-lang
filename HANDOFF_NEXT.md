# YUBAO LANG — TRẠNG THÁI PHÁT HÀNH v21 (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên**.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEYS`, `R2_*`, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Đã hoàn tất v20 → v21 (Yubao Calm Studio · Đại tu toàn diện UI/UX, 4 thiết bị & Từ điển 100% nghĩa Việt)

- **Wave A — Từ điển Trung–Việt 100% nghĩa tiếng Việt (`65668e9e`)**:
  - `public/data/zh-dictionary.json`: **`6.331 / 6.331`** từ có đầy đủ nghĩa tiếng Việt chuẩn qua `ph0ngp/CVDICT` + bộ xếp hạng nghĩa chính đa âm (`alt: [{ p, v }]` cho các cách đọc phụ) + **`6.331 / 6.331`** audio Speechify `nanxu` trên R2 (`421.23 MB` / 10 GB Free Tier).
- **Wave B — Yubao Calm Studio Shell + Lưới thích ứng 4 thiết bị (`acfbf9b6`)**:
  - Đại tu `AppShell.ts`, `LearningPathScreen.ts`, `LangPathScreen.ts`, `app.css`, `index.html`, `OnboardingScreen.ts`:
    - Nền mặc định sứ trắng `#F7F9FA` dịu mắt + sidebar trắng `#FFFFFF` sắc nét (4 mục chính + thẻ Hồ sơ ở đáy).
    - Gỡ sạch toàn bộ rác gây rối: Nhiệm vụ hàng ngày, Cửa hàng Ngọc, Gói Luyện Tuần, XP Boost, Bảng xếp hạng khỏi sidebar, 8 chấm đổi nền, thanh công cụ phụ mobile, Rương Ngọc, bảng Phân tích điểm yếu thừa trên Lộ trình; ẩn mặc định nút nổi AI (`showFloatingAiOrb: false`).
    - Chuẩn hoá 4 tầng bố cục thích ứng (`<720px` Điện thoại 5-tab đáy + `100dvh`; `720–959px` iPad dọc 76px Navigation Rail; `960–1179px` iPad ngang 216px; `1180–1535px` Laptop 236px; `>=1536px` PC 2K 252px + lưới 3 cột).
- **Wave C — Hợp nhất Hub Từ điển/Pinyin/Hán tự & Hồ sơ 3 tab sạch (`1a0c17a8`)**:
  - Thêm thanh Hub thống nhất (`src/components/HubNav.ts`): **Từ điển (6.331) | Pinyin & Thanh điệu | Hán Tự & Bộ Thủ** (ZH) và **Bảng Kana | Kanji & Chia động từ** (JA); hiển thị cách đọc đa âm `alt` trong `DictionaryScreen.ts`.
  - Đại tu `ProfileScreen.ts` thành đúng **3 tab** (`Tổng quan` mặc định kèm thẻ **Nhịp học 7 ngày T2–CN** thay Bảng xếp hạng | `Học tập & Giao diện` | `Gia đình & Hệ thống` thu gọn chẩn đoán kỹ thuật & Vùng nguy hiểm).
- **Wave D — Làm lại Ôn tập, Kiểm tra năng lực, Hub Nghe & Đọc & SongLab 2 cột (`b77b0f41`)**:
  - `ReviewScreen.ts`: Hub chung với Kiểm tra, 2 chế độ (`Lật thẻ nhanh` 3 nút `Quên / Ngập ngừng / Nhớ chắc` + `Ôn phản xạ` trắc nghiệm chấm thẳng FSRS), sửa chế độ nghe rảnh tay chờ đọc xong thật.
  - `MockTestScreen.ts`: 2 chế độ (`Ôn kiểm tra bài đã học` 5p vs `Thi vượt Chặng 1–4` 8p), thanh nhảy nhanh câu `1..N`, nút 1 chạm `"Luyện ngay X câu vừa sai →"`.
  - Hợp nhất `StoriesScreen`, `RadioScreen`, `LangStoriesScreen`, `LangRadioScreen` và `SongLabScreen` dưới Hub **Nghe & Đọc**.
  - `SongLabScreen.ts`: Rạp hát lời song ngữ 2 cột kiểu Apple Music Sing × Migaku (cột trái YouTube cố định + lặp câu + tốc độ + thẻ tra từ nhanh & lưu SRS; cột phải lời Karaoke song ngữ to rõ; bỏ sạch máy gõ nhịp BPM, đếm ngược shadowing giật cục, tab Coach 4 bước và form BYO rườm rà).
- **Wave E — Cổng CI 100% xanh + Bản phát hành `v21`**:
  - Toàn bộ 15 cổng `qa:*` PASS (`0` lỗi), 190/190 file Vitest PASS, `tsc --noEmit` 0 lỗi, `npm run build` + `ops:verify-dist` (`yubao-lang-v21`) + `qa:strokes:dist` PASS, kiểm ảnh thực tế trên Chrome headless.

---

## 2. Việc tiếp theo

1. **Bấm Push origin trong GitHub Desktop** để CI tự động deploy bản `v21` lên live `yubao.online` + `yubao-lang-mirror.pages.dev`.
2. *(Tùy chọn)* Khi muốn thay tiếp giọng Tiếng Nhật (`5.139` MP3), chạy pipeline tương tự `scripts/speechify-en-build.py` → upload R2 → bump `AUDIO_ASSET_VER` (`v8 -> v9`).
