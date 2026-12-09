# ĐẶC TẢ VÒNG KIỂM NỘI DUNG HỆ THỐNG (HẬU LƯỢT 12) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự phán quyết `ĐÃ ĐÓNG`**).
- **Ngày lập / Ảnh chụp quy mô kho:** `09/12/2026 ~21:16` (`HEAD = 570c23cd`, đối chiếu trực tiếp `docs/build-profile.json` & `content/`).
- **Mục đích:** Chuẩn hoá quy trình, cỡ mẫu, nguồn đối chiếu, tiêu chí đạt, phân công vai trò và quy tắc mở mã theo chùm cho **4 mảng nội dung cốt lõi chưa từng được kiểm hệ thống toàn diện** (vòng kiểm sau Lượt 12 mà Gaia đã cam kết với User):
  - **(a)** Đáp án từng bài tập (tĩnh + sinh động) & ngân hàng đáp án chấp nhận;
  - **(b)** Nghĩa tiếng Việt (`meaningVi`) của toàn kho từ vựng 3 ngôn ngữ (`4.324` từ);
  - **(c)** Ngữ cảnh câu ví dụ (`7.523` câu ví dụ từ vựng + bài đọc/thoại);
  - **(d)** Chữ nghĩa lời giảng, ghi chú sư phạm & văn bản giao diện người học.
- **Nguyên tắc bất biến (khớp `D-01→D-14`):** Không dùng lời hứa thay cho đo đếm; mọi kết luận kiểm mẫu phải kèm tệp bằng chứng JSON/Markdown tái lập được (cố định `seed` khi chọn mẫu ngẫu nhiên); mọi lỗi tìm ra đều phải biến thành **cổng giữ lỗi tự động** trước khi đóng mã (`YL-117`).

---

## 0. QUY MÔ KHO ĐO THỰC TẾ LÀM NỀN CHO VÒNG KIỂM (`docs/build-profile.json` & `content/`)

| Ngôn ngữ / Tầng | Số từ vựng | Câu ví dụ từ vựng | Bài tập tĩnh / Câu đọc hiểu | Tầng sinh động & Lời giảng / UI |
|---|---:|---:|---:|---|
| **Tiếng Trung (ZH)** | **1.650** (`1.315` chính + `335` track `bct`/`nang-cao`) | **2.175** (`1.585` chính + `590` track) | **930** bài tập (`117` bài chính + `200` bài track) · **269** câu đọc hiểu (`32+54` bài) | `duoSessionGenerator.ts`, `foundationCourse.ts`, `mockExamGenerator.ts`, `nearSynonymEngine.ts`, `freeProductionGrader.ts` |
| **Tiếng Anh (EN)** | **1.314** (`stage-1..4`) | **2.628** (`2` câu/từ) | Khung `pattern-cloze` (`17`), đối thoại, truyện đọc trong `englishCourse.ts` + `englishIpaData.ts` | `langCourseEngine.ts`, `enFinalConsonantDrill.ts`, `translationGrader.ts`, `mockExamGenerator.ts` |
| **Tiếng Nhật (JA)** | **1.360** (`stage-1..4`) | **2.720** (`2` câu/từ) | Khung `pattern-cloze` (`16`), đối thoại, truyện đọc trong `japaneseCourse.ts` + `japaneseKanaData.ts` + `japaneseKanjiData.ts` | `langCourseEngine.ts`, `jaDurationDrill.ts`, `translationGrader.ts`, `mockExamGenerator.ts` |
| **Giao diện & Lời giảng** | — | — | — | **`24` màn hình** (`src/screens/*.ts`), **`17` component** (`src/components/*.ts`), **`74` service** (`src/services/*.ts`), cùng trường `mnemonic`, `usageNoteVi`, `literalVi`, `tipVi`, `grammarSpotlight`, `public/privacy/index.html` |
| **TỔNG CỘNG** | **4.324 từ** | **7.523 câu ví dụ** | **1.199 câu tĩnh ZH + toàn bộ khung EN/JA** | Toàn bộ hệ chấm động & 115 tệp UI/service |

---

## MẢNG (a) — ĐÁP ÁN TỪNG BÀI TẬP & NGÂN HÀNG ĐÁP ÁN CHẤP NHẬN

### a1. Phạm vi rà soát (2 tầng: Dữ liệu tĩnh + Bộ sinh/chấm động)
1. **Tầng bài tập tĩnh (quét 100% — KHÔNG chọn mẫu):**
   - Toàn bộ **`930` câu bài tập tĩnh** trong `content/stage-{1..4}/lessons.json` & `content/tracks/{bct,nang-cao}/stage-{1..3}/lessons.json`.
   - Toàn bộ **`269` câu đọc hiểu** trong `content/stage-{1..4}/readings.json` & `content/tracks/*/readings.json`.
   - Toàn bộ câu hỏi tĩnh trong `src/data/foundationCourse.ts`, `src/data/lang/englishCourse.ts`, `src/data/lang/japaneseCourse.ts` (gồm `pattern-cloze`, câu hỏi truyện đọc, câu đề kiểm tra).
2. **Tầng bài tập sinh động & ngân hàng chấm (quét vét cạn theo hạt giống cố định + kiểm mẫu tay):**
   - Chạy mô phỏng toàn bộ `q.kind` trên cả 3 ngôn ngữ (`duoSessionGenerator.ts`, `langCourseEngine.ts`, `mockExamGenerator.ts`, `enFinalConsonantDrill.ts`, `jaDurationDrill.ts`, `toneBreakdown.ts`) với bộ hạt giống cố định (`seeds = [1..5]`) phủ 100% chủ đề (`topicId`).
   - Rà trực tiếp ngân hàng chấp nhận & luật nới lỏng của **`translationGrader.ts`**, **`freeProductionGrader.ts`** (`grammarMustMatchRe`), và hàm chấm trong `DuoLessonScreen.ts` / `LangLessonScreen.ts`.

### a2. 7 tiêu chí tính ĐÚNG bắt buộc (mọi câu hỏi phải đạt `7/7`)
1. **Đáp án đúng tồn tại & duy nhất (với trắc nghiệm):** `answer` phải khớp đúng 1 phương án trong `options`; **`0` phương án nhiễu (distractor) đồng nghĩa hoặc cũng đúng về ngữ pháp** với `answer` trong cùng câu hỏi (tránh lỗi "2 đáp án đều đúng" gây ức chế người học).
2. **Không lộ đáp án trong đề bài (chống lặp lỗi `D6`):** câu dẫn `vi` / `prompt` / `targetText` không được chứa nguyên văn đáp án cần điền hay chú thích `(ghép từ ...)` tiết lộ lời giải trước khi trả lời.
3. **Đáp án đúng thật về ngôn ngữ & ngữ cảnh:** với câu đọc hiểu (`readings.json`), câu trả lời đúng phải **có căn cứ trực tiếp trong đoạn văn** (không suy diễn ngoài bài, không lệch số liệu/nhân vật như lỗi dịch `初一` trước đây).
4. **Ngân hàng đáp án chấp nhận (`acceptedAnswers` / `translationGrader.ts`) công bằng với người học:**
   - Với câu dịch sang tiếng Việt (`translate-to-vi` / `translate-zh-vi`): chấp nhận các biến thể đại từ xưng hô phổ thông tương đương (*tôi/mình/tớ*, *bạn/cậu*, *anh ấy/ông ấy*, *không có gì/đừng khách sáo*), biến thể dấu câu/viết hoa, và không bắt lỗi sai vô lý khi người học gõ thiếu/thừa dấu chấm cuối câu.
   - Với câu dịch/gõ sang ngôn ngữ đích (`translate-to-target`, `dictation`, `free-production`): chấp nhận biến thể chính tả hợp lệ (EN: `I'm` ↔ `I am`, `cannot` ↔ `can't`; JA: Kanji ↔ Hiragana chuẩn hoặc Romaji nếu đề cho phép; ZH: chấp nhận giản thể chuẩn, bỏ dấu câu toàn giác/bán giác).
   - **Chặn chấm lỏng quá mức (False Positive):** tuyệt đối không chấm ĐÚNG khi người học đảo ngược nghĩa (thiếu `不`/`没`/`not`/`ない`), sai thì/chủ ngữ rõ ràng, hoặc gõ chuỗi rỗng/lặp từ vô nghĩa.
5. **Xếp thẻ (`word-bank` / `listen-tap`):** ghép đúng thứ tự các thẻ trong `bankTiles` bắt buộc tạo ra chuỗi đạt **PASS** qua chính bộ chấm của màn hình đó (`round-trip satisfiability = 100%`).
6. **Điền chỗ trống (`cloze-blank` / `pattern-cloze`):** thay `answer` vào ô trống `___`/`＿＿` phải tạo thành câu đúng ngữ pháp hoàn chỉnh; không có 2 phương án đều lấp hợp lệ vào cùng ô trống.
7. **Nhất quán đáp án ↔ lời giải thích:** câu hiển thị ở `.feedback-bar` / `tipVi` phải giải thích khớp chính `answer` (không nói một đằng đáp án một nẻo).

### a3. Ai kiểm · Bằng chứng đạt · Mở mã theo chùm
- **Ai kiểm:**
  - **Bước 1 (Tự động 100% câu tĩnh + vòng round-trip động):** **Tab A** (chạy kiểm ngân hàng chấm `translationGrader.ts` / `freeProductionGrader.ts` / `duoSessionGenerator` / `langCourseEngine`) + **Tab C** (kiểm 1.199 câu tĩnh ZH + khung EN/JA).
  - **Bước 2 (Kiểm mẫu tay đối chứng độc lập):** **Gaia** rút ngẫu nhiên phân tầng **120 câu bài tập** (`40 ZH` + `40 EN` + `40 JA`, chia đều mọi `q.kind` và 4 stage) để tự giải & chấm độc lập theo 7 tiêu chí trên.
- **Bằng chứng đạt:**
  - `0` lỗi cấu trúc/round-trip trên **100%** bài tập tĩnh và sinh động (`exit = 0`).
  - Báo cáo JSON/MD mẫu 120 câu của Gaia đạt: **`0` câu sai đáp án cứng** (đáp án đúng thực ra là sai), **`≤ 2%` (`≤ 2/120`)** câu cần nới rộng `acceptedAnswers` hoặc chỉnh phương án nhiễu hơi gần nghĩa (và 100% ca phát hiện phải được vá trước khi đóng đợt).
  - Test hồi quy đối kháng (`adversarial grader tests`) chứng minh: `100%` bộ test đồng nghĩa hợp lệ trả PASS & `100%` bộ test đảo nghĩa/phủ định trả FAIL.
- **Quy tắc mở mã theo chùm:** Không mở lẻ từng câu — gom thành tối đa **4 chùm mã**:
  1. `ND-A1` *(Tab C)*: Chùm câu hỏi tĩnh sai đáp án / 2 phương án cùng đúng / đọc hiểu lệch đoạn văn.
  2. `ND-A2` *(Tab A)*: Chùm bộ chấm `translationGrader.ts` / `freeProductionGrader.ts` quá chặt (chấm sai câu đúng) hoặc quá lỏng (chấm đúng câu đảo nghĩa).
  3. `ND-A3` *(Tab A + C)*: Chùm bài tập sinh động (`word-bank`, `cloze`, `match-pairs`) sinh phương án nhiễu đồng nghĩa hoặc không giải được bằng thẻ sẵn có.
  4. `ND-A4` *(Tab K)*: Cổng kiểm hồi quy giữ chặt toàn bộ luật mảng `(a)`.

---

## MẢNG (b) — NGHĨA TIẾNG VIỆT (`meaningVi`) CỦA TỪ VỰNG 3 NGÔN NGỮ (`4.324` TỪ)

### b1. Cỡ mẫu & Cách chọn mẫu (2 lớp: Quét rủi ro 100% + Mẫu ngẫu nhiên phân tầng có kiểm định thống kê)
1. **Lớp 1 — Quét tĩnh 100% (`4.324/4.324` từ) bắt nhóm rủi ro cao trước:**
   - Tự động gom **100%** các từ thuộc nhóm dễ sai nghĩa tiếng Việt để kiểm tay hết toàn bộ:
     - Từ **đa âm / đa nghĩa** (ZH: `行/乐/长/得/着/只/地/为/种/干/卡/差/过/比/还/...`; EN: từ vừa danh từ vừa động từ như `book`, `watch`, `play`, `right`, `present`, `lead`; JA: đồng âm khác Kanji).
     - Từ **giả bạn bè Hán–Việt** (ZH: `便宜`, `勉强`, `厉害`, `手纸`, `爱人`, `走`, `汤`, `点心`, `可怜`, `放心`... — dễ bị dịch máy theo âm Hán-Việt sai nghĩa!).
     - Từ có `meaningVi` quá ngắn (`<= 2` ký tự), quá dài (`> 60` ký tự), chứa chữ Hán/Anh/Nhật/Latin lạc, chứa âm Hán-Việt thô không phải nghĩa phổ thông (như lỗi `过 = Quách`, `比 = Bỉ` mà Tab C từng bắt gặp ở `YL-017`), hoặc trùng `meaningVi` hoàn toàn giữa 2 từ khác nghĩa (như lỗi cũ `脚`/`腿`).
2. **Lớp 2 — Mẫu ngẫu nhiên phân tầng độc lập (cỡ mẫu `N = 360` từ, cố định `seed`):**
   - Chia đều **3 ngôn ngữ × 4 chặng**: **`120` từ ZH** (`30`/stage, gồm cả tỉ lệ từ track `bct`/`nang-cao`) + **`120` từ EN** (`30`/stage) + **`120` từ JA** (`30`/stage) = **`360` từ** (`8,3%` tổng kho; theo phân phối nhị thức, nếu `0/120` lỗi mỗi ngôn ngữ thì cận trên tỷ lệ lỗi thực toàn ngôn ngữ ở độ tin cậy 95% là `< 2,5%`; nếu phát hiện `>= 3` lỗi nặng trong 1 ngôn ngữ phải mở rộng kiểm tiếp phân tầng đó lên `250` từ hoặc quét trọn stage).

### b2. Nguồn đối chiếu chuẩn bắt buộc cho từng ngôn ngữ (cấm dùng 1 nguồn dịch máy duy nhất)
| Ngôn ngữ | Nguồn đối chiếu chính (1) | Nguồn đối chiếu chéo (2 — xác minh nghĩa Việt & sắc thái) | Lưu ý đặc thù khi đối chiếu |
|---|---|---|---|
| **Tiếng Trung (ZH)** | *Hiện Đại Hán Ngữ Từ Điển* (现代汉语词典, ấn bản 7) / **CC-CEDICT** + **Pleco** | Từ điển Hán–Việt phổ thông (Thiều Chửu / Nguyễn Quốc Hùng — chỉ để kiểm **giả bạn bè**, KHÔNG dùng âm Hán-Việt làm nghĩa chính) + **Hanzii / Từ điển Trung–Việt (NXB KHXH)** | Nghĩa `meaningVi` phải khớp **đúng từ loại & cách đọc `pinyin` đang dạy trên thẻ** (nếu thẻ ghi `zhǎng` thì nghĩa phải là *"lớn lên, mọc"*, KHÔNG ghi *"dài"*); với từ hư từ/trợ từ (`了`, `着`, `过`, `把`, `被`, `吗`, `呢`) phải giải thích chức năng đời thường dễ hiểu cho trẻ/người mới, cấm dịch 1 từ Hán-Việt cụt. |
| **Tiếng Anh (EN)** | **Oxford Learner's Dictionary (OALD)** / **Cambridge Dictionary** (nghĩa cốt lõi ở trình độ A1–B2, US English khớp `YL-030`) | **Từ điển Anh–Việt (Viện Ngôn Ngữ Học / Lạc Việt / Cambridge EN–VI)** | Ưu tiên **nghĩa phổ biến nhất** mà câu ví dụ trên chính thẻ đang minh hoạ; nếu 1 từ có 2 nghĩa lớn khác từ loại (`book` danh từ vs động từ), `meaningVi` phải đồng nhất với `partOfSpeech` và câu `examples[]` của chính thẻ đó. |
| **Tiếng Nhật (JA)** | **JMdict / EDICT** & **Daijirin / Digital Daijisen** | **Từ điển Nhật–Việt (Mazii / NXB Giáo dục / JDict)** | Kiểm khớp 1–1 giữa mặt chữ (**Kanji + Kana**), cấp độ lịch sự (`です/ます` vs thể thường), và nghĩa tiếng Việt thực dùng (cảnh giác từ mượn Katakana khác nghĩa tiếng Anh gốc như `マンション` = *"chung cư"* KHÔNG phải *"biệt thự"*, `スマート` = *"thon gọn/gọn gàng"* KHÔNG chỉ *"thông minh"*, `アルバイト` = *"việc làm thêm"*). |

### b3. Tiêu chí đạt · Ai kiểm · Mở mã theo chùm
- **Phân loại mức lỗi trên mỗi từ kiểm:**
  - **Nặng (FAIL cứng):** sai hẳn nghĩa gốc, dịch nhầm sang giả bạn bè Hán–Việt/Katakana, dịch thành tên riêng/âm Hán-Việt vô nghĩa (`Quách`, `Bỉ`), hoặc `meaningVi` trái ngược với `pinyin`/câu ví dụ của chính thẻ.
  - **Vừa (Cần sửa):** thiếu sắc thái bắt buộc làm trùng nghĩa với từ kế cận (`脚` vs `腿`), sai từ loại giữa nghĩa và ví dụ, hoặc câu chữ dịch kiểu *word-by-word* cứng nhắc.
- **Ai kiểm:** **Tab C** chạy script quét Lớp 1 (100% rủi ro cao) + xuất bảng mẫu 360 từ (cố định `seed`) kèm đầy đủ cột `word | reading | meaningVi | example | exampleVi`; **Gaia** chấm độc lập toàn bộ `360` mẫu + toàn bộ danh sách cờ Lớp 1 theo nguồn chuẩn mục `b2`.
- **Bằng chứng đạt:** Tệp báo cáo `docs/audit/content-audit-b-meanings.json` (và `.md`) ghi đủ `360` bản ghi có phán quyết từng từ; **tỷ lệ lỗi Nặng sau sửa = `0/360`**, **tỷ lệ lỗi Vừa `< 2%` (`<= 7/360`)**; toàn bộ từ cờ Lớp 1 đạt `0` lỗi Nặng.
- **Quy tắc mở mã theo chùm:** Gom theo ngôn ngữ & họ lỗi (tối đa **4 chùm**):
  1. `ND-B1` *(Tab C)*: Nghĩa tiếng Việt ZH (nhóm giả bạn bè Hán–Việt, hư từ, đa âm lệch nghĩa).
  2. `ND-B2` *(Tab C)*: Nghĩa tiếng Việt EN (lệch từ loại thẻ↔ví dụ, nghĩa thứ yếu thay vì nghĩa phổ thông).
  3. `ND-B3` *(Tab C)*: Nghĩa tiếng Việt JA (từ mượn Katakana wasei-eigo, nhầm Kanji đồng âm/gần nét).
  4. `ND-B4` *(Tab C + K)*: Cổng tĩnh chặn tái phát (cấm `meaningVi` trùng nguyên âm Hán-Việt đơn âm không có nghĩa, cấm chữ ngoại ngữ lọt trong `meaningVi`, kiểm đồng nhất từ loại cơ bản).

---

## MẢNG (c) — NGỮ CẢNH CÂU VÍ DỤ (`7.523` CÂU VÍ DỤ + BÀI ĐỌC/THOẠI)

### c1. Quy mô & Cỡ mẫu chọn kiểm (2 lớp)
1. **Lớp 1 — Quét tự động toàn bộ `7.523` câu ví dụ + `86` bài đọc ZH + thoại EN/JA:**
   - Đo tự động 4 chỉ số máy tính: (i) **độ lặp khuôn mẫu (template diversity)** — tỷ lệ 10 khung đầu câu chiếm quá `20%` tổng câu (nhằm theo dõi sát tác động của `DT2-036` EN và `DT2-043` JA); (ii) **độ dài câu theo chặng** (Stage 1 không vượt quá trần ký tự/từ phù hợp người mới); (iii) **rò rỉ từ vượt stage (`taught_set`)** nối tiếp `YL-015`/`YL-016`/`YL-018`; (iv) **an toàn lứa tuổi (`DT2-004`)** không lọt chủ đề người lớn vào thẻ gắn `ageBand: 4-6` / `7-11`.
2. **Lớp 2 — Mẫu kiểm tay ngữ cảnh (cỡ mẫu `N = 240` câu ví dụ + `24` bài đọc/thoại):**
   - `80` câu ZH (`20`/stage, lấy cả từ mới sửa ở `YL-017`/`MỚI-12E`) + `80` câu EN (`20`/stage) + `80` câu JA (`20`/stage) + `24` đoạn đọc/thoại (`8` ZH + `8` EN + `8` JA), cố định `seed`.
   - *(Lưu ý thời điểm thực hiện: với EN `DT2-036`/`YL-018`, JA `DT2-043`, và ZH `YL-015` — nếu mã viết lại ví dụ đang mở, chạy vòng kiểm Lớp 2 này **làm cổng nghiệm thu đầu ra** sau khi Tab C viết lại, tránh kiểm trùng 2 lần trên dữ liệu cũ đã biết lỗi!)*

### c2. 5 tiêu chí ĐẠT cho từng câu ví dụ (đánh dấu `PASS` / `SỬA` theo thang 5 tiêu chí)
1. **Đúng cách dùng từ (Collocation & Grammar):** từ mục tiêu xuất hiện trong câu ví dụ phải dùng **đúng từ loại, đúng nghĩa đang dạy trên thẻ** (không đặt động từ làm danh từ, không dùng nghĩa bóng hiếm ở Stage 1), và **đúng kết hợp từ tự nhiên của người bản xứ** (không dịch ghép chữ Việt sang Trung/Anh/Nhật).
2. **Tự nhiên như người bản xứ nói/viết thật:** câu có tình huống giao tiếp cụ thể, giàu thông tin (không dùng câu khuôn sáo vô nghĩa kiểu *"Trong hội thoại thường dùng từ X"*, *"I like the word X"*, *"会話でXを使います"*).
3. **Đúng trình độ & Đúng chặng (`stage-1..4`):**
   - Stage 1: câu ngắn gọn, cấu trúc cơ bản, từ xung quanh nằm trong vốn đã học (tránh nhồi thành ngữ/ngữ pháp Stage 4 vào ví dụ Stage 1).
   - Stage 2–4: độ phức tạp ngữ pháp tăng dần theo chặng, giúp củng cố chính điểm ngữ pháp của chủ đề đó.
4. **Dịch tiếng Việt (`vi`) sát ngữ cảnh & tự nhiên:** bản dịch tiếng Việt diễn đạt trôi chảy như người Việt nói thật, không dịch thô *"bị động hóa"* kiểu Google Translate, giữ đúng sắc thái lịch sự/thân mật (đặc biệt kính ngữ/thể lịch sự JA và sắc thái câu hỏi/cảm thán ZH).
5. **Phù hợp lứa tuổi (`ageBand`):** câu gắn cho `4–6` và `7–11` phải dùng bối cảnh gia đình/trường học/thiên nhiên/đời sống gần gũi trẻ em — tuyệt đối không chứa bạo lực, rượu bia, nợ nần, công sở người lớn hay chủ đề nhạy cảm.

### c3. Ai kiểm · Bằng chứng đạt · Mở mã theo chùm
- **Ai kiểm:** **Tab C** chạy script quét Lớp 1 (khuôn lặp, độ dài, rò rỉ stage, `ageBand`) và trích xuất bảng mẫu `240` câu + `24` bài đọc/thoại; **Gaia** đọc & chấm độc lập toàn bộ `240 + 24` mẫu theo 5 tiêu chí mục `c2` (có ghi chú rõ tiêu chí trượt `C1..C5` cho từng câu FAIL).
- **Bằng chứng đạt:**
  - Tệp `docs/audit/content-audit-c-examples.json` (và `.md`) có đủ phán quyết từng câu.
  - **Tiêu chí đậu toàn vòng:** `0%` lỗi vi phạm `ageBand` (`C5`) và `0%` câu sai ngữ pháp/sai cách dùng từ cứng (`C1`); tỷ lệ câu khuôn sáo/không tự nhiên (`C2`) hoặc lệch dịch (`C4`) **`< 5%`** ở mỗi ngôn ngữ (và toàn bộ câu trượt trong mẫu đều được sửa).
- **Quy tắc mở mã theo chùm:** Không mở mã rời rạc — ánh xạ trực tiếp vào các mã sẵn có hoặc gom thành tối đa **4 chùm**:
  1. Gắn trực tiếp vào **`YL-015`** *(ZH ví dụ)*, **`DT2-036` + `YL-018`** *(EN ví dụ)*, **`DT2-043`** *(JA ví dụ)* nếu lỗi thuộc nhóm rò rỉ / khuôn sáo đã có mã.
  2. `ND-C1` *(Tab C)*: Chùm câu ví dụ sai cách dùng từ (collocation) / sai ngữ pháp bản xứ (tách riêng theo ngôn ngữ ZH/EN/JA nếu `>= 10` câu/ngôn ngữ).
  3. `ND-C2` *(Tab C)*: Chùm bản dịch tiếng Việt (`vi`) của câu ví dụ/bài đọc bị dịch máy cứng hoặc lệch sắc thái.
  4. `ND-C3` *(Tab C + K)*: Cổng tự động chống tái phát khuôn câu lặp (chặn 10 khung đầu câu vượt trần `%` và kiểm độ dài/tuổi theo stage).

---

## MẢNG (d) — CHỮ NGHĨA LỜI GIẢNG, GHI CHÚ SƯ PHẠM & GIAO DIỆN NGƯỜI HỌC

### d1. Phạm vi rà soát (chia đúng 3 tầng rõ ranh giới Tab)
1. **Tầng 1 — Lời giảng & ghi chú sư phạm trong kho nội dung (Tab C):**
   - Toàn bộ các trường `mnemonic`, `usageNoteVi`, `literalVi`, `grammarSpotlight`, `tipVi`, lời giới thiệu chủ đề/chặng trong `content/**/*.json`, `src/data/foundationCourse.ts`, `src/data/lang/{englishCourse,japaneseCourse,englishIpaData,japaneseKanaData,japaneseKanjiData}.ts`.
   - Kiểm **100% tiêu đề/giới thiệu chủ đề & điểm ngữ pháp** + **mẫu ngẫu nhiên 150 `mnemonic`/`usageNoteVi`** (`50` ZH + `50` EN + `50` JA).
2. **Tầng 2 — Văn bản giao diện, nút bấm, nhãn chế độ, lời phản hồi trong bài học (Tab B):**
   - Toàn bộ **`24` màn hình** (`src/screens/*.ts`), **`17` component** (`src/components/*.ts`), `index.html`, `public/privacy/index.html`, `public/manifest.webmanifest`.
   - Trọng tâm: nhất quán thuật ngữ hiển thị cho người học (ví dụ: không chỗ gọi `"Phiên âm"` chỗ gọi `"Gợi ý"`, không lộ tên kỹ thuật nội bộ như `FSRS`, `IDB`, `manifest`, `cache`, `fallback`, `bundle`, `token` ra mắt phụ huynh/trẻ em trừ trang chẩn đoán `#/status`), dấu câu & chính tả tiếng Việt chuẩn, không cắt cụt chữ trên màn điện thoại `390×844`.
3. **Tầng 3 — Thông báo lỗi, cảnh báo đồng bộ & phản hồi sư phạm phát sinh từ service (Tab A + B):**
   - Toàn bộ chuỗi hiển thị người dùng trong **`74` file `src/services/*.ts`** (nối tiếp trực tiếp hồ sơ `MỚI-12B` gồm ~52 chuỗi ở `authService.ts`, `securityGuard.ts`, `ProfileScreen.ts`, `SignOutConfirmModal.ts`, `ParentGateModal.ts` — cộng quét mở rộng nốt các service còn lại như `promptFirstFeedback.ts`, `sessionTimerService.ts`, `streakDisplayService.ts`, `cloudSyncQueue.ts`).

### d2. 6 tiêu chí ĐẠT cho chữ nghĩa lời giảng & giao diện
1. **Chính xác kiến thức ngôn ngữ trong lời giảng (`mnemonic`/`usageNoteVi`/`grammarSpotlight`):** không giải thích sai bộ thủ/chiết tự (nếu dùng mẹo nhớ hình tượng cho trẻ phải ghi rõ là mẹo nhớ, không ngụy tạo từ nguyên sai); giải thích biến điệu/ngữ pháp khớp 100% với quy ước đã chốt (`DT2-025`, `DT2-026`, `YL-030`).
2. **Giọng điệu thân thiện, không đổ lỗi, không hành chính (`DT2-009` / `MỚI-12B`):** 0 câu quy lỗi người học (*"Bạn làm sai quá nhiều"*, *"Bạn thao tác hơi nhanh"*), 0 giọng mệnh lệnh hành chính cứng (*"Vui lòng..."*, *"bị từ chối"*, *"không hợp lệ"*), 0 thuật ngữ hạ tầng lộ ra màn hình thường (`Firestore Rules`, `Firebase Console`, `reCAPTCHA`, `UTF-8`, `kẹp biên`).
3. **Nhất quán thuật ngữ xuyên suốt 3 ngôn ngữ:** lập 1 bảng thuật ngữ chuẩn 10–15 cụm dùng chung toàn app (ví dụ: *Lộ trình học*, *Ôn tập*, *Phiên âm / IPA / Pinyin*, *Chậm / Thường*, *Nghe thuần*, *Chuỗi ngày học*, *Hồ sơ*), đảm bảo cùng 1 khái niệm chỉ dùng 1 tên gọi.
4. **Sạch lỗi chính tả tiếng Việt, lỗi dấu thanh, lỗi mã hoá UTF-8 (mojibake) & lỗi trộn ngôn ngữ vô ý:** 0 chuỗi vỡ dấu (`Ã`, `Ä`, `á»`), 0 câu nửa Việt nửa Anh kiểu kỹ thuật (`"Sync thất bại"`, `"Load bài lỗi"`).
5. **Trung thực với tính năng thật (khớp `YL-042`, `YL-127`, `D-09`, `D-10`, `MỚI-12D`):** 0 câu quảng cáo quá sự thật, 0 nhãn chứng chỉ giả (`HSK/CEFR/JLPT`), 0 nút hứa hẹn hành vi không chạy.
6. **Gọn, đọc hiểu trong 3 giây trên màn điện thoại (`390×844`):** nhãn nút bấm `<= 4–5` từ, thông báo lỗi đúng mẫu 3 phần ngắn gọn (*Chuyện gì xảy ra → Dữ liệu vẫn an toàn → 1 bước tiếp theo*).

### d3. Ai kiểm · Bằng chứng đạt · Mở mã theo chùm
- **Ai kiểm:**
  - **Tab N** (phối hợp **Tab K** trích xuất danh sách chuỗi bằng script tĩnh, không sửa code): rà từ vựng thuật ngữ & chính tả trên bản trích xuất 3 tầng, phân nhóm lỗi theo đúng ranh giới Tab A / Tab B / Tab C.
  - **Gaia:** duyệt bảng thuật ngữ chuẩn, kiểm ngẫu nhiên `150` `mnemonic`/`usageNoteVi` + rà trực tiếp 24 màn hình (hoặc bản chụp text toàn bộ UI) để xác nhận giọng điệu & tính chính xác sư phạm.
- **Bằng chứng đạt:**
  - Tệp `docs/audit/content-audit-d-copy.md` gồm bảng thuật ngữ chuẩn + danh mục lỗi tìm thấy đã xử lý.
  - Quét tĩnh tự động toàn `src/screens/`, `src/components/`, `src/services/` (trừ `#/status` & `console.*`): **`0`** chuỗi mojibake, **`0`** cụm cấm hành chính/lộ kỹ thuật (mở rộng danh sách `dt2009FriendlyErrors.test.ts`), **`0`** nhãn chứng chỉ giả (`yl042ThreeLayerProgress`).
  - Mẫu `150` lời giảng sư phạm của Gaia đạt **`0`** lỗi kiến thức ngôn ngữ sai cứng.
- **Quy tắc mở mã theo chùm:** Gom thành tối đa **4 chùm** (tránh chồng chéo với `MỚI-12B` đã có):
  1. `ND-D1` *(Tab C)*: Chùm lỗi lời giảng sư phạm (`mnemonic`, `usageNoteVi`, `grammarSpotlight`) sai kiến thức hoặc lệch quy ước phiên âm.
  2. `ND-D2` *(Tab B)*: Chùm nhất quán thuật ngữ UI, chính tả, cắt chữ trên 24 màn hình & 17 component.
  3. `ND-D3` *(Tab A + B — gộp mở rộng cùng `MỚI-12B`)*: Chùm chuỗi thông báo lỗi/phản hồi trong `src/services/*.ts` còn giọng hành chính hoặc lộ kỹ thuật.
  4. `ND-D4` *(Tab K)*: Cổng quét tĩnh chống mojibake, chống cụm kỹ thuật/hành chính lộ ra UI người học.

---

## TỔNG HỢP LỊCH TRÌNH & QUY TẮC ĐIỀU PHỐI VÒNG KIỂM NỘI DUNG (SAU LƯỢT 12)

| Thứ tự | Mảng kiểm | Thời điểm chạy tối ưu | Đơn vị chuẩn bị dữ liệu / quét máy | Đơn vị kiểm độc lập & phán quyết | Đầu ra chứng từ bắt buộc |
|---:|---|---|---|---|---|
| **1** | **Mảng (a) — Đáp án & Bộ chấm** | Ngay sau khi chốt Lượt 12 | **Tab A** (bộ chấm động) + **Tab C** (1.199 câu tĩnh) | **Gaia** (120 mẫu phân tầng + kiểm đối kháng) | `content-audit-a-answers.{json,md}` + mở chùm `ND-A1..A4` (nếu có lỗi) |
| **2** | **Mảng (b) — Nghĩa TV `4.324` từ** | Song song Mảng (a) | **Tab C** (quét Lớp 1 rủi ro cao + rút 360 mẫu cố định `seed`) | **Gaia** (chấm 360 mẫu + cờ Lớp 1 theo từ điển chuẩn) | `content-audit-b-meanings.{json,md}` + mở chùm `ND-B1..B4` |
| **3** | **Mảng (d) — Lời giảng & Chữ nghĩa UI** | Song song Mảng (b) *(gộp nhịp `MỚI-12B`)* | **Tab N** (rà bảng trích xuất & chuẩn thuật ngữ) + **Tab K** (quét tĩnh) | **Gaia** (duyệt bảng thuật ngữ + 150 lời giảng) | `content-audit-d-copy.md` + mở chùm `ND-D1..D4` |
| **4** | **Mảng (c) — Ngữ cảnh `7.523` câu ví dụ** | Chạy Lớp 1 ngay; chạy Lớp 2 **gắn liền nghiệm thu** `YL-015`, `DT2-036/YL-018`, `DT2-043` | **Tab C** (quét khuôn lặp/rò rỉ/tuổi + xuất 240 câu & 24 bài đọc) | **Gaia** (chấm 240 câu + 24 bài đọc theo 5 tiêu chí) | `content-audit-c-examples.{json,md}` + mở chùm `ND-C1..C3` |

### 3 nguyên tắc mở mã theo chùm (bắt buộc giữ gọn sổ cái)
1. **Không mở 1 lỗi = 1 mã:** mọi lỗi cùng nguyên nhân gốc trong cùng 1 ngôn ngữ/tầng gom vào **1 chùm mã** (`ND-A*`, `ND-B*`, `ND-C*`, `ND-D*`), đính kèm danh sách tệp/ID lỗi dạng JSON làm phạm vi nghiệm thu.
2. **Không mở trùng mã đã có trên bảng:** lỗi ví dụ rò rỉ/khuôn sáo đã thuộc `YL-015`, `DT2-036`, `YL-018`, `DT2-043`; lỗi backfill `usageNoteVi`/`hanViet`/`GrammarSpotlight` đã thuộc `YL-150/151/152`; lỗi văn hành chính 5 file đã thuộc `MỚI-12B` — chỉ mở mã `ND-*` cho phần **nằm ngoài** các mã đang có.
3. **Đóng mã bắt buộc kèm cổng giữ lỗi:** mọi chùm `ND-*` sau khi sửa xong chỉ được chuyển `ĐÃ ĐÓNG` khi có test/cổng tự động chặn đúng lớp lỗi vừa phát hiện (hoặc biên bản tái kiểm độc lập 100% ca sửa nếu là lỗi ngữ nghĩa thuần không thể kiểm bằng regex).
