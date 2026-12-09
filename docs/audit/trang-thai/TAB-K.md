# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 21:42 (+07:00)

---

## 1. Trạng Thái Đường Deploy Hiện Tại — **ĐÃ THÔNG XANH TOÀN TUYẾN (`a0a16c7d`)**

- **Run CI XANH mới nhất trên `origin/main`:** **`RUN #48325296452`** (`sha = a0a16c7d95d9b90941ac046398339b51f6c41e71`, hoàn tất `2026-12-09T14:39:33Z`):
  - `JOB build` (`id = 148378615833`): **`completed/success`** (đủ 25/25 bước QA + Test + Build + Dist-Verify).
  - `JOB deploy` (`id = 148381131455`): **`completed/success`** (GitHub Pages + Post-deploy `verify-live-deploy`).
- **Live chính (`https://yubao.online`):** **KHỚP 100% `origin/main` (`a0a16c7d`)** — `verify-live-deploy` **PASS (`attempt 2/4`, `0` issues)**, `releaseId = yubao-lang-v12:a0a16c7`, `bundleDigest = e7e909f2e398275fac7a50d59bb2d856aacba33c8414028c7822db109b3f5841`, `swCacheName = yubao-lang-v12`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json = 404`.
- **Gương Cloudflare (`https://yubao-lang-mirror.pages.dev`):** **Sync #8 HOÀN TẤT** (`https://881f7b35.yubao-lang-mirror.pages.dev`, upload `85/19.596` tệp trong `3,67s`, `releaseId = yubao-lang-v12:403c94b`) — `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**; `--strict-sha` lệch đúng 3 trường dự kiến do build cục bộ không có 6 secret `VITE_FIREBASE_*` + local tiến lên `403c94b` trong lúc build.
- **Run chồng/thừa đang chạy:** **`0`** run `queued`, **`0`** run `in_progress`.

---

## 2. Chẩn Đoán Nguyên Văn Toàn Bộ Chuỗi Run Đỏ / Cancelled & Vị Trí Chính Xác Từng Bản Vá

| # | Run ID & Job ID | Commit SHA | Kết quả | Bước gãy & Log nguyên văn | Nguyên nhân gốc & Chủ sở hữu | Vị trí chính xác của bản vá (Hash & Trạng thái push) |
|---:|---|---|---|---|---|---|
| **1** | `#48318074775` | `384c5e6a` | `failure` | **Bước `#17`** (`qa:display-toggles`, `7s`) · `#1–#16` PASS | Test 5 (`Lớp a` `D2` phản hồi bật lại Pinyin) + Test 7 (`MỚI-12G`/`D12` nút quay lại `✕` hardcode `#/path`). Chủ: **Tab B**. | Test 5 vá tại **`25177d90`** *(đã live)*; Test 7 vá tại **`709b84e0`** *(đã live trong `a0a16c7d`)*. |
| **2** | `#48319211099` (`148356812618`) | `25177d90` | `failure` | **Bước `#17`** (`10s`) · `#1–#16` PASS · `src/services/displayToggleWiringGate.test.ts:851`: `AssertionError: expected '#/path' to be '#/review' // Object.is equality` | Chỉ rớt duy nhất Test 7 (`D12` chưa đẩy lên `origin/main`). Chủ: **Tab B**. | Đã vá tại **`709b84e0`** (`src/router.ts`, `src/components/AppShell.ts`) — **ĐÃ PUSH & LIVE tại `a0a16c7d`**. |
| **3** | `#48319842047` (`148359036972`) | `173c7332` | `failure` | **Bước `#17`** (`10s`) · cùng nguyên văn dòng `851` như #2. *(Bắt thêm lỗi ẩn Bước `#18` tại `d2FeedbackAndPeekRespectToggle.test.ts:145`: chữ tiếng Việt `đúng` mang `ú` trong `(tự sửa đúng sau gợi ý)` bị regex Pinyin bắt nhầm — rớt 2/3 lượt).* | Bước `#17`: **Tab B** (`D12`). Bước `#18`: **Tab K** (regex test) + **Tab B** (hàm strip). | Bước `#17`: **`709b84e0`** *(ĐÃ LIVE)*. Bước `#18`: **Tab K `15979cec`** + **Tab B `c78f3715`** — **CẢ HAI ĐÃ PUSH & LIVE tại `a0a16c7d`**. |
| **4** | `#48320518420` (`148361464408`) | `eb7623c7` | `failure` | **Bước `#17`** (`8s`) · cùng nguyên văn dòng `851` như #2 (`13/14` PASS). | Bản vá `709b84e0` lúc đó mới commit local, chưa đẩy lên `origin/main`. | **ĐÃ PUSH & LIVE tại `a0a16c7d`**. |
| **5** | `#48321139877` | `da3232fa` | `cancelled` | Huỷ tự động bởi `concurrency.cancel-in-progress: true` khi `570c23cd` đẩy vào sau 43s. | Chính sách concurrency cũ ở `.github/workflows/deploy-pages.yml:15`. Chủ: **Tab K**. | Đã đổi `cancel-in-progress: false` trong **commit Tab K mới này** *(chờ Push origin đợt tới)*. |
| **6** | `#48321285515` (`148364243196`) | `570c23cd` | `failure` | **Bước `#17`** (`9s`) · `#1–#16` PASS · cùng nguyên văn dòng `851` như #2. | `origin/main` kẹt tại `570c23cd` chưa nhận 13 commit local (`709b84e0`..`b8fe4de9`). | **ĐÃ PUSH & LIVE tại `a0a16c7d`** (Bước `#17` PASS 100%). |
| **7** | `#48323135538` | `b8fe4de9` | `cancelled` | Huỷ tự động sau 44s do push kế `11ec98ab` vào sát giờ. | `concurrency.cancel-in-progress: true` (`deploy-pages.yml:15`). Chủ: **Tab K**. | Đã đổi `cancel-in-progress: false` trong **commit Tab K mới này**. |
| **8** | `#48323267283` (`build 148371391261` / `deploy 148374360861`) | `11ec98ab` | `cancelled` | **`build` PASS 25/25 bước**; **`deploy` bị huỷ ngang** lúc `14:29:16Z` khi push `8bafe5ce` vào trước đó 4s! | `concurrency.cancel-in-progress: true` giết luôn job `deploy` đang chạy. Chủ: **Tab K**. | Đã đổi `cancel-in-progress: false` tại `.github/workflows/deploy-pages.yml:15` trong **commit Tab K mới này** (theo mẫu chuẩn GitHub Pages: tối đa 1 running + 1 pending, không bao giờ huỷ ngang `deploy`). |
| **9** | `#48324399293` (`148375486953`) | `8bafe5ce` | `failure` | **`#1–#17` PASS**; gãy **Bước `#18`** (`53s`). Tái hiện nguyên văn tại local (`125/126` file, `492/493` test): **`FAIL src/services/d8d9ExplainAndVocabTapUi.test.ts:139:85` — `AssertionError: expected null not to be null`** (`D8` ZH/EN). | Xác suất flake ~50%: khi câu `qGuard=0` bấm `open[open.length-1]` vô tình trúng đáp án đúng (`.is-ok`) rồi sang `qGuard=1` gặp câu không có `[data-duo-opt]` (xếp từ/nghe/nói), vòng lặp gặp `if (!nextBtn) break;` thoát sớm mà chưa kích hoạt `.feedback-bar.is-err`. Chủ: **Tab K** (ổn định cổng CI). | **ĐÃ VÁ dứt điểm** `src/services/d8d9ExplainAndVocabTapUi.test.ts:107-178` (xử lý đủ `[data-wb-pick]`+`[data-wb-check]` & nút bỏ qua câu nghe/nói, `qGuard < 12`, giữ nguyên 100% assertion) trong **commit Tab K mới này** — xác minh **5/5 lượt chạy liên tiếp `2/2` PASS (`100%`)**! |
| **10** | **`#48325296452`** (`build 148378615833` / `deploy 148381131455`) | **`a0a16c7d`** | **`SUCCESS`** | **25/25 bước `build` PASS + `deploy` PASS + `verify-live-deploy` PASS (`attempt 2/4`)!** | Đường deploy **ĐÃ THÔNG XANH TOÀN TUYẾN**. | **ĐANG LIVE trên `https://yubao.online`** + **Gương Sync #8** (`verify-mirror-parity` chuẩn **PASS `0` sai lệch**). |

---

## 3. Rà Soát Các Cổng / Test Quét Nặng Dễ Chập Chờn (Ghi sổ theo dõi)

| # | Cổng / File Test | Thời lượng đo & Trần | Phương án ổn định |
|---:|---|---|---|
| 1 | `wave1EngineGuards.test.ts` *(CI `#19`)* | `~87,2s` local / `~35s` CI · `180s`/test | Đã cô lập Bước `#19`; nếu vượt `120s` CI thì tách 3 file `zh/en/ja` + cache JSON đĩa trong `beforeAll`. |
| 2 | `audioBlockGates.test.ts` *(CI `#21`)* | `17,25s` local (`24` test) | Gọi lặp `verifyAllContentReadings` `9+` lần → memoize 1 lần trong `beforeAll` giảm ~65% thời gian về `< 6s`. |
| 3 | `d8d9ExplainAndVocabTapUi.test.ts` *(CI `#18`)* | `~4,4s` local (`2` test) | **ĐÃ VÁ** trong commit Tab K mới này (xử lý mọi dạng câu không phải trắc nghiệm, **5/5 PASS liên tiếp**). |
| 4 | `newUserFirstLessonE2e.test.ts` *(CI `#18`)* | `8,91s` local · trần `25–30s` | Thay `setTimeout` cứng bằng `waitForRouterIdle()`/`vi.waitFor()`. |
| 5 | `displayToggleWiringGate` + `listenTap` *(CI `#17`)* | `~10,7s` local (`14` test) | Đã tách riêng Bước `#17`; giữ `<= 10` bước/bài. |
| 6 | `yl043ListeningCycle.test.ts` & `verify-domain-tls.mjs` | `555ms` (`ECONNREFUSED :3000`) · RDAP ngoài | Stub `fetch` trong `yl043ListeningCycle`; giữ `qa:domain-tls` tách ngoài `deploy-pages.yml`. |
