# Báo Cáo Đợt Sinh & Tích Hợp Audio Tiếng Trung Speechify — Lô 2 (Hoàn tất 100% Toàn Kho ZH)

- **Ngày hoàn tất**: 15/12/2026
- **Cấu hình cố định**: `model: "simba-3.5"`, `voice_id: "nanxu"`, `language: "zh-CN"`, định dạng `MP3 mono 24kHz 64kbps`, chuẩn âm lượng `-18.0 dBFS`, cắt khoảng lặng đầu/cuối tự động (`35ms / 110ms` pad).
- **Bảo mật key**: chạy song song 3 key qua biến môi trường `SPEECHIFY_API_KEYS` (0 key trong repo/file/git — `qa:secrets` PASS `0/443`).
- **Phạm vi**: 100% các file tiếng Trung còn lại ngoài Lô 1 (`audio/story-*`, `audio/zh/*`, `audio/female-*`, `audio/formal-*`, `audio/male-*`, `audio/teacher-*` bài đọc dài, đoạn văn, Radio, hội thoại, roleplay, mẫu câu, ngữ pháp, bài tập & Foundation/Onboarding).

## 1. Số liệu đối chiếu Lô 2 & Tổng toàn kho ZH

| Hạng mục | Lô 1 | Lô 2 | Tổng toàn kho ZH |
|---|---|---|---|
| Mục duy nhất sinh Speechify | `3.796` | `2.229` | **`6.025` mục (100% ZH)** |
| Kiểm âm học & định dạng | `3.796/3.796` PASS | `2.229/2.229` PASS | **`6.025/6.025` PASS (`0` lỗi)** |
| File MP3 Speechify nạp `public/audio/` | `4.762` (`3.807` normal + `955` slow) | `3.716` (`2.419` normal + `1.297` slow) | **`8.478` file** |
| Bản chậm mới `YL-045` (`slow-*.mp3`) | `563` mới | `277` mới | **`840` file chậm mới** |
| Tổng file MP3 tiếng Trung trên đĩa | `8.984` | `+277` | **`9.261` MP3 ZH (`19.104` toàn kho 4 NN)** |
| Ký tự tính phí thực tế (3 key song song) | `25.267` | `43.147` | **`68.414` ký tự** (~`930.000` ký tự Free còn dư) |

## 2. Các đợt nguyên tử Lô 2 trên nhánh `main`

1. **Lô 2 Đợt 1/3** (`0..749`, `750/750` PASS: toàn bộ `422` bài đọc dài/đoạn + `34` foundation/onboarding kiểm Whisper `small` + đầu `female-*`, `1.249` MP3 + `72` slow `YL-045`) — commit `908ce6fe`.
2. **Lô 2 Đợt 2/3** (`750..1499`, `750/750` PASS: phần còn lại `female-*` + `formal-*` + đầu `male-*`, `1.257` MP3 + `133` slow `YL-045`) — commit `ba07213c`.
3. **Lô 2 Đợt 3/3** (`1500..2228`, `729/729` PASS: phần còn lại `male-*` + `teacher-*` bài tập/mẫu câu/ngữ pháp, `1.210` MP3 + `96` slow `YL-045` + căn tốc độ `DT2-013` <= `4.0 âm/s` & `0.76x` slow) — commit chốt Lô 2.

## 3. Kiểm chứng CI toàn kho sau khi hoàn tất 100% tiếng Trung

- **15/15 cổng QA tĩnh & toggle** (`prereq:check`, `qa:content`, `qa:readings`, `qa:visuals`, `qa:curriculum-sentences`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles`): **PASS 100%**.
- **`audioBlockGates.test.ts` (`31/31`)** & **`tab2LiveReaudit12Gates.test.ts` (`22/22`)**: **PASS 100%**.
- **Production Build & Dist Verification** (`npm run build`, `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist` với `19.104` MP3 / `1.590` strokes / `51` `.ybc`): **PASS 100%**.
