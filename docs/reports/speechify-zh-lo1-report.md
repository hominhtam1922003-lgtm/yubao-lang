# Báo Cáo Đợt Sinh Audio Tiếng Trung Speechify — Lô 1

- **Ngày thực hiện**: 14/12/2026
- **Cấu hình cố định**: `model: "simba-3.5"`, `voice_id: "nanxu"`, `language: "zh-CN"`, định dạng xuất `MP3 mono 24kHz 64kbps`
- **Bảo mật key**: đọc hoàn toàn từ biến môi trường `SPEECHIFY_API_KEY`; không ghi vào code, config, commit hay báo cáo.
- **Phạm vi**: chỉ xuất vào thư mục staging cục bộ (không ghi đè `public/audio/`, không upload R2, không sinh EN/JA).

## 1. Số liệu kiểm kê & đối chiếu mẫu số

| Hạng mục | Số liệu thật |
|---|---|
| Tổng mục kiểm kê toàn kho ZH (words + examples + readings + Radio + hội thoại/bài tập) | `6.892` mục (`8.421` file MP3 toàn kho hiện tại) |
| Tổng mục Lô 1 gốc (từ vựng + câu ví dụ kèm từ vựng, 12 file `words.json`) | `3.905` mục (`1.650` từ vựng + `2.255` câu ví dụ) |
| Tổng mục Lô 1 duy nhất sau khử trùng theo nội dung | **`3.796` mục** (`1.587` từ vựng + `2.209` câu ví dụ, trong đó `365` chữ đơn 1 âm tiết) |
| Số mục sinh & đạt kiểm âm học/định dạng 100% | **`3.796 / 3.796`** (`3.792` đạt lần đầu + `4` file cắt lặng lại đạt 100%, không cần gọi lại API) |
| Số mục lỗi còn tồn | **`0`** (`3.796 đạt + 0 lỗi = 3.796`) |
| Số clip đã phát hiện & cắt bỏ tiếng phụ sau khoảng lặng | `117` clip |
| Trung bình đệm đầu / đệm đuôi / RMS sau hậu xử lý | `98.8 ms` (max `110 ms`) / `143.3 ms` (max `190 ms`) / `-18.44 dBFS` |

> **4 file gắn cờ âm học lần kiểm đầu đã cắt lặng lại đạt 100%**: `w-065#ex1` (`同学们早上好！`, `lead 120→90ms`), `w-315#ex0` (`同学们现在正在上课。`, `lead 120→90ms`), `w3-277` (`出生`, `tail 200→130ms`), `w-bc-t3-4#ex0` (`这是最低的单价了。`, `tail 580→120ms`).

## 2. Ký tự tính phí thật & hạn mức tháng

| Chỉ số | Giá trị |
|---|---|
| Tổng `billable_characters_count` cộng dồn Lô 1 | **`25.262` ký tự** |
| Ký tự thử nghiệm hiệu chuẩn giọng trước lô (13 clip test) | `25` ký tự |
| Tổng ký tự đã dùng thực tế | **`25.287` ký tự** |
| Hạn thực tế gói Free với `simba-3.5` | `333.000` ký tự/tháng |
| Hạn còn lại ước tính trong tháng | **`~307.713` ký tự** |

## 3. Thư mục staging & manifest đối chiếu

- **Đường dẫn staging**: `C:\Users\Administrator\Documents\GitHub\yubao-lang\staging\speechify-zh-lo1`
- **Tổng file MP3 trong staging**: **`4.762` file** (`3.807` file normal + `955` file slow 0.78× sinh từ bản normal đã hậu xử lý, giữ đúng đường dẫn manifest hiện tại)
- **Dung lượng thư mục staging (`files/`)**: **`69.92 MB`** (`73.311.416` bytes)
- **File kiểm kê**: `staging/speechify-zh-lo1/lo1-inventory.json`
- **File manifest đối chiếu**: `staging/speechify-zh-lo1/staging-manifest.json`
- **File báo cáo JSON chi tiết**: `staging/speechify-zh-lo1/verification-report.json`

## 4. Đa âm tự đã ép cách đọc & mục thiếu/mâu thuẫn pinyin

- **Mục thiếu pinyin / mâu thuẫn pinyin chờ duyệt**: **`0` mục**
- **Ghi chú kỹ thuật thực nghiệm `simba-3.5`**: thử nghiệm kiểm chứng trên `你好`, `银行`, `行长` cho thấy truyền pinyin Latin vào `pronunciations[].alias` khiến `simba-3.5` đọc méo sang âm lạ (`你好` -> `"沒距離唷"`, `银行` -> `"营养"`), trong khi chữ Hán đồng âm đơn trị từ `scripts/tts-reading-overrides.json` cho kết quả khớp chuẩn (`行长` -> `航掌`).
- **Danh sách `9` mục đa âm tự đã ép cách đọc trong Lô 1**:
  1. `w-091` `了` (`le`) — câu ngữ cảnh `下雨了。`
  2. `w-162` `只` (`zhǐ`) — `pronunciations: [{"text":"只","alias":"纸"}]`
  3. `w2-060` `得` (`de`) — câu ngữ cảnh `跑得很快。`
  4. `w2-023` `教` (`jiāo`) — `pronunciations: [{"text":"教","alias":"交"}]`
  5. `w2-086` `长` (`cháng`) — `pronunciations: [{"text":"长","alias":"常"}]`
  6. `w3-061` `种` (`zhǒng`) — `pronunciations: [{"text":"种","alias":"肿"}]`
  7. `w3-075` `行` (`xíng`) — `pronunciations: [{"text":"行","alias":"形"}]`
  8. `w3-101` `干` (`gàn`) — `pronunciations: [{"text":"干","alias":"赣"}]`
  9. `w4-097` `脏` (`zàng`) — `pronunciations: [{"text":"脏","alias":"葬"}]`

## 5. Trạng thái kiểm chứng & cổng CI

- **Kiểm âm học & định dạng 100% (`3.796/3.796`)**: **PASS** (`0` file rỗng, `0` lỗi MPEG/24kHz/64kbps/mono, `0` clipping, `0` lỗi đệm lặng/tiếng phụ).
- **Kiểm phát âm ASR 100% (`faster-whisper small`, `language="zh"`)**: **CHƯA HOÀN TẤT — ĐÃ DỪNG THEO LỆNH USER** (quá chậm trên CPU máy này, dừng lúc đang chạy 1.608 clip; **KHÔNG kết luận đạt ASR** — cần user nghe duyệt mẫu trực tiếp hoặc chạy ASR trên máy có GPU).
- **Toàn bộ cổng CI của repo**:
  - `15/15` cổng QA tĩnh (`prereq:check`, `qa:content`, `qa:readings`, `qa:visuals`, `qa:curriculum-sentences`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles`): **PASS**
  - Full Vitest (`183` file song song + `wave1EngineGuards` + `deepSessionAudit` + `audioBlockGates` + `userBugsWaveRegression`): **PASS**
  - `npm run build` + `qa:strokes:dist` + `qa:assets:dist` + `qa:fonts:dist` + `ops:verify-dist`: **PASS**
