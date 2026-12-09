# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:07 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy / Live / Gương / Regression

| Kênh | Trạng thái | Commit / Số đo thực tế | Điểm chặn cuối / Bước tiếp |
|---|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **Run `#48308183853` (`647bb583`) ĐỎ ĐÚNG BƯỚC `#15` (Step `#1–#14` XANH)** | Đã xác minh: bản tách 3 file quét nặng sang bước nối tiếp (`8ec09f29`) chạy **`0` timeout** (`3/3` file nối tiếp `26/26` PASS; `103/104` file song song `416/417` PASS). | **Còn đúng 1 dòng duy nhất của Tab B:** `src/screens/ProfileScreen.ts:110` (`await loadStageWords(stage).catch(() => [])`) vi phạm cổng `DT2-050` (`blockKReleaseGates.test.ts:353`). Ngay khi Tab B đổi sang `loadWithVaultFallback(...)` + User bấm **Push origin**, CI sẽ XANH 100% lên live! |
| **Live chính (`https://yubao.online`)** | **Ổn định bản cũ (chờ CI xanh)** | `yubao-lang-v12:374328e` (`17.820` MP3, `1.588` strokes, `audioCacheName=v3`) | Lên khớp `HEAD` (kèm `yubao-lang-audio-v4` xả sạch MP3 cũ) ngay sau khi Tab B sửa dòng `ProfileScreen.ts:110` + Push. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **LIVE & PASS (`89f8149` / `76af2644`)** | `17.837` MP3, `1.590` strokes, `words.json=404`, `/privacy=200` | Đồng bộ lại bản `yubao-lang-audio-v4` & chốt `qa:mirror --strict-sha` 100% ngay khi `yubao.online` lên bản mới. |
| **Cổng Regression (`YL-117`)** | **PASS `176/176` (`100%`, `0` missing)** | Quét `107` file test trên toàn bộ `189` mã `ĐÃ ĐÓNG` (`176` mã sửa code + `13` mã chấp nhận rủi ro) | Đã vá `parseClosedCodesFromBoard()` trong `scripts/verify-regression-gate.mjs` để bắt **trọn 9/9 mã Lượt 11** (`ĐÃ ĐÓNG *(Lượt 11: ...)*`), nâng kiểm soát thật từ `166 → 176`. |

---

## 1. Chi tiết 3 việc Đợt mới

### Việc 1 — Trực deploy & cô lập bước gãy của Run `#48308183853` (`647bb583`)
- Run `#48308183853` (`origin/main = 647bb583`) đã **PASS trọn bộ bước `#1–#14`** (gồm `qa:content`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`), chỉ gãy **Bước `#15` (`Run parallel test suite`)** do đúng 1 lỗi không phải timeout: `src/screens/ProfileScreen.ts:110` (`loadStageWords(stage).catch(() => [])`) bị cổng `DT2-050` trong `blockKReleaseGates.test.ts:353` bắt cứng.
- Không tự sửa màn hình của Tab B; giữ bàn giao rõ cho Tab B đổi dòng `110` sang `loadWithVaultFallback(...)`.

### Việc 2 — Rà & nâng cấp cổng `YL-117` (`qa:regression`) cho toàn bộ 9 mã Lượt 11
- Phát hiện điểm mù nhỏ ở `scripts/verify-regression-gate.mjs:34`: regex cũ (`\|\s*ĐÃ ĐÓNG\s*\|`) bỏ qua các dòng đóng có ghi chú nghiệm thu (`ĐÃ ĐÓNG *(Lượt 11: ...)*`), khiến 10 mã (`DT2-023` + 9 mã Lượt 11) không nằm trong bộ đếm `166`.
- Đã sửa `parseClosedCodesFromBoard()` bắt mọi dòng `ĐÃ ĐÓNG` không phải `chấp nhận rủi ro` và xác minh **9/9 mã Lượt 11 đều có test thật đang chạy**:
  - `YL-023` → `src/services/wave10ContentRegressionGates.test.ts`
  - `YL-038` → `src/services/yl038AudioSourceMapGate.test.ts`
  - `YL-048` → `src/services/audioBlockGates.test.ts`
  - `YL-073` → `src/services/audioBlockGates.test.ts`
  - `YL-100` → `src/services/yl100MockExam.test.ts`, `src/services/yl100MockTestUi.test.ts`
  - `YL-142` → `src/services/yl142ToneBreakdownEngine.test.ts`, `src/services/yl142ToneBreakdownUi.test.ts`
  - `YL-145` → `src/services/yl145ErrorBotEngine.test.ts`, `src/services/yl145SessionDiagnosticUi.test.ts`
  - `DT2-027` → `src/services/audioBlockGates.test.ts`, `src/services/wave10ContentRegressionGates.test.ts`
  - `DT2-042` → `src/services/dt2042EnConceptCrossRef.test.ts`
- Kết quả sau sửa: **`npm run qa:regression` PASS `176/176` (`100%`, `0` missing trên `107` file test)**.

### Việc 3 — Hoàn tất việc P0 cuối cùng trên `BANG-UU-TIEN.md` của Tab K (`YL-048` bump `SW_AUDIO_CACHE_NAME v3 → v4`)
- Vì `YL-048` (cùng `YL-073`) đã `ĐÃ ĐÓNG` ở Lượt 11 và `audioBlockGates.test.ts` đang sạch trên cây, đã nâng đồng bộ **`yubao-lang-audio-v3` → `yubao-lang-audio-v4`** tại:
  - `src/config/releaseVersion.ts:12` (`SW_AUDIO_CACHE_NAME`)
  - `public/sw.js:3` (`AUDIO_CACHE`)
  - `src/services/securityWave3Gates.test.ts:481` & `src/services/audioBlockGates.test.ts:300-302`
- Xác minh: `npx tsc --noEmit` (**0 lỗi**), `npm run qa:twa` (**PASS**), `npm run qa:regression` (**176/176 PASS**), và **7/7 bộ test liên quan (`59/59` test) PASS** (`audioBlockGates`, `releaseOpsGates`, `securityWave3Gates`, `groupARegressionGates`, `wave4BlockKGates`, `wave5StorageAndWorksheet`, `yl084QuotaStorage`).
- **Hết 100% việc chủ động của Tab K trên `BANG-UU-TIEN.md`** (chỉ còn đợi Tab B vá `ProfileScreen.ts:110` + Push để xác nhận live xanh & đồng bộ gương `--strict-sha`).
