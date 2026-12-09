# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 3) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~18:15) trên cây local tại `HEAD` commit `d66c4ac2`.
- **Trọng tâm cập nhật đợt 3:**
  - **`YL-026`** *(Tab A — `c145db8d`, vừa lật `CHỜ NGHIỆM THU`)*: lọc cứng chồng lấn nghĩa `detectSenseOverlap` trong ZH/EN/JA pickers, `match-pairs` & `mockExamGenerator`.
  - **Các vá lệch `YL-153` & `YL-154` / `YL-035`** *(Tab B — `606ad899` `CHỜ NGHIỆM THU`, `7c85db91` nối đủ 28 bài `dictation` qua `ListeningCycle4Step`)*.
  - **`YL-048` nâng cache `v4`**: kiểm chứng trực tiếp `releaseVersion.ts:11` & `public/sw.js:3` (**chưa nâng — vẫn đang `v3`**).
  - **Cập nhật tiến triển vá lệch từ đợt 2:** **`YL-141` (`29561788`) đã vá xong 100% khớp nối `SettingsRecord` + trang tĩnh `public/privacy/index.html` + dọn metadata Store**; **`YL-100` (`7692c5f5`)** Tab A hoàn thiện thêm `taught_set` & `gradeMockExamAttempt`, nhưng **`MockTestScreen.ts` vẫn chưa nối**.
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự kiểm định độc lập và quyết định trên `BANG-TRANG-THAI.md`.

---

## Phần A — Tổng hợp nhanh mức khớp SPEC tại `d66c4ac2`

### Nhóm 1 — Các mã trọng tâm đợt 3 & điểm vá lệch mới nhất

| Mã | Commit trên cây & Trạng thái bảng | Mức khớp SPEC | Đã làm đúng trọng tâm | Điểm lệch / thiếu cần Gaia chú ý |
|---|---|---|---|---|
| **`YL-026`** | `c145db8d` *(A)* · `CHỜ NGHIỆM THU` *(bảng còn ghi `ĐANG LÀM`? Đã có commit test 224 dòng)* | **~95%** *(xong toàn bộ câu sinh động)* | `distractorDiagnostics.ts:201` (`length >= 1`); `duoSessionGenerator.ts:664-805, 1096` & `langCourseEngine.ts:684-805, 959` mặc định `avoidSenseOverlap = true` (giữ luật `YL-001` không rò ngoài `allowedPool`); `mockExamGenerator.ts:25, 163, 247` (`7692c5f5`); test toàn kho `yl026SenseOverlapFilter.test.ts` (224 dòng) | **2 lưu ý phạm vi:** (1) Các câu trắc nghiệm **đóng cứng `choices`** trong `lessons.json` (`patterns`/`exercises`) không đi qua 2 picker động (cần dựa cổng nội dung C/K); (2) Phần `detectSenseOverlap` trong `mockExamGenerator.ts` chưa có hiệu lực live trên màn Thi thử vì `MockTestScreen.ts` chưa gọi `mockExamGenerator.ts` (`YL-100`). |
| **`YL-153`** | `05c67759` *(A)* + `dafd69c1` + **`606ad899`** *(B)* · `CHỜ NGHIỆM THU` | **~92%** *(đã vá xong cổng `GrammarSpotlight`)* | `FreeProductionCard.ts` (+56 dòng) thêm `grammarTitle`, `grammarFormula`, nút **`[data-fp-grammar-complete]`** khoá tới khi đạt ≥ 1 câu; `DuoLessonScreen.ts:1430-1448` & `LangLessonScreen.ts:1223-1244` truyền đủ `grammarId`, `grammarMustMatchRe`, `productionPromptVi`, gộp ví dụ ngữ pháp vào `forbiddenExampleSentences`; `yl153FreeProductionUi.test.ts` (157 dòng) | **Lệch nhẹ vị trí:** `FreeProductionCard` vẫn gắn ở màn tổng kết cuối bài (`summary`) cho `lessonWords[0]` (không khoá nút thoát bài tổng và `duoSessionGenerator.ts` chưa có dạng câu `'free-production'` xen giữa bài); tuy nhiên cổng nút `Hoàn thành ngữ pháp` & `recordFreeProductionPass` đã đáp ứng gần trọn `SPEC-VONG-HOC.md` Mục 2.1. |
| **`YL-154` / `YL-035`** | `dafd69c1` + **`7c85db91`** *(B)* · `YL-154` `ĐANG LÀM` | **`YL-035`: ~98%** · **`YL-154`: ~55%** *(~85% mục `(a)`, 0% `(b)/(c)/(d)`)* | **`7c85db91` đã vá lỗ hổng lớn:** nối đủ **28/28 bài `dictation`** thật qua `mountListeningCycle4Step` trong `RadioScreen.ts` (+109 dòng), thêm chế độ chọn thẻ `tiles` cho trẻ `4–11` (`DT2-002`), chấp nhận cả Hán tự & Pinyin (`acceptedPinyinAnswer`), `yl035DictationUi.test.ts` (190 dòng) | **Còn lệch / đang làm:** (1) Chưa có commit **Extensive Listening ≥ 95%** (Tab B đang làm); (2) `DuoLessonScreen.ts:2100, 2270` & `LangLessonScreen` vẫn chỉ có stepper tĩnh + nút `Nghe lại 1,0×` không khoá `Tiếp tục` (28 bài dictation gắn ở `RadioScreen`); (3) `ListeningCycle4Step.ts:360` nhảy thẳng `step = 'replay'` khi nộp Bước 2 (bỏ qua pill active `'diff'`); (4) Chưa có `(b)` Retention 14 ngày, `(c)` Shadowing Waveform (`YL-012`), `(d)` 2 drill EN/JA. |
| **`YL-048`** *(bump cache `v4`)* | `8f567e54` *(C)* · `CHỜ NGHIỆM THU` | **~95%** *(xong 100% C, **VẪN CHƯA nâng cache `v4`**)* | 30 file ZH + 496 MP3 + 17 slow + Whisper 30/30 + hard error gate `LATIN_TOKENS_IN_ZH` | **CHƯA VÁ (`CHƯA ĐẠT` phần K):** kiểm trực tiếp tại `d66c4ac2` xác nhận `src/config/releaseVersion.ts:11` và `public/sw.js:3` **VẪN LÀ `'yubao-lang-audio-v3'`** — chưa nâng lên `'yubao-lang-audio-v4'`! |
| **`YL-100`** | `7900b579` + **`7692c5f5`** *(A)* · `CHỜ NGHIỆM THU` *(phần A)* | **~60%** *(xong 100% engine A, **VẪN CHƯA nối UI B**)* | `7692c5f5` nâng cấp hoàn chỉnh `mockExamGenerator.ts` (+617 dòng): ưu tiên `taught_set`, `gradeMockExamAttempt` chấm chỉ trên `taught_set` (mẫu số 0 = 0%, tách `weakestSection < 75%`), lọc `detectSenseOverlap`, +89 dòng test | **LỆCH CHÍNH GIỮ NGUYÊN:** `src/screens/MockTestScreen.ts` vẫn có **0 dòng import** `mockExamGenerator` / `buildMockExamBlueprint` / `gradeMockExamAttempt` — màn live vẫn chạy hàm nội bộ cũ `buildMockExamQuestions()` (không lọc tuổi, không lọc đồng âm Pinyin, không dùng `taught_set`, chưa có nút ôn kỹ năng yếu nhất ở `:461-484`). |
| **`YL-141` & `YL-140`** | `e88b14e5` + `3af24447` + `a21a2dcc` + **`29561788`** *(A+B)* · `CHỜ NGHIỆM THU` | **~99%** *(**ĐÃ VÁ XONG** điểm lệch đợt 2!)* | **`29561788` đã vá dứt điểm 100%:** `privacyConsent.ts:51-58` gọi `saveSettings({ privacyPolicyVersion, privacyConsentAt })` nối khít vào `SettingsRecord` của `a21a2dcc`; tạo trang HTML tĩnh `public/privacy/index.html` (186 dòng) song song `#/privacy`; thêm checkbox phụ huynh riêng ở `AuthModal.ts`; xoá sạch `"chuẩn Duolingo"` & `"HSK 1–4 / A1–B2 / N5–N3"` ở `index.html:12,17` & `manifest.webmanifest:4` | **0 lỗi kỹ thuật lệch SPEC.** Chỉ còn mục ngoài code cho user: xác nhận hộp thư thật `privacy@yubao.online` (`privacyConsent.ts:18`) & điền tên chủ thể pháp lý thật vào `public/privacy/index.html`. |

### Nhóm 2 — Trạng thái ngắn gọn các mã SPEC còn lại (đã đối chiếu từ đợt 1–2)

| Mã | Mức khớp SPEC hiện tại | Ghi chú cập nhật tại `d66c4ac2` |
|---|---|---|
| **`YL-046`**, **`YL-078`**, **`YL-096`**, **`YL-135`** | **~98–100%** | Cả 2 tầng A+B/C đều đã nối đủ; giữ 2 lưu ý cạnh nhỏ từ đợt 2 (`authService.ts:1292-1304` tombstone `requires-recent-login` ở `YL-096`; `registerVoiceCloudPolicyGuard` toàn cục ở `main.ts` cho `YL-135`). |
| **`YL-064`** | **~95%** | Lệch nhỏ giữ nguyên: `LangLessonScreen.ts` vẫn chưa có `[data-audio-autoplay-prompt]` cho `'autoplay-blocked'`. |
| **`YL-039`**, **`YL-042`**, **`YL-084`**, **`YL-090`**, **`YL-043`**, **`YL-054`**, **`YL-071`**, **`YL-099`** | **Đã có code + test** | `YL-042` nay đã sạch cả ở `index.html` & `manifest.webmanifest` nhờ `29561788`. |
| **`YL-111`** *(gộp `DT2-020`)* | **`CHƯA LÀM` (0%)** | Mã SPEC duyệt ở lượt 8 duy nhất chưa có commit thi công trên cây. |

---

## Phần B — Chi tiết đối chiếu kỹ thuật đợt 3 (trích dẫn `file:dòng`)

### 1. `YL-026` — Chặn đa đáp án thật do chồng lấn nghĩa (`sense-overlap`) — Commit `c145db8d` + `7692c5f5`
- **Đã làm đúng yêu cầu:**
  1. `src/services/distractorDiagnostics.ts:198-201`: sửa bộ tách nghĩa `extractMeaningSenses` từ `.filter((s) => s.length >= 2)` sang `.filter((s) => s.length >= 1)` để không bỏ lọt nghĩa tiếng Việt cực ngắn.
  2. `src/services/duoSessionGenerator.ts:660-805`: thêm tuỳ chọn `avoidSenseOverlap?: boolean` (mặc định **`true`**) vào `pickSmartDistractors()`, duy trì `chosenMeanings: string[] = [target.meaningVi]` và chặn mọi ứng viên chồng lấn nghĩa với cả target lẫn distractor đã chọn (`:702, :773`). Bảo toàn bất biến `YL-001` bằng cách chỉ nới lỏng `enforceSenseFilter = false` bên trong chính `primaryPool` khi bể đã học quá nhỏ (`:789-791`), không rò ra `stagePool` trái phép.
  3. `src/services/duoSessionGenerator.ts:1096` & `src/services/langCourseEngine.ts:959`: chặn chồng lấn nghĩa trong cả bài ghép cặp `match-pairs` 4×2 (ZH/EN/JA).
  4. `src/services/langCourseEngine.ts:681-805`: đồng bộ đầy đủ `avoidSenseOverlap = true` vào `pickSmartLangDistractors()` cho EN và JA.
  5. `src/services/mockExamGenerator.ts:25, 163, 187, 247, 275, 348, 375, 463, 632, 658, 748`: đã nối `detectSenseOverlap` (`avoidSenseOverlap: true`) vào cả 3 ngôn ngữ của bộ sinh đề thi nội bộ.
  6. `src/services/yl026SenseOverlapFilter.test.ts` (224 dòng): kiểm thử trực tiếp trên dữ liệu thật ZH/EN/JA + cặp `match-pairs`.
- **Lệch / Giới hạn còn tồn tại cần Gaia ghi nhận:**
  1. **Không phủ câu trắc nghiệm có `choices` đóng cứng trong JSON nội dung** (`lessons.json` `patterns` / `exercises`) — chỉ phủ 100% câu sinh động. (Các câu đóng cứng phải kiểm qua cổng nội dung `qa:content`.)
  2. **Nhánh `mockExamGenerator.ts` chưa chạy trên UI thực tế** vì `MockTestScreen.ts` chưa gọi `buildMockExamBlueprint()` (`YL-100`).
  3. **`BANG-TRANG-THAI.md` chưa đồng bộ trạng thái?** *(Kiểm lúc `c6c3a807` bảng ghi `ĐANG LÀM`, nhưng `c145db8d` đã cập nhật `BANG-TRANG-THAI.md` +6/-6 dòng ngay sau đó — Gaia đối chiếu log thực tế.)*

### 2. Vá lệch `YL-153` (`606ad899`) & `YL-154` / `YL-035` (`7c85db91`)
- **`YL-153` (`606ad899` — đã vá rất sát `SPEC-VONG-HOC.md` Mục 2.1):**
  - Đã thêm đầy đủ cổng `GrammarSpotlight`: `FreeProductionCard.ts` render nút `[data-fp-grammar-complete]` bị khoá `disabled` cho tới khi `passed === true`; `DuoLessonScreen.ts:1430-1448` và `LangLessonScreen.ts:1223-1244` truyền `grammarId`, `grammarMustMatchRe`, `productionPromptVi` và gộp ví dụ ngữ pháp vào `forbiddenExampleSentences`; có test `yl153FreeProductionUi.test.ts` (157 dòng).
  - **Lệch nhẹ còn lại:** `FreeProductionCard` nằm ở màn tổng kết (`summary`) sau khi kết thúc lượt câu hỏi (user vẫn có thể bấm rời bài học mà không hoàn thành thẻ ngữ pháp nếu không chạm vào), và `duoSessionGenerator.ts` chưa sinh loại câu `'free-production'` xen trong vòng bài.
- **`YL-035` + `YL-154(a)` (`7c85db91` — bước tiến lớn):**
  - Đã hoàn thiện `ListeningCycle4Step.ts` (thêm `acceptedPinyinAnswer` với `normalizePinyinCompact`, thêm chế độ thẻ chạm `tiles` cho nhóm `4-6`/`7-11` đúng `DT2-002` & `SPEC-VONG-HOC.md` §3.1).
  - Đã nối **28/28 bài `dictation`** trong `content/stage-{1..4}/lessons.json` vào `RadioScreen.ts` đi qua đủ 4 bước bắt buộc (`yl035DictationUi.test.ts`, 190 dòng).
  - **Điểm lệch / chưa xong cho `YL-154`:**
    1. **Extensive Listening ≥ 95% (`SPEC-VONG-HOC` §3.1):** chưa thấy commit trên cây (Tab B đang làm).
    2. **Vị trí gắn 28 bài `dictation` & màn bài học:** 28 bài gắn ở `RadioScreen.ts`; trong khi `DuoLessonScreen.ts:2100, 2270` & `LangLessonScreen.ts` vẫn chỉ hiển thị stepper tĩnh + nút `Nghe lại 1,0×` không khoá nút `Tiếp tục`.
    3. **Nhảy trạng thái pill Bước 3 (`ListeningCycle4Step.ts:360`):** nộp Bước 2 vẫn gán thẳng `state.step = 'replay'`, làm pill `3. Đối chiếu` nhảy sang `done ✓` thay vì `active`.
    4. **3 hạng mục mở rộng của `YL-154` chưa làm:** `(b)` Retention Check 14 ngày, `(c)` Shadowing Waveform (chặn bởi `YL-012`), `(d)` 2 drill EN/JA.

### 3. `YL-048` nâng cache `SW_AUDIO_CACHE_NAME` lên `v4` — **CHƯA LÀM**
- Đo trực tiếp tại commit `d66c4ac2`:
  - `src/config/releaseVersion.ts:11`: `export const SW_AUDIO_CACHE_NAME = 'yubao-lang-audio-v3';`
  - `public/sw.js:3`: `const AUDIO_CACHE = 'yubao-lang-audio-v3';`
- **Kết luận đối chiếu:** Cả 2 file **vẫn ở `v3`**, chưa được Tab K nâng lên `'yubao-lang-audio-v4'`. Vì `YL-048` (`8f567e54`) và `YL-073`/`DT2-016` đã ghi đè tại chỗ hàng trăm tệp MP3 giữ nguyên tên file cũ, bắt buộc nâng lên `'yubao-lang-audio-v4'` (và giữ đồng bộ ở cả `releaseVersion.ts:11` lẫn `public/sw.js:3`) trước khi phát hành chính thức.

### 4. `YL-141` (`29561788`) — ĐÃ VÁ SẠCH LỆCH KHỚP NỐI ĐỢT 2
- `src/services/privacyConsent.ts:51-58`: đã gọi `await saveSettings({ privacyPolicyVersion: record.policyVersion, privacyConsentAt: record.consentedAt })` — nối khít 100% vào schema `SettingsRecord` (`a21a2dcc`) và `MERGEABLE_SETTINGS_FIELDS` (`authService.ts:461-462`) để đồng bộ `backup_v3`!
- `public/privacy/index.html` (186 dòng): đã tạo trang HTML tĩnh song song `#/privacy` cho bot kiểm duyệt Store.
- `index.html:12,17` & `public/manifest.webmanifest:4`: đã xoá sạch `"chuẩn Duolingo"` và `"HSK 1–4 / A1–B2 / N5–N3"` — gỡ luôn 2 điểm chặn lớn `C2`/`C3` trong `CHECKLIST-NOP-STORE.md`!

---

## Phần C — 3 việc lệch SPEC ưu tiên cao nhất còn lại ngay lúc này

| Ưu tiên | Mã | File:Dòng cần xử lý | Việc còn thiếu | Tab |
|---|---|---|---|---|
| **1** | **`YL-100`** | `src/screens/MockTestScreen.ts:51-247, 357, 461-484` | Nối `buildMockExamBlueprint()` + `gradeMockExamAttempt()` (truyền `settings.ageBand` & `taught_set`), tách hiển thị câu ngoài `taught_set` và thêm nút gợi ý ôn kỹ năng yếu nhất (`< 75%`) | **Tab B** |
| **2** | **`YL-048`** | `src/config/releaseVersion.ts:11`, `public/sw.js:3` | Nâng `SW_AUDIO_CACHE_NAME` / `AUDIO_CACHE` từ `'yubao-lang-audio-v3'` lên `'yubao-lang-audio-v4'` | **Tab K** |
| **3** | **`YL-154`** | `StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts` | Hoàn tất bộ lọc Extensive Listening `≥ 95%` (đang làm), cân nhắc giữ trạng thái active Bước 3 `'diff'` trên `ListeningCycle4Step.ts`, và tách rõ phần `(b)/(c)/(d)` vào đợt sau `YL-012` | **Tab B** *(+ A sau `YL-012`)* |
