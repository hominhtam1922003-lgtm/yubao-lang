# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 21:16 (+07:00)

---

## 1. Bảng Chẩn Đoán Nguyên Văn 3 Run Đỏ Liên Tiếp (`25177d90`, `173c7332`, `eb7623c7`) — **CÙNG 1 NGUYÊN NHÂN DUY NHẤT**

| # | Run ID & Job ID | Commit SHA | Bước `#1–#16` | Bước gãy nguyên văn | Lỗi nguyên văn & Chủ sở hữu | Trạng thái xử lý |
|---:|---|---|---|---|---|---|
| **1** | `#48319211099` (`job=148356812618`) | `25177d90` | **16/16 PASS** | **Bước `#17`** (`Run 3-Language Display-Toggle, Feedback, Error-Recovery & Back-Nav Gate`, `10,0s`) · `deploy: skipped` | `src/services/displayToggleWiringGate.test.ts:851` — Test 7 (`MỚI-12G` / `D12` Lớp `c`): `AssertionError: expected '#/path' to be '#/review' // Object.is equality` (`13/14` test PASS; chỉ rớt Test 7). Chủ sở hữu: **Tab B** (chưa hạ cánh nút quay lại thông minh `D12`). | **ĐÃ VÁ bởi Tab B tại `709b84e0`** (`D11+D12`) → Test 7 **PASS (`418ms`)**! |
| **2** | `#48319842047` (`job=148359036972`) | `173c7332` | **16/16 PASS** | **Bước `#17`** (`10,0s`) · `deploy: skipped` | **Cùng hệt nguyên nhân #1** (`displayToggleWiringGate.test.ts:851` Test 7 `expected '#/path' to be '#/review'`). *(Phát hiện thêm lỗi ẩn phía sau ở Bước `#18`: sau `173c7332`, `d2FeedbackAndPeekRespectToggle.test.ts:145` bị regex Pinyin bắt nhầm chữ tiếng Việt **`đúng`** có `ú` trong hậu tố `(tự sửa đúng sau gợi ý)` — rớt 2/3 lượt chạy thử!)* | **ĐÃ VÁ cả 2:** Tab B (`709b84e0`) + **Tab K tự vá dứt điểm dòng `145` `d2FeedbackAndPeekRespectToggle.test.ts`** (chạy **3/3 lượt liên tiếp `16/16` PASS**)! |
| **3** | `#48320518420` (`job=148361464408`) | `eb7623c7` | **16/16 PASS** | **Bước `#17`** (`8,0s`) · `deploy: skipped` | **Cùng hệt nguyên nhân #1** (`displayToggleWiringGate.test.ts:851` Test 7 `expected '#/path' to be '#/review'`, do `709b84e0` chưa được đẩy lên `origin/main`). | **ĐÃ VÁ ở local (`709b84e0` + bản vá Tab K)** — **chỉ chờ User bấm Push origin để CI chạy XANH toàn tuyến!** |

### Kết luận chẩn đoán & xác minh mở khoá đường deploy
- **Kết luận:** Cả 3 run đỏ (`25177d90`, `173c7332`, `eb7623c7`) **cùng chung 1 nguyên nhân duy nhất ở Bước `#17`** (`Test 7` — `MỚI-12G`/`D12` nút quay lại `✕` hardcode `#/path`), hoàn toàn **không phải** do cổng quét nặng hay hạ tầng deploy (Bước `#1–#16` xanh 100% trên cả 3 run).
- **Xác minh sau khi vá cả 2 điểm (Step `#17` `709b84e0` + Step `#18` `d2FeedbackAndPeekRespectToggle.test.ts:145`):**
  - `npm run prereq:check` (sau `570c23cd`): **PASS** (`checksum = 7732f399f118e479`).
  - `npx tsc --noEmit`: **PASS (`exit=0`)**.
  - Chạy **3 lượt liên tiếp** trọn cụm `d2FeedbackAndPeekRespectToggle` + `displayToggleWiringGate` (`7/7`, gồm cả `Test 5/6/7` `(a)/(b)/(c)`) + `uatPinyinToggleInstant` (`4/4`) + `listenTapAndAllKindsPhoneticToggle` (`3/3`): **3/3 lượt đạt `16/16` PASS (100%)**!
  - Toàn bộ cụm test mới `D8–D12` & `MỚI-12D` (`d8d9ExplainAndVocabTapUi` `2/2`, `d10DictationMeaningViUi` `2/2`, `d11d12NavAndDefaultStageUi` `3/3`, `recheckMoi12dTelemetryConsumer` `4/4`): **11/11 PASS**!
- **Việc duy nhất còn lại để hoàn tất Mục tiêu #3 (CI XANH → Live khớp HEAD → Gương Sync #8 `--strict-sha`):** User bấm **Push origin** trong GitHub Desktop để đẩy `709b84e0` + commit vá test của Tab K lên `origin/main`. Ngay khi Run CI mới trên `origin/main` báo `completed/success`, Tab K sẽ lập tức chạy `verify-live-deploy`, đồng bộ gương Cloudflare Sync #8 + `qa:mirror --strict-sha` và chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`.

---

## 2. Rà Soát Các Cổng / Test Quét Nặng Dễ Chập Chờn (Ghi sổ theo dõi)

| # | Cổng / File Test | Thời lượng đo & Trần | Phương án ổn định (chưa cần sửa khi không chặn deploy) |
|---:|---|---|---|
| 1 | `wave1EngineGuards.test.ts` *(CI `#19`)* | `~87,2s` local / `~35s` CI · `180s`/test | Đã cô lập Bước `#19`; nếu vượt `120s` CI thì tách 3 file `zh/en/ja` + cache JSON đĩa trong `beforeAll`. |
| 2 | `audioBlockGates.test.ts` *(CI `#21`)* | `17,25s` local (`24` test) | Gọi lặp `verifyAllContentReadings` `9+` lần → memoize 1 lần trong `beforeAll` giảm ~65% thời gian về `< 6s`. |
| 3 | `newUserFirstLessonE2e.test.ts` *(CI `#18`)* | `8,91s` local · trần `25–30s` | Thay `setTimeout` cứng bằng `waitForRouterIdle()`/`vi.waitFor()`. |
| 4 | `displayToggleWiringGate` + `listenTap` *(CI `#17`)* | `~12,8s` local (`10` test) | Đã tách riêng Bước `#17`; giữ `<= 10` bước/bài. |
| 5 | `learnerSimulation300` & `domChaosAllScreens` | `2,96s` / `2,84s` local · trần `25–45s` | Giữ `afterEach` dọn `.feedback-bar, .yw-guidebook-modal` + `stopRouter()`. |
| 6 | `yl043ListeningCycle.test.ts` & `verify-domain-tls.mjs` | `555ms` (`ECONNREFUSED :3000`) · RDAP ngoài | Stub `fetch` trong `yl043ListeningCycle`; giữ `qa:domain-tls` tách ngoài `deploy-pages.yml`. |
