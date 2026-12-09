# RUNBOOK NGÀY RA MẮT TRỌN GÓI — YUBAO LANG (`yubao.online` & STORE)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập / Cập nhật mới nhất:** 09/12/2026 (~20:00, đối chiếu `.github/workflows/deploy-pages.yml`, [CHECKLIST-PHAT-HANH.md](CHECKLIST-PHAT-HANH.md), [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md), [CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md), [CHECKLIST-UAT.md](CHECKLIST-UAT.md) 19 kịch bản, [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md), và sổ trạng thái riêng từng tab `docs/audit/trang-thai/TAB-*.md`).
- **Ảnh chụp trạng thái thực tế hiện hành (trước Giai đoạn 1):**
  - **Luật bảng mới:** Các tab `A / B / C / K / N` chỉ ghi claim & tiến độ vào tệp riêng `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`; **không tab nào tự sửa `BANG-TRANG-THAI.md`** — chỉ **Gaia** tổng hợp và đóng mã vào bảng chính sau mỗi lượt nghiệm thu.
  - **Bản chính live (`https://yubao.online`):** đang chạy ổn định bản cũ `yubao-lang-v12:374328e` (`17.820` MP3, `1.588` strokes, `/privacy=404`).
  - **Trạng thái Deploy CI (`deploy-pages.yml`):** đang mở khoá cuối — Tab K đã tách 3 file test quét nặng (`wave1EngineGuards`, `deepSessionAudit`, `audioBlockGates`) sang bước chạy nối tiếp `maxForks=1` + nâng trần timeout (`180s`/`90s`) để diệt timeout CI và vá `wave4BlockKGates.test.ts:61`; chỉ còn đúng **1 điểm chặn** ở Bước `#15` (`src/screens/ProfileScreen.ts:110` vi phạm `DT2-050`, bàn giao Tab B) và **nâng `SW_AUDIO_CACHE_NAME v3 → v4`** (Tab K, đã mở khoá sau khi Gaia đóng `YL-048` ở Lượt 11 `f33e52b4`).
  - **Gương Cloudflare Pages (`https://yubao-lang-mirror.pages.dev`):** đang LIVE & PASS ở bản **Sync #4 `yubao-lang-v12:89f8149`** (snapshot `76af2644`, `19.577 / 20.000` tệp, `17.837` MP3, `1.590` strokes, `words.json=404`, `/privacy=200`) — sẽ đồng bộ lại chốt `qa:mirror --strict-sha` ngay sau khi `yubao.online` deploy xanh.
- **Chuỗi thực thi chuẩn (bắt buộc đúng thứ tự, không nhảy bước):**
  `[0] Chốt nhánh & Đóng băng` → `[1] Deploy xanh` → `[2] Kiểm live khớp HEAD & UAT máy thật` → `[3] Đồng bộ gương Cloudflare Pages` → `[4] Đóng gói & Nộp Store` → `[5] Theo dõi duyệt & Hậu ra mắt 72 giờ`.

---

## GIAI ĐOẠN 0 — CHỐT NHÁNH & ĐÓNG BĂNG BẢN RA MẮT (PRE-FLIGHT FREEZE)

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **0.1** | **Gaia** | Các tab đã ghi xong kết quả vào `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md` | Rà dứt điểm bộ 13 mã giữ chờ trong [TIEU-CHI-KHEP-LUOT-12.md](TIEU-CHI-KHEP-LUOT-12.md) và 2 điểm mở khoá deploy: (a) Tab B sửa 1 dòng `ProfileScreen.ts:110` (`DT2-050`); (b) Tab K commit tách bước timeout CI + nâng `SW_AUDIO_CACHE_NAME v3 → v4` (`releaseVersion.ts:11`, `sw.js:3` sau khi `YL-048` đã đóng Lượt 11); (c) tổng hợp vào `BANG-TRANG-THAI.md` và tuyên bố **đóng băng nhánh `main`** cho tới hết Giai đoạn 3. | Biên bản chốt lượt của Gaia trên `BANG-TRANG-THAI.md` + `git status` sạch 0 file dở dang. |
| **0.2** | **User** | Đọc [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) & [HO-SO-STORE.md](HO-SO-STORE.md) | (1) Chốt phương án phát hành (`PA-0` Web/PWA \$0 · `PA-1` Google Play TWA \$25 · `PA-2` Capacitor 2 Store); (2) Xác nhận `privacy@yubao.online` hoạt động thật, vùng Firestore & khoá HTTP Referrer API key trên Firebase Console, và bật Auto-Renew `yubao.online` trên `inet.vn`; (3) Tạo 1 tài khoản email demo không bật 2FA cho kiểm duyệt viên Store. | Đánh dấu chốt `Q1–Q6` trong `DANH-SACH-QUYET-DINH.md` + xác nhận đã gửi thử email vào `privacy@yubao.online` thành công. |
| **0.3** | **Tab K** | Bước 0.1 & 0.2 xong | Chạy trọn bộ kiểm định cục bộ trên chính commit đóng băng (`HEAD`): `npx tsc --noEmit`, `npm run prereq:check`, `npm run qa:content`, `npm run qa:audio`, `npm run qa:readings`, `npm run qa:strokes`, `npm run qa:fonts`, `npm run qa:regression`, `npm run qa:profile`, `npm run qa:secrets`, `npm run qa:xss`, `npm run qa:assets`, `npm run qa:anonymity`, `npm test` *(gồm bước tách 3 test nặng `maxForks=1`)*, `npm run build`, `npm run qa:strokes:dist`, `npm run qa:fonts:dist`, `npm run qa:assets:dist`, `npm run ops:verify-dist`. | Toàn bộ 19 lệnh trả **exit code 0**, lưu log kết quả vào `BAO-CAO-CONG-PHIEN.md` và ghi trạng thái vào `docs/audit/trang-thai/TAB-K.md`. |

---

## GIAI ĐOẠN 1 — DEPLOY XANH LÊN PRODUCTION (`GITHUB PAGES`)

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **1.1** | **User** | Bước 0.3 xanh 100% cục bộ | Bấm **Push origin** (GitHub Desktop) đẩy toàn bộ commit đóng băng lên nhánh `main` của remote GitHub. Ghi lại **7 ký tự đầu của commit SHA `HEAD`** (`TARGET_SHA`). | Remote `origin/main` trùng khớp `TARGET_SHA` trên trang GitHub repo. |
| **1.2** | **Tab K** *(User theo dõi)* | Bước 1.1 vừa push | Mở **GitHub → Actions → `Deploy Yubao Lang to GitHub Pages`** (`deploy-pages.yml`): theo dõi đủ 2 job **`build`** (10 bước QA + `npm test` + `npm run build` + `ops:verify-dist`) và **`deploy`** (`deploy-pages@v4` + bước `Post-deploy live verification` chạy `scripts/verify-live-deploy.mjs --expected-sha`). | Workflow run hiện dấu **tích xanh (Success)** cho cả 2 job `build` & `deploy`, mục *Summary* hiển thị đúng `Verified Commit SHA: <TARGET_SHA>` (lưu URL run ID). |

> **Nếu Giai đoạn 1 báo ĐỎ:** DỪNG NGAY chuỗi ra mắt, không chạy Giai đoạn 2–4; giao đúng Tab chủ sửa lỗi theo log CI rồi lặp lại từ Bước 0.3.

---

## GIAI ĐOẠN 2 — KIỂM BẢN LIVE KHỚP `HEAD` & UAT ĐIỆN THOẠI THẬT

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **2.1** | **Tab K** | Bước 1.2 xanh | Chạy đối chiếu độc lập bản chính live từ máy local:<br>`npm.cmd run qa:live -- --url https://yubao.online --expected-sha HEAD --retries 6 --delay-ms 10000`<br>`npm.cmd run qa:domain-tls` | Cả 2 lệnh **PASS (`0` issues)**: `release-meta.json` trả đúng `commitSha = TARGET_SHA`, `audioCacheName = yubao-lang-audio-v4` (sau khi nâng `YL-048`), `/content/en/stage-1/words.json` trả **`404`**, TLS & tên miền còn hạn > 60 ngày. |
| **2.2** | **Tab K** *(hoặc User)* | Bước 2.1 PASS | Kiểm tra trực tiếp trên trình duyệt ẩn danh (chưa đăng nhập):<br>1. `https://yubao.online/privacy` (HTTP `200`, HTML tĩnh không redirect, 0 chuỗi `[CẦN USER ĐIỀN]`).<br>2. `https://yubao.online/#/privacy` (HTTP `200`, đủ 6 mục NĐ 13 + mục 7 COPPA).<br>3. `https://yubao.online/manifest.webmanifest` (0 chuỗi `"Duolingo"`). | Ảnh chụp hoặc output HTTP `200` xác nhận đủ 3 URL sạch 100%. |
| **2.3** | **User** | Bước 2.2 PASS | Thực hiện [CHECKLIST-UAT.md](CHECKLIST-UAT.md) (**19 kịch bản**) trên **1 iPhone thật** (Safari + PWA + mở thử qua Zalo/Messenger) và **1 Android thật** (Chrome): bắt buộc chạy đủ **9/9 kịch bản P0** (`UAT-01 → UAT-09`) và **7/7 P1** (`UAT-10 → UAT-16`). | Biên bản cuối `CHECKLIST-UAT.md` ghi rõ `TARGET_SHA`, **9/9 P0 PASS**, **7/7 P1 PASS** (mọi lỗi P0 phải sửa & quay lại Giai đoạn 0). |

---

## GIAI ĐOẠN 3 — ĐỒNG BỘ GƯƠNG DỰ PHÒNG (`CLOUDFLARE PAGES`)

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **3.1** | **Tab K** *(tự động nếu CI đã gắn `CLOUDFLARE_API_TOKEN`, hoặc chạy tay)* | Giai đoạn 2 PASS 100% | Nếu CI chưa gắn 2 secret Cloudflare, đẩy thủ công đúng bản `dist/` của `TARGET_SHA`:<br>`npm.cmd run build`<br>`npm.cmd run ops:verify-dist`<br>`npx.cmd --yes wrangler pages deploy dist --project-name=yubao-lang-mirror --branch=main --commit-dirty=true` *(kiểm tổng số tệp upload vẫn `< 20.000` theo trần Cloudflare Pages Free)* | Log Wrangler báo **Success** kèm URL snapshot `https://<id>.yubao-lang-mirror.pages.dev` và tổng tệp `< 20.000`. |
| **3.2** | **Tab K** | Bước 3.1 xong | Chạy cổng đối chiếu ngang hàng nghiêm ngặt giữa gương và bản chính:<br>`npm.cmd run qa:mirror -- --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online --strict-sha` | Lệnh trả **PASS (`exit 0`)**: `commitSha`, `bundleDigest`, `releaseId`, `swCacheName`, `audioCacheName`, `strokeFilesCount`, `audioFilesCount` **khớp 100%** giữa `yubao.online` và `yubao-lang-mirror.pages.dev`, và `/content/en/stage-1/words.json` trả `404` trên cả 2 đầu. Ghi 1 dòng nhật ký vào `RUNBOOK-FAILOVER.md` Mục 6. |

> **Nếu User chọn `PA-0` (Web/PWA 0 đồng theo `D-14`):** Quy trình phát hành **HOÀN TẤT THÀNH CÔNG** tại cuối Bước 3.2! Chuyển thẳng sang Bước 5.3 (giám sát hậu ra mắt).

---

## GIAI ĐOẠN 4 — ĐÓNG GÓI & NỘP STORE *(chỉ chạy khi User chọn `PA-1` hoặc `PA-2`)*

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **4.1** | **Tab B + Tab C/Thiết kế** *(User duyệt)* | Bước 3.2 PASS | Xuất trọn bộ đồ hoạ Store theo [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) chụp từ **đúng bản live `TARGET_SHA`**: `play-icon-512.png` (`512×512`), `feature-graphic-vi/en-1024x500.png` (`1024×500`), bộ 6 screenshots `1080×1920` (VI+EN) *(+ `appstore-icon-1024.png` RGB không alpha & screenshots `1320×2868` nếu nộp iOS)*. | Kiểm header PNG đạt chuẩn (đúng kích thước, không alpha cho Apple/Feature Graphic, 0 chuỗi cấm `"Duolingo"` / `"HSK/CEFR/JLPT"`). |
| **4.2** | **Tab B + Tab K + User** | Bước 4.1 xong + User đã lập tài khoản Store (`\$25` Play / `\$99/năm` Apple) | **Nhánh `PA-1` (Google Play Android TWA):** Làm theo [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md) *(Bước 1 phía B & K đã chuẩn bị sẵn manifest, icon maskable, `public/.nojekyll`, `.gitignore`, `npm run qa:twa`)*: sinh `.aab` + Upload Keystore (lưu ngoài Git!), đẩy bản thử lên Play Console lấy **App Signing SHA-256**, tạo `public/.well-known/assetlinks.json`, push deploy xanh (lặp nhanh Bước 1.2 + 3.2), chạy `npm run qa:twa:live` và cài thử trên Android thật xác nhận ẩn hoàn toàn thanh URL Chrome.<br>**Nhánh `PA-2` (Apple iOS Capacitor):** Tách remote base URL 183 MB audio, đáp ứng Guideline 4.2 + 4.8 (Sign in with Apple hoặc ẩn Google Sign-In trên iOS), khai `Info.plist`, build & ký `.ipa` trên macOS/Xcode, upload TestFlight. | Tệp `.aab` ký hợp lệ nạp xanh lên Google Play Console (không lỗi cảnh báo chính sách) + `https://yubao.online/.well-known/assetlinks.json` trả HTTP `200` khớp SHA-256 App Signing (cả trên gương Cloudflare!) + cài test trên Android thật chạy toàn màn hình không thanh URL. |
| **4.3** | **User** *(Gaia kiểm chéo)* | Bước 4.2 xong + đối chiếu [CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md) | Điền trọn vẹn trên Console từ 2 tài liệu đã soạn sẵn:<br>1. Metadata VI+EN, từ khoá & App Review Notes từ [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md).<br>2. Data Safety / App Privacy từ [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md) *(sau khi user đã xác nhận 5 mục `CHƯA CÓ CĂN CỨ` trên Firebase Console)*.<br>3. Khai URL Privacy Policy = `https://yubao.online/privacy`, bảng phân loại độ tuổi IARC / Age Rating, tải lên bộ ảnh Bước 4.1. | Mọi thẻ kiểm tra trên Play Console (*Dashboard → App content*) / App Store Connect hiện xanh, không còn lỗi thiếu trường bắt buộc. |
| **4.4** | **User** | Bước 4.3 xong | **Google Play tài khoản cá nhân mới:** Bấm phát hành **Closed Testing** (mời ≥ 12 tester Android thật chạy liên tục đủ **14 ngày**) → sau khi mở khoá Production mới bấm **Send for review (Production)**.<br>**Google Play tài khoản cũ / tổ chức hoặc Apple App Store:** Bấm **Submit for Review**. | Trạng thái trên Console chuyển sang **`In review`** (chụp màn hình xác nhận kèm số hiệu versionCode / build number & `TARGET_SHA`). |

---

## GIAI ĐOẠN 5 — THEO DÕI DUYỆT, PHẢN HỒI KIỂM DUYỆT VIÊN & HẬU RA MẮT 72 GIỜ

| Bước | Ai làm | Điều kiện tiên quyết | Thao tác thực hiện | Bằng chứng xác nhận xong |
|---|---|---|---|---|
| **5.1** | **User + Gaia** | Bước 4.4 đang `In review` | Kiểm tra email & mục *Policy status / Resolution Center* mỗi 12 giờ trong suốt thời gian chờ duyệt (thường 1–7 ngày với Google Play, 1–3 ngày với Apple):<br>- Nếu bị hỏi về **Micro / Trẻ em / Tài khoản demo**: trả lời ngay bằng trích dẫn từ [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md) Mục 4.<br>- Nếu bị từ chối vì **lỗi kỹ thuật** (`assetlinks.json`, Data Safety, Guideline 4.2/4.8): Gaia mở mã xử lý gấp cho đúng Tab chủ, vá xong quay lại Giai đoạn 1→3 rồi nộp bản build kế tiếp (`versionCode + 1`). | Trạng thái Store chuyển sang **`Published / Ready for Distribution`** (lưu link Store công khai). |
| **5.2** | **User** | Bước 5.1 `Published` | Tải ứng dụng thật trực tiếp từ cửa hàng Google Play / App Store về máy thật, chạy nhanh kiểm chứng sống 5 phút: vào Bài 1 chế độ Khách, nghe audio, kiểm ẩn thanh URL Chrome (TWA), kiểm đăng nhập/xoá tài khoản test. | Ứng dụng cài từ Store mở chạy mượt, không vỡ giao diện hay lỗi đăng nhập OAuth. |
| **5.3** | **Tab K + User** | Hậu ra mắt **72 giờ** | Theo dõi tự động `.github/workflows/monitor-live.yml` (chạy 6 giờ/lần: `qa:live`, `qa:domain-tls`), kiểm hộp thư `privacy@yubao.online` xem có phản hồi/yêu cầu xoá dữ liệu nào của phụ huynh không, và theo dõi bảng lỗi crash/ANR trên Console.<br>- **Nếu bản live gãy nghiêm trọng:** Tab K chạy ngay `Actions → Rollback Yubao Lang Production (YL-122)` (gãy code/data) hoặc User chuyển DNS 1 bước theo [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md) (nếu GitHub Pages sập). | Sau 72 giờ: `monitor-live.yml` xanh 12/12 chu kỳ liên tiếp, 0 sự cố P0, 0 yêu cầu pháp lý tồn đọng quá 72h. Kết thúc đợt ra mắt & mở khoá nhánh `main` cho đợt tính năng kế tiếp. |
