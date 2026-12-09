# SỔ GHI LỖI NGHIỆM THU TRÊN MÁY THẬT (UAT) — YUBAO LANG

- **Người lập & giữ sổ:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Theo dõi tập trung mọi lỗi do **User bắt trực tiếp trên điện thoại / máy thật** (tách biệt với sổ lỗi kiểm toán tự động `SO-LOI-DOT-1/2.md`).
- **Quy ước ghi mục:** Mỗi lỗi UAT phát sinh được ghi thành **1 mục riêng (`UAT-BUG-001`, `UAT-BUG-002`, …)** gồm đủ: **Thời điểm bắt**, **Hiện tượng**, **Màn hình / Dạng bài**, **Tab chủ**, **Trạng thái**, và **Bằng chứng xác nhận đóng** (commit vá + User xác nhận lại trên máy thật).

---

## Bảng tổng hợp nhanh

| Mã UAT | Thời điểm bắt | Tóm tắt hiện tượng | Màn hình / Dạng bài | Tab chủ | Trạng thái |
|---|---|---|---|---|---|
| **`UAT-BUG-001`** | `09/12/2026 20:02` | Nút gạt bật/tắt Pinyin không có hiệu lực trong bài nghe | Bài nghe ZH/EN/JA (`DuoLessonScreen`, `LangLessonScreen`, `RadioScreen`) | **Tab B** | **`ĐÃ LÊN LIVE 2638d6e (+ 58a744a1) — CHỜ USER KIỂM LẠI`** |
| **`UAT-BUG-002`** | `09/12/2026 tối` | Pinyin của chữ **`谁`** không nhất quán giữa **`shéi`** và **`shuí`** trong cùng kho bài học | Thẻ từ & câu ví dụ ZH (`content/stage-{1..4}/words.json`, `readings.json`) | **Tab C** | **`ĐÃ SỬA TRÊN ĐĨA (0 shuí / 15 shéi) — CHỜ TAB C COMMIT`** |
| **`UAT-BUG-003`** | `09/12/2026 tối` | Modal đăng nhập báo `"Chưa cấu hình khóa Firebase"` (bản cũ `374328e`) → sau deploy `2638d6e` **đã có khoá**, còn **lỗi luồng đăng nhập Google** | `AuthModal` & `authService.ts` trên live `https://yubao.online` (`2638d6e`) | **Tab A + Tab B + Tab K** | **`HẾT LỖI THIẾU KHOÁ TRÊN 2638d6e · ĐANG SỬA LUỒNG GOOGLE`** |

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
- **Trạng thái:** **`ĐÃ GIAO TAB C (ĐANG THI CÔNG)`** — yêu cầu: (1) chuẩn hoá 100% `谁` về **1 cách đọc thống nhất duy nhất** trên toàn kho; (2) cắm cổng QA cứng **"một từ một cách đọc"** trong `scripts/verify-content-readings.mjs` (+ test gieo lỗi `audioBlockGates.test.ts`) để bắt mọi từ khác bị ghi 2 biến thể đọc lẫn nhau.
- **Bằng chứng xác nhận đóng:** *(chờ commit Tab C + `qa:readings` PASS + User kiểm lại trên bản mới)*.

### `UAT-BUG-003` — Modal đăng nhập: đã hết `"Chưa cấu hình khóa Firebase"` trên live `2638d6e`, đang sửa luồng đăng nhập Google
- **Thời điểm bắt:** `09/12/2026 · tối (+07:00)` (User mở hộp thoại Đăng nhập trên `https://yubao.online`).
- **Diễn biến 2 bước đã xác minh:**
  1. **Vế 1 (ĐÃ XONG TRÊN LIVE `2638d6e`):** Lỗi `"Chưa cấu hình khóa Firebase."` xuất hiện do bản live cũ `374328e` build trước khi nạp 6 secret `VITE_FIREBASE_*`. Sau khi Deploy Run `#48309333168` chạy xanh lên **`2638d6e`**, Tab K đã mở kiểm trực tiếp `AuthModal` trên `https://yubao.online`: thông báo thiếu khoá **đã biến mất 100%** trên cả 3 tab `Google`/`SMS`/`Email`.
  2. **Vế 2 (ĐANG SỬA):** Luồng bấm đăng nhập bằng nút **Google** (`src/services/authService.ts:1294-1297`, hiện dùng `signInWithPopup`) đang được xử lý tiếp để hoạt động ổn định trên cả desktop và điện thoại/PWA *(xem thêm Mục 5 `"Đăng nhập lỗi thì kiểm gì trước?"` trong [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md))*.
- **Màn hình / Dạng bài:** `AuthModal` & `src/services/authService.ts` trên `https://yubao.online`.
- **Tab chủ:** **Tab A + Tab B** *(luồng Google Sign-In)* & **Tab K** *(xác minh live)*.
- **Trạng thái:** **`HẾT LỖI THIẾU KHOÁ TRÊN 2638d6e · ĐANG SỬA LUỒNG GOOGLE`**.
- **Bằng chứng xác nhận đóng:** Commit sửa luồng đăng nhập Google + deploy xanh lên `https://yubao.online` + User đăng nhập thành công bằng nút Google trên điện thoại thật.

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
