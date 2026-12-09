# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (SAU LƯỢT 10 / TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~19:38, tại commit `74f2a915`, sổ cái hiện **`180 ĐÃ ĐÓNG · 11 ĐÃ RÚT · 22 CHỜ NGHIỆM THU · 0 ĐANG LÀM · 25 CHƯA LÀM`**).

> ### Đã giải quyết / Gỡ khỏi danh sách treo sau Lượt 10 (`773784f0` + `ba74035b` + `831c39e4`)
> 1. **`DT2-061` & `DT2-062`:** **ĐÃ RÚT CHÍNH THỨC bởi Gaia ở Lượt 10 (`773784f0`)** (gộp vào `YL-011`) — gỡ khỏi mục treo!
> 2. **`YL-012` (mic iOS), `YL-020` (kho lõi QA), `DT2-009/018/022/023/024/033/037/038/044`:** **11 mã ĐÃ ĐÓNG ở Lượt 10** (`DT2-053` đã đóng từ trước).
> 3. **Lỗi đỏ CI Bước #8 (`qa:regression`) ở Lượt 10:** **ĐÃ VÁ XONG ở `831c39e4`** (**167/167** PASS, tiền kiểm Lượt 11 **189/189** PASS) + `a2c55323` ổn định timeout full-suite + `0` lỗi `tsc`.
> 4. **Vá audio/pinyin Tab C cho Lượt 11:** `DT2-027` (`b8faed27` — 0/17.731 lỗi), `YL-073` (`0e4f57fc` — 45/45 PASS), `DT2-016` (`19e4b75e` — đổi MD5 thật `er`/`nvshi`) & kiểm 200 mẫu kho (`89f81494` — 197/200 PASS) đã xong.
>
> **Điểm mới cập nhật từ Đính chính Lượt 10 (`ba74035b`):** **`YL-155`** bị hạ xuống giữ `CHỜ` (`runAndApplyFsrsOptimization` có `0` điểm gọi production & tối ưu `12/19` trọng số) — bổ sung vào **`Q10`** để Gaia chốt gói vá trước ra mắt.

---

## PHẦN 1 — 8 QUYẾT ĐỊNH CỦA USER (CHỦ SẢN PHẨM)

### `Q1` — Phương án đóng gói lên Store & Ngoại lệ ngân sách 0 đồng (`D-14`)
- **Vấn đề:** Công cụ đóng gói đều \$0, nhưng phí tài khoản Store bắt buộc trả tiền (Google Play \$25 một lần; Apple Developer \$99/năm + macOS build). *(Đã có SPEC thi công hoàn chỉnh tại [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md).)*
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
  2. Trên **Firebase Console**: ghi lại vùng Firestore, khoá HTTP Referrer cho API key (`yubao.online/*`, `yubao-lang-mirror.pages.dev/*`), tạo 1 tài khoản email demo không bật 2FA cho reviewer.
  3. Trên **`inet.vn`**: xác nhận bật **Auto-Renew** tên miền `yubao.online` (hạn `30/11/2027`).
  4. Trên **GitHub Repo Secrets**: quyết định gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` để CI tự đồng bộ gương mỗi lần deploy.
  5. Chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) trên 1 iPhone thật + 1 Android thật (đặc biệt `UAT-05/06/08` âm thanh, mic `YL-012`, Safari Private/PWA).
- **Đề xuất của Tab N:** Hoàn tất đủ 5 mục trước khi bấm nút nộp Store.

---

### `Q6` — Nghĩa vụ lập hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP)
- **Các lựa chọn:** `[ ]` **A** Chạy kín Chế độ Khách trong lúc chuẩn bị hồ sơ · `[ ]` **B** Công bố công khai có bật Firebase đồng thời lập & nộp hồ sơ DPIA/A05 đúng hạn 60 ngày (dùng nền `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** ngay khi mở công khai rộng rãi có đăng nhập Firebase.

---

### `Q11` — Nhịp `Push origin` đưa `yubao.online` (`374328e`) lên khớp `HEAD` & gương (`89f8149`)
- **Vấn đề:** `https://yubao.online` vẫn chạy `374328e` (vì CI Run `773784f0` trước đó đỏ ở `qa:regression`), trong khi bản gương đã lên Sync #4 (`89f8149`) và local hiện **0 lỗi `tsc`, `167/167` `qa:regression`, 100% cổng QA PASS** (`6817c38b`).
- **Các lựa chọn:**
  - `[ ]` **A — Bấm `Push origin` NGAY bây giờ** để CI xanh đưa toàn bộ bản vá Wave 9–10 + `/privacy` lên `yubao.online` hôm nay, rồi đẩy thêm 1 nhịp gọn sau khi nâng `SW_AUDIO_CACHE_NAME v4`.
  - `[ ]` **B — Chờ Gaia duyệt Lượt 11 (`YL-048` + `DT2-016` + `YL-073`) & Tab K nâng `SW v4` xong rồi mới đẩy 1 lần.**
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** nếu muốn kiểm chứng live ngay trong hôm nay (và cho User test `CHECKLIST-UAT.md` trên `yubao.online` bản mới); chọn **B** nếu Lượt 11 chốt ngay trong vòng 30 phút tới.

---

### `Q12` — Chiến lược tránh chạm trần `20.000` tệp Cloudflare Pages Free (đang ở `19.577 / 20.000`)
- **Vấn đề:** Chỉ còn dư **`423` tệp** trước trần `20.000` tệp của gói Free.
- **Các lựa chọn:** `[ ]` **A** Khoá kỷ luật `< 19.900` tệp cho trọn V1 (ghi đè đúng tên file cũ, dư đủ cho `YL-111` 4 WOFF2 + `assetlinks.json`) · `[ ]` **B** Tách `public/audio/` sang Cloudflare R2 (`docs/ops/CDN-FAILOVER-PROPOSAL.md`) trước đợt nội dung lớn kế tiếp.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** cho V1 và **Lựa chọn B** khi mở rộng nội dung V2.

---

## PHẦN 2 — 4 QUYẾT ĐỊNH CỦA GAIA (ĐIỀU PHỐI & SỔ CÁI `BANG-TRANG-THAI.md`)

### `Q7` — Đóng nốt `YL-011` (sau khi đã RÚT `DT2-061` & `DT2-062` ở Lượt 10!)
- **Vấn đề:** `DT2-061` & `DT2-062` đã rút xong; `YL-011` đã nối xong cả A (`da20a8bc`) + B (`b734b328`). Chỉ còn 2 hàm gem sink cũ `DT2-071` (`buyHeartRefillWithGems` `srsEngine.ts:504` & `buyStreakFreezeWithGems` `:471`, `AppShell.ts:501-502`) bị giữ vì 2 test `wave2Cluster2Economy.test.ts:295, 311`.
- **Các lựa chọn:**
  - `[ ]` **A (`PA-1` triệt để):** Giao Tab A gỡ `buyHeartRefillWithGems`, đổi Freeze thành miễn phí tự cấp 1 lượt/tuần & cập nhật 2 test `DT2-071` ([HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md)).
  - `[ ]` **B (`PA-2` nhanh):** Chỉ gỡ `buyHeartRefillWithGems` + cập nhật 1 dòng test, chấp nhận giữ đổi Freeze bằng Ngọc kiếm miễn phí (0 IAP) cho `12+`/`adult` → đóng `YL-011` ngay ở Lượt 11.
- **Đề xuất của Tab N:** Chọn **A** nếu ưu tiên đúng 100% `BAO-CAO-TONG-HOP` #4; chọn **B** nếu muốn khép nhanh trước ra mắt V1.

---

### `Q8` — Duyệt đóng gộp / rút **9 mã** đã phủ hoàn toàn hoặc trùng/ô dù trên `BANG-TRANG-THAI.md`
- **Vấn đề:** Sau khi `DT2-061`/`DT2-062` đã rút ở Lượt 10, còn **9 mã** trong 25 mã `CHƯA LÀM` không cần viết code mới: **`YL-097`** *(3/4 cụm `DT2-024/037/038` đã ĐÃ ĐÓNG, `DT2-041` chờ duyệt Lượt 11)*, `YL-108`, `YL-129`, `YL-138`, `DT2-020` *(trùng `YL-111`)*, `YL-019` *(trùng `DT2-036/043`)*, `YL-101`, `YL-103` *(trùng `YL-152`)*, `YL-104`.
- **Các lựa chọn:** `[ ]` **A** Đóng gộp / rút 1 lượt (ghi rõ mã thay thế) · `[ ]` **B** Giữ mở.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q9` — Duyệt đề xuất `HOÃN V2` cho **5 mã** khoá luật (`YL-031`, `YL-032`, `DT2-012`, `YL-144`, `YL-147`)
- **Vấn đề:** `YL-144` đã có cờ khoá cứng `ENABLE_AUTO_F0_TONE_GRADING = false` (`9352b156`), `DT2-012` đã có `allowLiveAiConversation = false` (`a21a2dcc`).
- **Các lựa chọn:** `[ ]` **A** Lật `ĐÃ RÚT (HOÃN V2)` kèm điều kiện mở lại (rút sổ V1 về đúng **11 mã nội dung Tab C**) · `[ ]` **B** Giữ `CHƯA LÀM`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q10` — Gói vá chốt ra mắt trước `Push origin` (`YL-048 v4` + `YL-156` + `YL-155` đính chính + `YL-146`)
- **Vấn đề:** Tại Lượt 10 & Đính chính `ba74035b`, Gaia đã giữ `CHỜ` các mã thiếu nối production: (1) `YL-048` chờ duyệt để Tab K nâng `SW_AUDIO_CACHE_NAME v3→v4` (phủ luôn `DT2-016` & `YL-073`); (2) `YL-156` (`scheduleAutoCloudSync` 0 điểm gọi production + thiếu `LangShell`); (3) `YL-155` (`runAndApplyFsrsOptimization` 0 điểm gọi production & tối ưu 12/19 trọng số); (4) `YL-146` (`backup_v3` thiếu `anonymousContentTelemetryOptIn`/`weaknessProfile`/`monthlyRollups`).
- **Các lựa chọn:**
  - `[ ]` **A (Khuyến nghị cho ra mắt nhanh):** Duyệt **`YL-048` + `DT2-016` + `YL-073` + `DT2-027`** ngay ở Lượt 11 → cho Tab K nâng **`SW_AUDIO_CACHE_NAME v4`** + Tab A/B nối **`YL-156`** (`scheduleAutoCloudSync` + `LangShell`) rồi chốt phát hành Web/PWA; cho phép Tab A hoàn thiện nối `YL-155` (19/19 trọng số + gọi tự động) & `YL-146` (`backup_v3`) ở đợt kế tiếp không chặn ra mắt.
  - `[ ]` **B (Chốt sạch 100% trước ra mắt):** Chặn ra mắt thêm 1 đợt để Tab A hoàn thiện luôn cả `YL-155` & `YL-146` trước khi deploy Web/PWA.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (vì `YL-155` vốn khoá cứng dưới 1.000 lượt ôn thật nên không ảnh hưởng người dùng 2 tuần đầu, còn `YL-048 v4` & `YL-156` tác động trực tiếp ngày đầu!).
