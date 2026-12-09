# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 22:05 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Chẩn đoán chi tiết & lịch sử run ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.
- **Chế độ phiên:** **KHÔNG hối push** — chỉ commit cục bộ và chờ hiệu lệnh **"đẩy"** thống nhất.

---

## 0. PHÁN QUYẾT TRƯỚC PUSH TRÊN CÂY LOCAL MỚI NHẤT (`HEAD = cf98421e` + bản vá Tab K phiên này)

> **PHÁN QUYẾT: `CHƯA SẴN SÀNG`** *(Lý do duy nhất: **0 cổng đỏ về kỹ thuật** — toàn bộ `13/13` cổng CI, `tsc=0`, `30/30` test đăng nhập/UI/CI, `exerciseAnswerIntegrityAudit` và `mirror parity` đều **XANH 100%**, nhưng trên cây làm việc local vẫn còn **10 tệp sửa đăng nhập Google/SMS của Tab B chưa commit** (`AuthModal.ts`, `main.ts`, `router.ts`, `ProfileScreen.ts`, `appBootstrap.ts`, `authModalEmailSmsE2e.test.ts`, `moi12bFriendlyUiCopy.test.ts`, `yl141PrivacyDecree13.test.ts`, `authModalErrorsAndRedirectFlowUi.test.ts`, `TAB-B.md`). Ngay khi **Tab B** commit xong 10 tệp đã chạy xanh này để `git status` sạch, cây đạt **`CÂY SẴN SÀNG PUSH`** tức thì!)*

### Bảng kết quả từng cổng đo thực tế trên cây ứng viên local

| # | Cổng / Bộ kiểm | Kết quả | Số đo thực tế |
|---:|---|---|---|
| 1 | `npx tsc --noEmit` | **PASS** | `exit = 0` (`0` lỗi TypeScript trên toàn bộ mã nguồn gồm cả các tệp auth mới của Tab A & Tab B) |
| 2 | `npm run prereq:check` | **PASS** | `1,3s` (`checksum = 7732f399f118e479`, 0 drift) |
| 3 | `npm run qa:content` | **PASS** | `2,3s` (4-Gate Content Dictionary QA) |
| 4 | `npm run qa:readings` | **PASS** | `2,6s` (Content Readings & Polyphone Gate) |
| 5 | `npm run qa:audio` | **PASS** | `4,7s` (`17.837` MP3 + manifest) |
| 6 | `npm run qa:strokes` | **PASS** | `1,4s` (`1.590` file nét, 0 lệch) |
| 7 | `npm run qa:regression` *(YL-117)* | **PASS** | `1,1s` — **`176/176` mã ĐÃ ĐÓNG = `100%`** (`131` tệp test, `missingCount = 0`) |
| 8 | `npm run qa:profile` *(YL-036)* | **PASS** | `1,2s` — sai lệch `0` (`17.837` MP3, `1.590` strokes, `4.324` từ) |
| 9 | `npm run qa:secrets` *(YL-134)* | **PASS** | `1,1s` (`0` key hardcode) |
| 10 | `npm run qa:xss` *(YL-136)* | **PASS** | `1,1s` (`0` sink chưa escape) |
| 11 | `npm run qa:assets` *(DT2-047)* | **PASS** | `1,1s` (`6/6` icon có tham chiếu, `0` mồ côi) |
| 12 | `npm run qa:anonymity` *(YL-137)* | **PASS** | `1,4s` (`k >= 10`, `0` rò rỉ PII) |
| 13 | `npm run qa:fonts` *(YL-111)* | **PASS** | `1,7s` (CJK subset & glyph coverage) |
| 14 | `npm run qa:display-toggles` *(cổng nối dây mở rộng)* | **PASS** | `12,86s` — **`14/14` test PASS** trên 3 tệp (`displayToggleWiringGate` `7/7` gồm lớp `(a)/(b)/(c)`, `uatPinyinToggleInstant` `4/4`, `listenTapAndAllKindsPhoneticToggle` `3/3`) |
| 15 | Bộ test mục tiêu mới (Tab A + B + K) | **PASS** | `9,25s` — **`7/7` tệp, `30/30` test PASS** (`blockKReleaseGates` `7/7` gồm guard `deploy-pages.yml` mới, `d8d9ExplainAndVocabTapUi` `2/2`, `authLiveDiagnostics` `4/4`, `authModalErrorsAndRedirectFlowUi` `5/5`, `authModalEmailSmsE2e`, `moi12bFriendlyUiCopy`, `yl141PrivacyDecree13`) + `exerciseAnswerIntegrityAudit` (Layer-2 `25.029` câu) **PASS** |
| 16 | Live & Mirror Check (`verify-live-deploy` + `verify-mirror-parity`) | **PASS** | Live `https://yubao.online` đã ở **`b24e094f`** (`RUN #48328901836` — **4 run xanh liên tiếp**, `verify-live-deploy` PASS `attempt 1/1`); gương `yubao-lang-mirror.pages.dev` (Sync #8 `403c94b`) đạt `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)** |
| 17 | Độ sạch cây làm việc (`git status`) | **CHỜ TAB B COMMIT** | Còn **10 tệp của Tab B chưa commit** (toàn bộ test của 10 tệp này đã PASS ở dòng #1 & #15) |

---

## 1. Tóm Tắt Chẩn Đoán `8bafe5ce` (Commit Tài Liệu Gãy Lần 2) & Cách Xử Lý Dứt Điểm

- **Bước gãy nguyên văn:** `RUN #48324399293` (`job = 148375486953`) PASS `#1–#17`, gãy **Bước `#18`** (`53s`) tại **`src/services/d8d9ExplainAndVocabTapUi.test.ts:139:85` — `AssertionError: expected null not to be null`**.
- **Nguyên nhân kép:** (1) test `D8` có xác suất flake ~50% khi `qGuard=0` trúng đáp án đúng rồi `qGuard=1` gặp câu không có `[data-duo-opt]` nên thoát sớm; (2) workflow `deploy-pages.yml` không phân luồng thay đổi `docs/**`, buộc commit tài liệu phải chạy lại ~3 phút Vitest DOM/engine dù `src/`/`content/` không đổi 1 byte.
- **Xử lý dứt điểm (đã cài & khoá bằng test tự động):**
  1. Vá gốc flake tại `6ca67c33` (`d8d9ExplainAndVocabTapUi.test.ts:107-178`, **5/5 lượt liên tiếp `2/2` PASS**) + `cancel-in-progress: false` chống huỷ ngang `deploy`.
  2. Bổ sung bước phân luồng `id: changes` (fail-closed `APP_CHANGED="true"`, `fetch-depth: 10`) trong `.github/workflows/deploy-pages.yml`: push chỉ sửa `docs/**` hoặc `*.md` gốc sẽ bỏ qua 5 bước Vitest nặng (`#17–#21`), **vẫn chạy đủ** các cổng tĩnh/tài liệu/bảo mật (`#5–#16`) + `build` + `ops:verify-dist` + `deploy` (giữ `release-meta.json` luôn khớp `HEAD` cho `YL-040`/`monitor-live.yml`). Khoá chống hồi quy bằng test #7 trong `src/services/blockKReleaseGates.test.ts` (**7/7 PASS**).

---

## 2. Trình Tự Phút Push (Chờ Hiệu Lệnh "Đẩy" — Không Push Lẻ Tẻ)

1. **Đóng băng cây local trước khi đẩy:**
   - Tab B commit nốt 10 tệp sửa đăng nhập đã chạy xanh; kiểm `git status --short` trả **rỗng (`0` tệp chưa commit)**.
   - Mọi tab dừng ghi/commit mới vào repo; chờ hiệu lệnh **"đẩy"** từ Gaia/User.
2. **Đẩy một lần duy nhất:**
   - User bấm **Push origin** **đúng 1 lần** trong GitHub Desktop.
   - **Tuyệt đối không tab nào push thêm** trong suốt ~4–5 phút CI chạy để chỉ có **1 run duy nhất** chạy trọn mạch (đã có `cancel-in-progress: false` bảo vệ bổ sung).
3. **Tab K trực run tới kết quả cuối:**
   - Theo dõi run CI của `origin/main HEAD` qua đủ `JOB build` (25 bước) và `JOB deploy` (`Deploy to GitHub Pages` + `Post-deploy live verification`).
   - Nếu đỏ: dừng ngay, trích nguyên văn bước gãy + log + chỉ định đúng tab chủ (không tuyên bố cây cuối).
4. **Xác nhận Live + Đồng bộ Gương Sync #9:**
   - Chạy `node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha <HEAD> --retries 4 --delay-ms 3000` → bắt buộc **PASS (`0` issues)**.
   - Build & đẩy gương Cloudflare Pages (`yubao-lang-mirror`, Sync #9) + chạy `node scripts/verify-mirror-parity.mjs --primary https://yubao.online --mirror https://yubao-lang-mirror.pages.dev` (cả bản chuẩn lẫn `--strict-sha`) và ghi vào `docs/audit/RUNBOOK-FAILOVER.md`.
5. **Tuyên bố cây cuối Lượt 12:**
   - Ghi chính thức **`CÂY CUỐI LƯỢT 12 = <hash>`** vào `docs/audit/BAO-CAO-CONG-PHIEN.md` kèm kết quả từng cổng để Gaia tiến hành nghiệm thu.
