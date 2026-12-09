# CHỈ MỤC TỔNG KẾT HỒ SƠ DỰ ÁN (`docs/audit/`) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Ngày lập / Ảnh chụp:** 09/12/2026 (sau commit `55197244`, kiểm kê đầy đủ **100% = 68/68 tệp** trong `docs/audit/`).
- **Mục đích:** Điểm xuất phát duy nhất để **bàn giao dự án**, **Gaia nghiệm thu**, và **user chốt phát hành Web/PWA & nộp Google Play / Apple App Store**.

---

## 0. Đường đi nhanh cho User (5 tệp cần đọc theo đúng thứ tự ngày mai)

1. **[DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md)** *(2 phút)* — Chọn 1 trong 3 phương án đóng gói (`PA-0` Web/PWA \$0 · `PA-1` Android TWA \$25 khuyến nghị · `PA-2` Capacitor Android+iOS) & trả lời 4 câu phiếu chốt ở Mục 6.
2. **[CHECKLIST-UAT.md](CHECKLIST-UAT.md)** *(30 phút trên iPhone & Android thật)* — Tự kiểm 18 kịch bản (8 P0 chặn phát hành, đặc biệt `UAT-05/06` âm thanh & micro iPhone thật).
3. **[HO-SO-STORE.md](HO-SO-STORE.md)** + **[BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md)** — Điền các ô `[CẦN USER ĐIỀN]` (chủ thể pháp lý, email thật `privacy@yubao.online`, vùng Firestore) và đối chiếu 5 mục `CHƯA CÓ CĂN CỨ` trên Firebase Console.
4. **[NOI-DUNG-STORE.md](NOI-DUNG-STORE.md)** + **[SPEC-ANH-STORE.md](SPEC-ANH-STORE.md)** — Lấy văn bản VI+EN bản cuối và xuất đủ bộ ảnh (`icon 1024×1024` RGB, `feature graphic 1024×500`, `6 screenshots`).
5. **[CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md)** + **[DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md)** — Xác nhận toàn bộ mục chặn (`YL-100` UI `MockTestScreen.ts`, nâng `SW_AUDIO_CACHE_NAME` `v4`) đã xanh trước khi bấm Submit.

---

## Nhóm 1 — Hồ sơ Nộp Store, Pháp lý & Nghiệm thu Người dùng (7 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái hiện tại | Ghi chú hành động |
|---|---|---|---|
| [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md) | Văn bản niêm yết Google Play & App Store (VI + EN), từ khoá, Review Notes & chuỗi xin quyền iOS | **Bản cuối (Lượt N-2)** | Sẵn sàng sao chép lên Console; chỉ còn điền 3 ô `[CẦN USER ĐIỀN]` (tài khoản demo + email hỗ trợ thật) ở Mục 4 |
| [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) | Đặc tả bộ ảnh Store: Icon `1024×1024`/`512×512`/`180×180`, Feature Graphic `1024×500`, 6 Screenshots VI+EN | **Bản cuối (Lượt N-2)** | Sẵn sàng giao sản xuất ảnh \$0 bằng Playwright/SVG từ UI thật |
| [DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md) | So sánh Web/PWA thuần vs PWABuilder/TWA vs Capacitor (chi phí, tài khoản, rủi ro từ chối, công sức) | **Chờ user chốt** | Có Phiếu chốt 2 phút (Mục 6) cho user quyết ngày mai |
| [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md) | Bản điền sẵn trọn bộ 14 nhóm Google Play Data Safety & 14 nhóm Apple App Privacy có căn cứ dòng code | **Bản cuối · 5 mục chờ xác minh** | 5 mục ngoài code (Firebase/reCAPTCHA SDK, Apple/Google Speech, CDN log, Firestore region, Families Policy) ghi rõ `CHƯA CÓ CĂN CỨ` |
| [HO-SO-STORE.md](HO-SO-STORE.md) | Dự thảo Chính sách Bảo vệ Dữ liệu Cá nhân (NĐ 13 + COPPA) & bảng căn cứ dữ kiện gốc | **Chờ user điền thông tin pháp lý** | Đã đồng bộ kỹ thuật lên `public/privacy/index.html` (`29561788`); còn các trường `[CẦN USER ĐIỀN]` |
| [CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md) | 40 hạng mục kiểm duyệt Go/No-Go chia 6 nhóm A–F cho Web/PWA, Google Play & App Store | **Tài liệu cổng nộp** | Lưu ý: sau khi lập ở `12b135e1`, các mục `A3/A4/A5/A6/C2` (`#/privacy`, `/privacy`, `DeleteAccountModal`, `ParentGate`, dọn `"Duolingo"`) đã được Tab B thi công; còn chặn chính `YL-100` UI, `SW v4`, đồ hoạ & đóng gói native |
| [CHECKLIST-UAT.md](CHECKLIST-UAT.md) | 18 kịch bản kiểm thử trên iPhone & Android thật (8 P0 · 6 P1 · 4 P2) kèm biên bản ký chốt | **Sẵn sàng chạy UAT** | User dùng để nghiệm thu trực tiếp trên thiết bị vật lý |

---

## Nhóm 2 — Điều phối Dự án, Sổ Lỗi & Báo Cáo Kiểm Toán Gốc (12 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái hiện tại | Ghi chú |
|---|---|---|---|
| [CHI-MUC-HO-SO.md](CHI-MUC-HO-SO.md) | Chỉ mục tổng kết toàn bộ 68 tệp trong `docs/audit/` | **Bản cuối (Lượt N-5)** | Tài liệu này |
| [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md) | Sổ cái trạng thái duy nhất toàn bộ mã `YL-*` & `DT2-*` | **Sổ sống (đang cập nhật)** | Chỉ Gaia có quyền lật `ĐÃ ĐÓNG` |
| [BAO-CAO-TONG-HOP.md](BAO-CAO-TONG-HOP.md) | Báo cáo kiểm toán tổng hợp gốc (408 KB) — nguồn luật QĐ1–QĐ10 & số đo nền | **Tài liệu gốc đã chốt** | Luật bất biến cho mọi thiết kế |
| [SO-LOI-DOT-1.md](SO-LOI-DOT-1.md) | Sổ lỗi Đợt 1 (`YL-001 → YL-156`) & 14 quyết định kiểm toán `D-01 → D-14` | **Tài liệu gốc đã chốt** | `D-11` đã bị huỷ bởi quyết định chốt Edge TTS 09/12/2026 |
| [SO-LOI-DOT-2.md](SO-LOI-DOT-2.md) | Sổ lỗi Đợt 2 (`DT2-001 → DT2-080`) | **Tài liệu gốc đã chốt** | Nguồn số liệu chính xác cho Khối A/B/C/K |
| [XU-LY-RUI-RO.md](XU-LY-RUI-RO.md) | Phân loại toàn bộ 102/102 mã rủi ro `YL-039 → YL-141` vào 4 nhóm `(a)/(b)/(c)/(d)` | **Hoàn tất 102/102 mã** | Cơ sở sinh toàn bộ 20 `SPEC-YL-*` và `BANG-QUYET-DINH-RUI-RO.md` |
| [BANG-QUYET-DINH-RUI-RO.md](BANG-QUYET-DINH-RUI-RO.md) | 13 mã nhóm `(b)` chấp nhận rủi ro trình user/Gaia duyệt | **Đã xử lý xong** | Gaia đã chốt đóng cụm nhóm `(b)` ở `1493663b` / `f5e5cabc` |
| [BANG-UU-TIEN.md](BANG-UU-TIEN.md) | Chấm 3 trục toàn bộ 52 mã `CHƯA LÀM` (36 `LÀM` · 16 `RÚT`) + thứ tự ăn mã A/B/C/K | **Bản cuối (tại `c6c3a807`)** | Phục vụ lập kế hoạch đợt thi công sau phát hành V1 & rút gọn bảng |
| [DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md) | Bảng đối chiếu code thật vs SPEC hỗ trợ Gaia nghiệm thu (trích dẫn `file:dòng`) | **Cập nhật Đợt 4 (Lượt N-1)** | Tài liệu kỹ thuật hỗ trợ Gaia, không thay phán quyết |
| [GOI-CHIA-VIEC.md](GOI-CHIA-VIEC.md) | Tài liệu phân gói công việc giữa các Tab A/B/C/K/N | **Tham chiếu vận hành** | Phân định ranh giới quyền đụng file |
| [KHOI-AM-THANH.md](KHOI-AM-THANH.md) | Ghi chú quy chuẩn khối âm thanh & QA audio | **Tham chiếu Khối C** | Dùng cùng `qa:audio` & quy trình Whisper |
| [pilot-package.md](pilot-package.md) | Gói thiết kế pilot ban đầu (73 KB) | **Tài liệu tham chiếu lịch sử** | Lưu vết quá trình thiết kế ban đầu |

---

## Nhóm 3 — Cổng Phát Hành & Vận Hành Hạ Tầng — Khối K (3 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái hiện tại | Ghi chú |
|---|---|---|---|
| [CHECKLIST-PHAT-HANH.md](CHECKLIST-PHAT-HANH.md) | Cổng kiểm phát hành kỹ thuật trước & sau deploy | **Đang áp dụng** | Khớp CI `.github/workflows/deploy-pages.yml` |
| [BAO-CAO-CONG-PHIEN.md](BAO-CAO-CONG-PHIEN.md) | Báo cáo kết quả chạy toàn bộ cổng CI phiên hiện tại | **Hoàn tất (`046e65e9`)** | Bằng chứng xanh các cổng tự động của Khối K |
| [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md) | Quy trình chuyển hướng dự phòng sang mirror Cloudflare Pages (`yubao-lang-mirror.pages.dev`) | **Hoàn tất (`330d672e`, `YL-119`)** | Đã xác minh live mirror `yubao-lang-mirror.pages.dev` |

---

## Nhóm 4 — 4 Đặc tả Tính năng Lớn & Backfill (đã được Gaia duyệt & đồng bộ Lượt N-3)

| Tệp đặc tả | Mã phạm vi | Trạng thái SPEC | Trạng thái thi công hiện tại |
|---|---|---|---|
| [SPEC-THANH-DIEU.md](SPEC-THANH-DIEU.md) | `YL-142`, `YL-143`, `YL-144` | **Đã duyệt · Đồng bộ N-3** | `CHƯA LÀM` *(GĐ1 sẵn sàng; GĐ2 chờ `YL-012`; GĐ3 khoá cứng sau `D-08`)* |
| [SPEC-BOT-LOI.md](SPEC-BOT-LOI.md) | `YL-145`, `YL-146`, `YL-147` | **Đã duyệt · Đồng bộ N-3** | `CHƯA LÀM` *(GĐ1 sẵn sàng; GĐ2 sau GĐ1; GĐ3 chờ `YL-012` + `YL-143`)* |
| [SPEC-BACKFILL.md](SPEC-BACKFILL.md) | `YL-150`, `YL-151`, `YL-152` | **Đã duyệt · Đồng bộ N-3** | `CHƯA LÀM` *(đã sẵn sàng nối ngay vào `YL-153` `GrammarSpotlight` và bảo toàn `ageBand` `DT2-004`)* |
| [SPEC-VONG-HOC.md](SPEC-VONG-HOC.md) | `YL-153`, `YL-154`, `YL-155`, `YL-156` | **Đã duyệt · Đồng bộ N-3** | **`YL-153` & `YL-154(a)` đã thi công** (`CHỜ NGHIỆM THU`); còn `YL-154(b/c/d)`, `YL-155`, `YL-156` `CHƯA LÀM` |

---

## Nhóm 5 — 20 Đặc tả Mã Rủi Ro Chi Tiết (`SPEC-YL-*`)

| Tệp đặc tả | Mã | Trạng thái SPEC | Trạng thái thi công trên cây (`55197244`) |
|---|---|---|---|
| [SPEC-YL-039-SAFARI-ITP.md](SPEC-YL-039-SAFARI-ITP.md) | `YL-039` (+ `053`) | Đã duyệt | **Đã thi công** (`56335320`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-042-TIEN-BO-3-LOP.md](SPEC-YL-042-TIEN-BO-3-LOP.md) | `YL-042` (+ `127`) | Đã duyệt | **Đã thi công** (`a893e081` + `29561788`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-043-RADIO-NGHE-MU.md](SPEC-YL-043-RADIO-NGHE-MU.md) | `YL-043` | Đã duyệt | **Đã thi công** (`3b7d22b2`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-046-THANH-3-GIONG-MAU.md](SPEC-YL-046-THANH-3-GIONG-MAU.md) | `YL-046` | Đã duyệt | **Đã thi công trọn C+A** (`94232ed4` + `11878890`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-048-TEN-RIENG-LATIN-ZH.md](SPEC-YL-048-TEN-RIENG-LATIN-ZH.md) | `YL-048` | Đã duyệt | **Xong C (`8f567e54`), chờ Tab K nâng `SW_AUDIO_CACHE_NAME` `v4`** |
| [SPEC-YL-052-INAPP-WEBVIEW.md](SPEC-YL-052-INAPP-WEBVIEW.md) | `YL-052` | Đã duyệt | **`ĐÃ ĐÓNG`** (`8da402bc`, Gaia lượt 8) |
| [SPEC-YL-054-QUYEN-MICRO-OS.md](SPEC-YL-054-QUYEN-MICRO-OS.md) | `YL-054` | Đã duyệt | **Đã thi công** (`0abbe5c8`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md](SPEC-YL-064-AUDIO-AUTOPLAY-INTERRUPTED.md) | `YL-064` (+ `063/066/070`) | Đã duyệt | **Đã thi công** (`a8df99c2`, `CHỜ NGHIỆM THU` — lệch nhỏ `LangLessonScreen`) |
| [SPEC-YL-071-MIC-LEVEL-METER-SNR.md](SPEC-YL-071-MIC-LEVEL-METER-SNR.md) | `YL-071` | Đã duyệt | **Đã thi công** (`48fb6958`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md](SPEC-YL-078-LUU-NHAP-PHIEN-HOC.md) | `YL-078` (+ `057/059`) | Đã duyệt | **Đã thi công trọn B+A** (`76bb92b0` + `ceadee60`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md](SPEC-YL-084-QUOTA-STORAGE-SILENT-FAIL.md) | `YL-084` (+ `DT2-049/YL-055`) | Đã duyệt | **Đã thi công trọn A+B** (`d04ce6b7` + `ae7e1daa` + `34a7624e`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-090-XAC-NHAN-DANG-XUAT.md](SPEC-YL-090-XAC-NHAN-DANG-XUAT.md) | `YL-090` | Đã duyệt | **Đã thi công trọn B+A** (`86adb4c1` + `9dd26ca4`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-096-XOA-TAI-KHOAN.md](SPEC-YL-096-XOA-TAI-KHOAN.md) | `YL-096` | Đã duyệt | **Đã thi công trọn A+B** (`4081c26d` + `64b9578d` + `a21a2dcc`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md](SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md) | `YL-097` (`DT2-024/037/038/041`) | **Đã duyệt · Đồng bộ N-3** | **3/4 cụm đã xong** (`DT2-024/038/041` `CHỜ NGHIỆM THU`), chỉ còn **`DT2-037`** (`CHƯA LÀM`) |
| [SPEC-YL-099-CHONG-HOC-TU-NHIEU.md](SPEC-YL-099-CHONG-HOC-TU-NHIEU.md) | `YL-099` (+ `YL-027`) | Đã duyệt | **Đã thi công** (`01e022ca`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-100-DE-THI-THU-NOI-BO.md](SPEC-YL-100-DE-THI-THU-NOI-BO.md) | `YL-100` | Đã duyệt | **Xong 100% engine A** (`7900b579` + `7692c5f5`), **chờ Tab B nối `MockTestScreen.ts`** |
| [SPEC-YL-111-FONT-CJK-GLYPH.md](SPEC-YL-111-FONT-CJK-GLYPH.md) | `YL-111` (gộp `DT2-020`) | **Đã duyệt · Đồng bộ N-3** | `CHƯA LÀM` *(đang có tệp khởi tạo nháp trong working tree)* |
| [SPEC-YL-135-VONG-DOI-GIONG-NOI.md](SPEC-YL-135-VONG-DOI-GIONG-NOI.md) | `YL-135` (`D-13`) | Đã duyệt | **Đã thi công trọn B+A** (`b439cf47` + `a21a2dcc`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-140-COPPA-TRE-EM.md](SPEC-YL-140-COPPA-TRE-EM.md) | `YL-140` | Đã duyệt | **Đã thi công trọn B+A** (`3af24447` + `a21a2dcc` + `29561788`, `CHỜ NGHIỆM THU`) |
| [SPEC-YL-141-NGHI-DINH-13.md](SPEC-YL-141-NGHI-DINH-13.md) | `YL-141` | Đã duyệt | **Đã thi công trọn B+A + trang tĩnh `/privacy`** (`e88b14e5` + `a21a2dcc` + `29561788`, `CHỜ NGHIỆM THU`) |

---

## Nhóm 6 — Bằng chứng Kiểm định Nội dung & Âm thanh (22 tệp — Khối C / QA)

| Nhóm mã | Tệp bằng chứng | Mục đích & Trạng thái |
|---|---|---|
| **`DT2-008`** | [dt2-008-child-copy-rewrites.md](dt2-008-child-copy-rewrites.md) | Danh sách biên tập văn phong dễ hiểu cho trẻ em *(bằng chứng lưu trữ)* |
| **`DT2-013 / 014 / 015`** | [dt2-013-whisper-results.json](dt2-013-whisper-results.json) · [dt2-014-orphan-resolution.json](dt2-014-orphan-resolution.json) · [dt2-015-nearmatch-verification.json](dt2-015-nearmatch-verification.json) | Kết quả chép kiểm Whisper, xử lý tệp audio mồ côi & xác minh khớp gần đúng *(đã nghiệm thu)* |
| **`DT2-016`** *(6 tệp)* | [dt2-016-human-ear-19.json](dt2-016-human-ear-19.json) · [dt2-016-human-ear-19.md](dt2-016-human-ear-19.md) · [dt2-016-human-ear-review.html](dt2-016-human-ear-review.html) · [dt2-016-priority-recheck.json](dt2-016-priority-recheck.json) · [dt2-016-round2-regen-results.json](dt2-016-round2-regen-results.json) · [dt2-016-single-word-verdicts.json](dt2-016-single-word-verdicts.json) | Bộ bằng chứng kiểm âm thanh từ đơn ZH qua Whisper + F0 + nghe kiểm tai người 19 ca & đợt sinh lại vòng 2 (`e03b6cd8`) |
| **`DT2-031 / 035 / 039`** | [dt2-031-ja-whisper-results.json](dt2-031-ja-whisper-results.json) · [dt2-035-track-knownpercent-report.json](dt2-035-track-knownpercent-report.json) · [dt2-039-generation-plan.json](dt2-039-generation-plan.json) · [dt2-039-pilot-whisper-results.json](dt2-039-pilot-whisper-results.json) | Bằng chứng Whisper câu JA, báo cáo `knownPercent` track phụ, kế hoạch & pilot sinh 100% MP3 EN/JA (`DT2-039` ĐÃ ĐÓNG) |
| **`YL-046`** | [zh-tone3-f0-catalog.json](zh-tone3-f0-catalog.json) · [yl-046-regen-results.json](yl-046-regen-results.json) | Danh mục đo F0 đầy đủ 84 từ đơn thanh 3 ZH & kết quả sinh lại `好` (4,38 st deep) + 5 từ reject |
| **`YL-048`** | [yl-048-affected-audio.json](yl-048-affected-audio.json) · [yl-048-whisper-verify.json](yl-048-whisper-verify.json) | Manifest 496 MP3 bị ảnh hưởng tên riêng Latin ZH & bằng chứng chép kiểm Whisper 30/30 PASS |
| **`YL-067`** | [yl-067-loudness-report.json](yl-067-loudness-report.json) | Báo cáo chuẩn hoá âm lượng loudness (LUFS) cho kho âm thanh |
| **`YL-073`** | [yl-073-polyphone-audit.json](yl-073-polyphone-audit.json) · [yl-073-regen-whisper-results.json](yl-073-regen-whisper-results.json) | Kiểm toán đủ 55/55 ca đa âm ZH / kanji JA & kết quả Whisper sau sinh lại 45 MP3 |
| **Ánh xạ nguồn ZH** | [zh-audio-source-map.json](zh-audio-source-map.json) | Bản đồ nguồn âm thanh ZH (4,85 MB) phục vụ đối chiếu `qa:audio` & `YL-038` |
