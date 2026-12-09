# NGHIÊN CỨU ĐƯA YUBAO LANG LÊN CH PLAY & APP STORE (NGÂN SÁCH 0 ĐỒNG VS TỐN PHÍ)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **chỉ nghiên cứu, không sửa code, không chạy quét tuân thủ**).
- **Ngày lập / Ảnh chụp hiện trạng:** `09/12/2026 ~21:12` (đối chiếu quyết định `D-14` ngân sách 0 đồng, bản live `https://yubao.online` ở `a870568b`, và bộ hồ sơ đã chuẩn bị sẵn: `DE-XUAT-DONG-GOI-STORE.md`, `SPEC-DONG-GOI-STORE.md`, `HO-SO-STORE.md`, `NOI-DUNG-STORE.md`, `BIEU-MAU-DATA-SAFETY-PRIVACY.md`, `CHECKLIST-NOP-STORE.md`).
- **Câu hỏi nghiên cứu:** Yubao Lang muốn lên **CH Play (Google Play)** và **App Store (Apple)** hiện **đã có gì**, **còn thiếu gì** ở 4 mảng (lớp bọc, trang chính sách bảo mật, tài khoản & phí, điều kiện trẻ em) — và **kết luận dứt khoát đường nào khả thi ở ngân sách 0 đồng, đường nào bắt buộc tốn tiền**.

---

## 1. BỨC TRANH HIỆN TRẠNG: YUBAO LANG ĐÃ XONG GÌ & CÒN THIẾU GÌ?

Ở thời điểm `09/12/2026` (live `a870568b`), nền web/PWA của Yubao Lang đã vượt qua phần lớn các rào cản kỹ thuật nền (Bước 1 chuẩn bị TWA trên repo đã đạt `100%`: `5d75a36f` + `ccbacfbc`, cổng `npm run qa:twa` PASS). Tuy nhiên, để **bấm nộp được lên CH Play / App Store**, vẫn còn thiếu đúng **4 nhóm hạng mục** sau:

| Nhóm | Đã có sẵn trên repo / live `a870568b` | Còn thiếu trước khi nộp Store |
|---|---|---|
| **1. Lớp bọc (Wrapper) & Tài sản đồ hoạ** | `manifest.webmanifest` chuẩn (đã xoá `"chuẩn Duolingo"`, tách icon `512×512` `any` + `maskable`, thêm `icon-180`), `sw.js` offline `v4`, `public/.nojekyll`, cổng `qa:twa`. | **CH Play (TWA):** sinh gói `.aab` ký số + đặt `public/.well-known/assetlinks.json` khớp SHA-256 Play App Signing + xuất ảnh **Feature Graphic `1024×500`** & **6 ảnh chụp màn hình `1080×1920`**. <br>**App Store (iOS):** xây dự án **Capacitor**, tách kho **183 MB audio** ra CDN, thêm tính năng native tối thiểu vượt Guideline 4.2, xử lý **Sign in with Apple** (Guideline 4.8), icon **`1024×1024` RGB không alpha**, bộ screenshot iPhone `6.9"`. |
| **2. Trang Chính sách bảo mật & Khai báo dữ liệu** | Đã có URL tĩnh không cần JS **`https://yubao.online/privacy`** (`public/privacy/index.html` HTTP `200`), route `#/privacy`, checkbox đồng ý mặc định không tick (`YL-141`), Xoá tài khoản 2 bước (`YL-096`), bộ dự thảo VI/EN & bảng điền sẵn Data Safety / App Privacy. | **User xác nhận ngoài code:** tên chủ thể pháp lý trên `/privacy` khớp chủ tài khoản Store; hộp thư **`privacy@yubao.online`** nhận/trả lời được thật; điền vùng Firestore thật; tạo 1 tài khoản **email demo không 2FA** cho kiểm duyệt viên; lập hồ sơ DPIA / chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP trong hạn 60 ngày khi mở công khai có Firebase); chốt `MỚI-12D` (nên ẩn nút *"thống kê ẩn danh"* ở V1 cho khớp tuyệt đối Data Safety). |
| **3. Tài khoản nhà phát triển & Phí** | Chưa mở tài khoản Google Play Console / Apple Developer Program (đang giữ `D-14` 0 đồng). | **Google Play:** tài khoản + **\$25 một lần** (+ vượt **12 tester / 14 ngày Closed Testing** nếu tài khoản cá nhân mới sau 11/2023). <br>**Apple:** tài khoản + **\$99/năm** + **máy Mac / Xcode**. |
| **4. Điều kiện riêng cho trẻ em / người dùng nhỏ tuổi** | Đã có **0 SDK quảng cáo/tracker**, phân nhóm 4 độ tuổi (`DT2-004`), Cổng phụ huynh `ParentGateModal` (`YL-140`), ghi âm RAM-only (`D-13`/`YL-135`), tắt mặc định Web Speech cho trẻ (`DT2-007`), khoá AI live (`DT2-012`). | Chốt định vị tuổi trên Store (`Q2`: tham gia Families Policy / Kids Category hay General Audience), chốt bỏ/giữ tab **SMS OTP / reCAPTCHA** trên bản nộp Store (`Q3`: khuyến nghị ẩn SMS OTP), kiểm mọi đường link mở ra ngoài trình duyệt phải đi qua `ParentGateModal`, và chạy đủ 19 kịch bản `CHECKLIST-UAT.md` trên 1 Android thật + 1 iPhone thật. |

---

## 2. PHÂN TÍCH LỚP BỌC (WRAPPER): PHƯƠNG ÁN 0 ĐỒNG KIỂU TWA / PWABUILDER & GIỚI HẠN THẬT

### 2.1 Phương án lớp bọc 0 đồng: **TWA (Trusted Web Activity) qua PWABuilder / Bubblewrap**
- **Bản chất:** Đóng một vỏ Android siêu nhẹ (**`.aab` chỉ ~2–4 MB**) mở toàn màn hình `https://yubao.online` bằng chính nhân Chrome của điện thoại, **không có thanh địa chỉ trình duyệt** nhờ chứng thực hai chiều `public/.well-known/assetlinks.json` (Digital Asset Links).
- **Công cụ đóng gói:** **\$0 hoàn toàn** (PWABuilder web hoặc Bubblewrap CLI mã nguồn mở; build được ngay trên máy Windows có JDK + Android SDK hoặc GitHub Actions Ubuntu miễn phí).
- **Vì sao cực hợp với kiến trúc Yubao Lang trên Android:**
  1. **Không vướng kho 183+ MB audio (`17.837` MP3 + `1.590` nét viết):** TWA nạp trực tiếp qua HTTPS & Service Worker `yubao-lang-audio-v4`, gói `.aab` nhỏ gấp ~50 lần trần `200 MB` của Google Play.
  2. **Tự cập nhật tức thì:** sửa nội dung/bài học đẩy lên `https://yubao.online` là app trên CH Play tự nhận ngay, không cần đóng `.aab` nộp duyệt lại trừ khi đổi quyền Android / manifest.
  3. **Đăng nhập Google OAuth mượt:** chạy trực tiếp trong phiên Chrome thật (không bị Google chặn như WebView nhúng).
  4. **Công sức thấp:** chỉ khoảng **~2–3 ngày kỹ thuật** (Bước 1 trên repo đã xong; chỉ còn Bước 2–4 trong `SPEC-DONG-GOI-STORE.md`).

### 2.2 Giới hạn thật của TWA / PWABuilder (không được bỏ qua)
1. **Chỉ đáng tin trên Android (CH Play) — KHÔNG khả thi cho Apple App Store:**
   - Apple không hỗ trợ TWA. Gói iOS do PWABuilder xuất ra thực chất chỉ là vỏ `WKWebView` bọc trang web, rủi ro bị Apple từ chối thẳng theo **App Store Review Guideline 4.2 (*Minimum Functionality* — "chỉ là trang web đóng gói lại")** rất cao (**~70–85%**).
2. **Phụ thuộc trình duyệt Chrome & tên miền HTTPS sống liên tục:**
   - Nếu `https://yubao.online/.well-known/assetlinks.json` bị hỏng/lệch chữ ký SHA-256 Play App Signing, app Android sẽ lập tức hiện thanh URL trình duyệt ở đỉnh màn hình.
   - Khi thiết bị hoàn toàn mất mạng ở lần mở đầu tiên (chưa kịp cache), người dùng chỉ thấy màn offline dự phòng.
3. **Không truy cập API native sâu của iOS/Android:**
   - Không có thông báo đẩy cục bộ native (`Local Notifications`), rung phản hồi native (`Haptics`), hay thay bộ thu âm/nhận dạng giọng gốc trên iOS (vẫn thừa hưởng mọi giới hạn Web Audio / Web Speech của trình duyệt).

### 2.3 Khi nào bắt buộc dùng **Capacitor** (thay cho TWA)?
- **Chỉ cần khi muốn đưa lên Apple App Store (iOS):** Capacitor cũng miễn phí **\$0** (MIT), dùng chung codebase Vite/TS, nhưng đòi **2–4 tuần kỹ thuật**, **bắt buộc tách 183 MB audio ra remote CDN** để khỏi vượt trần gói cài, bổ sung tối thiểu tính năng native (Haptics, Local Notifications nhắc học, xử lý mic/audio native) để vượt **Guideline 4.2**, xử lý **Guideline 4.8 (Sign in with Apple)**, **và bắt buộc có máy Mac + Xcode** để build & ký nộp.

---

## 3. TRANG CHÍNH SÁCH BẢO MẬT (PRIVACY POLICY) & KHAI BÁO DỮ LIỆU

- **Điều kiện cứng của cả CH Play lẫn App Store:**
  1. Phải có **URL công khai đọc được trực tiếp không cần đăng nhập và không cần chạy JavaScript SPA** → Yubao Lang **ĐÃ ĐẠT** tại `https://yubao.online/privacy` (`public/privacy/index.html`, HTTP `200` trên live `a870568b`).
  2. Nội dung trên `/privacy`, khai báo **Google Play Data Safety**, **Apple App Privacy**, và hành vi thực tế của code phải **khớp nhau 1–1** (cả 2 store đều có bot quét SDK & lưu lượng mạng thực tế).
  3. Phải có **cơ chế xoá tài khoản & dữ liệu ngay trong app** (bắt buộc từ 2023 trên cả Google Play & Apple nếu app có tạo tài khoản) → Yubao Lang **ĐÃ ĐẠT** (`DeleteAccountModal.ts` + `YL-096`).
- **4 điểm còn thiếu cần User chốt trước ngày nộp:**
  1. Xác nhận **tên chủ thể pháp lý** trên `/privacy` trùng khớp chủ tài khoản Google Play / Apple Developer.
  2. Xác nhận hộp thư **`privacy@yubao.online`** hoạt động nhận và phản hồi được thật.
  3. Chốt **vùng máy chủ Firestore** thực tế & tạo **1 tài khoản email demo không bật 2FA** (kèm mật khẩu) ghi vào Review Notes cho kiểm duyệt viên.
  4. Đồng bộ quyết định **`MỚI-12D`** (khuyến nghị ẩn công tắc *"thống kê ẩn danh"* ở V1 để Data Safety khẳng định sạch `0` thu thập thống kê người dùng) và lập hồ sơ DPIA / chuyển dữ liệu ra nước ngoài (NĐ 13/2023/NĐ-CP) trong hạn 60 ngày khi vận hành rộng rãi có Firebase.

---

## 4. TÀI KHOẢN NHÀ PHÁT TRIỂN, PHÍ & HÀNG RÀO DUYỆT

| Nền tảng | Phí bắt buộc | Chu kỳ đóng | Phần cứng / Công cụ bắt buộc | Hàng rào tài khoản & duyệt cần biết trước |
|---|---|---|---|---|
| **Web / PWA (`https://yubao.online`)** | **\$0** *(tên miền `yubao.online` đã mua hạn `30/11/2027`)* | Không phát sinh | GitHub Actions miễn phí (đang chạy) | Không cần duyệt Store; cập nhật ngay sau ~3 phút. |
| **Google Play (CH Play)** | **\$25** (~630.000 VNĐ) | **1 lần trọn đời** | Máy Windows hiện tại (hoặc GitHub Actions Ubuntu **\$0**) | **Tài khoản cá nhân mới (tạo sau 11/2023):** bắt buộc chạy **Closed Testing ≥ 12 tester opt-in liên tục 14 ngày** mới được mở nút Production + xác minh danh tính CCCD/hộ chiếu. Tài khoản tổ chức được miễn 14 ngày nhưng cần pháp nhân doanh nghiệp & mã D-U-N-S. |
| **Apple App Store (iOS)** | **\$99 / năm** (~2,5 triệu VNĐ/năm) | **Gia hạn hằng năm** *(ngừng đóng = gỡ app)* | **Bắt buộc có máy Mac + Xcode** *(GitHub Actions `macos-latest` bị tính 10× phút nếu repo private)* | Duyệt gắt nhất: bắt buộc vượt **Guideline 4.2** (chống web bọc lại) và **Guideline 4.8** (*Sign in with Apple* bắt buộc nếu app có Google Sign-In, trừ khi ẩn Google Sign-In trên bản iOS). |

---

## 5. ĐIỀU KIỆN RIÊNG CHO APP CÓ TRẺ EM / NGƯỜI DÙNG NHỎ TUỔI (`< 13` TUỔI)

Vì Yubao Lang có 2 chế độ học riêng cho trẻ **`4–6` tuổi** và **`7–11` tuổi**, đây là điểm **vừa là lợi thế (đã có `YL-140`, `DT2-004`, `0` ads/tracker)** vừa là **vùng kiểm duyệt khắt khe nhất** của cả 2 store:

1. **Google Play — *Families Policy* (khi chọn đối tượng mục tiêu gồm trẻ `< 13` tuổi):**
   - **Cấm khai gian độ tuổi:** Nếu ảnh chụp màn hình/mô tả có nhân vật/nội dung rõ ràng hướng trẻ em mà chọn nhóm tuổi `13+` để né Families Policy, Google vẫn có quyền từ chối hoặc yêu cầu gắn nhãn *"Not designed for children"*.
   - **0 quảng cáo/tracker ngoài danh sách duyệt:** Mọi SDK quảng cáo/phân tích chạm trẻ phải thuộc *Families Self-Certified SDKs*. Yubao Lang hiện có **0 SDK quảng cáo & 0 tracker** — đạt chuẩn sạch.
   - **Lưu ý đặc biệt với SMS OTP (Google reCAPTCHA):** Luồng đăng nhập SMS OTP kéo theo khai báo `Phone number` và chạy `reCAPTCHA` → dễ bị hỏi thêm khi duyệt Families Policy. **Khuyến nghị mạnh:** ẩn tab SMS OTP trên bản nộp Store (`Q3 = B`), chỉ giữ **Chế độ Khách + Google + Email**.
   - **Cổng phụ huynh (`ParentGateModal`):** Mọi hành động đăng nhập, xoá tài khoản, đồng bộ cloud hoặc mở đường dẫn ra ngoài app (ví dụ mở `/privacy` bằng trình duyệt ngoài) khi ở hồ sơ trẻ em phải đi qua phép toán phụ huynh (`YL-140` đã có nền sẵn — chỉ cần rà đủ mọi link ngoài trước ngày nộp).
   - **Minh bạch với phụ huynh:** Dữ liệu giọng nói ghi âm luyện phát âm phải giữ đúng cam kết **`D-13` (RAM-only, 0 upload máy chủ)** và tắt mặc định Web Speech đám mây cho hồ sơ trẻ (`DT2-007` đã đóng).
2. **Apple App Store — *Kids Category (Guideline 1.3)*:**
   - Gắt hơn Google Play: cấm hoàn toàn quảng cáo bên thứ ba, cấm analytics hành vi, **mọi liên kết ra ngoài / chia sẻ / đăng nhập đều phải sau Parental Gate**, và nếu giữ nút **Tiếp tục với Google** trên bản iOS thì bắt buộc thêm **Sign in with Apple** ngang hàng (Guideline 4.8) — cách ít tốn công nhất cho bản iOS đầu tiên là **ẩn nút Google Sign-In trên vỏ iOS**, chỉ giữ Chế độ Khách + Email (hoặc bổ sung Sign in with Apple đầy đủ).
3. **Pháp luật Việt Nam (Nghị định 13/2023/NĐ-CP — `YL-141`):**
   - Trẻ từ **7 tuổi trở lên** xử lý dữ liệu cá nhân cần sự đồng ý của cả trẻ và cha mẹ/người giám hộ (trẻ `< 7` tuổi do cha mẹ đồng ý); không được dùng checkbox đồng ý tick sẵn (đã khoá ở `YL-141`).

---

## 6. KẾT LUẬN DỨT KHOÁT: ĐƯỜNG NÀO KHẢ THI Ở 0 ĐỒNG · ĐƯỜNG NÀO BẮT BUỘC TỐN TIỀN

| Con đường phát hành | Chi phí bắt buộc | Khả thi ở ngân sách **0 đồng (`D-14`)**? | Thời gian / Công sức | Đánh giá & Khuyến nghị |
|---|---|---|---|---|
| **Đường 1 — Web / PWA chuẩn mực (`https://yubao.online`)** | **\$0** *(không phát sinh thêm)* | **CÓ — KHẢ THI 100% NGAY HÔM NAY** | Đã sẵn sàng (chỉ cần UAT máy thật + xác nhận `/privacy`) | **Lựa chọn duy nhất tuân thủ 100% `D-14` (\$0 tuyệt đối).** Người dùng Android & iOS đều cài được ra màn hình chính như app, chạy offline qua SW `v4`, không tốn phí duyệt. *Hạn chế:* không xuất hiện khi phụ huynh tìm trên CH Play / App Store. |
| **Đường 2 — CH Play (Android) bằng TWA / PWABuilder** | **\$25 một lần duy nhất** *(bắt buộc tốn tiền)* | **KHÔNG (vượt `D-14` đúng \$25 một lần)** | **~2–3 ngày kỹ thuật** + **14 ngày** Closed Testing (12 tester nếu tài khoản cá nhân mới) | **ĐƯỜNG LÊN STORE RẺ NHẤT & KHẢ THI NHẤT.** Công cụ bọc \$0, giữ nguyên kho 183 MB audio, tự cập nhật theo web, rủi ro bị từ chối thấp (~10–15%). **Khuyến nghị số 1 nếu User duyệt ngoại lệ \$25.** |
| **Đường 3 — App Store (iOS) bằng Capacitor** | **\$99/năm + máy Mac/Xcode** *(bắt buộc tốn tiền định kỳ)* | **KHÔNG** | **~2–4 tuần kỹ thuật** (tách audio, thêm native vượt 4.2, xử lý 4.8) | **Bắt buộc tốn tiền hằng năm & công sức lớn.** Chỉ nên mở ở **Chặng 3** khi bản Web/PWA + CH Play đã có tập người dùng thật chứng minh nhu cầu iOS. |
| **Đường cần TRÁNH — PWABuilder nộp App Store / phát `.apk` ngoài CH Play** | \$99/năm *(iOS)* hoặc \$0 *(`.apk`)* | Không nên dùng | Lãng phí công sức & uy tín | **KHÔNG KHUYẾN NGHỊ:** PWABuilder iOS gần như chắc chắn bị Apple bác theo Guideline 4.2 (~70–85%); còn phát file `.apk` ngoài CH Play bật cảnh báo bảo mật Android khiến phụ huynh e ngại khi cài cho trẻ em. |

### Chốt khuyến nghị hành động (Lộ trình 3 chặng tối ưu chi phí)
1. **Ngay tuần này (\$0 — đúng luật `D-14`):** Chốt Lượt 12, hoàn tất UAT máy thật trên `https://yubao.online`, xác nhận hộp thư `privacy@yubao.online`, và mở cho nhóm người học/phụ huynh đầu tiên dùng bản **Web / PWA**.
2. **Khi muốn hiện diện trên Store (ngoại lệ nhỏ nhất: \$25 một lần):** Chọn **Đường 2 — Android TWA qua PWABuilder lên CH Play** (tài liệu thi công chi tiết đã sẵn sàng tại [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md)); người dùng iOS tiếp tục dùng PWA *Thêm vào Màn hình chính*.
3. **Chỉ mở Đường 3 (Apple App Store — \$99/năm + Capacitor + máy Mac)** khi sản phẩm đã có người dùng thực tế ổn định ở Chặng 1–2 và User quyết định đầu tư dài hạn cho iOS.
