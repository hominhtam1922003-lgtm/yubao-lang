# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 20:47 (+07:00)

---

## 1. Các mã & hạng mục Khối K đã hoàn tất / đang trực CI

| Mã / Hạng mục | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| **Ưu tiên #1 — Dứt điểm cấu trúc CI Bước 16/17 (quét nặng)** | **ĐÃ XANH RUN `#48313964402` (`9f91e3ed`) + TÁCH CẤU TRÚC 3 BƯỚC ĐỘC LẬP** | **Run #1 XANH:** `#48313964402` (`9f91e3ed`, chứa `0d01700f`) đạt **`build: completed/success` + `deploy: completed/success`** (Bước `#17` chạy `47,0s`, Bước `#5 prereq:check` chạy `0,0s`). **Tối ưu cấu trúc ít rủi ro nhất (không giảm 1% độ phủ):** tách bước quét nặng gộp 3 file trong `.github/workflows/deploy-pages.yml` thành **3 bước nối tiếp cô lập heap riêng** (`--pool=forks --poolOptions.forks.maxForks=1`, `timeout-minutes: 5` mỗi bước): (1) `wave1EngineGuards.test.ts` (ZH/EN/JA leakage, ~`87,2s` local), (2) `deepSessionAudit.test.ts` (`2,83s` local, `2.357` ZH + `4.710` EN/JA câu, `0` lỗi), (3) `audioBlockGates.test.ts` (`~13s` local); đồng thời cắm `npm run qa:readings` & `npm run qa:display-toggles` ngay đầu pipeline để báo lỗi nhanh trong vài giây. *(Run `#48315608006` tại `a870568b` đang chạy tới Bước `#16`; sau Push commit mới của Tab K sẽ khóa chuỗi xanh liên tiếp với cấu trúc 3 bước cô lập.)* |
| **Live `https://yubao.online` + Gương Cloudflare Sync #6** | **LIVE KHỚP `9f91e3ed` (PASS `1/3`) · GƯƠNG `qa:mirror` PASS 100%** | `verify-live-deploy.mjs --expected-sha 9f91e3ed...` **PASS `attempt 1/3`**: `yubao-lang-v12:9f91e3e`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`. **Gương Sync #6** (`https://596b2f25.yubao-lang-mirror.pages.dev`, upload `62/19.595` tệp trong `2,38s`): `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**; `--strict-sha` còn đúng 3 trường lệch dự kiến khi deploy cục bộ (`commitSha` tiến lên `b3457a8`, `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI). |
| **Cổng nối dây hiển thị 3 ngôn ngữ (`qa:display-toggles`)** | **ĐÃ DỰNG & CẮM CỨNG CHẶN DEPLOY CI (`8/8` PASS)** | Tạo [displayToggleWiringGate.test.ts](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/displayToggleWiringGate.test.ts) + script `npm run qa:display-toggles` (`package.json`) + bước chặn deploy trong `.github/workflows/deploy-pages.yml`. Phủ 100% **dữ kiện thật cả 3 ngôn ngữ**: (1) **ZH** Pinyin thật (`content/stage-1/words.json`, `>= 4` dạng bài gồm Nghe thuần `listen-hanzi` & khóa cứng `tone-quiz` D-07); (2) **EN** IPA thật (`/.../` từ `ENGLISH_COURSE` + `content/en/stage-1/words.json`, `>= 3` dạng bài gồm `mistakes`); (3) **JA** Romaji/Furigana thật (`JAPANESE_COURSE` + `content/ja/stage-1/words.json`, `>= 3` dạng bài gồm `mistakes`); (4) kiểm toán tĩnh toàn bộ `11` nhánh ZH + `7` nhánh EN/JA & **ca gieo lỗi thử răng** (tháo `effectiveShowPy`/`effHints` → cổng báo ĐỎ ngay). |
| **`UAT-BUG-003` — Google Cloud API Key HTTP Referrer** | **ĐÃ CHUYỂN TỪ `403` → `HTTP 200 OK` TRÊN LIVE!** | Đo lại trực tiếp `identitytoolkit/v3/relyingparty/getProjectConfig` trên live `9f91e3e`: cả `Referer: https://yubao.online/` lẫn **`Referer: https://baobao-b23ad.firebaseapp.com/`** đều trả **`HTTP 200 OK`**! (Bản `42a845c7` `signInWithRedirect` cũng đã lên live ở `9f91e3e` — sẵn sàng cho User bấm xác nhận Mục 3 trên máy thật!) |
| `YL-038` / `YL-048` / `YL-111` / `YL-117` / `SPEC-DONG-GOI-STORE` | **XANH & ĐÃ LÊN LIVE** | `qa:regression` **PASS `176/176` (`100%`, `115` file test)**, `yubao-lang-audio-v4` live, `qa:fonts` & `qa:twa` xanh. |

### Bàn giao nhanh sang các Tab khác
- **Bàn giao Tab C:** Sau mọi lần sửa `content/stage-*/words.json` hoặc `lessons.json` (gồm nhánh `yl-017` đang mở trên working tree), luôn chạy `npm run prereq:generate` và kiểm `npm run prereq:check && npm run qa:readings` trước khi commit.
- **Lưu ý working tree cục bộ (Tab A & B đang thi công song song):** Lúc đo cục bộ có file WIP chưa commit của Tab A (`threeLangCoreLoopProbe.test.ts`), Tab B (`listenTapAndAllKindsPhoneticToggle.test.ts`, `langPhoneticLookup.ts`) và Tab C (`words.json`, `f0-contours-s*.json`) — Tab K đã dùng `git commit --only` để không chạm bất kỳ tệp nào của tab khác.

---

## 2. Gói Cổng & Test Sẵn Sàng Nghiệm Thu Lượt 12 (Đối chiếu `HEAD`)

### 2A. Khối 1 — 13 mã giữ chờ từ Lượt 11 (`docs/audit/LUOT-12-PHAM-VI.md`)

| # | Mã | Lệnh cổng QA / File test tự động chạy cho Lượt 12 | Trạng thái |
|---:|---|---|---|
| 1 | **`YL-011`** | `npx vitest run src/services/yl011NoPenaltyPolicy.test.ts src/services/yl011NoPenaltyUi.test.ts src/services/wave2Cluster2Economy.test.ts src/services/dt2055To083TabBBatch3.test.ts` | **PASS** (`yl011NoPenaltyUi` 4/4) |
| 2 | **`YL-016`** | `npm run prereq:check && npm run qa:readings` + `npx vitest run src/services/yl016ReadingCoverage.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 5 + `ea1f929f` `drift=0`) |
| 3 | **`YL-042`** | `npm run qa:readings` + `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** (`5/5`, `0` nhãn dải giả) |
| 4 | **`YL-105`** | `npx tsc --noEmit` + `npx vitest run src/services/yl105NearSynonymEngine.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 1) |
| 5 | **`YL-111`** *(+ `DT2-020`)* | `npm run qa:fonts && npm run build && npm run qa:fonts:dist` + `npx vitest run src/services/yl111FontLang.test.ts src/services/audioBlockGates.test.ts` | **PASS** (đã chạy xanh CI `#48313964402`) |
| 6 | **`YL-127`** | `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** (`5/5`) |
| 7 | **`YL-143`** | `node scripts/extract-zh-f0-contours.mjs --verify` + `npx vitest run src/services/yl143ToneF0Core.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/yl142ToneBreakdownUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS VẾ CODE+UI (`6d739b97`)** (còn UAT iPhone thật) |
| 8 | **`YL-146`** | `npm run qa:anonymity` + `npx vitest run src/services/yl146BotGd2Engine.test.ts src/services/yl146TelemetryToggleUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 2, trần `48 KB`) |
| 9 | **`YL-154`** | `npx vitest run src/services/yl154ExtensiveListening.test.ts src/services/yl154RetentionAndDrillsEngine.test.ts src/services/yl154RetentionWaveformDrillsUi.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/blockKReleaseGates.test.ts` + `node scripts/extract-waveform-peaks.mjs --verify` | **PASS ĐỦ A+B+C (`2f294fb7`, `8.161/8.161` peaks)** |
| 10 | **`YL-155`** | `npx vitest run src/services/yl155FsrsOptimizer.test.ts src/services/wave3GradingAndFsrs.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 3, `12/19` trọng số) |
| 11 | **`YL-156`** | `npx vitest run src/services/yl156CloudBackupAndQueue.test.ts src/services/yl156SyncIndicatorUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 4 + `auditCloudBackupPrivacy`) |
| 12 | **`DT2-016`** | `npm run qa:audio` + `npx vitest run src/services/audioBlockGates.test.ts` + MD5 `teacher-4089c1e626c9.mp3` (`EE6A54C2...`) | **PASS** (`SW v4` đã lên live) |
| 13 | **`DT2-021`** | `npm run qa:profile` + `npx vitest run src/services/dt2021StageChunkLoader.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (Probe 6, giảm `89,4%`) |

### 2B. Khối 2 — 3 mã `RÚT / HOÃN V2` (`DT2-012`, `YL-144`, `YL-147`)

| Mã | Lệnh cổng / Test khoá an toàn | Trạng thái |
|---|---|---|
| **`YL-144`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts` | **PASS (`2/2`)** |
| **`YL-147`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts src/services/yl146BotGd2Engine.test.ts` | **PASS** |
| **`DT2-012`** | `npx vitest run src/services/yl135_140_141ComplianceEngine.test.ts` | **PASS (`3/3`)** |

### 2C. Khối 3 & 4 — Mã mới (`MỚI-12A/12B`), UAT (`SO-UAT.md`) & Cổng mới

| Mã | Lệnh cổng QA / File test tự động | Trạng thái |
|---|---|---|
| **`MỚI-12A`** | `npm run qa:readings` + `npx vitest run src/services/dt2018AdaptiveIpaGuard.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS (`3/3` + Probe 8)** |
| **`MỚI-12B`** | *(Chờ Gaia mở mã)* | Chờ mở mã |
| **`UAT-BUG-001` & Cổng nối dây 3 ngôn ngữ** | `npm run qa:display-toggles` (`displayToggleWiringGate.test.ts` + `uatPinyinToggleInstant.test.ts`) | **PASS (`8/8`) — ĐÃ CẮM CHẶN DEPLOY CI** |
| **`UAT-BUG-002`** | `npm run qa:readings` + `npx vitest run src/services/audioBlockGates.test.ts` | **ĐÃ LÊN LIVE `9f91e3e`** |
| **`UAT-BUG-003`** | `npm run qa:secrets` + `npx vitest run src/services/googleAuthMobileRedirect.test.ts src/services/authModalEmailSmsE2e.test.ts` | **ĐÃ LÊN LIVE `9f91e3e` + GCP Referrer `baobao-b23ad.firebaseapp.com` = HTTP `200 OK`!** |
| **`DT2-020` / `DT2-025` / `DT2-026` / `YL-030`** | `npm run qa:readings && npm run qa:fonts` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS 4/4** |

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
```
