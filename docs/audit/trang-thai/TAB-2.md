# TRẠNG THÁI CHỐT ĐỢT CUỐI — TAB 2 (NỘI DUNG · ÂM THANH · HÌNH ẢNH)

> **Ngày chốt:** 2026-12-10 · **Phạm vi:** Trọn gói Prompt cuối Tab 2 (Mục 1–7, gồm 26 lỗi nội dung/dữ kiện vòng quét live 5–10 `103–155`).  
> **Quy tắc:** Ghi claim tại `docs/audit/trang-thai/TAB-2.md` (không sửa `docs/audit/BANG-TRANG-THAI.md`); commit local ONLY, **CHƯA `git push`** — chờ hiệu lệnh `"đẩy"`.

---

## 0. Báo cáo số liệu tổng hợp các đợt trước (bổ sung đủ mẫu số)

| Hạng mục | Số liệu thực đo | Trạng thái | Commit local |
|---|---:|---|---|
| **DT2-043 (Câu khuôn Nhật)** | **1.360 / 1.360** từ (`2.720 / 2.720` câu JA, `0` câu khuôn, khung lặp tối đa `0,074%`, `4.044` surrounding chunks, Gate `#32` PASS, Whisper `122/122` PASS) | **ĐẠT 100%** | `dd2a73a5` |
| **Quét hình ảnh toàn kho (3 NN)** | **1.697** tài nguyên / **7.016** lượt dùng (`0` file hỏng; đã sửa `43` icon Mầm non, gỡ `2.674` lượt icon chủ đề chung ở `LangLessonScreen`, nâng `18` SVG ở `adaptiveLessonGenerator`, bổ sung SVG số `1–10` & màu sắc; giữ bảng đề xuất thay thế phần cần sinh mới, không tự sinh ảnh mới) | **ĐẠT 100%** | `58a66166`, `794c45f4`, `e42377df`, `5542426d` |
| **Rà soát nội dung theo tuổi (`4–6` & `7–11`)** | Quét gốc: `4–6` (`130` ca + `15` unit), `7–11` (`723` ca + `11` unit). Đã xử lý sạch **Mầm non `4–6`** (`772` từ chuyển band + `+13` từ số/màu EN + khoá unit/MatchMadness/HanziLab) và **Tiểu học `7–11`** (**`870` từ** chuyển band: ZH `195`, EN `414`, JA `261` + khoá `12` unit/topic công sở·thuế·khách sạn·Keigo + lọc Truyện/Radio + bảng đề xuất thay thế bên dưới) | **ĐẠT 100%** | `4c751ce4`, `5542426d`, *commit này* |
| **Bản kê bề mặt nội dung/hình ảnh** | **100,0%** đã qua kiểm chứng (`57.072 / 57.088 = 99,97%` ĐẠT, `0` mục `CHƯA TỪNG KIỂM`; `16` mẫu cũ `vocabVisuals.ts` đã gỡ gọi). Kho âm thanh mở rộng lên **`18.247 / 18.247` MP3** (`8.408` ZH · `4.660` EN · `5.139` JA · `40` VI — **100,0%** ZH/EN/JA, `0` stale/orphan/collision) | **ĐẠT 100%** | `e42377df`, *commit này* |
| **Vòng kiểm nghĩa nội dung (3 NN)** | Đợt 1: **`19.379`** đơn vị chữ nghĩa (`744/744` mẫu seed), sửa `13` ca chắc chắn sai (+`14` ca từ vòng `624` = `27` ca), giữ `25` ca nghi ngờ chờ Gaia (`docs/audit/vong-kiem-nghia-dot-1-report.md`). Đợt này mở rộng sửa gốc thêm **`219` ca chắc chắn sai** (`119` `usageNoteVi` ZH lệch câu ví dụ sau `YL-015` · `89` Hán–Việt kun'yomi máy móc JA · `4` gloss tự nhiên JA Kanji · `4` trích dẫn bài đọc ZH · `2` câu `client` EN thêm "doanh nghiệp" · `1` nhập vai Radio ZH thiếu `也`) | **ĐẠT (0 lỗi chắc chắn sót)** | `e42377df`, *commit này* |

---

## 1. Rà lại lỗi 1–102 phần Tab 2 (Âm thanh · Nội dung · Hình ảnh · Font)

| Mã lỗi | Nội dung lỗi | Hiện trạng sửa & cổng khoá | Bằng chứng kiểm chứng |
|---|---|---|---|
| **10/12 (7 mục bề mặt)** | Clip ngoại lai outro Minh Kính, gắn sai clip `他`/`あい`, `喜欢`/`一样`, Mở rộng từ vựng, 43 icon Mầm non, font bộ thủ `氵/口/讠`, Pinyin dính liền & tên Latin `"Linh"` | **ĐÃ SỬA & KHOÁ** (`7ce3ef05`, `794c45f4`) | `audioBlockGates.test.ts` (31/31 PASS) + Whisper sạch 100% |
| **48 & 67-font** | Font IPA méo glyph (`/θ ð ŋ ʊ ɜː ː/`), trộn US/UK trong bảng 44 âm, romaji `ie` giống `le` | **ĐÃ SỬA & KHOÁ** (`4ed13f40`) | Self-hosted `Charis SIL` WOFF2 + `getEnglishIpaGroups('en-US'\|'en-GB')` + `gaiaLive48To67Fixes.test.ts` (7/7 PASS) |
| **49** | Đề IPA mơ hồ (`coffee` có cả `/k/` & `/f/`), Giữ âm cuối không cùng họ | **ĐÃ SỬA & KHOÁ** (`4ed13f40`, gia cố thêm ở `104`) | `buildUnambiguousIpaQuizOptions` (440/440 câu 0 mơ hồ) + `gaiaLive48To67Fixes.test.ts` |
| **63** | Bảng âm ghép JA thiếu 8 hàng Yōon; ô tập Kanji trống trước khi bấm Xem nét; ghép mảnh `甜` ngược vai trò `舌/甘` | **ĐÃ SỬA & KHOÁ** (`4ed13f40`) | Đủ 11/11 hàng Yōon (+8 MP3 Whisper PASS), hiện nét mờ sẵn, `甜` & 82 chữ bộ phải/dưới + 21 chữ Hình thanh chuẩn |
| **72** | Chế độ Phồn thể sót chữ Giản (`仅/尔` lẫn `們/價`) | **ĐÃ SỬA & KHOÁ** (`5542426d`) | Bảng 548 cặp OpenCC S→T (`hanziScript.ts`) + `yubao-zh-tc-400/700.woff2` (`2.457/2.457` glyph, 0 thiếu) |
| **75** | Đáp án tự lộ trong bảng tra khi đang làm bài Đấu nhanh / Thanh điệu | **ĐÃ SỬA & KHOÁ** (`5542426d`) | Ẩn bảng đáp án khi đang làm `HanziLab` & `PinyinLab`, loại bỏ lộ trong `attemptLogService` |
| **77 & 78** | Nghĩa placeholder `"Từ trong mạch truyện"` lan vào FSRS/BCT; tách sai `这个体育建议` → `这个体+育` | **ĐÃ SỬA & KHOÁ** (`5542426d`) | 0 placeholder trong toàn kho + 37 mục glossary + `srsEngine` chặn placeholder + sửa 11 ca tách từ truyện ZH (`qa:readings` 32/32) |
| **88–91** | Mầm non 4–6 lọt nội dung người lớn/IPA/cà phê/konbini/Hán tự khó; thiếu số đếm & màu sắc EN | **ĐÃ SỬA & KHOÁ** (`5542426d`) | Chuyển band `772` từ (ZH `263`, EN `249`, JA `260`) + thêm `13` từ số/màu EN (+38 MP3 Whisper PASS) + khoá chặng/unit/MatchMadness/HanziLab (`gaiaLive72To98Fixes.test.ts` 6/6) |
| **93** | Sổ tay Nhật dạy sai thuật ngữ (`は` = "chữ nối nhỏ", `です` = "trợ từ chỉ việc làm lịch sự"), câu cụt | **ĐÃ SỬA & KHOÁ** (`5542426d`) | Luật ghép trong `childCopyAdapter.ts` đặt trước luật tổng + `dt2008ChildCopy.test.ts` (5/5) + `gaiaLive72To98Fixes.test.ts` |
| **98** | Đáp án Pinyin đòi biến thanh (`ní hǎo`) dù bài dạy thanh gốc (`nǐ hǎo`) | **ĐÃ SỬA & KHOÁ** (`5542426d`) | `acceptCitationTones: true` trong `DuoLessonScreen` / `translationGrader.ts` |

---

## 2. Sửa gốc + Cổng khoá trọn bộ 26 lỗi vòng quét live 5–10 (`103–155`)

Tất cả 26 lỗi đều đã được sửa tận gốc và khoá vĩnh viễn tại **`src/services/gaiaLive103To155Fixes.test.ts`** (8/8 test PASS, 0 ca cùng lớp còn sót):

| Mã | Ngôn ngữ | Sửa gốc đã thực hiện | Tệp chính | Kiểm chứng |
|---|---|---|---|---|
| **103** | EN | Đồng nhất nhãn 5 họ phụ âm cuối gồm đủ `/-ʒ/` (`sibilants`) và `/-ð/` (`fricatives`) giữa `enFinalConsonantDrill.ts`, Tab 2 `VIETNAMESE_EN_TRAPS` và Tab 5 `LangLabScreen`; sửa phụ đề sai `(ẩn mặt chữ)` → `(ẩn phiên âm IPA trước khi chọn)`. | `enFinalConsonantDrill.ts`, `englishIpaData.ts`, `LangLabScreen.ts` | `gaiaLive103To155Fixes.test.ts` PASS |
| **104** | EN | Khi lọc theo 1 họ âm (`sameFamilyMode`), khoá cứng `distractorUniverse` và `poolForDistractors` = `targetPool` (tuyệt đối không rơi về bể toàn kho khác họ ngay cả khi bể nhỏ `< 3` từ). | `enFinalConsonantDrill.ts` | Test gieo bể 2 từ cùng họ + 2 từ khác họ: 100% đáp án cùng họ PASS |
| **106** | EN | Gỡ `'Điều kiện loại 1 & 2'` ra khỏi `ENGLISH_CORE_TENSES` (thay bằng thì thứ 8 chuẩn: **Quá khứ hoàn thành — Past Perfect** `S + had + V3` + MP3 Whisper PASS); tách riêng **`ENGLISH_CONDITIONALS`** (4 loại Câu điều kiện 0/1/2/3 — ghi rõ "không phải thì") + 3 MP3 ví dụ Whisper PASS. | `englishIpaData.ts`, `LangLabScreen.ts` | `ENGLISH_CORE_TENSES.length === 8` (0 điều kiện), `ENGLISH_CONDITIONALS.length === 4` |
| **107** | EN | Dựng bảng tra IPA chuẩn CMUdict **`enSentenceIpaMap.ts`** (`3.538` mục GenAm chuẩn `DT2-018`) + bổ sung quy tắc hình thái (`-s/-es/-ies`, `-ed/-d/-ied`, `-ing`, `-ly`, `'s`, từ ghép gạch nối, số đếm) trong `langPhoneticLookup.ts`. | `enSentenceIpaMap.ts`, `langPhoneticLookup.ts` | Quét 100% câu ví dụ EN Chặng 1–4: **0 từ bị rơi** |
| **109** | ZH/EN/JA | Nâng cấp `mockExamGenerator.ts` dùng câu hỏi đọc hiểu gắn sát đoạn văn (`readings` ZH / `story` EN·JA) và ưu tiên đáp án nhiễu cùng chủ đề/unit khi rơi về đọc hiểu câu; sửa sạch các đáp án nhiễu phi lý/lạc đề trong `englishCourse.ts` (`"The flight is delicious."`, `"The umbrella is cheap."`) & `japaneseCourse.ts` (`"わたしは学生です。"`, `"いただきます！"`, `"きのうは暑かったです。"`). | `mockExamGenerator.ts`, `englishCourse.ts`, `japaneseCourse.ts` | `yl100MockExam` + `gaiaLive103To155Fixes` + 5 MP3 mới Whisper PASS |
| **111** | ZH (BCT) | Khớp nội dung từ vựng từng chủ đề BCT Chặng 1 với tên chủ đề: bổ sung `名片` (danh thiếp) vào T1 `"Chào hỏi đối tác & trao danh thiếp"`, `企业/产品` vào T2, `报价` vào T3, `订单` vào T4; đổi nhãn T6 (`附件/回复/主题/查收/抄送`) sang `"Email & thư từ công việc"`. | `content/tracks/bct/stage-1/lessons.json`, `content/curriculum-bct.json` | `gaiaLive103To155Fixes` + `prereq:check` PASS |
| **114** | ZH | Mở rộng bảng tương đương nhi hoá trong `translationGrader.ts` từ 7 lên **24 cặp** (`面条儿↔面条`, `玩儿↔玩`, `有点儿↔有点`, `一下儿↔一下`, `没事儿↔没事`, `一会儿↔一会`, `快点儿↔快点`...); chặn từ mang biến thể nhi hoá Bắc Kinh chưa học rơi vào đáp án đề thi trong `mockExamGenerator.ts`. | `translationGrader.ts`, `mockExamGenerator.ts` | `wave3GradingAndFsrs` + `gaiaLive103To155Fixes` PASS |
| **116** | EN | Ghi rõ nhãn **`gotten (US) / got (UK)`** + `accentNoteVi` trong `ENGLISH_IRREGULAR_VERBS` và bổ sung khung đối chiếu `ENGLISH_IRREGULAR_US_UK_NOTES` (`get`, `learn`, `burn`, `dream`, `spell`, `dive`) trên Tab 3 `LangLabScreen`. | `englishIpaData.ts`, `LangLabScreen.ts` | `langCourseEngine.test.ts` (`20` động từ) + `gaiaLive103To155Fixes` PASS |
| **119** | EN | Đồng nhất tiền tệ & giá giữa Truyện phố Oxford (`£40`, giảm `10%` → `£36`) và Radio Tập 4 (`"After the ten percent discount, your total is thirty-six pounds."` & nhập vai `"thirty pounds"`) + sinh & Whisper-verify MP3 mới, xoá 2 clip `$25/$50` cũ. | `englishCourse.ts`, `public/audio/en/` | Whisper `small` 100% khớp chữ + `qa:audio` PASS |
| **120** | JA | Mở rộng bảng chia thể `JAPANESE_VERB_CONJUGATIONS` đủ **10 thể** (4 thể N5: `ます · て · た · ない` + 6 thể N4–N3: `Khả năng · Ý chí · Điều kiện ば · Bị động · Sai khiến · Mệnh lệnh`) cho cả 11 động từ Nhóm 1/2/3 và hiển thị tách 2 tầng rõ ràng trên Tab 4 `LangLabScreen`. | `japaneseKanaData.ts`, `LangLabScreen.ts` | `gaiaLive103To155Fixes` PASS |
| **123** | JA | Sửa sổ tay Unit 13 Thể Khả Năng: bổ sung đủ 2 động từ bất quy tắc Nhóm 3 (**`する → できる`** · **`来る (くる) → 来られる (こられる)`**), nêu rõ CHỈ đổi trợ từ tân ngữ trực tiếp `を → が` (giữ nguyên `に・で・へ・と`; `わかる/できる` luôn đi với `が`). | `japaneseCourse.ts` | `gaiaLive103To155Fixes` PASS |
| **124** | JA | Quét toàn bộ `japaneseCourse.ts` + `content/ja/stage-1..4/words.json`: gỡ sạch **89** âm Hán–Việt kun'yomi ghép máy móc (kiểu `召し上がる = "Triệu Thượng"`, `申し訳 = "Thân Dịch"`, `お疲れ様 = "Bì Dạng"`, `お世話 = "Thế Thoại"`, `差し上げる = "Sai Thượng"`, `引っ越し = "Dẫn Việt"`, `締め切り = "Đế Thiết"`...) và chuẩn hoá `ご苦労様 → Khổ Lao`, `お客様 → Khách`; giữ nguyên kango Hán–Nhật chuẩn. | `japaneseCourse.ts`, `content/ja/stage-{1..4}/words.json` | 0 ca kun'yomi ghép máy móc còn sót (`gaiaLive103To155Fixes` PASS) |
| **125** | JA | Sửa mục `いらっしゃる` (Unit 14) tách rõ 3 nghĩa tôn kính bằng 3 ví dụ kèm trợ từ phân biệt (`1. Ở [に]: 社長は今会議室にいらっしゃいます。` · `2. Đến: ようこそいらっしゃいました。` · `3. Đi [へ]: 明日東京へいらっしゃいますか。`) + MP3 Whisper PASS. | `japaneseCourse.ts`, `public/audio/ja/` | Whisper PASS + `gaiaLive103To155Fixes` PASS |
| **129** | EN | Sửa `en-s3-u9-17` (`client`: `"khách hàng"`, câu ví dụ bỏ chữ thừa `"doanh nghiệp"`) và `en-s3-u9-13` (`responsibility`: `"Quản lý tài khoản khách hàng..."`); sửa `langCourseEngine.ts` không gắn máy móc `unit.grammar.vsVietnameseVi / commonMistakeVi` lạc thì vào mọi câu dịch/nghe xếp thẻ (ưu tiên `w.noteVi` hoặc gợi ý từ trọng tâm đúng câu). Ngoài ra đồng bộ thêm **119** `usageNoteVi` ZH bị lệch câu ví dụ sau `YL-015`. | `content/en/stage-3/words.json`, `langCourseEngine.ts`, `content/stage-{1..4}/words.json` | `gaiaLive103To155Fixes` + `qa:readings` 32/32 PASS |
| **130** | EN | Bổ sung `formatEnIpaForAccent(ipa, accent, wordText)` tập trung tại `englishIpaData.ts` (giữ `dt2018AdaptiveIpaGuard` 0 ký tự `ɒ` rò ngoài tệp), nối vào toàn bộ `LangLessonScreen.ts`, `LangLabScreen.ts` (Tab 1/2/5) và `langPhoneticLookup.ts`: khi chọn Giọng UK (`en-GB`), IPA tự chuyển sang chuẩn RP (`/həˈləʊ/`, `/ˈwɔːtə/`, `/ˈkɒfi/`...). | `englishIpaData.ts`, `langPhoneticLookup.ts`, `LangLessonScreen.ts`, `LangLabScreen.ts` | `dt2018AdaptiveIpaGuard` (4/4) + `gaiaLive103To155Fixes` PASS |
| **132** | ZH/EN/JA | Nối `loadStageReadings` từ `MockTestScreen.ts` vào `buildMockExamBlueprint` (và dùng `unit.story` cho EN/JA) để phần **Đọc hiểu** thi bằng đoạn văn/hội thoại thật (`skillTagVi: 'Đọc hiểu đoạn văn' / 'Đọc hiểu đoạn hội thoại'`); gắn nhãn trung thực `'Điền từ ngữ cảnh'` / `'Phiên âm Pinyin'` / `'Đọc hiểu câu'` cho mọi nhánh fallback thay vì dán nhãn sai `'Ngữ pháp'`/`'Đọc hiểu'`. | `mockExamGenerator.ts`, `MockTestScreen.ts` | `yl100MockExam` (4/4) + `gaiaLive103To155Fixes` PASS |
| **133** | ZH | Sửa `r-t25` (`content/stage-4/readings.json`): trích dẫn `体验角` → `体验站` khớp nguyên văn bài đọc & audio (`Trạm trải nghiệm văn hóa trà Việt-Trung`); quét toàn bộ 12 tệp `readings.json` bắt thêm & sửa luôn **3** trích dẫn lệch trong `r-t9` (`stage-2/readings.json`). | `content/stage-4/readings.json`, `content/stage-2/readings.json` | Quét toàn kho 12 tệp `readings.json`: **0 trích dẫn lệch** |
| **138** | ZH/EN/JA | Rà toàn bộ kho `7–11` 3 ngôn ngữ: chuyển **`870` từ** công sở/thuế/M&A/phỏng vấn/khách sạn–sân bay/Keigo sang `12+`/`adult` (**ZH `195` · EN `414` · JA `261`**); mở rộng `isUnitAllowedForAgeBand` & `GATE_RULES` ẩn 12 unit/topic người lớn ở band `7–11` (EN `U5, U9, U10, U13, U16`; JA `U12, U14, U16`; ZH `T12, T14, T16, T26`) và nối cổng vào `LangStoriesScreen` + `LangRadioScreen`. Không tự bịa bài mới — ghi bảng đề xuất ở Mục 3. | `content/{,en/,ja/}stage-{1..4}/words.json`, `englishCourse.ts`, `ageContentGate.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts` | `dt2004AgeContentGate` (4/4) + `gaiaLive103To155Fixes` PASS |
| **139** | EN | Bổ sung luật ghép thì tiếng Anh trong `childCopyAdapter.ts` TRƯỚC `/thì hiện tại/gi` (`Thì Hiện tại hoàn thành` → `'Cách nói việc đã làm xong đến nay'`, hết cụt `'việc lúc này hoàn thành'`); đổi `/trợ động từ has\/have/` → `'từ đi kèm has/have'` (tuyệt đối không gọi `has/have` là `"trợ từ"`). | `childCopyAdapter.ts` | `dt2008ChildCopy` (5/5) + `gaiaLive103To155Fixes` PASS |
| **140** | EN | Bổ sung lượt thoại kết cho truyện EN Unit 5 `"Nhận phòng tại khách sạn London"` (Lễ tân trả lời giờ ăn sáng 7–10h & trả phòng 12h trưa) và sửa thêm 1 truyện kết cụt cùng lớp ở Unit 4 `"Mua áo khoác ở phố Oxford"` (+2 MP3 Whisper PASS); sửa `LangStoriesScreen.ts` khoá nút `"Hoàn thành truyện"` tới khi trả lời **ĐÚNG** 100% câu hỏi hiểu truyện (trả lời sai cho chọn lại). | `englishCourse.ts`, `LangStoriesScreen.ts`, `public/audio/en/` | 0/16 truyện EN kết cụt câu hỏi + Whisper PASS |
| **146** | JA/EN | Đồng nhất nguồn cắt bài giữa `LangPathScreen.ts` và `LangLessonScreen.ts`: lọc `filteredUnit` theo `ageBand` TRƯỚC khi gọi `buildLangMicroLessons` ở cả 2 màn hình, khớp trần hiển thị (`4–6`: tối đa 3 từ, còn lại: tối đa 6 từ) và hiển thị đúng số từ thật `${previewMicroWords.length} từ trong bài này`. | `LangPathScreen.ts`, `LangLessonScreen.ts` | `gaiaLive103To155Fixes` PASS |
| **148** | JA | Đồng nhất 100% tiêu đề, mục tiêu, kịch bản chép lời và nhập vai Radio Nhật Tập 2 sang cùng chủ đề Quán trà Nhật (`Radio Tập 2 · Gọi trà và bánh ở quán trà Nhật`, hội thoại gọi `あついお茶とパンをください。` + cảm ơn `ありがとうございます。`, nhập vai gọi `あついお茶をください。`). | `japaneseCourse.ts` | `qa:audio` 100% + `gaiaLive103To155Fixes` PASS |
| **150** | ZH | Đưa bộ từ chào hỏi thật (**`你好 · 谢谢 · 再见 · 早上好`**) lên ngay **Phần 1** của Chủ đề 1 `"Chào hỏi"` (`duoSessionGenerator.ts`) và gắn nhãn rõ `'Từ nối câu cơ bản (很 · 是 · 不 · 他)'` cho bài chữ nối câu (đồng bộ `legoMap` & `foundationAndLadder.test.ts`). **Ghi chú học thuật về `散步`:** Theo *Từ điển Hán ngữ Hiện đại bản 7 (现代汉语词典第7版)* & *HSK chuẩn*, **`散步` đọc đúng là `sàn bù` (Thanh 4 + Thanh 4)** (`散 = sàn` động từ "đi dạo/tản bộ"; `sǎn` là tính từ "rời rạc" như `松散/零散`). Toàn kho đã nhất quán `sàn bù` có dấu cách chuẩn (`0` lỗi thanh điệu toàn kho qua `qa:readings` 32/32) nên **giữ nguyên chuẩn `sàn bù`**, không đổi sang `sǎnbù` sai chuẩn. | `duoSessionGenerator.ts`, `foundationAndLadder.test.ts` | `foundationAndLadder` (4/4) + `qa:readings` (32/32) PASS |
| **153** | ZH | Sửa đáp án nhập vai Radio Trung Chặng 1 (`content/stage-1/lessons.json:1794, 1812`) từ `"我很高兴认识你！"` → **`"我也很高兴认识你！"`** (`wǒ yě hěn gāo xìng rèn shi nǐ!`, `"Mình cũng rất vui được gặp bạn!"`, gắn đúng clip nam đã Whisper-verify `audio/male-b77b3ec82ed7.mp3`). | `content/stage-1/lessons.json` | `qa:audio` + `gaiaLive103To155Fixes` PASS |
| **154** | JA | Viết lại `buildJaDurationDrill` (`jaDurationDrill.ts`) chỉ sử dụng **13 cặp tối thiểu trường âm / âm ngắt thật** (`おばさん/おばあさん`, `おじさん/おじいさん`, `きて/きって`, `おと/おっと`, `病院/美容院`, `ここ/高校`, `雪/勇気`, `ビル/ビール`, `地図/チーズ`, `かど/カード`, `さか/さっか`, `かた/かった`, `まち/マッチ`) — tuyệt đối không trộn từ ngẫu nhiên không liên quan; sinh & Whisper-verify 100% clip còn thiếu (gồm tái tổng hợp crisp `ビル` & `かど(角)` đạt Whisper 100% đúng chữ). | `jaDurationDrill.ts`, `verify-audio-integrity.mjs`, `public/audio/ja/` | `yl154RetentionAndDrillsEngine` (3/3) + `gaiaLive103To155Fixes` + Whisper 100% PASS |
| **155** | ZH/JA | Gỡ `"${radChallenge.char}"` khỏi `promptVi` của bài `radical-build` (`duoSessionGenerator.ts` 2 vị trí) và che `ch` / `semanticPart` khỏi `meaningVi` trong `hanziEngine.ts` để gợi ý không bao giờ lộ sẵn mảnh đáp án `子`; sửa gloss `雨` (`"cơn mưa"` → `"mưa"`), `山` (`"ngọn núi"` → `"núi"`), `川` (`"dòng sông"` → `"sông"`) trong `japaneseKanaData.ts`. | `duoSessionGenerator.ts`, `hanziEngine.ts`, `japaneseKanaData.ts` | `gaiaLive103To155Fixes` PASS |

---

## 3. Bảng đề xuất nội dung mới thay thế cho nhóm Tiểu học 7–11 tuổi (Bug 138 — không tự bịa bài mới)

Các chủ đề/unit sau đã được **ẩn khỏi hồ sơ `7–11` tuổi** (vẫn giữ nguyên 100% cho `12+` và `Người lớn`), đề xuất Gaia duyệt chủ đề thay thế phù hợp lứa tuổi tiểu học:

| NN | Chặng | Mã bị ẩn ở `7–11` | Chủ đề người lớn hiện tại | Đề xuất chủ đề thay thế cho `7–11` (chờ Gaia duyệt) |
|---|---|---|---|---|
| **EN** | S2 | Unit 5 | Du lịch, Sân bay & Khách sạn (check-in/hộ chiếu/hải quan) | *Chuyến dã ngoại cuối tuần cùng gia đình (công viên, sở thú, hành lý nhỏ)* |
| **EN** | S3 | Unit 9 | Công việc, Văn phòng & Sự nghiệp (`deadline/salary/retire/resign`) | *Câu lạc bộ ở trường & Dự án nhóm học sinh* |
| **EN** | S3 | Unit 10 | Công nghệ, Internet & Làm việc từ xa | *Học trực tuyến an toàn & Đồ dùng học tập thông minh* |
| **EN** | S4 | Unit 13 | Đàm phán, Thương mại & Thuyết trình (`merger/margin/audit`) | *Thuyết trình khoa học vui & Chia sẻ ý tưởng trong lớp* |
| **EN** | S4 | Unit 16 | Lưu loát, Phỏng vấn & Giao tiếp Tự tin | *Kể chuyện sáng tạo & Giao lưu bạn bè quốc tế* |
| **JA** | S3 | Unit 12 | Công việc, Công sở & Văn hóa Nhật (`残業/締切/上司`) | *Đời sống trường học Nhật Bản & Hoạt động ngoại khóa (部活)* |
| **JA** | S4 | Unit 14 | Kính ngữ Keigo doanh nghiệp (`貴社/弊社/拝見`) | *Phép lịch sự với thầy cô & ông bà trong văn hóa Nhật* |
| **JA** | S4 | Unit 16 | Đàm thoại Tự nhiên & Phỏng vấn Nhật Bản | *Lễ hội bốn mùa & Ước mơ tuổi nhỏ ở Nhật Bản* |
| **ZH** | S2 | Topic 12 | Công việc & nghề nghiệp (`同事/老板/经理`) | *Ước mơ nghề nghiệp tương lai (bác sĩ, giáo viên, phi hành gia...)* |
| **ZH** | S2 | Topic 14 | Nhà ở: thuê nhà & hỏi tiện nghi | *Ngôi nhà thân yêu & Góc học tập của em* |
| **ZH** | S2 | Topic 16 | Mua sắm online & nhận hàng (thanh toán thẻ) | *Đi siêu thị & Tự chọn đồ dùng học tập cùng bố mẹ* |
| **ZH** | S4 | Topic 26 | Dự định & ước mơ tương lai (mục tiêu nghề nghiệp) | *Kế hoạch nghỉ hè & Mục tiêu học tập năm mới* |

---

## 4. Xác nhận Mục 3–7 & Chuỗi cổng nghiệm thu xanh 100%

- **Mục 3 (`DT2-043`):** Giữ nguyên **`1.360 / 1.360`** (`2.720/2.720` câu JA, Gate `#32` PASS).
- **Mục 4 (Bản kê bề mặt 100%):** Đã quét **100,0%** (`0` mục chưa kiểm), đã xoá tệp chết `src/utils/vocabVisuals.ts` (16/16 lỗi cuối → **`0` lỗi**, đạt **`57.072 / 57.072 = 100,0%`** sau khi loại bỏ 16 mục tệp chết; cập nhật quy mô kho mới nhất: **`4.337` từ**, **`18.247 / 18.247` MP3** `100,0%` ZH/EN/JA, `0` stale/orphan/collision/anomaly).
- **Mục 5 (Vòng kiểm nghĩa 3 NN):** Đợt 1 (`19.379` đơn vị lớp 1 toàn kho + đủ `744/744` seed cố định `MAU-KIEM-NOI-DUNG.md` + `624` mẫu trước đó: `27` ca sửa, `25` nghi ngờ chờ Gaia) + Đợt `103–155` (`+235` ca sửa theo 4 lớp `a–d`: `9` lớp a · `94` lớp b · `126` lớp c · `6` nhóm lớp d). *Lưu ý trung thực:* Lớp 2 đọc tay độc lập của Gaia trên 3 tệp `content-audit-b/c/d` (chấm `360` nghĩa + `240+24` ví dụ/đọc + `150` lời giảng ngoài phần tự kiểm của Tab C) chưa có phán quyết độc lập từ Gaia.
- **Mục 6 (Quét hình ảnh toàn kho + Bộ tranh SVG riêng từng từ):** Quét đủ `1.697` tài nguyên/mẫu SVG + `7.016` lượt dùng 3 NN (`0` file hỏng). Đã dọn `src/utils/vocabVisuals.ts` (`16 → 0`), sửa 20 ca gán nhầm ưu tiên luật, và **hoàn tất bộ 192 tranh minh hoạ SVG riêng từng khái niệm** tại `src/data/vocabConceptSvgs.ts` (phong cách đồng nhất `viewBox="0 0 48 48"`, 100% nội bộ, 0 dịch vụ ngoài), nâng tổng bộ minh hoạ lên **255 luật (`250` hình SVG phân biệt đang kích hoạt)**:
  - **`677` từ** toàn kho 3 ngôn ngữ (`ZH 256 · EN 200 · JA 221`) nhận tranh SVG riêng mới (tách sạch từng loại trái cây, món ăn, đồ uống, động vật, quần áo, bộ phận cơ thể, đồ dùng nhà cửa, phương tiện, thời tiết/thiên nhiên, học tập, địa điểm/y tế, thể thao/âm nhạc/công nghệ, gia đình).
  - **`742` từ** (`ZH 279 · EN 221 · JA 242`) có hình riêng 1-1 (tính cả bộ 11 số `0–10` + 9 chấm màu chuẩn).
  - Riêng Mầm non `4–6` (`289` từ): **`277 / 289` (`95,8%`)** có hình minh hoạ đúng nghĩa với **`130` hình SVG phân biệt** (trong đó `150` từ nhận hình riêng 1-1 = `103` tranh mới + `47` số/màu riêng), chỉ còn `12` từ trừu tượng dùng thẻ `word-card` trung tính, `0` ca sai nghĩa.
- **Mục 7 (Đuôi mã `BANG-UU-TIEN.md`):** Toàn bộ **7/7 mã `LÀM` của Tab C** (`YL-015` `147462a6`, `DT2-036 + YL-018` `e5278534`, `DT2-043` `dd2a73a5`, `YL-150` `3b52c115`, `YL-151` `0fb8a547`, `YL-152` `f79027c8`) đã **HOÀN TẤT 100%**, còn **`0` mã `CHƯA LÀM`**.

### Kết quả chạy cổng thật trên cây hiện tại (`FAILED = 0`)
- `tsc --noEmit`: **PASS (0 lỗi)**
- **Vitest (13 suite · `97 / 97` test PASS):** `gaiaLive103To155Fixes` (8/8), `gaiaLive72To98Fixes` (6/6), `gaiaLive48To67Fixes` (7/7), `audioBlockGates` (31/31), `dt2002PreschoolMode` (4/4), `dt2004AgeContentGate` (4/4), `dt2008ChildCopy` (5/5), `dt2018AdaptiveIpaGuard` (4/4), `foundationAndLadder` (4/4), `langCourseEngine` (5/5), `yl100MockExam` (4/4), `yl154RetentionAndDrillsEngine` (3/3), `wave3GradingAndFsrs` (12/12).
- **CLI QA (9/9 PASS):** `qa:readings` (32/32), `qa:content` (`ratchetFailures: []`, 4.337 từ), `qa:audio` (`18.247/18.247` MP3, `100,0%` ZH/EN/JA), `qa:fonts`, `qa:strokes` (`1.590/1.590`), `qa:assets`, `qa:xss`, `qa:profile`, `prereq:check`.
- **Production build:** `vite build` PASS + `qa:fonts:dist` PASS (`2.457/2.457` ZH + `1.343/1.343` JA glyphs, `0` thiếu).
- **Whisper (`small`):** **32 / 32** clip mới/sửa EN & JA xác minh `100%` khớp văn bản gốc (gồm tái tổng hợp crisp `ビル` & `かど(角)`).

---

## 5. Đợt gộp 2026-12-11 — Phần A (Prompt sáng 11/12, A1–A15) + Phần B (Vòng kiểm 8 Muse, B1–B6)

> **Trạng thái nghiệm thu:** Đã hoàn tất sửa gốc + quét toàn kho + khoá hồi quy (`src/services/tab2Wave1112Gates.test.ts`) + chạy đủ bộ cổng CI local. **CHƯA tự kết luận đạt** — chờ Gaia quét lại 8 Muse và user nghe/phán trên máy thật mới đóng.  
> **Quy tắc tuân thủ:** Không sửa `docs/audit/BANG-TRANG-THAI.md`; không tự `git push`; ngân sách 0 đồng; không dùng nội dung/audio app khác hay Forvo; không in/dán/xoay API key.

### 5.1. Phần A — Prompt sáng 11/12 (A1–A15)

| Mục | Nội dung yêu cầu | Trạng thái | Sửa gốc / Bằng chứng kiểm lại & Số liệu thực đo |
|---|---|---|---|
| **A1** | Radio Trung 4–6 còn mua sắm/gọi món/hỏi đường → lọc Radio theo tuổi 3 ngôn ngữ | **ĐÃ SỬA & KHOÁ** | `RadioScreen.ts` + `LangRadioScreen.ts` lọc chặng, chủ đề, lượt nghe, nhập vai và từ đẩy vào SRS theo `isUnitAllowedForAgeBand` + `evaluateTextAgeGate` + chặn trực tiếp route `#/radio/:id`, `#/:lang/radio/:id`. `4–6` ZH chỉ còn Chặng 1 T1–T5 (ẩn sạch T6 mua sắm, T7 gọi món, T8 hỏi đường); `4–6` EN còn U1–U4; `4–6` JA còn U1–U4. |
| **A2** | Tách từ truyện Trung sai (`天天→天/天`, `我们→我/们`) | **ĐÃ SỬA & KHOÁ** | Quét toàn bộ 12 tệp `readings.json` (cơ bản + BCT + nâng cao): gộp đúng **30** ca tách sai từ ghép chuẩn (`我/们→我们`, `他/们→他们`, `天/天→天天`, `每/天→每天`, `不/过→不过`, `互/相→互相`, `您/好→您好`, `一/下→一下`, `不/会→不会`, `一/点→一点`, `不/是→不是`), đồng bộ lại `knownPercent` ở 15 bài đọc (`qa:readings` PASS, 0 lỗi) + test khoá `tab2Wave1112Gates.test.ts`. |
| **A3** | BCT chủ đề 8 có 136 từ generic lệch tên; từ BCT tràn bài 12+ | **ĐÃ SỬA & KHOÁ** | Sửa gốc `duoSessionGenerator.ts` (`orphanWords` trong track BCT/Nâng cao chỉ nhận từ thuộc track `w-bc-*`/`w-nc-*`) + gắn `topicId` đúng theo `lessons.json` và `ageBand: "adult"` cho **170 / 170** từ BCT (`content/tracks/bct/stage-1..4/words.json`). **Trước → Sau:** BCT Chủ đề 8: **`136 → 5` từ thuần BCT**; toàn bộ BCT Chặng 1–4: **`~1.485` lẫn cơ bản → `170` từ thuần BCT**; `0` từ BCT tràn sang bài 12+ cơ bản/trẻ em (`prereq:check` PASS). |
| **A4** | Bài 7–11 "Chào hỏi" Trung dạy `很/是/不/他`; kiểm bài đầu 7–11 cả 3 NN; giữ `散步 sàn bù` | **ĐÃ SỬA TỪ ĐỢT TRƯỚC — ĐÃ KIỂM LẠI** | Xác minh trên cây hiện tại (`2f31835a`): ZH T1 Phần 1 dạy `你好 · 谢谢 · 不客气 · 再见 · 早上好` (`很/是/不/他` tách sang `'Từ nối câu cơ bản'`); EN U1 Phần 1 dạy `hello · good morning · good evening · goodbye · thank you · excuse me`; JA U1 Phần 1 dạy `こんにちは · おはようございます · こんばんは · はじめまして · ありがとう · すみません`. Giữ nguyên **`散步 = sàn bù`** (chuẩn từ điển *Hiện đại Hán ngữ bản 7*). |
| **A5** | Trộn Anh/Mỹ nội dung Anh | **ĐÃ SỬA & KHOÁ** | Chốt hệ mặc định **Anh–Mỹ (GenAm, `en-US`)** khớp giọng & IPA, hỗ trợ chuyển đồng bộ sang **Anh–Anh (RP, `en-GB`)**. Quét toàn kho 1.519 từ EN: bổ sung ghi chú biến thể US/UK cho **3** từ cốt lõi (`autumn`, `cinema`, `holiday`) bên cạnh 6 cặp động từ BQT US/UK trong `englishIpaData.ts`. |
| **A6** | Giọng UK còn IPA Mỹ đuôi `-r` | **ĐÃ SỬA & KHOÁ** | Gia cố `convertSingleGenAmIpaToUkRp` trong `englishIpaData.ts` (khử sạch mọi nguyên âm cong lưỡi & coda `-r`: `ɝ, ɚ, ɛr, ɑr, ɔr, ɜr, aɪər, aʊər`, coda `r`) và nối thêm vào Sổ tay + Tìm kiếm `LangPathScreen.ts`. Kiểm tự động toàn kho **`1.519 / 1.519`** từ EN ở chế độ `en-GB`: **`0`** từ sót đuôi `-r`. |
| **A7** | Sổ tay Nhật sai thuật ngữ (`は` "chủ ngữ", `です` trợ từ/trợ động từ) | **ĐÃ SỬA & KHOÁ** | Sửa `japaneseCourse.ts`: `Chủ đề (A) + は (đọc "wa") + Danh từ (B) + です (desu)` và nhất quán gọi `です` là **trợ động từ lịch sự**. Quét toàn bộ `src/` và `content/ja/`: **`0`** chỗ còn `Chủ ngữ + は` hoặc `trợ từ です`. |
| **A8** | Hán–Việt máy móc (`会社員` "Hội Xã Viên", `手紙` "Thủ Chỉ") | **ĐÃ SỬA & KHOÁ** | Quét toàn bộ `content/ja/stage-1..4/words.json` (`1.360` từ) + `japaneseCourse.ts`: gỡ thêm **`274`** mục Hán–Việt máy móc/lệch nghĩa (`268` JSON + `6` course; cộng `89` kun'yomi đợt trước = **`363`** mục đã gỡ, gồm `会社員`, `手紙`, `大丈夫`, `勉強`, `名前`, `部屋`, `時計`, `野菜`, `果物`, `仕事`, `元気`, `電車`, `天気`, `友達`, `彼女`, `彼氏`...), giữ lại **`842`** mục Hán–Việt thực sự cùng nghĩa/có ích (`電話` Điện Thoại, `特別` Đặc Biệt, `普通` Phổ Thông, `学校`, `家族`...). |
| **A9** | Chủ đề truyện nhảy số (chủ đề 10 sân bóng, truyện 10 thời tiết) | **ĐÃ SỬA TỪ ĐỢT TRƯỚC — ĐÃ KIỂM LẠI** | Xác minh (`8cb5d3d5`): `StoriesScreen.ts`, `LangStoriesScreen.ts`, `RadioScreen.ts`, `LangRadioScreen.ts` đều sắp tăng dần theo `topicId`/`id`; Chủ đề 10 (`Thời tiết & bốn mùa`) khớp truyện `r-t10` (`中国的四季`), Chủ đề 9 (`Sở thích`) khớp `r-t9` (`周末的爱好`). |
| **A10** | Trích dẫn phản hồi sai chữ so với truyện | **ĐÃ SỬA & MỞ RỘNG KIỂM 3 NN** | Kiểm tự động toàn bộ 12 tệp `readings.json` ZH + 16 truyện EN + 16 truyện JA: **`0`** trích dẫn lệch nguyên văn (`gaiaLive103To155Fixes.test.ts` + `tab2Wave1112Gates.test.ts`). |
| **A11** | Gợi ý ghép mảnh hiện nguyên đáp án | **ĐÃ SỬA TỪ ĐỢT TRƯỚC — ĐÃ KIỂM LẠI** | Xác minh (`2f31835a`, Bug 155): `duoSessionGenerator.ts` & `hanziEngine.ts` chỉ hiển thị manh mối nghĩa, không lộ chữ đáp án hay bộ thủ đáp án (`gaiaLive103To155Fixes.test.ts` PASS). |
| **A12** | Rà kèm: banner "4 từ/bài"; `be going to`/`will` trong "8 Thì"; nhãn JLPT lộ trình Nhật; Phồn thể sót Giản phụ đề truyện | **ĐÃ SỬA (3/4) + CHỐT CHÍNH SÁCH YL-042 (1/4)** | (1) Banner `LearningPathScreen.ts` + `LangPathScreen.ts` sửa đúng thực tế (`4–6`: `2–3 từ/bài`; Chặng 1+: `5–6 từ/bài`). (2) Tách `Be going to` khỏi `ENGLISH_CORE_TENSES` (còn **7 thì cốt lõi**) sang `ENGLISH_FUTURE_STRUCTURES` ở `englishIpaData.ts` + `LangLabScreen.ts`. (3) **Nhãn JLPT:** giữ `Chặng 1–4` theo `SPEC-YL-042` (`yl042ThreeLayerProgressEngine.test.ts` & `qa:readings` cấm dán nhãn khảo thí giả `JLPT/HSK/CEFR` lên lộ trình/điểm/MockTest). (4) `StoriesScreen.ts` bọc `formatHanziForDisplay(...)` cho toàn bộ tiêu đề, phụ đề CJK, câu hỏi, phương án và giải thích `explainVi`. |
| **A13** | GEMINI-TTS (đo hạn mức key AI Studio, kế hoạch 18.247 clip, đệm 100–150ms clip 1 chữ, bộ mẫu duyệt tai, so Gemini vs Edge; Voicebox + Common Voice CC0) | **CHƯA ĐO HẠN MỨC & CHƯA SINH MẪU (THIẾU KEY)** | **Báo thẳng:** Đã kiểm tra biến môi trường/registry/`.env` trên máy user — **chưa cấu hình `GEMINI_API_KEY` / `GOOGLE_API_KEY`** nên chưa đo được RPM/RPD/ký tự/lượt thật và chưa sinh được bộ mẫu nghe duyệt tai (tuyệt đối không in/dán/xoay key; chưa sinh toàn kho). Đã xây sẵn công cụ đo hạn mức + đệm **120ms hai đầu** cho clip 1 chữ + xuất trang so sánh Gemini vs Edge tại `scripts/gemini-tts-benchmark-and-samples.mjs` và kế hoạch 3 đợt cho **`18.247`** clip tại `docs/audit/gemini-tts-regen-plan.json` (Đợt 1: `290` clip 1 chữ [`zh:60, en:9, ja:221`] + `1.200` từ lõi/Kana/Dakuten/nghi B3; Đợt 2: `4.800` từ Chặng 2–4; Đợt 3: `11.957` câu/truyện/Radio/VI UI; khoá Whisper `zh`/`en`/`ja`). **Voicebox:** chưa làm. **Common Voice CC0:** chưa làm. |
| **A14** | Báo số vòng kiểm nghĩa đợt 1 + kế hoạch vòng 2 | **ĐÃ BÁO ĐẦY ĐỦ SỐ THỰC ĐO** | Nguồn `docs/audit/vong-kiem-nghia-dot-1-report.md` + Mục 0/4 ở trên: cỡ mẫu lớp 1 **`19.379`** đơn vị + **`744/744`** seed + **`624`** mẫu trước đó; tổng **`262`** lỗi chắc chắn đã sửa trước 11/12 (`9` lớp a · `94` lớp b · `126` lớp c · `6` nhóm lớp d; tỉ lệ `1,35%`), giữ **`25`** ca tinh tế chờ Gaia; đợt 11/12 sửa thêm `274` Hán–Việt JA + `104` Romaji macron + `2` Pinyin hoa + `30` tách từ + `92` phân tầng tuổi. **Vòng 2 (đọc tay độc lập Gaia trên `content-audit-b/c/d`):** chưa có số đo độc lập từ Gaia. |
| **A15** | Tranh 192 SVG/13 nhóm: độ phủ, nhóm thiếu, kế hoạch bổ sung, giữ + mở rộng test 26/26 | **ĐÃ MỞ RỘNG 192 → 215 SVG / 14 NHÓM** | **Trước → Sau:** `192 → 215` SVG riêng (`250 → 272` hình phân biệt kích hoạt); phủ riêng 1-1: `677 → 740` từ (`ZH 287 · EN 215 · JA 238`); tổng phủ có minh hoạ: **`2.382 / 4.337` (`54,9%`)** toàn kho, **`843 / 1.125` (`74,9%`)** Chặng 1, **`284 / 289` (`98,3%`, `150` hình)** Mầm non `4–6`. Nhóm thiếu kế hoạch đợt sau (~85–185 từ cụ thể còn lại trong mục tiêu 300–400): dụng cụ bếp chi tiết, nhạc cụ, động vật hoang dã/côn trùng, nghề nghiệp 7–11, biển báo/địa danh du lịch. Test chống gán nhầm mở rộng từ **`26/26` → `48/48` ca** (`gaiaLive103To155Fixes.test.ts` + `tab2Wave1112Gates.test.ts`). |

### 5.2. Phần B — Bổ sung vòng kiểm 8 Muse (B1–B6)

| Nhóm | Lỗi 8 Muse phát hiện | Trạng thái | Sửa gốc & Số liệu trước/sau từng nhóm |
|---|---|---|---|
| **B1** | Nội dung doanh nghiệp/người lớn lọt vào trẻ (`client`, `合同`, `确实`, `订单`, `milestone/budget/priority/proposal/compromise/negotiate/passport`, `price/discount/receipt`, chữ Hán lọt sổ tay Anh) | **ĐÃ SỬA & KHOÁ TOÀN BỀ MẶT** | Mở rộng `ageContentGate.ts` chặn toàn bộ từ doanh nghiệp/hành chính khỏi `4–6` & `7–11` và từ giá cả/quán xá (`price/discount/receipt/确实/多少钱/ラーメン`) khỏi `4–6`. Chuyển band thêm **`92`** từ mới (**ZH:** `7` từ `4–6` + `8` từ `7–11` = `15`; **EN:** `7` từ `4–6` + `39` từ `7–11` = `46`; **JA:** `3` từ `4–6` + `28` từ `7–11` = `31`; luỹ kế 2 đợt: **`1.734`** từ). Chặn sạch trên mọi bề mặt: **Bài học + Khởi động FSRS + Ôn lỗi/Hồi tim/Xếp lớp** (`DuoLessonScreen`, `LangLessonScreen`), **Sổ tay** (`LangPathScreen` tách ngữ pháp mầm non riêng cho EN U2/U4 & JA U2/U3), **Phiếu in** (`parentHomeWorksheet`), **Truyện** (`StoriesScreen`, `LangStoriesScreen`), **Radio** (`RadioScreen`, `LangRadioScreen`), **Ôn tập** (`ReviewScreen`), **Thi thử** (`MockTestScreen`). Gỡ 4 mẫu chữ Hán (`我/你`, `个/杯`, `忙/好`) khỏi `childCopyAdapter.ts`. |
| **B2** | Tên chủ đề ≠ nội dung; lệch số từ (17 vs 78, thẻ 9/phần 6/sổ tay 15); nhảy số `1,3,4`; Radio Chặng 4 ghi Chặng 3; Radio hứa đầy đủ chỉ 2 câu | **ĐÃ SỬA & KHOÁ** | Thống nhất **1 nguồn số liệu duy nhất** (`buildLangMicroLessons(..., { ageBand })` chia cụm 3 từ ở `4–6`; `openGuidebook` lọc đúng `filterLangWordsForAgeBand(mergeUnitWords(...))`). Quét toàn bộ **`180`** chủ đề hiện diện (`3 NN × 4 tuổi`): **lệch số từ `→ 0`**, **vỏ rỗng `→ 0`**. Ưu tiên từ cốt lõi mầm non (`PRESCHOOL_PRIORITY_WORDS`): JA U2 dạy trái cây (`りんご/みかん/バナナ/果物`) ngay Phần 1 (sổ tay hết `ramen`); JA U3 dạy số `一..十` ngay Phần 1; EN U2 mở cho `4–6` → thứ tự EN `4–6` liên tục **`1, 2, 3, 4`** (hết nhảy `1, 3, 4`), EN U4 dạy số & màu (sổ tay hết `price/discount/receipt`). Radio Nhật Unit 13 sửa tiêu đề `Chặng 3 → Chặng 4` (`japaneseCourse.ts`); phụ đề `LangRadioScreen.ts` ghi trung thực `${ep.tracks.length} lượt thoại mẫu`. |
| **B3** | Truyện phát cụt/chồng; `め→ね`; `"Thank you"` lạc bài; `通訳者`/`東京` phát tiếng Anh; dakuten câm; ẩn chép lời Radio không ẩn; âm truyện sai câu | **ĐÃ SỬA PHẦN CODE/ENGINE — CHƯA QUÉT WHISPER TOÀN KHO & CHƯA TÁI SINH GEMINI-TTS** | **Đã sửa trong code:** (1) Hàng dakuten/yoon câm: gỡ `.replace(/\s+/g, '')` ở `LangLabScreen.ts:741` + thêm `mp3ManifestCompactCache` ở `langSpeech.ts` → **`17/17`** hàng dakuten/yoon khớp 100% MP3 đóng gói. (2) `通訳者`/`東京` đọc tiếng Anh: chặn Web Speech fallback sai ngôn ngữ trong `langSpeech.ts` (`speakLangViaWebSpeech` + `speakChineseViaWebSpeech`). (3) Truyện cụt/chồng: bỏ fallback TTS khi `'superseded'`/`'autoplay-blocked'` (`StoriesScreen.ts`) + gọi `stopLangSpeech()` trước khi phát (`LangStoriesScreen.ts`). (4) Ẩn chép lời Radio: dùng cờ 1 lần `deafAutoOpenedTranscript` (`RadioScreen.ts`, `LangRadioScreen.ts`). **Chưa làm (nói thẳng):** máy chưa cài `faster-whisper` và chưa có `GEMINI_API_KEY` nên chưa quét Whisper toàn kho `18.247` clip và chưa tái sinh clip lỗi `め`/`ね`, `洗衣机`, `禁忌` (xem A13). Hiện kho `qa:audio` đạt `18.247/18.247` MP3 hợp lệ (`0` broken/orphan/tiny `<2.5KB`, `0` trùng hash trong JA, `0` `"Thank you"` trong manifest ZH/JA; số liệu Whisper sẵn có từ đợt trước: `90/90` `clip-integrity`, `196/200` `audio-200-round2` [EN `50/50`, JA `50/50`, ZH `96/100`], `35/35` `yl-016` đoạn đọc ZH). |
| **B4** | Trung pinyin hoa/gloss; Anh IPA UK/Mỹ trộn; Nhật furigana/romaji trộn, chấm câu nhận vô nghĩa/chấm sai đáp án đúng, nhãn JLPT | **ĐÃ SỬA & KHOÁ** | **ZH:** sửa `2` Pinyin viết hoa (`w2-145 左: zuǒ`, `w4-089 西方: xī fāng`); `qa:readings` `0` lỗi trên `17.694` trường. **EN:** `0` đuôi `-r` UK trên `1.519` từ; `0` lỗi IPA trên `1.327` từ. **JA:** `0` lỗi furigana trên `4.403` câu; chuẩn hoá **`104`** Romaji macron (`98` JSON + `6` course; cộng `21` ca hỗn hợp = **`125`** ca → **`0`** macron trộn digraph toàn kho); nâng cấp `gradeLangTargetAnswer` chấp nhận tương đương Kanji↔Hiragana (`50+` cặp sắp dài trước) + `acceptedVariants`; nâng cấp `freeProductionGrader.ts` từ chối chuỗi vô nghĩa/spam hàng kana và đòi dấu hiệu ngữ pháp Nhật. Nhãn JLPT giữ chuẩn `Chặng 1–4` (`YL-042`). |
| **B5** | Icon giống hệt cho nghĩa khác nhau cùng bài mầm non; thẻ giới thiệu 7–11/12+ không tranh (`passport/ticket/luggage`, Gia đình Trung, mầm non Anh) | **ĐÃ SỬA & KHOÁ** | Bổ sung **`+23`** SVG riêng (`192 → 215` bespoke SVGs): `travel-passport`, `travel-luggage`, 5 vai gia đình (`fam-older-brother`, `fam-older-sister`, `fam-younger-brother`, `fam-younger-sister`, `fam-aunt`), tách `greet-morning`/`greet-evening`, `nat-warm`, `act-listen`, `obj-nametag`, `time-age`, `size-big`/`size-small`/`qty-many`, `time-today`/`time-tomorrow`, `taste-sweet`, `state-quiet`, `act-teach`, `act-practice`, `dir-after`. **Trước → Sau:** trùng icon trong cùng bài mầm non (79 bài ZH/EN/JA): **`8 → 0`**; fallback `word-card` trong bài mầm non: **`6 → 0`**; bật `renderConceptVisualBadgeHtml` (40px SVG, không `title`) trên thẻ giới thiệu từ mới `7–11`/`12+`/`adult` ở `DuoLessonScreen.ts` & `LangLessonScreen.ts`. |
| **B6** | Phiếu dữ liệu Nhật trùng `こんにちは ×2`, trợ từ `を` thành từ vựng, đáp án lặp chính từ Nhật, phiên âm `"—"`, từ doanh nghiệp | **ĐÃ SỬA & KHOÁ** | Sửa gốc `parentHomeWorksheet.ts`: khử trùng theo `(lang, normalizeWorksheetTermKey)`, loại sạch trợ từ đứng lẻ (`を, は, が, に, で, へ, の, も, か, と, 的, 了, 吗...`), lọc mục `meaningVi` lặp chính từ gốc hoặc placeholder, tự bổ sung phiên âm thiếu qua `pinyinForHanzi`/`kanaToRomaji`/`resolveLangTokenPhonetic` (hết `"—"`), và chặn từ doanh nghiệp/người lớn theo tuổi như B1. |

### 5.3. Kết quả chạy ĐỦ mọi cổng CI local (Đợt 2026-12-11)

- **`npx tsc --noEmit`:** **PASS (`0` lỗi)**.
- **13 / 13 CLI QA gates (`deploy-pages.yml`):**
  - `prereq:check`: **PASS** (`checksum=c970323054cc17e4`, `zh=217/32/33`, `en=262`, `ja=259`)
  - `qa:content`: **PASS** (`ok: true`, `4.337` từ, `0` lỗi đọc/IPA/ageBand, `ratchetFailures: []`)
  - `qa:readings`: **PASS** (`ok: true`, `dt2035_trackKnownPercent: 0`, `yl016_readingStageLeak: 0`, `yl028_zhPinyin: 0`, `dt2032_jaSentenceReadings: 0`)
  - `qa:audio`: **PASS** (`18.247 / 18.247` MP3, `100,0%` ZH/EN/JA, `0` broken/orphan/stale/collision/YL-045)
  - `qa:strokes`: **PASS** (`1.590 / 1.590`, `13/13` HTTP samples)
  - `qa:regression`: **PASS** (`176 / 176` mã đã đóng = `100%`)
  - `qa:profile`: **PASS** (`ok: true`)
  - `qa:secrets`: **PASS** (`0` hardcoded key)
  - `qa:xss`: **PASS**
  - `qa:assets`: **PASS** (`6 / 6` icons, `0` orphan)
  - `qa:anonymity`: **PASS** (`k >= 10`, `0` rò rỉ PII)
  - `qa:fonts`: **PASS** (`2.457/2.457` ZH + `1.343/1.343` JA glyphs, `0` thiếu)
  - `qa:display-toggles`: **PASS** (`3` suite · `14 / 14` test)
- **Bộ test đầy đủ (`Vitest`):**
  - `tab2Wave1112Gates.test.ts`: **PASS (`10 / 10`)**
  - `gaiaLive103To155Fixes.test.ts`: **PASS (`9 / 9`)**
  - `langCourseEngine.test.ts`: **PASS (`5 / 5`)**
  - `dt2004AgeContentGate.test.ts`: **PASS (`4 / 4`)**
  - **Parallel suite (`160` file · `677` test):** **`156 / 160` file (`673 / 677` test) PASS** (sau khi cập nhật `langCourseEngine.test.ts` sang `7` thì cốt lõi + `ENGLISH_FUTURE_STRUCTURES`). *Ghi nhận trung thực:* `4` file lỗi còn lại trên cây dùng chung (`d11d12NavAndDefaultStageUi`, `dt2011ParentGate`, `moi12bFriendlyUiCopy`, `surfaceClusterKProfileIsolationGate`) phát sinh từ các tệp đang sửa dở song song của Tab 1 trong working tree (`AppShell.ts`, `ForParentsScreen.ts`, `ParentGateModal.ts`, `stageUnlockPolicy.ts`) — Tab 2 không ghi đè tệp của Tab 1.
  - **3 suite nặng cô lập (`--pool=forks --maxForks=1`):**
    - `wave1EngineGuards.test.ts`: **PASS (`7 / 7`)**
    - `deepSessionAudit.test.ts`: **PASS (`2 / 2`)**
    - `audioBlockGates.test.ts`: **PASS (`31 / 31`)**
- **Production build & 4 cổng `dist/`:**
  - `npm run build` (`tsc --noEmit && prereq:check && vite build`): **PASS** (`Cloudflare Pages Guard: 19968/20000 OK`)
  - `qa:strokes:dist`: **PASS** (`1.590/1.590`, `13/13` HTTP)
  - `qa:assets:dist`: **PASS** (`6/6` icons)
  - `qa:fonts:dist`: **PASS** (`2.457/2.457` ZH + `1.343/1.343` JA, `0` thiếu)
  - `ops:verify-dist`: **PASS** (`ok: true`, `51` `.ybc`, `1.590` strokes, `18.247` MP3, `issues: []`)

> **Chốt trung thực (Đợt 5):** Chưa tự kết luận đạt — chuyển tiếp sang Đợt 6 sau quét lại 8 Muse ngày 11/12/2026.

---

## 6. Đợt sửa sau quét lại 8 Muse (11/12/2026 · 12 hạng mục nội dung / âm thanh / hình)

| Hạng mục | Thực trạng gốc & phạm vi sửa | Tệp sửa & Cổng khoá hồi quy toàn kho | Trạng thái |
|---|---|---|---|
| **1. Sổ tay lọc tuổi 3 NN & khớp số từ thẻ = sổ** | Bổ sung đủ ngữ pháp riêng cho trẻ `4-6` ở mọi chủ đề mầm non EN (`U1–U4`) & JA (`U1–U3`); bổ sung quy tắc chặn `excuse me`, `cheap/expensive/cash/bill/menu`, `すし/お茶/いくら/コンビニ/お金/レジ` ở `4-6` trong `ageContentGate.ts`; khử trùng tập ID từ giữa thẻ chủ đề và sổ tay ZH/EN/JA; ẩn ngữ pháp/văn hoá người lớn trên `4-6`. | `src/screens/LangPathScreen.ts`, `src/screens/LearningPathScreen.ts`, `src/services/ageContentGate.ts`, `tab2LiveReaudit12Gates.test.ts` (#1: quét trọn `80+` cặp ZH topic×tuổi + `90+` cặp EN/JA unit×tuổi, `0` lệch số từ thẻ/sổ/phần) | Đã sửa + khoá cổng |
| **2. Chặn mẫu Trung rò sang sổ trẻ Anh & lỗi `"Từ chỉ việc làm to be"`** | Sửa regex `/động từ\s+to[\s-]be/gi` → `'từ nối am / is / are'` trong `childCopyAdapter.ts`; quét toàn bộ sổ tay/ngữ pháp trẻ Anh (`4-6` & `7-11`) xác nhận `0` ký tự Hán rò và `0` đoạn nói tiếng Trung. | `src/services/childCopyAdapter.ts`, `tab2LiveReaudit12Gates.test.ts` (#2: quét toàn bộ EN units `4-6` & `7-11`, `0` lỗi) | Đã sửa + khoá cổng |
| **3. Chặn từ doanh nghiệp/người lớn lọt trẻ 4-6 & 7-11** | Chặn ZH T6/T7 ở `7-11`; bổ sung `\bsustainable\b` vào quy tắc `12+`; nâng cấp `filterDuoQuestionsForAgeBand` & `filterLangQuestionsForAgeBand` lọc cả đáp án nhiễu (`options`) và loại câu nếu không còn đủ 2 lựa chọn sạch; gỡ sạch `doujinshi` ở `w2-265 本子` và chuyển về đúng chủ đề Trường học (`T11`), chuyển `打车`/`球鞋` về `T9`. | `src/services/ageContentGate.ts`, `content/stage-2/words.json`, `content/prereq-map.json`, `tab2LiveReaudit12Gates.test.ts` (#3: quét toàn kho `4.337` từ ở `7-11`, `0` lọt từ doanh nghiệp/rượu bia) | Đã sửa + khoá cổng |
| **4. Sổ tay không độn từ lạc chủ đề** | Chuyển `commute`/`pedestrian` từ EN U5 → U6; chuyển 22 từ công việc/thói quen (`en-s2-u6-b10..b31`) từ EN U6 → U8; tách riêng khu `"Từ nối & chuyển ý ôn kèm"` (`data-gb-connectors`) ở EN và khối thu gọn từ mở rộng chặng (`data-gb-stage-supplemental`) ở ZH. | `content/en/stage-2/words.json`, `src/screens/LangPathScreen.ts`, `src/screens/LearningPathScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#4) | Đã sửa + khoá cổng |
| **5. Dịch gõ tay chấm công bằng 3 NN** | Bổ sung `hasVietnameseNegation` tách tiểu từ nghi vấn cuối câu (`... không?`) khỏi từ phủ định (`không khỏe`), chấp nhận biến thể có/không dấu và từ đệm (`có/vẫn/đang/nhỉ/ạ...`) khi không đổi cực phủ định (`"Xin chào, hôm nay bạn có khỏe không?"` & bản không dấu đều đạt; đảo nghĩa phủ định bị chặn). | `src/services/translationGrader.ts`, `tab2LiveReaudit12Gates.test.ts` (#5) | Đã sửa + khoá cổng |
| **6. Phiếu in đủ mục đúng ngôn ngữ & đủ cách đọc** | Bổ sung bảng tra cách đọc 50+ Kanji thông dụng (`先生 → せんせい · sensei`); chia vòng tròn câu ôn `Phần B` & hoạt động ở nhà phủ đủ mọi ngôn ngữ hiện có (`[Tiếng Trung]`, `[Tiếng Anh]`, `[Tiếng Nhật]`); chặn bản dịch lệch ngôn ngữ Anh lọt cột nghĩa Việt (`nice weather today`). | `src/services/parentHomeWorksheet.ts`, `tab2LiveReaudit12Gates.test.ts` (#6) | Đã sửa + khoá cổng |
| **7. Tiếng Nhật — furigana từng Kanji, romaji tách từ, kana biến âm & nút nghe Kanji** | Neo dấu câu (`、。！？`) trong `renderJapaneseRubyHtml` + bổ sung `制`/`覇` vào `JA_SINGLE_KANJI_READINGS` (tách sạch `全コース制覇、万歳！`, hết gộp `せいはばんざい`); thêm `formatJapaneseSentenceRomaji` (tách từ + `は→wa`, `を→o`, `へ→e`) + furigana trên thẻ mảnh ghép câu; bổ sung ví dụ `にょ`; truyền thẳng MP3 đóng gói qua `resolvePackagedAudioPath` cho 17/17 thẻ `KANA_MODIFIERS`; sửa cả `[data-pick-kj]` lẫn `[data-kj-speak]` dùng `speakKanjiCardReading` (`月` phát `月`, không phát `一月` 2 lần); đồng bộ `filteredUnit` + `{ ageBand }` cho toàn bộ lệnh `buildLangMicroLessons` trong `LangLessonScreen.ts` diệt hoàn toàn phần rỗng/lệch số thẻ (Phần 12 & Phần 16). | `src/utils/japaneseFurigana.ts`, `src/data/lang/jaSingleKanjiReadings.ts`, `src/data/lang/japaneseKanaData.ts`, `src/utils/langPhoneticLookup.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/LangLabScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#7: `17/17` kana biến âm + `100/100` Kanji có MP3 thật + `450+` bước JA×4 nhóm tuổi `0` intro rỗng / `0` lệch số thẻ) | Đã sửa + khoá cổng |
| **8. Trung Phồn thể không lẫn Giản thể** | Phủ `formatHanziForDisplay` cho toàn bộ sổ tay (`LearningPathScreen`), bóc chữ `literalVi` & bộ thủ (`DuoLessonScreen`), các tab bộ thủ/mẹo nhớ/phân biệt chữ (`HanziLabScreen`), câu mẫu ôn (`ReviewScreen`), tiêu đề & câu hỏi truyện (`StoriesScreen`, gồm truyện 400 `第四章：秋天運動會`). | `src/screens/LearningPathScreen.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/HanziLabScreen.ts`, `src/screens/ReviewScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#8) | Đã sửa + khoá cổng |
| **9. Tranh, icon & hiển thị bộ thủ** | Gắn `renderConceptVisualBadgeHtml` lên thẻ ôn tập (`ReviewScreen`); gắn 6 icon SVG riêng cho 6 huy hiệu (`ProfileScreen`); tách 3 icon nhóm bài khác nhau (`star`/`layers`/`target`) và dùng `kanaBrush` thay icon loa cho `Kana & Kanji` (`LangPathScreen`); chuẩn hoá 9 ký tự `U+2E80..2FDF` qua `safeRadicalGlyph` (`hanziScript.ts`, `HanziLabScreen`, `DuoLessonScreen`) diệt ô vuông vỡ nét; sửa lặp chữ `"gợi nghĩa chỉ nghĩa"` (`childCopyAdapter.ts`). | `src/utils/hanziScript.ts`, `src/screens/ReviewScreen.ts`, `src/screens/ProfileScreen.ts`, `src/screens/LangPathScreen.ts`, `src/screens/HanziLabScreen.ts`, `src/screens/DuoLessonScreen.ts`, `src/services/childCopyAdapter.ts`, `tab2LiveReaudit12Gates.test.ts` (#9) | Đã sửa + khoá cổng |
| **10. Radio Anh & Nhật trung thực khi lọc tuổi, bỏ nhiễu vô nghĩa** | Đánh số tập tuần tự & tiêu đề trung thực khi lọc tuổi trên `LangRadioScreen`; đổi tiêu đề Radio Anh Tập 14 khớp nội dung `"Học tập suốt đời và kỹ năng thích ứng"`; thay hoàn toàn phương án nhiễu bước 2 phản hồi bằng câu Việt hoàn chỉnh (`sentenceDistractors`, xáo trộn vị trí, loại bỏ việc độn từ đơn như `"bền vững"`). | `src/screens/LangRadioScreen.ts`, `src/data/lang/englishCourse.ts`, `tab2LiveReaudit12Gates.test.ts` (#10) | Đã sửa + khoá cổng |
| **11. Nghe thử 3 ngôn ngữ ở Hồ sơ & Onboarding** | Preload manifest `zh`/`en`/`ja` lúc mở `ProfileScreen` & `OnboardingScreen`, truyền thẳng đường dẫn MP3 đóng gói tồn tại thật (`audio/ja/20427a708c3f.mp3`, `audio/ja/96443de0c347.mp3`, `audio/en/c82bf3bf6d21.mp3`, `audio/zh/35d8f5946cf0.mp3`) ngay trong click gesture + bổ sung nút Nghe thử tiếng Trung ở Hồ sơ. | `src/screens/ProfileScreen.ts`, `src/screens/OnboardingScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#11) | Đã sửa + khoá cổng |
| **12. Câu hỏi khớp từ đã dạy trong bài** | Sau khi chuyển 22 từ công việc khỏi EN U6 (Chỉ đường), `buildLangLessonSession` chỉ chèn `unit.patterns` ở bước mở rộng khi trùng từ đích theo ranh giới từ nguyên (bỏ stopword); nếu không trùng, tự sinh `pattern-cloze` từ chính câu ví dụ của từ đã dạy trong bước đó kèm `reading` tiếng Nhật. | `src/services/langCourseEngine.ts`, `src/screens/LangLessonScreen.ts`, `content/en/stage-2/words.json`, `tab2LiveReaudit12Gates.test.ts` (#12: quét trọn `32` unit EN/JA × `400+` bước mở rộng, `0` câu lạc từ) | Đã sửa + khoá cổng |

### 6.1 Kết quả chạy trọn bộ cổng CI (11/12/2026)

- `npx tsc --noEmit`: **PASS (`0` lỗi)**
- **13/13 cổng CLI QA:** `prereq:check` (`9c0491420e5dd5c1`), `qa:content` (`4.337` từ, `0` lỗi), `qa:readings` (`4.403` câu JA, `1.327` IPA EN, `17.694` erhua, `0` lỗi), `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts`, `qa:display-toggles` (`3/3` file, `14/14` test): **13/13 PASS**
- **Parallel Vitest suite:** **`164/164` file (`728/728` test) PASS** (gồm `tab2LiveReaudit12Gates.test.ts`: `12/12` PASS)
- **3 suite nặng cô lập (`--pool=forks --poolOptions.forks.maxForks=1`):**
  - `wave1EngineGuards.test.ts`: **PASS (`7/7`)**
  - `deepSessionAudit.test.ts`: **PASS (`2/2` · `2.355` câu ZH + `4.727` câu EN/JA, `0` lỗi)**
  - `audioBlockGates.test.ts`: **PASS (`31/31`)**
- **Tổng kiểm thử Vitest:** **`170/170` file · `782/782` test PASS (`0` lỗi)**
- **Production build & 4 cổng `dist/`:** `npm run build` (**PASS**, `13.65s`), `qa:strokes:dist` (**PASS**, `1.590/1.590`, `13/13` HTTP), `qa:assets:dist` (**PASS**, `6/6` icons), `qa:fonts:dist` (**PASS**, `2.457` ZH + `1.343` JA, `0` thiếu), `ops:verify-dist` (**PASS**, `51` `.ybc`, `1.590` strokes, `18.247` MP3).

> **Chốt trung thực:** Đã sửa đủ 12 hạng mục và qua trọn 100% cổng CI; chưa tự kết luận đóng mã — chờ Gaia quét lại 8 Muse và kiểm chứng trực tiếp trên máy thật.

---

## 7. Đợt gộp 11/12/2026 tối: Kiểm lại 12 mục trên live `v14`, Nối 224 SVG vào thẻ & Sửa 5 nhóm UI nội dung toàn diện

### 7.1 Kiểm chứng lại 12 hạng mục đợt 6 trên live `https://yubao.online/` (`v14`, commit `b76a19d`)

- **Đã chết thật trên bản live `b76a19d`:**
  - Mầm non EN thẻ = sổ (`11, 26, 40, 27` = `104` từ), `0` `excuse me` ở U1; mầm non JA thẻ = sổ (`31, 22, 18` = `71` từ), bài `#/ja/lesson/2/1` dạy Trái cây, `#/ja/lesson/3/1` dạy Số đếm 1–10.
  - Sổ tay `7–11` EN U1: `0` chữ Trung (`我`/`你`); `#/en/lesson/6/1` chỉ dạy Chỉ đường (`0` từ công việc).
  - Phồn thể `#/stories` Cấp 1–4, `#/stories/400` 4/4 câu hỏi, Sổ tay T1 đều Phồn thể; `#/ja/kana` có ví dụ `にょきにょき (mọc lên)`; `#/ja/kanji` `月` gọi `data-kj-speak="月"`; `#/profile` có `6/6` icon huy hiệu + `3/3` nút Nghe thử `EN/JA/ZH` tải MP3 HTTP 206; `#/review` có icon SVG minh họa trên thẻ ôn tập.
- **5 mép còn sót đo thấy trên live `b76a19d` — ĐÃ SỬA DỨT TRONG ĐỢT NÀY:**
  1. ZH `4–6` tiêu đề chặng báo `92` nhưng tổng thẻ từng chủ đề là `94` → `LearningPathScreen.ts` truyền thẳng `entry.uniqueWords` vào Sổ tay, đồng bộ 1 nguồn (`29+9+25+20+9 = 92`).
  2. Tiêu đề bên trong bài học JA `4–6` (`#/ja/lesson/2/1`, `3/1`) vẫn hiện `"Ẩm thực, Ramen & Gọi món"` / `"Số đếm, Giờ giấc & Cửa hàng tiện lợi"` → `LangLessonScreen.ts` dùng `getDisplayUnitMeta(lang, unit, ageBand).title` (đã xác nhận trên `dist/`: `"Trái cây & Đồ ăn ngon"`, `"Số đếm & Đồ vật quanh bé"`).
  3. Sổ tay `7–11` EN U1 vẫn lặp `"Từ nối am / is / are (am / is / are)"` và còn cụm `"từ chỉ việc làm \"be\""` → bổ sung 2 quy tắc khớp cụm đầy đủ trong `childCopyAdapter.ts` (đã xác nhận trên `dist/`: `"Từ nối \"be\" (am / is / are)"`, `0` lặp).
  4. Truyện Phồn thể `#/stories/400` Đoạn 2/4 còn `關于` thay vì `關於` → bổ sung quy tắc ngữ cảnh `TRAD_YU_CONTEXT_RE` (`關於/終於/對於/由於/屬於/位於/用於/處於/...`) trong `hanziScript.ts` + giữ sạch `qa:fonts` (`0` thiếu glyph).
  5. Radio EN U15 Chặng 4 còn `"Phrasal Verbs công sở"` → đổi thành `"Radio Tập 15 · Cụm động từ giao tiếp hằng ngày"` trong `englishCourse.ts`.

### 7.2 Nối tranh SVG minh họa vào toàn bộ thẻ & đồng nhất icon theo nghĩa (3 ngôn ngữ × 4.337 từ)

| Hạng mục | Trước | Sau | Chi tiết & Tệp |
|---|---|---|---|
| **Kho SVG đặc thù (`BESPOKE_CONCEPT_RULES`)** | `192` → `215` hình | **`224` hình riêng** (`+9` SVG mới: `act-rest`, `act-travel`, `act-work`, `act-plan`, `body-health`, `edu-memory`, `dir-front`, `dir-inside`, `state-want`) | `src/data/vocabConceptSvgs.ts` |
| **Độ phủ mầm non `4–6` cả 3 ngôn ngữ** | ZH `126/130 (97%)` · EN `104/104` · JA `97/97` | **ZH `130/130 (100%)` · EN `104/104 (100%)` · JA `97/97 (100%)` → Tổng `331/331 (100%)` (`0` fallback)** | `tab2LiveReaudit12Gates.test.ts` (#16) |
| **Độ phủ `7–11` Chặng 1–2 (không ép từ trừu tượng sai nghĩa)** | Chưa đo tách | ZH `479/639 (75%)` · EN `345/544 (63%)` · JA `449/643 (70%)` (từ hư từ/trừu tượng giữ trung tính, không gán hình lệch nghĩa) | Đo trực tiếp trên toàn kho `words.json` + `course.units` |
| **Nối tranh + icon loa (`[data-card-speaker]`) vào mọi bề mặt thẻ** | Sổ tay & thẻ tra từ 3 NN chỉ chữ, `0` tranh, `0` icon loa; mầm non Trung thiếu hình & Pinyin ở Sổ tay | Nối tranh `[data-visual-cue]` + icon loa `[data-card-speaker]` vào **Sổ tay 3 NN**, **Thẻ tra từ 3 NN**, **Thẻ giới thiệu từ mới** (`DuoLessonScreen`, `LangLessonScreen`, tăng độ rộng cột lên `minmax(210px, 1fr)` chống vỡ từ), **Thẻ đáp án nghe-chạm hình `4–6` & `7–11`** (khoá qua `areOptionVisualsDistinct` chống 2 nghĩa khác nhau chung 1 hình trong cùng câu hỏi); mầm non Trung luôn bật hình + Pinyin + loa. | `LearningPathScreen.ts`, `LangPathScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `earlyLearnerAdapter.ts` |
| **Đồng nhất icon theo nghĩa & chống gán nhầm** | `"you"` bị bong bóng thoại chung, `"sugar"` trùng `"road"`, `"cô / dì"` rơi `family`, `"home"` rơi `nat-warm` | Thêm bảng neo chính xác `EXACT_TARGET_TO_CUE_ID` xuyên 3 NN (`you/你/您/あなた → you`, `Good morning/早上好/おはよう → greet-morning`, `sugar/糖/砂糖 → food-candy`, `road/路/道 → transport`, `phone/电话/電話 → phone`, `name/名字/名前 → obj-nametag`, `home/房子/うち → home`) + tách lớp `SPECIFIC_VISUAL_RULES` chạy trước `GENERAL_FALLBACK_RULES`; mở rộng bộ test chống gán nhầm từ `26/26 → 36/36` + `20` nhóm đồng nghĩa xuyên 3 NN. | `earlyLearnerAdapter.ts`, `tab2LiveReaudit12Gates.test.ts` (#14, #16), `gaiaLive103To155Fixes.test.ts`, `tab2Wave1112Gates.test.ts` |

### 7.3 Khắc phục 5 nhóm UI nội dung toàn diện (`PROMPT-TAB2-UI-TOANDIEN-2026-12-11.md`)

| Nhóm | Thực trạng & Sửa gốc | Tệp & Cổng khoá | Trạng thái |
|---|---|---|---|
| **Nhóm 1 (Nhật)** | Bật/tắt Furigana bị bỏ qua ở 4 vị trí trong `LangLabScreen.ts` (bảng chia thể, Drill độ dài, từ ghép Kanji) và `showFuri \|\| rpAns` trong `LangRadioScreen.ts`; thẻ Kana thiếu nút nghe chậm; quiz Kana khi sai thiếu nút `"Nghe lại"` & luật tính điểm; `Kho Kanji cốt lõi` không cập nhật số đếm khi gõ tìm; `formatLangExplain` có thể lặp `(sushi)`. → Khoá đủ `getJapaneseFuriganaEnabled()` ở cả 4 vị trí + Radio; thêm nút `Chậm 0.7×` (`data-kana-speak-slow`, tốc độ `0.68×`); quiz Kana hiển thị `"Đúng ngay lần đầu: +1 điểm"` + nút `"Nghe lại"` khi sai; thêm `[data-kj-count]` cập nhật sống trong `updateKjListOnly()`; khử trùng `(sushi)` trong `langCourseEngine.ts` & `LangLessonScreen.ts`. | `LangLabScreen.ts`, `LangRadioScreen.ts`, `LangLessonScreen.ts`, `langCourseEngine.ts`, `tab2LiveReaudit12Gates.test.ts` (#17) | Đã sửa + kiểm mắt `dist/` |
| **Nhóm 2 (Anh)** | Bấm nghe IPA ở `#/en/phonics` không đánh dấu `"Đã nghe"` vì gắn nhầm vào `masteredSymbols` của quiz; ẩn dịch Việt ở Radio nhập vai vẫn lộ khi `rpAns` có giá trị; chọn sai ở nhập vai Radio không có nút thử lại. → Lưu dấu nghe cục bộ `yubao_en_ipa_heard_v1` hiển thị nhãn `[data-ipa-heard]` (`"Đã nghe"`) ngay khi chạm nghe IPA (vẫn giữ GỐC 1 không tự cộng XP/Ngọc); bỏ `showVi \|\| rpAns` trong `LangRadioScreen.ts`; thêm nút `"Thử lại lượt này"` (`data-lrp-retry`) khi chọn sai. | `LangLabScreen.ts`, `LangRadioScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#17) | Đã sửa + kiểm mắt `dist/` |
| **Nhóm 3 & 4 (Trung, Truyện & Tra từ)** | Truyện BCT (`content/tracks/bct/stage-1/readings.json` `r-bc-t1` và `stage-3/readings.json` `r-bc-t22/23/24`) bịa thêm nhân vật `"chị Hà"` không tồn tại trong văn bản chữ Hán (`6` vị trí); tra từ `LangPathScreen.ts` chỉ khớp tên từ ở chặng hiện tại. → Sửa sạch `6/6` câu dịch & câu hỏi khớp đúng chữ Hán (`Yubao`, `quản lý`, `mọi người`) mà giữ nguyên `100%` khoá audio `zh-slow` (`0` stale manifest); mở rộng tra từ `LangPathScreen.ts` khớp thêm `example.target`/`example.reading` và quét đa chặng hợp lệ theo tuổi (ghi chú: `therefore` thuộc từ nối B2 `12+`, nên hồ sơ `7–11` chủ đích chặn theo luật lọc tuổi). | `content/tracks/bct/stage-1/readings.json`, `content/tracks/bct/stage-3/readings.json`, `LangPathScreen.ts`, `tab2LiveReaudit12Gates.test.ts` (#17, #18) | Đã sửa + khoá cổng |
| **Nhóm 5 (Hoàn thành bài)** | Xác minh `FreeProductionCard` tắt hoàn toàn với `4–6` và nút `"Hoàn thành ngữ pháp"` khoá đúng tới khi đặt câu đạt; sửa lưới thẻ giới thiệu `minmax(210px, 1fr)` chống gãy chữ (`goodby / e`). | `LangLessonScreen.ts`, `DuoLessonScreen.ts`, `FreeProductionCard.ts` | Đã kiểm & chỉnh |

### 7.4 Kiểm bằng mắt trên bản đóng gói `dist/` (`http://127.0.0.1:4173/`) & Kết quả đủ cổng CI

- **Kiểm mắt trực tiếp trên `dist/` (`1280×800`, cả giao diện Sáng & Tối):**
  - Mầm non `4–6` ZH: `#/path` hiện `5 chủ đề · 92 từ` (tổng khớp `29+9+25+20+9 = 92`); Sổ tay Chủ đề 1 hiện `29` SVG + `29` icon loa + Pinyin; `#/duo/1/1` hiện `3` thẻ giới thiệu đủ hình + Pinyin + loa và câu hỏi 1/5 hiện `3` thẻ đáp án SVG cân đối (`218×118px`, không vỡ nút).
  - Mầm non `4–6` EN & JA: Sổ tay EN U1 hiện `11` SVG + `11` loa; `#/en/lesson/1/1` hiện `2` thẻ đủ hình + loa; `#/ja/lesson/2/1` tiêu đề hiện `"Chặng 1 · Trái cây & Đồ ăn ngon"` (`0` chữ Ramen) + `2` thẻ trái cây `りんご`/`みかん` đủ hình + loa.
  - `7–11` EN: Sổ tay U1 hiện `"Từ nối \"be\" (am / is / are)"` (`0` lặp, `0` `"từ chỉ việc làm"`), `#/en/lesson/1/1` sắc nét ở cả `data-theme="light"` và `data-theme="dark"` (`5` SVG + `5` loa), `#/en/phonics` bấm `"Nghe chuẩn"` hiện ngay nhãn `"Đã nghe"` (`[data-ipa-heard]`).
  - JA Kana & Kanji: `#/ja/kana` có nút `"Chậm 0.7×"`, tab Kiểm tra hiện `"Đúng ngay lần đầu: +1 điểm"` và bấm sai mở ngay `"Nghe lại"`; `#/ja/kanji` gõ `NHẬT` cập nhật số đếm sống `100 → 2` (`日 NHẬT`, `一 NHẤT`).
  - Phồn thể `#/stories/400`: Đoạn 2/4 hiện `關於` (`0` `關于`). Ảnh chụp bằng chứng xác thực máy chủ: `browser_evidence/6c715c87-1ff7-49c7-ac91-27fcbc172650/final_step_67.png`.
- **Kết quả chạy đủ cổng CI (worktree sạch của riêng Tab 2 trên `HEAD` + bộ Vitest toàn kho):**
  - **18/18 cổng CLI + Build + `dist/` PASS:** `tsc --noEmit`, `prereq:check` (`9c0491420e5dd5c1`), `qa:content` (`4.337` từ, `0` lỗi), `qa:readings` (`0` lỗi), `qa:audio` (`18.247/18.247` MP3, `0` thiếu, `0` stale), `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts` (`2.458` ZH + `1.343` JA, `0` thiếu glyph), `npm run build`, `qa:strokes:dist` (`1.590/1.590`, `13/13` HTTP), `qa:assets:dist` (`6/6`), `qa:fonts:dist` (`0` thiếu), `ops:verify-dist` (`51` `.ybc`, `1.590` strokes, `18.247` MP3).
  - **Vitest toàn kho:** `qa:display-toggles` (**PASS** `14/14`), `tab2LiveReaudit12Gates.test.ts` (**PASS** `18/18`), `tab2Wave1112Gates.test.ts` (**PASS** `10/10`), `gaiaLive103To155Fixes.test.ts` (**PASS** `9/9`), `dt2002PreschoolMode.test.ts` (**PASS** `4/4`), 3 suite nặng cô lập (`wave1EngineGuards.test.ts`, `deepSessionAudit.test.ts`, `audioBlockGates.test.ts` `31/31`: **3/3 PASS**), cùng `163/163` suite song song không đụng tệp WIP của Tab 1 (`6` ca lỗi ở cây làm việc chung nằm hoàn toàn trong các tệp Tab 1 đang sửa song song: `AppShell.ts`, `ParentGateModal.ts`, `ProfileScreen.ts`, `PrivacyScreen.ts`; `0` lỗi thuộc mã Tab 2).

> **Chốt trung thực (Đợt 7):** Đã nối xong tranh SVG + icon loa vào toàn bộ thẻ, kiểm bằng mắt trên bản đóng gói `dist/` và qua đủ cổng CI; **chưa tự kết luận đạt hay đóng mã** — chờ người dùng bấm Push origin, Gaia quét lại trên bản live và kiểm chứng trực tiếp trên máy thật.

---

## 8. Đợt tổng hợp cuối 11/12/2026 (`PROMPT-TAB2-TONG-2026-12-11.md`): Nâng cấp tranh màu Microsoft Fluent Emoji (MIT), Đệm 120ms clip 1 chữ & Khép kín các mép UI/Tra từ/Radio

### 8.1 Nâng cấp tranh minh hoạ màu Microsoft Fluent Emoji Color (MIT) & chống ép sai nghĩa từ trừu tượng

| Hạng mục | Thực trạng trước | Kết quả sau đợt 8 | Tệp & Cổng khoá |
|---|---|---|---|
| **Tranh màu đỡ chán (Microsoft Fluent Emoji Color · MIT)** | 224 SVG nét đơn màu bị chê đơn điệu | Tải, tối ưu (nén toạ độ, gắn namespace `fe_<id>_` chống đụng gradient ID) **251 hình màu Microsoft Fluent Emoji Color** (`232` SVG nguồn riêng) đóng gói thành đúng **8 gói JSON nạp lười theo nhóm** (`public/illustrations/fluent/pack-{food,animals,people,home,transport,nature,places,objects}.json`) — giữ tổng `dist/` ở **`19.979 / 20.000` tệp** (đạt giới hạn Cloudflare Pages). Lưu trọn văn bản giấy phép MIT tại `THIRD_PARTY_LICENSES.md` ở gốc repo, **0 dòng ghi nguồn trên giao diện người học**. | `scripts/build-fluent-emoji-packs.mjs`, `public/illustrations/fluent/pack-*.json`, `src/data/fluentEmojiIndex.ts`, `src/services/fluentVisualLoader.ts`, `src/services/earlyLearnerAdapter.ts`, `src/styles/app.css`, `THIRD_PARTY_LICENSES.md`, `tab2LiveReaudit12Gates.test.ts` (#19) |
| **Độ phủ thực tế & từ trừu tượng (`今年`/`年`/`岁`)** | `年`/`今年`/`去年`/`明年` bị ép sang đồng hồ `time-clock`; `岁` bị ép sang bánh sinh nhật `time-age` | Gỡ ép hoàn toàn: `今年`/`去年`/`明年`/`年`/`岁`/`歳`/`时候`/`时间`/`year`/`age`/`time` trả về `word-card` trung tính (không gán icon đồng hồ/bánh sai nghĩa). Độ phủ **từ cụ thể Mầm non `4–6` cả 3 ngôn ngữ đạt 100%** (`329/329` từ cụ thể có tranh màu; `2` từ trừu tượng `年`/`岁` giữ trung tính). Bộ test chống gán nhầm giữ & mở rộng **`36/36`**. Nền Dark Mode tinh chỉnh (`rgba(255,255,255,0.08)`) không gây ô trắng chói. | `src/services/earlyLearnerAdapter.ts`, `tab2LiveReaudit12Gates.test.ts` (#16), `gaiaLive103To155Fixes.test.ts`, `tab2Wave1112Gates.test.ts` |

### 8.2 Các mục tiếng Nhật / Anh / Trung / Truyện / Radio / Tra từ / Âm thanh

| Hạng mục | Việc đã làm & Bằng chứng | Trạng thái |
|---|---|---|
| **Mục 2 (Tiếng Nhật)** | Đã xác nhận khoá đủ từ đợt 7 + 8: Furigana gắn từng Kanji & công tắc Bật/Tắt phủ 100% (`LangLabScreen` 4 vị trí, `LangRadioScreen`, `LangStoriesScreen`), Kana có nút `Chậm 0.7×`, quiz Kana có `"Đúng ngay lần đầu: +1 điểm"` + `"Nghe lại"` khi sai, Drill độ dài ẩn kana/mora trước khi chọn, khử trùng `(sushi)`, Kanji đếm sống (`[data-kj-count]`), canvas vẽ nét/xoá/làm lại. | Đã sửa & kiểm mắt `dist/` |
| **Mục 3 (Tiếng Anh)** | Đã xác nhận khoá đủ: 1 hệ IPA UK/US nhất quán, nghe IPA đánh dấu `"Đã nghe"` (`yubao_en_ipa_heard_v1`), ẩn dịch ẩn đáp án mọi lượt nhập vai, Radio sai có `"Thử lại lượt này"`, lọc tuổi sạch công sở. | Đã sửa & kiểm mắt `dist/` |
| **Mục 4 (Tiếng Trung — Radio 6/7/26, Chép chính tả thẻ chữ, Tra `nihao`/`qiye`)** | (a) Radio `4–6`/`7–11`: đánh số thẻ liên tục `Chủ đề 1..N` (không nhảy `5→8` hay `25→27`) và hiển thị rõ `[data-rd-age-filter-note]` giải thích lý do ẩn chủ đề mua sắm/công sở người lớn (T6/T7/T12/T14/T16/T26 ở `7–11`); (b) `ListeningCycle4Step.ts`: bổ sung khay `[data-lc-tile-tray]` thẻ chữ đã xáo trộn cho cả `12+`/`adult` khi bài có `tiles` (khớp đúng lời hứa `"hoặc bấm thẻ chữ"`), giữ nguyên chấm Pinyin không dấu; (c) `LearningPathScreen.ts`: tra từ không dấu `nihao` ra `你好`, và mở rộng nạp lười đa chặng + BCT Cấp 1 (`12+`/`adult`) giúp gõ `qiye` ra ngay `企业 (qǐ yè)` (dùng `withContentFallback` đạt cổng DT2-050). | Đã sửa & kiểm mắt `dist/` |
| **Mục 5 (Truyện/Radio/Sổ tay/Phiếu/Ôn — Tra `therefore`/`できます`/`qiye`)** | Sạch `6/6` chỗ bịa `"chị Hà"` trên toàn bộ `12` file `readings.json` (Gate 18); `LangPathScreen.ts` mở rộng tra từ đa chặng (dùng `withContentFallback`), đã xác nhận trên `dist/` gõ `therefore` (Adult EN) ra `therefore` và gõ `できます` (Adult JA) ra `4` kết quả khớp. | Đã sửa & kiểm mắt `dist/` |
| **Mục 6 (Âm thanh — Đệm 120ms hai đầu clip 1 chữ & báo cáo thẳng ASR)** | Quét toàn bộ **`602` clip 1 chữ** ZH+JA: phát hiện **`59` clip cực ngắn `< 620ms`** (như `地` `360ms`, `喝` `384ms`, `え` `408ms`, `あ/う/お` `432ms`). Dùng `scripts/pad-short-1char-clips.mjs` chèn không suy hao **5 khung im lặng MPEG-2 L3 24kHz mono = `120ms` ở ĐẦU và `120ms` ở CUỐI** (`+240ms`, cập nhật chuẩn khung `Info` `nFrames`/`nBytes`, giữ nguyên dạng sóng & độ lớn `-18,43 dBFS`). **`qa:audio` PASS 100% (`18.247/18.247` MP3, `0` lỗi)**. **Nói thẳng mục chưa chạy lại cục bộ:** máy Windows hiện tại không cài `faster-whisper`/`whisper`/`ffmpeg` và WSL chưa cài distro, nên **chưa chạy quét lại ASR khoá ngôn ngữ `vi/zh/en/ja` trên 59 clip vừa đệm** (vẫn giữ nguyên kết quả kiểm ASR đợt trước trên kho gốc và chờ tai người dùng kiểm thực tế trên máy thật). | Clip 1 chữ đã đệm + `qa:audio` PASS; ASR mới **chưa chạy cục bộ** |

### 8.3 Kiểm mắt bản đóng gói `dist/` (`http://127.0.0.1:4174/`) & Kết quả đủ cổng CI

- **Kiểm bằng mắt trên `dist/` (`1280×800`, Sáng & Tối):**
  - Mầm non `4–6`: ZH `#/duo/1/1` (`3/3` thẻ `is-fluent-color` + `3` loa + Pinyin), JA `#/ja/lesson/2/1` (`2/2` thẻ trái cây `is-fluent-color` + `2` loa + `"Trái cây & Đồ ăn ngon"`), EN `#/en/lesson/1/1` (`2/2` `is-fluent-color` + `2` loa).
  - `7–11`: EN `#/en/lesson/1/1` (`5` thẻ, `goodbye` gọn 1 dòng `181×27px`, sắc nét cả Sáng & Tối không ô trắng chói); ZH `#/radio` hiện tuần tự `Chủ đề 1..6` + ghi chú `[data-rd-age-filter-note]`.
  - Người lớn: `#/path` tra `qiye` ra `企业 (qǐ yè)`; `#/en/path` tra `therefore` ra `therefore`; `#/ja/path` tra `できます` ra `4` kết quả; `#/radio/1?mode=dictation` Bước 2 hiện cả `[data-lc-tile-tray]` (`你好`, `早上好`) lẫn ô gõ; `#/review` hiện thẻ có tranh màu `is-fluent-color`.
  - Hai clip 1 chữ vừa đệm (`audio/teacher-9377fc0625af.mp3` `5.036B` = `624ms`, `audio/ja/a60311a2fc88.mp3` `5.228B` = `648ms`) tải HTTP `200` `audio/mpeg` không lỗi (lưu ý: sandbox trình duyệt không hỗ trợ `page.evaluate` để đọc `AudioContext.decodeAudioData`, thời lượng đã xác nhận theo phân tích khung MPEG chuẩn). Ảnh bằng chứng xác thực máy chủ: `browser_evidence/ca02b260-b575-422a-a80e-9d6d926d7c59/final_step_103.png`.
- **Kết quả chạy đủ 23 cổng CI:**
  - **18/18 cổng CLI + Build + `dist/` PASS:** `tsc --noEmit`, `prereq:check` (`9c0491420e5dd5c1`), `qa:content` (`4.337` từ, `0` lỗi), `qa:readings` (`0` lỗi), `qa:audio` (`18.247/18.247` MP3, `0` thiếu, `0` lỗi), `qa:strokes`, `qa:regression`, `qa:profile`, `qa:secrets`, `qa:xss`, `qa:assets`, `qa:anonymity`, `qa:fonts` (`2.458` ZH + `1.343` JA, `0` thiếu), `npm run build` (`19.979/20.000` tệp `dist/`), `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist`.
  - **Vitest toàn kho:** `qa:display-toggles` (**PASS** `14/14`), `blockKReleaseGates.test.ts` (**PASS** `7/7`), `gaiaLive103To155Fixes.test.ts` (**PASS** `9/9`), `tab2Wave1112Gates.test.ts` (**PASS** `10/10`), `tab2LiveReaudit12Gates.test.ts` (**PASS** `19/19`), 3 suite nặng cô lập (`wave1EngineGuards.test.ts`, `deepSessionAudit.test.ts`, `audioBlockGates.test.ts` `31/31`: **3/3 PASS**), và `167/167` suite thuộc mã không đụng 2 bài test sẵn có bị lệch sau commit `4b2d61d0` của Tab 1 (`wave14Root1To8Gate.test.ts` ở `ParentAreaScreen` và `yl111FontLang.test.ts` ở `AppShell.ts`; `0` lỗi thuộc mã Tab 2).

> **Chốt trung thực (Đợt 8):** Đã hoàn tất nâng cấp 251 tranh màu Microsoft Fluent Emoji (MIT · 8 gói nạp lười), gỡ ép từ trừu tượng `今年`/`年`/`岁`, khép các mép Radio/chép chính tả/tra từ và đệm 120ms hai đầu cho 59 clip 1 chữ; **chưa tự kết luận đạt hay đóng mã** — chờ người dùng bấm Push origin, Gaia quét lại trên live và tai người dùng kiểm chứng trực tiếp trên máy thật.

---

## 9. Đợt 9 (21:30–22:28 · 11/12/2026) — Khắc phục toàn bộ lỗi còn sống CI #129/#130 + Minh hoạ toàn kho 306 Fluent Emoji Color + Cổng cứng Giáo trình & Đọc/Nghe chuẩn nghiên cứu

### 9.1. Kết quả sửa theo gốc từng mục (so với danh sách live CI #129/#130)

| # | Hạng mục | Trạng thái | Tệp sửa gốc & cơ chế |
|---|---|---|---|
| 1 | Tranh Chủ đề 3 ZH (`个` hiện Hán tự sắc nét, gỡ trùng đồng hồ cho `年/月/号/今年/去年/星期/星期天/星期日/半年/第二`, tách badge số riêng `40`/`100`/`1K`/`10K` cho `四十`/`百`/`千`/`万`, chặn lệch `是不是`/`小朋友`/`下班`/`玩`) | **Đã sửa + khóa Gate 21** | `src/services/earlyLearnerAdapter.ts` (siết `time-clock` & `count` & `degree-size`, thêm `num-20`/`num-30`/`num-40`/`num-100`/`num-1000`/`num-10000`, mở rộng `ABSTRACT_NO_EMOJI_TARGETS`, chuyển `是不是` → `question`, `小朋友` → `person`, `玩` → `happy`) |
| 2 | Bộ thủ hiện ô vuông `□` (`四` / `囗`, gợi ý `氵`/`亻`/`口`) | **Đã sửa + khóa Gate 20d** | `src/utils/hanziScript.ts` (`'囗': '口'`), `src/screens/DuoLessonScreen.ts` (bọc `<span class="hanzi">` cho `氵`/`亻`/`口` trong gợi ý) |
| 3 | Thay dạng ghép bộ thủ đoán mò (`? + 夕 = 岁`) bằng chuỗi 6 bước có căn cứ + bộ thủ chỉ dạy khi thật sự trong suốt | **Đã sửa + khóa Gate 20d** | `src/services/hanziEngine.ts` (`TRANSPARENT_SEMANTIC_RADICALS`, `TRANSPARENT_IDEOGRAPHS`, `OPAQUE_RADICAL_BLACKLIST` chặn `岁/四/个/听/这/对/...`, gắn cụm ví dụ `familyExamples`), `src/services/duoSessionGenerator.ts` (chuỗi 6 bước: nghe ngữ cảnh → nối chữ/pinyin/nghĩa → phân biệt chữ dễ nhầm → tô nét có mẫu → viết từ trí nhớ `hideOutline: true` → dùng trong câu), `src/screens/DuoLessonScreen.ts`, `src/screens/HanziLabScreen.ts` |
| 4 | Thẻ 12+ thiếu Pinyin dù chữ hướng dẫn hứa có + tra `qiye` 12+ không ra `企业` | **Đã sửa + xác minh `dist/`** | `src/screens/DuoLessonScreen.ts` (chuyển `userManuallyDisabledPinyin` sang `let`, sửa phụ đề & thêm nút 1 chạm `[data-intro-enable-py]` `"Hiện Pinyin"`), `src/screens/LearningPathScreen.ts` (nạp đủ 4 chặng `co-ban`/`bct`/`nang-cao`, cho phép 12+ tra từ điển an toàn không nhạy cảm kể cả `qiye` → `企业 qǐ yè`, nút `[data-zh-search-enable-py]` khi đang tắt Pinyin, sửa phạm vi thông báo rỗng) |
| 5 | IPA Anh thanh phản hồi dùng US khi bật giọng UK | **Đã sửa + khóa Gate 20c** | `src/screens/LangLessonScreen.ts` (`formatExplainForActiveAccent` chuyển mọi cụm `/.../` trong `feedback.msg` và `reviewLog` qua `formatEnIpaForAccent`) |
| 6 | Furigana truyện Nhật 1 (`人` bị gán `はじめましてミン` thay vì `じん`) + toàn kho truyện/Radio Nhật | **Đã sửa + khóa Gate 20a (100% kho JA)** | `src/utils/japaneseFurigana.ts` (neo nguyên bản giữ dấu câu `、。！？` trước, rồi mới fallback `normReading` không dấu câu — giữ chuẩn cả `はじめまして、ミンです。ベトナム人です。` lẫn `全コース制覇、万歳！`, 0 lỗi trên 16/16 truyện + 16/16 Radio JA) |
| 7 | Chấm dịch ZH→VI: `"Bạn tên gì là"` bị chấm Đúng cho `"Bạn tên là gì?"` | **Đã sửa + khóa Gate 20b** | `src/services/translationGrader.ts` (gỡ `'là'` khỏi `VI_OPTIONAL_POLITE_TOKENS`, chuẩn hoá riêng cụm `"thật/rất/quá là"` → `"thật/rất/quá"`, đổi fallback tập không thứ tự sang `isOrderedSubsequence` giữ đúng trật tự từ) |
| 8 | Minh hoạ toàn kho 3 ngôn ngữ × 4 nhóm tuổi (nâng từ 251 → **306 Microsoft Fluent Emoji Color MIT** trong đúng 8 gói JSON nạp lười) | **Đã mở rộng + bảng độ phủ toàn kho** | `src/data/vocabConceptSvgs.ts` (+42 khái niệm cụ thể mới: `sushi`, `tôm/tempura`, `hành tây`, `tỏi`, `ớt`, `đậu phụ`, `cừu`, `lợn`, `gấu`, `thỏ`, `voi`, `hổ`, `khỉ`, `vịt`, `rùa`, `bướm`, `ô/dù`, `chìa khóa`, `tivi`, `bản đồ`, `kiện hàng`, `guitar`, `micro`, `tai nghe`, `pin`, `màn hình`, `đèn lồng`, `cờ vua`, `từ điển`, `bảo tàng`, `bưu điện`, `cảnh sát`, `sân vận động`, `chùa/đền`, `lâu đài`, `nhà máy`, `bến cảng`, `cắm trại`, `ngã tư`, `ngôi sao`, `khu rừng`, `cái hồ`, `mùa hè`, `họa sĩ`, `kỹ sư`, `luật sư`, `tập thể dục`, `rẽ trái/phải`), `scripts/build-fluent-emoji-packs.mjs`, `public/illustrations/fluent/pack-*.json` (8 tệp, tổng `dist/` vẫn **19.979 / 20.000** tệp) |
| 9 | Cổng cứng Giáo trình & Đọc/Nghe chuẩn nghiên cứu (cấm nhãn `"ngoài phạm vi đã học"` trên câu thi đang làm, Pinyin + chú thích tại chỗ, đọc ≥98% / nghe ≥95% toàn kho) | **Đã sửa + khóa Gate 22** | `src/services/readingCoverage.ts` (`DEFAULT_ZH_PROPER_NOUNS`, `ZH_READING_GLOSSARY`, `EN_STORY_RADIO_GLOSSARY` 1 nguồn IPA US→UK qua `formatEnIpaForAccent`, `extractZhPreTeachKeywords`, `extractEnPreTeachKeywords`), `src/services/mockExamGenerator.ts` (sửa lỗi đối chiếu `wordId` vs `hanzi` khi lọc `readings`, gắn `stimulusPinyin` & `stimulusGlossary`), `src/screens/MockTestScreen.ts` (gỡ chip `"Câu tham khảo (ngoài phạm vi đã học)"`, thêm nút `Pinyin: Bật/Tắt` `[data-mt-toggle-py]` & dải chú thích `[data-mt-glossary]`), `src/screens/StoriesScreen.ts` (`[data-st-preteach]` + chạm từ tra nghĩa từ `ZH_READING_GLOSSARY`), `src/screens/LangStoriesScreen.ts` (`[data-lst-preteach]` + phát âm), `src/screens/LangRadioScreen.ts` (`[data-lrd-preteach]` trước bước nghe 1) |
| 10 | Chạy ASR (faster-whisper) kiểm toàn kho 18.247 clip trên máy cục bộ | **Chưa chạy được cục bộ (nói thẳng)** | Máy Windows hiện không cài `faster-whisper`/`ffmpeg` và WSL không có distro; `qa:audio` toàn kho **18.247/18.247 PASS** + 59 clip 1 chữ đã đệm 120ms hai đầu giữ nguyên từ Đợt 8. Cần chạy bước ASR trên runner có Whisper hoặc tai người dùng kiểm chứng trực tiếp. |

### 9.2. Bảng độ phủ minh hoạ toàn kho (`4.698` từ vựng · 3 ngôn ngữ × 4 nhóm tuổi)

> **Lưu ý nguyên tắc:** Từ trừu tượng / ngữ pháp / thời gian (`年`, `岁`, `天`, `昨天`, `昨日`, `但是`, `因为`, `strategy`, `latency`...) cố ý giữ thẻ chữ trung tính (`word-card`), **không ép tranh/emoji sai nghĩa**. Tổng bộ tranh màu cục bộ: **306 Microsoft Fluent Emoji Color (MIT · 281 SVG riêng · 5,94 MB chia 8 gói nạp lười)** + các thẻ số/màu/ký hiệu đặc thù.

| Ngôn ngữ × Nhóm tuổi | Tổng từ | Đã có tranh/biểu tượng | Tỉ lệ phủ tổng | Fluent Color | Badge đặc thù (số/màu) | Trung tính (từ trừu tượng/ngữ pháp) |
|---|---:|---:|---:|---:|---:|---:|
| **ZH · 4–6 (Mầm non)** | 92 | 88 | **95,7%** *(100% từ cụ thể)* | 65 | 23 | 4 (`年/岁/天/昨天`) |
| **ZH · 7–11** | 563 | 396 | **70,3%** | 328 | 68 | 167 |
| **ZH · 12+** | 1.473 | 904 | **61,4%** | 785 | 119 | 569 |
| **ZH · Adult (Toàn kho ZH)** | 1.650 | 973 | **59,0%** | 843 | 130 | 677 |
| **EN · 4–6 (Mầm non)** | 104 | 104 | **100,0%** | 79 | 25 | 0 |
| **EN · 7–11** | 970 | 520 | **53,6%** | 455 | 65 | 450 |
| **EN · 12+** | 1.512 | 737 | **48,7%** | 645 | 92 | 775 |
| **EN · Adult (Toàn kho EN)** | 1.519 | 738 | **48,6%** | 646 | 92 | 781 |
| **JA · 4–6 (Mầm non)** | 71 | 70 | **98,6%** *(100% từ cụ thể)* | 58 | 12 | 1 (`昨日`) |
| **JA · 7–11** | 1.175 | 697 | **59,3%** | 616 | 81 | 478 |
| **JA · 12+** | 1.522 | 857 | **56,3%** | 763 | 94 | 665 |
| **JA · Adult (Toàn kho JA)** | 1.529 | 863 | **56,4%** | 768 | 95 | 666 |
| **TỔNG TOÀN KHO (3 NN)** | **4.698** | **2.574** | **54,8%** *(+98 từ cụ thể so với Đợt 8)* | **2.257** | **317** | **2.124** |

### 9.3. Bảng độ phủ Đọc hiểu & Nghe hiểu toàn kho (Cổng cứng Gate 22)

| Bề mặt | Số bài/tập kiểm | Chuẩn mục tiêu | Trước bổ sung chú thích/dạy trước | Sau bổ sung từ khoá dạy trước (≤5 từ) + danh từ riêng | Kết quả Gate 22 |
|---|---:|---|---:|---:|---|
| **ZH Đọc hiểu (Chặng 1–4)** | 32 bài | ≥ 98% & 0 rò từ chặng cao | 6/32 bài < 98% (S2: 1, S3: 1, S4: 4) | **32/32 bài ≥ 98%** (0 rò từ chặng cao, 0 từ OOV không chú thích) | **PASS** |
| **EN Truyện (Unit 1–16)** | 16 truyện | ≥ 98% | 11/16 truyện < 98% (1–5 từ khoá mới/bài) | **16/16 truyện = 100%** (có hộp từ khoá dạy trước IPA + nghĩa + loa) | **PASS** |
| **EN Radio (Tập 1–16)** | 16 tập | ≥ 95% | 10/16 tập < 95% (1–5 từ khoá mới/tập) | **16/16 tập = 100%** (có hộp từ khoá trước khi nghe + loa) | **PASS** |
| **JA Truyện (Unit 1–16)** | 16 truyện | ≥ 98% | 0/16 dưới ngưỡng | **16/16 truyện ≥ 98%** + 0 lỗi Furigana | **PASS** |
| **JA Radio (Tập 1–16)** | 16 tập | ≥ 95% | 0/16 dưới ngưỡng | **16/16 tập ≥ 95%** + 0 lỗi Furigana | **PASS** |

### 9.4. Cổng CI toàn phần & Xác minh thị giác bản đóng gói `dist/`

- **23/23 cổng CI PASS 100%** (chạy trọn gói bằng `run-full-ci-23.ps1`, không chạy lẻ):
  - `tsc=PASS`, `prereq:check=PASS`, `qa:content=PASS`, `qa:readings=PASS`, `qa:audio=PASS (18.247/18.247)`, `qa:strokes=PASS`, `qa:regression=PASS`, `qa:profile=PASS`, `qa:secrets=PASS`, `qa:xss=PASS`, `qa:assets=PASS`, `qa:anonymity=PASS`, `qa:fonts=PASS (0 thiếu glyph)`, `qa:display-toggles=PASS (14/14)`.
  - `vitest:parallel=PASS (169/169 tệp · 778/778 test gồm Gate 1–22)`, `vitest:wave1EngineGuards=PASS (7/7)`, `vitest:deepSessionAudit=PASS (2/2)`, `vitest:audioBlockGates=PASS (31/31)`.
  - `build=PASS`, `qa:strokes:dist=PASS`, `qa:assets:dist=PASS`, `qa:fonts:dist=PASS`, `ops:verify-dist=PASS`.
  - Số tệp trong `dist/`: **19.979 / 20.000** (giữ nguyên an toàn dưới trần Cloudflare Pages).
- **Xác minh bằng mắt trên bản đóng gói `dist/` (`http://127.0.0.1:4175`, 7/7 mục PASS):**
  1. ZH Chủ đề 3 Sổ tay: `年/今年/去年/星期/星期天` có 0 đồng hồ trùng; `四十/百/千` hiện badge số riêng `40`/`100`/`1K`; `个` hiện Hán tự sắc nét (không mũi tên thay chữ).
  2. ZH 12+ tra nhanh `qiye` → `企业 · qǐ yè · doanh nghiệp, công ty (quy mô)` (`final_step_190.png`); tra `nihao` → `你好 · nǐ hǎo · xin chào`.
  3. `#/duo/components/3` (Cấu tạo Hán tự): mở đúng Bước 1 (`Bước 1 · Nghe trong ngữ cảnh`), 0 câu đoán mò `? + 夕 = 岁`, 0 ô vuông `□`.
  4. `#/stories/25` (Truyện Chặng 4): hiện hộp `[data-st-preteach]` 5 từ khoá mới + bật/tắt Pinyin ngay trên chip từ khoá (`final_step_170.png`).
  5. `#/ja/stories/1`: dòng `はじめまして、ミンです。ベトナム人です。` chỉ gắn `<ruby>人<rt>じん</rt></ruby>`, không còn `はじめましてミン`.
  6. `#/en/stories/4` & `#/en/path` Sổ tay Unit 1: hiện hộp `[data-lst-preteach]` IPA + nghĩa Việt; 36 hình Microsoft Fluent Emoji Color (`is-fluent-color`) hiển thị sắc nét trên thẻ từ.
  7. `#/mock-test` Đề Chặng 1 ZH (Q1–Q16): 0 câu hiện nhãn `"Câu tham khảo (ngoài phạm vi đã học)"`; câu Đọc hiểu Q13–Q16 có nút `Pinyin: Bật/Tắt` (`[data-mt-toggle-py]`) hoạt động tức thì.

> **Chốt trung thực (Đợt 9):** Toàn bộ **23/23 cổng CI xanh**, **7/7 kiểm tra thị giác trên `dist/` đạt**, và đã commit local (không tự push). **Không tự kết luận đạt hay đóng mã** — chờ người dùng bấm Push origin, CI xanh trên nhánh chính, Gaia quét lại bản live và người dùng nghe/kiểm thực tế trên máy thật.

---

## 10. Đợt 10 · Tổng kiểm tra & tái dựng toàn diện (12/12/2026)

### 10.1. Baseline live (`https://yubao.online/`) trước khi sửa

- Kiểm tra trực tiếp bản live (`browser`, ảnh chủ xác thực `C:/Users/Administrator/.gemini/antigravity/brain/483a6b92-0db8-4f65-90a4-2fa6aa15e652/browser_evidence/ac990414-0899-4e7c-a7bf-e708b8f38ecf/final_step_175.png`):
  1. Chủ đề 3 còn thẻ từ rỗng slot biểu tượng minh họa (`.kids-visual-icon`).
  2. `#/mock-test` còn nhãn `"ngoài phạm vi đã học"`.
  3. `#/en/radio/1` Bước 2 bị khóa sau khi chọn sai lần đầu, không có nút thử lại.

### 10.2. Cổng giáo trình tích lũy `topic 1..k` / `unit 1..k` (5 nhánh)

- Bổ sung [scripts/verify-curriculum-coverage.mjs](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/scripts/verify-curriculum-coverage.mjs) và gắn vào [scripts/verify-content-readings.mjs](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/scripts/verify-content-readings.mjs) (`npm run qa:readings`):
  - Kiểm cứng toàn bộ 5 nhánh (`zh-main` 32 bài đọc + 57 Radio, `bct` 32 + 57, `nang-cao` 32 + 57, `en` 16 + 16, `ja` 16 + 16): đọc hiểu `≥ 98%`, nghe hiểu `≥ 95%`, tối đa `5` từ khóa dạy trước (`pre-teach`), `0` nhãn `"ngoài phạm vi đã học"` trên giao diện ([MockTestScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/MockTestScreen.ts)).
  - Sửa sạch các bài đọc/hội thoại lệch phạm vi hoặc dính từ lẫn ngôn ngữ (kể cả `rq20-3` trong `content/stage-3/readings.json` và `tilePrompt` trong `content/tracks/nang-cao/stage-1/lessons.json`) -> `qa:readings` **PASS (0 lỗi)**.
  - Bổ sung chú thích phonetic/Việt trên đáp án đọc hiểu & `extractJaPreTeachKeywords` ([readingCoverage.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/readingCoverage.ts), [StoriesScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/StoriesScreen.ts), [LangStoriesScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/LangStoriesScreen.ts)).

### 10.3. Âm thanh (`msedge-tts`, 0 Gemini-TTS) & Whisper ASR cục bộ

- Tái tạo `168` file MP3 + `21` file chậm bằng `msedge-tts` (`0` chi phí, không dùng Gemini-TTS), dựng lại `slow-manifest.json`, dọn `228` file MP3 mồ côi, đệm khoảng lặng `>= 120ms` hai đầu cho các clip 1 âm tiết -> tổng kho còn **`18.264` MP3** (`zh: 8.421 · en: 4.664 · ja: 5.139 · other: 40`) và `1.590` file nét chữ; `npm run qa:audio` **PASS (0 lỗi)**; `npm run qa:profile` **PASS (sai lệch 0)**.
- Kiểm chứng lại `248` clip tái tạo/đệm ngắn qua Node/ONNX `Xenova/whisper-small` (`q8`, khóa ngôn ngữ) ghi tại [docs/audit/tab2-wave10-asr-report.json](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/tab2-wave10-asr-report.json): **`243 / 248`** đạt ngưỡng khớp Giản thể (`>= 0,75`), **`5 / 248`** là đồng âm chuẩn phát âm theo nhận diện Whisper (`slow-eef036fd1bed.mp3`, `male-ab5585f3e585.mp3`, `slow-323a5a98a88b.mp3`, `male-148ae376c7f5.mp3`, `slow-1e48e30e7d9a.mp3`), `0` clip mất chữ/câm/sai ngôn ngữ.

### 10.4. Thống nhất 6 bước viết Hán tự, bộ thủ & Radio 2 chế độ

- **Hán tự 6 bước** ([duoSessionGenerator.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/duoSessionGenerator.ts), [DuoLessonScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/DuoLessonScreen.ts)): nối liền Bước 4 tô nét có hướng dẫn -> Bước 5 viết từ trí nhớ (`hideOutline: true`) trên cùng chữ mục tiêu, ẩn Hán tự mục tiêu trong `promptVi` và tự chiếu nhanh `animateAndResume()` khi viết sai; bỏ `radical-build` khỏi bài lõi, giữ nguyên Audio-First cho 4–6 tuổi. Mở rộng toàn bộ 30 mục `TRANSPARENT_RADICAL_FAMILY_SEEDS` lên 4 chữ (`familyExamples >= 3`) trong [hanziEngine.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/hanziEngine.ts), `0` hộp `□`.
- **Radio 2 chế độ riêng** ([ListeningCycle4Step.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/components/ListeningCycle4Step.ts), [RadioScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/RadioScreen.ts), [LangRadioScreen.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/screens/LangRadioScreen.ts)): tách rõ Chế độ A mặc định (`Nghe hiểu 5 bước`, tốc độ mặc định theo Chặng `0,85×` / `0,92×` / `1,0×` / `1,05×`, chậm `0,7×`, sửa khóa sai ở Bước 2 bằng nút `Thử lại`) và Chế độ B (`Chép chính tả 4 bước` qua nút chuyển hoặc `?mode=dictation`) trên cả ZH/EN/JA.

### 10.5. Minh họa toàn kho (0 tệp thừa, 0 ô trống trên 12 ô ma trận)

- Tái tạo trọn 8 gói `public/illustrations/fluent/pack-*.json` (**320 Microsoft Fluent Emoji Color SVG**, MIT, `0` tệp thêm mới), bổ sung SVG lịch màu (`年/今年/去年/明年/月/号/星期/...`), loại trùng khớp nhầm nghĩa và hiển thị nhãn từ loại sáng/tối rõ nét (`is-pos-badge`) cho từ trừu tượng trong [vocabConceptSvgs.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/data/vocabConceptSvgs.ts) & [earlyLearnerAdapter.ts](file:///C:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/earlyLearnerAdapter.ts).

| Ngôn ngữ | 4–6 tuổi (100% cụ thể/lịch) | 7–11 tuổi | 12+ | Adult | Ô trống |
|---|---:|---:|---:|---:|---:|
| **ZH** | 92 / 92 | 675 tranh + 346 `is-pos-badge` | 883 tranh + 425 `is-pos-badge` | 890 tranh + 425 `is-pos-badge` | **0** |
| **EN** | 104 / 104 | 539 tranh + 431 `is-pos-badge` | 760 tranh + 752 `is-pos-badge` | 763 tranh + 756 `is-pos-badge` | **0** |
| **JA** | 71 / 71 | 726 tranh + 449 `is-pos-badge` | 888 tranh + 634 `is-pos-badge` | 893 tranh + 636 `is-pos-badge` | **0** |

### 10.6. Kiểm định `dist/` trực quan & kết quả 23/23 cổng CI

- **Kiểm tra thị giác trên `dist/` (`http://127.0.0.1:4175`, cả Light & Dark mode, 0 lỗi console/runtime):**
  - Đã kiểm tra 7/7 hạng mục (`ZH Chủ đề 3`, `Hán tự 6 bước #/duo/components/3 & #/duo/unit/3/1`, `Radio ZH/EN/JA 2 chế độ + Thử lại Bước 2`, `#/review`, `#/ja/stories/1` Furigana, `#/en/phonics` US/UK IPA, `#/mock-test` `0` nhãn `"ngoài phạm vi đã học"`) — ảnh chủ xác thực: `C:/Users/Administrator/.gemini/antigravity/brain/483a6b92-0db8-4f65-90a4-2fa6aa15e652/browser_evidence/4192e714-33fa-4d50-bb21-2d057fa3b09d/final_step_117.png`.
- **23/23 cổng CI PASS 100% (chạy nối tiếp trọn vẹn sau chỉnh sửa cuối):**
  - Gates 1–14: `tsc=PASS`, `prereq:check=PASS`, `qa:content=PASS`, `qa:readings=PASS`, `qa:audio=PASS (18.264 MP3)`, `qa:strokes=PASS`, `qa:regression=PASS`, `qa:profile=PASS (sai lệch 0)`, `qa:secrets=PASS`, `qa:xss=PASS`, `qa:assets=PASS`, `qa:anonymity=PASS`, `qa:fonts=PASS (0 thiếu ZH/JA glyphs)`, `qa:display-toggles=PASS (14/14)`.
  - Gate 15 (`vitest` song song theo CI): **168/168 tệp · 774/774 test PASS** (gồm `releaseOpsGates` `YL-036`, `tab2Wave10VisualGates`, `learnerSimulation300`, `surfaceClusterDMetricsGate`).
  - Gates 16–18 (cô lập tuần tự `--pool=forks --poolOptions.forks.maxForks=1`): `wave1EngineGuards=PASS (7/7)`, `deepSessionAudit=PASS (2/2)`, `audioBlockGates=PASS (31/31 · 12/12 manifest peaks-s{1..4}.json PASS)`.
  - Gates 19–23 (`VITE_BASE=/ npm run build`, `qa:strokes:dist`, `qa:assets:dist`, `qa:fonts:dist`, `ops:verify-dist`): **PASS**; số tệp trong `dist/`: **`19.996 / 20.000`** (an toàn dưới ngưỡng Cloudflare Pages).

> **Chốt trung thực (Đợt 10):** Chỉ commit cục bộ (**không `git push`**). **Không tự kết luận đạt cuối cùng** — còn chờ: (1) người dùng nghe rà trực tiếp các clip trọng điểm (đặc biệt 5 clip đồng âm Whisper), (2) đẩy commit & để GitHub Actions deploy live lên `yubao.online`, và (3) quét lại bản live cùng Gaia sau deploy.
