# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~21:25, sau khi **Tab B hoàn tất `D11+D12`/`MỚI-12G` `709b84e0` + `MỚI-12H` `4e2ffd29` + `c78f3715`**, **Tab K vá dứt Bước `#18` & chẩn đoán 3 run đỏ `15979cec` (`3/3` lượt `16/16` PASS)**, **Tab A xác nhận `0` lỗi Tab A `20bad7c4` + dụng cụ xuất `3.090` bài tập `4065954c`**, **Tab C xong kiểm giá trị 100 EN/100 JA `28da12c8` + gói nghiệm thu `a76f388c`**, và Tab N cập nhật [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) `3b6b2b38` + bổ sung Phần 0 điều kiện tiên quyết deploy vào [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) `09b336ab`).
- **Hồ sơ hỗ trợ Gaia Lượt 12, Hậu Lượt 12 & User UAT:** **[TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md)** · **[GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md)** *(có Phần 0 `P0-1..P0-4` kiểm đường deploy)* · **[DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md)** · **[NGHIEN-CUU-STORE.md](NGHIEN-CUU-STORE.md)** · [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) · [SO-UAT.md](SO-UAT.md).

> ### Tình trạng thật tại `21:25` (chỉ ghi việc đã xảy ra — tách rõ Local vs `origin/main` vs Live)
> 1. **Trên `origin/main` (`570c23cd`):** đường deploy CI vẫn **đang ĐỎ 3 run liên tiếp** (`#48319211099`, `#48319842047`, `#48320518420` cùng 1 nguyên nhân Bước `#17` Test 7 `MỚI-12G`/`D12`). **Live `https://yubao.online` vẫn ở `a870568`**; gương ở **Sync #7 (`770696d`)**.
> 2. **Trên cây local `main` (`HEAD = 09b336ab`, đi trước `origin/main` 15 commit):** cả 2 điểm chặn CI **ĐÃ ĐƯỢC VÁ XONG TẠI LOCAL** (`709b84e0` Tab B + `15979cec` Tab K → chạy `3/3` lượt `16/16` PASS, `qa:engine-probe` `25/25` PASS, `18/18` bộ DOM Tab B `60/60` PASS, `tsc=0`, `prereq:check` PASS). **CHƯA có run CI xanh thật trên mạng vì các commit này chưa Push lên `origin/main`!**
> 3. **Browser API key (`YL-134`) ĐÃ XONG 4 REFERRER (`HTTP 200 OK`):** bản redirect `42a845c7` đã có sẵn trong live `a870568` → `UAT-BUG-003` đang **`CHỜ USER KIỂM LẠI TRÊN MÁY THẬT`**.

---

## PHẦN 1 — 8 QUYẾT ĐỊNH CỦA USER (CHỦ SẢN PHẨM)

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

### `Q3` — Có giữ đăng nhập SMS OTP (Google reCAPTCHA) trên bản nộp Store không?
- **Vấn đề:** SMS OTP (`authService.ts:1076-1132`) kéo thêm `Phone number` + `Google reCAPTCHA` vào Data Safety và chịu hạn mức SMS Firebase.
- **Các lựa chọn:** `[ ]` **A** Giữ cả 3 (Google + SMS + Email) · `[ ]` **B** Ẩn tab SMS OTP trên bản Store (chỉ giữ Khách + Google + Email, bỏ sạch `Phone number` & `reCAPTCHA`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B**.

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

### `Q11` — Mở khoá Điều kiện tiên quyết `P0-1 → P0-4` (Push origin kích hoạt Run CI xanh thật trên `CÂY CUỐI LƯỢT 12`)
- **Hiện trạng Deploy thực tế (`21:25`):** Live chính đang giữ an toàn ở **`a870568`**. Cả 2 điểm chặn CI gây 3 run đỏ trước đó (`709b84e0` Bước `#17` + `15979cec` Bước `#18`) **đã được vá xong tại local (`3/3` lượt `16/16` PASS)** nhưng **chưa đẩy lên `origin/main` (`570c23cd`)**. Theo Phần 0 của [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md), Lượt 12 chỉ được đóng khi đạt đủ 4 cổng cứng `P0-1` (Push sạch) → `P0-2` (Run CI xanh thật) → `P0-3` (Live khớp SHA) → `P0-4` (Gương Sync #8 khớp Live).
- **Các lựa chọn:**
  - `[ ]` **A (Khuyến nghị ngay):** User bấm **Push origin** ngay bây giờ để đẩy cụm 15+ commit mở khoá (`709b84e0` + `15979cec` + `4e2ffd29` + `c78f3715` + `28da12c8` + `4065954c`) lên `origin/main` → Tab K trực lấy Run CI xanh thật, xác minh `verify-live-deploy`, đồng bộ gương Sync #8 và chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`.
  - `[ ]` **B:** Chờ Tab B làm thêm mặt UI `MỚI-12D` (`ProfileScreen.ts`) sau khi Gaia chốt PA1/PA2 rồi mới bấm Push 1 lần.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A ngay bây giờ** để mở khoá ngay đường deploy xanh (`P0-1..P0-4`) đưa trọn đợt sửa D (`D1–D12`, `listen-tap`, `MỚI-12H`) lên live cho Gaia & User kiểm chứng!

---

### `Q12` — Chiến lược tránh chạm trần `20.000` tệp Cloudflare Pages Free (đang ở ~`19.581 / 20.000`)
- **Vấn đề:** Sau khi thêm 4 file WOFF2 của `YL-111` (và gỡ `@fontsource/noto-sans-sc` nặng hàng chục file!), kho bản build vẫn rất gần trần `20.000` tệp của gói Free (dư ~`415–430` tệp).
- **Các lựa chọn:** `[ ]` **A** Khoá kỷ luật `< 19.900` tệp cho trọn V1 (ghi đè đúng tên file cũ khi sửa nội dung/audio) · `[ ]` **B** Tách `public/audio/` sang Cloudflare R2 (`docs/ops/CDN-FAILOVER-PROPOSAL.md`) trước đợt mở rộng nội dung lớn kế tiếp.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** cho V1 và **Lựa chọn B** khi mở rộng nội dung V2.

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
- **Hiện trạng:** [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) (`3b6b2b38`) & [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) (`09b336ab`) ghi nhận **6/8 mã mới đã vá xong trên cây local** (chờ `P0-1..P0-4`):
  - **6 mã đã có commit vá xong (mở & đóng sau khi `P0-2/P0-3` xanh):** `MỚI-12A` (`ɒ`, Tab A `22807059`+`105a3b93`), `MỚI-12C` (`4a603a71`+`508eec7e`+`903fa02f`), `MỚI-12E` (`f10d2bf4`+`570c23cd` — đã sửa thêm 38 ví dụ chưa căn), `MỚI-12F`/`D2` (`25177d90`+`c78f3715`+`15979cec`), **`MỚI-12G`/`D12`** (`709b84e0`), **`MỚI-12H`** (`7558e567`+`63b6ed49`+`4e2ffd29`). *(Cộng `D1` `ef2280d1`, `D5` `614f3a95`, `D6+D7` `173c7332`, `D8+D9` `eb7623c7`, `D10` `03c6f497`, `D11` `709b84e0` đều đã vá xong!)*
  - **2 mã còn phần `chưa lên cây`:** (1) **`MỚI-12D`** (Tab A đã xong consumer 0-PII `b54b9f99`+`9b741abd`; **mặt UI `ProfileScreen.ts` của Tab B `chưa lên cây`** chờ Gaia chốt PA1 nối `saveSettings` với nhãn *"chỉ gom cục bộ, 0 gửi mạng"* vs **PA2 ẩn hẳn nút ở V1 khuyến nghị cho Store**); (2) **`MỚI-12B`** (~52 văn hành chính, Tab A+B+K, P2, **`chưa lên cây`** chờ Gaia mở mã).
- **Các lựa chọn:** `[ ]` **A** Mở đủ 8 mã ở Lượt 12 (đóng ngay 6 mã đã vá sau `P0-3`, chốt PA cho `12D`, xếp P2 `12B`) · `[ ]` **B** Mở 7 mã P0/P1, hoãn `MỚI-12B` sau ra mắt V1.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (với **`MỚI-12D`** chọn **PA2 — ẩn công tắc ở V1** để sạch tuyệt đối Data Safety Store, hoặc **PA1** nối sang consumer cục bộ `b54b9f99` kèm nhãn trung thực *"chỉ gom cục bộ, 0 gửi mạng"*).

---

## PHẦN 3 — BẢNG PHỤ THUỘC VIỆC CHƯA KHÉP (ĐANG CHỜ AI · CHỜ CÁI GÌ)

| Mục chưa khép | Đang chờ ai? | Chờ chính xác cái gì? |
|---|---|---|
| **Điều kiện tiên quyết `P0-1 → P0-4` (Push → CI xanh thật → Live & Gương Sync #8 khớp `<CÂY_CUỐI>`)** | **User + Tab K** | **User:** bấm **Push origin** đẩy cụm commit mở khoá (`709b84e0` + `15979cec` + `4e2ffd29` + `c78f3715` + `28da12c8` + `4065954c`) lên `origin/main`; **Tab K:** xác nhận Run CI xanh thật, chạy `verify-live-deploy` (`P0-3`), đồng bộ gương Sync #8 (`P0-4`) và chốt `"CÂY CUỐI LƯỢT 12 = <hash>"`. |
| **Chốt PA1/PA2 cho mặt UI `MỚI-12D` (`ProfileScreen.ts`) & điền hash thiếu trong sổ** | **Gaia → Tab B + Tab C** | **Gaia:** chốt PA1 hay PA2 cho mặt UI `MỚI-12D` (`chưa lên cây`) để **Tab B** xử lý `ProfileScreen.ts`; **Tab B:** điền nốt 7 hash trống ở Bảng 1 `TAB-B.md`; **Tab C:** điền `985ad181` & `a76f388c` vào dòng 13 & 41 `TAB-C.md`. |
| **Kiểm lại trên điện thoại thật (`UAT-BUG-001/002/003` ngay; `UAT-BUG-004` + đợt D sau `P0-3`)** | **User** | Kiểm ngay `1A` (đăng nhập Google), `2A` (Pinyin), `2C` (`谁`) trên live `a870568`; ngay sau khi `P0-3` xanh kiểm tiếp `listen-tap` (`2B`/`3B`/`4B`) theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md). |
| **Nạp 2 tệp nguồn `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) & `RECHECK-2026-12-09.md`** | **User / Gaia** | Đặt 2 tệp (`chưa lên cây`) vào `docs/audit/` (hoặc dán nội dung vào chat) nếu muốn Tab N đối chiếu nốt `D3`/`D4` không sót mục nào. |
| **Chốt lộ trình Store & 5 mục pháp lý (`Q1–Q6`)** | **User** | Đọc [NGHIEN-CUU-STORE.md](NGHIEN-CUU-STORE.md) (`4fc35c33`), tick chọn `Q1–Q6`, xác nhận hộp thư `privacy@yubao.online`, vùng Firestore, tài khoản demo 0-2FA, chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) và xuất ảnh Store nếu chọn lên Store. |
| **Nghiệm thu Lượt 12 & Khởi động Vòng kiểm nội dung 4 mảng hậu Lượt 12** | **Gaia** | (1) Sau khi `P0-1..P0-4` PASS, chạy Lượt 12 theo [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) (`3b6b2b38`) & [GOI-CHOT-LUOT-12.md](GOI-CHOT-LUOT-12.md) (`09b336ab`); (2) Mở vòng kiểm nội dung hệ thống 4 mảng `(a)/(b)/(c)/(d)` theo **[DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md)** (`4fe52adf`, đã có sẵn bộ xuất `3.090` bài tập `4065954c` của Tab A!). |
