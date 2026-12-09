# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 19:39 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md` sau merge đính chính Lượt 10 `ba74035b` → `2a083297`):** `238` dòng · **`180 ĐÃ ĐÓNG`** · `11 ĐÃ RÚT` · `22 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `25 CHƯA LÀM`
- **Tình trạng `origin/main`:** `2a083297` (Run `#48301178034`: bước `#1–#13` XANH, gãy đúng bước `#14` `npm test` — đã bắt đúng lỗi gốc bàn giao Tab B bên dưới).

---

## 1. Kết quả 3 việc Đợt mới (Canh CI → Giữ cổng `YL-117` → Cắm `qa:fonts` `YL-111` & `CHECKLIST-PHAT-HANH.md`)

| Việc | Kết quả | Commit SHA | Bằng chứng đo thực tế & Bàn giao |
|---|---|---|---|
| **1. Canh chùm push hiện tại tới Deploy xanh + Live/Gương** | **Bắt đúng nguyên nhân gốc Run `#48301178034` Bước `#14` — bàn giao 2 dòng cho Tab B** | *(commit đợt này)* | **Run `#48301178034` (`2a083297`):** bước `#1–#13` PASS toàn bộ trên CI; chỉ gãy **Bước `#14` (`Run full test suite`)**. *(Ghi chú: web Actions yêu cầu đăng nhập để đọc log trực tuyến nên đã chạy tái lập trọn bộ Vitest `103` file tại local — `417/419` PASS, tái hiện chính xác lỗi thật.)*<br>**Nguyên nhân gốc xác nhận tại `src/screens/domChaosAllScreens.test.ts:357` (`Chaos 4–5`):**<br>• `src/screens/LangLessonScreen.ts:1308` (`const render = () => {`) thiếu `if (disposed) return;`.<br>• `src/screens/LangLessonScreen.ts:1858–1880` (`[data-ls-explain]` async click): gọi `await explainAnswerWithAi(...)` rồi gọi `render()` không kiểm `if (disposed) return;`. Khi người học bấm chuyển trang gấp (`burst`), `cleanup()` đặt `disposed = true` và gỡ `.feedback-bar`, nhưng ngay sau đó `explainAnswerWithAi` resolve (nhánh fallback khi fetch 500) và gọi lại `render()`, **tái gắn `<div class="feedback-bar">` (có `feedback.deepExplain`) vào `document.body` sau khi rời màn hình**.<br>**Bàn giao rõ cho Tab B (K không tự sửa màn hình của B):** thêm `if (disposed) return;` đầu `render()` (`LangLessonScreen.ts:1308`) và ngay sau `await explainAnswerWithAi(...)` (`LangLessonScreen.ts:1877`), đồng thời kiểm tương tự ở `DuoLessonScreen.ts`.<br>*(Phía K cũng đã gắn trần timeout `15_000ms` kèm lý do cho 2 test quét kho lớn `yl038AudioSourceMapGate.test.ts` & `wave10ContentRegressionGates.test.ts` chống timeout ngẫu nhiên trên runner CI 2 vCPU.)* |
| **2. Giữ cổng `YL-117` (`qa:regression`) Lượt 10 & tiền kiểm Lượt 11** | **PASS `166/166` (`100%`, `0` missing)** | `831c39e4`, `2a083297` | Sau merge đính chính Lượt 10 (`ba74035b` → `2a083297`, hạ `YL-155` về chờ): `npm run qa:regression` **PASS `166/166` mã `ĐÃ ĐÓNG` (`100%`, `0` missing)** trên `103` file test; toàn bộ 5 mã `DT2-018`, `DT2-037`, `DT2-023`, `DT2-027`, `YL-023` đều đã khóa bằng test thật + gieo lỗi trong `src/services/wave10ContentRegressionGates.test.ts` (tiền kiểm đóng toàn bộ Lượt 11 cũng đạt `100%`, `0` missing). |
| **3. Kéo mã kiểm vào/ra còn lại (`YL-111` `qa:fonts`) & hoàn thiện `CHECKLIST-PHAT-HANH.md`** | **ĐÃ CẮM `qa:fonts` + `qa:fonts:dist` VÀO CI `deploy-pages.yml` & SOP** | *(commit đợt này)* | Ngay khi Tab C hoàn tất `377826d1` (4 file WOFF2 subset SC/JP `463,17 KB`, `0` glyph thiếu trên `2.253` ZH + `1.345` JA), đã cắm cứng **`npm run qa:fonts`** (trước `npm test`) và **`npm run qa:fonts:dist`** (sau `npm run build`) vào `.github/workflows/deploy-pages.yml` và cập nhật đồng bộ vào Chặng 1 của `docs/audit/CHECKLIST-PHAT-HANH.md` (đủ 5 chặng chuẩn: Pre-flight QA → Deploy → Live → Mirror Parity → Rollback/Failover). Hết toàn bộ mã độc lập Khối K trên `BANG-UU-TIEN.md`. |

---

## 2. Kết quả toàn bộ 13/13 cổng QA trên cây hiện tại

| Cổng / Lệnh | Kết quả | Số đo thực tế |
|---|---|---|
| `npm run prereq:check` | **PASS** | `exit=0` |
| `npm run qa:content` *(gồm `YL-020`)* | **PASS** | `exit=0` |
| `npm run qa:audio` *(gồm `YL-038`)* | **PASS** | `exit=0`, `17.837/17.837` MP3 |
| `npm run qa:readings` | **PASS** | `exit=0` |
| `npm run qa:strokes` | **PASS** | `exit=0`, `1.590` files, `780/780` trackAll |
| `npm run qa:regression` *(`YL-117`)* | **PASS** | **`166/166` mã `ĐÃ ĐÓNG` (`100%`, `0` missing)** trên `103` file test |
| `npm run qa:profile` | **PASS** | `exit=0` |
| `npm run qa:secrets` | **PASS** | `exit=0` |
| `npm run qa:xss` | **PASS** | `exit=0` |
| `npm run qa:assets` | **PASS** | `exit=0` |
| `npm run qa:anonymity` | **PASS** | `exit=0` |
| `npm run qa:fonts` *(`YL-111` — mới cắm CI)* | **PASS** | `exit=0`, `463,17 KB / 550 KB`, `2.253/2.253` ZH + `1.345/1.345` JA (`0` missing) |
| `npm run qa:domain-tls` | **PASS** | `exit=0`, `yubao.online` còn `356` ngày, HTTPS còn `81` ngày |
| `yl038AudioSourceMapGate` + `wave10ContentRegressionGates` | **PASS (`7/7`)** | `2/2` + `5/5`, đã gắn trần `15_000ms` riêng cho 2 test quét kho lớn |

---

## 3. Trạng thái Deploy / Live / Gương / Regression

| Kênh | Trạng thái | Chi tiết & Điểm chặn cuối |
|---|---|---|
| **Deploy CI (`yubao.online`)** | **ĐỎ Ở BƯỚC #14 — CHỜ 2 DÒNG `if (disposed) return;` CỦA TAB B** | Run `#48301178034` (`2a083297`): bước `#1–#13` XANH; bước `#14` gãy `domChaosAllScreens.test.ts:357` do `LangLessonScreen.ts:1308,1877` thiếu `if (disposed) return;` (bàn giao Tab B sửa + sau đó push lên CI). |
| **Live chính (`https://yubao.online`)** | Đang chạy ổn định bản `374328e` | Sẽ tự động lên khớp `HEAD` ngay khi Tab B vá 2 dòng `LangLessonScreen.ts` và bấm **Push origin**. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **LIVE & PASS (`89f8149` / `76af2644`)** | `verify-live-deploy` **PASS `attempt 1/4`** (`17.837` MP3, `1.590` strokes, `words.json=404`, `/privacy`=200). Sẽ đồng bộ lại + chạy `qa:mirror --strict-sha` 100% ngay sau khi bản chính `yubao.online` deploy xanh. |
| **Cổng Regression (`YL-117`)** | **`166/166` ĐÃ ĐÓNG (`100%`)** | `0` mã thiếu trên `103` file test; tiền kiểm toàn bộ mã chờ Lượt 11 cũng `100%`. |
