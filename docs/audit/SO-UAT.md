# SỔ GHI LỖI NGHIỆM THU TRÊN MÁY THẬT (UAT) — YUBAO LANG

- **Người lập & giữ sổ:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Theo dõi tập trung mọi lỗi do **User bắt trực tiếp trên điện thoại / máy thật** (tách biệt với sổ lỗi kiểm toán tự động `SO-LOI-DOT-1/2.md`).
- **Quy ước ghi mục:** Mỗi lỗi UAT phát sinh được ghi thành **1 mục riêng (`UAT-BUG-001`, `UAT-BUG-002`, …)** gồm đủ: **Thời điểm bắt**, **Hiện tượng**, **Màn hình / Dạng bài**, **Tab chủ**, **Trạng thái**, và **Bằng chứng xác nhận đóng** (commit vá + User xác nhận lại trên máy thật).

---

## Bảng tổng hợp nhanh

| Mã UAT | Thời điểm bắt | Tóm tắt hiện tượng | Màn hình / Dạng bài | Tab chủ | Trạng thái |
|---|---|---|---|---|---|
| **`UAT-BUG-001`** | `09/12/2026 20:02` | Nút gạt bật/tắt Pinyin không có hiệu lực trong bài nghe | Bài nghe ZH/EN/JA (`DuoLessonScreen`, `LangLessonScreen`, `RadioScreen`) | **Tab B** | **`ĐÃ LÊN LIVE 2638d6e (+ 58a744a1) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-002`** | `09/12/2026 tối` | Pinyin của chữ **`谁`** không nhất quán giữa **`shéi`** và **`shuí`** (+ 49 ca đa âm ngữ cảnh) | Thẻ từ & câu ví dụ ZH (`content/stage-{1..4}/words.json`, `readings.json`) | **Tab C** | **`ĐÃ VÁ & COMMIT (fad81a03) — CHỜ PUSH & USER KIỂM LẠI`** |
| **`UAT-BUG-003`** | `09/12/2026 tối` | Đăng nhập Google lỗi trên di động *(Firebase Console **ĐÚNG HẾT**: `yubao.online` có trong miền được phép, Google `Enabled`; nguyên nhân chốt: luồng popup phía app trên di động + Tab K `0d01700f` đo thêm HTTP 403 Referrer `baobao-b23ad.firebaseapp.com/*` trên Google Cloud API key)* | `AuthModal` & `authService.ts` (`signInWithRedirect` / `getRedirectResult` — `42a845c7`, gia cố Email/SMS `55452cd1`) | **Tab B + Tab K + User (GCP Referrer)** | **`CHỜ DEPLOY BẢN MỚI ĐỂ KIỂM LẠI TRÊN MÁY THẬT`** |
| **`UAT-BUG-004`** | `09/12/2026 20:31` | Dạng bài **`listen-tap`** (nghe ghép từ): bấm nút **`Phiên âm` / `IPA`** không có tác dụng gì trên màn hình *(đã xác nhận trực tiếp từ code)* | `src/screens/LangLessonScreen.ts:1602–1645, 1717–1718` (`isListenTap` & `wbPool`/`wbChosen` không dùng `effHints`; rà chéo `translate-to-target` & `DuoLessonScreen.ts` `listen-tap`) | **Tab B** *(sửa)* + **Tab K** *(dựng cổng kiểm tự động)* | **`ĐÃ GIAO TAB B SỬA + TAB K DỰNG CỔNG`** |

---

## Chi tiết từng lỗi UAT

### `UAT-BUG-001` — Nút gạt Pinyin không có hiệu lực trong bài nghe
- **Thời điểm bắt:** `09/12/2026 · 20:02 (+07:00)` (User kiểm thực tế trên máy thật).
- **Hiện tượng:** Khi đang làm dạng bài nghe, bấm nút gạt bật/tắt Pinyin không làm thay đổi việc hiện/ẩn Pinyin như kỳ vọng.
- **Màn hình / Dạng bài:** Bài nghe thuần & bài học trong `src/screens/DuoLessonScreen.ts`, `LangLessonScreen.ts`, `RadioScreen.ts`.
- **Tab chủ:** **Tab B** *(Màn hình / Cửa vào / UI)*.
- **Trạng thái:** **`ĐÃ VÁ (2638d6e1) — CHỜ DEPLOY & USER KIỂM LẠI`** *(Tab B đã commit bản sửa bật/tắt tức thì Pinyin/gợi ý trên bài nghe thuần và đồng bộ trên cả 3 màn `Duo`/`Lang`/`Radio`)*.
- **Bằng chứng xác nhận đóng:** Commit `2638d6e1` *(chờ User bấm Push → deploy xanh → kiểm lại trên điện thoại thật để lật `ĐÃ KHÉP`)*.

### `UAT-BUG-002` — Pinyin của từ `谁` không nhất quán giữa `shéi` và `shuí`
- **Thời điểm bắt:** `09/12/2026 · tối (+07:00)` (User bắt trực tiếp trên máy thật khi học bài Tiếng Trung).
- **Hiện tượng:** Cùng một từ **`谁`** (ai) nhưng chỗ hiển thị `shéi` (mục từ gốc `words.json:1511`, câu `tā shì shéi?`), chỗ khác lại hiển thị `shuí` (`nǐ de zhōng wén lǎo shī shì shuí?`, `wǒ zhèng zài gēn shuí jiǎng huà?`, `shuí yě bù gōng zuò...`), gây rối cho người mới học.
- **Màn hình / Dạng bài:** Thẻ từ vựng, câu ví dụ & bài học Tiếng Trung (`content/stage-{1..4}/words.json` & `lessons.json`; đo trực tiếp trên cây `2638d6e1` thấy **6** vị trí `shéi` lẫn với **9** vị trí `shuí`).
- **Tab chủ:** **Tab C** *(Nội dung / Âm thanh)*.
- **Trạng thái:** **`ĐÃ VÁ & COMMIT (fad81a03) — CHỜ PUSH & USER KIỂM LẠI`** — Tab C đã thống nhất `9/9` `shuí → shéi`, sửa thêm 49 ca lệch đa âm ngữ cảnh (tổng **58 ca** trên `都/得/地/便宜/行/调/处/落/着`), mở rộng cổng cứng `dt2024_zhPolyphoneSentence` lên **44 luật** (`17.097/17.097` trường = `0` lỗi, `audioBlockGates.test.ts` 19/19 PASS).
- **Bằng chứng xác nhận đóng:** Commit `fad81a03` *(chờ Push lên live & User kiểm lại Mục 2 trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md))*.

### `UAT-BUG-003` — Đăng nhập Google lỗi trên điện thoại *(đã chốt nguyên nhân luồng popup phía app; Firebase Console đúng hết)*
- **Thời điểm bắt:** `09/12/2026 · tối (+07:00)` (User mở hộp thoại Đăng nhập trên `https://yubao.online`).
- **Kết quả kiểm chứng & chốt nguyên nhân (tối 09/12/2026):**
  1. **Vế thiếu khóa Firebase (ĐÃ HẾT TRÊN LIVE `2638d6e`):** Thông báo `"Chưa cấu hình khóa Firebase."` trên bản cũ `374328e` đã biến mất 100% sau Deploy Run `#48309333168`.
  2. **Kiểm tra trực tiếp Firebase Console (tối 09/12/2026): CẤU HÌNH FIREBASE CONSOLE ĐÚNG HẾT** — miền `yubao.online` đã nằm trong danh sách *Authorized domains* (miền được phép) và phương thức đăng nhập **Google** đã bật (`Enabled`).
  3. **Nguyên nhân phía app & bản vá đã sẵn sàng:** Luồng cửa sổ bật lên (`signInWithPopup`) kẹt trên trình duyệt di động/PWA. **Tab B đã sửa xong tại commit `42a845c7`** (tự chuyển sang `signInWithRedirect` trên di động/PWA, xử lý đủ 3 nhánh `getRedirectResult`, gia cố `authDomain`; kèm `55452cd1` gia cố Email/SMS, cụm auth `15/15` PASS).
  4. **Phát hiện bổ sung ngoài code của Tab K (`0d01700f` — Google Cloud Console API Key Referrer):** Đo trực tiếp `Referer: https://baobao-b23ad.firebaseapp.com/` trả **`HTTP 403 PERMISSION_DENIED`** (còn `https://yubao.online/` trả `200 OK`). Vì trang trung gian xác thực của Firebase chạy ở `https://baobao-b23ad.firebaseapp.com/__/auth/handler` cho **cả popup lẫn redirect**, User cần vào **Google Cloud Console → APIs & Services → Credentials → Browser API key → Website restrictions** thêm 2 dòng: **`https://baobao-b23ad.firebaseapp.com/*`** và **`https://yubao-lang-mirror.pages.dev/*`**.
- **Màn hình / Dạng bài:** `AuthModal` & `src/services/authService.ts` trên `https://yubao.online`.
- **Tab chủ:** **Tab B** *(đã vá xong `42a845c7` + `55452cd1`)* · **Tab K** *(đã mở khoá CI Bước 16 ở `0d01700f`)* · **User** *(thêm 2 HTTP Referrer trên Google Cloud Console & bấm Push)*.
- **Trạng thái:** **`CHỜ DEPLOY BẢN MỚI ĐỂ KIỂM LẠI TRÊN MÁY THẬT`** *(CI Bước 16 đã được Tab K vá xong ở `0d01700f`, chỉ chờ Push đưa `42a845c7` lên live & User thêm Referrer `baobao-b23ad.firebaseapp.com/*`)*.
- **Bằng chứng xác nhận đóng:** CI deploy xanh đưa `42a845c7` lên `https://yubao.online` + User thêm HTTP Referrer + User chạm đăng nhập Google thành công trên điện thoại thật theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).

### `UAT-BUG-004` — Dạng bài `listen-tap`: nút gạt `Phiên âm` / `IPA` vô hiệu
- **Thời điểm bắt:** `09/12/2026 · 20:31 (+07:00)` (User bắt trực tiếp trên máy thật và đã xác nhận từ mã nguồn).
- **Hiện tượng:** Khi đang làm dạng bài nghe ghép từ (**`listen-tap`**), bấm nút gạt **`Phiên âm: Bật / Tắt`** (hoặc **`IPA: Bật / Tắt`**) chỉ đổi màu/nhãn nút nhưng nội dung câu & các thẻ từ ghép bên dưới **không hề ẩn hay hiện phiên âm** (vô hiệu hoàn toàn).
- **Xác nhận trực tiếp trong code:** Tại `src/screens/LangLessonScreen.ts:1717–1718` nút `[data-ls-hints]` vẫn hiển thị cho `listen-tap`, nhưng trong thân render `isListenTap` (`LangLessonScreen.ts:1609–1615`) và các thẻ từ `wbChosen` / `wbPool` (`:1639`, `:1643`), biến **`effHints` không hề được dùng** (chỉ dùng trong nhánh `toVi` dòng `1617`). Cần rà chéo đồng thời nhánh `translate-to-target` (`LangLessonScreen.ts:1625–1628`) và `listen-tap` tiếng Trung (`DuoLessonScreen.ts:1814–1823`, `2105–2126`) để đảm bảo mọi nút gạt đều có tác dụng thật hoặc không hiển thị nút thừa vô hiệu.
- **Màn hình / Dạng bài:** `LangLessonScreen.ts` (`listen-tap` EN/JA — và rà chéo `DuoLessonScreen.ts` `listen-tap` ZH).
- **Tab chủ:** **Tab B** *(sửa logic & UI)* + **Tab K** *(dựng cổng kiểm tự động xác nhận mọi nút gạt hiển thị trên mọi dạng bài của cả 3 ngôn ngữ ZH/EN/JA đều tạo thay đổi DOM thật khi bấm)*.
- **Trạng thái:** **`ĐÃ GIAO TAB B SỬA + TAB K DỰNG CỔNG`**.
- **Bằng chứng xác nhận đóng:** Commit sửa của Tab B + test DOM tái lập bấm nút Phiên âm/IPA trong `listen-tap` của cả 3 ngôn ngữ + cổng kiểm tự động của Tab K PASS + User xác nhận lại trên điện thoại thật theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).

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
