# CHỈ MỤC TỔNG KẾT HỒ SƠ DỰ ÁN (`docs/audit/`) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (sau commit `5cd015a5`, kiểm kê đầy đủ **100% = 74/74 tệp** trong `docs/audit/`).
- **Trạng thái sổ cái tổng thể:** `169 ĐÃ ĐÓNG` · `9 ĐÃ RÚT` · `33 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `27 CHƯA LÀM` *(trong đó chỉ còn 11 mã `LÀM` nội dung Khối C + 16 mã đề xuất `RÚT`/`HOÃN V2` theo `BANG-UU-TIEN.md`)*.

---

## 0. Đường đi nhanh cho User ngày mai (6 tài liệu theo đúng trình tự ra mắt)

1. **[DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md)** *(5 phút)* — Bảng gom **10 quyết định duy nhất đang treo** (6 của User + 4 của Gaia: chọn gói Store `PA-0/1/2`, Families Policy, SMS OTP, `YL-011`/`DT2-061/062`, rút/hoãn V2).
2. **[DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md)** + **[RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md)** — Chi tiết so sánh gói Store & quy trình ngày ra mắt trọn gói 6 giai đoạn.
3. **[CHECKLIST-UAT.md](CHECKLIST-UAT.md)** — Chạy 18 kịch bản trên iPhone & Android thật (bắt buộc 8/8 P0 PASS).
4. **[HO-SO-STORE.md](HO-SO-STORE.md)** + **[BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md)** — Điền thông tin pháp lý thật & đối chiếu 5 mục `CHƯA CÓ CĂN CỨ` trên Firebase Console.
5. **[NOI-DUNG-STORE.md](NOI-DUNG-STORE.md)** + **[SPEC-ANH-STORE.md](SPEC-ANH-STORE.md)** + **[HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md](HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md)** — Sản xuất ảnh, đóng gói `.aab` TWA, tạo `assetlinks.json` và điền Console.
6. **[CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md)** — Rà cổng Go/No-Go cuối cùng trước khi bấm Submit.

---

## Nhóm 1 — Bộ Hồ sơ Nộp Store & Ra Mắt (9 tệp — Trạng thái chi tiết Đã xong / Còn thiếu)

| Tệp tài liệu | Trạng thái | Đã xong gì | Còn thiếu gì (trước khi bấm nộp Store) |
|---|---|---|---|
| **[HO-SO-STORE.md](HO-SO-STORE.md)** | **Xong dự thảo kỹ thuật · Chờ User điền** | Hoàn thiện dự thảo Chính sách riêng tư (NĐ 13 + COPPA song ngữ) & bảng căn cứ dữ kiện đối chiếu từng dòng code; phía kỹ thuật đã dựng xong `public/privacy/index.html`, `#/privacy`, `ParentGateModal`, `DeleteAccountModal` | **User điền 4 trường `[CẦN USER ĐIỀN]`:** (1) tên chủ thể pháp lý, (2) ngày hiệu lực, (3) xác nhận hộp thư thật `privacy@yubao.online`, (4) vùng máy chủ Firestore thật từ Firebase Console; thủ tục DPIA/A05 ngoài code (khi mở rộng quy mô VN) |
| **[NOI-DUNG-STORE.md](NOI-DUNG-STORE.md)** | **Bản cuối — Sẵn sàng sao chép** | Hoàn thiện 100% văn bản VI + EN đúng trần ký tự Apple/Google, từ khoá, 0 nhãn hiệu `"Duolingo"`, 0 chứng chỉ HSK/CEFR/JLPT giả, cập nhật 1.590 nét viết / 28 dictation / Extensive Listening ≥ 95% / Tiến độ 3 lớp, đủ Review Notes + `Info.plist` iOS + ghi chú riêng cho TWA & Capacitor | **User điền 3 ô `[CẦN USER ĐIỀN]` ở Mục 4:** email & mật khẩu tài khoản demo không bật 2FA cho kiểm duyệt viên + email hỗ trợ thật |
| **[BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md)** | **Xong 100% phần có căn cứ code · 5 mục chờ xác minh** | Điền sẵn trọn bộ **14 nhóm Google Play Data Safety** & **14 nhóm Apple App Privacy** kèm căn cứ từng dòng code | **User xác minh 5 mục `CHƯA CÓ CĂN CỨ` ngoài code:** (1) bảng Data Safety chính thức của Firebase SDK/reCAPTCHA (nếu giữ SMS OTP), (2) lưu tạm Apple/Google Speech, (3) access log CDN/Firestore, (4) vùng Firestore & hộp thư thật, (5) quyết định có/không tham gia Families Policy |
| **[CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md)** | **Tài liệu cổng Go/No-Go (đã giảm bớt điểm chặn)** | Lập đủ 40 hạng mục 6 nhóm A–F. *Ghi nhận đã gỡ xong sau `12b135e1`:* `A3/A4/A5/A6` (`#/privacy`, `/privacy`, checkbox consent, `ParentGate`, `DeleteAccountModal`), `C2` (xoá `"Duolingo"`), `C3` (`YL-100` UI `4e11ed10` + `YL-042`) | **Các điểm chặn lớn còn lại trước ngày nộp:** (1) Tab K nâng `SW_AUDIO_CACHE_NAME` `v3→v4` (`YL-048`), (2) sản xuất ảnh Store (`SPEC-ANH-STORE.md`), (3) đóng gói native TWA (`assetlinks.json`, `.aab`) hoặc Capacitor, (4) chạy UAT máy thật (`CHECKLIST-UAT.md`), (5) tài khoản Play (`\$25`) / Apple (`\$99/năm` + Guideline 4.8 Sign in with Apple nếu nộp iOS) |
| **[DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md)** | **Hoàn tất · Chờ User chốt** | So sánh đủ 4 trục (chi phí, điều kiện tài khoản, rủi ro từ chối, công sức) giữa Web/PWA \$0 vs PWABuilder/TWA vs Capacitor + lộ trình 3 chặng + Phiếu chốt 2 phút | **User tick chọn** `PA-0` / `PA-1` / `PA-2` và trả lời 4 câu ở Mục 6 |
| **[HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md](HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md)** | **Sẵn sàng thi công ngay khi chốt `PA-1`** | Rà thực tế `manifest.webmanifest`, `sw.js`, `index.html`, `_headers`, `.gitignore`; hướng dẫn chi tiết từ chuẩn hoá manifest → Play Console → sinh `.aab` & Upload Keystore → `assetlinks.json` (2 SHA-256) → test Android thật | **6 mục `CHƯA KIỂM CHỨNG`** chỉ chạy được khi có thao tác thật: điểm live `pwabuilder.com`, loại tài khoản Play, App Signing SHA-256 thực tế, live HTTP `200` `assetlinks.json`, test Micro/OAuth TWA trên máy Android thật, phản hồi duyệt Families Policy |
| **[SPEC-ANH-STORE.md](SPEC-ANH-STORE.md)** | **Bản cuối — Sẵn sàng xuất ảnh** | Quy cách chi tiết Icon (`1024×1024` RGB, `512×512` maskable, `180×180`), Feature Graphic `1024×500`, 6 Screenshots VI+EN theo đúng UI/màu thật + 5 luật chống quảng cáo quá + quy trình xuất \$0 | **Chưa xuất tệp PNG thật** (hiện repo có `0` screenshot, `0` feature graphic `1024×500`, `0` icon `1024×1024` RGB & `icon-512-maskable.png`) |
| **[CHECKLIST-UAT.md](CHECKLIST-UAT.md)** | **Sẵn sàng chạy UAT** | Đủ 18 kịch bản kiểm thử trên iPhone & Android thật (8 P0 · 6 P1 · 4 P2) kèm biên bản ký chốt | **Chưa chạy thực tế** — chờ User test trên máy vật lý sau khi deploy xanh `TARGET_SHA` |
| **[RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md)** | **Bản cuối — Sẵn sàng thực thi** | Quy trình trọn gói 6 giai đoạn (`Freeze → Deploy → Live/UAT → Mirror → Store → 72h Monitor`), phân vai rõ Tab/Gaia/User, điều kiện tiên quyết & bằng chứng xác nhận từng bước | Chờ kích hoạt vào ngày ra mắt chính thức |

---

## Nhóm 2 — Điều phối Dự án, Sổ Lỗi & Báo Cáo Kiểm Toán (15 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái hiện tại |
|---|---|---|
| [CHI-MUC-HO-SO.md](CHI-MUC-HO-SO.md) | Chỉ mục tổng kết toàn bộ 74 tệp trong `docs/audit/` | **Bản cập nhật mới nhất** *(tài liệu này)* |
| [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) | Gom đủ 10 điểm đang chờ User (6) & Gaia (4) chốt + hệ quả & đề xuất Tab N | **Chờ User & Gaia tick chốt** |
| [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md) | Sổ cái trạng thái duy nhất (`169 ĐÓNG · 9 RÚT · 33 CHỜ · 27 CHƯA LÀM`) | **Sổ sống** *(chỉ Gaia chốt `ĐÃ ĐÓNG`)* |
| [BAO-CAO-TONG-HOP.md](BAO-CAO-TONG-HOP.md) | Báo cáo kiểm toán tổng hợp gốc (408 KB) — nền luật QĐ1–QĐ10 | **Tài liệu gốc đã chốt** |
| [SO-LOI-DOT-1.md](SO-LOI-DOT-1.md) | Sổ lỗi Đợt 1 (`YL-001 → YL-156`) & quyết định `D-01 → D-14` | **Tài liệu gốc đã chốt** *(Edge TTS huỷ `D-11`)* |
| [SO-LOI-DOT-2.md](SO-LOI-DOT-2.md) | Sổ lỗi Đợt 2 (`DT2-001 → DT2-080`) | **Tài liệu gốc đã chốt** |
| [XU-LY-RUI-RO.md](XU-LY-RUI-RO.md) | Phân loại đủ 102/102 mã rủi ro `YL-039 → YL-141` | **Hoàn tất 102/102 mã** |
| [BANG-QUYET-DINH-RUI-RO.md](BANG-QUYET-DINH-RUI-RO.md) | 13 mã nhóm `(b)` chấp nhận rủi ro | **Đã xử lý xong** *(Gaia đóng ở `1493663b`/`f5e5cabc`)* |
| [BANG-UU-TIEN.md](BANG-UU-TIEN.md) | Bảng ưu tiên sống cho 27 mã `CHƯA LÀM` còn lại (11 `LÀM` · 16 `RÚT/HOÃN V2`) + hàng chờ bàn giao chéo A/B/C/K | **Cập nhật sống (`5cd015a5`)** |
| [DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md) | Đối chiếu code thật vs SPEC hỗ trợ Gaia (gồm bàn giao mới `YL-011`/`YL-143`, bàn giao ngược `YL-146→A`/`YL-042→C`, `YL-142` UI xong) | **Cập nhật Đợt 6 (`5cd015a5`)** |
| [HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md) | Phân tích dead code `disableHeartsPenalty: true` (4/4 band) & 2 phương án chốt `YL-011` / `DT2-061/062` | **Chờ Gaia chốt PA-1/PA-2 (`11e53380`)** |
| [BAO-CAO-PHIEN-TAB-C.md](BAO-CAO-PHIEN-TAB-C.md) | Báo cáo tổng kết phiên nội dung & âm thanh của Tab C | **Hoàn tất (`1e64bc85`)** |
| [GOI-CHIA-VIEC.md](GOI-CHIA-VIEC.md) · [KHOI-AM-THANH.md](KHOI-AM-THANH.md) · [pilot-package.md](pilot-package.md) | Tài liệu phân gói khởi tạo, quy chuẩn âm thanh & gói pilot ban đầu | **Tham chiếu vận hành / lịch sử** |

---

## Nhóm 3 — Cổng Phát Hành & Vận Hành Hạ Tầng — Khối K (3 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái hiện tại |
|---|---|---|
| [CHECKLIST-PHAT-HANH.md](CHECKLIST-PHAT-HANH.md) | Kiểm định tên miền `yubao.online` (iNET/Cloudflare), TLS, Secrets, Firestore Rules, 10 bước CI | **Đang áp dụng (`d4050933`)** |
| [BAO-CAO-CONG-PHIEN.md](BAO-CAO-CONG-PHIEN.md) | Báo cáo xanh toàn bộ cổng CI, `YL-020` & trạng thái deploy/live/mirror | **Hoàn tất (`45440bec`)** |
| [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md) | Quy trình failover/failback 1 bước sang mirror Cloudflare Pages (`yubao-lang-mirror.pages.dev`) | **Hoàn tất (`330d672e` + sync #2 `d4050933`)** |

---

## Nhóm 4 — 4 Đặc tả Tính năng Lớn & Backfill (đã duyệt & đồng bộ Lượt N-3)

| Tệp đặc tả | Mã phạm vi | Trạng thái thi công hiện tại (`8be4d08d`) |
|---|---|---|
| [SPEC-THANH-DIEU.md](SPEC-THANH-DIEU.md) | `YL-142`, `YL-143`, `YL-144` | **`YL-142` xong engine A** (`121d2d43`, chờ UI B); `YL-143` chờ `UAT-06` `YL-012`; `YL-144` hoãn cổng `D-08` |
| [SPEC-BOT-LOI.md](SPEC-BOT-LOI.md) | `YL-145`, `YL-146`, `YL-147` | **`YL-145` & `YL-146` xong engine A** (`4700d6ca`, `198a106c` — chờ nối `backup_v3` + UI B + script K); `YL-147` chờ `YL-143` |
| [SPEC-BACKFILL.md](SPEC-BACKFILL.md) | `YL-150`, `YL-151`, `YL-152` | `CHƯA LÀM` *(đã đồng bộ N-3 nối thẳng `YL-153` & bảo toàn `ageBand` `DT2-004`)* |
| [SPEC-VONG-HOC.md](SPEC-VONG-HOC.md) | `YL-153`, `YL-154`, `YL-155`, `YL-156` | **`YL-153`**, **`YL-154(a)`**, **`YL-155` (engine A)**, **`YL-156` (A+B — cần nối `scheduleAutoCloudSync` & `LangShell`)** đều đã `CHỜ NGHIỆM THU`; còn `YL-154(b/c/d)` đang triển khai |

---

## Nhóm 5 — 20 Đặc tả Mã Rủi Ro Chi Tiết (`SPEC-YL-*`)

| Trạng thái thi công | Số lượng | Danh sách tệp đặc tả |
|---|---:|---|
| **`ĐÃ ĐÓNG`** | **1** | [SPEC-YL-052-INAPP-WEBVIEW.md](SPEC-YL-052-INAPP-WEBVIEW.md) |
| **`CHỜ NGHIỆM THU` (đã thi công đủ A+B / C)** | **16** | [SPEC-YL-039-SAFARI-ITP.md](SPEC-YL-039-SAFARI-ITP.md) · [SPEC-YL-042-TIEN-BO-3-LOP.md](SPEC-YL-042-TIEN-BO-3-LOP.md) · [SPEC-YL-043-RADIO-NGHE-MU.md](SPEC-YL-043-RADIO-NGHE-MU.md) · [SPEC-YL-046-THANH-3-GIONG-MAU.md](SPEC-YL-046-THANH-3-GIONG-MAU.md) · [SPEC-YL-054-QUYEN-MICRO-OS.md](SPEC-YL-054-QUYEN-MICRO-OS.md) · [SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md](SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md) · [SPEC-YL-071-MIC-LEVEL-METER-SNR.md](SPEC-YL-071-MIC-LEVEL-METER-SNR.md) · [SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md](SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md) · [SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md](SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md) · [SPEC-YL-090-XAC-NHAN-DANG-XUAT.md](SPEC-YL-090-XAC-NHAN-DANG-XUAT.md) · [SPEC-YL-096-XOA-TAI-KHOAN.md](SPEC-YL-096-XOA-TAI-KHOAN.md) · [SPEC-YL-099-CHONG-HOC-TU-NHIEU.md](SPEC-YL-099-CHONG-HOC-TU-NHIEU.md) · [SPEC-YL-100-DE-THI-THU-NOI-BO.md](SPEC-YL-100-DE-THI-THU-NOI-BO.md) *(đã nối UI `4e11ed10`)* · [SPEC-YL-135-VONG-DOI-GIONG-NOI.md](SPEC-YL-135-VONG-DOI-GIONG-NOI.md) · [SPEC-YL-140-COPPA-TRE-EM.md](SPEC-YL-140-COPPA-TRE-EM.md) · [SPEC-YL-141-NGHI-DINH-13.md](SPEC-YL-141-NGHI-DINH-13.md) |
| **Còn 1 mảnh cuối của Tab C/K** | **2** | [SPEC-YL-048-TEN-RIENG-LATIN-ZH.md](SPEC-YL-048-TEN-RIENG-LATIN-ZH.md) *(chờ Tab K nâng `SW_AUDIO_CACHE_NAME` `v4`)* · [SPEC-YL-111-FONT-CJK-GLYPH.md](SPEC-YL-111-FONT-CJK-GLYPH.md) *(xong A+B `51bad377`, chờ Tab C xuất 4 WOFF2 + `qa:fonts`)* |
| **Đủ điều kiện đóng gộp** | **1** | [SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md](SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md) *(4/4 cụm con `DT2-024/037/038/041` đều đã `CHỜ NGHIỆM THU`)* |

---

## Nhóm 6 — Bằng chứng Kiểm định Nội dung & Âm thanh (23 tệp — Khối C / QA)

| Nhóm mã | Tệp bằng chứng | Mục đích & Trạng thái |
|---|---|---|
| **`DT2-008`** | [dt2-008-child-copy-rewrites.md](dt2-008-child-copy-rewrites.md) | Danh sách biên tập văn phong dễ hiểu cho trẻ em |
| **`DT2-013 / 014 / 015`** | [dt2-013-whisper-results.json](dt2-013-whisper-results.json) · [dt2-014-orphan-resolution.json](dt2-014-orphan-resolution.json) · [dt2-015-nearmatch-verification.json](dt2-015-nearmatch-verification.json) | Bằng chứng Whisper, xử lý tệp mồ côi & khớp gần đúng |
| **`DT2-016`** *(6 tệp)* | [dt2-016-human-ear-19.json](dt2-016-human-ear-19.json) · [dt2-016-human-ear-19.md](dt2-016-human-ear-19.md) · [dt2-016-human-ear-review.html](dt2-016-human-ear-review.html) · [dt2-016-priority-recheck.json](dt2-016-priority-recheck.json) · [dt2-016-round2-regen-results.json](dt2-016-round2-regen-results.json) · [dt2-016-single-word-verdicts.json](dt2-016-single-word-verdicts.json) | Kiểm âm thanh từ đơn ZH qua Whisper + F0 + tai người 19 ca & sinh lại vòng 2 |
| **`DT2-031 / 035 / 039`** | [dt2-031-ja-whisper-results.json](dt2-031-ja-whisper-results.json) · [dt2-035-track-knownpercent-report.json](dt2-035-track-knownpercent-report.json) · [dt2-039-generation-plan.json](dt2-039-generation-plan.json) · [dt2-039-pilot-whisper-results.json](dt2-039-pilot-whisper-results.json) | Whisper câu JA, báo cáo `knownPercent` track phụ & sinh 100% MP3 EN/JA |
| **`YL-046 / 048 / 067 / 073`** | [zh-tone3-f0-catalog.json](zh-tone3-f0-catalog.json) · [yl-046-regen-results.json](yl-046-regen-results.json) · [yl-048-affected-audio.json](yl-048-affected-audio.json) · [yl-048-whisper-verify.json](yl-048-whisper-verify.json) · [yl-067-loudness-report.json](yl-067-loudness-report.json) · [yl-073-polyphone-audit.json](yl-073-polyphone-audit.json) · [yl-073-regen-whisper-results.json](yl-073-regen-whisper-results.json) | Catalog F0 84 từ thanh 3, manifest 496 MP3 tên riêng + Whisper 30/30, báo cáo LUFS, 55/55 đa âm ZH/JA |
| **Ánh xạ & Kiểm định phân tầng ZH** | [zh-audio-source-map.json](zh-audio-source-map.json) · [zh-audio-stratified-audit.json](zh-audio-stratified-audit.json) | Bản đồ nguồn âm thanh ZH & báo cáo kiểm định phân tầng 56/56 PASS (`fbd96184`) |
