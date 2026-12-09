# HƯỚNG DẪN TỰ VẬN HÀNH HÀNG NGÀY — YUBAO LANG

> **Dành cho chủ sản phẩm (User).** Viết ngắn gọn, từng bước bấm được ngay, không thuật ngữ kỹ thuật thừa. Khi cần kiểm tra trang web, xem tiến độ sửa lỗi hay xử lý sự cố, chỉ cần mở đúng mục bên dưới.

---

## 1. Cách tự kiểm tra bản web `yubao.online` có mới chưa (30 giây)

### Bước 1 — Xem bản mới nhất bạn vừa đẩy lên GitHub là mã nào
1. Mở **GitHub Desktop** (hoặc trang GitHub của dự án `yubao-lang`).
2. Xem **7 ký tự mã đầu tiên** của lần lưu (commit) mới nhất ở dòng trên cùng (ví dụ: `e59c572`).
   - *Lưu ý:* Nếu nút **Push origin** trong GitHub Desktop vẫn đang hiện số (ví dụ `Push origin (3)`), nghĩa là bản mới vẫn còn nằm trên máy tính của bạn — **phải bấm Push origin trước** thì trang web mới tự cập nhật.

### Bước 2 — Xem trang web đang chạy thật là mã nào
1. Mở trình duyệt vào thẳng địa chỉ: **`https://yubao.online/#/status`**
2. Nhìn dòng **Commit** trên màn hình:
   - Nếu **7 ký tự khớp** với mã mới nhất trên GitHub và hiện dòng xanh **`✓ Khớp phiên bản mới nhất`** → **Trang web ĐÃ LÊN BẢN MỚI.**
   - Nếu **chưa khớp** → sang Bước 3 kiểm tra xem quá trình đưa lên web đang chạy hay bị dừng.
   - *(Cách dự phòng nếu muốn xem nhanh không cần mở app: vào **`https://yubao.online/release-meta.json`**, xem dòng `"commitSha"` và `"builtAt"`.)*

### Bước 3 — Khi điện thoại vẫn hiện bản cũ dù web đã lên bản mới
- Mở **`https://yubao.online/#/status`** ngay trên chiếc điện thoại đó và bấm nút **Làm mới / Tải lại phiên bản mới** (hoặc kéo tải lại trang 2 lần). App sẽ tự dọn bản lưu tạm cũ và tải bản mới.

---

## 2. Cách đọc bảng trạng thái `BANG-TRANG-THAI.md` (1 phút)

Mở file [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md). Đây là **sổ theo dõi chung duy nhất** của toàn bộ dự án.

### 5 cột cần nhìn
| Cột | Ý nghĩa dễ hiểu |
|---|---|
| **Mã** | Số thứ tự công việc (`YL-...` là sổ lỗi đợt 1; `DT2-...` là sổ lỗi đợt 2). |
| **Tên ngắn** | Mô tả lỗi hoặc tính năng đó là gì. |
| **Tab** | Đội nào phụ trách chính: **A** = lõi học/tính điểm · **B** = giao diện/màn hình · **C** = bài học & âm thanh · **K** = cổng kiểm tra & đưa lên web · **N** = nghiên cứu & viết đặc tả (không sửa code). |
| **Phụ thuộc** | Mã này phải chờ mã nào xong trước, hoặc ghi chú tóm tắt phần đã làm. |
| **Trạng thái** | Tiến độ hiện tại (xem bảng 5 nhãn bên dưới). |

### 5 nhãn trạng thái
- **`CHƯA LÀM`** — Chưa có ai nhận làm.
- **`ĐANG LÀM`** — Đang có 1 tab thi công.
- **`CHỜ NGHIỆM THU`** — Tab làm xong rồi, đã chạy thử tự động, đang chờ **Gaia** kiểm tra độc lập.
- **`ĐÃ ĐÓNG`** — **Chỉ Gaia được ghi nhãn này** sau khi tự kiểm chứng đạt thật. Đây mới là việc đã xong thật.
- **`ĐÃ RÚT`** — Đã đồng ý bỏ hoặc hoãn sang phiên bản sau (V2) vì không còn cần thiết hoặc trùng mã khác.

### Mẹo đọc nhanh không phải cuộn cả 238 dòng
- Kéo thẳng xuống **mục cuối cùng** của [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md): ở đó luôn có dòng **Tổng kết sau mỗi lượt nghiệm thu của Gaia** (bao nhiêu mã ĐÃ ĐÓNG, ĐÃ RÚT, CHỜ NGHIỆM THU, CHƯA LÀM) và lý do từng mã bị giữ lại.
- Muốn biết **việc nào đang chờ bạn bấm duyệt**, mở file ngắn hơn: [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) (chỉ mất 3 phút đọc).

---

## 3. Khi đưa lên web (Deploy) bị ĐỎ thì làm gì? (2 phút)

Mỗi lần bạn bấm **Push origin**, GitHub tự động chạy một loạt bài kiểm tra trước khi đưa bản mới lên `yubao.online`. **Nếu có 1 bài kiểm tra bị ĐỎ, bản cũ đang chạy trên `yubao.online` vẫn an toàn, không bị sập** — chỉ là bản mới chưa được đưa lên thôi.

### 4 bước xử lý
1. Mở trang GitHub của dự án → bấm tab **Actions** trên thanh menu.
2. Bấm vào dòng **`Deploy Yubao Lang to GitHub Pages`** mới nhất có dấu **X đỏ**.
3. Nhìn xem **bước nào bị đánh dấu X đỏ** rồi gửi đúng tên bước đó + ảnh chụp (hoặc 10 dòng lỗi cuối) cho đúng tab xử lý:
   - Đỏ ở bước **TypeScript / Build (`npm run build`)** hoặc **Test lõi (`npm test`)** → báo **Tab A** (nếu lỗi ở `src/services/`) hoặc **Tab B** (nếu lỗi ở `src/screens/` hoặc `src/components/`).
   - Đỏ ở bước **Kiểm nội dung / Đọc / Âm thanh / Nét chữ / Font (`qa:content`, `qa:readings`, `qa:audio`, `qa:strokes`, `qa:fonts`)** → báo **Tab C**.
   - Đỏ ở bước **Kiểm hồi quy / Bảo mật / Hồ sơ build / Deploy (`qa:regression`, `qa:secrets`, `qa:profile`, `Deploy`)** → báo **Tab K**.
4. Sau khi tab sửa xong và báo lại, bạn chỉ cần bấm **Push origin** thêm 1 lần → đợi dấu **tích xanh** là xong.

### Trường hợp hiếm: Deploy xanh rồi nhưng mở web thấy lỗi nặng trên máy thật
- Quay lại ngay bản tốt trước đó mà **không cần đợi sửa code**:
  1. Vào GitHub → tab **Actions** → chọn **`Rollback Yubao Lang Production (YL-122)`** ở cột trái.
  2. Bấm **Run workflow** → dán mã commit bản tốt trước đó (7 ký tự) và ghi lý do ngắn → bấm nút xanh chạy.
  3. Đợi ~3 phút, vào lại `https://yubao.online/#/status` kiểm tra đã quay về đúng bản tốt.

---

## 4. Bản gương dự phòng (Failover) là gì & khi nào dùng?

### Hiểu đơn giản
- **Bản chính:** `https://yubao.online` hiện chạy trên máy chủ **GitHub Pages**.
- **Bản gương dự phòng:** **`https://yubao-lang-mirror.pages.dev`** là bản sao giống hệt đặt ở máy chủ khác (**Cloudflare Pages**).

### Khi nào KHÔNG cần chuyển sang bản gương?
- Khi Deploy bị đỏ *(vì bản chính vẫn đang chạy bình thường)*.
- Khi chỉ 1 máy bị mạng yếu hoặc kẹt bộ nhớ tạm trình duyệt *(chỉ cần tải lại ở `#/status`)*.

### Khi nào CẦN chuyển `yubao.online` sang bản gương?
Chỉ chuyển khi **máy chủ GitHub Pages bị sập thật**, với một trong các dấu hiệu sau:
- Mở `https://yubao.online` hiện lỗi trang trắng / lỗi máy chủ (`500`, `502`, `503`, `504`, `429`) trên **nhiều mạng khác nhau** (Wi-Fi và 4G đều lỗi).
- Hoặc hệ thống giám sát tự động **`Monitor Live Release`** trên GitHub Actions báo đỏ liên tiếp từ **2 lần trở lên** (không phải do lỗi mạng nhà bạn).

### 3 bước chuyển sang bản gương (mất ~3 phút, không mất tiến độ người học)
1. Đăng nhập **Cloudflare Dashboard** → chọn mục **Workers & Pages** → bấm vào dự án **`yubao-lang-mirror`**.
2. Chọn tab **Custom domains** → bấm **Set up a custom domain** → gõ `yubao.online` → bấm **Activate domain** *(Cloudflare sẽ tự đổi hướng tên miền và tự bật khóa ổ khóa xanh HTTPS trong ~1–3 phút)*.
3. Đợi tối đa **5 phút**, mở lại `https://yubao.online` trên điện thoại và thử mở 1 bài học để xác nhận trang đã chạy lại bình thường.

### Khi GitHub Pages hết sập, chuyển ngược lại (Failback)
- Làm đúng 2 bước trong mục 4 của [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md):
  1. Gỡ `yubao.online` khỏi **Custom domains** của `yubao-lang-mirror`.
  2. Trong **Cloudflare → `yubao.online` → DNS → Records**, đặt lại 4 địa chỉ IP của GitHub Pages (`185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`, để **mây xám / DNS only**).
- *(Hoặc báo **Tab K** chạy lệnh kiểm tra sau khi bạn thao tác xong trên Cloudflare Dashboard.)*

---

## 5. Lịch kiểm tra gọn mỗi tuần / mỗi tháng (cho chủ sản phẩm)

- **Sau mỗi đợt sửa lớn:** bấm **Push origin** → đợi **Actions** xanh → mở `https://yubao.online/#/status` xác nhận khớp mã mới.
- **Mỗi tháng 1 lần (2 phút):** mở hộp thư kiểm tra có email cảnh báo nào từ GitHub Actions (`Monitor Live Release`), Cloudflare, Firebase, hoặc `inet.vn` (tên miền `yubao.online` hết hạn **30/11/2027**) hay không.
- **Trước mỗi lần ra mắt lớn hoặc nộp Store:** chạy nhanh [CHECKLIST-UAT.md](CHECKLIST-UAT.md) trên 1 máy iPhone thật và 1 máy Android thật.
