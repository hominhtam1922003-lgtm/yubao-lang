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
| **`UAT-BUG-003`** | `09/12/2026 tối` | Đăng nhập Google lỗi trên di động *(kiểm Firebase Console tối 09/12: **cấu hình Console ĐÚNG HẾT** — `yubao.online` đã có trong miền được phép, Google provider `Enabled`; nguyên nhân chốt: luồng popup phía app trên di động)* | `AuthModal` & `authService.ts` (`signInWithRedirect` / `getRedirectResult` — `42a845c7`, gia cố Email/SMS `55452cd1`) | **Tab B + Tab K** | **`CHỜ DEPLOY BẢN MỚI ĐỂ KIỂM LẠI TRÊN MÁY THẬT`** |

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
  2. **Kiểm tra trực tiếp Firebase Console (tối 09/12/2026): CẤU HÌNH CONSOLE ĐÚNG HẾT** — miền `yubao.online` đã nằm trong danh sách *Authorized domains* (miền được phép) và phương thức đăng nhập **Google** đã bật (`Enabled`).
  3. **Nguyên nhân chốt & bản vá phía app:** Lỗi đến từ **luồng cửa sổ bật lên (`signInWithPopup`) phía app trên trình duyệt di động/PWA**. **Tab B đã sửa xong tại commit `42a845c7`** (tự chuyển sang `signInWithRedirect` trên di động/PWA, xử lý đủ 3 nhánh `getRedirectResult` thành công/lỗi/huỷ, gia cố `authDomain`; kèm `55452cd1` gia cố kiểm định & tiếng Việt cho Email/SMS, tổng cụm auth `15/15` PASS).
- **Màn hình / Dạng bài:** `AuthModal` & `src/services/authService.ts` trên `https://yubao.online`.
- **Tab chủ:** **Tab B** *(đã vá xong `42a845c7` + `55452cd1`)* · **Tab K** *(mở khoá CI Bước 16 để đưa bản mới lên live)*.
- **Trạng thái:** **`CHỜ DEPLOY BẢN MỚI ĐỂ KIỂM LẠI TRÊN MÁY THẬT`** *(live hiện vẫn ở `2638d6e` trước bản sửa redirect `42a845c7`, chờ Tab K xử lý CI Bước 16 để deploy xanh)*.
- **Bằng chứng xác nhận đóng:** CI deploy xanh đưa `42a845c7` lên `https://yubao.online` + User chạm đăng nhập Google thành công trên điện thoại thật theo Mục 3 của [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).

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
