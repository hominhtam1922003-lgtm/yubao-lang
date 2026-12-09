# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:59 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, chẩn đoán CI & bàn giao của Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Chẩn đoán Run `770696d7`

| Kênh / Hạng mục | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Chẩn đoán Run ĐỎ `#48317560846` (`770696d7` — commit tài liệu)** | **ĐÃ BẮT ĐÚNG GỐC & ĐÃ VÁ (`bd95e9b4`) — KHÔNG PHẢI TEST QUÉT NẶNG CHẬP CHỜN** | Tra cứu API GitHub Actions (`job=148350969793`): gãy ngay **Bước `#5 Run Prerequisite DAG Drift Guard (YL-001/002)` (`npm run prereq:check`) sau `1,0s`** (`deploy: skipped`). Nguyên nhân gốc: chùm push `770696d7` mang theo commit **`efc0739d`** (`YL-017` của **Tab C** sửa `content/stage-{1..4}/words.json`) mà chưa chạy `npm run prereq:generate`, làm lệch checksum `content/prereq-map.json` (`7aae380b8d5a30fd` → `7732f399f118e479`). **Đã vá xong ở `bd95e9b4`:** sang Run kế tiếp `#48318074775` (`384c5e6a`), Bước `#5` đã **PASS `0,0s`** (cùng trọn bộ `#6–#16` = 100% XANH). |
| **Deploy CI mới nhất (`#48318074775` `384c5e6a`)** | **Bước `#1–#16` XANH 100% · Chặn ĐỎ đúng mục tiêu ở Bước `#17` (`7,0s`)** | Bước `#17` (`npm run qa:display-toggles`, cổng mở rộng `bd95e9b4`) **chủ động chặn deploy sau `7,0s`** vì 2 lỗi thật phía **Tab B** chưa commit bản vá: **`MỚI-12F` Lớp `(a)`** (Pinyin/IPA/Romaji tự bật lại khi hiện `.feedback-bar` ở `DuoLessonScreen.ts:1720,1807` & `LangLessonScreen.ts:1466,1543`) và **`MỚI-12G` Lớp `(c)`** (nút `✕` hardcode `#/path` ở `DuoLessonScreen.ts:423,1520`, `LangLessonScreen.ts:398,1320`, `AppShell.ts:759`). Lớp `(b)` (Test 6 `"Về Lộ trình học"`) **PASS**. |
| **Live chính (`https://yubao.online`)** | **AN TOÀN Ở `yubao-lang-v12:a870568`** *(2 run liên tiếp xanh `#48313964402` + `#48315608006`)* | `verify-live-deploy` **PASS `attempt 1/4`**: `a870568b`, `yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200 OK`. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **Sync #7 (`18a1bdf5`, `770696d`) — đang mới hơn live 1 nhịp** | `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9 trường)**. Sẽ kéo gương về khớp 100% live + chạy lại `qa:mirror --strict-sha` ngay sau khi A/B/C hoàn tất chùm vá `D1–D12` và CI deploy xanh bản mới. |
| **Sẵn sàng Nghiệm thu Lượt 12 (Chốt sau `D1–D12`)** | **CHƯA BÁO SẴN SÀNG CUỐI — CHỜ BẢN VÁ `D` CỦA TAB B & TAB C HẠ CÁNH** | 12/12 cổng QA tĩnh/kho local (`qa:content`, `qa:audio`, `qa:strokes`, `qa:regression 176/176`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:twa`, `qa:domain-tls`) đều **PASS**; hiện Tab B đang thi công `src/router.ts` (`d1RouterErrorRecovery`) + cần vá nốt `MỚI-12F`/`12G`/`12H`, Tab C đang thi công `MỚI-12E` (`words/lessons/readings.json` — nhớ chạy `prereq:generate`). Ngay khi A/B/C commit & Push đủ, Tab K sẽ chạy trọn bộ cổng Lượt 12 + `qa:display-toggles` (`14/14`) + đồng bộ gương để báo chốt nghiệm thu. |

---

## 1. Chi tiết xử lý 3 việc Đợt mới

1. **Chẩn đoán run đỏ `770696d7` (`#48317560846`):**
   - Xác minh bằng log/step API GitHub Actions: đỏ tại **Bước `#5` (`npm run prereq:check`, `1,0s`)**, do `efc0739d` (`YL-017`, Tab C) sửa `words.json` không chạy `npm run prereq:generate` — **không phải** test quét nặng chập chờn hay cổng tài liệu.
   - Bản đồng bộ `bd95e9b4` đã khôi phục Bước `#5` về **PASS `0,0s`** ngay tại Run `#48318074775` (`384c5e6a`); kết luận đầy đủ đã ghi vào `docs/audit/trang-thai/TAB-K.md` Mục 1A.
2. **Trực đợt sửa `D1–D12` (A/B/C):**
   - Run `#48318074775` (`384c5e6a`) đã xanh trọn Bước `#1–#16`, dừng đúng thiết kế ở Bước `#17` (`qa:display-toggles`, `7,0s`) chờ bản vá `MỚI-12F` `(a)` và `MỚI-12G` `(c)` của Tab B (đã bàn giao rõ số dòng trong `TAB-K.md`).
   - Ghi rõ trạng thái gương Sync #7 (`770696d`, mới hơn live `a870568` 1 nhịp) để kéo về khớp 100% ngay sau deploy xanh kế tiếp.
3. **Bộ cổng Lượt 12 + cổng nối dây mở rộng:**
   - Đã cập nhật đủ `MỚI-12F/12G/12H` (`7aefb3d3`) vào `TAB-K.md` Mục 2 và chạy xác minh 12/12 cổng QA tĩnh/kho PASS; chờ chùm commit D của A/B/C hoàn tất để chạy đợt chốt cuối toàn tuyến.
