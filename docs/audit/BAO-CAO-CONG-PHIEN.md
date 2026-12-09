# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:32 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, bàn giao & ma trận cổng Lượt 12 của Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Đăng nhập Di động

| Kênh | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **RUN `#48311341714` (`321f3f54`) ĐỎ Ở BƯỚC `#16` — ĐÃ BẮT ĐÚNG GỐC & VÁ TẠI LOCAL** | Log/Annotation GitHub Actions (`#step:16:69`, `#annotation_116486622893`) + tái lập local (`wave1EngineGuards.test.ts:159`): `AssertionError: expected '80f8f0fecafa9b73' to be '7aae380b8d5a30fd'` ở test `YL-001 (CI drift guard)` do commit `ea1f929f`/`fad81a03` của **Tab C** sửa `content/stage-{1..4}/words.json` nhưng chưa chạy `npm run prereq:generate`. **Đã sửa:** chạy `npm run prereq:generate` (`checksum = 7aae380b8d5a30fd`, `prereq:check` PASS, `qa:profile` PASS, `wave1EngineGuards` PASS) + cắm `npm run prereq:check` ngay đầu `.github/workflows/deploy-pages.yml`. *(Run `#48312495888` tại `3c1f3aeb` chưa có commit vá này sẽ vẫn đỏ ở Bước `#16` → chờ User bấm **Push origin** để CI chạy XANH.)* |
| **Live chính (`https://yubao.online`)** | **ĐANG Ở `yubao-lang-v12:2638d6e` (chưa đẩy `321f3f54` / `42a845c7` do CI gãy Bước `#16`)** | `https://yubao.online/release-meta.json`: `releaseId = yubao-lang-v12:2638d6e`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `/privacy/` HTTP `200`. Sẽ tiến lên bản mới (gồm `42a845c7`, `55452cd1`, `6d739b97`, `2f294fb7`, `fad81a03`) ngay sau khi Push commit vá `prereq-map.json`. |
| **Đăng nhập Google di động (`390×844` trên live `yubao.online`)** | **PHÁT HIỆN GỐC THẬT `HTTP 403 PERMISSION_DENIED` TỪ GOOGLE CLOUD API KEY** | Mở `https://yubao.online/` tại viewport `390×844`, chọn hồ sơ Người lớn, mở `AuthModal`: `"Chưa cấu hình khóa Firebase"` **biến mất 100%**. Tick đồng ý & bấm **`Tiếp tục với Google`** → chưa tới `accounts.google.com`, kẹt tại `https://baobao-b23ad.firebaseapp.com/__/auth/handler` hiện **`The requested action is invalid.`** (console: `"Unable to verify that the app domain is authorized"` tại `handler.js:220`). **Đo đối chiếu trực tiếp `identitytoolkit/v3/relyingparty/getProjectConfig`:** `Referer: https://yubao.online/` → **`HTTP 200 OK`**, nhưng `Referer: https://baobao-b23ad.firebaseapp.com/` → **`HTTP 403 PERMISSION_DENIED`** (`ACCESS_DENIED`, `service: identitytoolkit.googleapis.com`) và `Referer: https://yubao-lang-mirror.pages.dev/` → **`HTTP 403 PERMISSION_DENIED`**. **Kết luận:** dù đẩy `42a845c7` (`signInWithRedirect`) lên live thì handler vẫn nằm trên `baobao-b23ad.firebaseapp.com` và vẫn bị `403` tới khi User thêm **`https://baobao-b23ad.firebaseapp.com/*`** (và `https://yubao-lang-mirror.pages.dev/*`) vào **Google Cloud Console → APIs & Services → Credentials → Browser API Key → Website / HTTP Referrer restrictions**! |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **GIỮ NGUYÊN SYNC #5 (`v4`, `554e0c8f`) — CHỜ LIVE TIẾN LÊN ĐỂ ĐỒNG BỘ TIẾP** | Do live chính chưa tiến qua `2638d6e`, bản gương Sync #5 (`v4`, `qa:mirror` PASS 100%, `0` sai lệch 9/9 trường) vẫn khớp bản chính hiện hành; sẽ đồng bộ lại + chạy `qa:mirror --strict-sha` ngay sau khi CI xanh và live lên bản mới. |
| **Cổng Toàn Repo & Gói Lượt 12 (`HEAD`)** | **14/14 CỔNG QA + `tsc=0` + `qa:regression 176/176` (`100%`) + `54/54` TEST LƯỢT 12 PASS** | Đã xác minh trên `HEAD`: `tsc --noEmit = 0`, `prereq:check = 0`, `qa:content/audio/readings/strokes/regression/profile/secrets/xss/assets/anonymity/fonts/twa/domain-tls` = **14/14 PASS**; gói test mới Lượt 12 (`wave12ProductionWiringProbe` 8/8, `dt2018AdaptiveIpaGuard` 3/3, `googleAuthMobileRedirect` 3/3, `authModalEmailSmsE2e` 3/3, `uatPinyinToggleInstant` 4/4, `yl143ToneContourOverlayUi` 5/5, `yl142ToneBreakdownUi` 5/5, `yl144FeatureFlagGate` 2/2, `yl135_140_141ComplianceEngine` 3/3, `yl042ThreeLayerProgress` 5/5, `yl011NoPenaltyUi` 4/4, `yl154RetentionWaveformDrillsUi` 3/3, `blockKReleaseGates` 6/6) = **13/13 file · 54/54 test PASS**. |

---

## 1. Chi tiết xử lý 3 việc Đợt tiếp

1. **Trực Run CI `#48311341714` (`321f3f54`) — Nguyên nhân gốc nguyên văn & Bản sửa mở khoá:**
   - **Bước gãy nguyên văn:** `build` → Step `#16` (`Run exhaustive warehouse & engine scan tests sequentially (YL-001/002/004, Deep Audit, DT2-040)`), `#step:16:69` (`Process completed with exit code 1.`), `#annotation_116486622893`:
     - `src/services/wave1EngineGuards.test.ts:159` — `YL-001 (CI drift guard): content/prereq-map.json khớp 100% curriculum + lessons + words (3 tầng ZH + EN + JA) & là DAG hợp lệ`
     - `AssertionError: expected '80f8f0fecafa9b73' to be '7aae380b8d5a30fd'`
   - **Chủ sở hữu gốc:** **Tab C** (`ea1f929f` `YL-016` đổi `w-073 在` sang `topicId: 5` & 14 từ `level: 1`, `fad81a03` `UAT-BUG-002` sửa `content/stage-1..4/words.json`, quên chạy `npm run prereq:generate`).
   - **Hành động của Tab K:** chạy `npm run prereq:generate` đồng bộ tệp sinh máy `content/prereq-map.json` (`80f8f0fecafa9b73 → 7aae380b8d5a30fd`, `prereq:check` PASS, `qa:profile` PASS, `wave1EngineGuards` PASS), cắm `npm run prereq:check` lên đầu `.github/workflows/deploy-pages.yml` để chặn lệch ngay từ giây thứ 2, và ghi rõ bàn giao cho Tab C tại `docs/audit/trang-thai/TAB-K.md`.
2. **Kiểm luồng đăng nhập Google trên live thật (`https://yubao.online`, viewport `390×844`):**
   - Xác nhận `"Chưa cấu hình khóa Firebase"` đã biến mất 100%, nhưng bấm **`Tiếp tục với Google`** bị kẹt ở `https://baobao-b23ad.firebaseapp.com/__/auth/handler` hiện **`The requested action is invalid.`** (không tới được `accounts.google.com`).
   - Bằng chứng đo mạng trực tiếp: `identitytoolkit/v3/relyingparty/getProjectConfig` trả **`HTTP 200`** khi `Referer: https://yubao.online/`, nhưng trả **`HTTP 403 PERMISSION_DENIED`** khi `Referer: https://baobao-b23ad.firebaseapp.com/` hoặc `https://yubao-lang-mirror.pages.dev/`.
   - **Hướng dẫn 1 bước cho User (bắt buộc để mở khoá đăng nhập Google cả trên desktop lẫn di động sau khi deploy `42a845c7`):** vào **Google Cloud Console → APIs & Services → Credentials → chọn Browser API Key của `baobao-b23ad` → Website restrictions**, thêm 2 dòng:
     - `https://baobao-b23ad.firebaseapp.com/*`
     - `https://yubao-lang-mirror.pages.dev/*`
     *(Giữ nguyên `https://yubao.online/*`.)*
3. **Chốt gói sẵn sàng Nghiệm thu Lượt 12 (`docs/audit/trang-thai/TAB-K.md` Mục 2):**
   - Đã đối chiếu đầy đủ với cây `HEAD` (`1f85089e`, gồm `6d739b97` `YL-143` UI, `2f294fb7` `YL-154(c)` `8.161/8.161` waveform peaks, `42a845c7`/`55452cd1` Auth, `fad81a03` `UAT-BUG-002`, `f636929a`/`321f3f54` Probe `8/8`): bổ sung bảng **Khối 2 (`3` mã `RÚT V2`: `YL-144`, `YL-147`, `DT2-012`)**, `MỚI-12A/12B`, `googleAuthMobileRedirect.test.ts`, `authModalEmailSmsE2e.test.ts`, `yl143ToneContourOverlayUi.test.ts`, `extract-waveform-peaks.mjs --verify`, và chạy xác minh xanh **100%** toàn bộ 14 cổng QA + `54/54` test Lượt 12.
