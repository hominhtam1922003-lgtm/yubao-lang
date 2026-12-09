# ĐỀ XUẤT ĐÓNG GÓI LÊN STORE THEO HƯỚNG 0 ĐỒNG — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập:** 09/12/2026 (đối chiếu cây local tại `57426663`, quyết định `D-14` ngân sách 0 đồng trong `SO-LOI-DOT-1.md`, và [CHECKLIST-NOP-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/CHECKLIST-NOP-STORE.md)).
- **Mục tiêu tài liệu:** So sánh thẳng thắn **PWABuilder / TWA** với **Capacitor** (đặt cạnh mốc **Web / PWA thuần 0 đồng**) về **chi phí · điều kiện tài khoản · rủi ro bị từ chối · công sức**, để user chốt phương án ngay ngày mai.

---

## 1. Sự thật chi phí cần nói thẳng trước khi chọn (đối chiếu luật `D-14`)

1. **Về công cụ đóng gói:** Cả **PWABuilder / Bubblewrap (TWA)** lẫn **Capacitor** đều là mã nguồn mở **\$0** (không thu phí bản quyền hay phí chia sẻ doanh thu).
2. **Về phí tài khoản phát hành Store:** **Không có con đường hợp lệ nào để đưa app lên Google Play hoặc Apple App Store với đúng \$0 tuyệt đối:**
   - **Google Play Console:** bắt buộc đóng **\$25 một lần duy nhất** (~630.000 VNĐ), dùng trọn đời không phí gia hạn.
   - **Apple Developer Program:** bắt buộc đóng **\$99/năm** (~2,5 triệu VNĐ/năm, ngừng gia hạn là app bị gỡ khỏi App Store) **và** cần môi trường **macOS + Xcode** để ký/nộp bản build.
3. **Kênh đúng nghĩa 0 đồng 100% (`D-14` nguyên bản):** Phát hành công khai **Web / PWA trên `https://yubao.online`** (Android Chrome hỗ trợ nút *"Cài đặt ứng dụng"*, iOS Safari hỗ trợ *"Thêm vào Màn hình chính"* — đã có sẵn chỉ dẫn `YL-039`/`YL-053`). Phân phối file `.apk` tải trực tiếp ngoài Google Play tuy \$0 nhưng Android bật cảnh báo bảo mật *Unknown Sources* nên **không khuyến nghị** cho phụ huynh và trẻ em.

---

## 2. Đặc thù kỹ thuật của Yubao Lang ảnh hưởng trực tiếp tới việc đóng gói

Khi chọn cách đóng gói, 4 đặc thù đo thật trong repo hiện tại quyết định 80% độ khó:

| Đặc thù đo thật trong repo | Ý nghĩa khi đóng gói Store |
|---|---|
| **17.837 tệp MP3 + 1.588 JSON nét viết (~183+ MB)** (`public/audio/`, `public/data/strokes/`) | **TWA/PWABuilder** nạp trực tiếp từ `https://yubao.online` + Service Worker cache nên gói `.aab` chỉ nặng **~2–4 MB** (dưới xa trần 200 MB của Google Play). Ngược lại, **Capacitor** nếu đóng gói thẳng `dist/` sẽ chạm trần 200 MB ngay — bắt buộc tách `audio/` & `strokes/` khỏi bundle nội bộ và trỏ nạp từ CDN `https://yubao.online`. |
| **Đăng nhập Google Sign-In** (`src/services/authService.ts:1061`) | **Google Play:** dùng bình thường (với TWA đăng nhập chạy trực tiếp trên Chrome Custom Tab nên Google OAuth mượt hơn WebView). **Apple App Store (Guideline 4.8):** **BẮT BUỘC thêm Sign in with Apple** ngang hàng nếu giữ Google Sign-In trên bản iOS (hoặc tắt nút Google Sign-In trên bản iOS). |
| **Ghi âm & Web Speech API trên iOS (`YL-012`, `YL-135`)** | Trên Android TWA chạy nhân Chrome thật nên Web Speech & MediaRecorder hoạt động ổn định. Trên iOS, `WKWebView` (PWABuilder iOS) vẫn kế thừa các giới hạn Web Speech / AudioContext của Safari; chỉ **Capacitor + plugin native** mới mở đường thay thế bằng audio/speech API gốc của iOS nếu cần. |
| **Hồ sơ trẻ em `4-6` & `7-11` (`YL-140`, `YL-141`)** | Cả Google Play **Families Policy** lẫn Apple **Kids Category** đều kiểm duyệt gắt liên kết ngoài, cổng phụ huynh (`ParentGateModal` đã có), xóa tài khoản (`DeleteAccountModal` đã có), và trang Privacy Policy **URL HTML tĩnh** (`https://yubao.online/privacy`, không chỉ hash `#/privacy`). |

---

## 3. Bảng so sánh chi tiết: Web/PWA thuần vs PWABuilder/TWA vs Capacitor

| Tiêu chí | Phương án 0: **Web / PWA thuần** (`https://yubao.online`) | Phương án 1: **PWABuilder / Bubblewrap (TWA)** | Phương án 2: **Capacitor** (Android + iOS) |
|---|---|---|---|
| **Nền tảng phủ được** | Mọi máy có trình duyệt (Android, iOS, Desktop) — **không có mặt trên Store** | **Mạnh nhất cho Android (Google Play)**. *(Bản iOS của PWABuilder chỉ là WKWebView bọc web — rủi ro bị Apple từ chối rất cao.)* | **Cả Google Play (Android) và Apple App Store (iOS)** từ cùng 1 codebase Vite/TS |
| **Chi phí công cụ** | **\$0** | **\$0** (Bubblewrap CLI / PWABuilder miễn phí) | **\$0** (Capacitor core & plugin chính thức MIT miễn phí) |
| **Phí tài khoản Store** | **\$0** *(đúng chuẩn `D-14`)* | **\$25 một lần** (Google Play). *(Nếu nộp thêm Apple: +\$99/năm)* | **\$25 một lần** (Google Play) + **\$99/năm** (Apple Developer) |
| **Yêu cầu phần cứng / CI build** | 0 thêm (GitHub Actions Ubuntu miễn phí hiện có) | Máy Windows hiện tại build được `.aab` Android bằng JDK + Android SDK / Bubblewrap (hoặc GitHub Actions Ubuntu **\$0**) | Android build trên Windows/Ubuntu **\$0**; **iOS bắt buộc có máy Mac + Xcode** (hoặc GitHub Actions `macos-latest` — repo private bị tính 10× phút, dễ vượt gói free 2.000 phút/tháng!) |
| **Điều kiện tài khoản Store** | Không cần tài khoản Store | **Google Play cá nhân mới (sau 11/2023):** bắt buộc vượt **Closed Testing ≥ 12 người thử nghiệm liên tục trong 14 ngày** mới được bấm Production (tài khoản tổ chức D-U-N-S được miễn nhưng cần pháp nhân doanh nghiệp) | Google Play: giống TWA (12 tester / 14 ngày nếu cá nhân mới). **Apple:** định danh cá nhân/tổ chức, bắt buộc tuân **Guideline 4.8 (Sign in with Apple)** nếu giữ Google Sign-In trên iOS |
| **Kích thước gói cài đặt (với 183 MB audio)** | **0 MB cài đặt** (cache dần qua Service Worker) | **~2–4 MB `.aab`** (tải tài nguyên từ `https://yubao.online` + cache SW hiện có, **không cần đổi kiến trúc audio**) | **Cảnh báo:** nếu nhét `public/audio` vào app sẽ > 185 MB (sát trần 200 MB Play). Phải cấu hình build tách `audio/` & `strokes/` để tải qua HTTPS CDN `yubao.online` → gói cài còn ~5–10 MB |
| **Cập nhật nội dung / sửa lỗi sau khi lên Store** | Tức thì (push `main` → live sau ~3 phút) | **Tức thì trên Android** (sửa web đẩy lên `yubao.online` là app TWA tự nhận, chỉ cần nộp lại `.aab` khi đổi manifest/quyền Android) | **Phải đóng gói & nộp duyệt lại** lên Store mỗi khi sửa code JS/UI/assets trong bundle (trừ bài tải động từ mạng), mỗi lần chờ duyệt 1–3 ngày |
| **Rủi ro bị Store từ chối** | **0%** (không qua cổng duyệt Store) | **Android Google Play: THẤP (~10–15%)** nếu đạt đủ: `public/.well-known/assetlinks.json` khớp chữ ký SHA-256 Play App Signing, HTTPS + Lighthouse PWA xanh, có màn offline gọn, xoá `"chuẩn Duolingo"`, Data Safety khớp `HO-SO-STORE.md`, có URL `/privacy` tĩnh.<br>**Apple App Store (PWABuilder iOS): RẤT CAO (~70–85%)** — Apple thường từ chối thẳng theo **Guideline 4.2 (Minimum Functionality: "chỉ là trang web bọc lại")** và **Guideline 4.8 (thiếu Sign in with Apple)** | **Android Google Play: THẤP (~10–15%)**.<br>**Apple App Store: TRUNG BÌNH (~25–35%)** nếu bổ sung đúng tính năng native tối thiểu để qua Guideline 4.2 (Haptics, Local Notifications nhắc học, xử lý audio/mic native, chạy mượt không lỗi mạng) **VÀ** thêm Sign in with Apple (Guideline 4.8) |
| **Công sức kỹ thuật ước tính** | **~1–2 ngày** (vá 4 mục chặn Web/PWA đã nêu ở `DOI-CHIEU-SPEC.md` & `CHECKLIST-NOP-STORE.md`) | **~2–3 ngày kỹ thuật** (thêm `assetlinks.json`, sửa `manifest.webmanifest`, dựng trang tĩnh `public/privacy/index.html`, sinh `.aab` bằng Bubblewrap/PWABuilder, test máy Android thật) **+ 14 ngày chờ Closed Testing** | **~2–4 tuần kỹ thuật** (tách bundle 183 MB audio ra remote base URL, cấu hình `android/` + `ios/`, xử lý Google OAuth native + **Sign in with Apple**, cắm Haptics/Notifications/Audio plugin, test cả Android + iPhone thật, bảo trì 2 dự án native) |

---

## 4. Rủi ro bị từ chối cụ thể phải dọn trước (dù chọn TWA hay Capacitor)

Bất kể ngày mai user chọn TWA hay Capacitor, **6 lỗi sau sẽ khiến Google Play / Apple từ chối ngay ở vòng đầu** nếu chưa sửa:

1. **Nhãn hiệu đối thủ `"chuẩn Duolingo"`** đang nằm live ở `public/manifest.webmanifest:4` và `index.html:12` → vi phạm Google Play Impersonation & Apple Guideline 4.1(c)/2.3.7.
2. **Tuyên bố cấp độ thi chưa chuẩn** tại `index.html:17` (`HSK 1–4 / A1–B2 / N5–N3` thiếu từ *"tham khảo/nội bộ"*) và `MockTestScreen.ts` chưa nối `buildMockExamBlueprint` (`YL-100`).
3. **URL Chính sách riêng tư chỉ mới là hash SPA (`#/privacy`):** bot kiểm duyệt Store cần 1 trang HTML tĩnh đọc được không cần chạy JS, ví dụ `https://yubao.online/privacy` (`public/privacy/index.html`) kèm hộp thư thật (xác nhận `privacy@yubao.online` hoạt động thật) và điền hết trường `[CẦN USER ĐIỀN]` trong `HO-SO-STORE.md`.
4. **Hồ sơ trẻ em (Google Families Policy / Apple Kids):** nếu chọn đối tượng có trẻ dưới 13 tuổi, mọi liên kết ra ngoài app (nếu có) phải đi qua `ParentGateModal`, không được có SDK quảng cáo/analytics (app hiện 0 SDK — lợi thế lớn!), và tài khoản demo cho kiểm duyệt viên không được bật 2FA.
5. **Tài sản đồ hoạ thiếu 100% screenshot & Feature Graphic:** Google Play bắt buộc có **Feature Graphic `1024×500`** + tối thiểu 2 screenshot thật; Apple bắt buộc **Icon `1024×1024` RGB không kênh alpha** + screenshot iPhone `6.9"` (đặc tả chi tiết ở `SPEC-ANH-STORE.md`).
6. **Riêng iOS (Apple Guideline 4.8):** hễ giữ nút **Tiếp tục với Google** trên bản iOS thì **bắt buộc có Sign in with Apple** ngang hàng; nếu muốn giảm công sức bản iOS đầu tiên theo hướng tiết kiệm, một giải pháp hợp lệ là **chỉ bật Email + Chế độ Khách (ẩn nút Google Sign-In khi chạy trong vỏ iOS)** — khi đó Apple không áp Guideline 4.8.

---

## 5. Đề xuất khuyến nghị của Tab N (Lộ trình 3 chặng — bám sát `D-14`)

Thay vì bỏ ngay 2–4 tuần và \$124+ làm Capacitor cho cả 2 store trong khi app chưa đo phản hồi người dùng thực tế, Tab N khuyến nghị **lộ trình 3 chặng tăng dần chi phí theo bằng chứng người dùng**:

- **Chặng 1 (Làm ngay — Tổng chi phí \$0, tuân thủ 100% `D-14`):**
  Hoàn thiện bản **Web / PWA chuẩn mực** trên `https://yubao.online` (vá nốt `YL-100` UI, `YL-141` `updateSettings`, `SW v4`, xoá `"chuẩn Duolingo"`, thêm `public/privacy/index.html`, tối ưu `apple-touch-icon` `180×180`). Đưa người học thật dùng thử 2–4 tuần để đo giữ chân & thu thập phản hồi (kể cả kiểm `YL-012` trên iPhone thật).
- **Chặng 2 (Nếu user duyệt ngoại lệ `D-14` đúng \$25 một lần — Lên Google Play nhanh nhất):**
  Dùng **Bubblewrap / PWABuilder (Android TWA)** đóng gói `.aab` (~3 MB) đưa lên **Google Play**.
  - *Vì sao chọn TWA thay vì Capacitor cho Chặng 2:* công sức chỉ **2–3 ngày** (nhanh gấp 5–8 lần Capacitor), không phải đụng kiến trúc 183 MB audio, tự động cập nhật mỗi lần deploy `yubao.online`, Google OAuth chạy chuẩn trên Chrome, chi phí duy nhất là **\$25 một lần** (cộng gom 12 bạn bè/người thân có máy Android test 14 ngày nếu tài khoản cá nhân mới).
- **Chặng 3 (Chỉ mở khi Chặng 2 có tập người dùng thật & user duyệt \$99/năm + công sức macOS):**
  Đóng gói **Capacitor cho Apple App Store** (không dùng PWABuilder cho iOS để tránh mất công bị từ chối theo Guideline 4.2), kết hợp tách base URL 183 MB audio về CDN `yubao.online`, thêm Haptics + Local Notifications + native audio/mic, và chốt 1 trong 2 hướng cho Guideline 4.8 (thêm Sign in with Apple **hoặc** ẩn Google Sign-In trên bản iOS).

---

## 6. Phiếu chốt nhanh cho User (đọc 2 phút ngày mai)

User chỉ cần chọn **1 phương án đích** và trả lời **3 câu ngắn** dưới đây để cả đội triển khai:

1. **Chọn hướng phát hành tháng này:**
   - `[ ]` **PA-0 (\$0 tuyệt đối — giữ nguyên `D-14`):** Chỉ tối ưu & công bố Web/PWA `https://yubao.online`, chưa nộp Store.
   - `[ ]` **PA-1 (Khuyến nghị — ngoại lệ \$25 một lần):** Chặng 1 Web/PWA → Chặng 2 **Android TWA (Bubblewrap/PWABuilder)** lên Google Play; iOS tạm dùng PWA Add-to-Home-Screen.
   - `[ ]` **PA-2 (Đầy đủ 2 Store — ngoại lệ \$25 + \$99/năm + macOS):** Làm thẳng **Capacitor** cho cả Google Play và Apple App Store.
2. **Nếu chọn PA-1 hoặc PA-2 — Tình trạng tài khoản Store hiện tại:**
   - Đã có tài khoản Google Play Console (tạo trước hay sau 11/2023)? *(Nếu mới tạo sau 11/2023, cần chuẩn bị danh sách 12 gmail có máy Android để chạy Closed Testing 14 ngày.)*
   - Có sẵn máy Mac để build iOS không (nếu chọn PA-2)?
3. **Định vị đối tượng Store:**
   - Chọn niêm yết **Mọi lứa tuổi / có tham gia Families Policy** (trẻ `< 13` tuổi — tận dụng bộ `YL-140` đã làm, kiểm duyệt khắt khe hơn) hay **13+ / General Audience** (nhưng vẫn giữ sẵn chế độ phụ huynh bên trong app)?
4. **Hộp thư đầu mối pháp lý:**
   - Xác nhận hộp thư `privacy@yubao.online` đã tạo/chuyển tiếp hoạt động thật, hoặc cung cấp email hỗ trợ thật để thay vào `src/services/privacyConsent.ts:18` và `HO-SO-STORE.md`.
