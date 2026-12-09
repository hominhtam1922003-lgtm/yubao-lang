# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp (ĐÃ ĐÓNG BĂNG TRƯỚC PUSH):** 09/12/2026 (~22:03, bổ sung hồ sơ **[NGHIEN-CUU-DANG-NHAP.md](NGHIEN-CUU-DANG-NHAP.md)** `5f77d620` phục vụ chẩn đoán 2 lỗi đăng nhập P0 `UAT-BUG-003` Google & `UAT-BUG-005` SMS đã đẩy lên **ƯU TIÊN #0 ĐẦU** `GOI-CHOT-LUOT-12.md` `27f3d655`; cập nhật thêm Tab A `a9fad8a8` Lớp 2 `25.029` câu & GO `530/530`, Tab B `b24e094f` GO `189/189`, Tab C `f79027c8` **`YL-152`** & `964c977d` `10/10` CLI · `33/33` Vitest · `15/15` Whisper, Tab N `5ae26b31` bộ mẫu `744` mục).
- **Hồ sơ hỗ trợ Gaia Lượt 12, Hậu Lượt 12 & User UAT:** **[NGHIEN-CUU-DANG-NHAP.md](NGHIEN-CUU-DANG-NHAP.md)** *(`5f77d620` — chẩn đoán 2 lỗi đăng nhập P0)* · **[GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md)** *(`BẢN CHỐT` đặt `UAT-BUG-003`/`005` lên đầu `27f3d655`)* · **[TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md)** *(`3d630949`)* · **[DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md)** · **[MAU-KIEM-NOI-DUNG.md](MAU-KIEM-NOI-DUNG.md)** *(`5ae26b31`)* · **[NGHIEN-CUU-STORE.md](NGHIEN-CUU-STORE.md)** · **[NGHIEN-CUU-NHAP-VAI-GIONG.md](NGHIEN-CUU-NHAP-VAI-GIONG.md)** *(`CHƯA ĐƯỢC DUYỆT`)* · [SO-UAT.md](SO-UAT.md).

> ### Tình trạng thật tại `22:03` — **TÀI LIỆU TAB N ĐÃ ĐÓNG BĂNG (CHỜ HIỆU LỆNH `"ĐẨY"`)**
> 1. **ƯU TIÊN #0 CHẶN LƯỢT 12 (`21:52–21:54 09/12`):** User bắt thật 2 lỗi đăng nhập trên live `a870568` (`UAT-BUG-003` Google quay về không vào tài khoản + `UAT-BUG-005` SMS gửi mã thất bại & báo lỗi sai bản chất) — Tab N đã hoàn tất **[NGHIEN-CUU-DANG-NHAP.md](NGHIEN-CUU-DANG-NHAP.md)** (`5f77d620`) tra tài liệu chính thức Firebase để đội A/B/K + User chốt hướng xử lý.
> 2. **Đường Deploy & Tích hợp 5 tab XANH:** `RUN #48325296452` (`a0a16c7d`) đã XANH + Live PASS + Gương Sync #8 PASS (`6ca67c33`); tích hợp 5 tab: Tab A `530/530` + Lớp 2 `25.029` câu `0` lỗi (`a9fad8a8`), Tab B `58/58` · `189/189` PASS (`b24e094f`), Tab C `10/10` CLI · `33/33` Vitest · `15/15` Whisper (`964c977d`) + vừa xong thêm **`YL-152`** (`f79027c8`, hàng chờ nội dung V1 chỉ còn **4 mã** `YL-015/DT2-036/YL-018/DT2-043`).
> 3. **Đóng băng tài liệu Tab N:** Giữ toàn bộ commit ở local (`3d630949`, `5f77d620` và commit đóng băng này), chờ hiệu lệnh `"đẩy"` duy nhất.

---

## PHẦN 1 — 10 QUYẾT ĐỊNH CỦA USER (CHỦ SẢN PHẨM)

### `Q1` — Phương án đóng gói lên Store & Ngoại lệ ngân sách 0 đồng (`D-14`)
- **Vấn đề:** Công cụ đóng gói đều \$0, nhưng phí tài khoản Store bắt buộc trả tiền (Google Play \$25 một lần; Apple Developer \$99/năm + macOS build). *(Xem nghiên cứu tổng kết 0 đồng vs tốn phí tại **[NGHIEN-CUU-STORE.md](NGHIEN-CUU-STORE.md)** `4fc35c33` và SPEC thi công tại [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md).)*
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A (`PA-0` — \$0 tuyệt đối):** Chỉ ra mắt Web / PWA `https://yubao.online`. *Hệ quả:* Giữ 100% `D-14`, ra mắt ngay sau UAT máy thật; không lên Google Play / App Store.
  - `[ ]` **B (`PA-1` — \$25 một lần):** Ra mắt Web/PWA → đóng gói **Android TWA qua PWABuilder** lên Google Play (`SPEC-DONG-GOI-STORE.md`); iOS dùng PWA Add-to-Home-Screen. *Hệ quả:* ~2–3 ngày kỹ thuật (+ 14 ngày Closed Testing 12 tester nếu tài khoản cá nhân mới), `.aab` ~3 MB, tự cập nhật theo web.
  - `[ ]` **C (`PA-2` — \$25 + \$99/năm + máy Mac):** Làm **Capacitor** cho cả Google Play và Apple App Store. *Hệ quả:* Phủ cả 2 store; tốn 2–4 tuần kỹ thuật, tách 183 MB audio, đáp ứng Apple Guideline 4.2 & 4.8.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B (`PA-1`)** theo lộ trình 3 chặng (Web/PWA xanh trước → Google Play TWA → chỉ mở Capacitor iOS khi có tập người dùng thật).

---

### `Q2` — Đối tượng tuổi trên Store (`Families Policy / Kids` vs `General Audience`)
- **Vấn đề:** App có sẵn chế độ trẻ em `4–6` & `7–11` (`YL-140`, 0 ads/tracker). Cần chốt khai báo mục tiêu `< 13` tuổi trên Store Console hay không.
- **Các lựa chọn:** `[ ]` **A** Tham gia Families Policy / Kids Category (duyệt gắt hơn, nên đi kèm `Q3 = B`) · `[ ]` **B** General Audience (vẫn giữ chế độ trẻ em & Cổng phụ huynh bên trong app, dễ duyệt vòng 1 hơn).
- **Đề xuất của Tab N:** Chọn **A** nếu đồng thời chọn `Q3 = B`; ngược lại chọn **B** cho lần nộp đầu.

---

### `Q3` — Có giữ đăng nhập SMS OTP (Firebase Phone Auth) trên V1 & Store không? *(CẬP NHẬT KHẨN `UAT-BUG-005` — [NGHIEN-CUU-DANG-NHAP.md](NGHIEN-CUU-DANG-NHAP.md) `5f77d620`)*
- **Vấn đề (theo tài liệu chính thức Firebase từ 09/2024):** **Gói Spark (`\$0`) KHÔNG CÒN HỖ TRỢ gửi SMS thật**; muốn gửi SMS thật tới số ngoài danh sách test **BẮT BUỘC nâng cấp gói Blaze** (gắn thẻ Google Cloud Billing, chỉ miễn phí `10 SMS/ngày`, từ SMS #11 tính cước nhà mạng VN `+84` + rủi ro SMS Pumping nếu không khoá SMS Region Policy `+84`). Ngoài ra SMS OTP kéo thêm `Phone number` + `reCAPTCHA` vào tờ khai Data Safety Store và có thể yêu cầu mở thêm `reCAPTCHA Enterprise API` trên Browser API key (`YL-134`).
- **Các lựa chọn:**
  - `[ ]` **A (Phá ngoại lệ `D-14` — Có phí):** Nâng Firebase lên **Blaze**, bật Phone Auth + khoá **SMS Region Policy chỉ `+84`** + đặt Budget Alert + mở `reCAPTCHA Enterprise API` nếu cần, giữ cả Google + SMS + Email.
  - `[ ]` **B (Giữ 100% `\$0` `D-14` — Khuyến nghị mạnh):** **Ẩn tab SMS OTP trên V1 & Store** (chỉ giữ Khách + Google + Email; bỏ sạch `Phone number` & `reCAPTCHA`, 0 rủi ro nổ hoá đơn SMS Pumping, giải quyết dứt điểm `UAT-BUG-005` ở \$0).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** (nếu bắt buộc giữ SMS thật ở V1 thì User cần duyệt ngoại lệ `D-14` nâng Blaze trước).

---

### `Q4` — Apple Guideline 4.8 (*Sign in with Apple*) *(chỉ áp dụng nếu chọn `PA-2`)*
- **Vấn đề:** Apple cấm app iOS có Google Sign-In mà không có Sign in with Apple ngang hàng.
- **Các lựa chọn:** `[ ]` **A** Tích hợp thêm Sign in with Apple · `[ ]` **B** Ẩn Google Sign-In trong vỏ iOS (chỉ giữ Khách + Email).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** cho bản iOS đầu tiên nếu mở `PA-2`.

---

### `Q5` — Hoàn thiện 5 mục pháp lý & vận hành ngoài code (~15 phút, \$0)
- **Vấn đề:** Cần User xác nhận trực tiếp:
  1. Hộp thư `privacy@yubao.online` (`privacyConsent.ts:18` & `public/privacy/index.html`) hoạt động thật và tên chủ thể pháp lý trên `/privacy` đã đúng.
  2. Trên **Google Cloud Console & Firebase Console**:
     - **ĐÃ XONG (`YL-134` — Gaia thao tác tối 09/12):** Browser API key nay đã đủ **4 HTTP Referrer** (`https://yubao.online/*`, `https://www.yubao.online/*`, `https://baobao-b23ad.firebaseapp.com/*`, `https://yubao-lang-mirror.pages.dev/*` — mở từ 2 lên 4 vì khoá 2 referrer làm luồng đăng nhập Google bị `HTTP 403` — `SO-UAT.md` `UAT-BUG-003` / ghi nhận Gaia `UAT-BUG-004`), **phần giới hạn 3 API giữ nguyên**; Firebase Console *Authorized domains* & Google provider đã xác nhận đúng hết.
     - **Còn lại (cho hồ sơ nộp Store):** Ghi lại vùng Firestore và tạo 1 tài khoản email demo không bật 2FA cho reviewer.
  3. Trên **`inet.vn`**: xác nhận bật **Auto-Renew** tên miền `yubao.online` (hạn `30/11/2027`).
  4. Trên **GitHub Repo Secrets**: quyết định gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` để CI tự đồng bộ gương mỗi lần deploy *(lưu ý từ diễn tập khô `52a58d3b`: token này chỉ có quyền Pages, an toàn theo nguyên tắc đặc quyền tối thiểu)*.
  5. Chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) (**19 kịch bản**) trên 1 iPhone thật + 1 Android thật.
- **Đề xuất của Tab N:** Hoàn tất đủ 5 mục trước khi bấm nút nộp Store.

---

### `Q6` — Nghĩa vụ lập hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP)
- **Các lựa chọn:** `[ ]` **A** Chạy kín Chế độ Khách trong lúc chuẩn bị hồ sơ · `[ ]` **B** Công bố công khai có bật Firebase đồng thời lập & nộp hồ sơ DPIA/A05 đúng hạn 60 ngày (dùng nền `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** ngay khi mở công khai rộng rãi có đăng nhập Firebase.

---

### `Q11` — Chốt 1 run CI cuối sau hiệu lệnh `"đẩy"` đóng băng *(đường deploy đã thông xanh từ `a0a16c7d`)*
- **Hiện trạng Deploy thực tế (`21:46`):** Đường deploy **ĐÃ THÔNG XANH TOÀN TUYẾN** tại `RUN #48325296452` (`a0a16c7d` — Live PASS 100% + Gương Sync #8 PASS `0` sai lệch + đã vá `cancel-in-progress: false` & flake D8 tại `6ca67c33`). Toàn bộ 5 tab đã hoàn tất tích hợp (`529/529` PASS) và đóng băng tài liệu trước kỳ đẩy cuối gồm `0fb8a547` (`YL-151`), `01c4caac` (`MỚI-12B-SVC`), `6ca67c33` và `090c54e6` + commit đóng băng này.
- **Các lựa chọn:**
  - `[ ]` **A (Theo đúng nhịp đóng băng):** Khi có hiệu lệnh `"đẩy"` duy nhất → đẩy bản đóng băng cuối lên `origin/main`, không commit thêm cho tới khi run CI cuối xanh trọn vẹn → Tab K xác nhận `verify-live-deploy` (`P0-3`) khớp `<CÂY_CUỐI>` và đóng `P0-1..P0-4`.
  - `[ ]` **B:** Chờ Gaia chốt PA1/PA2 cho mặt UI `MỚI-12D` (`ProfileScreen.ts`) rồi đẩy thêm 1 nhịp nhỏ sau khi run hiện tại đã xanh.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (tuân thủ nghiêm kỷ luật đóng băng, tuyệt đối không push chồng khi run đang chạy).

---

### `Q12` — Chiến lược tránh chạm trần `20.000` tệp Cloudflare Pages Free (đang ở ~`19.581 / 20.000`)
- **Vấn đề:** Sau khi thêm 4 file WOFF2 của `YL-111` (và gỡ `@fontsource/noto-sans-sc` nặng hàng chục file!), kho bản build vẫn rất gần trần `20.000` tệp của gói Free (dư ~`415–430` tệp).
- **Các lựa chọn:** `[ ]` **A** Khoá kỷ luật `< 19.900` tệp cho trọn V1 (ghi đè đúng tên file cũ khi sửa nội dung/audio) · `[ ]` **B** Tách `public/audio/` sang Cloudflare R2 (`docs/ops/CDN-FAILOVER-PROPOSAL.md`) trước đợt mở rộng nội dung lớn kế tiếp.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** cho V1 và **Lựa chọn B** khi mở rộng nội dung V2.

---

### `Q13` — Có triển khai tính năng **"Nhập vai bằng giọng thật"** (ngân sách 0 đồng) không? *([NGHIEN-CUU-NHAP-VAI-GIONG.md](NGHIEN-CUU-NHAP-VAI-GIONG.md), `38976e38` — `CHƯA ĐƯỢC DUYỆT`)*
- **Vấn đề:** Hiện 119 kịch bản (`294` lượt nhập vai ZH/EN/JA) ở `RadioScreen.ts` & `LangRadioScreen.ts` mới chỉ bấm chọn 1/3 thẻ đáp án. Nghiên cứu tại [NGHIEN-CUU-NHAP-VAI-GIONG.md](NGHIEN-CUU-NHAP-VAI-GIONG.md) đối chiếu 3 phương án 0 đồng (`D-14`) trên ràng buộc `D-07` (cấm ASR chấm thanh), `D-13` (không tải giọng lên server), `YL-140/141` (trẻ em/COPPA/NĐ 13) và giới hạn thực tế của Web Speech API theo trình duyệt & 3 ngôn ngữ.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A (`PA-A` — Ghi âm cục bộ + Nghe lại đối chiếu mẫu, 0 ASR):** Hoạt động offline & mọi trình duyệt có mic, an toàn tuyệt đối cho cả trẻ em `4–11` & Store, ~1–2 ngày (làm **sau** Lượt 12 & **sau** UAT mic iPhone thật `YL-012`).
  - `[ ]` **B (`PA-C` — Lai 2 chặng):** Chặng 1 làm `PA-A` trước; Chặng 2 chỉ thêm dòng phụ *"Máy nghe được"* tự nguyện cho người lớn (`adult`) có mạng & qua `VoiceConsentModal`.
  - `[ ]` **C (`PA-B` — Web Speech API chấm trực tiếp):** *Không khuyến nghị* — rủi ro cao vỡ Safari iOS PWA / Firefox, phạt oan JA/EN, đụng vùng trẻ em & Store.
  - `[ ]` **D (Hoãn hẳn sang V2):** Giữ nguyên nhập vai chọn thẻ cho trọn V1.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B (làm Chặng 1 `PA-A` trước)** hoặc **Lựa chọn D (hoãn V2)**; không chèn vào Lượt 12.

---

### `Q14` — Chọn cách khắc phục tận gốc Google Sign-In (`UAT-BUG-003`) ở ngân sách 0 đồng *([NGHIEN-CUU-DANG-NHAP.md](NGHIEN-CUU-DANG-NHAP.md), `5f77d620`)*
- **Vấn đề:** Do Chrome 115+ / Safari 16.1+ / Firefox 109+ bật **Third-Party Storage Partitioning**, luồng `signInWithRedirect()` giữa `yubao.online` và `baobao-b23ad.firebaseapp.com` (khác miền gốc) làm `getRedirectResult()` trả `null` khi quay về.
- **Các lựa chọn (đều `\$0` trên GitHub Pages + Cloudflare):**
  - `[ ]` **A (`A1` ngắn hạn + `A2` tận gốc — Cloudflare Worker proxy `/__/auth/*`):** Vá ngay bằng `signInWithPopup` đồng bộ trong click (`A1`), đồng thời chuyển DNS `yubao.online` từ `inet.vn` qua **Cloudflare Free** + gắn 1 Worker proxy `/__/auth/*` & đặt `VITE_FIREBASE_AUTH_DOMAIN=yubao.online` (`A2`, miễn phí 100k req/ngày, chạy mượt 100% cả iOS PWA Standalone).
  - `[ ]` **B (`A1` ngắn hạn + `A3` tận gốc — Google Identity Services `signInWithCredential`):** Giữ nguyên DNS `inet.vn`, mở CSP `https://accounts.google.com` & nạp `VITE_GOOGLE_OAUTH_CLIENT_ID` để lấy thẳng `id_token` trên `yubao.online` (0 dính Storage Partitioning).
  - `[ ]` **C (Chỉ làm `A1` `signInWithPopup`):** Nhanh nhất (~0,5 ngày, `\$0`), chạy tốt trên Chrome/Safari thường, nhưng iOS PWA Standalone / In-App Browser vẫn có thể gặp `popup-blocked`.
- **Đề xuất của Tab N:** Làm ngay **`A1`** để mở khoá nhanh, rồi chốt **`A2`** (nếu sẵn sàng chuyển DNS sang Cloudflare Free) hoặc **`A3`** (nếu muốn giữ nguyên DNS `inet.vn`).

---

## PHẦN 2 — QUYẾT ĐỊNH CỦA GAIA CHO LƯỢT 12 & SỔ CÁI

### `Q7` — `YL-011` *(ĐÃ GIẢI QUYẾT — sẵn sàng đóng ở Lượt 12)*
- **Kết quả:** Tại Lượt 11 (`f33e52b4`), Gaia đã chốt rõ phương án: cho phép giữ `buyStreakFreezeWithGems` trong `srsEngine.ts` (tương thích `DT2-071`), chỉ cần gỡ nút/handler mua freeze trên `AppShell.ts` và câu rủ mua ở `streakDisplayService.ts:87`. **Tab B đã hoàn tất ở `a028abc3`** (`yl011NoPenaltyUi` 4/4 + `wave2Cluster2Economy` 5/5 PASS) → đủ điều kiện đóng ở Lượt 12.

---

### `Q8` — Duyệt đóng gộp / rút **8 mã** đã phủ hoàn toàn hoặc trùng/ô dù trên `BANG-TRANG-THAI.md`
- **Vấn đề:** `DT2-020` đã lật `CHỜ NGHIỆM THU` đóng gộp cùng `YL-111` ở Lượt 11, nên trong **23 mã `CHƯA LÀM`** hiện còn đúng **8 mã** không cần viết code mới:
  - **4 mã đã phủ hoàn toàn:** `YL-097` *(đủ cụm `DT2-024/037/038/041` đã ĐÃ ĐÓNG!)*, `YL-108` *(`DT2-068`+`YL-078`+`YL-119`)*, `YL-129` *(`DT2-004`)*, `YL-138` *(`DT2-007`+`YL-140/141`)*.
  - **4 mã trùng/ô dù:** `YL-019` *(trùng `DT2-036`+`DT2-043`)*, `YL-101` *(gộp `YL-017/015/018`)*, `YL-103` *(trùng `YL-152`)*, `YL-104` *(gộp `DT2-036/043`)*.
- **Các lựa chọn:** `[ ]` **A** Đóng gộp / rút 1 lượt (ghi rõ mã thay thế) · `[ ]` **B** Giữ mở.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q9` — Hồ sơ `RÚT DIỆN HOÃN V2` (3 mã ĐÃ CHỐT bởi Gaia · 2 mã còn chờ chốt)

#### A. ĐÃ CHỐT bởi Gaia (Lượt 11): **`DT2-012`, `YL-144`, `YL-147` — RÚT diện HOÃN V2**

| Mã | Tên ngắn | Quyết định của Gaia | Căn cứ khoá hiện hành trong code | Điều kiện mở lại bắt buộc (sang V2) |
|---|---|---|---|---|
| **`YL-144`** | Module thanh điệu GĐ3 — chấm tự động thanh theo âm tiết từ F0 | **ĐÃ RÚT (HOÃN V2)** | Bị chặn cứng bởi cổng hiệu chuẩn **`D-08`**; cờ **`ENABLE_AUTO_F0_TONE_GRADING = false as const`** & hàm `evaluateD08CalibrationGate()` đang khoá cứng tại `src/config/featureFlags.ts:14-74` (`yl144FeatureFlagGate.test.ts` 2/2 PASS). | Chỉ mở lại khi đạt **đồng thời đủ 4 điều kiện**: (1) Hoàn tất UAT thu âm/F0 trên **iPhone thật** (`YL-012` / `UAT-07`); (2) Có tập hiệu chuẩn **≥ 300 bản thu người học Việt Nam** chấm tay độc lập đạt **`κ ≥ 0,80`**; (3) Kiểm holdout tách người nói (**speaker-disjoint 60/40**) đạt đồng thời 4 ngưỡng `D08_CALIBRATION_THRESHOLDS` (`syllableAccuracy ≥ 85%`, `falseConfidentRate ≤ 8%`, `uncertain ≤ 20%`, cặp `2–3`/`3–2` & nửa thanh 3 `≥ 80%`); (4) Có báo cáo Holdout do **Gaia ký phê duyệt** (`approvedByGaia = true`). |
| **`YL-147`** | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung | **ĐÃ RÚT (HOÃN V2)** | Phụ thuộc cứng vào `YL-144` & cổng `D-08` (`SPEC-BOT-LOI.md` Mục 4 cấm đưa kết luận thanh F0 vào `attemptLog`/`weaknessProfile` khi `ENABLE_AUTO_F0_TONE_GRADING === false` để tránh làm bẩn hồ sơ điểm yếu dài hạn). | Chỉ mở lại **sau khi `YL-144` đã vượt cổng `D-08`, được bật `ENABLE_AUTO_F0_TONE_GRADING = true` và hoạt động ổn định** trên người dùng thật (bao gồm nghiệm thu mic iOS `YL-012`). |
| **`DT2-012`** | Bật lại AI live cho hồ sơ trẻ với bộ lọc an toàn trẻ em riêng | **ĐÃ RÚT (HOÃN V2)** | Ngân sách V1 là 0 đồng (`D-14`) không vận hành hội thoại AI live cho trẻ; `src/services/ageBandPolicy.ts` (`YL-140` `a21a2dcc`) đã khoá cứng **`allowLiveAiConversation = false`** cho mọi nhóm tuổi (`4–6`, `7–11`, `12+`, `adult`) kèm test giữ lỗi xanh. | Chỉ mở lại khi **đồng thời có**: (1) Quyết định thay đổi ngân sách ngoài `D-14` để vận hành AI hội thoại live; (2) Thiết kế & kiểm định xong bộ lọc an toàn trẻ em 2 chiều (input/output moderation) tuân thủ COPPA (`YL-140`) và NĐ 13 (`YL-141`); (3) Cổng đồng ý riêng của phụ huynh (`ParentGate`) cho tính năng AI live. |

#### B. Còn chờ Gaia chốt trong `Q9` (**2 mã**: `YL-031`, `YL-032`)
- **Vấn đề:** `YL-031` (bao phủ HSK ~54%, Stage 4 không phải HSK 4 — luật `D-09`) và `YL-032` (EN không khoá CEFR, JA chia theo quota chủ đề — luật `D-10`) đã được giải quyết về mặt minh bạch nhãn (gỡ 100% nhãn chứng chỉ giả ở `YL-042` & `DT2-073`), chỉ còn vế mở rộng quy mô từ vựng lên chuẩn kỳ thi ngoài phạm vi V1.
- **Các lựa chọn:** `[ ]` **A** Lật `ĐÃ RÚT (HOÃN V2)` kèm điều kiện mở lại khi mở rộng kho từ V2 · `[ ]` **B** Giữ `CHƯA LÀM`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q10` — Mở **8 mã mới** ở Lượt 12 (`MỚI-12A/12B` từ Lượt 11 + `MỚI-12C..12H` từ đợt kiểm lại 09/12)
- **Hiện trạng:** [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) & **`BẢN CHỐT`** [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) (`4d7f2b30`) ghi nhận **7/8 mã mới đã vá xong trọn vẹn** trên cây local (chờ hiệu lệnh `"đẩy"` + `P0-2/P0-3`):
  - **7 mã đã vá xong trọn vẹn:** `MỚI-12A` (`ɒ` + GenAm `1.629` chuỗi IPA, `22807059`+`105a3b93`+`f87a4645`), **`MỚI-12B`** *(UI `be199e8f` 18 chuỗi + tầng dịch vụ **`01c4caac`** 49 chuỗi trên `authService.ts` & `securityGuard.ts`, `moi12bFriendlyUiCopy` `5/5` + `blockKReleaseGates` `6/6` + `webAppSecAttacks` `4/4` PASS!)*, `MỚI-12C` (`4a603a71`+`508eec7e`+`903fa02f`), `MỚI-12E` (`f10d2bf4`+`570c23cd` + quét nhánh `bct`/`nang-cao` `931c774c`), `MỚI-12F`/`D2` (`25177d90`+`c78f3715`+`15979cec`), `MỚI-12G`/`D12` (`709b84e0`), `MỚI-12H` (`7558e567`+`63b6ed49`+`4e2ffd29`). *(Cộng **11/12 mục D**: `D1`, `D2`, `D4` `79bee85d`, `D5`, `D6+D7`, `D8+D9`, `D10`, `D11+D12` đều đã vá xong!)*
  - **1 mã duy nhất còn 1 vế `chưa lên cây`:** **`MỚI-12D`** (Tab A đã xong consumer 0-PII `b54b9f99`+`9b741abd`; **mặt UI `ProfileScreen.ts` của Tab B `chưa lên cây`** chờ Gaia chốt PA1 nối `saveSettings` vs **PA2 ẩn hẳn ở V1 khuyến nghị**).
- **Các lựa chọn:** `[ ]` **A** Mở đủ 8 mã ở Lượt 12 (đóng ngay 7 mã đã vá sau `P0-3`, chốt PA cho `12D`) · `[ ]` **B** Mở 7 mã đã vá, đóng `YL-146` sau khi xong `12D`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (với **`MỚI-12D`** chọn **PA2 — ẩn công tắc ở V1** để sạch tuyệt đối Data Safety Store, hoặc **PA1** nối sang consumer cục bộ `b54b9f99` kèm nhãn trung thực *"chỉ gom cục bộ, 0 gửi mạng"*).

---

## PHẦN 3 — BẢNG PHỤ THUỘC VIỆC CHƯA KHÉP (ĐANG CHỜ AI · CHỜ CÁI GÌ)

| Mục chưa khép | Đang chờ ai? | Chờ chính xác cái gì? |
|---|---|---|
| **Đẩy đợt đóng băng cuối theo hiệu lệnh `"đẩy"` → xác nhận Run CI cuối & Live khớp `<CÂY_CUỐI>`** | **User + Tab K** | `a0a16c7d` đã XANH + LIVE + GƯƠNG Sync #8 (`6ca67c33`); sau hiệu lệnh `"đẩy"` duy nhất cho bản đóng băng cuối (`090c54e6` + đóng băng này), giữ đóng băng không commit thêm cho tới khi run cuối xanh → **Tab K** chạy `verify-live-deploy` (`P0-3`) & chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`. |
| **Chốt PA1/PA2 cho mặt UI `MỚI-12D` (`ProfileScreen.ts`) & điền hash thiếu ở `TAB-B.md`** | **Gaia → Tab B** | **Gaia:** chốt PA1/PA2 cho `MỚI-12D` (`ProfileScreen.ts`, `chưa lên cây`) — riêng `MỚI-12B` đã khép trọn 5/5 tệp (`be199e8f`+`01c4caac`); **Tab B:** bổ sung 8 hash trống ở Mục 1 `TAB-B.md` (gồm `be199e8f`, `01c4caac`) vào đợt sau kỳ đóng băng. *(Sổ Tab C đã điền đủ hash dòng 30/31/55/56 và gộp Mục 3 Audio ở `c580cfd5`.)* |
| **Kiểm lại 4 mục UAT trên điện thoại thật (`UAT-BUG-001..004` — cả 4 đã lên live `a0a16c7d`!)** | **User** | Cả 4 mục (`1A` đăng nhập Google, `2A` Pinyin, `2C` `谁`, `2B/3B/4B` `listen-tap` + `D4` micro) đã có trên live `https://yubao.online` (`a0a16c7d`) → kiểm trực tiếp theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md). |
| **Nạp 2 tệp nguồn `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) & `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp (`chưa lên cây`) vào `docs/audit/` (hoặc dán nội dung vào chat) để đối chiếu nốt **`D3`** không sót mục nào. |
| **Chốt lộ trình Store, 5 mục pháp lý (`Q1–Q6`) & "Nhập vai bằng giọng thật" (`Q13`)** | **User** | Đọc [NGHIEN-CUU-STORE.md](NGHIEN-CUU-STORE.md) (`4fc35c33`) & [NGHIEN-CUU-NHAP-VAI-GIONG.md](NGHIEN-CUU-NHAP-VAI-GIONG.md) (`38976e38`, `CHƯA ĐƯỢC DUYỆT`), tick chọn `Q1–Q6` & `Q13`, xác nhận hộp thư `privacy@yubao.online`, vùng Firestore, tài khoản demo 0-2FA, chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md). |
| **Nghiệm thu Lượt 12 & Khởi động Vòng kiểm nội dung 4 mảng hậu Lượt 12** | **Gaia** | (1) Chạy Lượt 12 theo **`BẢN CHỐT ĐÃ ĐÓNG BĂNG`** [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) (`090c54e6`) & [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) (`090c54e6`) — **12/13 mã giữ chờ + 7/8 mã mới + 7 mã nội dung Tab C** đã đủ điều kiện khép; (2) Mở vòng kiểm nội dung 4 mảng theo **[DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md)** (`4fe52adf`) và chấm thẳng vào bộ mẫu ngẫu nhiên cố định seed **[MAU-KIEM-NOI-DUNG.md](MAU-KIEM-NOI-DUNG.md)** (`5ae26b31`, **744 mục**: `360` nghĩa từ + `240` ví dụ + `24` bài đọc/thoại + `120` đáp án bài tập)! |
