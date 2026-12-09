# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 21:08 (+07:00)

---

## 1. Trực CI Đợt Sửa D (`D1–D12`) & 2 Điểm Chặn Cuối Trước Khi Tuyên Bố Sẵn Sàng Lượt 12

### 1A. Tiến độ từng Run CI mới nhất
- **Run `#48313964402` (`9f91e3ed`) & `#48315608006` (`a870568b`):** **2 run liên tiếp XANH toàn tuyến** → live `https://yubao.online` đang chạy an toàn ở **`yubao-lang-v12:a870568`** (`verify-live-deploy` PASS `1/4`).
- **Run `#48317560846` (`770696d7`):** ĐỎ ở Bước `#5` (`prereq:check`, `1,0s`) do `efc0739d` quên chạy `prereq:generate` — **ĐÃ XỬ LÝ DỨT** ở `bd95e9b4` (`prereq:check` xanh liên tiếp `0,0s` từ đó tới nay, kể cả sau `f10d2bf4`).
- **Run `#48318074775` (`384c5e6a`):** `#1–#16` XANH 100%; dừng đúng mục tiêu ở Bước `#17` (`qa:display-toggles`, `12/14` PASS: bắt đỏ `MỚI-12F` Lớp `a` + `MỚI-12G` Lớp `c`).
- **Run `#48319211099` (`25177d90` — có `D1` `ef2280d1`, `D2` `25177d90`, `MỚI-12E` `f10d2bf4`):** `#1–#16` XANH 100%; ở Bước `#17` (`qa:display-toggles`), **Test 5 (`D2` / Lớp `a`) ĐÃ CHUYỂN XANH (`127ms`)**, nâng tỷ lệ lên **`13/14` PASS**, chỉ còn duy nhất **Test 7 (`MỚI-12G` / Lớp `c`)** chặn deploy!

### 1B. Đúng 2 điểm chặn còn lại cần **Tab B** chốt để CI XANH toàn tuyến & đồng bộ gương về khớp live

| # | Bước CI bị chặn | Vị trí & Lỗi nguyên văn | Chủ sở hữu & Cách chốt 1 nhịp |
|---:|---|---|---|
| **1** | **Bước `#17`** (`npm run qa:display-toggles` — **`13/14` PASS**) | `src/services/displayToggleWiringGate.test.ts:851` — Test 7 (`MỚI-12G` Lớp `c`): `expected '#/path' to be '#/review'` | **Tab B:** hoàn tất lưu `previousRouteHash` trong `src/router.ts` & truyền vào nút quay lại `✕` (`AppShell.ts:759`, `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`) để `qa:display-toggles` đạt **`14/14` PASS**. |
| **2** | **Bước `#18`** (`Run parallel test suite` — mới phát sinh sau `173c7332`) | `src/services/d2FeedbackAndPeekRespectToggle.test.ts:145`: `expected '你 = bạn (tự sửa đúng sau gợi ý)' not to match /\([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*\)/i` | **Tab B:** tương tác giữa `25177d90` (Tab B) và `173c7332` (`D6+D7` Tab A thêm hậu tố `(tự sửa đúng sau gợi ý)`): ký tự tiếng Việt **`ú`** trong chữ **`đúng`** bị regex bắt nhầm là dấu thanh Pinyin! Sửa 1 dòng regex ở `d2FeedbackAndPeekRespectToggle.test.ts:145` (ví dụ chỉ kiểm cụm ngoặc ngay sau Hán tự `/[\u4E00-\u9FFF]\s*\([^)]*[āáǎà...][^)]*\)/i` hoặc loại bỏ chuỗi `(tự sửa đúng sau gợi ý)` trước khi match). |

*(Ghi nhận đồng thời trên working tree lúc `21:07`: Tab A đang thi công `MỚI-12D` `recheckMoi12dTelemetryConsumer.test.ts`, Tab B đang thi công `DuoLessonScreen.ts`/`LangLessonScreen.ts`/`LangPathScreen.ts`/`LearningPathScreen.ts`.)*

---

## 2. Kết Quả Đo Trọn Bộ Cổng Lượt 12 Trên Cây `HEAD = 614f3a95 / 173c7332`

| # | Cổng / Bộ Test | Kết quả đo thực tế | Ghi chú |
|---:|---|---|---|
| 1 | `npx tsc --noEmit` | **PASS (`exit=0`)** | 0 lỗi TypeScript toàn repo |
| 2 | `npm run prereq:check` | **PASS (`exit=0`)** | `checksum = 7732f399f118e479` (khớp sau `efc0739d` & `f10d2bf4`) |
| 3 | `npm run qa:content` | **PASS (`exit=0`)** | 4-Gate Content Dictionary QA |
| 4 | `npm run qa:readings` | **PASS (`exit=0`)** | Phủ cả `MỚI-12E` (`zhCardExamplePinyin` 16.539 cặp + 46 luật đa âm) & `YL-017` |
| 5 | `npm run qa:audio` | **PASS (`exit=0`)** | Phủ cả cổng chống lẫn clip `63b6ed49` (`17.837/17.837` MP3, `0` collision) |
| 6 | `npm run qa:strokes` | **PASS (`exit=0`)** | `1.590` file nét |
| 7 | `npm run qa:regression` (`YL-117`) | **PASS (`176/176` = `100%`, `0` missing)** | Quét `116+` file test |
| 8 | `npm run qa:profile` (`YL-036`) | **PASS (`exit=0`)** | `0` sai lệch kiểm kê |
| 9 | `npm run qa:secrets` (`YL-134`) | **PASS (`exit=0`)** | 0 key hardcode |
| 10 | `npm run qa:xss` (`YL-136`) | **PASS (`exit=0`)** | Sanitization gate |
| 11 | `npm run qa:assets` (`DT2-047`) | **PASS (`exit=0`)** | OG/Twitter meta + icon census |
| 12 | `npm run qa:anonymity` (`YL-137`) | **PASS (`exit=0`)** | K-anonymity gate |
| 13 | `npm run qa:fonts` (`YL-111`) | **PASS (`exit=0`)** | 4 WOFF2 `463,17 KB`, `0` missing glyph |
| 14 | `npm run qa:twa` | **PASS (`exit=0`)** | Sẵn sàng Store/TWA Bước 1 |
| 15 | `npm run qa:domain-tls` (`YL-120/121`) | **PASS (`exit=0`)** | Tên miền `355d`, TLS `81d` |
| 16 | `npm run qa:display-toggles` (mở rộng `(a)/(b)/(c)`) | **13/14 PASS · 1 FAIL (`Test 7` `MỚI-12G`)** | Chờ Tab B vá nút `✕` (`MỚI-12G`) |
| 17 | Parallel test suite (`113` file trước `173c7332`) | **113/113 file · 449/449 PASS (`88,70s`)** | Sau `173c7332`: phát sinh 1 ca regex giả ở `d2FeedbackAndPeekRespectToggle.test.ts:145` (Tab B) |
| 18 | Cụm test mới đợt D (`D1`, `D5`, `D6+D7`) | **`d1RouterErrorRecovery` 3/3 · `recheckD5` 3/3 · `recheckD6D7` 3/3 PASS** | `d2FeedbackAndPeekRespectToggle`: 1/2 PASS (lỗi dòng 145 do chữ `đúng`) |
| 19 | Isolated Step B: `deepSessionAudit.test.ts` | **PASS (`2/2`, `2,66s`)** | `2.349` ZH + `4.710` EN/JA câu, `bugs = 0` |
| 20 | Isolated Step C: `audioBlockGates.test.ts` | **PASS (`24/24`, `17,25s`)** | Gồm `YL-017`, `MỚI-12E`, chống lẫn clip 3 ngôn ngữ |
| 21 | `verify-mirror-parity` (Sync #7 `18a1bdf5`) | **Chuẩn PASS (`0` sai lệch 9/9) · `--strict-sha` chờ deploy kế** | Gương đang ở `770696d` (mới hơn live `a870568` 1 nhịp), sẽ kéo về khớp ngay sau deploy xanh đợt D |
