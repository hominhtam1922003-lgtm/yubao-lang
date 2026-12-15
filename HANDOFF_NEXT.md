# YUBAO LANG — TRẠNG THÁI PHÁT HÀNH v18 (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên**.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEYS`, `R2_*`, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Đã hoàn tất 100% Audio Tiếng Trung + Đẩy Cloudflare R2 + Cắt Cache v18

- **100% kho tiếng Trung Speechify `simba-3.5` / `nanxu` (`6.025 / 6.025` mục PASS, `9.261` MP3 ZH / `19.104` MP3 toàn kho)**:
  - Lô 1 (`3.796/3.796` PASS): `9cdb2760`, `6644750a`, `57da576e`, `3bf12dae`, `f5da9f37` (`docs/reports/speechify-zh-lo1-report.md`).
  - Lô 2 (`2.229/2.229` PASS): `908ce6fe`, `ba07213c`, `a9c1c046` (`docs/reports/speechify-zh-lo2-report.md`).
  - Tổng ký tự Speechify đã dùng: `68.414` ký tự trên tổ hợp 3 key Free (~`930.000` ký tự còn dư trong tháng).
- **Cloudflare R2 `yubao-audio` (`https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`)**:
  - Đã upload **100% `9.261 / 9.261` MP3 tiếng Trung** (`204.97 MB`, `0` lỗi, `Cache-Control: public, max-age=31536000, immutable`) qua `scripts/upload-zh-audio-r2.py`.
  - Xác minh trực tiếp live CDN HEAD check: **`10/10` khớp byte-parity 100%**.
- **Cắt cache client sang giọng mới (`v18`)**:
  - Đã nâng `SW_AUDIO_CACHE_NAME` `yubao-lang-audio-v5 -> yubao-lang-audio-v6` và `RELEASE_NUM` `17 -> 18` (`20261215-v18`) trong `src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts`.

---

## 2. Việc tiếp theo

1. **Bấm Push origin trong GitHub Desktop** để CI deploy bản `v18` (`audio-v6`) lên live `yubao.online` + `yubao-lang-mirror.pages.dev` (mọi máy học sẽ tự xả cache giọng Edge cũ và tải giọng Speechify `nanxu` mới từ R2).
2. *(Tùy chọn)* Khi muốn thay tiếp giọng Tiếng Anh (`4.664` MP3) hoặc Tiếng Nhật (`5.139` MP3), áp dụng cùng pipeline chia đợt + upload R2 + bump `SW_AUDIO_CACHE_NAME`.
