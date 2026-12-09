# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~20:40, sau khi **Tab K mở khoá CI Bước 16 ở `0d01700f`** + đo ra HTTP 403 Referrer GCP, **Tab C xong `YL-154(c)` 8.161 peaks `2f294fb7`** & kiểm 200 mẫu vòng 2 `9f91e3ed`, **Tab B nối xong `YL-143` `6d739b97`** & gia cố Email/SMS `55452cd1`, và bổ sung **`UAT-BUG-004`** `listen-tap` `bdfa2763`; trạng thái Tab N ghi tại [trang-thai/TAB-N.md](trang-thai/TAB-N.md)).
- **Hồ sơ hỗ trợ Gaia Lượt 12 & User UAT:** [LUOT-12-PHAM-VI.md](LUOT-12-PHAM-VI.md) · [TRINH-TU-NGHIEM-THU-LUOT-12.md](TRINH-TU-NGHIEM-THU-LUOT-12.md) · [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) *(tách riêng Trung/Anh/Nhật)* · [SO-UAT.md](SO-UAT.md).

> ### Đã chốt / Gỡ khỏi danh sách treo (Cập nhật `b3457a8a`)
> 1. **CI Bước 16 ĐÃ MỞ KHOÁ (`0d01700f` — Tab K):** đã đồng bộ `content/prereq-map.json` (`7aae380b8d5a30fd`) và cắm `npm run prereq:check` ngay đầu `deploy-pages.yml` → **0 điểm chặn CI trên cây local!**
> 2. **`YL-154(c)` & `YL-143` (code) & Kiểm 200 mẫu vòng 2 — ĐÃ XONG:** Tab C xong 8.161/8.161 peaks (`2f294fb7`) & 200 mẫu vòng 2 100% PASS (`9f91e3ed`); Tab B nối xong manifest F0 thật cho `YL-143` (`6d739b97`) & gia cố Email/SMS (`55452cd1`).
> 3. **Chốt đủ 2 gốc của đăng nhập Google (`UAT-BUG-003`):** Firebase Console **ĐÚNG HẾT** (`yubao.online` đã có trong Authorized domains, Google `Enabled`); bản app redirect `42a845c7` đã sẵn sàng deploy; **và Tab K phát hiện thêm gốc HTTP 403 trên Google Cloud API key Referrer** (`baobao-b23ad.firebaseapp.com/*` bị 403 — xem hành động 1 phút ở `Q5` mục 2 bên dưới!).

---

## PHẦN 1 — 8 QUYẾT ĐỊNH CỦA USER (CHỦ SẢN PHẨM)

### `Q1` — Phương án đóng gói lên Store & Ngoại lệ ngân sách 0 đồng (`D-14`)
- **Vấn đề:** Công cụ đóng gói đều \$0, nhưng phí tài khoản Store bắt buộc trả tiền (Google Play \$25 một lần; Apple Developer \$99/năm + macOS build). *(Đã có SPEC thi công hoàn chỉnh tại [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md) và bảng đối chiếu Đạt/Thiếu chi tiết tại [BAO-CAO-CONG-PHIEN.md](BAO-CAO-CONG-PHIEN.md) Mục 3.)*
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
     - **ƯU TIÊN NGAY (`UAT-BUG-003` — đo tại `0d01700f`):** mở **Google Cloud Console → APIs & Services → Credentials → Browser API key → Website restrictions (HTTP Referrers)**, thêm **`https://baobao-b23ad.firebaseapp.com/*`** *(bắt buộc cho cả popup lẫn redirect `42a845c7` — hiện đang bị `HTTP 403`!)* và **`https://yubao-lang-mirror.pages.dev/*`** bên cạnh `https://yubao.online/*`. *(Firebase Console Authorized domains & Google provider đã xác nhận đúng hết tối 09/12!)*
     - Ghi lại vùng Firestore và tạo 1 tài khoản email demo không bật 2FA cho reviewer.
  3. Trên **`inet.vn`**: xác nhận bật **Auto-Renew** tên miền `yubao.online` (hạn `30/11/2027`).
  4. Trên **GitHub Repo Secrets**: quyết định gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` để CI tự đồng bộ gương mỗi lần deploy *(lưu ý từ diễn tập khô `52a58d3b`: token này chỉ có quyền Pages, an toàn theo nguyên tắc đặc quyền tối thiểu)*.
  5. Chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) (**19 kịch bản**) trên 1 iPhone thật + 1 Android thật.
- **Đề xuất của Tab N:** Hoàn tất đủ 5 mục trước khi bấm nút nộp Store.

---

### `Q6` — Nghĩa vụ lập hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP)
- **Các lựa chọn:** `[ ]` **A** Chạy kín Chế độ Khách trong lúc chuẩn bị hồ sơ · `[ ]` **B** Công bố công khai có bật Firebase đồng thời lập & nộp hồ sơ DPIA/A05 đúng hạn 60 ngày (dùng nền `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** ngay khi mở công khai rộng rãi có đăng nhập Firebase.

---

### `Q11` — Nhịp `Push origin` đưa trọn gói mới (`0d01700f` + `42a845c7` + `fad81a03` + `6d739b97` + `2f294fb7`) lên live
- **Hiện trạng Deploy thực tế (`20:40`):** **Tab K đã mở khoá xong CI Bước 16 ở `0d01700f`** (`prereq-map.json` đồng bộ `7aae380b8d5a30fd` + cắm `prereq:check` sớm). Trên cây local chỉ còn `UAT-BUG-004` (`listen-tap` nút Phiên âm vô hiệu) đang giao Tab B sửa + Tab K dựng cổng.
- **Các lựa chọn:**
  - `[ ]` **A (Khuyến nghị):** Bấm **Push origin ngay** (sau khi User thêm 2 HTTP Referrer ở `Q5` mục 2) để CI chạy xanh đưa `42a845c7` (Google redirect) + `fad81a03` (`谁` + 58 ca đa âm) + `6d739b97` (`YL-143`) + `2f294fb7` (`YL-154(c)`) lên `yubao.online` → chạy [TRINH-TU-NGHIEM-THU-LUOT-12.md](TRINH-TU-NGHIEM-THU-LUOT-12.md); bản vá `UAT-BUG-004` đẩy nối tiếp ngay khi Tab B+K xong.
  - `[ ]` **B:** Chờ Tab B vá xong `UAT-BUG-004` (`listen-tap`) + Tab K dựng cổng rồi bấm Push chung 1 lần.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** nếu Tab B báo xong `listen-tap` trong 10 phút tới (tránh phải test 2 vòng trên điện thoại); ngược lại chọn **A** để kiểm ngay Google redirect & `谁`!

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

### `Q10` — Mở 2 mã mới Lượt 12 *(vế nâng `SW v4` & `DT2-016` ĐÃ XONG 100% ở `e4ed1f8b` & `8408bca0`!)*
- **Hiện trạng:** Vế nâng `SW_AUDIO_CACHE_NAME v3 → v4` đã hoàn tất (`e4ed1f8b`), `DT2-016` `二 w-093` đã commit (`8408bca0`), và `MỚI-12A` (3 token `ɒ`) đã được Tab A vá sẵn kèm cổng (`22807059`). Chỉ còn Gaia duyệt mở 2 mã mới trong [HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md) ở Lượt 12 (đóng ngay `MỚI-12A`, mở thi công `MỚI-12B` phối hợp Tab A+B+K).
- **Các lựa chọn:** `[ ]` **A** Mở đủ 2 mã ở Lượt 12 (`MỚI-12A` đóng ngay theo `22807059`, `MỚI-12B` giao A+B+K) · `[ ]` **B** Chỉ mở `MỚI-12A`, hoãn `MỚI-12B` sau ra mắt V1.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (`MỚI-12A` đã xong, còn `MỚI-12B` xếp P2 không chặn ra mắt V1).

---

## PHẦN 3 — BẢNG PHỤ THUỘC VIỆC CHƯA KHÉP (ĐANG CHỜ AI · CHỜ CÁI GÌ)

| Mục chưa khép | Đang chờ ai? | Chờ chính xác cái gì? |
|---|---|---|
| **Vá lỗi máy thật `UAT-BUG-004` (`listen-tap` nút Phiên âm/IPA vô hiệu)** | **Tab B + Tab K** | **Tab B:** sửa `LangLessonScreen.ts:1602–1645, 1717–1718` (và rà `DuoLessonScreen.ts`) để nút Phiên âm/IPA có hiệu lực thật trong `listen-tap`; **Tab K:** dựng cổng kiểm tự động mọi nút gạt trên mọi dạng bài của cả 3 ngôn ngữ ZH/EN/JA. |
| **Thêm HTTP Referrer GCP + Push deploy bản redirect `42a845c7` & UAT 3 ngôn ngữ** | **User + Tab K** | **User:** thêm `https://baobao-b23ad.firebaseapp.com/*` & `https://yubao-lang-mirror.pages.dev/*` vào Browser API key trên Google Cloud Console (`0d01700f`), bấm **Push origin** (CI Bước 16 đã mở khoá ở `0d01700f`), rồi chạy [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) (Trung/Anh/Nhật + `listen-tap` + Google); **Tab K:** đồng bộ gương Sync #6 chốt `--strict-sha`. |
| **Hồ sơ nộp Store (`Q1–Q6`)** | **User** | Tick chọn `Q1–Q6` trong tài liệu này, xác nhận hộp thư `privacy@yubao.online`, vùng Firestore, tài khoản demo 0-2FA, chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) và xuất ảnh Store còn lại (`feature-graphic 1024×500`, 6 screenshots `SPEC-ANH-STORE.md`). |
| **Nghiệm thu Lượt 12 & gọn sổ cái** | **Gaia** | Chạy Lượt 12 theo [TRINH-TU-NGHIEM-THU-LUOT-12.md](TRINH-TU-NGHIEM-THU-LUOT-12.md) & [LUOT-12-PHAM-VI.md](LUOT-12-PHAM-VI.md) (**11/13 mã giữ chờ sẵn sàng đóng trọn** + `YL-143` xong code chờ UAT iPhone + `DT2-020/025/026`, `YL-030` + 3 mã RÚT V2 + mở/đóng `MỚI-12A` + mở `MỚI-12B` + chốt `Q8`/`Q9(B)`). |
