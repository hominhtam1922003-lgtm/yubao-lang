# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim, cập nhật trạng thái và bộ cổng kiểm vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

- **Cập nhật lần cuối:** 2026-12-09 22:05 (+07:00)

---

## 1. Kết Luận Dứt Điểm 2 Lần Commit Tài Liệu Gãy CI (`770696d7` & `8bafe5ce`) & Cách Đã Xử Lý

| Lần | Run ID & Commit SHA | Bước gãy & Thời lượng | Log nguyên văn | Nguyên nhân thật sự | Cách xử lý dứt điểm (đã cài + kiểm chứng) |
|---:|---|---|---|---|---|
| **Lần 1** | `#48317560846` (`770696d7`, doc-only) | **Bước `#5`** (`npm run prereq:check`, `1,0s`) | `prereq-map.json` lệch checksum (`efc0739d` sửa `content/stage-1..4/words.json` nhưng chưa chạy `prereq:generate`). | **Không phải cổng chặn oan:** drift thật để lại từ commit trước của Tab C (`YL-017`). | Đồng bộ lại `content/prereq-map.json` (`checksum = 7732f399f118e479`) tại `bd95e9b4` — Bước `#5` PASS 100% suốt >12 run sau đó. |
| **Lần 2** | **`#48324399293`** (`job = 148375486953`, **`8bafe5ce`**, doc-only) | **Bước `#18`** (`Run parallel test suite (Unit + AppSec + DOM Chaos E2E)`, `53s`; **Bước `#1–#17` PASS 100%**) | **`FAIL src/services/d8d9ExplainAndVocabTapUi.test.ts > D8 & D9 ... > 1. D8: Bấm "Giải thích lỗi sâu" ...`**<br>**`AssertionError: expected null not to be null`**<br>**`❯ src/services/d8d9ExplainAndVocabTapUi.test.ts:139:85`** | **CẢ HAI NGUYÊN NHÂN:**<br>1. **Test chập chờn (~50% flake):** `d8d9ExplainAndVocabTapUi.test.ts:111-175` bấm mù `open[open.length-1]` tối đa 2 lần; khi câu `qGuard=0` vô tình trúng đáp án đúng (`.is-ok`) rồi `qGuard=1` là câu xếp từ/nghe/nói không có `[data-duo-opt]`, vòng lặp dính `if (!nextBtn) break;` thoát sớm mà chưa dựng `.feedback-bar.is-err`.<br>2. **Workflow chạy lại toàn bộ test DOM/engine cho commit chỉ đổi tài liệu:** `.github/workflows/deploy-pages.yml` không phân luồng `docs/**`, nên commit tài liệu không đụng 1 byte code/content nào vẫn phải chạy lại ~3 phút Vitest nặng và dính oan flake. | **ĐÃ XỬ LÝ TRIỆT ĐỂ CẢ 2 MŨI:**<br>1. **Vá gốc flake (`6ca67c33`, đã live):** sửa `src/services/d8d9ExplainAndVocabTapUi.test.ts:107-178` xử lý đủ `[data-wb-pick]`+`[data-wb-check]` và nút bỏ qua câu nghe/nói (`qGuard < 12`), xác minh **5/5 lượt liên tiếp `2/2` PASS**.<br>2. **Phân luồng kiểm theo loại thay đổi trong phiên này (`.github/workflows/deploy-pages.yml`):** thêm bước `id: changes` (`fetch-depth: 10`, mặc định **fail-closed `APP_CHANGED="true"`**). Khi push chỉ sửa `docs/**` hoặc `*.md` gốc (`app_changed == 'false'`), CI **bỏ qua 5 bước Vitest nặng (`#17–#21`)** test `src/`/`content/` không đổi, **vẫn chạy đủ** các cổng tĩnh/tài liệu/bảo mật (`#5–#16`: `prereq:check`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:assets`…) + `npm run build` + `ops:verify-dist` + `deploy` (giữ `release-meta.json` luôn khớp `HEAD` để `monitor-live.yml` / `YL-040` không bao giờ báo lệch SHA!).<br>3. **Khoá bằng test tự động:** bổ sung test `CI workflow hardening` trong `src/services/blockKReleaseGates.test.ts` (**7/7 PASS**). |

---

## 2. Trạng Thái Đường Deploy Thực Tế Trên `origin/main` (4 Run Xanh Liên Tiếp!)

| # | Run ID | Commit SHA | Kết quả | Ghi chú |
|---:|---|---|---|---|
| 1 | `#48325296452` | `a0a16c7d` | **`completed/success`** | Run xanh mở khoá #1 (`build` + `deploy` PASS) |
| 2 | `#48327199027` | `aaad1c1f` | **`completed/success`** | Run xanh liên tiếp #2 (không bị huỷ ngang nhờ `cancel-in-progress: false`) |
| 3 | `#48328129888` | `71562763` | **`completed/success`** | Run xanh liên tiếp #3 (chứa `6ca67c33` vá flake `D8` + `cancel-in-progress: false`) |
| 4 | **`#48328901836`** | **`b24e094f`** | **`completed/success`** | **Run xanh liên tiếp #4 — ĐANG LIVE trên `https://yubao.online`** (`verify-live-deploy` **PASS `attempt 1/1`**, `releaseId = yubao-lang-v12:b24e094`, `bundleDigest = afe1b859...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`) |
| 5 | `#48330535724` | `3d630949` | `in_progress` | Đang chạy sạch trên `origin/main` (`0` run chồng thừa) |

- **Gương Cloudflare (`https://yubao-lang-mirror.pages.dev`):** Sync #8 (`881f7b35`, `403c94b`) — `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)** với live `b24e094f`; sẽ đồng bộ Sync #9 sau lượt Push chốt.

---

## 3. Lịch Sử Chẩn Đoán Chuỗi Run Đỏ / Cancelled Trước Đó (Lưu trữ kiểm toán)

| Run ID | Commit SHA | Bước gãy / Trạng thái | Bản vá & Trạng thái |
|---|---|---|---|
| `#48318074775`..`#48321285515` | `384c5e6a`, `25177d90`, `173c7332`, `eb7623c7`, `570c23cd` | Bước `#17` (`displayToggleWiringGate.test.ts:851` Test 7 `expected '#/path' to be '#/review'`) + lỗi ẩn `#18` (`d2FeedbackAndPeekRespectToggle.test.ts:145`) | Đã vá tại `709b84e0` (Tab B), `15979cec` (Tab K), `c78f3715` (Tab B) — **ĐÃ LIVE từ `a0a16c7d`**. |
| `#48323267283` | `11ec98ab` | `build` 25/25 PASS nhưng `deploy` bị `cancelled` do push đè `8bafe5ce` | Đã vá `cancel-in-progress: false` tại `6ca67c33` — **ĐÃ LIVE từ `71562763`**. |
| `#48324399293` | `8bafe5ce` | Bước `#18` (`d8d9ExplainAndVocabTapUi.test.ts:139:85` `expected null not to be null`) | Đã vá flake tại `6ca67c33` (`5/5` PASS) + thêm phân luồng doc-only fail-closed tại commit Tab K phiên này. |
