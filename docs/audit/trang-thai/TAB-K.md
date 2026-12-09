# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 20:31 (+07:00)

---

## 1. Các mã & hạng mục Khối K đã hoàn tất / đang trực CI

| Mã / Hạng mục | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| `YL-038` | **ĐÃ ĐÓNG (Lượt 11 `f33e52b4`)** | `34c3259b` — cắm `buildAudioSourceMap` (`17.837/17.837` MP3, `0` unmapped) vào `qa:audio` CI + `yl038AudioSourceMapGate.test.ts` |
| `YL-048` *(P0 nâng SW audio cache `v3→v4`)* | **ĐÃ LÊN LIVE PRODUCTION (`2638d6e1`)** | `e4ed1f8b` — nâng đồng bộ `SW_AUDIO_CACHE_NAME` & `AUDIO_CACHE` lên **`yubao-lang-audio-v4`**; live `https://yubao.online/release-meta.json` trả `"audioCacheName": "yubao-lang-audio-v4"` |
| `YL-111` *(vế CI Tab K)* | **ĐÃ CHẠY XANH TRÊN CI PRODUCTION** | `8478e872` — cắm cứng `npm run qa:fonts` & `npm run qa:fonts:dist` vào `.github/workflows/deploy-pages.yml` |
| `YL-117` *(bảo trì regression Lượt 11)* | **PASS `176/176` (`100%`, `0` missing, `112` file test)** | `e4ed1f8b` — vá `parseClosedCodesFromBoard()` trong `scripts/verify-regression-gate.mjs` bắt trọn 9/9 mã Lượt 11 |
| **Gỡ tắc CI Run `#48311341714` (`321f3f54`) — Bước `#16`** | **ĐÃ BẮT GỐC + ĐỒNG BỘ `prereq-map.json` + CẮM CỔNG SỚM VÀO CI** | Run `#48311341714` (`321f3f54`) đỏ **đúng 1 test** ở Bước `#16` (`#step:16:69`, `#annotation_116486622893`): `src/services/wave1EngineGuards.test.ts:159` (`YL-001 (CI drift guard)` — `AssertionError: expected '80f8f0fecafa9b73' to be '7aae380b8d5a30fd'`). Nguyên nhân gốc: commit `ea1f929f` (`YL-016` chuyển `w-073 在` sang `topicId: 5` + 14 từ `level: 1`) & `fad81a03` (`UAT-BUG-002`) của **Tab C** sửa `content/stage-{1..4}/words.json` nhưng chưa chạy `npm run prereq:generate`. Tab K đã chạy `npm run prereq:generate` (`checksum = 7aae380b8d5a30fd`, `prereq:check` PASS, `qa:profile` PASS, `wave1EngineGuards` PASS) + cắm `npm run prereq:check` lên đầu `.github/workflows/deploy-pages.yml` để lỗi lệch DAG báo đỏ ngay sau 2 giây. *(Run `#48312495888` tại `3c1f3aeb` chưa có commit vá này sẽ tiếp tục gãy ở đúng Bước `#16`; sau khi User bấm **Push origin** commit mới của Tab K, CI sẽ XANH và đưa toàn bộ `42a845c7`/`55452cd1`/`6d739b97`/`2f294fb7`/`fad81a03` lên live.)* |
| **`UAT-BUG-003` — Kiểm đăng nhập Google live (`390×844` di động)** | **ĐÃ TÌM RA GỐC THẬT TRÊN GOOGLE CLOUD CONSOLE (`HTTP 403`)** | Live `https://yubao.online` hiện ở `2638d6e` (chưa đẩy `42a845c7`). Bấm **`Tiếp tục với Google`** tại viewport `390×844` → `"Chưa cấu hình khóa Firebase"` = **ĐÃ HẾT 100%**, nhưng trang `https://baobao-b23ad.firebaseapp.com/__/auth/handler` kẹt màn **`The requested action is invalid.`** với console error `"Unable to verify that the app domain is authorized"` vì `GET https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=[REDACTED]` trả **`HTTP 403 PERMISSION_DENIED`**. Đo đối chiếu trực tiếp `Referer`: `https://yubao.online/` → **`HTTP 200 OK`**, còn `https://baobao-b23ad.firebaseapp.com/` → **`HTTP 403 PERMISSION_DENIED`** và `https://yubao-lang-mirror.pages.dev/` → **`HTTP 403 PERMISSION_DENIED`**! **Hành động bắt buộc ngoài code (User thao tác trên Google Cloud Console → APIs & Services → Credentials → Browser API key → Website restrictions):** thêm **`https://baobao-b23ad.firebaseapp.com/*`** (bắt buộc cho cả `signInWithPopup` lẫn `signInWithRedirect` `42a845c7`!) và **`https://yubao-lang-mirror.pages.dev/*`** vào danh sách HTTP Referrers. *(Ghi chú bàn giao Tab N: cập nhật bổ sung nguyên nhân Google Cloud API Key Referrer vào `SO-UAT.md`.)* |
| `SPEC-DONG-GOI-STORE` *(Bước 1 K & Bộ kiểm chứng hậu phát hành Store)* | **HOÀN TẤT BƯỚC 1 K** | `ccbacfbc` — `scripts/verify-twa-readiness.mjs` (`npm run qa:twa` PASS `100%`, `qa:twa:live`), `.gitignore` 5 mẫu keystore, `public/.nojekyll`, `public/sw.js:219`, `twaStoreVerifyKit.test.ts` (`3/3` PASS) |

### Bàn giao nhanh sang các Tab khác
- **Bàn giao Tab C:** Từ nay sau mọi lần sửa `content/stage-*/words.json` hoặc `lessons.json` (như `ea1f929f`/`fad81a03`), nhớ chạy `npm run prereq:generate` và commit kèm `content/prereq-map.json` (CI giờ sẽ kiểm `npm run prereq:check` ngay đầu pipeline).
- **Bàn giao Tab N / User:** Bổ sung vào `SO-UAT.md` (`UAT-BUG-003`): Firebase Console *Authorized domains* đúng rồi, nhưng **Google Cloud Console → Credentials → API Key HTTP Referrers** đang chặn `https://baobao-b23ad.firebaseapp.com/*` (`HTTP 403 PERMISSION_DENIED`), gây màn `"The requested action is invalid."` trên cả popup lẫn redirect (`42a845c7`) tới khi thêm dòng referrer đó.

---

## 2. Gói Cổng & Test Sẵn Sàng Nghiệm Thu Lượt 12 (Đối chiếu cây `HEAD` mới nhất `1f85089e+`)

### 2A. Khối 1 — 13 mã giữ chờ từ Lượt 11 (`docs/audit/LUOT-12-PHAM-VI.md`)

| # | Mã | Lệnh cổng QA / File test tự động chạy cho Lượt 12 | Trạng thái trên `HEAD` |
|---:|---|---|---|
| 1 | **`YL-011`** | `npx vitest run src/services/yl011NoPenaltyPolicy.test.ts src/services/yl011NoPenaltyUi.test.ts src/services/wave2Cluster2Economy.test.ts src/services/dt2055To083TabBBatch3.test.ts` | **PASS** (`yl011NoPenaltyUi` 4/4, `0` nút mua đóng băng) |
| 2 | **`YL-016`** | `npm run prereq:check && npm run qa:readings` + `npx vitest run src/services/yl016ReadingCoverage.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 5 + `ea1f929f` `drift=0` + `prereq-map.json` đã đồng bộ `7aae380b8d5a30fd`) |
| 3 | **`YL-042`** | `npm run qa:readings` + `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** (`5/5`, `0` nhãn dải giả toàn UI & data `72/72`) |
| 4 | **`YL-105`** | `npx tsc --noEmit` + `npx vitest run src/services/yl105NearSynonymEngine.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 1 + `tsc=0`; phần nội dung `usageNoteVi` thuộc `YL-151`) |
| 5 | **`YL-111`** *(+ `DT2-020`)* | `npm run qa:fonts && npm run build && npm run qa:fonts:dist` + `npx vitest run src/services/yl111FontLang.test.ts src/services/audioBlockGates.test.ts` | **PASS** (4 WOFF2 `463,17 KB`, `0` missing glyphs, đã chạy xanh CI) |
| 6 | **`YL-127`** | `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** (`5/5`, đóng đồng bộ cùng `YL-042`) |
| 7 | **`YL-143`** | `node scripts/extract-zh-f0-contours.mjs --verify` + `npx vitest run src/services/yl143ToneF0Core.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/yl142ToneBreakdownUi.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/audioBlockGates.test.ts` | **PASS VẾ CODE + UI (`6d739b97`)** (`yl143ToneContourOverlayUi` 5/5, `yl142ToneBreakdownUi` 5/5, Probe 8, `1.591/1.591` F0; còn UAT iPhone thật `UAT-07`) |
| 8 | **`YL-146`** | `npm run qa:anonymity` + `npx vitest run src/services/yl146BotGd2Engine.test.ts src/services/yl146TelemetryToggleUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 2 + `qa:anonymity=0`, trần `48 KB` UTF-8) |
| 9 | **`YL-154`** | `npx vitest run src/services/yl154ExtensiveListening.test.ts src/services/yl154RetentionAndDrillsEngine.test.ts src/services/yl154RetentionWaveformDrillsUi.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/blockKReleaseGates.test.ts src/services/audioBlockGates.test.ts` + `node scripts/extract-waveform-peaks.mjs --verify` | **PASS ĐỦ A+B+C (`2f294fb7`)** (Probe 7, `yl154RetentionWaveformDrillsUi` 3/3, `blockKReleaseGates` 6/6, `8.161/8.161` peaks offline đã commit!) |
| 10 | **`YL-155`** | `npx vitest run src/services/yl155FsrsOptimizer.test.ts src/services/wave3GradingAndFsrs.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 3, `12/19` trọng số chủ động) |
| 11 | **`YL-156`** | `npx vitest run src/services/yl156CloudBackupAndQueue.test.ts src/services/yl156SyncIndicatorUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 4, `5/5` đường ghi + `auditCloudBackupPrivacy` `D-02`) |
| 12 | **`DT2-016`** | `npm run qa:audio` + `npx vitest run src/services/audioBlockGates.test.ts` + đối chiếu MD5 `public/audio/teacher-4089c1e626c9.mp3` (`EE6A54C2...`, F0 lõi `-5,46 st`) | **PASS** (`qa:audio=0`, `SW v4` đã lên live) |
| 13 | **`DT2-021`** | `npm run qa:profile` + `npx vitest run src/services/dt2021StageChunkLoader.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 6, `0` fetch `stage-1` nguyên khối ở Bài 1, giảm `89,4%`) |

### 2B. Khối 2 — 3 mã `RÚT / HOÃN V2` (`DT2-012`, `YL-144`, `YL-147`)

| Mã | Lệnh cổng / Test khoá an toàn trước khi chốt `ĐÃ RÚT (HOÃN V2)` | Trạng thái trên `HEAD` |
|---|---|---|
| **`YL-144`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts` | **PASS (`2/2`)** — `ENABLE_AUTO_F0_TONE_GRADING = false as const` + `evaluateD08CalibrationGate()` |
| **`YL-147`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts src/services/yl146BotGd2Engine.test.ts` | **PASS** — `0` nhánh tự đẩy kết luận F0 khi cờ `YL-144 = false` |
| **`DT2-012`** | `npx vitest run src/services/yl135_140_141ComplianceEngine.test.ts` | **PASS (`3/3`)** — `allowLiveAiConversation = false` cho mọi band tuổi |

### 2C. Khối 3 & 4 — Mã mới (`MỚI-12A/12B`), 3 mục UAT (`SO-UAT.md`) & 4 mã nội dung Tab C

| Mã | Lệnh cổng QA / File test tự động | Trạng thái trên `HEAD` |
|---|---|---|
| **`MỚI-12A`** *(mở rộng `DT2-018`)* | `npm run qa:readings` + `npx vitest run src/services/dt2018AdaptiveIpaGuard.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS (`3/3` + Probe 8)** — `0` ký hiệu `ɒ` ngoài `englishIpaData.ts:38`, có ca gieo lỗi |
| **`MỚI-12B`** *(mở rộng `DT2-009`)* | *(Chờ Gaia mở mã)* — khi mở sẽ nối `dt2009FriendlyErrors.test.ts` + đồng bộ 3 assertion `securityGuard` | Chờ Gaia mở mã |
| **`UAT-BUG-001`** *(Nút gạt Pinyin tức thì)* | `npx vitest run src/services/uatPinyinToggleInstant.test.ts src/services/yl014PinyinDefaultAndMemory.test.ts` | **PASS (`4/4`) — ĐÃ LÊN LIVE `2638d6e` (+ `58a744a1` chờ push)** |
| **`UAT-BUG-002`** *(Thẻ `谁` `shéi` + 58 đa âm)* | `npm run qa:readings` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS (`fad81a03`, 44 luật, `17.097/17.097 = 0` lỗi) — chờ push lên live** |
| **`UAT-BUG-003`** *(+ `UAT-AUTH-MOBILE` `42a845c7` + `UAT-AUTH-EMAIL-SMS` `55452cd1`)* | `npm run qa:secrets` + `npx vitest run src/services/googleAuthMobileRedirect.test.ts src/services/authModalEmailSmsE2e.test.ts src/services/securityWave3Gates.test.ts` + kiểm live `AuthModal` | **PASS VẾ CODE (`3/3` + `3/3` + `5/5`) — CẦN USER THÊM `https://baobao-b23ad.firebaseapp.com/*` VÀO GOOGLE CLOUD API KEY HTTP REFERRERS + PUSH `42a845c7`** |
| **`DT2-020` / `DT2-025` / `DT2-026` / `YL-030`** | `npm run qa:readings && npm run qa:fonts` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS 4/4** (`565` `一/不`, `509` thanh trung tính, `1.314/1.314` IPA EN) |

### 2D. Bộ lệnh chốt chung toàn repo cho Gaia nghiệm thu Lượt 12 (`16` cổng + `tsc` + `vitest` + `build`)
```powershell
npx.cmd tsc --noEmit
npm.cmd run prereq:check
npm.cmd run qa:content
npm.cmd run qa:audio
npm.cmd run qa:readings
npm.cmd run qa:strokes
npm.cmd run qa:regression
npm.cmd run qa:profile
npm.cmd run qa:secrets
npm.cmd run qa:xss
npm.cmd run qa:assets
npm.cmd run qa:anonymity
npm.cmd run qa:fonts
npm.cmd run qa:twa
npm.cmd run qa:domain-tls
npx.cmd vitest run src/services/wave12ProductionWiringProbe.test.ts src/services/dt2018AdaptiveIpaGuard.test.ts src/services/googleAuthMobileRedirect.test.ts src/services/authModalEmailSmsE2e.test.ts src/services/yl144FeatureFlagGate.test.ts src/services/yl135_140_141ComplianceEngine.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/uatPinyinToggleInstant.test.ts
```
*(Ghi chú: sau khi Gaia đóng thêm mã ở Lượt 12, Tab K sẽ chạy lại ngay `npm run qa:regression` và bổ sung đăng ký nếu phát sinh bất kỳ mã mới nào thiếu test.)*
