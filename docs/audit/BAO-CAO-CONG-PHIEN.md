# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 18:25 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md`):** `238` dòng · `133 ĐÃ ĐÓNG` · `9 ĐÃ RÚT` · `58 CHỜ NGHIỆM THU` · `1 ĐANG LÀM` · `37 CHƯA LÀM`
- **Cây local vs `origin/main`:** `origin/main` đang ở `7c85db91`; cây local đã đi trước với toàn bộ các bản vá mở chặn CI + tính năng mới (chờ User bấm **Push origin**).

---

## 1. Tổng kết 5 lượt `K-1 → K-5`

| Lượt | Hạng mục | Kết quả | Commit SHA | Bằng chứng đo thực tế |
|---|---|---|---|---|
| **K-1** | Theo dõi GitHub Actions Deploy & sửa đúng bước gãy | **XONG PHẦN KHỐI K — KẸT 3 LỖI TS TAB A + CHƯA PUSH** | `bdf76b43` | Run `#48288980529` (`7c85db91`) & `#48286660666` (`e03b6cd8`) trên `origin/main` đều gãy bước #7 `qa:strokes` (`778/780`, thiếu `玉.json`/`玲.json`). `bdf76b43` đã vá đủ 2 file nét (`1.590`), profile, `authService.ts:1102`, 4 ô `lessons.json`, `slow-manifest.json:752`, `yl153FreeProductionUi.test.ts:67`, `releaseOpsGates.test.ts:505`, `AppShell.ts`. Hiện `tsc --noEmit` còn đúng **3 lỗi TS của Tab A** (`nearSynonymEngine.ts:275` & `yl156CloudBackupAndQueue.test.ts:112, 223`); **0 lỗi TS Khối K**. |
| **K-2** | Đồng bộ gương Cloudflare Pages + verify parity + cập nhật `RUNBOOK-FAILOVER.md` | **ĐẠT (PASS)** | `330d672e`, `d4050933` | Gương `https://yubao-lang-mirror.pages.dev` đã đồng bộ lần 2 lên `e54f997` (snapshot `https://9ada6b65.yubao-lang-mirror.pages.dev`, upload tăng dần `73/19.573` tệp trong `2,88s`), `verify-live-deploy` **PASS** (`attempt 3/4`, `words.json=404`, `.ybc`/`strokes`/`audio`=200, `1.590` strokes, `17.837` MP3). Nhật ký đồng bộ đã ghi vào `docs/audit/RUNBOOK-FAILOVER.md`. |
| **K-3** | Hoàn tất `YL-120` (auto-renew + TLS + secrets/rules) & lập checklist phát hành | **ĐẠT** | `d4050933` | Lập trọn bộ `docs/audit/CHECKLIST-PHAT-HANH.md`: `yubao.online` đăng ký tại **iNET (`inet.vn`)**, `client transfer prohibited`, hết hạn `2027-11-30` (còn `356,04` ngày); HTTPS `YR1` hết hạn `2027-02-28` (còn `81,08` ngày); `qa:secrets` `0` trên `222` file; `firestore.rules` khóa chặt `backup_v3` `<= 524.288` ký tự + default-deny; `public/_headers` + `404.html` chuẩn. Ghi rõ mục **auto-renew iNET** cần User kiểm thủ công trên cổng `inet.vn` (RDAP/Cloudflare API không đọc được công tắc thanh toán của iNET). |
| **K-4** | Kéo mã kiểm vào/ra tiếp theo theo `BANG-UU-TIEN.md` (**`YL-020`**) | **CHỜ NGHIỆM THU** | `b2dd2b79` *(+ fix `.d.mts`)* | Cắm `auditLangCourseCore()` vào `scripts/content-qa-gates.mjs` → chạy cứng trong CI `npm run qa:content`: quét `100%` `englishCourse.ts` (`16` unit, `192` từ) + `japaneseCourse.ts` (`16` unit, `169` từ) gồm từ vựng/IPA/reading, `33` patterns, `33` story questions, `33` radio roleplays, đối chiếu `manifest.json` audio và thống kê giao nhau với `stage/words.json`. Test gieo 6 lỗi tại `src/services/yl020CourseCoreQaGate.test.ts` PASS (`2/2`), `qa:content` PASS. |
| **K-5** | Tổng rà toàn bộ cổng trên cây đã gộp + trạng thái sẵn sàng Store | **HOÀN TẤT** | *(commit báo cáo này)* | **15/15** cổng QA & dist PASS `exit=0`; **6/6** file test Khối K (**`41/41`** test) PASS. |

---

## 2. Kết quả toàn bộ cổng kiểm định cuối phiên

| Cổng / Lệnh | Kết quả | Số đo thực tế |
|---|---|---|
| `npm run prereq:check` | **PASS** | `checksum=80f8f0fecafa9b73` |
| `npm run qa:content` *(gồm `YL-020`)* | **PASS** | `0` ratchetFailures, `0` lỗi kho lõi `course.ts` (`361` từ, `33` patterns, `33` story Q, `33` roleplays), `0` `ageBandErrors`, `0` `exerciseErrors` |
| `npm run qa:audio` | **PASS** | `17.837` MP3, `0` broken/orphan/stale/speed violations, `100%` ZH/EN/JA |
| `npm run qa:readings` | **PASS** | `0` vi phạm toàn bộ cổng pinyin/IPA/Hiragana/đa âm/dịch |
| `npm run qa:strokes` & `qa:strokes:dist` | **PASS** | `1.590` files, `729/729` ZH, `448/448` trackWords, `780/780` trackAll, `223/223` radicals, `13/13` HTTP |
| `npm run qa:regression` | **PASS** | `119/119` mã ĐÃ ĐÓNG (`100%`, `0` missing) |
| `npm run qa:profile` | **PASS** | `0` sai lệch (`17.837` MP3, `1.590` strokes, `51` JSON, `4.324` từ) |
| `npm run qa:secrets` | **PASS** | `0` khóa/bí mật hardcode |
| `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape |
| `npm run qa:assets` & `qa:assets:dist` | **PASS** | `4/4` icon, `0` mồ côi, đủ OG/Twitter/apple-touch-icon |
| `npm run qa:anonymity` | **PASS** | k-anonymity `>= 10`, `0` rò rỉ PII |
| `npm run qa:domain-tls` | **PASS** | `yubao.online` còn `356,04` ngày (`2027-11-30`), HTTPS còn `81,08` ngày (`2027-02-28`) |
| `npm run ops:verify-dist` | **PASS** | `ok: true` (`51` `.ybc`, `1.590` strokes, `17.837` MP3, `3` manifest) |
| Toàn bộ 6 file test Khối K | **PASS (`41/41`)** | `blockKReleaseGates` (6), `releaseOpsGates` (9), `securityWave3Gates` (5), `wave4BlockKGates` (3), `groupARegressionGates` (16), `yl020CourseCoreQaGate` (2) |
| `npx tsc --noEmit` & `npm run build` | **FAIL (3 lỗi Tab A)** | **0 lỗi Khối K**; còn đúng 3 lỗi TS của Tab A: `src/services/nearSynonymEngine.ts:275` (`hanViet` không có trên `WordItem`) và `src/services/yl156CloudBackupAndQueue.test.ts:112, 223` (`"meaning"` không thuộc `CardFacet`, `isStandalone` thừa trên input) |

---

## 3. Trạng thái Deploy / Live / Gương / Sẵn sàng Store

| Kênh | Trạng thái | Tóm tắt bằng chứng & Điểm chặn còn lại |
|---|---|---|
| **Deploy CI (`yubao.online`)** | **CHỜ 3 DÒNG TS TAB A + PUSH ORIGIN** | Đã sửa toàn bộ lỗi bước #7 (`qa:strokes`) và các lỗi test cũ ở `bdf76b43`. Chỉ còn 3 lỗi TS ở `nearSynonymEngine.ts` + `yl156CloudBackupAndQueue.test.ts` (Tab A) và bấm **Push origin**. |
| **Live chính (`https://yubao.online`)** | Đang chạy ổn định bản `374328e` | Sẽ tự động lên khớp `HEAD` ngay khi CI Deploy xanh. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **SẴN SÀNG LIVE (`e54f997` / `9ada6b65`)** | `verify-live-deploy` PASS, mở học thật Bài 1 `1/12 → 2/12` đạt `0` lỗi console, runbook chuyển DNS 1 bước + failback hoàn chỉnh. |
| **Sẵn sàng Web / PWA công khai** | **GẦN ĐẠT — chờ nghiệm thu lượt 9 + Push** | Đã bổ sung `DeleteAccountModal` (`YL-096`), `PrivacyScreen` (`YL-141`), `ParentGateModal` (`YL-140`), `CHECKLIST-PHAT-HANH.md`, `RUNBOOK-FAILOVER.md`; còn: điền thông tin chủ thể thật thay `[CẦN USER ĐIỀN]` trong chính sách riêng tư, kiểm auto-renew trên `inet.vn`, và bump `SW_AUDIO_CACHE_NAME` `v3→v4` sau khi Gaia duyệt `YL-048`. |
| **Sẵn sàng Google Play & Apple App Store** | **NO-GO (CHƯA NỘP ĐƯỢC)** | Theo `docs/audit/CHECKLIST-NOP-STORE.md`: chưa dựng lớp bọc TWA/Capacitor (`assetlinks.json`), chưa xuất bộ ảnh Store (`icon 1024`, `feature 1024×500`, 6 screenshots), chưa có **Sign in with Apple** (bắt buộc cho App Store khi có Google Sign-In), chưa mở tài khoản developer (`\$25` Google / `\$99/năm` Apple). |
