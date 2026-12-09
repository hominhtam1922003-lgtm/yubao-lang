# HƯỚNG DẪN TỰ VẬN HÀNH HÀNG NGÀY — YUBAO LANG

> **Dành cho chủ sản phẩm (User).** Viết ngắn gọn, từng bước bấm được ngay, không thuật ngữ kỹ thuật thừa. Cập nhật thực tế: **09/12/2026 (~21:16)** — Đường đưa lên web (Deploy) **đang ĐỎ 3 lượt liên tiếp**, web chính vẫn đang chạy an toàn ở bản **`a870568`**, đội **K + A** *(cùng B ở 2 điểm chặn)* đang xử lý thông đường.

### Trạng thái thật hiện tại (09/12/2026 · 21:16 — chỉ ghi việc đã xảy ra)
- **Đưa lên web (Deploy) ĐANG ĐỎ 3 LƯỢT LIÊN TIẾP (sau mốc `a870568`):**
  - Các lượt đẩy mới nhất (`#48317560846`, `#48318074775`, `#48319211099` và các lượt nối tiếp trong đợt sửa D) đang dừng đỏ ở cổng kiểm tự động (Bước `#5` trước đó đã thông; hiện còn vướng ở Bước `#17` kiểm nút quay lại `✕` & Bước `#18` lỗi khớp chữ trong 1 bài test).
  - **Đội K + A** *(phối hợp Tab B cho 2 điểm chặn Bước `#17`/`#18`)* **đang xử lý thông đường** — hiện **chưa có lượt deploy xanh mới** sau `a870568`.
- **Web chính `https://yubao.online`:** vẫn đang chạy an toàn ở bản **`a870568`** (`yubao-lang-audio-v4`, `/privacy` hoạt động bình thường, đã có đủ khóa Firebase, đã có sửa nút gạt Pinyin `UAT-BUG-001`, thẻ `谁` `UAT-BUG-002`, bản sửa đăng nhập Google chuyển trang `42a845c7` + Email/SMS `55452cd1`, `YL-143`, `YL-154(c)`).
  - *Lưu ý rõ:* mọi bản sửa làm **sau `a870568`** (như `listen-tap` `4a603a71`, `D1`, `D2`, `D5`, `D6+D7`, `D10`, `MỚI-12E`, `YL-017`) **CHƯA lên web chính** do đường deploy đang đỏ.
- **Đăng nhập Google (`UAT-BUG-003`) — CHỜ BẠN KIỂM LẠI TRÊN MÁY THẬT:**
  - Bản sửa chuyển trang `42a845c7` đã nằm trong bản live **`a870568`**; Firebase Console đúng hết; Gaia đã bổ sung đủ **4 địa chỉ được phép** cho khóa Browser API (`yubao.online/*`, `www.yubao.online/*`, `baobao-b23ad.firebaseapp.com/*`, `yubao-lang-mirror.pages.dev/*`, giữ nguyên giới hạn 3 API, đã đo trả `200 OK`). Hiện đang chờ bạn kiểm lại trực tiếp trên điện thoại theo Mục `1A` trong [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md).
- **Gương dự phòng `https://yubao-lang-mirror.pages.dev`:** đang ở **Sync #7 (`18a1bdf5`, bản `770696d`, `qa:mirror` chuẩn `0` sai lệch)**; sẽ đồng bộ lại khớp 100% web chính chỉ sau khi đường deploy xanh trở lại.
- **Luật bảng mới đang vận hành:** cả 5 tab ghi tiến độ vào sổ riêng trong `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`, không sửa chung `BANG-TRANG-THAI.md` nên không xảy ra xung đột bảng.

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

### Luật bảng mới đang vận hành ra sao? (Tránh đụng hàng khi 5 tab chạy cùng lúc)
- **Nguyên tắc cốt lõi:** Không tab nào được sửa chung file tổng [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md) lúc đang chạy việc nữa — nhờ vậy từ tối 09/12 đến nay 5 tab làm việc song song **0 lần xung đột bảng**.
- **Sổ riêng của từng tab (`docs/audit/trang-thai/`):** mỗi tab chỉ cập nhật trạng thái, mã commit và kết quả tự kiểm vào đúng 1 file của mình:
  - [TAB-A.md](trang-thai/TAB-A.md) *(lõi học, FSRS & dữ kiện)* · [TAB-B.md](trang-thai/TAB-B.md) *(màn hình, giao diện & đăng nhập)* · [TAB-C.md](trang-thai/TAB-C.md) *(bài học, phiên âm & âm thanh)* · [TAB-K.md](trang-thai/TAB-K.md) *(cổng kiểm tự động & đưa lên web)* · [TAB-N.md](trang-thai/TAB-N.md) *(nghiên cứu, đặc tả & hồ sơ)*.
- **Cách Gaia chốt đợt:** Cuối mỗi đợt, Tab N gom toàn bộ 5 sổ `TAB-*.md` thành 1 danh sách duy nhất ([GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md)); **chỉ Gaia** kiểm độc lập từng mục đạt thật rồi ghi gộp và lật **`ĐÃ ĐÓNG`** vào bảng tổng [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md).
- **Cách bạn xem nhanh:** muốn biết **đội nào vừa xong gì trong giờ qua**, mở file trong `docs/audit/trang-thai/`; muốn xem **danh sách chuẩn bị chốt lượt 12**, mở [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md); muốn xem **tổng kết chính thức đã được Gaia đóng**, kéo xuống cuối [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md).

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
- **Bản chính:** `https://yubao.online` hiện chạy trên máy chủ **GitHub Pages** *(đang giữ an toàn ở bản **`a870568`**; đường deploy đợt mới đang đỏ 3 lượt liên tiếp và đội K + A + B đang xử lý thông đường — bản chính vẫn hoạt động bình thường)*.
- **Bản gương dự phòng:** **`https://yubao-lang-mirror.pages.dev`** là bản sao đặt ở máy chủ khác (**Cloudflare Pages** — đang ở **Sync #7 `v4` PASS 0 sai lệch**). Chỉ đồng bộ lại bản mới sau khi đường deploy xanh trở lại.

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
   - Mở **`https://yubao.online/#/status`** — kiểm dòng Commit phải từ **`a870568` trở đi** (đã có đủ khóa Firebase + bản sửa đăng nhập Google chuyển trang); nếu còn cũ, bấm **Làm mới / Tải lại phiên bản mới** rồi mở lại hộp thoại đăng nhập.
3. **Kiểm ô đồng ý Chính sách riêng tư & Cổng phụ huynh:**
   - Ô tick đồng ý Chính sách riêng tư mặc định **không tick sẵn** — phải tick vào thì nút Đăng nhập mới sáng lên.
   - Nếu đang chọn hồ sơ trẻ em (`4–6` hoặc `7–11`), app sẽ hiện **Cổng phụ huynh (phép toán nhỏ)** trước khi mở bảng đăng nhập — đó là tính năng bảo vệ trẻ em, không phải lỗi.
4. **Phân biệt lỗi riêng của nút Google với lỗi chung:**
   - Thử bấm chuyển sang tab **Email** (tạo/đăng nhập thử bằng email test):
     - Nếu **Email chạy bình thường, chỉ Google lỗi** → xem thông báo hiện ra:
       - *"Cửa sổ bật lên bị chặn / Đã đóng cửa sổ"* → trên bản **`a870568` trở đi**, điện thoại đã tự chuyển sang kiểu mở toàn trang (redirect); nếu vẫn thấy câu này nghĩa là máy còn giữ bản cũ (quay lại Bước 2 làm mới trang).
       - *"The requested action is invalid" / lỗi 403* → kiểm danh sách địa chỉ được phép (HTTP Referrers) của khóa Browser API trên Google Cloud phải có đủ cả **4 dòng** (`yubao.online/*`, `www.yubao.online/*`, `baobao-b23ad.firebaseapp.com/*`, `yubao-lang-mirror.pages.dev/*` — Gaia đã bổ sung đủ tối 09/12).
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
