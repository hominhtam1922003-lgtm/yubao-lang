# YUBAO LANG — GHI CHÚ BÀN GIAO CHO PHIÊN LÀM VIỆC TIẾP THEO (15/12/2026)

> **LUẬT CỨNG REPO (xem `AGENTS.md`)**: Máy phát triển reset ổ `C:` sau mỗi phiên. Mọi file đã làm xong (code, content, audio, asset tốn quota API) **BẮT BUỘC hoàn tất và đẩy thẳng lên GitHub / Cloudflare R2 ngay trong cùng phiên** — cấm tuyệt đối để lại trong `staging/` (`.gitignore`) chờ phiên sau.
> **Bảo mật**: Không ghi plaintext key (`SPEECHIFY_API_KEY(S)`, R2 token, Gemini key...) vào repo/file/git (luật cứng YL-134 & `qa:secrets`).

---

## 1. Trạng thái hoàn tất 100% Audio Tiếng Trung (Speechify `simba-3.5` / `nanxu`)

- **ĐÃ XONG 100% TOÀN KHO TIẾNG TRUNG (`6.025 / 6.025` mục duy nhất PASS, `9.261` file MP3 ZH, `19.104` MP3 toàn kho)** — đã nạp thẳng vào `public/audio/` theo 7 đợt nguyên tử (Lô 1: 4 đợt · Lô 2: 3 đợt), qua sạch 15/15 cổng QA + `audioBlockGates` (`31/31`) + `tab2LiveReaudit12Gates` (`22/22`) + `npm run build` + `ops:verify-dist`:
  - **Lô 1 (Từ vựng + Câu ví dụ — `3.796/3.796` PASS)**: `9cdb2760`, `6644750a`, `57da576e`, `3bf12dae`, `f5da9f37` (`docs/reports/speechify-zh-lo1-report.md`).
  - **Lô 2 (Bài đọc dài/đoạn, Radio, Hội thoại, Roleplay, Mẫu câu, Ngữ pháp, Bài tập, Foundation/Onboarding — `2.229/2.229` PASS)**: `908ce6fe` (Đợt 1/3), `ba07213c` (Đợt 2/3), và commit chốt Đợt 3/3 (`docs/reports/speechify-zh-lo2-report.md`).
- **Tổng ký tự Speechify đã dùng**: `68.414` ký tự trên tổ hợp 3 key Free (~`930.000` ký tự còn dư trong tháng).

---

## 2. Việc cần làm tiếp để đưa 100% giọng tiếng Trung mới lên Live

1. **Bấm Push origin trong GitHub Desktop** để đẩy toàn bộ các commit Lô 2 + báo cáo lên `origin/main` (100% `9.261` MP3 tiếng Trung đã an toàn trên git).
2. **Upload toàn bộ `public/audio/` tiếng Trung mới (`9.261` MP3) lên Cloudflare R2 bucket `yubao-audio`** (`https://pub-f60deff3353b453b89413d9d226392b1.r2.dev`) với `Cache-Control: public, max-age=31536000, immutable` (cần đăng nhập `wrangler` hoặc nạp `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` qua env).
3. **Cắt cache client sang giọng mới**:
   - Nâng `SW_AUDIO_CACHE_NAME` từ `yubao-lang-audio-v5` → `yubao-lang-audio-v6` (`src/config/releaseVersion.ts`, `public/sw.js`, `src/services/audioBlockGates.test.ts`).
   - Tăng `RELEASE_NUM` (`17 -> 18`), chạy full CI, commit & push để `yubao.online` + `yubao-lang-mirror.pages.dev` tự xả cache giọng cũ và tải giọng Speechify `nanxu` mới 100%.
