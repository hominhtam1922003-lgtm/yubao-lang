# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 4 — LƯỢT N-1) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~18:17) trên cây local tại `HEAD` commit `e54f997b`.
- **Trọng tâm đối chiếu Lượt N-1:**
  - **`YL-100` phần UI (`MockTestScreen.ts`)**: xác minh trực tiếp — **CHƯA nối vào `mockExamGenerator.ts`** (Tab A xong 100% ở `7900b579` + `7692c5f5`, `MockTestScreen.ts` chưa đổi từ sau `a893e081`).
  - **Vá lệch `YL-141` (`29561788`)**: **ĐÃ VÁ XONG 100%** khớp nối `SettingsRecord` + trang tĩnh `public/privacy/index.html` + dọn metadata Store.
  - **`YL-154` (`7d95413c` + `7c85db91` + `dafd69c1`)**: **hoàn tất phần `(a)`** (28 bài `dictation` + Extensive Listening ≥ 95% trên 4 màn `Stories`/`Radio` ZH/EN/JA); ghi rõ 3 điểm lệch nhỏ ở `(a)` và 3 phần `(b)/(c)/(d)` chưa thi công.
  - **Bổ sung mã vừa hạ cánh:** `YL-026` (`c145db8d`), `YL-153` (`606ad899`), `YL-105` engine (`1f1fe34e`), `YL-048` cache (`v3` chưa nâng `v4`), `bdf76b43` (1.590 file nét viết).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự kiểm định độc lập và quyết định trên `BANG-TRANG-THAI.md`.

---

## Phần A — Tổng hợp nhanh mức khớp SPEC tại `e54f997b`

| Mã | Commit trên cây | Mức khớp SPEC | Đã làm đúng trọng tâm | Điểm lệch / thiếu cần Gaia chú ý |
|---|---|---|---|---|
| **`YL-100`** *(UI + Engine)* | `7900b579` + `7692c5f5` *(A)* · **UI B chưa có commit** | **~60% tổng** *(A: 100%, **B: 0% phần nối**)* | Tab A xong trọn `mockExamGenerator.ts` (`buildMockExamBlueprint` 16 câu 4×4, ưu tiên `taught_set`, `ageContentGate`, chặn đồng âm Pinyin/Kana & `detectSenseOverlap`, lọc 8 EN + 1 JA template, `gradeMockExamAttempt` tách `weakestSection < 75%`) + `yl100MockExam.test.ts` | **LỆCH CHÍNH (UI chưa nối):** `src/screens/MockTestScreen.ts` dừng từ `a893e081`, có **0 dòng import** `mockExamGenerator.ts` — `startExam()` (`:357`) vẫn gọi hàm nội bộ cũ `buildMockExamQuestions()` (`:51-247`) chưa lọc tuổi/đồng âm/template/taught_set, và màn kết quả (`:461-484`) chưa hiển thị nút gợi ý ôn kỹ năng yếu nhất (`< 75%`). |
| **`YL-141`** *(+ `YL-140`)* | `e88b14e5` + `3af24447` + `a21a2dcc` + **`29561788`** *(A+B)* | **~99%** *(**ĐÃ VÁ XONG** lệch đợt 2)* | `privacyConsent.ts:51-58` đã gọi `await saveSettings({ privacyPolicyVersion, privacyConsentAt })` nối khít vào `SettingsRecord` (`a21a2dcc`); tạo trang tĩnh `public/privacy/index.html` (186 dòng) song song `#/privacy`; `AuthModal.ts` khoá cứng checkbox `checked=false` + thêm checkbox phụ huynh riêng; xoá sạch `"chuẩn Duolingo"` & `"HSK 1–4 / A1–B2 / N5–N3"` ở `index.html:12,17` & `manifest.webmanifest:4` | **0 lỗi kỹ thuật lệch SPEC.** Chỉ còn mục ngoài code cho user: xác nhận hộp thư `privacy@yubao.online` (`privacyConsent.ts:18`) hoạt động thật và điền tên chủ thể pháp lý thật vào `public/privacy/index.html`. |
| **`YL-154`** *(+ `YL-035`)* | `dafd69c1` + `7c85db91` + **`7d95413c`** *(B)* | **Phần `(a)`: ~94%** · **Toàn mã `YL-154`: ~58%** | `ListeningCycle4Step.ts` cài đủ 4 bước + `tiles` cho trẻ `4–11` + Pinyin; `7c85db91` nối đủ **28/28 bài `dictation`** (`YL-035`) vào `RadioScreen.ts`; **`7d95413c`** dựng `extensiveListeningCoverage.ts` (157 dòng) đủ 3 ngưỡng (`>= 95%`, `85..94%`, `< 85%`) + sắp xếp ưu tiên trên cả 4 màn `Stories`/`Radio`/`LangStories`/`LangRadio` + test 160 dòng | **3 lệch nhỏ ở `(a)` + 3 phần chưa làm:** (1) `LangRadioScreen.ts:34-41` & `LangStoriesScreen.ts:27-35` chỉ tính `knownLangTokens` từ unit đã xong trong `doneSet`, **chưa gom thêm thẻ FSRS đã ôn** như comment `extensiveListeningCoverage.ts:3`; (2) `ListeningCycle4Step.ts:360` nhảy `step = 'replay'` khi nộp Bước 2 (bỏ qua pill active `'diff'`), và `DuoLessonScreen.ts:2100, 2270` / `LangLessonScreen` không khoá `Tiếp tục` chờ `replayCompleted`; (3) **0% code** cho `(b)` Retention 14 ngày, `(c)` Shadowing Waveform (`YL-012`), `(d)` 2 drill L1 EN/JA. |
| **`YL-153`** | `05c67759` *(A)* + `dafd69c1` + **`606ad899`** *(B)* | **~92%** | `FreeProductionCard.ts` có cổng `GrammarSpotlight` (`[data-fp-grammar-complete]` khoá tới khi đạt ≥ 1 câu), `DuoLessonScreen.ts:1430-1448` & `LangLessonScreen.ts:1223-1244` truyền đủ `grammarMustMatchRe`/`productionPromptVi` + gộp ví dụ ngữ pháp chống copy | **Lệch nhẹ vị trí:** vẫn gắn ở màn tổng kết (`summary`) cho `lessonWords[0]`, chưa phải loại câu `'free-production'` xen trong vòng bài (`duoSessionGenerator.ts`) và chưa chặn nút rời bài tổng. |
| **`YL-026`** | **`c145db8d`** *(A)* + `7692c5f5` | **~95%** | `distractorDiagnostics.ts:201`, `duoSessionGenerator.ts:664-805, 1096`, `langCourseEngine.ts:684-805, 959`, `mockExamGenerator.ts:25, 163, 247` lọc cứng `avoidSenseOverlap = true` (giữ `YL-001`) + test toàn kho 224 dòng | (1) Không phủ các câu `choices` đóng cứng trong JSON nội dung; (2) Nhánh `mockExamGenerator.ts` chưa chạy live vì `MockTestScreen.ts` chưa nối (`YL-100`). |
| **`YL-105`** | **`1f1fe34e`** *(A)* | **~50%** *(xong engine A, bàn giao B/C)* | `src/services/nearSynonymEngine.ts` (466 dòng) + nối vào `duoSessionGenerator.ts`/`langCourseEngine.ts` + test 93 dòng | Đã ghi rõ bàn giao UI cho Tab B & nội dung cho Tab C (đồng thời trùng phần nội dung với `YL-151` `usageNoteVi`). |
| **`YL-048`** *(cache `v4`)* | `8f567e54` *(C)* | **~95%** *(xong C, **CHƯA nâng cache `v4`**)* | 30 file ZH + 496 MP3 + 17 slow + Whisper 30/30 + hard error gate | **CHƯA VÁ:** `src/config/releaseVersion.ts:11` & `public/sw.js:3` vẫn là **`'yubao-lang-audio-v3'`**. |
| **`YL-046` / `078` / `096` / `135`** | Đủ cả 2 tầng A+B/C | **~98–100%** | Khớp SPEC ở cả engine & UI | Lưu ý nhỏ: `YL-064` thiếu `[data-audio-autoplay-prompt]` trên `LangLessonScreen.ts`; `YL-096` lưu ý tombstone `requires-recent-login` ở `authService.ts:1292-1304`. |
| **`YL-111`** | Đang làm dở trong working tree *(chưa commit)* | **Đang thi công** | Xuất hiện các tệp untracked `cjkFontPolicy.ts`, `extract-cjk-corpus-codepoints.mjs` | Chưa commit — chưa tính đối chiếu nghiệm thu. |

---

## Phần B — Chi tiết đối chiếu Lượt N-1 (trích dẫn `file:dòng`)

### 1. `YL-100` phần UI (`MockTestScreen.ts`) vs `SPEC-YL-100-DE-THI-THU-NOI-BO.md`
- **Kiểm tra lịch sử commit:** 3 commit gần nhất của `src/screens/MockTestScreen.ts` là `a893e081` (`YL-042`), `76bb92b0` (`YL-078`), `8da402bc` (`YL-052`). **Chưa có commit nào của Tab B sau `7900b579` / `7692c5f5`!**
- **Danh sách lệch cụ thể tại `src/screens/MockTestScreen.ts`:**
  1. `:1-37` & `:51-247` & `:357`: không import `buildMockExamBlueprint` hay `gradeMockExamAttempt` từ `src/services/mockExamGenerator.ts`; vẫn chạy hàm cục bộ cũ `buildMockExamQuestions()`:
     - `:59-73`: không lọc `ageContentGate` theo `settings.ageBand` → trẻ `7-11` vẫn có thể gặp từ người lớn khi thi thử.
     - `:91-102`: phần Nghe hiểu ZH không lọc đồng âm Pinyin và không lọc `detectSenseOverlap`.
     - `:200-221`: phần Ngữ pháp & Đọc hiểu EN/JA vẫn dùng logic cũ (lọt 5 khung EN + khung `会話で` JA, không chống lặp `sourceItemId`, không ưu tiên `taught_set`).
  2. `:334-336` & `:443-484`: vẫn tính điểm gộp trên cả 16 câu mà chưa gọi `gradeMockExamAttempt` (tách số câu ngoài `taught_set`), và **chưa đánh dấu kỹ năng yếu nhất (`< 75%`) + nút gợi ý luyện đúng kỹ năng yếu đó** (`SPEC-YL-100` §2.2.2).
  3. **Khuyến nghị cho Gaia:** chỉ duyệt **phần engine Tab A** của `YL-100`; **chưa thể đóng trọn `YL-100`** cho tới khi Tab B nối xong `MockTestScreen.ts` vào `buildMockExamBlueprint` + `gradeMockExamAttempt`.

### 2. Vá lệch `YL-141` (`29561788`) vs `SPEC-YL-141-NGHI-DINH-13.md`
- **Các điểm đã vá đạt 100% so với báo cáo lệch đợt 2:**
  1. `src/services/privacyConsent.ts:51-58`: `recordPrivacyConsent()` đã gọi `await saveSettings({ privacyPolicyVersion: record.policyVersion, privacyConsentAt: record.consentedAt })` → dữ liệu đồng ý nay đã chảy thẳng vào `SettingsRecord` (`db.ts:119-122`) và đồng bộ qua `MERGEABLE_SETTINGS_FIELDS` (`authService.ts:461-462`).
  2. `public/privacy/index.html` (186 dòng): trang HTML tĩnh công khai song song `#/privacy` đáp ứng bot kiểm duyệt Google Play / Apple App Store.
  3. `src/components/AuthModal.ts`: bổ sung checkbox đồng ý phụ huynh riêng (`parentalConsentAccepted`) cho hồ sơ trẻ em (`YL-140` / Điều 20 NĐ 13).
  4. `index.html:12, 17` & `public/manifest.webmanifest:4`: xoá sạch nhãn hiệu `"chuẩn Duolingo"` và chuỗi `"HSK 1–4 / A1–B2 / N5–N3"`.
- **Mục ngoài code còn lại (không phải lỗi code):** user xác nhận hộp thư thật `privacy@yubao.online` (`src/services/privacyConsent.ts:18`) và điền tên chủ thể pháp lý thật trong `public/privacy/index.html`.

### 3. `YL-154` (`7d95413c` + `7c85db91`) vs `SPEC-VONG-HOC.md` §3
- **Đã làm đúng SPEC §3.1 (Hạng mục `(a)`):**
  1. `src/services/extensiveListeningCoverage.ts:1-157`: đủ 3 tier `extensive-ready` (`>= 95%`), `moderate` (`85%..94%`), `needs-prereq` (`< 85%`), `sortForExtensiveListening` (`:133-146`) đẩy bài ≥ 95% lên đầu, `renderExtensiveBadgeHtml` (`:149-157`) gắn `[data-extensive-badge]` và `[data-coverage-pct]`.
  2. Đã tích hợp trên đủ **4/4 màn hình thư viện**: `StoriesScreen.ts`, `RadioScreen.ts`, `LangStoriesScreen.ts`, `LangRadioScreen.ts`, kèm bộ test 160 dòng (`yl154ExtensiveListening.test.ts`).
  3. `7c85db91`: nối toàn bộ **28/28 bài `dictation`** (`YL-035`) qua `mountListeningCycle4Step` trong `RadioScreen.ts`, có chế độ thẻ chạm `tiles` cho trẻ `4–11` và chấp nhận Pinyin (`normalizePinyinCompact`).
- **3 điểm lệch nhỏ ở `(a)` & phần chưa làm của `YL-154`:**
  1. **Lệch nguồn `taught_set` (`LangRadioScreen.ts:33-41`, `LangStoriesScreen.ts:27-35`):** `knownLangTokens` chỉ gom từ các unit đã hoàn tất trong `doneSet` (`/^u(\d+):/`), **chưa cộng thêm thẻ FSRS đã ôn trong IndexedDB** (trái nhẹ với chú thích `extensiveListeningCoverage.ts:3` *"từ đã hoàn thành trong lộ trình + thẻ FSRS đã ôn"* — người học ôn từ lẻ qua `#/review` chưa được cộng vào `knownCoveragePct` của EN/JA).
  2. **Lệch bước 3 & bài học (`ListeningCycle4Step.ts:360`, `DuoLessonScreen.ts:2100, 2270`):** nộp Bước 2 nhảy `state.step = 'replay'` (bỏ qua nhãn active Bước 3 `'diff'`); trên `DuoLessonScreen` / `LangLessonScreen` nút `Nghe lại 1,0×` vẫn là tuỳ chọn, không khoá nút `Tiếp tục`.
  3. **3 hạng mục mở rộng của `YL-154` chưa làm:** `(b)` Retention Check 14 ngày (`unitCompletedAt`, `delayedRetentionPct`), `(c)` Shadowing Waveform (`YL-012`), `(d)` 2 drill L1 EN/JA (`enFinalConsonantDrill.ts`, `jaDurationDrill.ts`). Nếu Gaia nghiệm thu `7d95413c`, đề xuất ghi rõ **"Đạt phần `YL-154(a)`"** và giữ mở `YL-154(b)/(c)/(d)` (hoặc tách mã con) thay vì đóng cả 4 phần.
