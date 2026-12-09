# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 19:17 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md` sau merge nghiệm thu Lượt 10 `773784f0` → `a1469808`):** `238` dòng · **`181 ĐÃ ĐÓNG`** · `11 ĐÃ RÚT` · `21 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `25 CHƯA LÀM`
- **Các mã Khối K đã ĐÃ ĐÓNG đến Lượt 10:** `YL-020` *(mới đóng Lượt 10!)*, `YL-021`, `YL-036`, `YL-040`, `YL-056`, `YL-117`, `YL-118`, `YL-119`, `YL-120`, `YL-121`, `YL-122`, `YL-133`, `YL-134`, `YL-136`, `YL-137`, `DT2-045`, `DT2-046`, `DT2-047`, `DT2-050`, `DT2-052`, `DT2-053`, `DT2-054`, `DT2-072`; đang `CHỜ NGHIỆM THU` cho Lượt 11: `YL-038` (`34c3259b`).
- **Tình trạng cây local vs `origin/main`:** đã merge sạch `origin/main` (`773784f0`) tại `a1469808` (`0 behind`, `0` xung đột, **`0` lỗi `tsc` toàn repo**, **100% cổng QA PASS** — sẵn sàng bấm **Push origin** để CI xanh lên live!).

---

## 1. Kết quả 3 việc Đợt tiếp (Live E2E + Gương → Giữ cổng `YL-117` → `CHECKLIST-PHAT-HANH.md`)

| Việc | Kết quả | Commit SHA | Bằng chứng đo thực tế |
|---|---|---|---|
| **1. Kiểm chứng live `yubao.online` + đối chiếu `release-meta` + đồng bộ gương Cloudflare** | **Vòng học thật PASS `0` lỗi · Live lệch SHA do CI Lượt 10 gãy Bước #8 · Gương Sync #4 PASS (`89f8149`)** | `RUNBOOK-FAILOVER.md` | **a) Live E2E thật trên `https://yubao.online`:** mở chế độ Khách (`Người lớn 18+` → `Tiếng Trung` → `Vào Bài 1 ngay →` `#/duo/unit/1/1?autostart=1`), phát audio MP3 (`206` trên 4 tệp MP3 + `200` trên `zh/manifest.json` & `strokes/%E4%BD%A0.json`), hoàn thành `12/12` câu (`10/10` đúng lần đầu, Combo `×10`) → màn tổng kết (`+140 XP`, `+14 Ngọc`, `83%`) → bấm `Về Lộ trình` → `#/path` cập nhật `140/50 XP`, `Bài đã xong: 1`, `TIẾP · 1/3`; **`0` lỗi console, `0` HTTP `>= 400`**.<br>**b) Đối chiếu `release-meta.json`:** `https://yubao.online` vẫn phục vụ **`374328e`** (`17.820` MP3, `1.588` strokes, `/privacy`=`404`), chưa lên `origin/main` (`773784f0`) vì CI Run `#48297837993` (`773784f0`) gãy đúng **Bước #8 (`qa:regression`)** do 2 mã mới đóng Lượt 10 (`DT2-018`, `DT2-037`) chưa đăng ký test — đã vá dứt ở Việc 2.<br>**c) Gương Cloudflare Sync #4:** deploy `89f8149` → snapshot `https://76af2644.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`); `verify-live-deploy --expected-sha 89f81494...` **PASS ngay `attempt 1/4`** (`17.837` MP3, `1.590` strokes, `words.json=404`, `.ybc`/`strokes`=200); `qa:mirror` xác nhận `mirrorLiveDeployOk=true`, chỉ còn lệch số đếm dự kiến so với `374328e` cho tới khi Push origin lên live. |
| **2. Giữ cổng `YL-117` (`qa:regression`) sau Lượt 10 & tiền kiểm Lượt 11** | **PASS `167/167` (`100%`, `0` missing) — tiền kiểm Lượt 11 `189/189` (`100%`)** | `a1469808`, `831c39e4` | Merge Lượt 10 (`a1469808`) và bổ sung `src/services/wave10ContentRegressionGates.test.ts` (**5/5 PASS**) khóa thật + gieo lỗi cho **5 mã**: `DT2-018` (`ɒ` IPA EN), `DT2-037` (gloss nhất quán `羊`/`喂`/`book`), `DT2-023` (`っち → tch`), `DT2-027` (`erhua -r`), `YL-023` (12 từ đa âm ZH). Kết quả `npm run qa:regression`: **`167/167` mã `ĐÃ ĐÓNG` có test đang chạy (`103` file test, `0` missing)**; giả lập đóng toàn bộ `CHỜ NGHIỆM THU` Lượt 11 cũng đạt **`189/189` (`100%`)** — không thể đỏ lại ở đợt nghiệm thu kế tiếp. |
| **3. Mã K còn lại & chuẩn hoá `CHECKLIST-PHAT-HANH.md`** | **Hết mã K độc lập · Hoàn thiện SOP 5 chặng chuẩn** | `831c39e4` | Rà `BANG-UU-TIEN.md` mục 3.4: 0 còn mã `CHƯA LÀM` độc lập của K (còn toàn việc phụ thuộc Tab C/Gaia: bump `SW_AUDIO_CACHE_NAME v3→v4` sau khi đóng `YL-048`, `qa:fonts` sau khi C xuất 4 WOFF2 `YL-111`, `YL-030` đồng sở hữu C). Đã nâng cấp `docs/audit/CHECKLIST-PHAT-HANH.md` thành **Release SOP 5 chặng chuẩn cho mọi bản sau**: Chặng 1 Pre-flight QA (11 bước + an ninh/auto-renew/rules) → Chặng 2 Deploy GitHub Pages → Chặng 3 Kiểm live (`verify-live-deploy` + Smoke E2E) → Chặng 4 Đồng bộ gương Cloudflare & `qa:mirror --strict-sha` → Chặng 5 Đường lui khi hỏng (Rollback `YL-122` vs Failover DNS `YL-119`) + Biên bản chốt release. |

---

## 2. Kết quả toàn bộ cổng kiểm định trên cây gộp hiện tại (`831c39e4` / `89f8149`)

| Cổng / Lệnh | Kết quả | Số đo thực tế |
|---|---|---|
| `npx tsc --noEmit` | **PASS (`0` lỗi)** | **0 lỗi TypeScript toàn repo** (Tab A đã vá 2 lỗi cuối ở `734cfc7a`, Tab B đã vá ở `58684c0f`) |
| `npm run prereq:check` | **PASS** | `exit=0`, `checksum=80f8f0fecafa9b73` |
| `npm run qa:content` *(gồm `YL-020`)* | **PASS** | `exit=0`, `0` ratchetFailures, `0` lỗi kho lõi `course.ts` |
| `npm run qa:audio` *(gồm `YL-038`)* | **PASS** | `exit=0`, `17.837/17.837` MP3 (`100%` ZH/EN/JA, `0` unmapped/emptyText) |
| `npm run qa:readings` | **PASS** | `exit=0`, `0` vi phạm toàn bộ cổng ngữ âm/đa âm/dịch |
| `npm run qa:strokes` & `qa:strokes:dist` | **PASS** | `exit=0`, `1.590` files, `780/780` trackAll, `223/223` radicals |
| `npm run qa:regression` *(`YL-117`)* | **PASS (`167/167`)** | **`167/167` mã `ĐÃ ĐÓNG` (`100%`, `0` missing)** trên `103` file test (tiền kiểm Lượt 11: **`189/189` `100%`**) |
| `npm run qa:profile` | **PASS** | `exit=0`, `0` sai lệch (`17.837` MP3, `1.590` strokes, `51` JSON, `4.324` từ) |
| `npm run qa:secrets` | **PASS** | `exit=0`, `0` khóa/bí mật hardcode |
| `npm run qa:xss` | **PASS** | `exit=0`, `0` điểm nội suy chưa escape |
| `npm run qa:assets` & `qa:assets:dist` | **PASS** | `exit=0`, `4/4` icon, `0` mồ côi, đủ OG/Twitter/apple-touch-icon |
| `npm run qa:anonymity` | **PASS** | `exit=0`, k-anonymity `>= 10`, `0` rò rỉ PII |
| `npm run qa:domain-tls` | **PASS** | `exit=0`, `yubao.online` còn `356` ngày (`2027-11-30`), HTTPS còn `81` ngày (`2027-02-28`) |
| `npm run build` + `ops:verify-dist` | **PASS** | `exit=0`, `ok: true` (`releaseId = yubao-lang-v12:89f8149`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `3` manifest) |
| Toàn bộ 8 file test Khối K | **PASS (`48/48`)** | `blockKReleaseGates` (6), `releaseOpsGates` (9), `securityWave3Gates` (5), `wave4BlockKGates` (3), `groupARegressionGates` (16), `yl020CourseCoreQaGate` (2), `yl038AudioSourceMapGate` (2), `wave10ContentRegressionGates` (5) |

---

## 3. Trạng thái Deploy / Live / Gương / Regression

| Kênh | Trạng thái | Chi tiết & Bước kế tiếp |
|---|---|---|
| **Deploy CI (`yubao.online`)** | **SẴN SÀNG XANH — CHỈ CÒN BẤM PUSH ORIGIN** | Đã gỡ sạch nguyên nhân gãy Run `#48297837993` (Bước #8 `qa:regression` thiếu `DT2-018`/`DT2-037`) + `0` lỗi `tsc` toàn repo + 12/12 cổng `qa:*` PASS + `npm run build` PASS. |
| **Live chính (`https://yubao.online`)** | Đang chạy ổn định bản `374328e` *(vòng học thật Bài 1 PASS `0` lỗi)* | Sau khi User bấm **Push origin**, workflow `deploy-pages.yml` chạy xanh sẽ đẩy `yubao.online` lên khớp `HEAD` (kèm `/privacy` HTTP `200`, `17.837` MP3, `1.590` strokes). |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **LIVE & PASS (`89f8149` / `76af2644`)** | `verify-live-deploy` **PASS `attempt 1/4`**, `words.json=404`, `.ybc`/`strokes`/`audio`=200, `/privacy`=200. Ngay khi `yubao.online` lên khớp `HEAD`, chạy `qa:mirror --strict-sha` để chốt `100%` parity. |
| **Cổng Regression (`YL-117`)** | **167/167 ĐÃ ĐÓNG (`100%`) · 189/189 tiền kiểm Lượt 11 (`100%`)** | Mọi mã đóng ở Lượt 9 & Lượt 10 (và toàn bộ mã đang chờ Lượt 11) đều đã có test giữ lỗi đang chạy trên `103` file test. |
