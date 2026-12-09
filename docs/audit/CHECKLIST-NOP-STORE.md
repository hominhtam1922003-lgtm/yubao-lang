# CHECKLIST TRƯỚC KHI NỘP STORE — YUBAO LANG

> **Phạm vi:** Cổng rà soát trước khi bấm nộp (Pre-Submission Gate) cho 3 kênh phát hành: **(1) Web / PWA công khai (`https://yubao.online`)**, **(2) Google Play (Android — TWA hoặc Capacitor)**, và **(3) Apple App Store (iOS — Capacitor / Native wrapper)**.
> **Người soạn:** Tab N (Nghiên cứu / Đặc tả — không sửa code).
> **Đối chiếu gốc:** [HO-SO-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/HO-SO-STORE.md) (`d4d1ad1e`), [NOI-DUNG-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/NOI-DUNG-STORE.md) (`fd1974db`), [DOI-CHIEU-SPEC.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/DOI-CHIEU-SPEC.md) (`23376c15`), quyết định kiểm toán `D-01 → D-14` (`SO-LOI-DOT-1.md`, cộng quyết định chốt Edge TTS 09/12/2026).
> **Ảnh chụp cây code lúc lập:** commit `36c64f90` (ngày 09/12/2026).
>
> **Quy ước trạng thái:**
> - `ĐẠT` — Đã xác minh trực tiếp trong mã nguồn / tệp tin / CI trên cây local.
> - `CHƯA ĐẠT` — Xác minh trực tiếp trong cây local thấy còn thiếu hoặc còn lỗi chặn duyệt; ghi rõ còn thiếu gì và Tab/người phụ trách.
> - `CHƯA XÁC MINH` — Nằm ngoài cây mã nguồn (Console Firebase/Apple/Google, thiết bị vật lý, thủ tục pháp lý, quyết định ngân sách của user); tuyệt đối không đoán.

---

## TÓM TẮT QUYẾT ĐỊNH GO / NO-GO TẠI THỜI ĐIỂM `36c64f90`

> Tổng cộng **40 hạng mục** rà soát (9 `ĐẠT`, 21 `CHƯA ĐẠT`, 10 `CHƯA XÁC MINH`), phân tách theo phạm vi từng kênh dưới đây:

| Kênh phát hành | Kết luận hiện tại | Số hạng mục `ĐẠT` | Số hạng mục `CHƯA ĐẠT` (chặn nộp) | Số hạng mục `CHƯA XÁC MINH` |
|---|---|---:|---:|---:|
| **Web / PWA (`https://yubao.online`)** | **CHƯA SẴN SÀNG RA MẮT CÔNG KHAI RỘNG** (đã chạy live nhưng còn thiếu `#/privacy`, `DeleteAccountModal`, `ParentGateModal`, xoá `"chuẩn Duolingo"`, gỡ nhãn HSK/CEFR/JLPT, nâng `SW_AUDIO_CACHE_NAME` `v3→v4`) | 8 | 12 | 4 |
| **Google Play (Android)** | **NO-GO (CHƯA ĐẠT)** — Thiếu toàn bộ lớp bọc TWA/Capacitor, thiếu `assetlinks.json`, thiếu Feature Graphic `1024×500`, thiếu toàn bộ screenshots, thiếu UI xoá tài khoản & `#/privacy`, chưa có tài khoản Google Play (`\$25`) | 8 | 16 | 10 |
| **Apple App Store (iOS)** | **NO-GO (CHƯA ĐẠT)** — Toàn bộ điểm chặn của Google Play + **bắt buộc bổ sung Sign in with Apple (Guideline 4.8)** do có Google Sign-In + thiếu icon `1024×1024` RGB không kênh alpha + thiếu tài khoản Apple Developer (`\$99/năm`) | 6 | 18 | 10 |

---

## NHÓM A — CHÍNH SÁCH RIÊNG TƯ, PHÁP LÝ & AN TOÀN TRẺ EM (`COPPA` / `NĐ 13/2023/NĐ-CP`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **A1** | Dự thảo Chính sách riêng tư (VI + EN) & bảng Data Safety có căn cứ dòng code | Tất cả | `ĐẠT` | Đã hoàn thiện trong [HO-SO-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/HO-SO-STORE.md) (`d4d1ad1e`), đối chiếu trực tiếp `authService.ts`, `cloudSync.ts`, `speechRecognition.ts`, `storage.ts`. | Tab N (xong) |
| **A2** | Điền đủ các trường `[CẦN USER ĐIỀN]` trong Chính sách riêng tư (tên chủ thể/tổ chức phát hành, email liên hệ DPO/hỗ trợ thật, vùng máy chủ Firestore) | Tất cả | `CHƯA ĐẠT` | Trong `HO-SO-STORE.md` vẫn còn các trường giữ chỗ `[CẦN USER ĐIỀN]` (chủ thể pháp lý, email thật thay cho `support@yubao.online` mẫu, vùng Firestore thực tế). Store từ chối chính sách có placeholder. | **User** |
| **A3** | Chính sách riêng tư đăng tại **URL công khai truy cập được không cần đăng nhập** (HTTP 200, hiển thị tốt trên mobile) + gắn link trong app | Tất cả | `CHƯA ĐẠT` | Chưa có màn hình `src/screens/PrivacyScreen.ts`, chưa có route `#/privacy`, chưa có link trong `AuthModal.ts` và `ForParentsScreen.ts` (`YL-141` đang `CHƯA LÀM` theo `DOI-CHIEU-SPEC.md`). Lưu ý: Apple/Google khuyến nghị URL độc lập không phụ thuộc hash SPA (ví dụ `https://yubao.online/privacy` hoặc trang tĩnh `public/privacy/index.html`) để bot kiểm duyệt đọc HTML tĩnh dễ dàng, đồng thời khớp `#/privacy` trong app. | **Tab B** (`YL-141`) |
| **A4** | Checkbox đồng ý Chính sách riêng tư **mặc định KHÔNG tick** trước khi tạo tài khoản / đăng nhập đám mây + lưu `consentVersion` & timestamp (`NĐ 13/2023/NĐ-CP`) | Tất cả | `CHƯA ĐẠT` | `src/components/AuthModal.ts` hiện chưa có checkbox đồng ý chưa tick sẵn (`YL-141` `CHƯA LÀM`). | **Tab B** (`YL-141`) |
| **A5** | Cổng phụ huynh (`ParentGateModal`) chặn mở `AuthModal` (Google Sign-In / email) khi hồ sơ đang chọn nhóm tuổi trẻ em `4-6` hoặc `7-11` (`COPPA` / Google Families / Apple Kids) | Tất cả | `CHƯA ĐẠT` | `ParentGateModal` chưa tồn tại, luồng `AuthModal` chưa chặn trẻ em `4-6`/`7-11` đăng nhập trực tiếp (`YL-140` `CHƯA LÀM`). | **Tab B** (`YL-140`) |
| **A6** | Chức năng **Xoá tài khoản hoàn toàn trong app** (UI nút bấm + hộp thoại xác nhận) + hướng dẫn/URL xoá dữ liệu trên web (Apple Guideline 5.1.1(v) & Google Play Account Deletion Policy) | Tất cả | `CHƯA ĐẠT` | Engine `deleteAccountCompletely()` đã xong ở `src/services/authService.ts:1221` (`YL-096`, commit `4081c26d`, `CHỜ NGHIỆM THU`), **NHƯNG** chưa có `DeleteAccountModal.ts` và chưa gắn nút xoá tài khoản vào `ForParentsScreen.ts` / `ProfileScreen.ts`, cũng chưa có trang web hướng dẫn xoá tài khoản để dán vào mục *Delete account URL* trên Google Play Console. | **Tab B** (`YL-096` UI) |
| **A7** | Không thu thập/lưu file âm thanh giọng nói lên máy chủ (quyết định `D-13`) & tắt mặc định Web Speech API cho hồ sơ trẻ em `4-6`/`7-11` | Tất cả | `ĐẠT` | `speechRecognition.ts` không ghi âm/không upload blob âm thanh lên server của Yubao; `speechEnabled` mặc định tắt cho nhóm trẻ em theo hồ sơ trong `HO-SO-STORE.md`. (Cần giữ nguyên khi GĐ2/GĐ3 `YL-143/144` bật thu âm cục bộ RAM-only.) | Đã phủ |
| **A8** | Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (DPIA) & hồ sơ chuyển dữ liệu ra nước ngoài (nếu Firestore đặt ngoài Việt Nam) theo Nghị định 13/2023/NĐ-CP (Cục A05 — Bộ Công an) | Việt Nam | `CHƯA XÁC MINH` | Thủ tục hành chính ngoài mã nguồn; cần xác định trước vùng máy chủ Firestore (`A2`/`B6`) và tư vấn pháp lý trước khi vận hành thương mại quy mô lớn tại Việt Nam. | **User / Pháp lý** |

---

## NHÓM B — KHAI BÁO DỮ KIỆN STORE (`DATA SAFETY` / `APP PRIVACY`) & QUY ĐỊNH TÀI KHOẢN

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **B1** | Bảng khai báo Google Play Data Safety & Apple App Privacy khớp 1-1 với thực tế dòng code trong [HO-SO-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/HO-SO-STORE.md) | Play + iOS | `CHƯA XÁC MINH` | Nội dung đối chiếu đã có sẵn trong `HO-SO-STORE.md` (Phần 2), nhưng chưa nhập lên Play Console / App Store Connect. Phải đối chiếu lại lần cuối ngay ngày nộp (đặc biệt sau khi xong `YL-140`, `YL-141`, `YL-146`). | **User** |
| **B2** | Không tích hợp SDK quảng cáo (AdMob/Unity Ads), không SDK theo dõi hành vi bên thứ ba (Meta Pixel, GA4, Firebase Analytics, Crashlytics) | Tất cả | `ĐẠT` | Kiểm tra `package.json`, `index.html`, `src/` xác nhận 0 SDK quảng cáo, 0 Firebase Analytics/Crashlytics, 0 pixel bên thứ ba; CI có cổng `qa:anonymity` (`deploy-pages.yml:47`). | Đã phủ |
| **B3** | **Sign in with Apple (Apple Guideline 4.8):** Bắt buộc cung cấp đăng nhập bằng Apple với mức nổi bật ngang hàng nếu app cung cấp đăng nhập bên thứ ba (Google Sign-In) | **Apple iOS** | `CHƯA ĐẠT` | `src/services/authService.ts:1061` hiện có **Google Sign-In** (`signInWithPopup` / `GoogleAuthProvider`), nhưng **chưa có Sign in with Apple** (`OAuthProvider('apple.com')` + cấu hình Apple Developer Services ID). Apple **từ chối cứng** app iOS có Google Sign-In mà không có Sign in with Apple (trừ khi gỡ hẳn Google Sign-In trên bản iOS). | **Tab A + Tab B + User** |
| **B4** | Không ép tạo tài khoản để dùng tính năng cốt lõi (Apple Guideline 5.1.1(v) — Guest Mode) | Tất cả | `ĐẠT` | App chạy 100% chế độ Khách (lưu `IndexedDB` + `localStorage`), không khóa bài học sau tường đăng nhập. | Đã phủ |
| **B5** | Khai báo chính xác mục đích dùng Micro (`NSMicrophoneUsageDescription` & `NSSpeechRecognitionUsageDescription` trên iOS; `RECORD_AUDIO` trên Android) | Play + iOS | `CHƯA ĐẠT` | Nội dung chuỗi mô tả chuẩn đã soạn trong `NOI-DUNG-STORE.md` (Mục 8.3), nhưng chưa có `Info.plist` / `AndroidManifest.xml` vì chưa có lớp bọc native (`D7`). | **Tab B / Native** |
| **B6** | Xác minh cấu hình thực tế trên Firebase Console: vùng máy chủ Firestore, bật/tắt Firebase Auth Email Enumeration / reCAPTCHA Enterprise, thời gian lưu access log CDN (`yubao.online`) | Tất cả | `CHƯA XÁC MINH` | Không nằm trong repo. User phải mở Firebase Console + Cloudflare Dashboard xác nhận rồi điền lại vào `HO-SO-STORE.md` trước khi khai báo Data Safety (tránh khai thiếu dữ liệu IP/Diagnostics của reCAPTCHA hoặc CDN). | **User** |
| **B7** | Khai báo bảng câu hỏi phân loại độ tuổi (IARC trên Google Play, Age Rating trên App Store, và lựa chọn có/không tham gia Google Play **Families Policy** / Apple **Kids Category**) | Play + iOS | `CHƯA XÁC MINH` | Cần user quyết định rõ định vị: nếu chọn đối tượng mục tiêu bao gồm trẻ dưới 13 tuổi trên Google Play (Families Policy), bắt buộc hoàn tất `YL-140` (`ParentGateModal`), kiểm duyệt mọi link ra ngoài web phải đi qua cổng phụ huynh, và tuân thủ Families Self-Certified Ads SDK (app hiện 0 ads nên thuận lợi). | **User** |

---

## NHÓM C — NỘI DUNG NIÊM YẾT STORE, THƯƠNG HIỆU & CHỐNG QUẢNG CÁO QUÁ SỰ THẬT (`D-09`, `D-10`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **C1** | Bộ văn bản niêm yết Store chuẩn (Tên, Subtitle, Mô tả ngắn/đầy đủ VI + EN, Từ khoá, Ghi chú kiểm duyệt viên) đúng tính năng thật, đúng giới hạn ký tự | Play + iOS | `ĐẠT` | Đã soạn đầy đủ trong [NOI-DUNG-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/NOI-DUNG-STORE.md) (`fd1974db`), đã kiểm đếm ký tự chuẩn Apple/Google, không quảng cáo AI Voice Call hay chấm thanh điệu tự động chưa triển khai. | Tab N (xong) |
| **C2** | **Xoá nhãn hiệu đối thủ `"chuẩn Duolingo"` khỏi metadata công khai của app** (Apple Guideline 4.1(c) & 2.3.7; Google Play Impersonation & Metadata Policy) | Tất cả | `CHƯA ĐẠT` | Đang tồn tại trực tiếp trên cây live tại `public/manifest.webmanifest:4` (`"description": "... chuẩn Duolingo ..."`) và `index.html:12` (`meta name="description"` chứa `"chuẩn Duolingo"`). Bắt buộc thay bằng mô tả trung thực từ `NOI-DUNG-STORE.md` trước khi nộp. | **Tab B** |
| **C3** | **Gỡ toàn bộ tuyên bố cấp/đạt chứng nhận `HSK` / `CEFR` / `JLPT` giả định** (`D-09`, `D-10`, `YL-042`, `YL-100`) | Tất cả | `CHƯA ĐẠT` | Còn live tại `index.html:17` (`Tiếng Trung (HSK 1–4), Tiếng Anh (A1–B2) & Tiếng Nhật (N5–N3)` — thiếu chữ "tham khảo/tương đương" và không khớp phạm vi đề thi hiện tại), `src/screens/ProfileScreen.ts:167,174,180,186`, `src/screens/MockTestScreen.ts:348,390,417`, `src/screens/LearningPathScreen.ts:661` (`"Đạt Chứng nhận HSK/CEFR/JLPT"`). Cả `YL-042` (Tab A đã claim `98029ab1`, chưa xong) và `YL-100` (`CHƯA LÀM`) đều chưa hoàn tất. | **Tab A + Tab B** (`YL-042`, `YL-100`) |
| **C4** | Phân tách nội dung an toàn theo nhóm tuổi (`4-6`, `7-11`, `12-17`, `18+`) trong dữ liệu và bộ lọc học tập | Tất cả | `CHƯA ĐẠT` | **Một nửa đã xong:** Tab B đã hoàn tất backfill `ageBand` trên 4.324 mục dữ liệu thật + cổng cứng ở commit `36c64f90` (`DT2-004`). **Còn thiếu:** nhánh lọc cấp engine `YL-046` ở `learningEngine.ts` (Tab A) chưa khớp hết SPEC (theo `DOI-CHIEU-SPEC.md`). | **Tab A** (`YL-046`) |
| **C5** | Tài khoản demo cho kiểm duyệt viên (App Review Demo Account) + kịch bản kiểm tra đồng bộ đám mây | Play + iOS | `CHƯA XÁC MINH` | App cho phép test toàn bộ ở chế độ Khách, nhưng để kiểm duyệt viên kiểm tra luồng đăng nhập & Cloud Sync (và luồng Xoá tài khoản `A6`), user cần tạo sẵn 1 tài khoản email/mật khẩu demo cố định trên Firebase Auth, điền vào Mục 8.1 của `NOI-DUNG-STORE.md` và không bật 2FA. | **User** |

---

## NHÓM D — BIỂU TƯỢNG, ẢNH CHỤP MÀN HÌNH & ĐÓNG GÓI NATIVE

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **D1** | Biểu tượng PWA / Google Play `512×512` PNG | Web + Play | `ĐẠT` | Đã kiểm định tệp thực tế `public/icons/icon-512.png`: `512×512 px`, PNG 8-bit RGBA (`colorType: 6`), `26.362 bytes` (< 1 MB), đã khai báo trong `public/manifest.webmanifest:17-20` và `index.html:29`. | Đã phủ |
| **D2** | Biểu tượng **Apple App Store `1024×1024` PNG KHÔNG có kênh trong suốt (no alpha)** | **Apple iOS** | `CHƯA ĐẠT` | Chưa có tệp `1024×1024` trong `public/icons/` (chỉ có `192×192`, `512×512` đều là RGBA `colorType: 6` có alpha, và `bao-icon.svg` `893 bytes`). Apple App Store Connect / Xcode **báo lỗi từ chối bản build** nếu App Icon `1024×1024` có kênh alpha (`colorType: 6`) hoặc bo góc sẵn. Cần xuất `icon-1024-rgb.png` `1024×1024` RGB (`colorType: 2`, nền đặc). | **Tab B / Thiết kế** |
| **D3** | Biểu tượng `apple-touch-icon` đúng chuẩn `180×180` cho iOS Add-to-Home-Screen | Web/PWA iOS | `CHƯA ĐẠT` | `index.html:30` hiện trỏ `<link rel="apple-touch-icon">` về `public/icons/icon-192.png` (`192×192`, có alpha). Nên bổ sung `icon-180.png` (`180×180` RGB nền đặc) tránh viền đen khi ghim ra màn hình chính iPhone. | **Tab B** |
| **D4** | Ảnh **Feature Graphic `1024×500` PNG/JPG** cho Google Play | **Google Play** | `CHƯA ĐẠT` | Chưa có tệp `1024×500`. Hiện repo chỉ có `public/icons/og-yubao-world.png` kích thước `1200×630` (`colorType: 2`, `130.244 bytes`) — hợp lệ cho Open Graph/Twitter web nhưng **sai tỉ lệ Google Play Feature Graphic (`1024×500`, không dùng làm thay thế được)**. | **Tab B / Thiết kế** |
| **D5** | Bộ **Ảnh chụp màn hình (Screenshots)** đúng quy cách Store từ UI thật của app | Play + iOS | `CHƯA ĐẠT` | Hiện có **0 tệp screenshot** trong repo. Thiếu toàn bộ bộ ảnh bắt buộc: **(a) Apple iOS:** tối thiểu 3–6 ảnh iPhone `6.9"` (`1320×2868` hoặc `1290×2796` cho `6.7"`), cộng iPad `13"` (`2064×2752` hoặc `2048×2732` cho `12.9"`) nếu hỗ trợ iPad; **(b) Google Play:** tối thiểu 2 ảnh (khuyến nghị 4–8 ảnh) điện thoại tỉ lệ `9:16` (cạnh ngắn ≥ 320 px, khuyến nghị `1080×1920`), cộng ảnh tablet `7"` & `10"` nếu nhắm tablet. Lưu ý: ảnh phải chụp từ app thật sau khi xong `C2`/`C3` (không dính chữ `"HSK/CEFR/JLPT"` hay `"Duolingo"`). | **Tab B / User** |
| **D6** | Tệp cấu hình PWA `public/manifest.webmanifest` đầy đủ trường cơ bản (`name`, `short_name`, `start_url`, `display: standalone`, `icons`) | Web / PWA | `ĐẠT` | Có đủ cấu trúc tại `public/manifest.webmanifest` (`192×192` + `512×512`). *(Cần sửa `description` ở dòng 4 theo `C2`.)* | Đã phủ (sửa `C2`) |
| **D7** | **Lớp bọc ứng dụng Native (Packaging):** Capacitor (`capacitor.config.*`, `android/`, `ios/`) hoặc Trusted Web Activity (`twa-manifest.json`, `public/.well-known/assetlinks.json`) | Play + iOS | `CHƯA ĐẠT` | Kiểm tra cây repo xác nhận **0 tệp bọc native**: không có `capacitor.config.ts/json`, không có `twa-manifest.json`, không có thư mục `android/` hay `ios/`, không có `public/.well-known/assetlinks.json` (bắt buộc để Android TWA ẩn thanh URL Chrome) và không có `public/.well-known/apple-app-site-association`. App hiện chỉ là dự án web Vite thuần. | **User (chốt kiến trúc) + Tab B/K** |
| **D8** | **Kiến trúc đóng gói 17.837 tệp MP3 + 1.588 JSON nét viết (~183+ MB) không vượt giới hạn dung lượng Store** | Play + iOS | `CHƯA ĐẠT` | Đo trực tiếp kho `public/audio/` (~17.837 tệp MP3) + `public/data/strokes/` (1.588 JSON) tổng > 183 MB. Nếu nhét toàn bộ vào gói cài đặt tĩnh (AAB/IPA) sẽ sát/vượt trần 200 MB base-module của Google Play và gây cảnh báo tải qua mạng di động trên iOS. Cần chốt phương án trước khi build native: **(Khuyến nghị)** tải động audio/strokes từ CDN `https://yubao.online` kết hợp cache cục bộ (hoặc Google Play Asset Delivery / Apple On-Demand Resources). | **User + Tab A/K** |
| **D9** | Tuân thủ **Apple Guideline 4.2 (Minimum Functionality — chống từ chối "web wrapper thuần")** | **Apple iOS** | `CHƯA ĐẠT` | Apple thường xuyên từ chối các app iOS chỉ bọc một trang web đơn thuần không tích hợp tính năng native iOS. Khi chuyển sang iOS (Capacitor), cần tích hợp tối thiểu: nhận diện giọng nói / audio session native ổn định trên iOS, phản hồi rung Haptics, thông báo nhắc học cục bộ (`LocalNotifications`) hoặc trải nghiệm offline hoàn chỉnh không hiện lỗi trắng trang khi mất mạng. | **Tab A + Tab B** |

---

## NHÓM E — TOÀN VẸN BẢN BUILD, BẢN LIVE KHỚP BẢN NỘP & NGHIỆM THU MÁY THẬT

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **E1** | Bộ cổng kiểm tự động trước khi build (CI Pre-build Quality Gates) | Tất cả | `ĐẠT` | `.github/workflows/deploy-pages.yml:31-47` đã chạy đủ 9 cổng cứng: `qa:content`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`. | Đã phủ |
| **E2** | Cổng kiểm tra gói đầu ra `dist/` & đối chiếu bản live khớp đúng commit vừa deploy | Web + TWA | `ĐẠT` | `.github/workflows/deploy-pages.yml:59-64,80,99` chạy `npm run build`, `qa:strokes:dist`, `qa:assets:dist`, `ops:verify-dist`, và `scripts/verify-live-deploy.mjs` xác minh SHA live khớp giữa mirror Cloudflare Pages và `https://yubao.online`. | Đã phủ |
| **E3** | **Nâng phiên bản cache âm thanh Service Worker (`SW_AUDIO_CACHE_NAME`) từ `v3` lên `v4`** sau đợt ghi đè 496 MP3 (`YL-048`) | Tất cả | `CHƯA ĐẠT` | Commit `8f567e54` (`YL-048`) đã ghi đè tại chỗ 496 tệp MP3 + 17 bản chậm, nhưng `src/config/releaseVersion.ts:11` và `public/sw.js:3` vẫn đang giữ nguyên `'yubao-lang-audio-v3'`. Người dùng cũ có thể nghe lại bản audio cũ (trước khi sửa tên riêng ZH) từ Cache Storage nếu không nâng lên `'yubao-lang-audio-v4'`. | **Tab A / Tab K** |
| **E4** | Phông chữ tự host + cổng CI `qa:fonts` (`YL-111` / `DT2-020`) đảm bảo không vỡ chữ Hán/Nhật khi offline hoặc trong vùng mạng chặn Google Fonts | Tất cả | `CHƯA ĐẠT` | Chưa có cổng `qa:fonts` trong `.github/workflows/deploy-pages.yml` và `YL-111` đang `CHƯA LÀM` (theo `DOI-CHIEU-SPEC.md`). | **Tab B + Tab K** (`YL-111`) |
| **E5** | Hoàn tất các bản vá ổn định dữ liệu đang dở trên cây trước khi đóng băng bản nộp (`YL-039`, `YL-078` nhánh đồng bộ, `YL-084` UI) | Tất cả | `CHƯA ĐẠT` | `YL-084` phần engine vừa hạ cánh (`d04ce6b7`) nhưng chưa nghiệm thu khép kín với UI; `YL-039` mới claim (`98029ab1`); `YL-078` phần hợp nhất đồng bộ Tab A còn lệch SPEC (`DOI-CHIEU-SPEC.md`). Cần đóng băng nhánh release sau khi các mã đang chạy đạt `ĐÃ ĐÓNG`. | **Tab A + Tab B + Gaia** |
| **E6** | **Bản live (`https://yubao.online`) khớp đúng commit SHA bản nộp tại ngày bấm Submit** | Tất cả | `CHƯA XÁC MINH` | Phải chạy kiểm tra thực tế ngay trước khi bấm nộp: xác nhận `https://yubao.online` trả HTTP 200 cho `/` và `/privacy` (hoặc `#/privacy`), `version.json` / `verify-live-deploy.mjs` khớp đúng tag release đem build AAB/IPA, và không còn thay đổi dở dang chưa merge. | **Tab K + User** |
| **E7** | **Nghiệm thu E2E trên máy vật lý thật:** iPhone thật (iOS 16–18 Safari + PWA + native wrapper, kiểm đặc biệt lỗi micro `YL-012`) & điện thoại Android thật (Chrome + TWA/APK) | Tất cả | `CHƯA XÁC MINH` | Môi trường CI không có máy thật; `YL-012` (lỗi micro/Web Speech trên iPhone thật) và kiểm thử bộ nhớ thấp / Safari Private Mode bắt buộc phải test thủ công trên thiết bị vật lý trước khi nộp. | **User** |

---

## NHÓM F — TÀI KHOẢN NHÀ PHÁT TRIỂN, KÝ SỐ & NGÂN SÁCH (`D-14`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **F1** | **Phê duyệt ngoại lệ ngân sách `D-14` (0 đồng)** cho phí tài khoản Store | Play + iOS | `CHƯA XÁC MINH` | Quyết định `D-14` (`SO-LOI-DOT-1.md`) chốt nguyên tắc **ngân sách 0 đồng**. Trong khi đó: **Google Play Developer** thu **\$25 một lần**, **Apple Developer Program** thu **\$99/năm** (và cần máy Mac / macOS CI để ký & tải IPA). User bắt buộc phải tự phê duyệt khoản phí này hoặc chọn chỉ phát hành Web/PWA (`0 đồng`). | **User** |
| **F2** | Đăng ký & xác minh danh tính tài khoản Google Play Console (cá nhân hoặc tổ chức D-U-N-S) + quy định **Closed Testing 12 tester / 14 ngày** (áp dụng cho tài khoản cá nhân Google Play mới tạo) | **Google Play** | `CHƯA XÁC MINH` | Ngoài phạm vi repo. Lưu ý: nếu dùng tài khoản cá nhân tạo sau 11/2023, Google Play bắt buộc chạy Closed Testing tối thiểu **12 người thử nghiệm liên tục trong 14 ngày** trước khi cho phép nộp bản Production. | **User** |
| **F3** | Đăng ký & xác minh Apple Developer Program + tạo Bundle ID, Provisioning Profile, Certificate phân phối & môi trường Xcode/macOS ký số | **Apple iOS** | `CHƯA XÁC MINH` | Ngoài phạm vi repo. Không thể nộp App Store nếu chưa có Apple Developer Program hoạt động và bản build ký qua Xcode / App Store Connect API. | **User** |
| **F4** | Quản lý khoá ký số (Android Upload Keystore / Play App Signing; Apple Distribution Certificate) sao lưu an toàn ngoài repo Git | Play + iOS | `CHƯA XÁC MINH` | Chưa có keystore (vì chưa đóng gói native `D7`). Tuyệt đối không commit file `.jks`/`.keystore`/`.p12` vào Git; cổng `qa:secrets` đã có sẵn để chặn rò rỉ bí mật. | **User + Tab K** |

---

## LỘ TRÌNH GỠ CHẶN THEO THỨ TỰ ƯU TIÊN (TOP VIỆC BẮT BUỘC TRƯỚC KHI NỘP)

### Đợt 1 — Hoàn thiện chuẩn công khai Web / PWA (`https://yubao.online`) — *Chi phí 0 đồng, đúng `D-14`*
1. **User điền `[CẦN USER ĐIỀN]`** trong `HO-SO-STORE.md` (chủ thể, email hỗ trợ thật, vùng Firestore xác nhận trên Firebase Console) — gỡ `A2`, `B6`.
2. **Tab B thi công `YL-141` + `YL-140` + UI `YL-096`:** dựng `#/privacy` (và trang tĩnh `/privacy` không cần đăng nhập), checkbox consent chưa tick sẵn trên `AuthModal`, `ParentGateModal` chặn trẻ `4-6`/`7-11` trước `AuthModal`, và `DeleteAccountModal` gắn vào `ForParentsScreen`/`ProfileScreen` — gỡ `A3`, `A4`, `A5`, `A6`.
3. **Tab B + Tab A dọn metadata & nhãn chứng chỉ:** xoá `"chuẩn Duolingo"` ở `manifest.webmanifest:4` & `index.html:12`, hoàn tất `YL-042` & `YL-100` (gỡ `"Đạt Chứng nhận HSK/CEFR/JLPT"` và chỉnh `index.html:17`) — gỡ `C2`, `C3`.
4. **Tab A / Tab K nâng `SW_AUDIO_CACHE_NAME` lên `'yubao-lang-audio-v4'`** tại `src/config/releaseVersion.ts:11` & `public/sw.js:3`, đồng thời hoàn tất `YL-046` (lọc engine), `YL-078` (sync) và `YL-111` (`qa:fonts`) — gỡ `C4`, `E3`, `E4`, `E5`.
5. **User kiểm thử trên iPhone & Android thật** (bao gồm `YL-012` micro) và xác nhận `verify-live-deploy.mjs` xanh — gỡ `E6`, `E7`.

### Đợt 2 — Mở cổng nộp Google Play (Android) — *Cần User duyệt \$25 ngoài `D-14`*
6. **Chốt kiến trúc đóng gói & dung lượng 183 MB audio (`D7`, `D8`):** dựng dự án TWA (`twa-manifest.json` + `public/.well-known/assetlinks.json`) hoặc Capacitor Android tải động audio từ `https://yubao.online`.
7. **Sản xuất tài sản đồ hoạ (`D4`, `D5`):** tạo Feature Graphic `1024×500` và chụp bộ Screenshots điện thoại/tablet từ bản UI sạch sau Đợt 1.
8. **Thiết lập Google Play Console (`B1`, `B7`, `C5`, `F1`, `F2`, `F4`):** lập tài khoản demo, điền Data Safety khớp `HO-SO-STORE.md`, chọn chính sách độ tuổi/Families, và chạy Closed Testing 14 ngày (nếu tài khoản cá nhân mới).

### Đợt 3 — Mở cổng nộp Apple App Store (iOS) — *Cần User duyệt \$99/năm ngoài `D-14` + máy Mac*
9. **Bổ sung Sign in with Apple (`B3` — Apple Guideline 4.8)** nếu giữ Google Sign-In trên bản iOS (hoặc gỡ Google Sign-In trên bản iOS và chỉ giữ email/Apple).
10. **Hoàn thiện gói Capacitor iOS đáp ứng Guideline 4.2 (`D7`, `D9`):** xuất App Icon `1024×1024` RGB không alpha (`D2`) + `apple-touch-icon` `180×180` (`D3`), khai báo `NSMicrophoneUsageDescription` & `NSSpeechRecognitionUsageDescription` (`B5`), chụp đủ bộ Screenshots iPhone `6.9"` + iPad `13"` (`D5`), ký số qua Xcode/Apple Developer Program (`F3`, `F4`).
