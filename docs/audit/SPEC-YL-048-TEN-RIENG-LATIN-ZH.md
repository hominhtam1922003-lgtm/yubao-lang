# ĐẶC TẢ KỸ THUẬT — `YL-048`: QUY ƯỚC PHÁT ÂM & SINH LẠI AUDIO CHO TÊN RIÊNG LATIN TRONG CÂU TIẾNG TRUNG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `23be9048`, sau `DT2-039`, `DT2-040`, `YL-049` ĐÃ ĐÓNG và `YL-073` từ điển ép cách đọc ngữ cảnh đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-048`** (**P2 · ĐÃ XẢY RA** — `P1-08`, `ACAD-17`: Tên riêng Latin trong câu ZH bị TTS đọc như âm tiết Hán sai, vd `"Yubao"` bị đọc thành `包/报/鲍`, `"Linh"` thành `另`).
- **Mã liên thông:** `YL-073` (`CHỜ NGHIỆM THU` — từ điển ép cách đọc ngữ cảnh cho `generate-lang-audio.mjs`), `DT2-040` (ĐÃ ĐÓNG — 0 mồ côi, 0 gãy tham chiếu), `YL-067` (loudness G6).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-048`, `D-14` ngân sách 0 đồng; lệnh user chốt **Edge TTS** ngày 09/12/2026, huỷ `D-11`).
  - **Luật bất biến bắt buộc:**
    1. **Một quy ước nhất quán cho toàn bộ kho ZH:** Mọi tên nhân vật trong câu hội thoại/ví dụ ZH phải có cách đọc tiếng Trung tự nhiên, 100% ổn định trên giọng `zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural` (KHÔNG để Edge TTS tự đoán phát âm chữ Latin xen giữa chữ Hán!).
    2. **Giữ đồng bộ 3 lớp (chữ hiển thị ↔ pinyin ↔ audio):** Khi đổi tên nhân vật trong câu ZH (hoặc dùng trường `audioText`), chữ Hán, Pinyin và file MP3 phải khớp nhau 100% — không gây bối rối cho người mới học thấy một chữ mà nghe một âm khác!
    3. **Nâng cổng kiểm từ `warning` lên `hard error`:** Mọi token Latin ≥ 2 ký tự nằm ngoài danh sách ngoại lệ kỹ thuật cố định (`ZH_LATIN_EXCEPTIONS`) phải làm **FAIL** cổng `audio-qa-gate.mjs` & `npm run qa:content` để lỗi không bao giờ tái phát.

---

## 1. Hiện trạng đo thật trong dữ liệu & code (09/12/2026)

Quét trực tiếp 100% file JSON tiếng Trung trong `content/` (loại trừ `en/`, `ja/`):
- **Tổng số trường bị dính:** **296 trường** (`hanzi`, `audioText`, `npcHanzi`, `exampleHanzi`) trải trên **30 tệp JSON**, trong đó **279 trường có gắn trực tiếp file MP3** (`audio` / `audioSlow` / `npcAudio`).
- **Bảng kiểm đếm ĐẦY ĐỦ 100% — chỉ có đúng 12 token phân biệt:**

| Nhóm | Token Latin | Số lượt xuất hiện | Tỉ lệ | Xử lý đề xuất (khớp chuẩn HSK & Edge TTS) |
|---|---|---:|---:|---|
| Tên nhân vật | `Yubao` | **312** | 79,4% | Quy đổi sang tên Hán chính thức của linh vật: **`玉宝`** (`Yùbǎo`) |
| Tên nhân vật | `Linh` | **63** | 16,0% | Quy đổi sang tên Hán tự nhiên cho học viên Việt: **`小玲`** (`Xiǎolíng`) |
| Tên nhân vật | `An` | **6** | 1,5% | Quy đổi sang **`小安`** (`Xiǎo'ān`) |
| Tên nhân vật | `Bill` | **3** | 0,8% | Quy đổi sang âm dịch chuẩn HSK: **`比尔`** (`Bǐ'ěr`) |
| Tên nhân vật | `John` | **2** | 0,5% | Quy đổi sang âm dịch chuẩn HSK: **`约翰`** (`Yuēhàn`) |
| Tên nhân vật | `Meg` | **1** | 0,3% | Quy đổi sang **`梅格`** (`Méigé`) |
| Tên nhân vật | `Alice` | **1** | 0,3% | Quy đổi sang **`爱丽丝`** (`Àilìsī`) |
| Tên nhân vật | `Jane` | **1** | 0,3% | Quy đổi sang **`简`** (`Jiǎn`) |
| Tên nhân vật | `Ann` | **1** | 0,3% | Quy đổi sang **`安妮`** (`Ānnī`) |
| Thuật ngữ ngoại lệ | `Wi` / `Fi` (`Wi-Fi`) | **1** | 0,3% | Giữ nguyên trong văn bản; nằm trong `ZH_LATIN_EXCEPTIONS`, đọc chuẩn `Wi-Fi` qua SSML `<lang xml:lang="en-US">` hoặc override TTS |
| Thuật ngữ ngoại lệ | `SSH` | **1** | 0,3% | Giữ nguyên trong văn bản (bài CNTT/BCT); nằm trong `ZH_LATIN_EXCEPTIONS`, đọc từng chữ cái `S-S-H` |
| **Tổng cộng** | **12 token** | **393 lượt** | **100%** | **9 tên riêng (99,2%) → chữ Hán + Pinyin chuẩn; 2 thuật ngữ (0,8%) → whitelist + SSML** |

- **Hiện trạng trong code cổng kiểm:**
  - `scripts/audio-qa-gate.mjs:190-198` mới chỉ ghi `warnings.push(\`LATIN_TOKENS_IN_ZH:...\`)` — `ok` vẫn trả `true`, không chặn được file mới vào repo!
  - `scripts/generate-lang-audio.mjs` chưa áp bảng chuyển ngôn ngữ SSML cho thuật ngữ ngoại lệ trong câu ZH.

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Bảng quy ước chuẩn (`scripts/data/zh-latin-policy.json`)

```json
{
  "schemaVersion": 1,
  "properNameMap": {
    "Yubao": { "hanzi": "玉宝", "pinyin": "Yùbǎo", "viDisplay": "Yubao" },
    "Linh":  { "hanzi": "小玲", "pinyin": "Xiǎolíng", "viDisplay": "Linh" },
    "An":    { "hanzi": "小安", "pinyin": "Xiǎo'ān", "viDisplay": "An" },
    "Bill":  { "hanzi": "比尔", "pinyin": "Bǐ'ěr", "viDisplay": "Bill" },
    "John":  { "hanzi": "约翰", "pinyin": "Yuēhàn", "viDisplay": "John" },
    "Meg":   { "hanzi": "梅格", "pinyin": "Méigé", "viDisplay": "Meg" },
    "Alice": { "hanzi": "爱丽丝", "pinyin": "Àilìsī", "viDisplay": "Alice" },
    "Jane":  { "hanzi": "简", "pinyin": "Jiǎn", "viDisplay": "Jane" },
    "Ann":   { "hanzi": "安妮", "pinyin": "Ānnī", "viDisplay": "Ann" }
  },
  "allowedTechnicalExceptions": [
    "wifi", "wi", "fi", "app", "hsk", "ssh", "ppt", "pdf",
    "vip", "ktv", "atm", "usb", "gps", "ceo", "ai", "qr"
  ]
}
```

**Vì sao đổi sang chữ Hán (`玉宝`, `小玲`...) thắng tuyệt đối phương án giữ chữ Latin + SSML `<lang>`?**
1. Khớp 100% cách dạy chuẩn của giáo trình HSK / Hán ngữ (tên nước ngoài và tên nhân vật trong hội thoại tiếng Trung đều viết bằng chữ Hán kèm Pinyin để học viên luyện đọc trọn vẹn hệ chữ Hán — ví dụ `我是玉宝 (Wǒ shì Yùbǎo)`).
2. Bản dịch tiếng Việt (`vi`) vẫn giữ nguyên `"Yubao"`, `"Linh"`, `"An"` thân thuộc với người học Việt Nam!
3. Triệt tiêu 100% nguy cơ vỡ thanh điệu khi chuyển ngữ giữa tiếng Trung và tiếng Anh bên trong Edge TTS (`XiaoxiaoNeural`).
4. Cổng đối chiếu Whisper khoá `language="zh"` (`G1`) đạt độ khớp gần 100% thay vì bị sai lỗi chuyển ngữ Latin.

### 2.2 Quy trình di trú dữ liệu & sinh lại 279 file MP3 (`scripts/fix-yl048-zh-latin.mjs`)

1. **Bước 1 — Chuẩn hoá JSON an toàn có kiểm tra chéo:**
   - Duyệt toàn bộ 30 tệp JSON ZH trong `content/`: với mỗi mục chứa 1 trong 9 tên riêng ở bảng `properNameMap`:
     - Thay token Latin trong `hanzi` / `npcHanzi` / `exampleHanzi` / `audioText` sang chữ Hán tương ứng (`玉宝`, `小玲`...) bằng word-boundary regex `/(?<![A-Za-z])Yubao(?![A-Za-z])/g`.
     - Đồng bộ trường `pinyin` / `npcPinyin` / `examplePinyin` tương ứng (`Yubao` → `Yùbǎo`, `Linh` → `Xiǎolíng`...) để không gây lệch `YL-028` (cổng kiểm hai chiều pinyin↔chữ Hán!).
     - Giữ nguyên tên tiếng Việt trong trường `vi` / `meaningVi`.
   - Ghi danh sách chính xác các câu bị đổi kèm đường dẫn `audio` / `audioSlow` / `npcAudio` hiện tại vào manifest đợt sửa `docs/audit/yl-048-affected-audio.json`.
2. **Bước 2 — Sinh lại toàn bộ file MP3 bị ảnh hưởng (≤ 279 file + bản slow đi kèm nếu có):**
   - Dùng `scripts/generate-lang-audio.mjs` (Edge TTS `zh-CN-XiaoxiaoNeural` / `zh-CN-YunxiNeural` theo vai giọng gốc `teacher`/`female`/`male`/`slow`, giữ đúng tốc độ cấp độ `YL-045` và nối bảng ép đọc `YL-073`).
   - Đối với 2 ca ngoại lệ kỹ thuật (`Wi-Fi`, `SSH`), truyền `<lang xml:lang="en-US">Wi-Fi</lang>` / `S S H` khi sinh TTS.
   - Chuẩn hoá âm lượng qua cổng G6 (`YL-067`, `-16 LUFS ± 2 dB`).
   - Ghi đè file mới (hoặc sinh tên hash mới + xoá file cũ không để mồ côi `DT2-040`) và bump `SW_AUDIO_CACHE_NAME` trong `src/config/releaseVersion.ts` + `public/sw.js` nếu ghi đè tên cũ để client không giữ audio đọc sai cũ (`YL-068`).
3. **Bước 3 — Chép kiểm mẫu Whisper & nâng cổng cứng CI:**
   - Chép kiểm bằng `faster-whisper` khoá `language="zh"` + cắt lặng tối thiểu **20 file mẫu đại diện** (đủ 9 tên riêng + `Wi-Fi`/`SSH`) lưu vào `docs/audit/yl-048-whisper-verify.json` → xác nhận 100% không còn đọc `Yubao` thành `包/报` hay `Linh` thành `另`.
   - Sửa `scripts/audio-qa-gate.mjs:190-198`: nạp `allowedTechnicalExceptions` từ `scripts/data/zh-latin-policy.json` và **chuyển `LATIN_TOKENS_IN_ZH` từ `warnings.push(...)` sang `errors.push(...)`** khi gặp bất kỳ token Latin nào ngoài whitelist!
   - Cắm kiểm tương tự vào `scripts/content-qa-gates.mjs` (`npm run qa:content`) để chặn ngay lúc sửa JSON.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **C** *(Chủ)* | Nội dung, audio & cổng QA | `scripts/data/zh-latin-policy.json` *(mới)*, `scripts/fix-yl048-zh-latin.mjs` *(mới)*, 30 tệp JSON ZH trong `content/`, các file MP3 liên quan trong `public/audio/`, `scripts/audio-qa-gate.mjs`, `scripts/content-qa-gates.mjs`, `src/services/audioBlockGates.test.ts`, `docs/audit/yl-048-whisper-verify.json` | 1. Tạo `zh-latin-policy.json` và chạy chuẩn hoá 296 trường ZH (đồng bộ cả `hanzi` + `pinyin` không vỡ cổng `YL-028`).<br>2. Sinh lại toàn bộ ~279 file MP3 bị ảnh hưởng bằng Edge TTS + loudness G6 + dọn mồ côi (`qa:audio` = 0 lỗi).<br>3. Chạy Whisper khoá `zh` kiểm mẫu ≥ 20 file và lưu bằng chứng `yl-048-whisper-verify.json`.<br>4. Nâng `LATIN_TOKENS_IN_ZH` trong `audio-qa-gate.mjs:195` từ `warnings` lên `errors` + thêm test trong `audioBlockGates.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **B** | Màn hình | *(Không đụng)* | 0 việc. |
| **K** *(Phối hợp nhỏ)* | Cache version & CI | `src/config/releaseVersion.ts`, `public/sw.js` *(nếu ghi đè tên file MP3 cũ)*, `scripts/verify-regression-gate.mjs` | Bump `SW_AUDIO_CACHE_NAME` nếu ghi đè tên cũ (hoặc để Tab C đổi hash mới + cập nhật `qa:profile` tổng số file); đảm bảo `qa:content`, `qa:audio`, `qa:loudness`, `qa:profile` đều xanh. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Quét toàn bộ `content/` ZH sau khi sửa:** Số trường `hanzi` / `audioText` / `npcHanzi` / `exampleHanzi` chứa token Latin ≥ 2 ký tự **ngoài `allowedTechnicalExceptions`** = **đúng 0** (giảm từ 294 → 0).
2. **Cổng cứng chặn tái phát (`audioBlockGates.test.ts`):** Gọi `runGate1TextAndAsr({ lang: 'zh', text: '我是Yubao' })` trả **`ok === false`** kèm lỗi **`LATIN_TOKENS_IN_ZH:Yubao`**; gọi với `'这里有Wi-Fi吗？'` trả **`ok === true`** (whitelist hoạt động chính xác).
3. **Bằng chứng kiểm âm thanh thật (`docs/audit/yl-048-whisper-verify.json`):** ≥ 20 file mẫu sau sinh lại (phủ đủ 9 tên riêng sau quy đổi) đạt Whisper khoá `zh` khớp chính xác, **0 ca** còn nghe thành `包/报/另`.
4. **Không vỡ cổng song song:** `npm run qa:content` (kể cả cổng pinyin↔hanzi của `YL-028` và giản thể `DT2-030`), `npm run qa:audio` (0 brokenRefs, 0 orphanFiles), `npm run qa:loudness`, `npm run qa:profile`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-040`, `YL-049` (ĐÃ ĐÓNG), `YL-028` & `YL-073` & `YL-067` (CHỜ NGHIỆM THU — nên chạy sau khi `YL-028`/`YL-073` ổn định để dùng chung pipeline kiểm pinyin & TTS).
- **Không bị chặn bởi quyết định chờ user nào** (ngân sách 0 đồng `D-14`, dùng Edge TTS đã chốt 09/12/2026).
