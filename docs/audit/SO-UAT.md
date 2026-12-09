# SỔ GHI LỖI NGHIỆM THU TRÊN MÁY THẬT (UAT) — YUBAO LANG

- **Người lập & giữ sổ:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Mục đích:** Theo dõi tập trung mọi lỗi do **User bắt trực tiếp trên điện thoại / máy thật** (tách biệt với sổ lỗi kiểm toán tự động `SO-LOI-DOT-1/2.md`).
- **Quy ước ghi mục:** Từ nay mỗi lỗi UAT phát sinh được ghi thành **1 mục riêng (`UAT-BUG-001`, `UAT-BUG-002`, …)** gồm đủ: **Thời điểm bắt**, **Hiện tượng**, **Màn hình / Dạng bài**, **Tab chủ**, **Trạng thái**, và **Bằng chứng xác nhận đóng** (commit vá + User xác nhận lại trên máy thật).

---

## Bảng tổng hợp nhanh

| Mã UAT | Thời điểm bắt | Tóm tắt hiện tượng | Màn hình / Dạng bài | Tab chủ | Trạng thái |
|---|---|---|---|---|---|
| **`UAT-BUG-001`** | `09/12/2026 20:02` | Nút gạt bật/tắt Pinyin không có hiệu lực trong bài nghe | Bài nghe ZH (`DuoLessonScreen` — `listen-meaning` / `listen-hanzi` / `listen-tap`, và kiểm chéo `RadioScreen` / `ListeningCycle4Step` nếu có) | **Tab B** | **`ĐÃ GIAO TAB B`** *(chờ vá & User kiểm lại trên máy thật)* |

---

## Chi tiết từng lỗi UAT

### `UAT-BUG-001` — Nút gạt Pinyin không có hiệu lực trong bài nghe
- **Thời điểm bắt:** `09/12/2026 · 20:02 (+07:00)` (User kiểm thực tế trên máy thật).
- **Hiện tượng:** Khi đang làm dạng bài nghe, bấm nút gạt bật/tắt Pinyin không làm thay đổi việc hiện/ẩn Pinyin như kỳ vọng.
- **Màn hình / Dạng bài:** Các dạng bài nghe tiếng Trung trong phiên học chính (`src/screens/DuoLessonScreen.ts`: `listen-meaning` dòng `1731`, `listen-hanzi` dòng `1787`, `listen-tap` dòng `1813` + `renderWordBankBlock`, nhánh `effectiveTogglePy`/`effectiveShowPy` dòng `1712–1724` và handler gạt dòng `2452`/`2837`; cần rà chéo cả `RadioScreen.ts` / `ListeningCycle4Step.ts` nếu xuất hiện nút gạt Pinyin và lưu ý đối chiếu giữa bản live `374328e` với `HEAD`).
- **Tab chủ:** **Tab B** *(Màn hình / Cửa vào / UI)*.
- **Trạng thái:** **`ĐÃ GIAO TAB B`** *(chờ bản vá + test DOM tái lập bấm nút gạt Pinyin ngay trong bài nghe + User xác nhận lại trên máy thật sau khi lên live)*.
- **Bằng chứng xác nhận đóng (điền khi xong):** *(chờ commit Tab B & xác nhận UAT máy thật của User)*.

---

## Mẫu ghi thêm lỗi UAT mới (dùng cho các mục `UAT-BUG-002+`)

```markdown
### `UAT-BUG-XXX` — <Tên ngắn của lỗi>
- **Thời điểm bắt:** `DD/MM/2026 · HH:MM (+07:00)` (Thiết bị / Trình duyệt / Bản live SHA)
- **Hiện tượng:** <Mô tả chính xác thao tác của User & điều sai quan sát được>
- **Màn hình / Dạng bài:** <Route / Màn hình / Dạng bài cụ thể>
- **Tab chủ:** **Tab A / B / C / K**
- **Trạng thái:** `MỚI BẮT` / `ĐÃ GIAO TAB ...` / `ĐÃ VÁ — CHỜ USER KIỂM LẠI` / `ĐÃ KHÉP`
- **Bằng chứng xác nhận đóng:** <Commit vá + test tự động + User xác nhận PASS trên máy thật>
```
