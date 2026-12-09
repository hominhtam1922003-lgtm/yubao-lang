# SỔ GHI LỖI NGHIỆM THU TRÊN MÁY THẬT (UAT) — YUBAO LANG

- **Người lập & giữ sổ:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Theo dõi tập trung mọi lỗi do **User bắt trực tiếp trên điện thoại / máy thật** (tách biệt với sổ lỗi kiểm toán tự động `SO-LOI-DOT-1/2.md`).
- **Quy ước ghi mục:** Mỗi lỗi UAT phát sinh được ghi thành **1 mục riêng (`UAT-BUG-001`, `UAT-BUG-002`, …)** gồm đủ: **Thời điểm bắt**, **Hiện tượng**, **Màn hình / Dạng bài**, **Tab chủ**, **Trạng thái**, và **Bằng chứng xác nhận đóng** (commit vá + User xác nhận lại trên máy thật).

- **Trạng thái hạ tầng hiện tại (`09/12/2026 ~21:16`):** Live chính `https://yubao.online` đang chạy an toàn ở bản **`a870568`**; **đường deploy CI hiện đang ĐỎ 3 run liên tiếp** sau mốc `a870568` (`#48317560846`, `#48318074775`, `#48319211099` và các run kế tiếp của đợt sửa D), đội **K + A** *(phối hợp B ở 2 điểm chặn Bước `#17/#18`)* đang xử lý thông đường — mọi bản vá commit sau `a870568` (gồm `UAT-BUG-004`) **chưa lên live**.

---

## Bảng tổng hợp nhanh

| Mã UAT | Thời điểm bắt | Tóm tắt hiện tượng | Màn hình / Dạng bài | Tab chủ | Trạng thái |
|---|---|---|---|---|---|
| **`UAT-BUG-001`** | `09/12/2026 20:02` | Nút gạt bật/tắt Pinyin không có hiệu lực trong bài nghe | Bài nghe ZH/EN/JA (`DuoLessonScreen`, `LangLessonScreen`, `RadioScreen`) | **Tab B** | **`ĐÃ LÊN LIVE a870568 (2638d6e1 + 58a744a1) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-002`** | `09/12/2026 tối` | Pinyin của chữ **`谁`** không nhất quán giữa **`shéi`** và **`shuí`** (+ 49 ca đa âm ngữ cảnh) | Thẻ từ & câu ví dụ ZH (`content/stage-{1..4}/words.json`, `readings.json`) | **Tab C** | **`ĐÃ LÊN LIVE a870568 (fad81a03 + a870568b) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-003`** | `09/12/2026 tối` | Đăng nhập Google lỗi trên di động *(bản redirect `42a845c7` + Email/SMS `55452cd1` đã nằm trên live `a870568`, Browser API key đã bổ sung đủ 4 HTTP Referrer trả `HTTP 200 OK`, Firebase Console đúng hết; lưu ý đường deploy các commit mới sau `a870568` hiện đang đỏ 3 run liên tiếp)* | `AuthModal` & `authService.ts` (`signInWithRedirect` / `getRedirectResult` — `42a845c7`, gia cố Email/SMS `55452cd1`) | **Tab B + Tab K + Gaia** | **`CHỜ USER KIỂM LẠI TRÊN MÁY THẬT`** *(trên bản live `a870568`)* |
| **`UAT-BUG-004`** | `09/12/2026 20:31` | Dạng bài **`listen-tap`** (nghe ghép từ): bấm nút **`Phiên âm` / `IPA`** vô hiệu *(liên thông `MỚI-12C`: `translate-to-target` & `pattern-cloze`)* | `LangLessonScreen.ts` & `DuoLessonScreen.ts` (`4a603a71` + `508eec7e` + `903fa02f`) | **Tab B** + **Tab A** + **Tab K** | **`ĐÃ VÁ TRÊN LOCAL — CHƯA LÊN LIVE (DEPLOY ĐANG ĐỎ 3 RUN, K+A+B ĐANG THÔNG ĐƯỜNG)`** |

---

## Chi tiết từng lỗi UAT

### `UAT-BUG-001` — Nút gạt Pinyin không có hiệu lực trong bài nghe
- **Thời điểm bắt:** `09/12/2026 · 20:02 (+07:00)` (User kiểm thực tế trên máy thật).
- **Hiện tượng:** Khi đang làm dạng bài nghe, bấm nút gạt bật/tắt Pinyin không làm thay đổi việc hiện/ẩn Pinyin như kỳ vọng.
- **Màn hình / Dạng bài:** Bài nghe thuần & bài học trong `src/screens/DuoLessonScreen.ts`, `LangLessonScreen.ts`, `RadioScreen.ts`.
- **Tab chủ:** **Tab B** *(Màn hình / Cửa vào / UI)*.
- **Trạng thái:** **`ĐÃ LÊN LIVE a870568b (2638d6e1 + 58a744a1) — CHỜ USER KIỂM LẠI`** *(đã lên live sau Deploy Run `#48315608006`)*.
- **Bằng chứng xác nhận đóng:** Commit `2638d6e1`, `58a744a1` đã lên live `a870568b` *(chờ User kiểm lại Mục `2A` trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) để lật `ĐÃ KHÉP`)*.

### `UAT-BUG-002` — Pinyin của từ `谁` không nhất quán giữa `shéi` và `shuí`
- **Thời điểm bắt:** `09/12/2026 · tối (+07:00)` (User bắt trực tiếp trên máy thật khi học bài Tiếng Trung).
- **Hiện tượng:** Cùng một từ **`谁`** (ai) nhưng chỗ hiển thị `shéi` (mục từ gốc `words.json:1511`, câu `tā shì shéi?`), chỗ khác lại hiển thị `shuí` (`nǐ de zhōng wén lǎo shī shì shuí?`, `wǒ zhèng zài gēn shuí jiǎng huà?`, `shuí yě bù gōng zuò...`), gây rối cho người mới học.
- **Màn hình / Dạng bài:** Thẻ từ vựng, câu ví dụ & bài học Tiếng Trung (`content/stage-{1..4}/words.json` & `lessons.json`; đo trực tiếp trên cây `2638d6e1` thấy **6** vị trí `shéi` lẫn với **9** vị trí `shuí`).
- **Tab chủ:** **Tab C** *(Nội dung / Âm thanh)*.
- **Trạng thái:** **`ĐÃ LÊN LIVE a870568b (fad81a03 + a870568b) — CHỜ USER KIỂM LẠI`** — Tab C đã thống nhất `9/9` `shuí → shéi`, sửa thêm 49 ca lệch đa âm ngữ cảnh (tổng **58 ca** trên `都/得/地/便宜/行/调/处/落/着`), đối chiếu Whisper `15/15` ca đa âm PASS (`a870568b`), mở rộng cổng cứng `dt2024_zhPolyphoneSentence` lên **44 luật** (`17.097/17.097` trường = `0` lỗi), và **đã lên live `https://yubao.online` ở `a870568b`** (Run `#48315608006`).
- **Bằng chứng xác nhận đóng:** Commit `fad81a03` + `a870568b` đã lên live *(chờ User kiểm lại Mục `2C` trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) để lật `ĐÃ KHÉP`)*.

### `UAT-BUG-003` — Đăng nhập Google lỗi trên điện thoại *(bản redirect đã có ở live `a870568`, 4 referrer API key đã bổ sung; chờ kiểm máy thật)*
- **Thời điểm bắt:** `09/12/2026 · tối (+07:00)` (User mở hộp thoại Đăng nhập trên `https://yubao.online`).
- **Kết quả kiểm chứng & trạng thái thật (`09/12/2026 ~21:16`):**
  1. **Bản live hiện hành `a870568` đã mang bản sửa redirect:** Run `#48315608006` đã đưa `a870568` lên live `https://yubao.online` (mang sẵn `42a845c7` `signInWithRedirect` + `getRedirectResult` và `55452cd1` Email/SMS; hết lỗi `"Chưa cấu hình khóa Firebase."`). *(Lưu ý: các run deploy mới hơn sau `a870568` hiện đang **ĐỎ 3 run liên tiếp**, K+A+B đang thông đường — không ảnh hưởng bản `a870568` đang chạy trên live.)*
  2. **Firebase Console ĐÚNG HẾT:** miền `yubao.online` đã nằm trong *Authorized domains* và Google provider đang `Enabled`.
  3. **Browser API key (`YL-134`) đã bổ sung đủ 4 HTTP Referrer (Gaia thao tác tối 09/12):** thêm `https://baobao-b23ad.firebaseapp.com/*` + `https://yubao-lang-mirror.pages.dev/*` cùng 2 miền `yubao.online/*` & `www.yubao.online/*`, **giữ nguyên giới hạn 3 API**. Đo thực tế `Referer: https://baobao-b23ad.firebaseapp.com/` đã trả **`HTTP 200 OK`**.
- **Màn hình / Dạng bài:** `AuthModal` & `src/services/authService.ts` trên `https://yubao.online` (live `a870568`).
- **Tab chủ:** **Tab B** *(bản sửa đã nằm trong live `a870568`)* · **Tab K** *(xác minh live `a870568` & `HTTP 200 OK`)* · **Gaia** *(4 HTTP Referrer)*.
- **Trạng thái:** **`CHỜ USER KIỂM LẠI TRÊN MÁY THẬT`** *(chưa khép cho tới khi User chạm thử thành công thật trên điện thoại)*.
- **Bằng chứng xác nhận đóng:** User chạm đăng nhập Google thành công trên điện thoại thật tại `https://yubao.online` theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) (Mục `1A`).

### `UAT-BUG-004` — Dạng bài `listen-tap`: nút gạt `Phiên âm` / `IPA` vô hiệu *(liên thông `MỚI-12C`)*
- **Thời điểm bắt:** `09/12/2026 · 20:31 (+07:00)` (User bắt trực tiếp trên máy thật và đã xác nhận từ mã nguồn).
- **Hiện tượng:** Khi đang làm dạng bài nghe ghép từ (**`listen-tap`**), bấm nút gạt **`Phiên âm: Bật / Tắt`** (hoặc **`IPA: Bật / Tắt`**) chỉ đổi màu/nhãn nút nhưng nội dung câu & các thẻ từ ghép bên dưới **không hề ẩn hay hiện phiên âm** (vô hiệu hoàn toàn).
- **Tình trạng bản vá (`21:16` — ĐÃ VÁ TRÊN LOCAL, CHƯA LÊN LIVE):**
  - **Tab A (`903fa02f`):** bổ sung `bankTilePhonetics?: Record<string, string>` + `buildZhBankTilePhonetics()` & `buildLangBankTilePhonetics()` cho toàn bộ câu `listen-tap`/`word-bank`/`translate-to-target` trên cả 3 ngôn ngữ ZH/EN/JA.
  - **Tab B (`4a603a71` + `508eec7e`):** tạo `src/utils/langPhoneticLookup.ts`, nối phiên âm cho từng thẻ `[data-lwb-add]`/`[data-lwb-rm]` (`LangLessonScreen.ts`) & `[data-wb-pick]`/`[data-wb-remove]` (`DuoLessonScreen.ts`), đồng thời vá trọn `translate-to-target` & 100% khung đề `pattern-cloze` (`MỚI-12C`); `listenTapAndAllKindsPhoneticToggle.test.ts` (**3/3 PASS**).
  - **Đường lên live đang bị chặn:** CI hiện **đỏ 3 run liên tiếp** sau `a870568` (đang dừng ở Bước `#17` Test 7 `MỚI-12G` & Bước `#18` `d2FeedbackAndPeekRespectToggle.test.ts:145`); đội **K + A** *(cùng B)* đang xử lý thông đường — nên bản vá `UAT-BUG-004` **chưa có trên `https://yubao.online`**.
- **Màn hình / Dạng bài:** `LangLessonScreen.ts` & `DuoLessonScreen.ts` (3 ngôn ngữ ZH/EN/JA).
- **Tab chủ:** **Tab B** *(`4a603a71`, `508eec7e`)* + **Tab A** *(`903fa02f`)* + **Tab K** *(đang thông đường CI)*.
- **Trạng thái:** **`ĐÃ VÁ TRÊN LOCAL — CHƯA LÊN LIVE (DEPLOY ĐANG ĐỎ 3 RUN, K+A+B ĐANG THÔNG ĐƯỜNG)`**.
- **Bằng chứng xác nhận đóng:** CI deploy xanh thật đưa `4a603a71`/`508eec7e` lên `https://yubao.online` + User xác nhận lại Mục `2B`/`3B`/`4B` trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).

---

## Mẫu ghi thêm lỗi UAT mới (dùng cho các mục `UAT-BUG-004+`)

```markdown
### `UAT-BUG-XXX` — <Tên ngắn của lỗi>
- **Thời điểm bắt:** `DD/MM/2026 · HH:MM (+07:00)` (Thiết bị / Trình duyệt / Bản live SHA)
- **Hiện tượng:** <Mô tả chính xác thao tác của User & điều sai quan sát được>
- **Màn hình / Dạng bài:** <Route / Màn hình / Dạng bài cụ thể>
- **Tab chủ:** **Tab A / B / C / K**
- **Trạng thái:** `MỚI BẮT` / `ĐÃ GIAO TAB ...` / `ĐÃ VÁ (<sha>) — CHỜ DEPLOY & USER KIỂM LẠI` / `ĐÃ KHÉP`
- **Bằng chứng xác nhận đóng:** <Commit vá + test tự động + User xác nhận PASS trên máy thật>
```
