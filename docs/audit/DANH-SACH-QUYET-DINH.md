# DANH SÁCH QUYẾT ĐỊNH ĐANG CHỜ USER & GAIA CHỐT (BẢN CẬP NHẬT) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự quyết thay User/Gaia**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~19:12, tại commit `1871e58d`, đối chiếu `BAO-CAO-CONG-PHIEN.md` `4079b493`, `734cfc7a`, `b734b328`, `19e4b75e`).

> ### Đã giải quyết / Rút gọn so với bản `ede5802d` (KHÔNG còn treo)
> 1. **`DT2-053` (`firestore.rules` `backup_v3`):** **ĐÃ ĐÓNG** — luật Firestore đồng bộ đám mây đã khớp 100%, không còn điểm vướng.
> 2. **2 lỗi biên dịch TS của Tab A** nêu trong `BAO-CAO-CONG-PHIEN.md`: **ĐÃ SỬA SẠCH ở `734cfc7a` (`0 tsc errors repo-wide`)** — nhánh `main` local đã đủ điều kiện deploy CI xanh 100%.
> 3. **`YL-011` phần UI Tab B:** **ĐÃ XONG ở `b734b328`** (`DuoLessonScreen`, `LangLessonScreen`, `AppShell` đã nối `learningPenaltyPolicy.ts` + test DOM 96 dòng) → mục `Q7` thu gọn chỉ còn phần gỡ 2 hàm gem sink cũ `DT2-071` & chốt `DT2-061/062`.
> 4. **`YL-048` phần Tab C:** **ĐÃ HOÀN TẤT SẠCH CẢ ĐỢT VÁ KHẨN** (`780/780` nét `玉`/`玲`, sạch 55 tồn dư Latin trên 10 file, Whisper 30/30 PASS) — chỉ còn chờ Gaia duyệt `YL-048` để Tab K nâng `SW_AUDIO_CACHE_NAME v3→v4` (phủ luôn 2 file `er`/`nvshi` mới sinh lại ở `19e4b75e`).
> 5. **Trang tĩnh `/privacy` trên gương (`512a8bf`):** đã xác minh HTTP `200` (`8.845` bytes, `0` chuỗi `[CẦN USER ĐIỀN]`).
>
> **Điểm PHÁT SINH MỚI bổ sung ở bản này:** **`Q11`** *(đồng bộ `Push origin` đưa `yubao.online` từ `374328e` lên khớp `HEAD` & gương `512a8bf`)* và **`Q12`** *(cảnh báo trần `20.000` tệp Cloudflare Pages Free — hiện `19.577/20.000`, chỉ còn dư `423` tệp)*.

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
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A — Tham gia Google Play Families Policy / Apple Kids Category:** *Hệ quả:* Tăng tin cậy với phụ huynh; kiểm duyệt gắt hơn (nên đi kèm `Q3 = B` ẩn SMS OTP/reCAPTCHA).
  - `[ ]` **B — General Audience (vẫn giữ sẵn chế độ trẻ em & Cổng phụ huynh bên trong app):** *Hệ quả:* Dễ qua duyệt vòng 1 hơn; không vào chuyên mục Kids trên Store.
- **Đề xuất của Tab N:** Chọn **A** nếu đồng thời chọn `Q3 = B`; ngược lại chọn **B** cho lần nộp đầu tiên.

---

### `Q3` — Có giữ đăng nhập SMS OTP (Google reCAPTCHA) trên bản nộp Store không?
- **Vấn đề:** SMS OTP (`authService.ts:1076-1132`) kéo thêm `Phone number` + `Google reCAPTCHA` (`CHƯA CÓ CĂN CỨ` telemetry Google) vào Data Safety và chịu hạn mức SMS miễn phí Firebase.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A — Giữ đủ 3 kênh (Google + SMS OTP + Email):** *Hệ quả:* Quen với người dùng VN nhưng tăng bề mặt khai báo Data Safety & rủi ro Families Policy.
  - `[ ]` **B — Ẩn tab SMS OTP trên bản Store (chỉ giữ Khách + Google + Email):** *Hệ quả:* Bỏ sạch `Phone number` & `RecaptchaVerifier` khỏi hồ sơ Store, giữ trọn 0 đồng `D-14`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B**.

---

### `Q4` — Apple Guideline 4.8 (*Sign in with Apple*) *(chỉ áp dụng nếu chọn `PA-2`)*
- **Vấn đề:** Apple cấm app iOS có Google Sign-In mà không có Sign in with Apple ngang hàng.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A:** Tích hợp thêm Sign in with Apple (tốn công cấu hình Apple Services ID + plugin native).
  - `[ ]` **B:** Ẩn nút Google Sign-In trong vỏ iOS (chỉ giữ Khách + Email) → không kích hoạt Guideline 4.8.
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** cho bản iOS đầu tiên nếu mở `PA-2`.

---

### `Q5` — Hoàn thiện thông tin pháp lý thật & vận hành ngoài code (~15 phút, \$0)
- **Vấn đề:** Còn 5 điểm ngoài mã nguồn cần User xác nhận trước ngày nộp Store:
  1. Xác nhận hộp thư `privacy@yubao.online` (`privacyConsent.ts:18` & `public/privacy/index.html`) nhận/trả lời được email thật và tên chủ thể pháp lý trên `/privacy` đúng như mong muốn.
  2. Trên **Firebase Console**: ghi lại vùng máy chủ Firestore, khoá HTTP Referrer cho API key (`yubao.online/*`, `yubao-lang-mirror.pages.dev/*`), tạo 1 tài khoản email demo không bật 2FA cho reviewer.
  3. Trên **`inet.vn`**: xác nhận bật **Auto-Renew** tên miền `yubao.online` (hạn `30/11/2027`).
  4. Trên **GitHub Repo Secrets**: quyết định có gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` để CI tự đồng bộ gương mỗi lần deploy hay tiếp tục đẩy tay bằng Wrangler.
  5. Chạy [CHECKLIST-UAT.md](CHECKLIST-UAT.md) trên 1 iPhone thật + 1 Android thật (đặc biệt `UAT-05/06/08` âm thanh, mic `YL-012`, Safari Private/PWA).
- **Đề xuất của Tab N:** Hoàn tất cả 5 mục (nên gắn 2 secret Cloudflare để gương không bao giờ lệch `HEAD`).

---

### `Q6` — Hồ sơ DPIA / Chuyển dữ liệu ra nước ngoài (Cục A05 — NĐ 13/2023/NĐ-CP)
- **Vấn đề:** Khi công bố rộng rãi có đồng bộ Firebase tại Việt Nam, Điều 24–25 NĐ 13 yêu cầu lập & nộp hồ sơ trong 60 ngày.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A:** Giai đoạn thử nghiệm kín chỉ dùng Chế độ Khách (0 dữ liệu rời máy) trong lúc chuẩn bị hồ sơ.
  - `[ ]` **B:** Công bố công khai có bật Firebase đồng thời lập & nộp hồ sơ DPIA/A05 trong 60 ngày (dùng nền từ `HO-SO-STORE.md`).
- **Đề xuất của Tab N:** Chọn **Lựa chọn B** ngay khi mở công khai rộng rãi có đăng nhập Firebase.

---

### `Q11` *(PHÁT SINH MỚI)* — Nhịp `Push origin` đồng bộ `yubao.online` (`374328e`) lên `HEAD` khớp gương (`512a8bf`)
- **Vấn đề:** Bản chính `https://yubao.online` hiện vẫn đang chạy bản cũ `374328e`, trong khi bản gương `yubao-lang-mirror.pages.dev` đã lên `512a8bf`, và nhánh `main` local đã sạch **0 lỗi TS (`734cfc7a`)** + vá xong CI bước #14 (`d599a284`) + `qa:regression` **156/156 PASS**.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A — Đợi Gaia duyệt `YL-048` + Tab K nâng `SW_AUDIO_CACHE_NAME v3→v4` (tốn ~10 phút) rồi mới bấm `Push origin` 1 lần duy nhất:**
    - *Hệ quả:* Lên live thẳng bản đã nâng cache `v4` (xả sạch 496 MP3 `YL-048` + 2 MP3 `er`/`nvshi` `19e4b75e` ngay lập tức), tránh phải deploy production 2 lần liên tiếp.
  - `[ ]` **B — Bấm `Push origin` ngay bây giờ để xác nhận `deploy-pages.yml` xanh 100% trên GitHub Actions, sau đó mới đẩy nhịp `v4`:**
    - *Hệ quả:* Kiểm chứng tức thì đường CI production xanh + đưa `/privacy` lên live `yubao.online` ngay hôm nay; chỉ thêm 1 lần deploy khi lên `v4`.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** nếu Gaia duyệt `YL-048` ngay hôm nay; nếu Gaia chưa duyệt trong phiên này thì chọn **Lựa chọn B** để kiểm CI xanh và đưa toàn bộ bản vá Wave 9 lên `yubao.online` ngay!

---

### `Q12` *(PHÁT SINH MỚI)* — Chiến lược tránh chạm trần `20.000` tệp của Cloudflare Pages Free (đang ở `19.577 / 20.000`)
- **Vấn đề:** Theo `BAO-CAO-CONG-PHIEN.md` (`4079b493`), Sync #3 lên `yubao-lang-mirror.pages.dev` đã đạt **`19.577 / 20.000` tệp — chỉ còn dư `423` tệp!** Trong khi phía Tab C còn các mã lớn (`DT2-036/043`, `YL-015/018`, `YL-150/151/152`) có thể phát sinh thêm tệp MP3 hoặc JSON nếu tạo file mới thay vì ghi đè.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A — Khoá kỷ luật số tệp tĩnh `< 19.900` cho trọn V1 (ưu tiên ghi đè đúng tên file cũ / không tách nhỏ thêm file lẻ):**
    - *Hệ quả:* Chi phí \$0, không cần đụng kiến trúc gương dự phòng trong suốt V1; hơi bó tay nếu V2 mở rộng thêm hàng nghìn audio mới.
  - `[ ]` **B — Tách `public/audio/` sang Cloudflare R2 (`docs/ops/CDN-FAILOVER-PROPOSAL.md`, gói Free 10 GB storage / 0 đồng egress) trước khi làm đợt nội dung lớn kế tiếp:**
    - *Hệ quả:* Giải phóng ngay ~17.837 tệp khỏi giới hạn Cloudflare Pages (chỉ còn ~1.740 tệp!), mở rộng audio V2 không giới hạn; tốn thêm 1 bước cấu hình R2 + thẻ thanh toán xác minh tài khoản R2 (dù vẫn nằm trong hạn mức Free).
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** cho toàn bộ V1 (dư 423 tệp là đủ cho `YL-111` 4 file WOFF2 + `assetlinks.json` + sửa đổi nhỏ), và chuyển **Lựa chọn B** khi bước vào mở rộng nội dung V2.

---

## PHẦN 2 — 4 QUYẾT ĐỊNH CỦA GAIA (ĐIỀU PHỐI & SỔ CÁI `BANG-TRANG-THAI.md`)

### `Q7` — Chốt cụm `YL-011` · `DT2-061` · `DT2-062` (đã xong cả A `da20a8bc` + B `b734b328`, còn 2 hàm `DT2-071`)
- **Vấn đề:** Cả Tab A (`learningPenaltyPolicy.ts`) và Tab B (`b734b328` nối UI `DuoLesson`/`LangLesson`/`AppShell`) đã xong `YL-011`. Chỉ còn 2 hàm gem sink cũ `buyHeartRefillWithGems` (`srsEngine.ts:504`) & `buyStreakFreezeWithGems` (`:471`) đang giữ để không làm đỏ 2 test `DT2-071` (`wave2Cluster2Economy.test.ts:295, 311`), cùng đề xuất **RÚT `DT2-061` & `DT2-062`** (dead code).
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A (`PA-1` khuyến nghị):** Lật `DT2-061` & `DT2-062` sang **`ĐÃ RÚT` (gộp `YL-011`)**; giao Tab A gỡ `buyHeartRefillWithGems`, đổi Freeze thành miễn phí tự cấp 1 lượt/tuần & cập nhật 2 test `DT2-071` ([HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md)).
  - `[ ]` **B (`PA-2` nhanh):** Lật `DT2-061` & `DT2-062` sang **`ĐÃ RÚT`**, gỡ `buyHeartRefillWithGems`, chấp nhận giữ đổi Freeze bằng Ngọc kiếm miễn phí trong app (0 IAP) cho `12+`/`adult` → đóng `YL-011` luôn.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A (`PA-1`)**; hoặc nếu muốn chốt đóng nhanh ngay trước ngày ra mắt thì chọn **Lựa chọn B (`PA-2`)** và ghi rõ ngoại lệ Freeze miễn phí bằng Ngọc.

---

### `Q8` — Duyệt đóng gộp / rút 11 mã đã phủ hoàn toàn hoặc trùng/ô dù trên `BANG-TRANG-THAI.md`
- **Vấn đề:** 11/27 mã `CHƯA LÀM` không cần viết code mới: `YL-097` (4/4 cụm con `DT2-024/037/038/041` đã `CHỜ`), `YL-108`, `YL-129`, `YL-138`, `DT2-020` (trùng `YL-111`), `DT2-061`, `DT2-062`, `YL-019` (trùng `DT2-036/043`), `YL-101`, `YL-103` (trùng `YL-152`), `YL-104`.
- **Các lựa chọn:** `[ ]` **A** Đóng gộp / rút 1 lượt (kèm mã thay thế) · `[ ]` **B** Giữ mở tới khi xong hết mã con.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q9` — Duyệt đề xuất `HOÃN V2` cho 5 mã khoá luật (`YL-031`, `YL-032`, `DT2-012`, `YL-144`, `YL-147`)
- **Vấn đề:** Tab A (`9352b156`) đã dựng cờ khoá cứng `ENABLE_AUTO_F0_TONE_GRADING = false` (`YL-144`/`D-08`) và đề xuất chuyển `YL-144`, `YL-147`, `DT2-012` sang `HOÃN V2` (cùng `YL-031`/`D-09` & `YL-032`/`D-10`).
- **Các lựa chọn:** `[ ]` **A** Lật `ĐÃ RÚT (HOÃN V2)` kèm điều kiện mở lại (đưa bảng V1 về đúng **11 mã nội dung Tab C**) · `[ ]` **B** Giữ `CHƯA LÀM` dài hạn.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A**.

---

### `Q10` — Duyệt `YL-048` để mở khoá `SW_AUDIO_CACHE_NAME v3→v4` & ranh giới chặn phát hành các bàn giao chéo
- **Vấn đề:** (1) Tab K đang chờ Gaia chốt `YL-048` (Tab C đã xong cả đợt vá khẩn + Whisper 30/30) mới nâng `SW_AUDIO_CACHE_NAME v3→v4` (`releaseVersion.ts:11`, `sw.js:3` — giờ phủ luôn 2 file `er`/`nvshi` mới ở `19e4b75e`); (2) `YL-156` còn thiếu gọi `scheduleAutoCloudSync()` trong `srsEngine.ts` & `CloudSyncIndicator` ở `LangShell.ts`; (3) các engine mới (`DT2-021`, `YL-016`, `YL-154(b/d)`, `YL-145/146`) mới xong tầng service, chưa nối vào screens/backup_v3.
- **Các lựa chọn & hệ quả:**
  - `[ ]` **A (Khuyến nghị):** Duyệt **`YL-048`** ngay để Tab K nâng `v4` + cho Tab A/B vá nhanh **`YL-156`** (`scheduleAutoCloudSync` + `LangShell`) rồi đẩy deploy ra mắt; còn các bàn giao nối UI của `DT2-021`/`YL-016`/`YL-154(b/d)`/`YL-145`/`YL-146`/`YL-042(C)` chạy tiếp đợt sau không chặn deploy Web/PWA.
  - `[ ]` **B:** Đợi nối hết toàn bộ UI của các engine mới rồi mới mở deploy.
- **Đề xuất của Tab N:** Chọn **Lựa chọn A** (vừa an toàn tuyệt đối cho người dùng ngày đầu, vừa không kéo dài đóng băng).
