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
- **Mục 4 (Bản kê bề mặt 100%):** Đã quét 100,0%, kho MP3 đạt **`18.247 / 18.247`** (`100,0%` ZH/EN/JA, `0` stale, `0` orphan, `0` collision, `0` anomaly, `0` loudness violation).
- **Mục 5 (Vòng kiểm nghĩa 3 NN):** Đợt 1 (`19.379` đơn vị, `27` ca sửa, `25` nghi ngờ chờ Gaia) + Đợt này (`+219` ca sửa chắc chắn gồm `119` `usageNoteVi` ZH · `89` Hán–Việt JA · `4` gloss Kanji JA · `4` trích dẫn đọc ZH · `2` câu `client` EN · `1` Radio ZH `也`).
- **Mục 6 (Quét hình ảnh toàn kho):** `1.697` tài nguyên / `7.016` lượt dùng, `0` file hỏng, đề xuất thay thế giữ nguyên tại `TAB-C.md`.
- **Mục 7 (Đuôi mã `BANG-UU-TIEN.md`):** Toàn bộ **7/7 mã `LÀM` của Tab C** (`YL-015` `147462a6`, `DT2-036 + YL-018` `e5278534`, `DT2-043` `dd2a73a5`, `YL-150` `3b52c115`, `YL-151` `0fb8a547`, `YL-152` `f79027c8`) đã **HOÀN TẤT 100%**, còn **`0` mã `CHƯA LÀM`**.

### Kết quả chạy cổng thật trên cây hiện tại (`FAILED = 0`)
- `tsc --noEmit`: **PASS (0 lỗi)**
- **Vitest (13 suite · `97 / 97` test PASS):** `gaiaLive103To155Fixes` (8/8), `gaiaLive72To98Fixes` (6/6), `gaiaLive48To67Fixes` (7/7), `audioBlockGates` (31/31), `dt2002PreschoolMode` (4/4), `dt2004AgeContentGate` (4/4), `dt2008ChildCopy` (5/5), `dt2018AdaptiveIpaGuard` (4/4), `foundationAndLadder` (4/4), `langCourseEngine` (5/5), `yl100MockExam` (4/4), `yl154RetentionAndDrillsEngine` (3/3), `wave3GradingAndFsrs` (12/12).
- **CLI QA (9/9 PASS):** `qa:readings` (32/32), `qa:content` (`ratchetFailures: []`, 4.337 từ), `qa:audio` (`18.247/18.247` MP3, `100,0%` ZH/EN/JA), `qa:fonts`, `qa:strokes` (`1.590/1.590`), `qa:assets`, `qa:xss`, `qa:profile`, `prereq:check`.
- **Production build:** `vite build` PASS + `qa:fonts:dist` PASS (`2.457/2.457` ZH + `1.343/1.343` JA glyphs, `0` thiếu).
- **Whisper (`small`):** **32 / 32** clip mới/sửa EN & JA xác minh `100%` khớp văn bản gốc (gồm tái tổng hợp crisp `ビル` & `かど(角)`).
