# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 20:17 (+07:00)

---

## 1. Các mã & hạng mục Khối K đã hoàn tất

| Mã / Hạng mục | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| `YL-038` | **ĐÃ ĐÓNG (Lượt 11 `f33e52b4`)** | `34c3259b` — cắm `buildAudioSourceMap` (`17.837/17.837` MP3, `0` unmapped) vào `qa:audio` CI + `yl038AudioSourceMapGate.test.ts` |
| `YL-048` *(P0 nâng SW audio cache `v3→v4`)* | **ĐÃ LÊN LIVE PRODUCTION (`2638d6e1`)** | `e4ed1f8b` — nâng đồng bộ `SW_AUDIO_CACHE_NAME` & `AUDIO_CACHE` lên **`yubao-lang-audio-v4`**; xác nhận live `https://yubao.online/release-meta.json` trả `"audioCacheName": "yubao-lang-audio-v4"`! |
| `YL-111` *(vế CI Tab K)* | **ĐÃ CHẠY XANH TRÊN CI PRODUCTION** | `8478e872` — cắm cứng `npm run qa:fonts` & `npm run qa:fonts:dist` vào `.github/workflows/deploy-pages.yml` (Run `#48309333168` PASS!) |
| `YL-117` *(bảo trì regression Lượt 11)* | **PASS `176/176` (`100%`, `0` missing)** | `e4ed1f8b` — vá `parseClosedCodesFromBoard()` trong `scripts/verify-regression-gate.mjs` bắt trọn 9/9 mã Lượt 11 (`ĐÃ ĐÓNG *(Lượt 11: ...)*`); chạy xanh trên CI Run `#48309333168` |
| **Mở khoá Deploy CI (`deploy-pages.yml`)** | **ĐÃ XANH PRODUCTION — RUN `#48309333168` (`2638d6e1`)** | `8ec09f29` (tách 3 file quét nặng sang bước nối tiếp `maxForks=1`) + `3d08b49b` (Tab B vá `ProfileScreen.ts:110` `DT2-050`) → Run `#48309333168` **`build: success` + `deploy: success`**, `verify-live-deploy` **PASS `attempt 1/3`** (`yubao-lang-v12:2638d6e`) |
| `UAT-BUG-003` *(Modal Đăng nhập live Firebase)* | **XÁC MINH HẾT LỖI TRÊN LIVE `https://yubao.online`** | Mở trực tiếp `AuthModal` trên live `2638d6e`: **`"Chưa cấu hình khóa Firebase"` = BIẾN MẤT 100%** trên cả 3 tab `Google` / `Số ĐT (SMS)` / `Email`; checkbox đồng ý mặc định chưa tick, tick xong mở khoá nút gửi; `/privacy/` HTTP `200` (`0` placeholder), `0` lỗi HTTP `>= 400` |
| `SPEC-DONG-GOI-STORE` *(Bước 1 K & Bộ kiểm chứng hậu phát hành Store)* | **HOÀN TẤT BƯỚC 1 K** | `ccbacfbc` — `scripts/verify-twa-readiness.mjs` (`npm run qa:twa` PASS `100%`, `qa:twa:live`), `.gitignore` 5 mẫu keystore, `public/.nojekyll`, `public/sw.js:219`, `twaStoreVerifyKit.test.ts` (`3/3` PASS), `docs/audit/BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` |

---

## 2. Danh sách Cổng & Test Chuẩn bị sẵn cho Nghiệm thu Lượt 12 (13 mã giữ chờ + Lỗi UAT + Mã mới)

### 2A. 13 mã giữ chờ từ Lượt 11 (`docs/audit/TIEU-CHI-KHEP-LUOT-12.md`)

| # | Mã | Lệnh cổng QA / File test tự động chạy cho Lượt 12 | Ghi chú kiểm định |
|---:|---|---|---|
| 1 | **`YL-011`** | `npx vitest run src/services/yl011NoPenaltyPolicy.test.ts src/services/yl011NoPenaltyUi.test.ts src/services/wave2Cluster2Economy.test.ts src/services/dt2055To083TabBBatch3.test.ts` | Xác nhận `0` `data-buy-freeze`/`buyStreakFreezeWithGems` ở `AppShell.ts`, tooltip sạch ở `streakDisplayService.ts:87` |
| 2 | **`YL-016`** | `npx vitest run src/services/yl016ReadingCoverage.test.ts src/services/wave12ProductionWiringProbe.test.ts` + `npm run qa:readings` | Kiểm nối `hydrateReadingWithRealKnownPercent()` trong `contentLoader.ts:282` + 18/32 bài đọc ZH đã vá (`ea1f929f`, `drift=0`) |
| 3 | **`YL-042`** | `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` + `npm run qa:readings` | Quét tĩnh `0` nhãn dải giả HSK/CEFR/JLPT trên cả UI (`316357c5`) và data (`da9ccd69`) |
| 4 | **`YL-105`** | `npx vitest run src/services/yl105NearSynonymEngine.test.ts src/services/wave12ProductionWiringProbe.test.ts` + `npx tsc --noEmit` | Kiểm `WordItem.hanViet?: string` & nối `buildNearSynonymContrastDrill` trong `attemptLogService.ts` |
| 5 | **`YL-111`** *(+ `DT2-020`)* | `npm run qa:fonts` + `npm run build && npm run qa:fonts:dist` + `npx vitest run src/services/yl111FontLang.test.ts src/services/audioBlockGates.test.ts` | Kiểm 4 WOFF2 `463,17 KB <= 550 KB`, `2.253` ZH + `1.345` JA (`0` missing), `0` `noto-sans-sc` trong `dist/assets/` |
| 6 | **`YL-127`** | `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | Đóng đồng bộ cùng `YL-042` (`0` nhãn dải giả toàn UI/data) |
| 7 | **`YL-143`** | `npx vitest run src/services/yl143ToneF0Core.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/audioBlockGates.test.ts` + `node scripts/extract-zh-f0-contours.mjs --verify` | Kiểm 4 manifest `f0-contours-s{1..4}.json` (`1.591/1.591`) + kiểm Tab B nối `referenceContour` vào `SentenceToneBreakdown.ts:235` (+ UAT iPhone `UAT-07`) |
| 8 | **`YL-146`** | `npx vitest run src/services/yl146BotGd2Engine.test.ts src/services/yl146TelemetryToggleUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` + `npm run qa:anonymity` | Kiểm nối `mergeWeaknessProfileSnapshots`/`setFlaggedContentItemIds`/`maybeRunDailyAttemptLogCompaction` + trần 48 KB UTF-8 |
| 9 | **`YL-154`** | `npx vitest run src/services/yl154ExtensiveListening.test.ts src/services/yl154RetentionAndDrillsEngine.test.ts src/services/yl154RetentionWaveformDrillsUi.test.ts src/services/blockKReleaseGates.test.ts` | Xác nhận `ProfileScreen.ts` đã sạch `DT2-050` (`3d08b49b`) + `CURATED` đã đính chính (`163157d9`) |
| 10 | **`YL-155`** | `npx vitest run src/services/yl155FsrsOptimizer.test.ts src/services/wave3GradingAndFsrs.test.ts src/services/wave12ProductionWiringProbe.test.ts` | Kiểm nạp `customFsrsWeights` lúc khởi động, tự chạy từ `reviewCard()`, đính chính `12/19` |
| 11 | **`YL-156`** | `npx vitest run src/services/yl156CloudBackupAndQueue.test.ts src/services/yl156SyncIndicatorUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | Kiểm 5 đường ghi tiến độ phát `onProgressMutated` → `scheduleAutoCloudSync`/`markCloudSyncDirty` |
| 12 | **`DT2-016`** | `npm run qa:audio` + `npx vitest run src/services/audioBlockGates.test.ts` + đối chiếu MD5 `public/audio/teacher-4089c1e626c9.mp3` (`8408bca0`: `EE6A54C2...`, F0 lõi `-5,46 st`) | Xác nhận file `二 w-093` mới đã commit + F0 lõi rơi thanh 4 rõ |
| 13 | **`DT2-021`** | `npx vitest run src/services/dt2021StageChunkLoader.test.ts src/services/wave12ProductionWiringProbe.test.ts` + `npm run qa:profile` | Kiểm `DuoLessonScreen.ts:265` gọi `loadTopicScopedStageBundle()`, `0` fetch `stage-1` nguyên khối ở Bài 1 |

### 2B. Các lỗi UAT (`docs/audit/SO-UAT.md`) & Mã bổ sung Lượt 12

| Mã | Lệnh cổng QA / File test tự động | Trạng thái cổng |
|---|---|---|
| **`UAT-BUG-001`** *(Nút gạt Pinyin tức thì trên bài nghe)* | `npx vitest run src/services/uatPinyinToggleInstant.test.ts src/services/yl014PinyinDefaultAndMemory.test.ts` | **ĐÃ VÁ (`2638d6e1`, `58a744a1`) — ĐÃ LÊN LIVE `yubao.online`** |
| **`UAT-BUG-002`** *(Pinyin `谁` `shéi`/`shuí` + cổng 1 từ 1 cách đọc)* | `npm run qa:readings` + `npx vitest run src/services/audioBlockGates.test.ts` | Đang thi công phía Tab C (cổng cứng trong `verify-content-readings.mjs`) |
| **`UAT-BUG-003`** *(Modal đăng nhập báo `"Chưa cấu hình khóa Firebase"`)* | Mở trực tiếp `AuthModal` trên live `https://yubao.online` + `npm run qa:secrets` + `node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha HEAD` | **ĐÃ HẾT LỖI TRÊN LIVE `2638d6e1`** (`"Chưa cấu hình khóa Firebase"` biến mất 100% trên cả 3 tab) |
| **`DT2-025` / `DT2-026` / `YL-030` / `MỚI-12A`** | `npm run qa:readings` + `npx vitest run src/services/audioBlockGates.test.ts src/services/dt2018AdaptiveIpaGuard.test.ts` | Sẵn sàng chạy chung đợt nghiệm thu Lượt 12 |

### 2C. Bộ lệnh chốt chung toàn repo cho Gaia nghiệm thu Lượt 12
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
```
*(Ghi chú: sau khi Gaia đóng thêm mã ở Lượt 12, Tab K sẽ chạy lại ngay `npm run qa:regression` và bổ sung đăng ký nếu phát sinh bất kỳ mã mới nào thiếu test.)*
