# SỔ GHI LỖI NGHIỆM THU TRÊN MÁY THẬT (UAT) — YUBAO LANG

- **Người lập & giữ sổ:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Theo dõi tập trung mọi lỗi do **User bắt trực tiếp trên điện thoại / máy thật** (tách biệt với sổ lỗi kiểm toán tự động `SO-LOI-DOT-1/2.md`).
- **Quy ước ghi mục:** Mỗi lỗi UAT phát sinh được ghi thành **1 mục riêng (`UAT-BUG-001`, `UAT-BUG-002`, …)** gồm đủ: **Thời điểm bắt**, **Hiện tượng**, **Màn hình / Dạng bài**, **Tab chủ**, **Trạng thái**, và **Bằng chứng xác nhận đóng** (commit vá + User xác nhận lại trên máy thật).

- **Cập nhật lần cuối (`09/12/2026 ~21:56`):** User vừa kiểm thật trên live `a870568` (`21:52–21:54 09/12`) và **bắt sống 2 lỗi đăng nhập P0** (`UAT-BUG-003` Google quay về không vào tài khoản + **`UAT-BUG-005`** SMS gửi mã thất bại kèm thông báo lỗi sai bản chất). Hai lỗi này được đẩy lên **ƯU TIÊN #0 (đầu danh sách)** của [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md). *(Ghi chú hạ tầng: Tab K `6ca67c33` đã xác nhận `RUN #48325296452` đưa `a0a16c7d` lên live — cả 2 lỗi đăng nhập vẫn cần xác minh gốc bệnh & sửa dứt điểm cho tới khi User đăng nhập được thật bằng cả Google lẫn SMS trên live.)*

---

## Bảng tổng hợp nhanh (Sắp ưu tiên lỗi chặn lên đầu)

| Mã UAT | Thời điểm bắt | Tóm tắt hiện tượng | Màn hình / Dạng bài | Tab chủ | Trạng thái |
|---|---|---|---|---|---|
| **`UAT-BUG-003`** *(ƯU TIÊN #0)* | `09/12/2026 tối` · **tái bắt `21:52–21:54`** | **Đăng nhập Google quay về trang app nhưng KHÔNG vào được tài khoản** *(bắt thật trên live `a870568` dù đã có `42a845c7` & 4 HTTP Referrer)* | `AuthModal` & `authService.ts` (`signInWithRedirect` / `getRedirectResult`) | **Tab B + Tab A + Tab K + Gaia** | **`TÁI XÁC NHẬN LỖI THẬT TRÊN LIVE a870568 (21:52–21:54) — ƯU TIÊN #0 CHẶN LƯỢT 12`** |
| **`UAT-BUG-005`** *(ƯU TIÊN #0 — MỚI)* | **`09/12/2026 21:52–21:54`** | **Đăng nhập SMS gửi mã thất bại + thông báo lỗi sai bản chất** *(bắt thật trên live `a870568`)* | `AuthModal` & `authService.ts` (tab SMS OTP / `sendPhoneSmsOtp` / `mapFirebaseError`) | **Tab B + Tab A + Tab K + Gaia** | **`MỚI BẮT TRÊN LIVE a870568 (21:52–21:54) — ƯU TIÊN #0 CHẶN LƯỢT 12`** |
| **`UAT-BUG-001`** | `09/12/2026 20:02` | Nút gạt bật/tắt Pinyin không có hiệu lực trong bài nghe | Bài nghe ZH/EN/JA (`DuoLessonScreen`, `LangLessonScreen`, `RadioScreen`) | **Tab B** | **`ĐÃ LÊN LIVE (2638d6e1 + 58a744a1) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-002`** | `09/12/2026 tối` | Pinyin của chữ **`谁`** không nhất quán giữa **`shéi`** và **`shuí`** (+ 49 ca đa âm ngữ cảnh) | Thẻ từ & câu ví dụ ZH (`content/stage-{1..4}/words.json`, `readings.json`) | **Tab C** | **`ĐÃ LÊN LIVE (fad81a03 + a870568b) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-004`** | `09/12/2026 20:31` | Dạng bài **`listen-tap`** (nghe ghép từ): bấm nút **`Phiên âm` / `IPA`** vô hiệu *(liên thông `MỚI-12C`: `translate-to-target` & `pattern-cloze`)* | `LangLessonScreen.ts` & `DuoLessonScreen.ts` (`4a603a71` + `508eec7e` + `903fa02f`) | **Tab B** + **Tab A** + **Tab K** | **`ĐÃ LÊN LIVE a0a16c7d (RUN #48325296452) — CHỜ USER KIỂM LẠI`** |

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

### `UAT-BUG-003` — Đăng nhập Google quay về nhưng KHÔNG vào được tài khoản *(ƯU TIÊN #0 — TÁI BẮT THẬT `21:52–21:54 09/12`)*
- **Thời điểm bắt:** `09/12/2026 · tối` · **tái kiểm thất bại lúc `21:52–21:54 (+07:00)`** trên live **`a870568`** (`https://yubao.online`).
- **Hiện tượng thực tế User vừa bắt (`21:52–21:54`):**
  - User bấm **Đăng nhập bằng Google** trên máy thật → đi qua trang Google và **quay trở về lại ứng dụng**, nhưng **KHÔNG vào được tài khoản** (ứng dụng vẫn đứng ở trạng thái chưa đăng nhập).
  - *Bối cảnh đối chiếu trước đó:* Live `a870568` đã chứa bản redirect `42a845c7`, Firebase Console đã có `yubao.online` trong *Authorized domains* & Google provider `Enabled`, và Browser API key đã có đủ 4 HTTP Referrer (`HTTP 200 OK`) — chứng tỏ **vẫn còn lỗi gốc thực sự** trong luồng hoàn tất redirect / phân vùng storage chéo miền (`yubao.online` ↔ `baobao-b23ad.firebaseapp.com` bị chặn third-party cookie/storage trên Safari ITP & Chrome hiện đại hoặc `getRedirectResult()` trả `null`).
- **Màn hình / Dạng bài:** `AuthModal` & `src/services/authService.ts` (`signInWithRedirect` / `consumeGoogleRedirectResult` / `authDomain`).
- **Tab chủ:** **Tab B + Tab A + Tab K + Gaia** *(xác định nguyên nhân gốc giữa code redirect/popup fallback vs cấu hình `authDomain`/custom domain/Console)*.
- **Trạng thái:** **`TÁI XÁC NHẬN LỖI THẬT TRÊN LIVE a870568 (21:52–21:54 09/12) — ƯU TIÊN #0 CHẶN LƯỢT 12`** *(đặt lên ĐẦU [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md))*.
- **Tiêu chí khép bắt buộc:** **User đăng nhập được thật bằng cả Google lẫn SMS trên live `https://yubao.online`** (chọn tài khoản Google → quay về app vào đúng trạng thái đã đăng nhập, giữ phiên khi tải lại trang).

### `UAT-BUG-005` — Đăng nhập SMS gửi mã thất bại + thông báo lỗi sai bản chất *(ƯU TIÊN #0 — MỚI BẮT `21:52–21:54 09/12`)*
- **Thời điểm bắt:** `09/12/2026 · 21:52–21:54 (+07:00)` (User kiểm thực tế trên máy thật tại live **`a870568`**).
- **Hiện tượng:** User thử đăng nhập bằng **số điện thoại (SMS OTP)** trên live `a870568` → **gửi mã SMS thất bại**, đồng thời **thông báo lỗi hiển thị trên màn hình sai bản chất** (không phản ánh đúng lý do thật khiến gửi mã thất bại).
- **Màn hình / Dạng bài:** `AuthModal` (tab SĐT / SMS OTP) & `src/services/authService.ts` (`sendPhoneSmsOtp`, `RecaptchaVerifier`, `mapFirebaseError`).
- **Tab chủ:** **Tab B + Tab A + Tab K + Gaia** *(rà mã lỗi Firebase thật trả về ở runtime, cấu hình Phone Auth / reCAPTCHA / billing trên Firebase Console, và sửa đúng luồng gửi + ánh xạ thông báo đúng bản chất)*.
- **Trạng thái:** **`MỚI BẮT TRÊN LIVE a870568 (21:52–21:54 09/12) — ƯU TIÊN #0 CHẶN LƯỢT 12`** *(đặt lên ĐẦU [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md))*.
- **Tiêu chí khép bắt buộc:** **User đăng nhập được thật bằng cả Google lẫn SMS trên live `https://yubao.online`** (nhận mã OTP thật, nhập mã vào đúng tài khoản, và mọi nhánh lỗi còn lại phải báo đúng bản chất lỗi thật).

### `UAT-BUG-004` — Dạng bài `listen-tap`: nút gạt `Phiên âm` / `IPA` vô hiệu *(liên thông `MỚI-12C`)*
- **Thời điểm bắt:** `09/12/2026 · 20:31 (+07:00)` (User bắt trực tiếp trên máy thật và đã xác nhận từ mã nguồn).
- **Hiện tượng:** Khi đang làm dạng bài nghe ghép từ (**`listen-tap`**), bấm nút gạt **`Phiên âm: Bật / Tắt`** (hoặc **`IPA: Bật / Tắt`**) chỉ đổi màu/nhãn nút nhưng nội dung câu & các thẻ từ ghép bên dưới **không hề ẩn hay hiện phiên âm** (vô hiệu hoàn toàn).
- **Tình trạng bản vá (`21:56` — ĐÃ LÊN LIVE `a0a16c7d`):**
  - **Tab A (`903fa02f`):** bổ sung `bankTilePhonetics?: Record<string, string>` + `buildZhBankTilePhonetics()` & `buildLangBankTilePhonetics()` cho toàn bộ câu `listen-tap`/`word-bank`/`translate-to-target` trên cả 3 ngôn ngữ ZH/EN/JA.
  - **Tab B (`4a603a71` + `508eec7e`):** tạo `src/utils/langPhoneticLookup.ts`, nối phiên âm cho từng thẻ `[data-lwb-add]`/`[data-lwb-rm]` (`LangLessonScreen.ts`) & `[data-wb-pick]`/`[data-wb-remove]` (`DuoLessonScreen.ts`), đồng thời vá trọn `translate-to-target` & 100% khung đề `pattern-cloze` (`MỚI-12C`); `listenTapAndAllKindsPhoneticToggle.test.ts` (**3/3 PASS**).
  - **Đã lên live:** `RUN #48325296452` (`TAB-K.md` `6ca67c33`) đã đưa `a0a16c7d` (chứa `4a603a71`/`508eec7e`/`903fa02f`) lên `https://yubao.online`.
- **Màn hình / Dạng bài:** `LangLessonScreen.ts` & `DuoLessonScreen.ts` (3 ngôn ngữ ZH/EN/JA).
- **Tab chủ:** **Tab B** *(`4a603a71`, `508eec7e`)* + **Tab A** *(`903fa02f`)* + **Tab K** *(`RUN #48325296452`)*.
- **Trạng thái:** **`ĐÃ LÊN LIVE a0a16c7d — CHỜ USER KIỂM LẠI`**.
- **Bằng chứng xác nhận đóng:** User xác nhận lại Mục `2B`/`3B`/`4B` trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) trên điện thoại thật.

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
