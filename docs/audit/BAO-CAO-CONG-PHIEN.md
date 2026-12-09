# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 21:08 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, kết quả từng cổng & bàn giao Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Điều kiện Tuyên bố Sẵn sàng Lượt 12

| Kênh / Hạng mục | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Chẩn đoán Run `770696d7` (`#48317560846`)** | **ĐÃ XỬ LÝ DỨT (`bd95e9b4`) — ĐƯỜNG DEPLOY TĨNH ĐÃ THÔNG 100%** | Gãy ở Bước `#5` (`prereq:check`, `1,0s`) do `efc0739d` chưa chạy `prereq:generate` — không phải test quét nặng. Sau `bd95e9b4`, toàn bộ Bước `#1–#16` đã XANH liên tiếp 100% trên cả Run `#48318074775` (`384c5e6a`) lẫn Run `#48319211099` (`25177d90`, gồm cả `f10d2bf4` `MỚI-12E`). |
| **Deploy CI đợt sửa D (`#48319211099` `25177d90` · `#48319842047` `173c7332`)** | **CHƯA XANH — CÒN ĐÚNG 2 ĐIỂM CHẶN PHÍA TAB B** | `#1–#16` XANH 100% trên cả `#48319211099` lẫn `#48319842047` (`173c7332`). Còn đúng 2 điểm chặn phía Tab B:<br>1. **Bước `#17` (`qa:display-toggles`, `13/14` PASS):** `D1` (`ef2280d1`) & `D2` (`25177d90`) đã làm **Test 5 (`Lớp a`) + Test 6 (`Lớp b`) ĐỀU XANH**; chỉ còn duy nhất **Test 7 (`MỚI-12G` Lớp `c`, `displayToggleWiringGate.test.ts:851`: nút `✕` hardcode `#/path`)**.<br>2. **Bước `#18` (bắt sớm tại local sau `173c7332` `D6+D7` của Tab A):** **`src/services/d2FeedbackAndPeekRespectToggle.test.ts:145`** (Tab B) báo lỗi `expected '你 = bạn (tự sửa đúng sau gợi ý)' not to match /\([^)]*[āáǎà...ūúǔù...][^)]*\)/i` vì ký tự tiếng Việt **`ú`** trong **`đúng`** trùng dải regex dấu thanh Pinyin! *(Bàn giao Tab B sửa 1 dòng regex + hoàn tất `MỚI-12G`.)* |
| **Live chính (`https://yubao.online`)** | **AN TOÀN Ở `yubao-lang-v12:a870568`** *(2 run xanh `#48313964402` + `#48315608006`)* | `verify-live-deploy` **PASS `attempt 1/4`**, `yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200 OK`. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **Sync #7 (`18a1bdf5`, `770696d`) — đang mới hơn live 1 nhịp** | `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**. Sẽ kéo về khớp live 100% + chạy lại `qa:mirror --strict-sha` ngay khi 2 điểm chặn Tab B xong và CI deploy xanh. |
| **Tuyên bố Sẵn sàng Nghiệm thu Lượt 12** | **CHƯA TUYÊN BỐ SẴN SÀNG CUỐI (19/21 HẠNG MỤC XANH — CHỜ CHỐT 2 ĐIỂM TAB B + `MỚI-12D` TAB A)** | Không tuyên bố khống khi CI còn đỏ: toàn bộ **14/14 cổng QA + `tsc=0` + `qa:regression 176/176` (`100%`) + `deepSessionAudit 2/2` (`2,66s`) + `audioBlockGates 24/24` (`17,25s`) + `D1/D5/D6+D7` (`9/9`) + `113/113` file song song trước `173c7332` (`449/449`)** đều **PASS**. Chỉ còn chốt 2 điểm Tab B ở trên (+ `MỚI-12D` đang mở trên working tree của Tab A) → deploy xanh → đồng bộ gương khớp live là phát lệnh **SẴN SÀNG NGHIỆM THU LƯỢT 12** ngay. |

---

## 1. Bảng kết quả từng cổng đã chạy trên cây `614f3a95 / 173c7332`

- **`tsc --noEmit`:** PASS (`exit=0`)
- **`prereq:check`:** PASS (`checksum = 7732f399f118e479`)
- **`qa:content` · `qa:readings` · `qa:audio` · `qa:strokes` · `qa:profile` · `qa:secrets` · `qa:xss` · `qa:assets` · `qa:anonymity` · `qa:fonts` · `qa:twa` · `qa:domain-tls`:** **12/12 PASS**
- **`qa:regression` (`YL-117`):** **PASS (`176/176` = `100%`, `0` missing)**
- **`deepSessionAudit.test.ts`:** **PASS (`2/2`, `2,66s` — `2.349` ZH + `4.710` EN/JA câu, `bugs=0`)**
- **`audioBlockGates.test.ts`:** **PASS (`24/24`, `17,25s` — gồm `YL-017`, `MỚI-12E`, chống lẫn clip 3 ngôn ngữ `90/90` Whisper)**
- **Parallel test suite (`113` file trước `173c7332`):** **PASS (`113/113` file · `449/449` test, `88,70s`)**; riêng sau `173c7332` phát sinh 1 ca regex giả ở `d2FeedbackAndPeekRespectToggle.test.ts:145` (Tab B).
- **`qa:display-toggles` (mở rộng `(a)/(b)/(c)`):** **`13/14` PASS** (`Lớp a` `D2` PASS `127ms`, `Lớp b` `D1` PASS `62ms`, `listenTapAndAllKindsPhoneticToggle` `3/3` PASS, `uatPinyinToggleInstant` `4/4` PASS; còn duy nhất `Test 7` `MỚI-12G` Lớp `c` chờ Tab B).
- **Mirror parity (`yubao-lang-mirror.pages.dev`):** Sync #7 (`18a1bdf5`) chuẩn **PASS (`0` sai lệch 9/9)**; `--strict-sha` chờ deploy xanh kế tiếp để kéo live & gương về khớp 100%.
