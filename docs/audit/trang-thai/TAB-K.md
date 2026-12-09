# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 21:12 (+07:00)

---

## 1. Chế độ Chốt Lượt 12 & 2 Điểm Chặn Cuối Trước Khi Chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`

### 1A. Chuỗi Run CI & trạng thái Live / Gương hiện hành
- **Run `#48313964402` (`9f91e3ed`) & `#48315608006` (`a870568b`):** **2 run liên tiếp XANH toàn tuyến** → live `https://yubao.online` đang chạy an toàn ở **`yubao-lang-v12:a870568`** (`verify-live-deploy` PASS `attempt 1/4`, `yubao-lang-audio-v4`).
- **Run `#48317560846` (`770696d7`):** ĐỎ ở Bước `#5` (`prereq:check`, `1,0s`) do `efc0739d` chưa chạy `prereq:generate` — **ĐÃ XỬ LÝ DỨT** ở `bd95e9b4` (`prereq:check` xanh `0,0s` liên tiếp từ đó tới nay).
- **Run `#48318074775` (`384c5e6a`), `#48319211099` (`25177d90`), `#48319842047` (`173c7332`), `#48320518420` (`eb7623c7` đang chạy):** Bước `#1–#16` XANH 100%; dừng tại Bước `#17` (`qa:display-toggles`, `13/14` PASS) chờ Tab B chốt nốt 2 điểm chặn bên dưới.
- **Gương Cloudflare (`https://yubao-lang-mirror.pages.dev`):** Sync #7 (`18a1bdf5`, `770696d`, `qa:mirror` chuẩn PASS `0` sai lệch 9/9) đang mới hơn live `a870568` 1 nhịp — sẽ đồng bộ Sync #8 kéo về khớp 100% + chạy `--strict-sha` ngay khi deploy xanh bản cuối Lượt 12.

### 1B. Đúng 2 điểm chặn phía **Tab B** để mở khoá CI XANH toàn tuyến & chốt `CÂY CUỐI LƯỢT 12`

| # | Bước CI bị chặn | Vị trí & Lỗi nguyên văn | Chủ sở hữu & Cách chốt |
|---:|---|---|---|
| **1** | **Bước `#17`** (`npm run qa:display-toggles` — **`13/14` PASS**) | `src/services/displayToggleWiringGate.test.ts:851` — Test 7 (`MỚI-12G` Lớp `c`): `expected '#/path' to be '#/review'` | **Tab B:** lưu `previousRouteHash` trong `src/router.ts` & truyền vào nút quay lại `✕` (`AppShell.ts:759`, `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`) → `qa:display-toggles` đạt **`14/14` PASS**. |
| **2** | **Bước `#18`** (`Run parallel test suite` — mới phát sinh sau `173c7332`) | `src/services/d2FeedbackAndPeekRespectToggle.test.ts:145`: `expected '你 = bạn (tự sửa đúng sau gợi ý)' not to match /\([^)]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^)]*\)/i` | **Tab B:** tương tác giữa `25177d90` (Tab B) và `173c7332` (`D6+D7` Tab A thêm hậu tố `(tự sửa đúng sau gợi ý)`): chữ tiếng Việt **`đúng`** có ký tự **`ú`** trùng dải regex dấu thanh Pinyin! Sửa 1 dòng regex ở dòng `145` (yêu cầu Hán tự trước ngoặc hoặc bỏ cụm `(tự sửa đúng sau gợi ý)` trước khi match). |

*(Tiến độ đợt D lúc `21:11`: Tab A đã xong `D5` `614f3a95`, `D6+D7` `173c7332`, `MỚI-12D` `b54b9f99`; Tab C đã xong `YL-017` `efc0739d`, `MỚI-12E` `f10d2bf4`, chống lẫn clip `63b6ed49`, hồ sơ F0 `二` `985ad181`; Tab B đã xong `D1` `ef2280d1`, `D2` `25177d90`, `MỚI-12C` `508eec7e`, `D8+D9` `eb7623c7`, đang thi công `D10` `d10DictationMeaningViUi.test.ts` + còn `MỚI-12G` & vá dòng `145`.)*

---

## 2. Kết Quả Đo Bộ Cổng Lượt 12 Trên Cây `173c7332 / eb7623c7`

| # | Cổng / Bộ Test | Kết quả đo thực tế | Ghi chú |
|---:|---|---|---|
| 1 | `npx tsc --noEmit` | **PASS (`exit=0`)** | 0 lỗi TypeScript |
| 2 | `npm run prereq:check` | **PASS (`exit=0`)** | `checksum = 7732f399f118e479` |
| 3 | `qa:content` · `qa:readings` · `qa:audio` · `qa:strokes` · `qa:profile` · `qa:secrets` · `qa:xss` · `qa:assets` · `qa:anonymity` · `qa:fonts` · `qa:twa` · `qa:domain-tls` | **12/12 PASS (`exit=0`)** | Đã bao gồm `YL-017`, `MỚI-12E`, chống lẫn clip `63b6ed49` |
| 4 | `npm run qa:regression` (`YL-117`) | **PASS (`176/176` = `100%`, `0` missing)** | Quét `116+` file test |
| 5 | `npm run qa:display-toggles` (mở rộng `(a)/(b)/(c)`) | **13/14 PASS · 1 FAIL (`Test 7` `MỚI-12G`)** | Lớp `(a)` `D2` PASS `127ms`, Lớp `(b)` `D1` PASS `62ms`; chờ Tab B vá `MỚI-12G` |
| 6 | Parallel test suite (`113` file trước `173c7332`) | **113/113 file · 449/449 PASS (`88,70s`)** | Sau `173c7332`: phát sinh 1 ca regex giả ở `d2FeedbackAndPeekRespectToggle.test.ts:145` |
| 7 | `deepSessionAudit.test.ts` (Bước `#20` cô lập) | **PASS (`2/2`, `2,66s`)** | `2.349` ZH + `4.710` EN/JA câu, `bugs = 0` |
| 8 | `audioBlockGates.test.ts` (Bước `#21` cô lập) | **PASS (`24/24`, `17,25s`)** | Gồm `YL-017`, `MỚI-12E`, chống lẫn clip `90/90` Whisper |

---

## 3. Rà Soát Các Cổng / Test Quét Nặng Dễ Chập Chờn & Phương Án Ổn Định (Đợt kiểm tra chủ động)

*(Ghi sổ theo dõi chủ động — chưa chỉnh sửa code vì các nhóm dưới hiện không chặn deploy; sẵn sàng áp dụng ngay khi thời lượng chạm ngưỡng cảnh báo.)*

| # | Cổng / File Test | Thời lượng đo & Trần hiện tại | Nguy cơ chập chờn / phình tải | Phương án ổn định (ít rủi ro, giữ 100% độ phủ) |
|---:|---|---|---|---|
| **1** | `src/services/wave1EngineGuards.test.ts` *(CI Bước `#19`)* | **`~87,2s`** local / `~35s` CI · trần `180s`/test · `5 phút`/bước | Quét vét cạn `4 stage × mọi topic × mọi lesson × 20 seed` cho cả 3 ngôn ngữ (`ZH 34,3s`, `EN 27,2s`, `JA 23,5s`); khi Tab C mở rộng kho ở `YL-015`/`DT2-036`/`DT2-043`, thời lượng sẽ tiếp tục tăng. | Đã tách cô lập Bước `#19` (`maxForks=1`). Nếu vượt `120s` trên CI → tách 3 file theo ngôn ngữ (`wave1EngineGuards.{zh,en,ja}.test.ts`) + cache `prereqMap`/JSON đĩa trong `beforeAll` thay vì nạp lại mỗi `it()`. |
| **2** | `src/services/audioBlockGates.test.ts` *(CI Bước `#21`)* | **`17,25s`** local (`24` test) · `5 phút`/bước | Gọi lặp lại `verifyAllContentReadings({ root: ROOT })` tới **9+ lần riêng rẽ** (~`1,0s`/lần) trong từng `it()` + quét header `17.837` MP3 (`3,1s`), phình dần (`11s → 17,25s`) sau mỗi mã nội dung Tab C mới. | Đã cô lập Bước `#21`. Memoize kết quả `verifyAllContentReadings({ root: ROOT })` 1 lần duy nhất trong `beforeAll()` (chỉ chạy mới cho nhánh gieo lỗi) → giảm ~65% thời gian về `< 6s` mà giữ 100% độ phủ. |
| **3** | `src/services/newUserFirstLessonE2e.test.ts` *(CI Bước `#18` song song)* | **`8,91s`** local · trần `25–30s`/test | File lâu nhất trong nhóm song song 113 file (`8,91s` local, có thể chạm `18–25s` dưới tải CI) vì chạy 4 kịch bản E2E DOM thật dùng nhiều `flush(20–50ms)`. | Thay `setTimeout` cứng bằng `waitForRouterIdle()` / `vi.waitFor()`; nếu vượt `20s` trên CI thì tách sang bước E2E tuần tự riêng cùng `domChaosAllScreens`. |
| **4** | `src/services/displayToggleWiringGate.test.ts` + `listenTapAndAllKindsPhoneticToggle.test.ts` *(CI Bước `#17`)* | **`~12,8s`** local (`10` test) · trần `20–45s`/test | Đi qua nhiều câu DOM thật bằng `advanceDuoQuestion`/`advanceLangQuestion` có nhiều `flush(10–25ms)`; dễ chậm thêm khi mở rộng số dạng câu. | Đã tách sang bước riêng `#17` (không tranh CPU với 113 file song song); giữ giới hạn `<= 10` bước/bài và dùng microtask `Promise.resolve()` thay `setTimeout` ở nơi đồng bộ. |
| **5** | `src/services/learnerSimulation300.test.ts` & `src/screens/domChaosAllScreens.test.ts` *(CI Bước `#18`)* | **`2,96s`** / **`2,84s`** local · trần `25–45s`/test | `domChaosAllScreens` mount tuần tự 19 màn hình + 5 môi trường lỗi (`QuotaExceeded`, race condition) nhạy với rò rỉ DOM/timer; `learnerSimulation300` quét `>600` phiên / `>5.000` câu trong 1 test. | Giữ chặt `afterEach` dọn `.feedback-bar, .yw-guidebook-modal` + `stopRouter()`, giữ trần `45s` riêng từng `it()`, cấm dùng `Date.now()` thật làm seed. |
| **6** | `src/services/yl043ListeningCycle.test.ts` & `scripts/verify-domain-tls.mjs` | `555ms` (`ECONNREFUSED 127.0.0.1:3000` trên stderr) · RDAP/TLS mạng ngoài | `yl043ListeningCycle` để lọt 1 `fetch` chưa stub ra `localhost:3000` (dễ treo nếu cổng 3000 đang mở trên máy dev); `verify-domain-tls.mjs` gọi mạng RDAP/WHOIS ngoài dễ chập chờn theo bên thứ 3. | Giữ `qa:domain-tls` tách riêng trong workflow giám sát 6 giờ (không chặn `deploy-pages.yml`); bổ sung stub `fetch` trong `yl043ListeningCycle.test.ts` để triệt `ECONNREFUSED`. |

---

## 4. Rà Hàng Chờ Lãnh Địa Vận Hành / Deploy Trên `BANG-UU-TIEN.md`
- **Kết quả đối chiếu `docs/audit/BANG-UU-TIEN.md` (cập nhật `c73c2043`):** **`0` mã vận hành/deploy `CHƯA LÀM` độc lập còn lại của Tab K**. Toàn bộ `7` mã `LÀM` còn lại (`YL-015`, `DT2-036`, `YL-018`, `DT2-043`, `YL-150`, `YL-151`, `YL-152`) thuộc Khối C (`YL-150` & `YL-151` ghi `C + K` cho phần cắm cổng QA sau khi C đổ dữ liệu backfill).
