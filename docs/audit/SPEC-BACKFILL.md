# ĐẶC TẢ KỸ THUẬT — NHÓM 3: BACKFILL NỘI DUNG TỪ VỰNG & NGỮ PHÁP (`YL-150` / `YL-151` / `YL-152`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập gốc:** 09/12/2026 (`f49f5eba`) · **Rà soát & cập nhật lần cuối:** 09/12/2026 (tại commit `dec4824f` — **GIỮ NGUYÊN GIÁ TRỊ THI CÔNG** cho cả 3 mã `YL-150/151/152`, đồng bộ lại các điểm code đã vượt trước).
- **Tóm tắt thay đổi đồng bộ đến `dec4824f`:**
  1. **Schema có sẵn vượt bản gốc (`src/types/curriculum.ts`):** `WordItem` (`curriculum.ts:28`) **đã có sẵn `hanViet?: string`**; `GrammarSpotlight` (`curriculum.ts:42-43`) **đã có sẵn `productionPromptVi?: string` & `grammarMustMatchRe?: string`** (do `YL-153` đã **`ĐÃ ĐÓNG`** ở Lượt 9). Khi thi công chỉ cần thêm 2 trường `falseFriendLevel`/`falseFriendNoteVi` vào `WordItem` và `grammarId`/`processabilityStage` vào `GrammarSpotlight`.
  2. **Toàn bộ mã nền đã `ĐÃ ĐÓNG`:** `YL-021`, `DT2-004`, `DT2-008`, `DT2-030`, `YL-026`, `YL-027`, `YL-099`, `YL-153` đều đã **`ĐÃ ĐÓNG`** → mọi script backfill `YL-150/151/152` **bắt buộc giữ nguyên `ageBand`** (`DT2-004`), tuân thủ văn phong dễ hiểu (`DT2-008`), và nuôi thẳng cho `YL-026`/`YL-027`/`YL-099`/`YL-105`/`YL-153`.
  3. **Cảnh báo vận hành mới cho `YL-152` (`Q12`):** kho bản build trên gương Cloudflare Pages Free hiện ở ~`19.581 / 20.000` tệp (dư ~`419` tệp). Nếu `YL-152` sinh thêm nhiều file MP3 ví dụ mới cho 19 chuyên đề ngữ pháp (vượt ~`350` file mới), cần phối hợp Tab K tách `public/audio/` sang Cloudflare R2 trước hoặc tái dùng tối đa các câu ví dụ sẵn có trong kho.
- **Phạm vi mã:**
  - `YL-150` — Backfill `hanViet` + cờ giả bạn bè (`falseFriendLevel` + `falseFriendNoteVi`) cho **1.315 từ ZH** lõi (và mở rộng tương thích 335 từ 2 track phụ).
  - `YL-151` — Backfill `partOfSpeech` / `usageNoteVi` / `literalVi` cho **1.091 từ ZH** còn thiếu (nâng độ phủ từ **17,0% → ≥ 95%**).
  - `YL-152` — Backfill ngữ pháp: chuẩn hoá & phủ `GrammarSpotlight` đạt chuẩn 100% topic + bổ sung các chuyên đề ngữ pháp cốt lõi thiếu hẳn ở cả **ZH** (`把`, `被`, bổ ngữ `得/趋向/可能/结果`, `比`, `离合词`, `存现`, `连动/兼语`, `反问`, trùng điệp), **EN** (`reported speech`, `tag questions`, `used to`, hệ thống so sánh), và **JA** (`と/ば/たら/なら`, bị động/sai khiến N3, hệ thống thể `ない`).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`, QĐ3/QĐ6/QĐ7/QĐ10):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 10 QĐ3/QĐ6/QĐ7/QĐ10, Mục 12.3).
  - `docs/audit/SO-LOI-DOT-1.md` (Mục B4 `YL-150…YL-152`, `YL-027`, `YL-031`, `YL-032`).
  - `docs/audit/SO-LOI-DOT-2.md` (`DT2-008` văn phong tiếng Việt dễ hiểu cho trẻ em).
  - **Luật bất biến bắt buộc:**
    1. **Ngân sách 0 đồng (`D-14`):** sản xuất nháp bằng quota AI sẵn có + từ điển mở (Thiều Chửu / Từ điển Hán-Việt mở / CC-CEDICT / Unihan `kVietnamese`), nhưng **AI chỉ soạn nháp — TUYỆT ĐỐI không tin mù đầu ra AI** (QĐ3: phải đi qua cổng QA tự động 2 chiều + duyệt tay mẫu theo stage).
    2. **Thẻ ngữ pháp ngắn gọn, tường minh (`QĐ7`):** mỗi `GrammarSpotlight` phải có `explainVi ≤ 120 từ` tiếng Việt đời thường, bắt buộc có `vsVietnameseVi` + `commonMistakeVi` (1 "bẫy người Việt" cụ thể), và cổng qua bài gắn với bài tự tạo câu `YL-153` (đặt ở GĐ sau khi `YL-153` sẵn sàng).
    3. **Nhãn cấp độ trung thực (`D-09`, `D-10`):** bổ sung chuyên đề ngữ pháp đi theo lộ trình Stage 1–4 của app, không tự gắn nhãn chứng chỉ giả.
    4. **Thân thiện với trẻ em (`DT2-008`):** `usageNoteVi` và `explainVi` viết bằng tiếng Việt tự nhiên, hạn chế thuật ngữ hàn lâm nặng kiểu *"phó từ tình thái phủ định", "định ngữ trung tâm ngữ"* (nếu bắt buộc có khái niệm, giải thích ngay bằng ví dụ trong 1 câu).

---

## 1. Hiện trạng đo thật trong kho dữ liệu & code (09/12/2026)

### 1.1 Đo kho từ vựng ZH (`YL-150` & `YL-151`)
| Kho tệp | Tổng số từ | `hanViet` | `falseFriendLevel` | `partOfSpeech` | `usageNoteVi` | `literalVi` | `mnemonic` |
|---|---:|---:|---:|---:|---:|---:|---:|
| `content/stage-1/words.json` | 395 | 0 (0%) | 0 (0%) | 64 (16,2%) | 64 | 64 | 395 (100%) |
| `content/stage-2/words.json` | 333 | 0 (0%) | 0 (0%) | 64 (19,2%) | 64 | 64 | 333 (100%) |
| `content/stage-3/words.json` | 315 | 0 (0%) | 0 (0%) | 64 (20,3%) | 64 | 64 | 315 (100%) |
| `content/stage-4/words.json` | 272 | 0 (0%) | 0 (0%) | 32 (11,8%) | 32 | 32 | 272 (100%) |
| **Tổng lõi ZH (4 stage)** | **1.315** | **0 (0%)** | **0 (0%)** | **224 (17,0%)** | **224 (17,0%)** | **224 (17,0%)** | **1.315 (100%)** |
| `content/tracks/bct/stage-*/words.json` | 170 | 0 (0%) | 0 (0%) | 170 (100%) | 170 | 170 | 170 |
| `content/tracks/nang-cao/stage-*/words.json` | 165 | 0 (0%) | 0 (0%) | 165 (100%) | 165 | 165 | 165 |
| *Đối chứng:* `content/ja/stage-1/words.json` | 340 | **267 (78,5%)** | 0 | — | — | — | — |

- **Schema `WordItem` (`src/types/curriculum.ts:14-33`):** đã có `partOfSpeech?: string`, `usageNoteVi?: string`, `literalVi?: string`, `mnemonic?: string`, **`hanViet?: string`** (đã bổ sung tại dòng `28`) và `ageBand`; **CHƯA có** `falseFriendLevel?: 0 | 1 | 2`, `falseFriendNoteVi?: string`, `contentStatus?: 'draft' | 'pilot' | 'verified'`.
- **Số mục cần backfill chính xác:**
  - `YL-150`: **1.315 từ lõi ZH** (ưu tiên Stage 1 → 4; khuyến nghị làm thêm 335 từ 2 track phụ ở đợt nối tiếp để đồng nhất 100%).
  - `YL-151`: đúng **1.091 từ lõi ZH** (S1: 331 · S2: 269 · S3: 251 · S4: 240).

### 1.2 Đo kho ngữ pháp `GrammarSpotlight` (`YL-152`)
- **Tiếng Trung (`content/stage-{1..4}/lessons.json`, 28 chủ đề, 117 bài):**
  - 28/28 chủ đề có 1 bài gắn `grammarSpotlight` (tổng **29/117 bài = 24,8%**; mọi mục hiện có đều đủ `vsVietnameseVi` + `commonMistakeVi`, độ dài `explainVi` 21–54 từ ≤ 120 từ).
  - **Lỗ hổng thực chất (P2-COV-04):** phần lớn spotlight ở Stage 2–4 là khung từ vựng đội lốt ngữ pháp (`T9 喜欢`, `T11 懂`, `T12 完成/希望`, `T15 用/发`, `T16 收到/送`, `T17 欢迎/介绍/邀请`, `T19 精彩`, `T20 加油/赢/输`, `T22 节日/热闹/传统`, `T27 科技发展很快`). Toàn bộ các chuyên đề ngữ pháp xương sống sau **VẮNG MẶT HOÀN TOÀN**: `把`, `被`, bổ ngữ (`得` / xu hướng `趋向` / khả năng `可能` / kết quả `结果`), chuyên đề so sánh `比`, động từ ly hợp `离合词`, câu tồn hiện `存现句`, câu liên động/kiêm ngữ `连动/兼语`, câu phản vấn `反问句`, trùng điệp động từ/tính từ.
- **Tiếng Anh (`src/data/lang/englishCourse.ts`, 16 units):** có 16 mục `grammar`, **thiếu hẳn** 4 chuyên đề cốt lõi A2–B2: `Reported Speech`, `Tag Questions`, `used to / be used to`, và hệ thống `So sánh (Comparative / Superlative / as...as)`.
- **Tiếng Nhật (`src/data/lang/japaneseCourse.ts`, 16 units):** có 16 mục `grammar`, **thiếu hẳn** 3 chuyên đề cốt lõi N5–N3: bộ câu điều kiện `と / ば / たら / なら`, thể Bị động (`〜られる`) & Sai khiến (`〜させる`), và hệ thống thể `ない` (`〜ないでください`, `〜なければならない`, `〜なくてもいい`).

---

## 2. Đặc tả Backfill 1 (`YL-150`) — Hán-Việt + Cờ Giả Bạn Bè cho 1.315 từ ZH

### 2.1 Định dạng dữ liệu (mở rộng `WordItem` trong `src/types/curriculum.ts`)
```ts
export type FalseFriendLevel = 0 | 1 | 2;
// 0 = Nghĩa Hán-Việt trùng hoặc gần trùng nghĩa tiếng Việt (hỗ trợ suy nghĩa trực tiếp, vd 大学 = Đại Học)
// 1 = Lệch sắc thái / phạm vi dùng (cẩn thận khi dịch thẳng, vd 意思 = Ý Tứ ≠ chỉ "ý tứ", còn là "ý nghĩa / thú vị")
// 2 = GIẢ BẠN BÈ NẶNG — nghĩa tiếng Trung khác hẳn nghĩa tiếng Việt cùng âm Hán-Việt (vd 方便 = Phương Tiện -> nghĩa là "tiện lợi / đi vệ sinh", KHÔNG phải "xe cộ"!)

export interface WordItem {
  // ... các trường hiện có
  /** Âm Hán-Việt viết hoa chữ cái đầu từng âm tiết, khớp số chữ Hán (vd "Phương Tiện", "Bệnh Viện"). */
  hanViet?: string;
  /** Cấp độ giả bạn bè Hán–Việt (0 = cùng nghĩa · 1 = lệch sắc thái · 2 = giả bạn bè nặng). */
  falseFriendLevel?: FalseFriendLevel;
  /** BẮT BUỘC khi falseFriendLevel >= 1: 1 câu cảnh báo <= 25 từ chỉ rõ khác biệt tiếng Việt. */
  falseFriendNoteVi?: string;
}
```
- **Quy ước viết `hanViet`:**
  - Nhất quán theo mẫu JA đã có trong `content/ja/stage-1/words.json`: mỗi chữ Hán 1 âm tiết Hán-Việt, viết hoa chữ cái đầu, phân cách bằng đúng 1 dấu cách (vd `方便 → "Phương Tiện"`, `对不起 → "Đối Bất Khởi"`).
  - Chữ mang nhiều âm Hán-Việt (vd `长`: *Trường* [dài] vs *Trưởng* [lớn lên]; `行`: *Hành* [đi] vs *Hàng* [ngành/dãy]; `乐`: *Lạc* [vui] vs *Nhạc* [âm nhạc]) **bắt buộc chọn đúng âm Hán-Việt khớp với `pinyin` và `meaningVi` của mục từ đó**.
  - Các hư từ khẩu ngữ hiện đại không có âm Hán-Việt thông dụng (vd `吗`, `呢`, `吧`) vẫn ghi âm Hán-Việt chuẩn từ điển Unihan (`Ma`, `Ni`, `Ba`) kèm `falseFriendLevel: 0` (hoặc ghi chú trợ từ khẩu ngữ trong `usageNoteVi`), **không để trống** để đạt 100% độ phủ trường.

### 2.2 Nguồn đối chiếu chuẩn
1. **Nguồn gốc chính (chữ đơn → tập âm Hán-Việt hợp lệ):** bảng Unicode **Unihan `kVietnamese`** (mã nguồn mở chính thức Unicode Consortium) kết hợp từ điển **Hán-Việt Thiều Chửu / HVDic** (đóng gói thành bảng tra tĩnh gọn `scripts/data/unihan-hanviet-map.json` chỉ cho ~1.800 chữ Hán xuất hiện trong corpus — < 60 KB!).
2. **Danh sách hạt giống giả bạn bè kinh điển Việt–Trung (bắt buộc gắn `falseFriendLevel: 2` 100%):**
   - `方便` (Phương Tiện ≠ xe cộ), `便宜` (Tiện Nghi ≠ trang thiết bị), `厉害` (Lợi Hại ≠ chỉ "nguy hại", còn là "giỏi/dữ dội"), `认真` (Nhận Chân ≠ nhận ra, nghĩa là "nghiêm túc"), `关心` (Quan Tâm — level 0 nhưng `关系` Quan Hệ khác sắc thái), `小心` (Tiểu Tâm ≠ nhỏ nhen, nghĩa là "cẩn thận"), `打算` (Đả Toán ≠ tính toán mưu mô, nghĩa là "dự định"), `热情` (Nhiệt Tình — cẩn thận), `随便` (Tùy Tiện ≠ luôn tiêu cực, còn là "tự nhiên/sao cũng được"), `紧张` (Khẩn Trương ≠ chỉ vội vàng, nghĩa là "hồi hộp/căng thẳng"), `丰富` (Phong Phú), `合适` (Hợp Thích), `马上` (Mã Thượng = lập tức), `东西` (Đông Tây = đồ vật, không phải phương hướng), `麻烦` (Ma Phiền), `客气` (Khách Khí = khách sáo), `告诉` (Cáo Tố ≠ tố cáo, nghĩa là "nói cho biết"), `感谢` (Cảm Tạ), `放心` (Phóng Tâm = yên tâm), `仔细` (Tử Tế ≠ tốt bụng, nghĩa là "tỉ mỉ/cẩn thận"), `自然` (Tự Nhiên), `要求` (Yêu Cầu), `办法` (Biện Pháp), `经济` (Kinh Tế), `精神` (Tinh Thần), `态度` (Thái Độ), `影响` (Ảnh Hưởng), `容易` (Dung Dị = dễ dàng), `奇怪` (Kỳ Quái), `原来` (Nguyên Lai = hóa ra), `以为` (Dĩ Vi = tưởng lầm rằng), `肯定` (Khẳng Định = chắc chắn), `一定` (Nhất Định), `一直` (Nhất Trực = luôn/thẳng), `以后` (Dĩ Hậu = sau này), `以前` (Dĩ Tiền = trước đây), `其实` (Kỳ Thực), `好像` (Hảo Tượng = hình như), `发现` (Phát Hiện), `发生` (Phát Sinh), `表达` (Biểu Đạt), `表现` (Biểu Hiện), `经验` (Kinh Nghiệm), `经历` (Kinh Lịch), `解释` (Giải Thích), `解决` (Giải Quyết), `坚持` (Kiên Trì), `拒绝` (Cự Tuyệt), `保护` (Bảo Hộ), `保证` (Bảo Chứng), `比如` (Tỉ Như), `必须` (Tất Tu), `并且` (Tịnh Thả), `不过` (Bất Quá = nhưng mà), `不管` (Bất Quản), `不仅` (Bất Cẩn ≠ bất cẩn/ẩu, nghĩa là "không những"!! — **cực kỳ nguy hiểm với người Việt, bắt buộc `level 2`!**), `竟然` (Cánh Nhiên), `居然` (Cư Nhiên), `虽然` (Tuy Nhiên ≠ "tuy nhiên", nghĩa là "mặc dù"!! — **bắt buộc `level 2`!**), `然后` (Nhiên Hậu = sau đó), `所以` (Sở Dĩ ≠ "sở dĩ", nghĩa là "cho nên"!! — **bắt buộc `level 2`!**), `因为` (Nhân Vi = bởi vì).
   - *(Đặc biệt 4 bẫy "giả bạn bè ngữ pháp/từ nối" kinh điển của người Việt: `虽然` [Tuy Nhiên = mặc dù], `所以` [Sở Dĩ = cho nên], `不仅` [Bất Cẩn = không những], `告诉` [Cáo Tố = kể cho biết] + `方便`, `便宜`, `仔细`, `小心`, `东西`, `原来`, `以为`, `紧张` — phải đưa vào test cứng 100% bắt buộc `falseFriendLevel === 2`!)*

### 2.3 Cổng QA hai chiều (`scripts/verify-zh-backfill.mjs` cắm vào `qa:content`)
- **Chiều thuận (`hanzi → hanViet`):**
  1. Đếm số âm tiết `hanViet` tách theo khoảng trắng phải **bằng đúng số ký tự Hán** trong `w.hanzi` (trừ ký tự nhi hoá `儿` cuối từ nếu gộp, khai báo tường minh).
  2. Từng âm tiết `hanViet[i]` (chữ thường) phải thuộc tập âm hợp lệ của ký tự `hanzi[i]` trong bảng đối chiếu `unihan-hanviet-map.json` (chặn AI bịa âm Hán-Việt sai!).
  3. Kiểm dấu tiếng Việt chuẩn UTF-8 NFC (không lẫn chữ không dấu kiểu `Phuong Tien` khi âm gốc có dấu).
- **Chiều ngược (`falseFriendLevel ↔ falseFriendNoteVi & danh sách hạt giống`):**
  1. Mọi mục có `falseFriendLevel` thuộc `{0, 1, 2}`.
  2. Mọi mục thuộc danh sách hạt giống giả bạn bè kinh điển (≥ 25 từ cốt lõi) **bắt buộc có `falseFriendLevel === 2`** (thiếu hoặc hạ về 0 → đỏ CI).
  3. Mọi mục có `falseFriendLevel >= 1` **bắt buộc có `falseFriendNoteVi` khác rỗng và ≤ 25 từ**, không lặp nguyên văn `meaningVi`.

### 2.4 Mẫu kiểm nghiệm thu (`YL-150`)
- Tự động: **1.315/1.315 (100%)** từ lõi ZH có `hanViet` hợp lệ qua cổng 2 chiều Unihan; **100%** danh sách hạt giống giả bạn bè mang `falseFriendLevel === 2` kèm `falseFriendNoteVi`.
- Duyệt tay mẫu (Gaia): rút ngẫu nhiên phân tầng **5% = 66 từ** (S1: 20 · S2: 17 · S3: 16 · S4: 13) + **100% nhóm từ đa âm có ≥ 2 âm Hán-Việt** (vd `长`, `行`, `乐`, `重`, `得`, `发`, `为`) kiểm đúng ngữ cảnh; tỉ lệ lỗi cho phép ở mẫu duyệt tay = **0 ca sai nghĩa/âm**.

---

## 3. Đặc tả Backfill 2 (`YL-151`) — `partOfSpeech` / `usageNoteVi` / `literalVi` cho 1.091 từ ZH

### 3.1 Định dạng dữ liệu & tập giá trị chuẩn (`ENUM`)
Bắt buộc khoá chặt `partOfSpeech` vào một bộ mã/nhãn chuẩn duy nhất (không viết tự do lúc `"Danh từ"`, lúc `"N"`, lúc `"noun"` — vì `YL-027` và picker đáp án nhiễu dùng `partOfSpeech` để bốc nhiễu cùng từ loại!):

```ts
export type ZhPartOfSpeech =
  | 'danh-tu'      // Danh từ (名词)
  | 'dong-tu'      // Động từ (动词)
  | 'tinh-tu'      // Tính từ (形容词)
  | 'pho-tu'       // Phó từ (副词)
  | 'dai-tu'       // Đại từ (代词)
  | 'so-tu'        // Số từ (数词)
  | 'luong-tu'     // Lượng từ (量词)
  | 'gioi-tu'      // Giới từ (介词)
  | 'lien-tu'      // Liên từ (连词)
  | 'tro-tu'       // Trợ từ (助词)
  | 'than-tu'      // Thán từ / Tượng thanh (叹词)
  | 'cum-tu';      // Cụm cố định / Thành ngữ / Biểu đạt giao tiếp (短语/惯用语)
```
*(Nếu 224 từ hiện hữu đang ghi chuỗi hiển thị tiếng Việt như `"Danh từ"`, `"Động từ"`, chuẩn hoá ánh xạ 1–1 về bộ 12 nhãn chuẩn tiếng Việt thống nhất hoặc bảng chuẩn hoá POS trong `content-qa-gates.mjs` để 100% tương thích UI hiện tại.)*

- **`literalVi` (Nghĩa từng chữ / chiết nghĩa):**
  - Độ dài: `3–80 ký tự`, giải nghĩa từng thành tố Hán tự (vd `手机 → "thủ (tay) + cơ (máy) = máy cầm tay"`, `明天 → "minh (sáng) + thiên (trời) = ngày mai"`). Với từ 1 chữ, ghi nghĩa gốc ngắn gọn không lặp nguyên văn `meaningVi`.
- **`usageNoteVi` (Ghi chú cách dùng & ngữ cảnh Việt–Trung):**
  - Độ dài: `10–45 từ` tiếng Việt đời thường, **phải chứa ít nhất 1 mẫu khung kết hợp cụ thể** (vd *"Đặt trước động từ: `很喜欢` (rất thích); không dùng `是` kèm trực tiếp trước tính từ."*).
  - **Ràng buộc `DT2-008` (văn phong dễ hiểu cho trẻ em):** cấm các cụm thuật ngữ hàn lâm trần không giải thích trong danh sách đen (`bổ ngữ xu hướng phức hợp`, `định ngữ trung tâm ngữ`, `phó từ tình thái phủ định`, `tân ngữ trực tiếp/gián tiếp` — thay bằng ví dụ cụ thể bằng tiếng Việt tự nhiên!).

### 3.2 Nguồn đối chiếu chuẩn
1. **POS (từ loại):** đối chiếu chéo **HSK 2.0/3.0 Official Wordlist POS** + **CC-CEDICT** + **Modern Chinese Dictionary (现代汉语词典)**. Với từ kiêm loại (vd `工作` vừa danh từ vừa động từ), chọn từ loại khớp với `meaningVi` và `examples[0]` của chính mục đó.
2. **Chiết nghĩa (`literalVi`):** đối chiếu nghĩa từng chữ đơn trong kho `stage-1..4` và `radicals.json` (bảo đảm nhất quán: cùng chữ `机` không nơi ghi "máy", nơi ghi khác vô căn cứ).
3. **Cách dùng (`usageNoteVi`):** trích xuất trực tiếp từ `examples[]` thật của từ đó để bảo đảm ghi chú cách dùng **khớp 100% với câu ví dụ đi kèm**.

### 3.3 Cổng QA hai chiều (`scripts/verify-zh-backfill.mjs`)
- **Chiều độ phủ:** tính tỉ lệ có đủ cả 3 trường (`partOfSpeech`, `usageNoteVi`, `literalVi`) trên từng stage và toàn kho 1.315 từ → bắt buộc **≥ 95% trên toàn kho và ≥ 95% ở mỗi stage S1–S4** (mục tiêu khuyến nghị 100%).
- **Chiều hợp lệ & nhất quán (`POS ↔ meaningVi/examples`):**
  1. `partOfSpeech` phải nằm trong bảng chuẩn 12 từ loại (0 nhãn lạ/viết sai chính tả).
  2. `usageNoteVi` phải dài ≥ 25 ký tự, ≤ 260 ký tự, không trùng hệt `meaningVi` hoặc `mnemonic`, và **0 từ thuộc danh sách đen thuật ngữ nặng `DT2-008`** cho Stage 1–2.
  3. `literalVi` không rỗng, không chứa dấu placeholder (`TODO`, `TBD`, `...`), không sao chép y nguyên `meaningVi` ở từ ghép ≥ 2 chữ.
  4. Kiểm chéo trùng lặp: cảnh báo/chặn nếu AI sinh cùng 1 câu `usageNoteVi` khuôn mẫu giống hệt cho > 3 từ khác nhau!

### 3.4 Mẫu kiểm nghiệm thu (`YL-151`)
- Tự động: đếm trường đạt **≥ 95%** (mục tiêu 100% = 1.315/1.315) cho cả 3 trường; 0 nhãn POS ngoài enum; 0 template `usageNoteVi` lặp > 3 từ; 0 thuật ngữ nặng `DT2-008` ở S1–S2.
- Duyệt tay mẫu (Gaia): rút **5% mỗi stage** (~55 từ trong 1.091 từ mới backfill) kiểm POS khớp ví dụ, `literalVi` đúng nghĩa từng chữ, `usageNoteVi` tự nhiên và chính xác ngữ pháp.

---

## 4. Đặc tả Backfill 3 (`YL-152`) — `GrammarSpotlight` 100% Topic + Bổ Sung Chuyên Đề Thiếu Hẳn

### 4.1 Định dạng dữ liệu chuẩn hóa (`GrammarSpotlight` trong `src/types/curriculum.ts`)
```ts
export interface GrammarSpotlight {
  /** Mã điểm ngữ pháp chuẩn (mới — dùng nối với Bot YL-145 và kiểm phủ chuyên đề P2-COV-04). */
  grammarId?: string; // vd 'zh-ba-sentence', 'zh-bei-passive', 'en-reported-speech', 'ja-cond-to-ba-tara-nara'
  title: string;
  formula: string;
  /** BẮT BUỘC <= 120 từ tiếng Việt đời thường (QĐ7). */
  explainVi: string;
  /** BẮT BUỘC: so sánh cấu trúc trực tiếp với tiếng Việt. */
  vsVietnameseVi: string;
  /** BẮT BUỘC: 1 "bẫy người Việt" cụ thể (câu sai hay gặp -> câu đúng). */
  commonMistakeVi: string;
  /** Bậc sản sinh theo Processability Theory (1 = nhận diện, 2 = điền khung, 3 = tự tạo câu YL-153). */
  processabilityStage?: 1 | 2 | 3;
  /** Khung gợi ý cho bài tự tạo câu bắt buộc (YL-153) khi bật cổng qua bài. */
  productionPromptVi?: string;
  examples: ExampleSentence[]; // tối thiểu 2 ví dụ, 100% qua coverage gate stage!
}
```

### 4.2 Danh mục chuyên đề ngữ pháp bắt buộc bổ sung / thay thế (P2-COV-04)

#### A. Tiếng Trung (thay thế các spotlight "từ vựng đội lốt" ở Stage 2–4 & phủ 100% 28 topic + 2 track phụ)
| Chuyên đề thiếu hẳn (`grammarId`) | Gắn vào Stage / Topic (thay spotlight đội lốt) | Bẫy người Việt bắt buộc trong `commonMistakeVi` |
|---|---|---|
| `zh-bi-comparison` (So sánh `比` / `没有` / mức độ `得多/一点儿`) | Stage 2 · Topic 10 (thay `thời tiết tính từ` mở rộng) | Cấm ghép `很` vào câu `比` (`他比我很高` ❌ → `他比我高得多` ✅). |
| `zh-de-degree-comp` (Bổ ngữ trạng thái `V + 得 + Adj`) | Stage 2 · Topic 11 (thay `懂`) | Phải lặp động từ khi có tân ngữ (`他说汉语说得很好`, không nói `他说汉语很好得` ❌). |
| `zh-result-comp` (Bổ ngữ kết quả `完/见/懂/好/错`) | Stage 2 · Topic 12 (nâng cấp `完成`) | Phủ định dùng `没 + V + kết quả` (`没看完`), không dùng `不` cho việc đã qua. |
| `zh-liheci` (Động từ ly hợp `离合词`: `见面/帮忙/睡觉/聊天`) | Stage 2 · Topic 15/16 (thay `用/发` hoặc `收到/送`) | Không gắn tân ngữ trực tiếp sau `见面` (`见面他` ❌ → `跟他见面` ✅; `帮我的忙` ✅). |
| `zh-cunxian` (Câu tồn hiện `存现句`: `Nơi chốn + V着/了 + Vật`) | Stage 2 · Topic 14 (nâng cấp `Nơi chốn + 有`) | Chủ ngữ là nơi chốn không cần `在` ở đầu (`在桌子上放着书` ❌ → `桌子上放着一本书` ✅). |
| `zh-ba-sentence` (Câu chữ `把`: `S + 把 + O xác định + V + thành phần khác`) | Stage 3 · Topic 18/19 (thay `精彩`) | Không được kết thúc bằng động từ trần 1 chữ (`把书看` ❌ → `把书看完` ✅); phủ định đặt trước `把` (`没把…`). |
| `zh-directional-comp` (Bổ ngữ xu hướng `来/去/上来/进去/出来`) | Stage 3 · Topic 21 (thay `选择/安全`) | Tân ngữ địa điểm chen trước `来/去` (`走进教室来`, không đặt sau `来`). |
| `zh-reduplication` (Trùng điệp động từ `VV / V一V` & tính từ `AABB`) | Stage 3 · Topic 22/23 (thay `节日/热闹`) | Động từ trùng điệp làm mềm giọng (`看看` = xem thử chút), khác tính từ `AABB` tăng mức độ (`高高兴兴`) và không kèm `很`. |
| `zh-potential-comp` (Bổ ngữ khả năng `V + 得/不 + kết quả/xu hướng`) | Stage 3 · Topic 20 (thay `加油/赢/输`) | Phân biệt `听不懂` (không nghe hiểu nổi) với `没听懂` (vừa rồi chưa nghe kịp). |
| `zh-bei-passive` (Câu bị động `被 / 叫 / 让`) | Stage 4 · Topic 25/27 (nâng cấp/thay `科技发展`) | Với `叫/让` bắt buộc nêu tác nhân, `被` có thể lược tác nhân; động từ phải có thành phần sau (`被吃了`). |
| `zh-serial-pivotal` (Câu liên động `连动句` & kiêm ngữ `兼语句`: `让/请/叫`) | Stage 4 · Topic 28 (nâng cấp `麻烦/原谅`) | Thứ tự hành động theo trình tự thời gian thật (`坐地铁去上班`, không đảo ngược như tiếng Việt). |
| `zh-rhetorical-question` (Câu phản vấn `难道…吗` / `不是…吗`) | Stage 4 · Topic 26 (nâng cấp `梦想`) | Phủ định trong câu phản vấn mang nghĩa khẳng định mạnh (`你不是知道吗？` = chẳng phải bạn biết rồi sao). |

#### B. Tiếng Anh (`src/data/lang/englishCourse.ts` — bổ sung 4 chuyên đề thiếu vào 16 units / phụ lục chuyên đề)
1. `en-comparatives-system`: Hệ thống so sánh (`-er/more`, `-est/the most`, `as...as`, ngoại lệ `good/bad/far`) — chèn vào Stage 2 (Unit 6/7). Bẫy Việt: quên `the` trước so sánh nhất, ghép kép `more better` ❌.
2. `en-used-to`: Phân biệt `used to + V` (thói quen quá khứ) vs `be/get used to + V-ing` (quen với) — chèn vào Stage 3 (Unit 11). Bẫy Việt: dùng `be used to + V nguyên thể` ❌.
3. `en-tag-questions`: Câu hỏi đuôi (`isn't it?`, `don't you?`, `aren't I?`, câu mệnh lệnh `will you?`) — chèn vào Stage 3 (Unit 10). Bẫy Việt: dùng `"right?"` cho mọi trường hợp hoặc không đảo cực khẳng định/phủ định.
4. `en-reported-speech`: Câu tường thuật (lùi thì, đổi đại từ & trạng từ thời gian `now→then`, `tomorrow→the next day`, `say` vs `tell`) — chèn vào Stage 4 (Unit 13/14). Bẫy Việt: viết `said me` ❌ thay vì `told me`.

#### C. Tiếng Nhật (`src/data/lang/japaneseCourse.ts` — bổ sung 3 chuyên đề thiếu vào 16 units / phụ lục chuyên đề)
1. `ja-nai-form-system`: Hệ thống thể `ない` (quy tắc chia nhóm I/II/III + `〜ないでください`, `〜なければならない`, `〜なくてもいい`) — chèn vào Stage 2 (Unit 7/8). Bẫy Việt: quên đổi `う → わ` ở nhóm I (`買う → かわない`, không phải `かいない` ❌).
2. `ja-conditionals-4`: So sánh 4 mẫu điều kiện `と / ば / たら / なら` (quy luật tự nhiên `と`, giả định chung `ば`, hoàn thành rồi mới làm `たら`, theo lời đối phương `なら`) — chèn vào Stage 3/4 (Unit 12/15). Bẫy Việt: dùng `と` cho câu nhờ vả/ý chí (`〜と…ください` ❌).
3. `ja-passive-causative`: Thể Bị động (`〜られる`, gồm bị động phiền toái 迷惑の受身) & Thể Sai khiến (`〜させる`, phân biệt `に` vs `を`) — chèn vào Stage 4 (Unit 14/16). Bẫy Việt: dùng sai trợ từ tác nhân `に` và nhầm thể khả năng với bị động cùng đuôi `られる`.

### 4.3 Nguồn đối chiếu & Cổng QA hai chiều (`scripts/verify-grammar-backfill.mjs` cắm vào `qa:content`)
- **Nguồn đối chiếu:** HSK Standard Grammar Syllabus (1–4), Cambridge English Grammar Profile (A1–B2), JLPT Grammar Lists (N5–N3, *A Dictionary of Basic/Intermediate Japanese Grammar*).
- **Cổng QA hai chiều:**
  1. **Phủ 100% topic + đủ danh mục chuyên đề bắt buộc:** mọi topic của ZH (28/28 + 2 track phụ), EN (16/16), JA (16/16) có `grammarSpotlight`; danh sách **19 `grammarId` bắt buộc** (12 ZH + 4 EN + 3 JA ở Mục 4.2) phải tồn tại đủ 100% (thiếu 1 chuyên đề → đỏ CI).
  2. **Kiểm cấu trúc & độ dài 5 bước (`QĐ7`):** `explainVi` không rỗng và **≤ 120 từ** (đếm từ bằng script); bắt buộc có `vsVietnameseVi` (≥ 10 từ), `commonMistakeVi` (≥ 10 từ), `formula` khác rỗng, và `examples.length >= 2`.
  3. **Kiểm ngược coverage ví dụ (`Cổng 1`):** 100% câu ví dụ trong `grammarSpotlight.examples` phải qua `checkOutOfLevelSentence` của chính stage đó (không tiêm từ ngoài stage!) và (với ZH) qua cổng kiểm pinyin + không phồn thể (`DT2-030`).
  4. **Cổng hoàn thành bài bằng production (`YL-153`):** gắn cờ `requiresGrammarProduction: true` trên bài học có `grammarSpotlight`; khi `YL-153` sẵn sàng, bài chỉ đánh dấu hoàn thành sau khi đạt ≥ 1 câu tự tạo sử dụng đúng mẫu ngữ pháp.

### 4.4 Mẫu kiểm nghiệm thu (`YL-152`)
- Tự động: `npm run qa:content` xác nhận 100% topic có `GrammarSpotlight`, 100% `explainVi ≤ 120 từ`, 100% có `vsVietnameseVi` + `commonMistakeVi`, đủ **19/19 `grammarId` chuyên đề thiếu hẳn**, và 0 ví dụ ngữ pháp rò từ ngoài stage.
- Duyệt tay mẫu (Gaia): duyệt **100% 19 chuyên đề mới bổ sung** (12 ZH + 4 EN + 3 JA) về tính đúng ngữ pháp, tính tự nhiên của ví dụ, và độ chính xác của bẫy L1 tiếng Việt.

---

## 5. Phân chia bước thi công theo Tab chủ

| Mã | Bước thi công | Tab chủ | File dự kiến tác động |
|---|---|---|---|
| `YL-150`, `YL-151`, `YL-152` | 1. Mở rộng interface `WordItem` (`hanViet`, `falseFriendLevel`, `falseFriendNoteVi`) và `GrammarSpotlight` (`grammarId`, `processabilityStage`, `productionPromptVi`). | **A** *(hoặc **C** nếu chỉ type dữ liệu)* | `src/types/curriculum.ts` |
| `YL-150` | 2. Đóng gói bảng tra `scripts/data/unihan-hanviet-map.json` + sinh & kiểm duyệt `hanViet` / `falseFriendLevel` / `falseFriendNoteVi` cho 1.315 từ ZH (theo đợt Stage 1 → 4) + 335 từ 2 track. | **C** | `content/stage-{1..4}/words.json`, `content/tracks/*/stage-*/words.json`, `scripts/data/unihan-hanviet-map.json` *(mới)* |
| `YL-151` | 3. Backfill `partOfSpeech` (chuẩn 12 loại) / `usageNoteVi` (thân thiện trẻ em `DT2-008`) / `literalVi` cho 1.091 từ ZH còn thiếu (làm cùng đợt duyệt S1 → S4 với `YL-150`). | **C** | `content/stage-{1..4}/words.json` |
| `YL-152` | 4. Nâng cấp/thay thế các spotlight đội lốt ở ZH + bổ sung đủ 12 chuyên đề ZH, 4 chuyên đề EN, 3 chuyên đề JA; đảm bảo ví dụ sạch coverage & có audio MP3 đi kèm. | **C** | `content/stage-{1..4}/lessons.json`, `src/data/lang/englishCourse.ts`, `src/data/lang/japaneseCourse.ts`, `public/audio/*` |
| `YL-150/151/152` | 5. Dựng cổng QA 2 chiều (`scripts/verify-zh-backfill.mjs`, `scripts/verify-grammar-backfill.mjs`) và cắm trực tiếp vào `scripts/content-qa-gates.mjs` (`npm run qa:content` + CI). | **C** *(phối hợp **K** gắn vào CI)* | `scripts/verify-zh-backfill.mjs` *(mới)*, `scripts/verify-grammar-backfill.mjs` *(mới)*, `scripts/content-qa-gates.mjs` |
| `YL-150/152` | 6. Hiển thị thẻ `hanViet` + huy hiệu cảnh báo giả bạn bè (`falseFriendLevel === 2`) trên thẻ từ & nối cổng production của `GrammarSpotlight` sang `YL-153`. | **B** | `src/screens/DuoLessonScreen.ts`, `src/screens/HanziLabScreen.ts` |

---

## 6. Bảng mã phụ thuộc

| Mã đích | Phụ thuộc | Trạng thái hiện tại (`dec4824f`) | Ghi chú |
|---|---|---|---|
| `YL-150`, `YL-151` | `YL-021` (cổng nội dung trong CI) | **`ĐÃ ĐÓNG`** (Lượt 6) | Đã có nền `runRepoAudit` chạy cứng trong CI để cắm cổng QA 2 chiều ngay. |
| `YL-151` | `DT2-008` (chuẩn tiếng Việt dễ hiểu cho trẻ) | **`ĐÃ ĐÓNG`** (Lượt 7) | Áp quy tắc cấm thuật ngữ nặng ngay lúc viết 1.091 `usageNoteVi` mới. |
| `YL-151` → nuôi dữ liệu | `YL-027` (nhiễu cùng từ loại POS) | **`ĐÃ ĐÓNG`** (Lượt 9) | POS đạt ≥ 95% sẽ tối đa hoá hiệu lực lọc `same-pos` của `YL-027` trên toàn kho ZH. |
| `YL-152` (phần cổng qua bài) | `YL-153` (dạng bài tự tạo câu) | **`ĐÃ ĐÓNG`** (Lượt 9) | `productionPromptVi` & `grammarMustMatchRe` đã có sẵn trong `curriculum.ts:42-43` & `FreeProductionCard.ts`; điền dữ liệu là chạy ngay. |
| `YL-152` (ví dụ mới) | `DT2-030` (không phồn thể), `YL-015/018` (coverage) | `DT2-030`: **`ĐÃ ĐÓNG`** (Lượt 7) · `YL-015/018`: `CHƯA LÀM` | Mọi ví dụ ngữ pháp mới phải qua cổng giản thể (`DT2-030`), giữ nguyên `ageBand` (`DT2-004`), không rò từ ngoài stage và chú ý trần 20.000 tệp Cloudflare (`Q12`). |
