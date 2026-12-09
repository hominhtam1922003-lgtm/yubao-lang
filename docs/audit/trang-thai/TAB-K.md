# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 20:55 (+07:00)

---

## 1. Các mã & hạng mục Khối K đã hoàn tất / đang trực CI

| Mã / Hạng mục | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| **Trực CI & 2 Run Xanh Liên Tiếp** | **2/2 RUN LIÊN TIẾP XANH TOÀN TUYẾN (`#48313964402` + `#48315608006`)** | Run #1 **`#48313964402`** (`9f91e3ed`): `build: success` + `deploy: success`. Run #2 **`#48315608006`** (`a870568b`): **`build: success` + `deploy: success`**! **Live `https://yubao.online`** khớp `a870568b` (`verify-live-deploy` **PASS `attempt 1/4`**, `yubao-lang-v12:a870568`, `yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`). |
| **Gương Cloudflare Sync #7 (`18a1bdf5`)** | **`qa:mirror` PASS 100% (`0` sai lệch 9/9 trường)** | Build sạch `tsc=0`, upload `65/19.595` tệp (`3,74s`) → `https://18a1bdf5.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`). `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch)**; `--strict-sha` còn đúng 3 trường lệch dự kiến do build cục bộ (`commitSha` `770696d` đi trước `a870568`, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI). Đã ghi sổ vào `docs/audit/RUNBOOK-FAILOVER.md`. |
| **Đồng bộ DAG `content/prereq-map.json` sau `YL-017` (`efc0739d`)** | **ĐÃ ĐỒNG BỘ & XANH (`checksum = 7732f399f118e479`)** | Commit `efc0739d` của Tab C (`YL-017` restage 75 hư từ ZH) làm lệch `content/prereq-map.json` → Tab K đã chạy `npm run prereq:generate` (`zh=217/252/255`, `en=260`, `ja=259`, `npm run prereq:check` **PASS `exit=0`**) chặn trước nguy cơ đỏ Bước `#5` CI ở nhịp Push kế. |
| **Mở rộng Cổng Nối Dây Chặn Deploy CI (`qa:display-toggles`) — 3 lớp lỗi mới `(a)/(b)/(c)`** | **ĐÃ DỰNG ĐỦ 3 TEST CHẶN DEPLOY (`(b)` PASS · `(a)` & `(c)` ĐANG BẮT ĐỎ ĐÚNG LỖI THẬT CỦA TAB B!)** | Mở rộng [displayToggleWiringGate.test.ts](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/displayToggleWiringGate.test.ts) (7 test) + nối `uatPinyinToggleInstant.test.ts` (4 test) + `listenTapAndAllKindsPhoneticToggle.test.ts` (3 test, `4a603a71`) vào `npm run qa:display-toggles` (chặn deploy trong `.github/workflows/deploy-pages.yml`):<br>• **Tests 1–4 (3 ngôn ngữ ZH/EN/JA + kiểm tĩnh `11+7` nhánh + thử răng):** **4/4 PASS**.<br>• **Test 5 — Lớp `(a)` (giữ nút gạt `Tắt` trong khung PHẢN HỒI sau khi trả lời):** **BẮT ĐỎ ĐÚNG LỖI THẬT** (`expected 1 to be +0` — `DuoLessonScreen.ts:1720,1807` có `effectiveShowPy = feedback ? true : ...` & `LangLessonScreen.ts:1466,1543` có `effHints = feedback ? true : ...` làm Pinyin/IPA/Romaji tự bật lại sau khi trả lời).<br>• **Test 6 — Lớp `(b)` (nút khôi phục `"Về Lộ trình học"` trên màn hình lỗi bấm được thật — cả lỗi tải nội dung `#/duo/unit/2/1` lẫn lỗi cùng hash `#/path`):** **PASS (`89ms`)**.<br>• **Test 7 — Lớp `(c)` (nút quay lại `✕` về đúng mục vừa ở `#/review` / `#/profile`, không mặc định `#/path`):** **BẮT ĐỎ ĐÚNG LỖI THẬT** (`expected '#/path' to be '#/review'` — `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`, `AppShell.ts:759` đang hardcode `backHref: '#/path'`). |

### Bàn giao khẩn sang Tab B & Tab C
- **Bàn giao Tab B (mở khoá cổng `qa:display-toggles` trên CI trước khi Push bản có cổng mới):**
  1. **Sửa Lớp `(a)` (`DuoLessonScreen.ts:1720,1807` & `LangLessonScreen.ts:1466,1543` + `feedback.msg`):** không ép `effectiveShowPy = true` / `effHints = true` khi người học đang chủ động gạt `Tắt`, và ẩn phiên âm trong `.feedback-bar` khi công tắc đang `Tắt`.
  2. **Sửa Lớp `(c)` (`src/router.ts`, `src/components/AppShell.ts:759`, `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`):** lưu `previousRouteHash` trong `router.ts` và truyền vào nút quay lại `✕` (`renderFocusShell`) để quay về đúng mục vừa đứng (`#/review`, `#/profile`, ...) thay vì hardcode `#/path`.
  3. Chạy `npm run qa:display-toggles` → đủ **14/14 test PASS** là CI xanh trọn tuyến!
- **Bàn giao Tab C:** Luôn chạy `npm run prereq:generate` sau khi chỉnh `content/stage-*/words.json` (như `efc0739d`).

---

## 2. Bộ Cổng Nghiệm Thu Lượt 12 (Đối chiếu cây `HEAD = 770696d7+`)

### 2A. Khối 1 — 13 mã giữ chờ từ Lượt 11 (`docs/audit/LUOT-12-PHAM-VI.md`)

| # | Mã | Lệnh cổng QA / File test tự động | Trạng thái trên `HEAD` |
|---:|---|---|---|
| 1 | **`YL-011`** | `npx vitest run src/services/yl011NoPenaltyPolicy.test.ts src/services/yl011NoPenaltyUi.test.ts src/services/wave2Cluster2Economy.test.ts src/services/dt2055To083TabBBatch3.test.ts` | **PASS** |
| 2 | **`YL-016`** *(+ `YL-017` `efc0739d`)* | `npm run prereq:check && npm run qa:readings` + `npx vitest run src/services/yl016ReadingCoverage.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (`prereq-map.json` đã đồng bộ `7732f399`) |
| 3 | **`YL-042`** | `npm run qa:readings` + `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** |
| 4 | **`YL-105`** | `npx tsc --noEmit` + `npx vitest run src/services/yl105NearSynonymEngine.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (chờ nội dung `YL-151`) |
| 5 | **`YL-111`** *(+ `DT2-020`)* | `npm run qa:fonts && npm run build && npm run qa:fonts:dist` + `npx vitest run src/services/yl111FontLang.test.ts` | **PASS** (đã chạy xanh 2 run CI liên tiếp) |
| 6 | **`YL-127`** | `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** |
| 7 | **`YL-143`** | `node scripts/extract-zh-f0-contours.mjs --verify` + `npx vitest run src/services/yl143ToneF0Core.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/yl142ToneBreakdownUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS A+B+C (`6d739b97`)** (còn UAT iPhone thật) |
| 8 | **`YL-146`** | `npm run qa:anonymity` + `npx vitest run src/services/yl146BotGd2Engine.test.ts src/services/yl146TelemetryToggleUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS lõi** *(lưu ý tách `MỚI-12D`)* |
| 9 | **`YL-154`** | `node scripts/extract-waveform-peaks.mjs --verify` + `npx vitest run src/services/yl154ExtensiveListening.test.ts src/services/yl154RetentionAndDrillsEngine.test.ts src/services/yl154RetentionWaveformDrillsUi.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/blockKReleaseGates.test.ts` | **PASS A+B+C (`2f294fb7`, `8.161/8.161` peaks)** |
| 10 | **`YL-155`** | `npx vitest run src/services/yl155FsrsOptimizer.test.ts src/services/wave3GradingAndFsrs.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/threeLangCoreLoopProbe.test.ts` | **PASS** (+ telemetry UI `17c2bc4d`) |
| 11 | **`YL-156`** | `npx vitest run src/services/yl156CloudBackupAndQueue.test.ts src/services/yl156SyncIndicatorUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (+ LangShell sync indicator `17c2bc4d`) |
| 12 | **`DT2-016`** | `npm run qa:audio` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS** (`SW v4` live) |
| 13 | **`DT2-021`** | `npm run qa:profile` + `npx vitest run src/services/dt2021StageChunkLoader.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** |

### 2B. Khối 2 — 3 mã `RÚT / HOÃN V2` (`DT2-012`, `YL-144`, `YL-147`)

| Mã | Lệnh cổng / Test khoá an toàn | Trạng thái |
|---|---|---|
| **`YL-144` / `YL-147`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts src/services/yl146BotGd2Engine.test.ts` | **PASS (`2/2`)** |
| **`DT2-012`** | `npx vitest run src/services/yl135_140_141ComplianceEngine.test.ts` | **PASS (`3/3`)** |

### 2C. Khối 3 & 4 — 5 mã mới (`MỚI-12A..E`), 4 mục UAT (`SO-UAT.md`), Core Loop & 4 mã nội dung C

| Mã | Lệnh cổng QA / File test tự động | Trạng thái trên `HEAD` |
|---|---|---|
| **`MỚI-12A`** | `npm run qa:readings` + `npx vitest run src/services/dt2018AdaptiveIpaGuard.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS (`3/3` + Probe 8)** |
| **`MỚI-12B`** | *(Chờ Gaia mở mã)* | Chờ mở mã |
| **`MỚI-12C` + `UAT-BUG-004`** | `npm run qa:display-toggles` (`displayToggleWiringGate.test.ts` + `uatPinyinToggleInstant.test.ts` + `listenTapAndAllKindsPhoneticToggle.test.ts`) | `listenTapAndAllKindsPhoneticToggle` **3/3 PASS (`4a603a71`)**; cổng mở rộng `(a)`/`(c)` đang **bắt đỏ lỗi thật** chờ Tab B vá |
| **`MỚI-12D` / `MỚI-12E`** | *(Chờ Gaia mở mã `fb77a536`)* — sẵn sàng nối `qa:anonymity` & `qa:readings` ngay khi mở | Chờ mở mã |
| **`UAT-BUG-001` / `002` / `003`** | `npm run qa:display-toggles` + `npm run qa:readings` + `npx vitest run src/services/googleAuthMobileRedirect.test.ts src/services/authModalEmailSmsE2e.test.ts` | **ĐÃ LÊN LIVE `a870568` + GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200 OK`!** |
| **3-Lang Core Loop (`a35eea0e`)** | `npx vitest run src/services/threeLangCoreLoopProbe.test.ts` | **PASS (`4/4`)** |
| **`DT2-020/025/026`, `YL-030`, `YL-017`** | `npm run qa:readings && npm run qa:fonts && npm run prereq:check` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS** (đã lên live tới `a870568`; `efc0739d` `YL-017` chờ Push kế) |

### 2D. Bộ lệnh chốt chung toàn repo (`17` cổng + `tsc` + `vitest` + `build`)
```powershell
npx.cmd tsc --noEmit
npm.cmd run prereq:check
npm.cmd run qa:content
npm.cmd run qa:readings
npm.cmd run qa:audio
npm.cmd run qa:strokes
npm.cmd run qa:regression
npm.cmd run qa:profile
npm.cmd run qa:secrets
npm.cmd run qa:xss
npm.cmd run qa:assets
npm.cmd run qa:anonymity
npm.cmd run qa:fonts
npm.cmd run qa:display-toggles
npm.cmd run qa:twa
npm.cmd run qa:domain-tls
npx.cmd vitest run src/services/wave12ProductionWiringProbe.test.ts src/services/threeLangCoreLoopProbe.test.ts src/services/dt2018AdaptiveIpaGuard.test.ts src/services/googleAuthMobileRedirect.test.ts src/services/authModalEmailSmsE2e.test.ts src/services/yl144FeatureFlagGate.test.ts src/services/yl135_140_141ComplianceEngine.test.ts src/services/yl143ToneContourOverlayUi.test.ts
```
