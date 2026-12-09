# HƯỚNG DẪN TỰ VẬN HÀNH HÀNG NGÀY — YUBAO LANG

> **Dành cho chủ sản phẩm (User).** Viết ngắn gọn, từng bước bấm được ngay, không thuật ngữ kỹ thuật thừa. Cập nhật mới nhất: **09/12/2026 (~20:20)** — Deploy **ĐÃ XANH**, web chính đã lên **`2638d6e`**, bổ sung hướng dẫn tự kiểm tra khi đăng nhập lỗi.

### Trạng thái nhanh hiện tại (09/12/2026 · 20:30)
- **Web chính `https://yubao.online`:** đang chạy ổn định ở bản **`2638d6e`** (`yubao-lang-audio-v4`, `/privacy` HTTP `200`, đã có đủ khóa Firebase — hết lỗi *"Chưa cấu hình khóa Firebase"*, đã có sửa nút gạt Pinyin `UAT-BUG-001`).
- **Đợt cập nhật kế tiếp (gồm sửa đăng nhập Google chuyển trang `42a845c7` + chuẩn hoá thẻ `谁` `fad81a03` + `YL-143` `6d739b97`):** đã xong hết phần code, **ổ khoá duy nhất còn lại là CI Bước 16** *(bước chạy test quét vét cạn — Tab K đang xử lý trực tiếp)*. Ngay khi Bước 16 xanh và web lên bản mới, bạn chạy nhanh 5 phút theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).
- **Đăng nhập Google (đã chốt nguyên nhân tối 09/12):** Cấu hình trên Firebase Console **đã đúng hết** (`yubao.online` có trong miền được phép, Google đã bật `Enabled`). Lỗi do cách mở cửa sổ nhỏ (popup) cũ trên điện thoại — bản sửa chuyển sang mở toàn trang (redirect `42a845c7`) đã xong, chỉ chờ qua CI Bước 16 là lên web để bạn thử lại.
- **Gương dự phòng `https://yubao-lang-mirror.pages.dev`:** đã đồng bộ **Sync #5 `v4` PASS** (`7465793f`), sẽ đồng bộ tiếp Sync #6 khớp 100% ngay sau khi bản mới lên web chính.
- **Sổ trạng thái theo luật bảng mới:** mỗi tab ghi việc vào file riêng trong `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`; chỉ **Gaia** gộp vào bảng tổng `BANG-TRANG-THAI.md` khi nghiệm thu.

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

## 2. Cách đọc bảng trạng thái theo Luật Bảng Mới (1 phút)

### Luật bảng mới — Tránh đụng hàng khi nhiều tab chạy cùng lúc
- **Bảng tổng chính thức:** [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md) — **chỉ Gaia được sửa và lật `ĐÃ ĐÓNG`** sau mỗi lượt nghiệm thu.
- **Sổ riêng của từng tab (`docs/audit/trang-thai/`):** mỗi tab chỉ ghi việc đang làm / đã làm xong vào file riêng của mình để không ghi đè lẫn nhau:
  - `TAB-A.md` (lõi học & tính điểm) · `TAB-B.md` (màn hình & giao diện) · `TAB-C.md` (bài học & âm thanh) · `TAB-K.md` (cổng kiểm & đưa lên web) · `TAB-N.md` (nghiên cứu & giấy tờ).
- Khi muốn xem **đội nào vừa xong gì trong giờ qua**, mở file trong `docs/audit/trang-thai/`; khi muốn xem **tổng kết chính thức đã được Gaia xác nhận**, mở cuối file [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md).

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
   - Đỏ ở bước **TypeScript / Build (`npm run build`)** hoặc **Test lõi / Test quét nặng bị hết giờ (timeout)** → báo **Tab A** (nếu lỗi ở `src/services/`), **Tab B** (nếu lỗi ở `src/screens/` hoặc `src/components/`), hoặc **Tab K** (nếu do timeout chạy song song trên máy chủ GitHub — Tab K đã tách nhóm 3 bài test quét nặng sang bước chạy riêng nối tiếp để tránh lỗi này).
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
- **Bản chính:** `https://yubao.online` hiện chạy trên máy chủ **GitHub Pages** *(đang ổn định ở bản **`2638d6e`**; đợt vá tiếp theo đang chờ Tab K mở khoá duy nhất CI Bước 16 — test quét vét cạn)*.
- **Bản gương dự phòng:** **`https://yubao-lang-mirror.pages.dev`** là bản sao giống hệt đặt ở máy chủ khác (**Cloudflare Pages** — đã đồng bộ **Sync #5 `v4` PASS**). Sau khi đợt vá tiếp theo lên web chính, Tab K sẽ đồng bộ tiếp Sync #6 để 2 bên giống hệt nhau 100%.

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

## 5. Đăng nhập lỗi thì kiểm gì trước? (2 phút tự đối chiếu)

Khi bấm đăng nhập (Google / Email / SĐT) trên điện thoại hoặc máy tính mà bị lỗi, bạn kiểm nhanh theo đúng **5 bước sau** trước khi báo lỗi:

1. **Kiểm bạn đang mở đúng trình duyệt chưa:**
   - Nếu bạn bấm link từ **Zalo, Facebook hoặc Messenger**, trình duyệt nhỏ bên trong app đó **bị Google chặn đăng nhập** → bấm nút `⋯` chọn **"Mở bằng Safari"** (iPhone) hoặc **"Mở bằng Chrome"** (Android) rồi thử lại.
2. **Kiểm máy bạn đã tải bản mới nhất chưa:**
   - Mở **`https://yubao.online/#/status`** — nếu dòng Commit còn cũ (ví dụ bản cũ `374328e` trước khi có khóa Firebase), bấm **Làm mới / Tải lại phiên bản mới** rồi mở lại hộp thoại đăng nhập.
3. **Kiểm ô đồng ý Chính sách riêng tư & Cổng phụ huynh:**
   - Ô tick đồng ý Chính sách riêng tư mặc định **không tick sẵn** — phải tick vào thì nút Đăng nhập mới sáng lên.
   - Nếu đang chọn hồ sơ trẻ em (`4–6` hoặc `7–11`), app sẽ hiện **Cổng phụ huynh (phép toán nhỏ)** trước khi mở bảng đăng nhập — đó là tính năng bảo vệ trẻ em, không phải lỗi.
4. **Phân biệt lỗi riêng của nút Google với lỗi chung:**
   - Thử bấm chuyển sang tab **Email** (tạo/đăng nhập thử bằng email test):
     - Nếu **Email chạy bình thường, chỉ Google lỗi** → xem thông báo hiện ra:
       - *"Cửa sổ bật lên bị chặn / Đã đóng cửa sổ"* → trình duyệt điện thoại (đặc biệt Safari iPhone / chế độ PWA) đang chặn cửa sổ pop-up của Google; hãy thử bật cho phép pop-up hoặc chờ bản vá chuyển sang kiểu chuyển trang (redirect).
       - *"Tên miền chưa được cấp phép"* (`unauthorized-domain`) → vào **Firebase Console → Authentication → Settings → Authorized domains** kiểm tra đã có đúng `yubao.online` (và `yubao-lang-mirror.pages.dev` nếu test trên gương) chưa.
       - *"Phương thức chưa bật"* (`operation-not-allowed`) → vào **Firebase Console → Authentication → Sign-in method** kiểm tra mục **Google** đã gạt bật (Enabled) chưa.
     - Nếu **cả Google lẫn Email đều báo `"Chưa cấu hình khóa Firebase"`** → máy vẫn đang giữ bản web cũ (quay lại Bước 2) hoặc kiểm 6 mục Secrets `VITE_FIREBASE_*` trong GitHub Repo.
5. **Cách báo lại cho đội xử lý nhanh nhất:**
   - Chụp đúng **1 ảnh màn hình dòng thông báo lỗi** + ghi rõ 3 thông tin: **(a) máy gì / trình duyệt gì** (vd *iPhone Safari*, *Android Chrome*), **(b) mở từ web hay biểu tượng màn hình chính (PWA)**, và **(c) dòng Commit ở `#/status`**. Gửi lại để Tab N ghi vào [SO-UAT.md](SO-UAT.md) và giao đúng tab sửa.

---

## 6. Lịch kiểm tra gọn mỗi tuần / mỗi tháng (cho chủ sản phẩm)

- **Sau mỗi đợt sửa lớn:** bấm **Push origin** → đợi **Actions** xanh → mở `https://yubao.online/#/status` xác nhận khớp mã mới.
- **Mỗi tháng 1 lần (2 phút):** mở hộp thư kiểm tra có email cảnh báo nào từ GitHub Actions (`Monitor Live Release`), Cloudflare, Firebase, hoặc `inet.vn` (tên miền `yubao.online` hết hạn **30/11/2027**) hay không.
- **Trước mỗi lần ra mắt lớn hoặc nộp Store:** chạy nhanh [CHECKLIST-UAT.md](CHECKLIST-UAT.md) trên 1 máy iPhone thật và 1 máy Android thật.
