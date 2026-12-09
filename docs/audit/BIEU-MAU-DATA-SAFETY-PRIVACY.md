# BẢN ĐIỀN SẴN 2 BIỂU MẪU STORE: GOOGLE PLAY DATA SAFETY & APPLE APP PRIVACY — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Nguồn đối chiếu:** [HO-SO-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/HO-SO-STORE.md) (`d4d1ad1e`) + đối chiếu bổ sung các commit pháp lý mới hạ cánh (`64b9578d` `DeleteAccountModal`, `3af24447` `YL-140`, `e88b14e5` + `a21a2dcc` + `29561788` `YL-141` & `public/privacy/index.html`).
- **Nguyên tắc trung thực tuyệt đối:** Mọi ô trả lời đều có căn cứ dòng code. **Bất kỳ hành vi nào thuộc hạ tầng/SDK ngoài repo không thể chứng minh bằng mã nguồn đều ghi rõ `CHƯA CÓ CĂN CỨ` — tuyệt đối không đoán thay user.**

> **Lưu ý chung trước khi điền lên Console:**
> 1. Ở **Chế độ Khách (mặc định)**, Yubao Lang lưu 100% dữ liệu cục bộ trên thiết bị (`IndexedDB` mã hoá AES-256-GCM + `localStorage` bọc `ybsec1:`) và **không gửi dữ liệu cá nhân nào rời thiết bị**.
> 2. Tuy nhiên, theo quy định của cả Google Play và Apple App Store, **chỉ cần app CÓ tính năng tuỳ chọn truyền dữ liệu khỏi thiết bị** (Đăng nhập đồng bộ Google Firebase Auth/Firestore, hoặc Web Speech API khi người dùng tự bật) thì **bắt buộc khai báo "Có thu thập"** kèm đánh dấu **"Optional" (Tự nguyện)**.
> 3. **Mẹo giảm bề mặt khai báo cho Kids/Families:** Nếu bản nộp Store tắt phương thức đăng nhập **Số điện thoại SMS OTP** (chỉ giữ Email + Google/Apple + Khách), bạn sẽ loại bỏ luôn 2 mục **`Phone number`** và **`Google reCAPTCHA`** khỏi biểu mẫu! Bảng dưới đây điền theo đúng **trạng thái code HIỆN TẠI (có đủ cả Google + SMS OTP + Email)**.

---

# BIỂU MẪU 1 — GOOGLE PLAY DATA SAFETY (`Play Console → App content → Data safety`)

## 1.1 Phần mở đầu (Data collection and security)

| Mục hỏi trên Google Play Console | Giá trị điền | Căn cứ từ code / Ghi chú |
|---|---|---|
| **Does your app collect or share any of the required user data types?** | **`Yes`** | Chỉ thu thập khi người dùng tự nguyện đăng nhập đồng bộ (`src/services/authService.ts:1061-1182`) hoặc tự bật Web Speech (`src/services/speechScore.ts:493-520`). |
| **Is all of the user data collected by your app encrypted in transit?** | **`Yes`** | `public/_headers:5` (`Strict-Transport-Security: max-age=31536000`), `public/_headers:8` (CSP chỉ cho `https://`), Firebase Auth/Firestore truyền qua TLS/HTTPS. |
| **Account creation — Which of the following methods of account creation does your app support?** | Tích: **`Username, password, and other authentication`** (Email/Password), **`OAuth`** (Google), **`Phone number / OTP`** (SMS) *(tuỳ bản nộp)* | `src/components/AuthModal.ts:148-219`; `src/services/authService.ts:1061-1182`. |
| **Delete account — Do you provide a way for users to request that their account and associated data be deleted?** | **`Yes`** | Engine `deleteAccountCompletely()` (`src/services/authService.ts:1221-1343`) + UI `src/components/DeleteAccountModal.ts` (`64b9578d`) gắn trên `ForParentsScreen.ts` & `ProfileScreen.ts`. |
| **Delete account URL (Web link):** | `https://yubao.online/privacy` *(sau khi kiểm URL live HTTP 200 & bổ sung hướng dẫn xoá tài khoản rõ ràng + hộp thư thật)* | `public/privacy/index.html` (`29561788`). **Xác minh hộp thư thật:** `CHƯA CÓ CĂN CỨ` trong code. |
| **Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account?** | **`Yes`** *(xoá tiến độ cục bộ / xuất-reset hoặc rút đồng ý Web Speech ngay trong app)* | `src/screens/ForParentsScreen.ts`, `src/screens/ProfileScreen.ts`, `clearAllLocalLearningDataUnlocked()` (`authService.ts:782-842`). |
| **Have you completed an independent security review (MASA)?** | **`No`** | Không thực hiện kiểm định MASA trả phí (tuân thủ `D-14`). |
| **Committed to follow the Play Families Policy?** | **`CHƯA CÓ CĂN CỨ`** *(phụ thuộc quyết định đối tượng tuổi của user ở `DE-XUAT-DONG-GOI-STORE.md` Mục 6; về kỹ thuật app đã có `YL-140`, `DT2-001/004/007/011` và 0 ads/tracker)* | `src/services/childComplianceGuard.ts`, `src/services/ageBandPolicy.ts:68-132`. |

## 1.2 Khai báo chi tiết đủ 14 nhóm dữ kiện (Data types)

| # | Nhóm & Mục Google Play | Collected? | Shared? | Processed ephemerally? | Optional? | Purpose(s) | Căn cứ code / Ghi chú |
|---|---|---|---|---|---|---|---|
| **1** | **Location** — Approximate / Precise location | `No` *(app)* / **`CHƯA CÓ CĂN CỨ`** *(IP→khu vực phía CDN/Firebase/reCAPTCHA)* | `No` | — | — | — | App khoá cứng `geolocation=()` (`public/_headers:7`), `0` dòng gọi GPS trong `src/`. Hành vi suy luận vùng từ IP của Google Firebase/reCAPTCHA/CDN: **`CHƯA CÓ CĂN CỨ`** trong code. |
| **2a** | **Personal info — Name** | **`Yes`** | `No` | `No` | **`Yes`** *(Guest mode không cần)* | `App functionality`, `Personalization`, `Account management` | `src/services/db.ts:97` (`learnerName`); `src/services/authService.ts:130, 154, 932` (`backup_v3`). |
| **2b** | **Personal info — Email address** | **`Yes`** | `No` | `No` | **`Yes`** | `Account management` | `src/services/authService.ts:131, 1064, 1134-1182` (`signInWithGoogle`, `signUpWithEmail`, `sendPasswordReset`). |
| **2c** | **Personal info — User IDs** | **`Yes`** | `No` | `No` | **`Yes`** | `App functionality`, `Account management` | Firebase Auth `uid` (`src/services/authService.ts:75, 129, 925`; `firestore.rules:9-27`). |
| **2d** | **Personal info — Phone number** | **`Yes`** *(nếu giữ SMS OTP)* | `No` | `No` | **`Yes`** | `Account management` | `src/services/authService.ts:132, 1076-1132` (`sendPhoneSmsOtp`, `verifyPhoneSmsOtp`). *(Nếu gỡ tab SMS OTP trước khi nộp → đổi thành `No`.)* |
| **2e** | **Personal info — Address / Race & ethnicity / Political or religious beliefs / Sexual orientation** | `No` | `No` | — | — | — | Không có bất kỳ trường/form nào thu thập trong toàn bộ `src/`. |
| **2f** | **Personal info — Other info** *(nhóm tuổi thô `ageBand` & bằng chứng đồng ý `privacyPolicyVersion`/`privacyConsentAt`)* | **`Yes`** | `No` | `No` | **`Yes`** *(chỉ rời thiết bị khi đăng nhập đồng bộ)* | `App functionality`, `Personalization` | `src/services/db.ts:7, 100, 119-122`; `src/services/authService.ts:154, 461-462`; `src/services/privacyConsent.ts` (`29561788`). **Không** thu ngày sinh chính xác. |
| **3** | **Financial info** *(Payment info, Purchase history, Credit score, Other financial)* | `No` | `No` | — | — | — | App miễn phí 0 đồng, `payment=()` (`public/_headers:7`), `0` SDK thanh toán (`package.json:41-50`). "Ngọc" là điểm ảo không giao dịch tiền thật. |
| **4** | **Health and fitness** *(Health info, Fitness info)* | `No` | `No` | — | — | — | 0 thu thập trong `src/`. |
| **5** | **Messages** *(Emails, SMS or MMS, Other in-app messages)* | `No` | `No` | — | — | — | App không đọc hộp thư/SMS người dùng và không có tính năng chat giữa người dùng. |
| **6** | **Photos and videos** *(Photos, Videos)* | `No` | `No` | — | — | — | `camera=()` (`public/_headers:7`); `photoURL` từ Google chỉ hiển thị tạm trên UI, không ghi vào Firestore (`authService.ts:133, 300`). |
| **7** | **Audio — Voice or sound recordings** *(tách 2 luồng)* | **Luồng 1 (WAV tự nghe): `No`**.<br>**Luồng 2 (Web Speech API): `Yes`** *(chỉ khi tự bật; tắt mặc định cho trẻ)* | **Luồng 1: `No`**.<br>**Luồng 2: `Yes`** *(gửi tới dịch vụ Speech của Google/Apple)* | Luồng 1: cục bộ RAM.<br>Luồng 2: **`CHƯA CÓ CĂN CỨ`** *(chính sách lưu tạm phía Google/Apple Speech)* | **`Yes`** *(trẻ em phải qua ParentGate)* | `App functionality` | Luồng 1: `src/services/recorder.ts:131-188, 261-370` (0 byte lên server, zero-fill RAM).<br>Luồng 2: `src/services/speechScore.ts:410, 493-520`; `src/services/ageBandPolicy.ts:206`. |
| **7b** | **Audio — Music files / Other audio files** | `No` | `No` | — | — | — | App không đọc thư viện nhạc/tệp âm thanh thiết bị. |
| **8** | **Files and docs** | `No` | `No` | — | — | — | Chức năng nhập file sao lưu `.json` xử lý cục bộ trong trình duyệt (`src/screens/ProfileScreen.ts:473-495`); chỉ đồng bộ nội dung tiến độ nếu đã đăng nhập. |
| **9** | **Calendar** | `No` | `No` | — | — | — | 0 truy cập lịch hệ thống. |
| **10** | **Contacts** | `No` | `No` | — | — | — | 0 truy cập danh bạ. |
| **11a** | **App activity — App interactions / Other actions** *(tiến độ học, thẻ FSRS, điểm thi nội bộ, chuỗi ngày, `yubaoBrain`)* | **`Yes`** *(chỉ khi đăng nhập — gói `backup_v3`)* | `No` | `No` | **`Yes`** | `App functionality`, `Personalization` | `src/services/authService.ts:150-165` (`LangCloudBackup`); `src/services/db.ts:30-75`; `firestore.rules:9-27`. |
| **11b** | **App activity — In-app search history / Installed apps / Other user-generated content** | `No` | `No` | — | — | — | Không lưu lịch sử tìm kiếm lên cloud; không đọc danh sách app cài trên máy; không đồng bộ chuỗi gõ tự do nguyên văn lên `backup_v3` (`D-02`). |
| **12** | **Web browsing** | `No` | `No` | — | — | — | 0 đọc lịch sử duyệt web. |
| **13** | **App info and performance** *(Crash logs, Diagnostics, Other performance data)* | Code app: **`No`**.<br>SDK Firebase / reCAPTCHA: **`CHƯA CÓ CĂN CỨ`** | **`CHƯA CÓ CĂN CỨ`** *(nội bộ SDK Google)* | **`CHƯA CÓ CĂN CỨ`** | — | `Fraud prevention, security, and compliance` *(nếu reCAPTCHA thu)* | Code Yubao có 0 SDK Crashlytics/Sentry/Analytics (`package.json:41-50`). Tuy nhiên `firebase/auth` (`RecaptchaVerifier` `authService.ts:1087-1106`) và `firebase/firestore` có thể gửi telemetry/diagnostics nội bộ theo tài liệu Google — cần đối chiếu bảng *Firebase Data Safety* chính thức trước khi tích. |
| **14** | **Device or other IDs** | **`Yes`** *(mã `deviceId` ngẫu nhiên nội bộ CRDT trong `backup_v3`)* · SDK reCAPTCHA/Firebase: **`CHƯA CÓ CĂN CỨ`** | `No` *(cho `deviceId` CRDT)* · reCAPTCHA: **`CHƯA CÓ CĂN CỨ`** | `No` | **`Yes`** *(chỉ gửi lên cloud khi đăng nhập)* | `App functionality` *(đồng bộ CRDT không xung đột)* | `src/services/storageGuard.ts:275-296` (`getOrCreateDeviceId` sinh chuỗi ngẫu nhiên `dev-<ts>_<rand>`, **không đọc AAID/IMEI/MAC phần cứng**); `src/services/db.ts:47-52`. |

---

# BIỂU MẪU 2 — APPLE APP PRIVACY (`App Store Connect → App Privacy`)

## 2.1 Câu hỏi khởi tạo

| Mục hỏi trên App Store Connect | Giá trị điền | Căn cứ từ code / Ghi chú |
|---|---|---|
| **Privacy Policy URL** | `https://yubao.online/privacy` | Tệp HTML tĩnh `public/privacy/index.html` (`29561788`) — cần kiểm tra live HTTP 200 và điền thông tin chủ sở hữu + email thật trước khi nộp. |
| **User Privacy Choices URL (tuỳ chọn)** | `https://yubao.online/#/for-parents` | Trang quản lý rút đồng ý Web Speech, xuất JSON và xoá tài khoản (`ForParentsScreen.ts`). |
| **Do you or your third-party partners collect data from this app?** | **`Yes, we collect data from this app`** | Do có luồng tự nguyện đăng nhập đồng bộ Firebase (`authService.ts`) và Web Speech (`speechScore.ts`). |

## 2.2 Khai báo chi tiết đủ 14 nhóm danh mục Apple App Privacy

> **Giải thích cột Apple:**
> - **Linked to You:** Dữ liệu có gắn với danh tính/tài khoản (`uid` / email / SĐT) người dùng hay không.
> - **Used to Track You:** Có kết hợp dữ liệu với bên thứ ba cho quảng cáo mục tiêu / data broker theo định nghĩa Apple ATT hay không → **100% là `No` ở mọi mục của Yubao Lang** (0 SDK quảng cáo, 0 IDFA, 0 tracker).

| # | Nhóm & Mục Apple App Privacy | Thu thập? | Purpose(s) | Linked to You? | Used to Track You? | Căn cứ code / Ghi chú |
|---|---|---|---|---|---|---|
| **1a** | **Contact Info — Name** | **`Yes`** | `App Functionality`, `Product Personalization` | **`Yes`** | `No` | `db.ts:97` (`learnerName`), `authService.ts:130, 154`. |
| **1b** | **Contact Info — Email Address** | **`Yes`** | `App Functionality` | **`Yes`** | `No` | `authService.ts:131, 1064, 1134-1182` (Google Sign-In / Email). |
| **1c** | **Contact Info — Phone Number** | **`Yes`** *(nếu giữ SMS OTP)* | `App Functionality` | **`Yes`** | `No` | `authService.ts:132, 1076-1132`. *(Bỏ SMS OTP trên iOS → đổi thành `No`.)* |
| **1d** | **Contact Info — Physical Address / Other User Contact Info** | `No` | — | — | — | 0 thu thập trong `src/`. |
| **2** | **Health & Fitness** *(Health, Fitness)* | `No` | — | — | — | 0 thu thập trong `src/`. |
| **3** | **Financial Info** *(Payment, Credit, Other)* | `No` | — | — | — | App 0 đồng, 0 IAP (`public/_headers:7`, `package.json`). |
| **4** | **Location** *(Precise, Coarse)* | App: **`No`** · IP→Coarse Location phía CDN/Firebase/reCAPTCHA: **`CHƯA CÓ CĂN CỨ`** | — | — | `No` | `public/_headers:7` (`geolocation=()`); 0 dòng đọc vị trí trong `src/`. |
| **5** | **Sensitive Info** | `No` | — | — | — | Không thu thông tin nhạy cảm theo định nghĩa Apple. |
| **6** | **Contacts** | `No` | — | — | — | 0 truy cập danh bạ. |
| **7a** | **User Content — Audio Data** | **WAV tự nghe: `No`**.<br>**Web Speech API: `Yes`** *(chỉ khi tự bật; tắt mặc định cho trẻ)* | `App Functionality` | **`CHƯA CÓ CĂN CỨ`** *(app không gắn `uid` vào Web Speech, nhưng không kiểm chứng được cách Apple/Google gắn phiên Speech với tài khoản thiết bị)* | `No` | `recorder.ts:131-188` (RAM-only, 0 byte lên server); `speechScore.ts:410, 493-520`; `ageBandPolicy.ts:206`. |
| **7b** | **User Content — Emails/Text Messages, Photos/Videos, Gameplay Content, Customer Support, Other User Content** | **Gameplay / Learning Progress (`Other User Content` / `Gameplay Content` trong `backup_v3`): `Yes`** *(chỉ khi đăng nhập)* · Các mục còn lại: `No` | `App Functionality`, `Product Personalization` | **`Yes`** *(lưu theo `users/{uid}/sync/backup_v3`)* | `No` | `authService.ts:150-165` (`cards`, `progress`, `duoSnapshot`, `langProgress`, `brain`); `firestore.rules:9-27`. Không gửi câu tự gõ nguyên văn lên cloud (`D-02`). |
| **8** | **Browsing History** | `No` | — | — | — | 0 thu thập. |
| **9** | **Search History** | `No` | — | — | — | 0 gửi lịch sử tìm kiếm lên máy chủ. |
| **10a** | **Identifiers — User ID** | **`Yes`** | `App Functionality` | **`Yes`** | `No` | Firebase `uid` (`authService.ts:75, 129, 925`). |
| **10b** | **Identifiers — Device ID** | **`Yes`** *(mã ngẫu nhiên nội bộ `deviceId` CRDT trong `backup_v3`)* · reCAPTCHA: **`CHƯA CÓ CĂN CỨ`** | `App Functionality` | **`Yes`** *(nằm trong tài liệu `backup_v3` của `uid`)* | `No` | `storageGuard.ts:275-296` (`dev-<ts>_<rand>`, 0 đọc IDFA/IDFV). |
| **11** | **Purchases** | `No` | — | — | — | 0 IAP / 0 giao dịch mua. |
| **12** | **Usage Data** *(Product Interaction, Advertising Data, Other Usage Data)* | Code app: **`No`** *(không có SDK analytics/ads; dữ liệu học tập đã khai ở Mục 7b)* · SDK Firebase nội bộ: **`CHƯA CÓ CĂN CỨ`** | — | — | `No` | `package.json:41-50` (0 Analytics/Ads SDK); `qa:anonymity` (`deploy-pages.yml:47`). |
| **13** | **Diagnostics** *(Crash Data, Performance Data, Other Diagnostic Data)* | Code app: **`No`** *(0 Crashlytics/Sentry)* · SDK Firebase / reCAPTCHA: **`CHƯA CÓ CĂN CỨ`** | **`CHƯA CÓ CĂN CỨ`** | **`CHƯA CÓ CĂN CỨ`** | `No` | `package.json:41-50` có 0 crash/diagnostic SDK do Yubao cài; cần đối chiếu tài liệu *Apple App Privacy for Firebase JS/Native SDK* trước khi nộp iOS. |
| **14** | **Other Data** *(nhóm tuổi thô `ageBand` + dấu đồng ý `privacyPolicyVersion`/`privacyConsentAt`)* | **`Yes`** *(chỉ rời thiết bị khi đăng nhập đồng bộ)* | `App Functionality`, `Product Personalization` | **`Yes`** | `No` | `db.ts:7, 100, 119-122`; `authService.ts:154, 461-462`; `privacyConsent.ts` (`29561788`). |

---

# PHẦN 3 — TỔNG HỢP 5 MỤC `CHƯA CÓ CĂN CỨ` CẦN USER XÁC MINH NGOÀI CODE TRƯỚC KHI BẤM SUBMIT

1. **Tài liệu khai báo chính thức của Firebase SDK & Google reCAPTCHA (Google Play mục 13, 14 & Apple mục 10b, 12, 13):** Code Yubao không tự thu crash log hay telemetry, nhưng `firebase/auth` (nhất là `RecaptchaVerifier` của SMS OTP) và `firebase/firestore` có cơ chế kỹ thuật nội bộ của Google. User cần mở trang tài liệu chính thức *"Google Play Data Safety / Apple App Privacy for Firebase"* để tích đúng các mục SDK nếu giữ nguyên SMS OTP (hoặc tắt SMS OTP trên bản Store để loại bỏ hoàn toàn `RecaptchaVerifier` + `Phone number`).
2. **Chính sách lưu giữ tạm thời của Apple / Google Speech Recognition (Google Play mục 7 & Apple mục 7a):** Code app chỉ kích hoạt trình duyệt Web Speech API khi người lớn hoặc phụ huynh tự bật (`voiceCloudAllowed`), không biết máy chủ nhận dạng giọng nói của Apple/Google giữ mẫu thoại bao lâu hay có gắn với tài khoản thiết bị hay không.
3. **Suy luận khu vực từ địa chỉ IP & Access log phía Hosting/CDN (Google Play mục 1 & Apple mục 4):** Kiểm tra chính sách giữ access log của GitHub Pages, Cloudflare (mirror failover `YL-119`), và Google Cloud Firestore trong Console.
4. **Vùng máy chủ Firestore & Hộp thư đầu mối pháp lý thật:** Xác nhận vùng Firestore trong Firebase Console và kiểm chứng hộp thư `privacy@yubao.online` (ghi tại `src/services/privacyConsent.ts:18` và `public/privacy/index.html`) nhận/trả lời được email thật; điền nốt tên chủ thể pháp lý vào `HO-SO-STORE.md` & `public/privacy/index.html`.
5. **Quyết định tham gia Google Play Families Policy / Apple Kids Category:** Chốt có khai báo nhắm trẻ `< 13` tuổi trên Store Console hay không (khớp Phiếu chốt Mục 6 của [DE-XUAT-DONG-GOI-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/DE-XUAT-DONG-GOI-STORE.md)).
