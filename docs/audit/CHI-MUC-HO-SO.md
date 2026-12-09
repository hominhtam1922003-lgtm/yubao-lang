# CHỈ MỤC TỔNG KẾT HỒ SƠ DỰ ÁN (`docs/audit/`) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không sửa `BANG-TRANG-THAI.md`**).
- **Ngày cập nhật / Ảnh chụp:** 09/12/2026 (~20:07, hậu Lượt 11 `f33e52b4`, tách CI chống timeout `8ec09f29`, bộ `qa:twa` `ccbacfbc`, và mở sổ lỗi máy thật [SO-UAT.md](SO-UAT.md)).
- **Trạng thái sổ cái tổng thể:** **`189 ĐÃ ĐÓNG`** · **`14 ĐÃ RÚT`** *(gồm 3 mã RÚT V2 `DT2-012`/`YL-144`/`YL-147`)* · **`17 CHỜ NGHIỆM THU Lượt 12`** · **`18 CHƯA LÀM`** *(chỉ còn **8 mã `LÀM`** nội dung Khối C + 10 mã đề xuất rút/hoãn V2; xem [BANG-UU-TIEN.md](BANG-UU-TIEN.md))*.

---

## 0. Đường đi nhanh cho User & Gaia

- **Dành cho User vận hành & tự kiểm sau mỗi deploy:** [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md) *(3 phút)* + [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) *(5 phút trên điện thoại thật: nút gạt Pinyin, thẻ `谁`, đăng nhập Google)*.
- **Dành cho User chốt ra mắt & nộp Store (6 bước):**
  1. [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) — Tick chốt `Q1–Q6` & xem bảng việc đang chờ ai.
  2. [RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md) + [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md) — Quy trình ra mắt 6 giai đoạn & đặc tả thi công Android TWA.
  3. [CHECKLIST-UAT.md](CHECKLIST-UAT.md) — 19 kịch bản kiểm trên iPhone & Android thật (`9/9 P0 · 7/7 P1`).
  4. [HO-SO-STORE.md](HO-SO-STORE.md) + [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md) — Hoàn thiện thông tin pháp lý & đối chiếu 5 mục ngoài code.
  5. [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md) + [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) — Nội dung đăng tải VI+EN & đặc tả bộ ảnh.
  6. [CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md) + `BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` *(Khối K)* — Cổng Go/No-Go trước & sau khi lên Store.
- **Dành cho Gaia chạy Nghiệm thu Lượt 12:** [LUOT-12-PHAM-VI.md](LUOT-12-PHAM-VI.md) *(gói trọn 4 khối đã đánh dấu `[SẴN SÀNG KIỂM]`)* + [TIEU-CHI-KHEP-LUOT-12.md](TIEU-CHI-KHEP-LUOT-12.md) + [HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md) + đủ 5 sổ riêng `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`.

---

## Nhóm 1 — Bộ Hồ sơ Nộp Store, Vận hành & Ra Mắt (11 tệp)

| Tệp tài liệu | Trạng thái hiện tại | Còn chờ gì (Đang chờ ai?) |
|---|---|---|
| [HUONG-DAN-VAN-HANH.md](HUONG-DAN-VAN-HANH.md) | **Hoàn tất (`0f828796`)** | Sẵn sàng User dùng hằng ngày *(cập nhật trạng thái live sau khi CI xanh)*. |
| [RUNBOOK-RA-MAT.md](RUNBOOK-RA-MAT.md) | **Hoàn tất (`0f828796`)** | Chờ kích hoạt sau khi Tab B vá `ProfileScreen.ts:110`, Tab K chốt CI/SW `v4`, User bấm Push. |
| [SPEC-DONG-GOI-STORE.md](SPEC-DONG-GOI-STORE.md) | **Hoàn tất (`7f484bd4`)** | Bước 1 phía B (`5d75a36f`) & K (`qa:twa`) đã chuẩn bị sẵn; chờ **User** chốt `PA-1` & lập tài khoản Play (`\$25`). |
| [DE-XUAT-DONG-GOI-STORE.md](DE-XUAT-DONG-GOI-STORE.md) · [HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md](HUONG-DAN-DONG-GOI-TWA-PWABUILDER.md) | **Hoàn tất** | Chờ **User** chọn `PA-0 / PA-1 / PA-2` (`Q1`). |
| [HO-SO-STORE.md](HO-SO-STORE.md) | **Xong phần kỹ thuật** | Chờ **User** xác nhận tên chủ thể, hộp thư thật `privacy@yubao.online`, vùng Firestore & thủ tục DPIA/A05 (`Q5`, `Q6`). |
| [NOI-DUNG-STORE.md](NOI-DUNG-STORE.md) | **Bản cuối VI+EN** | Chờ **User** điền tài khoản demo 0-2FA & email hỗ trợ ở Mục 4. |
| [BIEU-MAU-DATA-SAFETY-PRIVACY.md](BIEU-MAU-DATA-SAFETY-PRIVACY.md) | **Xong 100% căn cứ code** | Chờ **User** xác minh 5 mục ngoài code trên Firebase Console (`Q2`, `Q3`, `Q5`). |
| [SPEC-ANH-STORE.md](SPEC-ANH-STORE.md) | **Đồng bộ mới nhất (`7f484bd4`)** | Chờ chụp 6 screenshot + feature graphic `1024×500` sau khi `yubao.online` lên bản mới (icon `180`/`512-maskable` Tab B đã làm ở `5d75a36f`). |
| [CHECKLIST-UAT.md](CHECKLIST-UAT.md) | **Hoàn tất 19 kịch bản (`0016c42b`)** | Chờ **User** test trên 1 iPhone thật + 1 Android thật sau khi bản live lên khớp `HEAD`. |
| [CHECKLIST-NOP-STORE.md](CHECKLIST-NOP-STORE.md) | **Cập nhật mới nhất (`e01ab662` — 22/40 `ĐẠT`)** | Web/PWA còn 3 điểm chặn ngắn (`ProfileScreen.ts:110` + `UAT-BUG-001`, `SW v4`, xác nhận `A2`); Play TWA đã xong 100% Bước 1 repo, còn ảnh `D4/D5` & tài khoản Play. |
| [SO-UAT.md](SO-UAT.md) · [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) | **Hoàn tất (`0d56c8df`)** | Sổ lỗi máy thật (`UAT-BUG-001/002/003` đều đã có commit vá!) + danh sách 5 phút plain-language để User tự kiểm sau mỗi lần deploy. |

---

## Nhóm 2 — Sổ Trạng Thái, Điều Phối & Nghiệm Thu (18+ tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái |
|---|---|---|
| [BANG-TRANG-THAI.md](BANG-TRANG-THAI.md) | Bảng tổng chính thức (**chỉ Gaia sửa & đóng mã**) | Sổ sống (mới nhất Lượt 11 `f33e52b4`) |
| `trang-thai/` ([TAB-N.md](trang-thai/TAB-N.md), [TAB-B.md](trang-thai/TAB-B.md), [TAB-K.md](trang-thai/TAB-K.md), …) | Sổ trạng thái riêng từng tab theo **Luật Bảng Mới** | Đang áp dụng |
| [TIEU-CHI-KHEP-LUOT-12.md](TIEU-CHI-KHEP-LUOT-12.md) | Bảng tiêu chí khép nhanh 13 mã giữ chờ từ Lượt 11 | **Mới (`f12b4c60`) — cho Gaia Lượt 12** |
| [HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md) | Hồ sơ mở 2 mã mới (`3 token ɒ` & `~52 văn hành chính`) | **Mới (`3c5707c8`) — cho Gaia Lượt 12** |
| [DOI-CHIEU-SPEC.md](DOI-CHIEU-SPEC.md) | Đối chiếu thi công Đợt 10 (nối production Tab A & mở khoá CI Tab K) | **Cập nhật (`2b0ed031`)** |
| [DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md) · [BANG-UU-TIEN.md](BANG-UU-TIEN.md) | Quyết định chờ User/Gaia (đã ghi RÚT V2 `DT2-012/YL-144/147`) & bảng ưu tiên sống 8 mã `LÀM` | **Đồng bộ hậu Lượt 11** |
| [BAO-CAO-TONG-HOP.md](BAO-CAO-TONG-HOP.md) · [SO-LOI-DOT-1.md](SO-LOI-DOT-1.md) · [SO-LOI-DOT-2.md](SO-LOI-DOT-2.md) | Hồ sơ kiểm toán & sổ lỗi gốc (`D-01→D-14`, huỷ `D-11`) | Tài liệu gốc đã chốt |
| [XU-LY-RUI-RO.md](XU-LY-RUI-RO.md) · [BANG-QUYET-DINH-RUI-RO.md](BANG-QUYET-DINH-RUI-RO.md) · [HO-SO-YL-011-DT2-061-062.md](HO-SO-YL-011-DT2-061-062.md) | Phân loại 102 mã rủi ro, 13 mã chấp nhận rủi ro & hồ sơ `YL-011` | Hoàn tất / Đã xử lý |
| [BAO-CAO-PHIEN-TAB-C.md](BAO-CAO-PHIEN-TAB-C.md) · [GOI-CHIA-VIEC.md](GOI-CHIA-VIEC.md) · [KHOI-AM-THANH.md](KHOI-AM-THANH.md) · [pilot-package.md](pilot-package.md) | Báo cáo Tab C & tài liệu phân gói/quy chuẩn âm thanh | Tham chiếu |

---

## Nhóm 3 — Cổng Phát Hành & Hạ Tầng — Khối K (4 tệp)

| Tệp tài liệu | Vai trò chính | Trạng thái |
|---|---|---|
| [CHECKLIST-PHAT-HANH.md](CHECKLIST-PHAT-HANH.md) | Kiểm định tên miền, TLS, Secrets, Firestore Rules, 15 bước CI | Đang áp dụng |
| [BAO-CAO-CONG-PHIEN.md](BAO-CAO-CONG-PHIEN.md) | Sổ trực cuốn chiếu cổng CI, live `yubao.online` (`374328e`) & gương (`89f8149`) | Cập nhật liên tục bởi Tab K |
| [RUNBOOK-FAILOVER.md](RUNBOOK-FAILOVER.md) | Failover/Failback 1 bước sang Cloudflare Pages + kết quả diễn tập khô API (`52a58d3b`) | Hoàn tất |
| `BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` *(Khối K tạo ở đợt TWA)* | Bộ kiểm chứng hậu phát hành Store (`qa:twa:live`) | Sẵn sàng dùng sau khi nộp Store |

---

## Nhóm 4 — 24 Đặc Tả Kỹ Thuật (`SPEC-THANH-DIEU`, `SPEC-BOT-LOI`, `SPEC-BACKFILL`, `SPEC-VONG-HOC` & 20 `SPEC-YL-*`)

| Trạng thái thi công (hậu Lượt 11 `f33e52b4` + `7f484bd4`) | Số tệp | Danh sách |
|---|---:|---|
| **`ĐÃ ĐÓNG` trọn vẹn** | **17** | `SPEC-YL-039`, `043`, `046`, `048`, `052`, `054`, `064`, `071`, `078`, `084`, `090`, `096`, `099`, `100`, `135`, `140`, `141` |
| **Đề xuất HUỶ / ĐÓNG GỘP (thực tế đã vượt qua 100%)** | **1** | [SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md](SPEC-YL-097-CHINH-TA-DAP-AN-DUNG.md) *(4/4 mã con `DT2-024/037/038/041` đều ĐÃ ĐÓNG → chốt ở `Q8`)* |
| **Đã thi công — Chờ đóng Lượt 12** | **3** | `SPEC-YL-042`, `SPEC-YL-111`, `SPEC-VONG-HOC` (`YL-153` ĐÃ ĐÓNG; `YL-154/155/156` chờ Lượt 12) |
| **Đã đóng/chờ GĐ1–2 · GĐ3 `RÚT HOÃN V2` (Gaia chốt)** | **2** | `SPEC-THANH-DIEU` (`YL-142` ĐÃ ĐÓNG · `YL-143` chờ nối manifest + UAT · `YL-144` RÚT V2) · `SPEC-BOT-LOI` (`YL-145` ĐÃ ĐÓNG · `YL-146` chờ Lượt 12 · `YL-147` RÚT V2) |
| **Còn nguyên giá trị thi công V1 (`CHƯA LÀM`)** | **1** | [SPEC-BACKFILL.md](SPEC-BACKFILL.md) (`YL-150`, `YL-151`, `YL-152` — đã đồng bộ `curriculum.ts:28,42-43` & cảnh báo trần `Q12`) |

---

## Nhóm 5 — Bằng chứng Kiểm định Nội dung & Âm thanh (26+ tệp JSON/MD/HTML — Khối C / QA)

- Gồm toàn bộ hồ sơ bằng chứng Whisper, F0, loudness, kiểm định 200 mẫu kho và gói review vòng 3 cho `DT2-008`, `DT2-013/014/015/016` (gồm `dt2-016-round3-gaia-pack.*`), `DT2-031/035/039`, `YL-046/048/067/073`, `audio-200-sample-audit.json`, `zh-audio-source-map.json`, `zh-audio-stratified-audit.json`.
