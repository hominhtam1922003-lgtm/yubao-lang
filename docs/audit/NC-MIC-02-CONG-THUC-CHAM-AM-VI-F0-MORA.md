# NC-MIC-02 — CÔNG THỨC CHẤM ÂM VỊ TRỌNG SỐ, THANH ĐIỆU F0 40%, MORA NHẬT & PITY

- **Ngày chốt:** 12/12/2026
- **Mã liên thông:** Bảo toàn 100% quy tắc `YL-013` (tuyệt đối không suy luận lỗi thanh điệu từ văn bản ASR và không hiển thị `%` phát âm giả) và `DT2-009` (không đổ lỗi cho người học).

---

## 1. Chấm theo ngôn ngữ (`src/services/phoneticScoringEngine.ts`)

### 1.1 Tiếng Anh — Edit Distance âm vị có trọng số
- Chuyển cả câu/từ mẫu (ưu tiên trường `ipa` sẵn có của từ điển, fallback bộ chuyển đổi grapheme-to-phoneme nhẹ) và từng phương án N-best từ ASR sang chuỗi âm vị chuẩn hoá.
- Ma trận chi phí thay thế trọng số (Weighted Phoneme Levenshtein):
  - **Cặp nguyên âm gần hoặc lỗi phổ biến của người Việt** (`/ɪ/↔/iː/`, `/ʌ/↔/ɑː/`, `/æ/↔/ɛ/`, `/ʊ/↔/uː/`): chi phí `0.60` — đủ nhạy để phân biệt cặp tối thiểu `ship/sheep` hay `cat/cut` ở ngưỡng người lớn (`0.75`), nhưng phản hồi đúng điểm lệch thay vì báo 0 điểm.
  - **Phụ âm cùng vị trí hoặc thói quen Việt** (`/θ/↔/t/↔/s/`, `/ð/↔/d/↔/z/`, `/r/↔/l/`, vô thanh/hữu thanh cuối `/t/↔/d/`, `/p/↔/b/`, `/k/↔/g/`): chi phí `0.50–0.65`.
  - **Âm khác hoàn toàn** (vd `from` `/f r ʌ m/` vs `add` `/æ d/`): chi phí `1.0`, điểm âm vị `< 0.15`.

### 1.2 Tiếng Trung — 60% Âm tiết/Âm vị + 40% Thanh điệu F0 âm học
- **60% âm đoạn (`segmentScore`):** Tách Pinyin thanh mẫu + vận mẫu qua `pinyin-pro` (bỏ thanh điệu khi chấm phần âm đoạn để không lệ thuộc ASR), tính edit distance âm vị trọng số (nhận diện lỗi `zh/ch/sh ↔ z/c/s`, `n/l`, `in/ing`, `an/ang`).
- **40% thanh điệu (`toneScore`):** Đo trực tiếp từ sóng PCM bằng `toneF0Core.ts` (cao độ F0 thực tế của giọng nói, xử lý cả biến điệu thanh 3), **tuyệt đối không suy luận thanh điệu từ chữ Hán mà ASR đoán ra**.
- Khi có dữ liệu PCM hợp lệ để trích F0: `combinedScore = 0.60 * segmentScore + 0.40 * toneScore`. Nếu thiết bị không đủ khung hữu thanh để trích F0: dùng `segmentScore` và ghi chú trung thực.

### 1.3 Tiếng Nhật — Chấm theo Mora
- Tách chuỗi Hiragana/Katakana thành từng đơn vị **mora** (`splitJapaneseMora`): ghép yōon (`ゃ/ゅ/ょ/ぁ/ぃ/ぅ/ぇ/ぉ`) vào chữ đứng trước, giữ riêng âm ngắt **`っ`** và trường âm **`ー`** (hoặc nguyên âm kéo dài cùng hàng) như 1 mora độc lập.
- Tính edit distance có trọng số theo mora: sai độ dài trường âm hoặc thiếu/thừa `っ` bị ghi nhận rõ kèm mẹo giữ nhịp; nhầm thanh đục/trong (`か↔が`, `た↔だ`) tính chi phí `0.5`.

---

## 2. Ngưỡng theo nhóm tuổi, "Máy nghe chưa chắc" & Luật Pity

| Nhóm tuổi | Ngưỡng đạt (`combinedScore`) | Cách hiển thị phản hồi trên UI |
|---|---|---|
| `4-6` (Mầm non) | `>= 0.50` | Thanh 3 mức (`Chưa rõ · Gần chuẩn · Chuẩn`) + lời khen/khuyến khích (không hiện số điểm). |
| `7-11` (Tiểu học) | `>= 0.60` | Thanh 3 mức + tô màu từ/mora + gợi ý nhẹ (không hiện số điểm). |
| `12+` (Thiếu niên) | `>= 0.65` | Thanh 3 mức + tô màu chi tiết + điểm quy đổi thang `10` (`x,x / 10`, không dùng `%`). |
| `adult` (Người lớn) | `>= 0.75` | Thanh 3 mức + tô màu âm vị/F0/mora + điểm quy đổi thang `10` (`x,x / 10`, không dùng `%`). |

### Phân biệt lỗi nhận dạng máy với lỗi phát âm người học
- Trả về trạng thái **`machine-uncertain`** (`"Máy nghe chưa chắc — không trừ tim"`) khi thoả một trong các điều kiện:
  1. `combinedScore < 0.35 && asrConfidence < 0.60`
  2. `hadUnknownToken === true` (Vosk trả `"[unk]"`)
  3. Từ đơn ngắn (`≤ 3 từ / ≤ 4 chữ`) mà transcript là một từ hoàn toàn khác gần như không giao âm vị (`combinedScore < 0.25`, ví dụ `from` → `add`).
- **Cấm tuyệt đối** kết luận *"Máy nghe chưa rõ ở: from"* khi lỗi thuộc `machine-uncertain`; phải nói trung thực máy chưa nghe chắc và không phải lỗi người học.

### Luật Pity 2 lần & Nút tự đọc
- Bài nói **không bao giờ trừ tim** ở mọi kết quả (`passed`, `try-again`, `machine-uncertain`).
- Cả `machine-uncertain` lẫn `try-again` đều tăng bộ đếm lượt thử (`attemptCount`). Từ **lần thử thứ 2 trở đi** (`attemptCount >= 2`), kích hoạt **pity cho qua** (`pityPassed = true`) không trừ tim.
- Nút phụ **"Mình đã tự đọc theo mẫu → Tiếp tục"** luôn hiển thị sẵn ngay dưới nút Mic chính từ lần đầu để người học không bao giờ bị kẹt.
