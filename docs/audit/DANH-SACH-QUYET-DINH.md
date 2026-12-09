# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (TIỀN LƯỢT 11) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~19:46, tại commit `f44bf28f`).
- **Trạng thái Lượt 11 của Gaia:** **CHƯA có biên bản Lượt 11 trên cây local** (bảng vẫn dừng ở *Đính chính Lượt 10* `ba74035b`). Sổ cái hiện đo thực tế: **`180 ĐÃ ĐÓNG · 11 ĐÃ RÚT · 24 CHỜ NGHIỆM THU · 0 ĐANG LÀM · 23 CHƯA LÀM`**.

> ### Đã giải quyết / Gỡ khỏi danh sách treo ở đợt vá tiền Lượt 11 (`377826d1` → `f44bf28f`)
> 1. **`Q10` (phần chặn code của `YL-156`, `YL-155`, `YL-146`) — ĐÃ ĐƯỢC VÁ XONG BỞI TAB A!**
>    - `YL-156` đã nối production `scheduleAutoCloudSync`/`markCloudSyncDirty` trên đủ 5 đường lưu tiến độ (`main.ts:51`, `cloudSyncQueue.ts:165-166`).
>    - `YL-155` (`2a1ca562`) đã nối tự nạp `customFsrsWeights` lúc khởi động, tự chạy optimizer trong `reviewCard()`, và đính chính minh bạch `12/19` trọng số cốt lõi chống overfit.
>    - `YL-146` (`787f0e49`) đã nối đủ `backup_v3` cho `anonymousContentTelemetryOptIn` + `weaknessProfiles` + `monthlyRollups` (áp trần cứng `48 KB` UTF-8) + nối nén nền & hydrate cờ bất thường.
> 2. **Lỗi đỏ CI Bước #14 (`domChaosAllScreens.test.ts:357`) — ĐÃ ĐƯỢC TAB B VÁ XONG (`2735f1c2`)!** (`if (disposed) return;` ở `LangLessonScreen` & `DuoLessonScreen`) → mở đường xanh hoàn toàn cho CI khi User bấm **Push origin**.
> 3. **`YL-111` & `DT2-020` (4 WOFF2 Noto Sans CJK SC/JP `463,17 KB`, 0 glyph thiếu + CI `qa:fonts`), `DT2-025` (`551` vị trí `一`/`不` = `0/17.731` lỗi), `YL-154(b/c/d)` UI (`888799f5`), `YL-011` gỡ UI Tim chết (`966b8073`), `DT2-016` gói review vòng 3 (`6592eb33`):** ĐÃ hoàn tất chờ Gaia nghiệm thu Lượt 11!
> 4. **Diễn tập khô Đường lui Failover (`RUNBOOK-FAILOVER.md`) & kiểm tiêu chí PWA/TWA (`SPEC-DONG-GOI-STORE.md`):** Tab K đã hoàn tất kiểm chứng thực tế qua API Cloudflare (`52a58d3b`).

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
  2. Trên **Firebase Console**: ghi lại vùng Firestore, khoá HTTP Referrer cho API key (`yubao.online/*`, `yubao-lang-mirror.pages.dev/*`), tạo 1 tài khoản email demo không bật 2FA cho reviewer.
  3. Trên **`inet.vn`**: xác nhận bật **Auto-Renew** tên miền `yubao.online` (hạn `30/11/2027`).
  4. Trên **GitHub Repo Secrets**: quyết định gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` để CI tự đồng bộ gương mỗi lần deploy *(lưu ý từ diễn tập khô `52a58d3b`: token này chỉ có quyền Pages, an toàn theo nguyên tắc đặc quyền tối thiểu)*.
  5. Chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) (**19 kịch bản**) trên 1 iPhone thật + 1 Android thật.
- **Đề xuất của Tab N:** Hoàn tất đủ 5 mục trước khi bấm nút nộp Store.

---

### `Q6` — Nghĩa vụ lập hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP)
- **Các lựa chọn:** `[ ]` **A** Chạy kín Chế độ Khách trong lúc chuẩn bị hồ sơ · `[ ]` **B** Công bố công khai có bật Firebase đồng thời lập & nộp hồ sơ DPIA/A05 đúng hạn 60 ngày (dùng nền `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** ngay khi mở công khai rộng rãi có đăng nhập Firebase.

---

### `Q11` — Bấm `Push origin` đưa `yubao.online` (`374328e`) lên khớp `HEAD` (`f44bf28f`)
- **Vấn đề:** Điểm đỏ duy nhất của CI (`domChaosAllScreens` Bước #14) đã được Tab B vá dứt điểm ở `2735f1c2`; toàn bộ 13/13 cổng QA (`qa:fonts`, `qa:regression`, `qa:audio`, `qa:strokes`...) đều đã XANH. Tuy nhiên `https://yubao.online` vẫn chạy bản cũ `374328e` vì các commit mới mới nằm ở local.
- **Các lựa chọn:**
  - `[ ]` **A (Khuyến nghị mạnh) — Bấm `Push origin` NGAY bây giờ** để CI xanh đưa toàn bộ bản vá Wave 9–10 + tiền Lượt 11 (`/privacy`, `YL-111` font CJK, `YL-100` đề thi thử, `YL-011` 0 phạt, `YL-154` vòng nghe/shadowing, `YL-156` sync, `DT2-025`) lên `yubao.online` ngay hôm nay; sau khi Gaia đóng `YL-048` Lượt 11 sẽ đẩy thêm 1 commit gọn nâng `SW_AUDIO_CACHE_NAME v4`.
  - `[ ]` **B — Chờ Gaia nghiệm thu xong toàn bộ 24 mã Lượt 11 + Tab K nâng `SW v4` rồi mới đẩy 1 lần.**
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** để xác nhận deploy CI xanh ngay và có bản live mới nhất cho UAT trên điện thoại thật.

---

### `Q12` — Chiến lược tránh chạm trần `20.000` tệp Cloudflare Pages Free (đang ở ~`19.581 / 20.000`)
- **Vấn đề:** Sau khi thêm 4 file WOFF2 của `YL-111` (và gỡ `@fontsource/noto-sans-sc` nặng hàng chục file!), kho bản build vẫn rất gần trần `20.000` tệp của gói Free (dư ~`415–430` tệp).
- **Các lựa chọn:** `[ ]` **A** Khoá kỷ luật `< 19.900` tệp cho trọn V1 (ghi đè đúng tên file cũ khi sửa nội dung/audio) · `[ ]` **B** Tách `public/audio/` sang Cloudflare R2 (`docs/ops/CDN-FAILOVER-PROPOSAL.md`) trước đợt mở rộng nội dung lớn kế tiếp.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** cho V1 và **Lựa chọn B** khi mở rộng nội dung V2.

---

## PHẦN 2 — 4 QUYẾT ĐỊNH CỦA GAIA (NGHIỆM THU LƯỢT 11 & SỔ CÁI)

### `Q7` — Đóng nốt `YL-011` (sau khi đã RÚT `DT2-061`/`DT2-062` & gỡ sạch UI Tim chết `966b8073`)
- **Vấn đề:** UI 0 phạt ở cả 3 ngôn ngữ đã sạch 100%; chỉ còn 2 hàm gem sink cũ `DT2-071` (`buyHeartRefillWithGems` `srsEngine.ts:504` & `buyStreakFreezeWithGems` `:471`) bị giữ lại vì 2 test `wave2Cluster2Economy.test.ts:295, 311`.
- **Các lựa chọn:**
  - `[ ]` **A (`PA-1` triệt để):** Giao Tab A gỡ `buyHeartRefillWithGems`, đổi Freeze thành miễn phí tự cấp 1 lượt/tuần & cập nhật 2 test `DT2-071` ([HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md)).
  - `[ ]` **B (`PA-2` nhanh):** Chỉ gỡ `buyHeartRefillWithGems` + cập nhật 1 dòng test, chấp nhận giữ đổi Freeze bằng Ngọc kiếm miễn phí (0 IAP) cho `12+`/`adult` → đóng `YL-011` ngay ở Lượt 11.
- **Đề xuất của Tab N:** Chọn **A** nếu ưu tiên tuyệt đối `BAO-CAO-TONG-HOP` #4; chọn **B** để khép gọn ngay ở Lượt 11.

---

### `Q8` — Duyệt đóng gộp / rút **8 mã** đã phủ hoàn toàn hoặc trùng/ô dù trên `BANG-TRANG-THAI.md`
- **Vấn đề:** `DT2-020` đã lật `CHỜ NGHIỆM THU` đóng gộp cùng `YL-111` ở Lượt 11, nên trong **23 mã `CHƯA LÀM`** hiện còn đúng **8 mã** không cần viết code mới:
  - **4 mã đã phủ hoàn toàn:** `YL-097` *(đủ cụm `DT2-024/037/038/041` đã ĐÃ ĐÓNG!)*, `YL-108` *(`DT2-068`+`YL-078`+`YL-119`)*, `YL-129` *(`DT2-004`)*, `YL-138` *(`DT2-007`+`YL-140/141`)*.
  - **4 mã trùng/ô dù:** `YL-019` *(trùng `DT2-036`+`DT2-043`)*, `YL-101` *(gộp `YL-017/015/018`)*, `YL-103` *(trùng `YL-152`)*, `YL-104` *(gộp `DT2-036/043`)*.
- **Các lựa chọn:** `[ ]` **A** Đóng gộp / rút 1 lượt (ghi rõ mã thay thế) · `[ ]` **B** Giữ mở.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q9` — Duyệt đề xuất `HOÃN V2` cho **5 mã** khoá luật (`YL-031`, `YL-032`, `DT2-012`, `YL-144`, `YL-147`)
- **Vấn đề:** `YL-144` đã có cờ khoá cứng `ENABLE_AUTO_F0_TONE_GRADING = false` (`9352b156`), `DT2-012` đã có `allowLiveAiConversation = false` (`a21a2dcc`).
- **Các lựa chọn:** `[ ]` **A** Lật `ĐÃ RÚT (HOÃN V2)` kèm điều kiện mở lại (rút toàn bộ phần còn làm của V1 về đúng **10 mã nội dung Tab C**) · `[ ]` **B** Giữ `CHƯA LÀM`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q10` — Chốt mở khoá nâng `SW_AUDIO_CACHE_NAME v3 → v4` ngay trong Lượt 11
- **Vấn đề:** Các mục từng treo ở `Q10` cũ (`YL-156`, `YL-155`, `YL-146`) nay **đã được Tab A vá nối production đủ** (`2a1ca562`, `787f0e49`, `f8ed4293`). Thứ duy nhất còn chờ Gaia mở khoá để chốt bản phát hành V1 là nghiệm thu đóng chùm audio **`YL-048` + `DT2-016` + `YL-073`** trong Lượt 11 để Tab K nâng `SW_AUDIO_CACHE_NAME` từ `v3 → v4` (xả bản cache MP3 cũ trên máy người dùng đang dùng).
- **Các lựa chọn:** `[ ]` **A** Ưu tiên kiểm đóng `YL-048` + `DT2-016` + `YL-073` đầu tiên trong Lượt 11 → báo Tab K bump `v4` ngay · `[ ]` **B** Chờ kiểm xong hết 24 mã Lượt 11 rồi mới bump `v4`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (vì `DT2-016` đã có gói review vòng 3 `6592eb33`, `YL-073` 45/45 PASS, `YL-048` 780/780 strokes + 0 Latin).
