# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 20:59 (+07:00)

---

## 1. Chẩn đoán Run CI & Trạng thái Phát hành (Đợt trực D1–D12)

### 1A. Chẩn đoán nguyên văn Run ĐỎ `#48317560846` của commit tài liệu `770696d7`
- **Kết quả tra cứu API GitHub Actions (Job `build` `id=148350969793`):**
  - `#1–#4` (`Checkout`, `Setup Node`, `npm ci`): **PASS** (`28,0s`).
  - **`#5 Run Prerequisite DAG Drift Guard (YL-001/002)` (`npm run prereq:check`): `completed/failure` (`1,0s`)** — dừng ngay tại bước 5 (`deploy: skipped`).
  - Thông điệp nguyên văn của `npm run prereq:check`: `❌ content/prereq-map.json bị lệch với curriculum/lessons/words — chạy npm run prereq:generate.`
- **Kết luận nguyên nhân gốc:**
  - **KHÔNG phải** nhóm test quét nặng chập chờn (chưa hề chạy tới bước 18–21) và **KHÔNG phải** cổng kiểm tài liệu.
  - Commit tài liệu `770696d7` nằm trên cùng một chùm push chứa commit code/nội dung **`efc0739d`** của **Tab C** (`YL-017` restage 75 hư từ trong `content/stage-{1..4}/words.json`) mà **chưa chạy `npm run prereq:generate`**, nên `content/prereq-map.json` còn giữ checksum cũ (`7aae380b8d5a30fd` thay vì `7732f399f118e479`). Cổng fail-early Bước `#5` (Tab K cắm ở `0d01700f`) đã bắt đúng lỗi thật chỉ sau **`1,0s`**.
- **Xác nhận đã xử lý dứt điểm:** Commit **`bd95e9b4`** của Tab K đã đồng bộ `content/prereq-map.json` (`checksum = 7732f399f118e479`); sang Run kế tiếp **`#48318074775` (`384c5e6a`)**, Bước `#5 Run Prerequisite DAG Drift Guard` đã **PASS (`0,0s`)** cùng toàn bộ Bước `#6–#16` (**100% XANH**)! *(Lưu ý phòng tái diễn: mọi commit của Tab C sửa `content/stage-*/words.json` hoặc `lessons.json` — kể cả đợt `MỚI-12E` đang thi công trên working tree — BẮT BUỘC chạy `npm run prereq:generate` trước khi commit để commit tài liệu phía sau luôn xanh.)*

### 1B. Trực Run mới nhất `#48318074775` (`384c5e6a`) & Trạng thái Live / Gương / Đợt sửa D1–D12

| Kênh / Hạng mục | Trạng thái hiện tại | Bằng chứng đo thực tế |
|---|---|---|
| **Run `#48318074775` (`384c5e6a`)** | **Bước `#1–#16` XANH 100% · Chặn ĐỎ có chủ đích ở Bước `#17` (`7,0s`)** | Toàn bộ 12 cổng QA tĩnh/kho (`#5 prereq:check` `0s`, `#6 qa:content` `1s`, `#7 qa:readings` `1s`, `#8 qa:audio` `2s`, `#9 qa:strokes` `1s`, `#10 qa:regression` `0s`, `#11 qa:profile` `0s`, `#12 qa:secrets` `0s`, `#13 qa:xss` `0s`, `#14 qa:assets` `0s`, `#15 qa:anonymity` `1s`, `#16 qa:fonts` `0s`) đều **PASS**. Bước **`#17 Run 3-Language Display-Toggle, Feedback, Error-Recovery & Back-Nav Gate`** (`npm run qa:display-toggles`, `bd95e9b4`) **chặn deploy đúng mục tiêu (`7,0s`)** vì 2 lỗi thật phía **Tab B** chưa hạ cánh commit vá: **`MỚI-12F` Lớp `(a)`** (Test 5: Pinyin/IPA/Romaji tự bật lại khi hiện `.feedback-bar` tại `DuoLessonScreen.ts:1720,1807` & `LangLessonScreen.ts:1466,1543`) và **`MỚI-12G` Lớp `(c)`** (Test 7: nút quay lại `✕` hardcode `#/path` tại `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`, `AppShell.ts:759`). |
| **Live chính (`https://yubao.online`)** | **AN TOÀN Ở `yubao-lang-v12:a870568` (2 run xanh liên tiếp `#48313964402` + `#48315608006`)** | `verify-live-deploy` **PASS `attempt 1/4`** (`a870568b`, `yubao-lang-audio-v4`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200 OK`). |
| **Gương Cloudflare (`https://yubao-lang-mirror.pages.dev`)** | **Sync #7 (`18a1bdf5`, `770696d`, đi trước live 1 nhịp)** | `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**. Đang giữ nguyên chờ đợt sửa `D1–D12` của A/B/C hạ cánh & CI deploy xanh để kéo live và gương về khớp nhau 100% + chạy lại `qa:mirror --strict-sha`. |
| **Tiến độ đợt sửa `D1–D12` của A/B/C trên working tree** | **ĐANG THI CÔNG (chưa commit)** | • **Tab B:** đang sửa `src/router.ts` + `src/services/d1RouterErrorRecovery.test.ts` (`D1`), chưa commit bản vá `MỚI-12F` `(a)` & `MỚI-12G` `(c)` & `MỚI-12H` (`stop-on-navigate`).<br>• **Tab C:** đang sửa `content/stage-{1..4}/{words,lessons,readings}.json` + `scripts/verify-content-readings.mjs` + `audioBlockGates.test.ts` (`MỚI-12E`, nhớ chạy `npm run prereq:generate` trước khi commit!).<br>• **Tab K:** chưa báo sẵn sàng nghiệm thu cuối cho tới khi các bản sửa D của A/B/C commit xong và trọn bộ CI + `qa:display-toggles` (`14/14`) chạy XANH toàn tuyến. |

---

## 2. Bộ Cổng Nghiệm Thu Lượt 12 (Đối chiếu cây `HEAD = 7aefb3d3+`)

### 2A. Khối 1 — 13 mã giữ chờ từ Lượt 11 (`docs/audit/LUOT-12-PHAM-VI.md`)

| # | Mã | Lệnh cổng QA / File test tự động | Trạng thái |
|---:|---|---|---|
| 1 | **`YL-011`** | `npx vitest run src/services/yl011NoPenaltyPolicy.test.ts src/services/yl011NoPenaltyUi.test.ts src/services/wave2Cluster2Economy.test.ts src/services/dt2055To083TabBBatch3.test.ts` | **PASS** |
| 2 | **`YL-016`** *(+ `YL-017` `efc0739d`)* | `npm run prereq:check && npm run qa:readings` + `npx vitest run src/services/yl016ReadingCoverage.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (đã đồng bộ `prereq-map.json` `7732f399`) |
| 3 | **`YL-042` / `YL-127`** | `npm run qa:readings` + `npx vitest run src/services/yl042ThreeLayerProgress.test.ts` | **PASS** |
| 4 | **`YL-105`** | `npx tsc --noEmit` + `npx vitest run src/services/yl105NearSynonymEngine.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (chờ nội dung `YL-151`) |
| 5 | **`YL-111`** *(+ `DT2-020`)* | `npm run qa:fonts && npm run build && npm run qa:fonts:dist` + `npx vitest run src/services/yl111FontLang.test.ts` | **PASS** (đã xanh CI) |
| 6 | **`YL-143`** | `node scripts/extract-zh-f0-contours.mjs --verify` + `npx vitest run src/services/yl143ToneF0Core.test.ts src/services/yl143ToneContourOverlayUi.test.ts src/services/yl142ToneBreakdownUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS A+B+C (`6d739b97`)** (còn UAT iPhone thật) |
| 7 | **`YL-146`** | `npm run qa:anonymity` + `npx vitest run src/services/yl146BotGd2Engine.test.ts src/services/yl146TelemetryToggleUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS lõi** *(tách `MỚI-12D`)* |
| 8 | **`YL-154`** | `node scripts/extract-waveform-peaks.mjs --verify` + `npx vitest run src/services/yl154ExtensiveListening.test.ts src/services/yl154RetentionAndDrillsEngine.test.ts src/services/yl154RetentionWaveformDrillsUi.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/blockKReleaseGates.test.ts` | **PASS A+B+C (`2f294fb7`, `8.161/8.161` peaks)** |
| 9 | **`YL-155`** | `npx vitest run src/services/yl155FsrsOptimizer.test.ts src/services/wave3GradingAndFsrs.test.ts src/services/wave12ProductionWiringProbe.test.ts src/services/threeLangCoreLoopProbe.test.ts` | **PASS** (+ telemetry UI `17c2bc4d`) |
| 10 | **`YL-156`** | `npx vitest run src/services/yl156CloudBackupAndQueue.test.ts src/services/yl156SyncIndicatorUi.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** (+ LangShell sync indicator `17c2bc4d`) |
| 11 | **`DT2-016`** | `npm run qa:audio` + `npx vitest run src/services/audioBlockGates.test.ts` | **PASS** (`SW v4` live) |
| 12 | **`DT2-021`** | `npm run qa:profile` + `npx vitest run src/services/dt2021StageChunkLoader.test.ts src/services/wave12ProductionWiringProbe.test.ts` | **PASS** |

### 2B. Khối 2 (`3` mã `RÚT V2`), Khối 3 (`8` mã mới `MỚI-12A..H`) & Khối 4 (`4` UAT)

| Mã | Lệnh cổng QA / File test tự động | Trạng thái trên `HEAD` |
|---|---|---|
| **`YL-144` / `YL-147` / `DT2-012`** | `npx vitest run src/services/yl144FeatureFlagGate.test.ts src/services/yl135_140_141ComplianceEngine.test.ts` | **PASS (`5/5`)** |
| **`MỚI-12A`** | `npm run qa:readings` + `npx vitest run src/services/dt2018AdaptiveIpaGuard.test.ts` | **PASS (`3/3`)** |
| **`MỚI-12B` / `12D`** | *(Chờ Gaia mở mã)* | Chờ mở mã |
| **`MỚI-12C` + `UAT-BUG-004`** | `npm run qa:display-toggles` (`listenTapAndAllKindsPhoneticToggle.test.ts` 3/3 PASS `4a603a71`) | **PASS vế `listen-tap`** |
| **`MỚI-12E`** *(thẻ↔ví dụ ZH)* | `npm run qa:readings && npm run prereq:check` + `audioBlockGates.test.ts` | Tab C đang thi công trên working tree |
| **`MỚI-12F` (Lớp `a`) & `MỚI-12G` (Lớp `c`)** | `npm run qa:display-toggles` (Test 5 & Test 7 trong `displayToggleWiringGate.test.ts`, **chặn CI Bước `#17`**) | **ĐANG CHẶN ĐỎ CHỜ TAB B VÁ** *(Lớp `b` Test 6 PASS; Tab B đang làm `d1RouterErrorRecovery`)* |
| **`MỚI-12H`** *(stop-on-navigate)* | Vế đĩa Tab C sạch `100%` (`7558e567`); chờ Tab B vá `router.ts` + test `stop-on-navigate` | Chờ Tab B |
| **`UAT-BUG-001` / `002` / `003`** | Đã lên live `a870568b` + GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200` | Chờ User xác nhận máy thật |
| **12 Cổng QA tĩnh/kho local** | `qa:content`, `qa:audio`, `qa:strokes`, `qa:regression` (`176/176` `100%`), `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:twa`, `qa:domain-tls` | **12/12 PASS** |
