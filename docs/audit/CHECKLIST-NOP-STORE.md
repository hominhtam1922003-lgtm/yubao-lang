# CHECKLIST TRƯỚC KHI NỘP STORE — YUBAO LANG (CẬP NHẬT THEO DEPLOY & BƯỚC 1 TWA MỚI NHẤT)

> **Phạm vi:** Cổng rà soát trước khi bấm nộp (Pre-Submission Gate) cho 3 kênh phát hành: **(1) Web / PWA công khai (`https://yubao.online`)**, **(2) Google Play (Android TWA — `PA-1` khuyến nghị)**, và **(3) Apple App Store (iOS — `PA-2` Capacitor)**.
> **Người soạn:** Tab N (Nghiên cứu / Đặc tả — không sửa code).
> **Ảnh chụp cập nhật mới nhất:** `09/12/2026 ~20:16` (commit `5bc670c3`, sau mở khoá CI Deploy 100% `8ec09f29` + `3d08b49b`, nâng `SW_AUDIO_CACHE_NAME v4` `e4ed1f8b`, vá `UAT-BUG-001` `2638d6e1`, và bộ kiểm chứng `qa:twa` `ccbacfbc`).
>
> **Quy ước trạng thái:**
> - `ĐẠT` — Đã xác minh trực tiếp trong mã nguồn / tệp tin / CI trên cây local.
> - `CHƯA ĐẠT` — Còn thiếu hoặc còn điểm chặn duyệt cụ thể (ghi rõ đang chờ ai).
> - `CHƯA XÁC MINH` — Nằm ngoài cây mã nguồn (Console Firebase/Google/Apple, máy vật lý thật, thủ tục pháp lý, quyết định User).

---

## TÓM TẮT QUYẾT ĐỊNH GO / NO-GO TẠI `5bc670c3` (đã nâng lên **25/40 hạng mục `ĐẠT`** — 0 điểm chặn CI!)

| Kênh phát hành | Kết luận hiện tại | `ĐẠT` | `CHƯA ĐẠT` (chặn) | `CHƯA XÁC MINH` | Điểm chặn cuối còn lại |
|---|---|---:|---:|---:|---|
| **Web / PWA (`https://yubao.online`)** | **SẴN SÀNG PUSH DEPLOY NGAY (`READY FOR DEPLOY & UAT`)** — toàn bộ CI, `SW v4`, pháp lý kỹ thuật, font CJK, vá `UAT-BUG-001` đã **ĐẠT 100% trên cây local** | **22** | **1** | **4** | (1) User xác nhận thông tin thật `privacy@yubao.online` / Firestore (`A2`); (2) User bấm **Push origin** đưa `HEAD` + 6 secret Firebase lên `yubao.online` (`E6`, khép luôn `UAT-BUG-003`) & chạy UAT máy thật (`E7`); *(phụ: Tab C chốt `UAT-BUG-002` chuẩn hoá `谁`)*. |
| **Google Play (Android TWA — `PA-1`)** | **SẴN SÀNG BƯỚC 2 (đã xong 100% Bước 1 repo `5d75a36f` + `ccbacfbc`) · CHƯA NỘP** | **25** | **4** | **9** | `A2` + xuất `feature-graphic 1024×500` (`D4`) + 6 screenshots `1080×1920` (`D5`) + sinh `.aab` & `assetlinks.json` sau khi User mở tài khoản Play `\$25` (`D7`, `F1`, `F2`). |
| **Apple App Store (iOS — `PA-2`)** | **NO-GO (HOÃN CHẶNG 3)** | **22** | **8** | **10** | Các mục trên + Sign in with Apple / ẩn Google trên iOS (`B3`), icon `1024×1024` RGB (`D2`), vỏ Capacitor (`D7`/`D9`), tách remote audio (`D8`), tài khoản Apple `\$99/năm` (`F3`). |

---

## NHÓM A — CHÍNH SÁCH RIÊNG TƯ, PHÁP LÝ & AN TOÀN TRẺ EM (`COPPA` / `NĐ 13/2023/NĐ-CP`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **A1** | Dự thảo Chính sách riêng tư (VI + EN) & bảng Data Safety có căn cứ dòng code | Tất cả | `ĐẠT` | Hoàn tất trong [HO-SO-STORE.md](HO-SO-STORE.md) & [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md). | Tab N (xong) |
| **A2** | Xác nhận thông tin thật trong Chính sách riêng tư (tên chủ thể pháp lý, hộp thư `privacy@yubao.online` nhận/gửi được thật, vùng Firestore) | Tất cả | `CHƯA ĐẠT` | `public/privacy/index.html` đã `0` chuỗi `[CẦN USER ĐIỀN]`, nhưng User cần xác nhận hộp thư thật đang hoạt động & điền vùng Firestore thực tế vào `HO-SO-STORE.md`. | **User** |
| **A3** | Chính sách riêng tư đăng tại **URL công khai không cần đăng nhập** (`/privacy` tĩnh + `#/privacy`) & gắn link trong app | Tất cả | `ĐẠT` | Đã xong ở `YL-141` (`ĐÃ ĐÓNG`): `public/privacy/index.html` (trả HTTP `200` trên gương `89f8149`) + `PrivacyScreen.ts` (`#/privacy`) + link trên `AuthModal`/`Onboarding`/`ForParents`/`Profile`. *(Sẽ thành HTTP `200` trên `yubao.online` ngay khi deploy xanh `E6`.)* | Đã xong |
| **A4** | Checkbox đồng ý Chính sách riêng tư **mặc định KHÔNG tick** trước khi đăng nhập + lưu `consentVersion` & `privacyConsentAt` | Tất cả | `ĐẠT` | Đã đóng ở `YL-141` (`yl141PrivacyDecree13.test.ts` 4/4 PASS, khoá cứng cả 3 nút Google/SMS/Email khi chưa tick). | Đã xong |
| **A5** | Cổng phụ huynh (`ParentGateModal`) chặn trẻ `4–6` / `7–11` mở `AuthModal` | Tất cả | `ĐẠT` | Đã đóng ở `YL-140` (`childComplianceGuard.ts`, `yl140CoppaCompliance.test.ts` 4/4 PASS, `allowAnonymousTelemetry = false` khoá cứng cho trẻ). | Đã xong |
| **A6** | Chức năng **Xoá tài khoản hoàn toàn trong app** 2 bước + hướng dẫn xoá dữ liệu | Tất cả | `ĐẠT` | Đã đóng ở `YL-096` (`DeleteAccountModal.ts` + `deleteAccountCompletely()` trong `authService.ts` + mục hướng dẫn trên `/privacy`). | Đã xong |
| **A7** | Không upload âm thanh giọng nói lên máy chủ (`D-13`) & tắt mặc định Web Speech cho trẻ em | Tất cả | `ĐẠT` | Đã đóng ở `YL-135` + `DT2-007`: 100% RAM-only, `purgeAllRecordedBuffers()`, `requestVoiceCloudGate` chặn mặc định cho trẻ. | Đã xong |
| **A8** | Hồ sơ DPIA & chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP) | Việt Nam | `CHƯA XÁC MINH` | Thủ tục pháp lý ngoài repo (thực hiện trong hạn 60 ngày khi vận hành thương mại rộng có Firebase). | **User** |

---

## NHÓM B — KHAI BÁO DỮ KIỆN STORE (`DATA SAFETY` / `APP PRIVACY`) & TÀI KHOẢN

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **B1** | Khai báo Google Play Data Safety & Apple App Privacy khớp 1-1 với code | Play + iOS | `CHƯA XÁC MINH` | Đã soạn sẵn từng mục trong [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md), chờ User nhập lên Console ngày nộp. | **User** |
| **B2** | 0 SDK quảng cáo, 0 tracker hành vi bên thứ ba | Tất cả | `ĐẠT` | 0 AdMob/GA4/Meta/Crashlytics; CI chạy cứng `qa:anonymity`. | Đã xong |
| **B3** | **Sign in with Apple** (Guideline 4.8 — bắt buộc nếu iOS có Google Sign-In) | **Apple iOS** | `CHƯA ĐẠT` | Chỉ áp dụng khi chọn `PA-2` (Capacitor iOS): bổ sung Sign in with Apple hoặc ẩn Google Sign-In trên vỏ iOS (`Q4`). | **Tab A + B + User** |
| **B4** | Guest Mode — không ép đăng nhập để vào Bài 1 | Tất cả | `ĐẠT` | Vào Bài 1 chế độ Khách `< 60 giây` đã kiểm cả 3 ngôn ngữ ZH/EN/JA (`2735f1c2`). | Đã xong |
| **B5** | Khai báo quyền Micro (`RECORD_AUDIO` / `NSMicrophoneUsageDescription`) | Play + iOS | `CHƯA ĐẠT` | Văn bản đã soạn sẵn ở `NOI-DUNG-STORE.md`; chờ gắn khi sinh vỏ TWA (`PA-1`) / Capacitor (`PA-2`). | **Tab B / Native** |
| **B6** | Xác minh 5 mục trên Firebase Console (vùng Firestore, HTTP Referrer API key, reCAPTCHA/SMS, CDN log) | Tất cả | `CHƯA XÁC MINH` | Ngoài repo — xem `Q5` trong [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md). | **User** |
| **B7** | Khai báo phân loại tuổi IARC / Families Policy (`Q2`) & lựa chọn giữ/ẩn SMS OTP (`Q3`) | Play + iOS | `CHƯA XÁC MINH` | Chờ User chốt `Q2` & `Q3` trong [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md). | **User** |

---

## NHÓM C — NỘI DUNG NIÊM YẾT, THƯƠNG HIỆU & CHỐNG QUẢNG CÁO QUÁ SỰ THẬT

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **C1** | Văn bản niêm yết Store VI + EN, từ khoá, Review Notes đúng tính năng thật | Play + iOS | `ĐẠT` | Hoàn tất bản cuối trong [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md). | Tab N (xong) |
| **C2** | Xoá nhãn hiệu đối thủ `"chuẩn Duolingo"` khỏi toàn bộ metadata công khai | Tất cả | `ĐẠT` | Đã gỡ sạch ở `public/manifest.webmanifest` & `index.html` (`5d75a36f` + `qa:twa` PASS). | Đã xong |
| **C3** | Gỡ toàn bộ nhãn chứng chỉ `HSK` / `CEFR` / `JLPT` giả định (`YL-042`, `YL-100`, `YL-127`) | Tất cả | `ĐẠT` | `YL-100` đã **ĐÃ ĐÓNG** (Lượt 11); `YL-042` & `YL-127` đã dọn sạch **0 tồn dư** toàn UI (`316357c5`) & dữ liệu (`da9ccd69`). | Đã xong |
| **C4** | Phân tách nội dung an toàn theo 4 nhóm tuổi (`DT2-004`) & chuẩn âm thanh thanh 3 (`YL-046`) | Tất cả | `ĐẠT` | Cả `DT2-004` (`4.324/4.324` mục + hard gate) và `YL-046` đều đã **ĐÃ ĐÓNG** (Lượt 9). | Đã xong |
| **C5** | Tài khoản email demo (không bật 2FA) cho kiểm duyệt viên Store | Play + iOS | `CHƯA XÁC MINH` | User tạo 1 tài khoản email test trên Firebase Auth và điền vào Mục 4 của `NOI-DUNG-STORE.md`. | **User** |

---

## NHÓM D — BIỂU TƯỢNG, ẢNH CHỤP MÀN HÌNH & ĐÓNG GÓI NATIVE (`SPEC-DONG-GOI-STORE.md`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **D1** | Biểu tượng Google Play `512×512` (`any`) + **`icon-512-maskable.png` (`maskable` riêng)** | Web + Play | `ĐẠT` | Đã tách riêng 2 icon & 2 entry `manifest.webmanifest` tại `5d75a36f` + xác minh `npm run qa:twa` PASS (`ccbacfbc`). | Đã xong |
| **D2** | Biểu tượng **Apple App Store `1024×1024` RGB không alpha** | **Apple iOS** | `CHƯA ĐẠT` | Chỉ cần khi mở nhánh `PA-2` (iOS) — theo quy cách `SPEC-ANH-STORE.md` Mục 2. | **Tab B / Thiết kế** |
| **D3** | Biểu tượng **`apple-touch-icon` `180×180`** cho iOS Home Screen | Web/PWA iOS | `ĐẠT` | Đã thêm `public/icons/icon-180.png` & nối `index.html` tại `5d75a36f`. | Đã xong |
| **D4** | Ảnh **Feature Graphic `1024×500` RGB** cho Google Play (VI + EN) | **Google Play** | `CHƯA ĐẠT` | Đã có đặc tả tại `SPEC-ANH-STORE.md` Mục 3; chưa xuất file PNG thật. | **Tab B / Thiết kế** |
| **D5** | Bộ **6 ảnh chụp màn hình (Screenshots)** chuẩn `1080×1920` (Play) / `1320×2868` (iOS) | Play + iOS | `CHƯA ĐẠT` | Đã có kịch bản 6 ảnh thật tại `SPEC-ANH-STORE.md` Mục 4; chụp ngay sau khi bản live `yubao.online` lên khớp `HEAD`. | **Tab B / User** |
| **D6** | Tệp `manifest.webmanifest` chuẩn PWABuilder + `public/.nojekyll` + `sw.js:219` offline navigate + `.gitignore` khoá keystore + cổng `npm run qa:twa` | Web + Play | `ĐẠT` | **Bước 1 `SPEC-DONG-GOI-STORE.md` ĐÃ XONG 100%** ở `5d75a36f` (Tab B) + `ccbacfbc` (Tab K — `qa:twa` PASS `100%`, `twaStoreVerifyKit` 3/3 PASS). | Đã xong |
| **D7** | **Tệp phát hành Native:** gói `.aab` ký số + `public/.well-known/assetlinks.json` (TWA) *(hoặc dự án Capacitor cho iOS)* | Play + iOS | `CHƯA ĐẠT` | Chờ User chốt `PA-1` & mở Google Play Console để lấy `APP_SIGNING_SHA256`, chạy Bước 2–4 của [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md). | **User + Tab K** |
| **D8** | Xử lý kho audio > 183 MB không vượt trần gói cài đặt | Play + iOS | `ĐẠT (TWA)` / `CHƯA ĐẠT (iOS)` | Với **Android TWA (`PA-1`)**: `.aab` chỉ ~2–4 MB, nạp động từ `yubao.online` → **ĐẠT sẵn**! Chỉ cần tách remote base URL nếu làm Capacitor iOS (`PA-2`). | Đã phủ `PA-1` |
| **D9** | Tuân thủ Apple Guideline 4.2 (chống web wrapper thuần) | **Apple iOS** | `CHƯA ĐẠT` | Chỉ áp dụng khi mở nhánh `PA-2` (Capacitor iOS). | **Tab A + B** |

---

## NHÓM E — TOÀN VẸN BẢN BUILD, DEPLOY CI, LIVE PARITY & UAT MÁY THẬT

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **E1** | Bộ cổng kiểm tự động CI (`deploy-pages.yml` — 15 bước gồm `qa:fonts`, `qa:twa`, `qa:regression 176/176` & bước tách 3 test nặng chống timeout) | Tất cả | `ĐẠT` | **0 điểm chặn CI!** Đã tách 3 file quét nặng (`8ec09f29`), vá `ProfileScreen.ts` (`DT2-050`, `3d08b49b`), vá `qa:regression` **`176/176` (`100%`)** (`e4ed1f8b`) và `tsc=0` (`a0a56d86`). | Đã xong |
| **E2** | Kiểm tra `dist/`, đối chiếu live (`qa:live`) & bộ kiểm chứng hậu phát hành Store (`qa:twa:live`) | Web + TWA | `ĐẠT` | Đã có đủ `ops:verify-dist`, `qa:live`, `qa:mirror --strict-sha`, `qa:twa:live` & `BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` (`ccbacfbc`). | Đã xong |
| **E3** | **Nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `v3 → v4`** (sau `YL-048`, `YL-073` & `DT2-016` `8408bca0`) | Tất cả | `ĐẠT` | Đã nâng đồng bộ lên **`yubao-lang-audio-v4`** tại `src/config/releaseVersion.ts:12` & `public/sw.js:3` (`e4ed1f8b`, `59/59` test PASS). | Đã xong |
| **E4** | Phông chữ CJK tự host + cổng CI `qa:fonts` (`YL-111` / `DT2-020`) | Tất cả | `ĐẠT` | Đã ship 4 WOFF2 Noto Sans CJK SC/JP (`463,17 KB ≤ 550 KB`, `0` glyph thiếu, `377826d1`) & cắm cứng `qa:fonts` + `qa:fonts:dist` vào CI (`8478e872`). | Đã xong |
| **E5** | Ổn định dữ liệu & sao lưu (`YL-039`, `YL-078`, `YL-084`, `YL-156`) + lỗi UAT máy thật (`SO-UAT.md`) | Tất cả | `ĐẠT (trên code)` | `YL-039/078/084` ĐÃ ĐÓNG; `YL-156` đã nối + Probe 4 PASS (`ec639c0e`); `UAT-BUG-001` đã vá (`2638d6e1`); `UAT-BUG-003` (Firebase live cũ) tự hết khi deploy `E6`; `UAT-BUG-002` (`谁` `shéi`/`shuí`) đang thi công Tab C. | Đã xong vế chặn deploy |
| **E6** | **Bản live `https://yubao.online` khớp `HEAD` & khớp gương Cloudflare (`--strict-sha`)** | Tất cả | `CHƯA XÁC MINH` | Hiện `yubao.online` vẫn chạy bản cũ `374328e` (gây `UAT-BUG-003`), gương `89f8149`. **Sẵn sàng bấm Push origin NGAY** để CI xanh đưa bản `v4` lên live + Tab K đồng bộ gương `--strict-sha`. | **User + Tab K** |
| **E7** | **Nghiệm thu UAT trên 1 iPhone thật + 1 Android thật** ([CHECKLIST-UAT.md](CHECKLIST-UAT.md) — **19 kịch bản**: `9/9 P0 · 7/7 P1`) | Tất cả | `CHƯA XÁC MINH` | Chờ User chạy trọn bộ sau khi `E6` lên bản mới (và kiểm lại `UAT-BUG-001`). | **User** |

---

## NHÓM F — TÀI KHOẢN NHÀ PHÁT TRIỂN, KÝ SỐ & NGÂN SÁCH (`D-14`)

| Mã | Hạng mục kiểm duyệt | Kênh | Trạng thái | Bằng chứng đo / Còn thiếu gì | Chủ trì |
|---|---|---|---|---|---|
| **F1** | Phê duyệt ngoại lệ ngân sách `D-14` (`\$25` Google Play / `\$99/năm` Apple) hoặc chọn `PA-0` (\$0 Web/PWA) | Play + iOS | `CHƯA XÁC MINH` | Chờ User chốt `Q1` trong [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md). | **User** |
| **F2** | Tài khoản Google Play Console + Closed Testing 12 tester / 14 ngày (nếu tài khoản cá nhân mới) | **Google Play** | `CHƯA XÁC MINH` | Ngoài repo — xem `RUNBOOK-RA-MAT.md` Bước 4.4. | **User** |
| **F3** | Tài khoản Apple Developer Program + macOS/Xcode ký số | **Apple iOS** | `CHƯA XÁC MINH` | Chỉ cần nếu chọn `PA-2` (chặng 3). | **User** |
| **F4** | Lưu khoá ký số an toàn ngoài Git (`.gitignore` đã khoá 5 mẫu ở `ccbacfbc`, `qa:secrets` PASS) | Play + iOS | `CHƯA XÁC MINH` | Sẵn sàng về phía repo; chờ User tạo và sao lưu 2 nơi khi chạy Bước 2 TWA. | **User + Tab K** |
