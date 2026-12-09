# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm đo:** 2026-12-09 17:18 (+07:00)
- **Snapshot cây local đã gộp:** `HEAD = 632d8a27` (sau merge `origin/main` `edccea55` — Gaia lượt 8, `17 ahead / 0 behind origin/main`)
- **Live hiện tại (`https://yubao.online`):** đang phục vụ `374328e` (`yubao-lang-v12:374328e`, `STALE_COMMIT_SHA` so với local vì các commit mới chưa push & còn 2 lỗi chặn của Tab B/C nêu ở Mục 3).

---

## 1. Kết quả chuỗi việc Khối K trong phiên

| Thứ tự | Mã / Hạng mục | Trạng thái | Commit SHA | Tóm tắt thực hiện & Bằng chứng |
|---|---|---|---|---|
| 0 | Merge `origin/main` (Gaia lượt 8) | **HOÀN TẤT** | `e8accb84` | Gộp hai phía `docs/audit/BANG-TRANG-THAI.md` (`132 ĐÃ ĐÓNG`, `9 ĐÃ RÚT`, `0` conflict markers, không đụng file tab khác). |
| 1 | **YL-119** (Cloudflare Pages mirror + Runbook failover) | **KẸT HẠ TẦNG** *(đang giữ `ĐANG LÀM`)* | `6cbf9016` | Đã hoàn thiện `docs/audit/RUNBOOK-FAILOVER.md` (failover 1 bước + failback GitHub Pages theo DNS Cloudflare thực tế `brenna/ashton.ns.cloudflare.com`), `public/404.html` (khóa 404 `.json` trên CF Pages), `public/_headers` (`no-cache` cho `sw.js`/`release-meta.json`/`release-manifest.json`), `scripts/verify-mirror-parity.mjs` (`npm run qa:mirror`), bước deploy gương tự động trong `.github/workflows/deploy-pages.yml` và test `securityWave3Gates.test.ts` (5/5 PASS). **Lý do kẹt:** đã nhận API Token Cloudflare hợp lệ (`active`), chỉ còn thiếu `CLOUDFLARE_ACCOUNT_ID` (token chỉ cấp quyền `Cloudflare Pages: Edit` nên endpoint `/accounts` trả rỗng) để chạy `wrangler pages deploy dist --project-name=yubao-lang-mirror` và đối chiếu gương live. |
| 2 | **YL-117 / `qa:regression`** (khẩn — mở chặn CI deploy) | **HOÀN TẤT — XANH 100%** | `bbd09e24` | Tạo `src/services/groupARegressionGates.test.ts` khóa hành vi thật cho đủ 20 mã nhóm (a) còn thiếu (`YL-060/068/072/074/075/076/077/079/080/081/083/085/086/087/089/092/094/098/115/128`, mã `YL-069` đã phủ bởi `YL-064`). Kết quả: `16/16` test PASS (90ms), `npm run qa:regression` **PASS `119/119` (100%, 0 missing)**. |
| 3 | **YL-056** (trả lại lượt 8 — nối dây purge `>=80%` vào production) | **CHỜ NGHIỆM THU** | `0c9da543` | Nối `runProductionQuotaGuard()` gọi `checkQuotaAndPurgeMediaCaches({ threshold: 0.8 })` vào cả `initStoragePersistenceHooks()` (`src/main.ts:34`, chạy lúc khởi động & sau tương tác đầu) và `onUserSignedInStoragePersist()` (`src/services/authService.ts`), đồng thời gọi khẩn khi `QuotaExceededError` tại `src/services/storageGuard.ts`. Test production hook thật trong `src/services/wave4BlockKGates.test.ts` PASS (`3/3`), giữ nguyên xanh `wave5StorageAndWorksheet.test.ts` (`6/6`) và `yl084QuotaStorage.test.ts` (`3/3`). Đã lật `YL-056` sang `CHỜ NGHIỆM THU`. |
| 4a | **YL-036 / `qa:profile`** (đồng bộ tồn kho sau +17 MP3 mới của Tab C) | **HOÀN TẤT — XANH 100%** | `584ad885` | Chạy `npm run qa:profile:sync` cập nhật `docs/build-profile.json` & `README.md` lên `17.837` MP3 (`zh=8.123`, `en=4.607`, `ja=5.107`), `1.588` strokes → `qa:profile` PASS (0 drift). |
| 4b | **YL-021** (cập nhật fixture mẫu tương thích `DT2-004` `ageBand`) | **HOÀN TẤT — XANH 100%** | `632d8a27` | Bổ sung trường `ageBand` bắt buộc vào fixture kho sạch giả lập trong `src/services/releaseOpsGates.test.ts` sau khi Tab B siết cổng `DT2-004` → `releaseOpsGates.test.ts` PASS (`9/9`). |

---

## 2. Bảng kết quả toàn bộ cổng kiểm định trên cây local (`HEAD = 632d8a27`)

| Cổng / Lệnh | Kết quả | Chi tiết đo thực tế | Thuộc phạm vi |
|---|---|---|---|
| `npm run qa:regression` | **PASS** | `119/119` mã ĐÃ ĐÓNG (100%, 0 missing, 56 file test) | Khối K |
| `npm run qa:profile` | **PASS** | `0` sai lệch (`17.837` MP3, `1.588` strokes, `51` JSON, `4.324` từ) | Khối K |
| `npm run qa:content` | **PASS** | `0` ratchetFailures | Khối K / Nội dung |
| `npm run qa:audio` | **PASS** | `0` broken refs, `0` orphans, `0` stale manifests, 100% ZH, `0` lỗi tốc độ YL-045 | Khối C / K |
| `npm run qa:readings` | **PASS** | `18.104` trường kiểm, `0` vi phạm (DT2-017, YL-028/029/046/048/073, DT2-030..035) | Khối C |
| `npm run qa:secrets` | **PASS** | `0` khóa/bí mật hardcode trên `197` file | Khối K |
| `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape trên `104` file | Khối K |
| `npm run qa:assets` | **PASS** | `4/4` icon có tham chiếu (`0` mồ côi), đủ thẻ OG/Twitter/apple-touch-icon | Khối K |
| `npm run qa:assets:dist` | **PASS** | Bản `dist/` đạt 100% thẻ meta & icon | Khối K |
| `npm run qa:anonymity` | **PASS** | k-anonymity `>= 10`, `0` rò rỉ PII | Khối K |
| `npm run qa:domain-tls` | **PASS** | `yubao.online`: tên miền còn `356,07` ngày (`30/11/2027`), HTTPS còn `81,12` ngày (`YR1`) | Khối K |
| `npm run prereq:check` | **PASS** | `prereq-map.json` khớp 100% (`checksum=80f8f0fecafa9b73`) | Khối A |
| `npx vite build` | **PASS** | Build `dist/` thành công trong `11,52s` | Khối K |
| `npm run ops:verify-dist` | **PASS** | `ok: true` (`51` `.ybc`, `1.588` strokes, `17.837` MP3, `3` manifest) | Khối K |
| Bộ test riêng Khối K (4 file) | **PASS** | `33/33` test PASS (`groupARegressionGates` 16, `releaseOpsGates` 9, `securityWave3Gates` 5, `wave4BlockKGates` 3) | Khối K |
| `npx tsc --noEmit` | **FAIL (2 lỗi)** | **0 lỗi Khối K**; còn 2 lỗi của Tab B (xem Mục 3.1) | **Tab B** |
| `npm run build` | **FAIL** | Dừng ở bước `tsc --noEmit` do 2 lỗi Tab B ở trên (`vite build` riêng PASS) | **Tab B** |
| `npm run qa:strokes` & `qa:strokes:dist` | **FAIL** | `trackAllCoverage = 778/780` (thiếu 2 chữ Hán mới phát sinh ở `content/tracks/`, xem Mục 3.2) | **Tab C** |
| `npm test` (full 56 file Vitest) | **FAIL (2/276)** | **`54/56` file PASS (`274/276` test PASS, `55,94s`)**; chỉ đỏ đúng 2 test do dữ liệu `YL-048` của Tab C (xem Mục 3.2) | **Tab C** |
| `npm run qa:live` (`yubao.online`) | **FAIL (STALE)** | Live đang ở `374328e`, chưa deploy commit mới (các kiểm định SW/manifest/`.ybc`/strokes trên `374328e` đều `200`/`404` chuẩn) | Chờ push + mở chặn B/C |

---

## 3. Các lỗi chặn CI nằm ngoài phạm vi Khối K (không tự sửa, bàn giao đúng chủ)

### 3.1. Chặn `tsc --noEmit` & `npm run build` — bàn giao **Tab B**
1. `src/screens/LangLessonScreen.ts(1195,107)`: `error TS2339: Property 'vocab' does not exist on type 'LangUnit'`.
2. `src/services/yl096DeleteAccountUi.test.ts(73,25)`: `error TS2345`: object truyền vào `setAuthUserForTests` thiếu `phoneNumber: null, photoURL: null` của `AuthUserView`.

### 3.2. Chặn `qa:strokes` & 2 test trong full `npm test` — bàn giao **Tab C** (`YL-048`)
1. `qa:strokes` & `blockKReleaseGates.test.ts:50`: `trackAllCoverage` đạt `778/780` (thiếu file nét JSON cho 2 chữ Hán mới xuất hiện sau đợt Việt/Hán hoá tên riêng Latin trong `content/tracks/`, các ký tự chưa có file trong `public/strokes/`: `玉`, `玲`...).
2. `learnerSimulation300.test.ts:500`: 5 câu mẫu/hội thoại trong `content/stage-1/lessons.json` và `content/stage-3/lessons.json` đã đổi `example` sang `玉宝` / `小玲` nhưng `tiles`/`answer` vẫn giữ `Yubao` / `Linh`:
   - `content/stage-1/lessons.json#t0-nen-tang:dlg4`: `tiles="我是Yubao我很高兴"` != `"我是玉宝我很高兴"`
   - `content/stage-1/lessons.json#p-t2-1`: đáp án `"Yubao"` không nằm trong lựa chọn & ghép `"我叫Yubao"` != `"我叫玉宝"`
   - `content/stage-3/lessons.json#p-t20-2`: ghép `"Yubao加油我们要赢"` != `"玉宝加油我们要赢"`
   - `content/stage-3/lessons.json#p-t23-2`: ghép `"Linh很聪明很耐心"` != `"小玲很聪明很耐心"`

### 3.3. Hạng mục duy nhất chờ User khi quay lại (`YL-119`)
- Gửi `CLOUDFLARE_ACCOUNT_ID` (chuỗi 32 ký tự sau `dash.cloudflare.com/`) để Khối K chạy:
  1. `wrangler pages project create yubao-lang-mirror --production-branch=main`
  2. `wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true`
  3. `npm run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online` + mở bài mẫu kiểm chứng thật, ghi bằng chứng vào `docs/audit/RUNBOOK-FAILOVER.md` và lật `YL-119` sang `CHỜ NGHIỆM THU`.
- Bấm **Push origin** trên GitHub Desktop sau khi Tab B & Tab C xử lý xong 2 mục ở trên để CI deploy live `yubao.online` xanh trọn vẹn.
