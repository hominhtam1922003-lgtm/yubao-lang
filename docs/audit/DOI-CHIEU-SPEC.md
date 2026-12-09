# BẢNG ĐỐI CHIẾU THI CÔNG THEO SPEC (BẢN CẬP NHẬT ĐỢT 2) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code, không tự lật trạng thái bảng**.
- **Thời điểm đối chiếu:** 09/12/2026 (~18:05) trên cây local tại `HEAD` commit `e03b6cd8`.
- **Phạm vi đối chiếu đợt này:**
  - **Trọng tâm mới nhất:** **`YL-100`** (`7900b579`), **`YL-153` & `YL-154`** (`05c67759` + `dafd69c1`), **route Chính sách riêng tư `YL-141`** (`e88b14e5` + `a21a2dcc` + `867f4cf9`) và **`YL-140`** (`3af24447` + `a21a2dcc`).
  - **Cập nhật toàn cảnh:** đối chiếu lại các điểm lệch từng báo ở bản `23376c15` sau loạt commit hoàn thiện nối tầng A/B (`YL-046` `11878890`, `YL-078` `ceadee60`, `YL-096` `64b9578d`, `YL-135` `a21a2dcc`, `YL-039` `56335320`, `YL-042` `a893e081`, `YL-084` `d04ce6b7`/`ae7e1daa`/`34a7624e`, `YL-090` `86adb4c1`/`9dd26ca4`, `YL-043` `3b7d22b2`, `YL-054` `0abbe5c8`, `YL-071` `48fb6958`, `YL-099` `01e022ca`) và mã còn lại chưa thi công (`YL-111`).
- **Tính chất tài liệu:** **Tài liệu kỹ thuật hỗ trợ Gaia nghiệm thu — KHÔNG phải phán quyết đóng/trả mã.** Gaia tự kiểm định độc lập và quyết định trên `BANG-TRANG-THAI.md`.

---

## Phần A — Tổng hợp nhanh theo mức độ khớp SPEC (tại `e03b6cd8`)

### Nhóm 1 — 4 trọng tâm đối chiếu mới nhất (`YL-100`, `YL-153`, `YL-154`, `YL-141` + `YL-140`)

| Mã | Commit trên cây | Mức khớp SPEC | Đã làm đúng trọng tâm | Điểm lệch / thiếu cần Gaia chú ý |
|---|---|---|---|---|
| **`YL-100`** | `7900b579` *(A)* | **~55%** *(xong 100% engine A, **CHƯA nối vào màn hình B**)* | `src/services/mockExamGenerator.ts` (692 dòng) + `yl100MockExam.test.ts` (205 dòng): đủ 16 câu 4×4, lọc `ageContentGate`, lọc đồng âm Pinyin/Kana/IPA, lọc 8 khung EN + 1 khung JA, chống lặp `sourceItemId`, cân bằng nhiễu 3 kênh | **Lệch nghiêm trọng (khớp nối A→B):** `src/screens/MockTestScreen.ts:51-247, 357` **vẫn gọi hàm nội bộ cũ `buildMockExamQuestions()`**, chưa import/gọi `buildMockExamBlueprint()` → mọi bộ lọc tuổi/đồng âm/template của `mockExamGenerator.ts` chưa có hiệu lực runtime! Ngoài ra màn kết quả `:461-484` chưa đánh dấu kỹ năng yếu nhất (`< 75%`) + nút gợi ý ôn đúng kỹ năng yếu |
| **`YL-153`** *(YL-132)* | `05c67759` *(A)* + `dafd69c1` *(B)* | **~80%** *(xong engine + thẻ UI, lệch vị trí tích hợp)* | `freeProductionGrader.ts` (338 dòng) + `recordFreeProductionPass` (`srsEngine.ts`) + `FreeProductionCard.ts:1-193` (đủ `charDiff`, chặn copy ≥ 85%, khoá AI trẻ em) gắn vào `DuoLessonScreen.ts:1435` & `LangLessonScreen.ts:1231` | **Lệch vị trí & ràng buộc SPEC (`SPEC-VONG-HOC.md` Mục 2.1):** `FreeProductionCard` mới gắn làm **thẻ tuỳ chọn ở màn tổng kết sau khi kết thúc bài** cho `lessonWords[0]`, chưa phải dạng câu hỏi `'free-production'` trong vòng câu hỏi chính và chưa nối cổng qua `GrammarSpotlight` (`productionPromptVi` của `YL-152`) |
| **`YL-154`** *(YL-132)* | `dafd69c1` *(B)* | **~40% toàn mã** *(~75% mục `(a)`, 0% mục `(b)/(c)/(d)`)* | `ListeningCycle4Step.ts:1-358` cài đủ 4 bước (`blind → dictation → diff → replay`) + `diffHanziByChar` ZH / LCS EN-JA + ngoại lệ `deafAssistMode`; `RadioScreen.ts` & `LangRadioScreen.ts` đã khoá transcript trước lượt nghe mù đầu tiên + stepper 4 bước | **Lệch ở `(a)` & thiếu `(b)/(c)/(d)`:** (1) `DuoLessonScreen.ts:2100, 2270` & `LangLessonScreen` chỉ gắn thanh stepper + nút `Nghe lại 1,0×` tuỳ chọn, **chưa gọi `mountListeningCycle4Step`**, chưa kích hoạt 28 bài `dictation` (`YL-035`), không khoá nút `Tiếp tục` chờ `replayCompleted`; (2) `ListeningCycle4Step.ts:30-34` cho phép `canRevealListeningTranscript` mở ngay khi `blindListenCount >= 1` (trước bước 2 trên Radio); (3) **0% code** cho Extensive Listening ≥ 95%, Retention Check 14 ngày `(b)`, Shadowing Waveform `(c)`, 2 drill L1 EN/JA `(d)` |
| **`YL-141`** *(route `#/privacy`)* | `e88b14e5` *(B)* + `a21a2dcc` *(A)* + `867f4cf9` *(B)* | **~92%** *(đủ route & UI, lệch 1 đường nối lưu DB)* | `router.ts:138-141` mở `#/privacy` công khai 0 redirect onboarding; `PrivacyScreen.ts:1-129` đủ 6/6 mục NĐ 13 + mục 7 COPPA; `AuthModal.ts:101, 162-218, 306-454` khoá cứng checkbox `checked=false` cho cả 3 tab; gắn đủ link `#/privacy` ở 4/4 màn; `a21a2dcc` mở sẵn schema `SettingsRecord` + LWW merge + `purgeAllRecordedBuffers` | **Lệch khớp nối A↔B:** `src/services/privacyConsent.ts:32-45` (`recordPrivacyConsent`) hiện **CHỈ ghi vào `localStorage` (`yubao-privacy-consent-v1`)**, **KHÔNG ghi `privacyPolicyVersion` & `privacyConsentAt` vào `SettingsRecord` (`db.ts`)** dù Tab A (`a21a2dcc`) đã chuẩn bị sẵn 2 trường này để đồng bộ `backup_v3`! Ngoài ra `PRIVACY_CONTACT_EMAIL = 'privacy@yubao.online'` (`:18`) cần user xác nhận hộp thư thật |
| **`YL-140`** *(COPPA)* | `3af24447` *(B)* + `a21a2dcc` *(A)* | **~98%** *(đủ cả 2 tầng A + B)* | `childComplianceGuard.ts`, `ParentGateModal` chặn trước `AuthModal` cho `4-6`/`7-11` (`AppShell`, `ProfileScreen`), khối song ngữ `[data-privacy-sec="coppa-summary"]` (`PrivacyScreen.ts:108-123`), `ageBandPolicy.ts:68-132` khoá cứng `allowAnonymousTelemetry: false` & `allowLiveAiConversation: false`, bộ test 262 dòng | **Lưu ý nhỏ:** tương tự `YL-141`, email liên hệ phụ huynh `privacy@yubao.online` cần hộp thư thật trước khi nộp store quốc tế |

### Nhóm 2 — Cập nhật các mã SPEC đã đối chiếu ở bản `23376c15` & mã mới hạ cánh

| Mã | Trạng thái cập nhật tại `e03b6cd8` | Tiến triển so với bản đối chiếu `23376c15` | Điểm còn hở (nếu có) |
|---|---|---|---|
| **`YL-046`** | `94232ed4` *(C)* + `11878890` *(A)* → **~100% khớp SPEC** | **Đã vá xong điểm thiếu ở `23376c15`:** Tab A đã nối `zhTone3Catalog.json` vào `duoSessionGenerator.ts` + viết `yl046Tone3Filter.test.ts` (151 dòng). | 0 điểm lệch rõ; chờ Gaia chạy test chốt. |
| **`YL-048`** | `8f567e54` *(C)* → **~95%** | Chưa có commit bump cache từ Tab K. | **Vẫn còn thiếu:** `SW_AUDIO_CACHE_NAME` tại `src/config/releaseVersion.ts:11` & `public/sw.js:3` vẫn là `'yubao-lang-audio-v3'` (cần nâng lên `'yubao-lang-audio-v4'`). |
| **`YL-064`** | `a8df99c2` *(B)* → **~95%** | Giữ nguyên từ bản `23376c15`. | **Lệch nhỏ giữ nguyên:** `LangLessonScreen.ts` vẫn có `0` dòng xử lý `[data-audio-autoplay-prompt]` cho `'autoplay-blocked'`. |
| **`YL-078`** | `76bb92b0` *(B)* + `ceadee60` *(A)* → **~100% khớp SPEC** | **Đã vá xong 2 điểm thiếu ở `23376c15`:** Tab A đã bổ sung `clearSessionDraft()` trong `clearAllLocalLearningDataUnlocked`, cờ pending offline sync + listener `online` (`yl078OfflineSyncAndReset.test.ts`, 178 dòng). | 0 điểm lệch lớn; chờ Gaia chốt. |
| **`YL-096`** | `4081c26d` *(A)* + `64b9578d` *(B)* + `a21a2dcc` *(A)* → **~98% khớp SPEC** | **Đã vá xong điểm thiếu lớn nhất ở `23376c15`:** Tab B đã dựng `src/components/DeleteAccountModal.ts` (ParentGate + JSON backup + nhập `XOA` + re-auth) gắn vào `ForParentsScreen` & `ProfileScreen`; Tab A (`a21a2dcc`) đã bổ sung `purgeAllRecordedBuffers()`. | Giữ lưu ý cạnh nhỏ `authService.ts:1292-1304` (tombstone khi `requires-recent-login`). |
| **`YL-135`** | `b439cf47` *(B)* + `a21a2dcc` *(A)* → **~99% khớp SPEC** | **Đã vá điểm thiếu Tab A:** `authService.ts:800` đã gọi tường minh `purgeAllRecordedBuffers()`. | Chỉ còn lưu ý rất nhỏ: `main.ts` chưa gọi `registerVoiceCloudPolicyGuard` toàn cục (3/3 màn hình hiện tại đã truyền `voiceCloudPolicy` trực tiếp). |
| **`YL-039`, `YL-042`, `YL-084`, `YL-090`, `YL-043`, `YL-054`, `YL-071`, `YL-099`** | **Đã hạ cánh đồng loạt trên cây** (`56335320`, `a893e081`, `d04ce6b7`/`ae7e1daa`/`34a7624e`, `86adb4c1`/`9dd26ca4`, `3b7d22b2`, `0abbe5c8`, `48fb6958`, `01e022ca`) | Chuyển từ `CHƯA LÀM` sang đã có code + unit tests trên cây local. | Lưu ý riêng cho `YL-042` & metadata: `MockTestScreen`/`ProfileScreen`/`LearningPathScreen` đã gỡ badge chứng chỉ giả, **NHƯNG `index.html:12,17` & `public/manifest.webmanifest:4` vẫn còn `"chuẩn Duolingo"` và `"HSK 1–4 / A1–B2 / N5–N3"`** (cần sửa trước khi nộp store). |
| **`YL-111`** *(DT2-020)* | **`CHƯA LÀM`** | Chưa có commit thi công trên cây. | Thiếu 4 file WOFF2 subset SC+JP, `--ac-font-ja`, `lang="zh-Hans"`/`"ja"`, và cổng `npm run qa:fonts`. |

---

## Phần B — Chi tiết đối chiếu cho 4 trọng tâm mới nhất (trích dẫn `file:dòng`)

### 1. `YL-100` — Chuẩn hoá bộ sinh đề kiểm tra nội bộ (`SPEC-YL-100-DE-THI-THU-NOI-BO.md`)

- **Commit trên cây:** `7900b579` (`A`, `src/services/mockExamGenerator.ts` + `src/services/yl100MockExam.test.ts`).
- **Đã làm đúng SPEC (100% phần Tab A):**
  1. `src/services/mockExamGenerator.ts:26-76`: định nghĩa đủ `MockSection`, `MockExamQuestion`, `MockExamBlueprint` (`scopeLabelVi`, `disclaimerVi`, `durationSec: 480`, `uniqueSourceCount`), hằng `MOCK_EXAM_DISCLAIMER_VI` bám sát nguyên văn SPEC.
  2. `src/services/mockExamGenerator.ts:81-97`: `TEMPLATE_SENTENCE_PATTERNS` khớp đủ **8 khung EN** (`DT2-036`) + khung **JA `会話で「.+」をよく使います`** (`DT2-043`).
  3. `src/services/mockExamGenerator.ts:109-249`: lọc độ tuổi qua `filterZhWordsForAgeBand` / `filterLangWordsForAgeBand` / `evaluateTextAgeGate` (`DT2-004`), chặn đồng âm `normalizeExactPinyinKey` (ZH) + `reading` (JA) + `phonetic` (EN), chống lặp `usedWordIds`, tích hợp thêm cân bằng nhiễu 3 kênh `computeDistractorBalanceScore` (`YL-099`).
  4. `src/services/yl100MockExam.test.ts` (205 dòng): phủ kiểm thử ma trận 3 ngôn ngữ × 4 chặng = 12 đề.
- **LỆCH / THIẾU SO VỚI SPEC (phần nối UI Tab B chưa thực hiện):**
  1. **LỆCH CHÍNH — `MockTestScreen.ts` chưa hề gọi `mockExamGenerator.ts`:**
     - `src/screens/MockTestScreen.ts:1-36`: **0 dòng import `buildMockExamBlueprint`**.
     - `src/screens/MockTestScreen.ts:51-247, 357`: `startExam()` vẫn gọi hàm nội bộ cũ `buildMockExamQuestions(lang, stage, examLoadErrors)`:
       - `:59-73`: nạp thẳng toàn bộ `words` không truyền `settings.ageBand` qua `ageContentGate` → hồ sơ `7-11` chạy thực tế trên màn Thi thử vẫn có thể bốc trúng từ người lớn!
       - `:91-102`: phần Nghe hiểu ZH dùng `pickUniqueDist((x) => x.meaningVi...)` **chưa chặn đồng âm Pinyin**.
       - `:217-219`: phần Đọc hiểu EN/JA vẫn dùng bộ lọc cũ chỉ 3 chuỗi EN (lọt 5 khung EN + khung `会話で` JA) và không chống lặp từ giữa 4 phần.
  2. **THIẾU NHẸ — Màn hình kết quả thiếu gợi ý ôn kỹ năng yếu nhất (`SPEC-YL-100` Mục 2.2.2):**
     - `src/screens/MockTestScreen.ts:461-484`: đã có `[data-mt-disclaimer]` (`:405, :457`), nhãn `Chặng 1..4` (`:409-417`) và bỏ `"ĐẠT CHỨNG NHẬN"` (`:452`, do Tab B làm ở `YL-042` `a893e081`), **NHƯNG** chỉ in 4 thanh tiến độ phần thi + 3 nút cố định (`Làm đề mới`, `Xem Hồ sơ Tiến độ 3 Lớp`, `Về Lộ trình`), **chưa đánh dấu kỹ năng yếu nhất (`< 75%`) và chưa có nút dẫn thẳng sang màn luyện đúng kỹ năng đó** (Radio cho Nghe hiểu / `#/review` cho Từ vựng…).
  3. **Ghi chú nhỏ:** Comment đầu tệp `MockTestScreen.ts:2` vẫn ghi *"Phòng Thi Thử Chứng Chỉ Tính Giờ — HSK 1–4 · CEFR A1–B2 · JLPT N5–N3"* (không hiện ra UI nhưng nên dọn khi nối `buildMockExamBlueprint`).

---

### 2. `YL-153` & `YL-154` — Tự tạo câu & Vòng nghe chuẩn 4 bước (`SPEC-VONG-HOC.md`)

- **Commit trên cây:** `05c67759` *(Tab A — `YL-153` engine)* + `dafd69c1` *(Tab B — `YL-132` UI `FreeProductionCard` + `ListeningCycle4Step`)*.

#### 2.1 Đối chiếu `YL-153` (Tự tạo câu — Free Production)
- **Đã làm đúng SPEC:**
  1. `src/services/freeProductionGrader.ts` (338 dòng) + `src/services/srsEngine.ts` (`recordFreeProductionPass`, mốc mastered 5 lớp): đủ chấm 2 tầng, chặn `aiGuardrail`, chặn copy ≥ 85% (`copied-example`), `diffHanziByChar` ZH, tự khoá nhánh AI với hồ sơ trẻ em (`isChildAgeBand`).
  2. `src/components/FreeProductionCard.ts:1-193`: render ô nhập tối đa 180 ký tự (`:116`), đếm ký tự (`:122`), nối thẳng `gradeFreeProduction()` (`:159`), cộng `recordFreeProductionPass(opts.itemIdForSrs, 'vocab')` khi đạt (`:170`), vẽ `renderCharDiffHtml` (`:76-97`), gắn vào `DuoLessonScreen.ts:1369, 1435` và `LangLessonScreen.ts:1231`.
- **LỆCH / THIẾU SO VỚI `SPEC-VONG-HOC.md` Mục 2.1 & Bảng 6:**
  1. **LỆCH VỊ TRÍ & BẮT BUỘC TRONG LUỒNG BÀI HỌC:**
     - SPEC Mục 2.1 & Bảng 6 bước 2 yêu cầu thêm **loại câu hỏi `'free-production'`** vào vòng câu hỏi của `DuoLessonScreen` / `LangLessonScreen` (và nối cổng qua bài của `GrammarSpotlight` với `productionPromptVi` của `YL-152`).
     - Code hiện tại (`DuoLessonScreen.ts:1368-1445`, `LangLessonScreen.ts:1220-1240`) chỉ gắn `FreeProductionCard` vào **màn tổng kết cuối bài (`summary`) như một thẻ làm thêm tuỳ chọn** cho đúng 1 từ `lessonWords[0]`: người học không bị yêu cầu tự tạo câu để qua bài, `duoSessionGenerator.ts` chưa có loại câu `'free-production'`, và chưa truyền `grammarId` / `grammarMustMatchRe`.

#### 2.2 Đối chiếu `YL-154` (Vòng nghe chuẩn 4 bước & 3 hạng mục mở rộng)
- **Đã làm đúng SPEC (Hạng mục `(a)` lõi):**
  1. `src/components/ListeningCycle4Step.ts:1-358`: component độc lập `mountListeningCycle4Step` cài đủ 4 bước (`blind → dictation → diff → replay`), ẩn 100% transcript ở Bước 1–2 (`:233, 276-278`), hỗ trợ ngoại lệ trợ năng nghe kém `deafAssistMode` (`YL-130`), cài đủ `computeListeningDiff` dùng `diffHanziByChar` (ZH, `:96-109`) và LCS theo từ/ký tự (EN/JA, `:111-155`), tô 3 màu đúng/sai/bỏ sót (`:157-173`), và khoá nút `Hoàn thành vòng nghe →` cho tới khi `replayCompleted === true` (`:287`).
  2. `src/screens/RadioScreen.ts:288-375` & `src/screens/LangRadioScreen.ts:210`: đã gắn `renderListeningCycleStepperHtml`, khoá nút mở transcript khi chưa nghe xong 1 lượt mù đầu tiên (`disabled` + guard click `:372`), thêm nút `Bước 4: Nghe lại 1,0×`.
- **LỆCH / THIẾU SO VỚI `SPEC-VONG-HOC.md` Mục 3:**
  1. **LỆCH TÍCH HỢP TRÊN MÀN BÀI HỌC (`DuoLessonScreen.ts:2100-2108, 2268-2272` & `LangLessonScreen.ts`):**
     - Chỉ render thanh stepper tĩnh `renderListeningCycleStepperHtml` (nhảy thẳng `blind → replay` theo `feedback`) và 1 nút `Nghe lại 1,0×` tuỳ chọn ở thanh feedback — **KHÔNG gọi `mountListeningCycle4Step`**, **KHÔNG khoá nút `Tiếp tục` chờ `replayCompleted`**, và **chưa kích hoạt 28 bài tập `dictation` trong `content/stage-{1..4}/lessons.json` (`YL-035`)** (quét `DuoLessonScreen.ts` & `LangLessonScreen.ts` có `0` lời gọi `mountListeningCycle4Step` hay render `dictation`).
  2. **LỆCH ĐIỀU KIỆN `canRevealListeningTranscript` (`ListeningCycle4Step.ts:30-34`):**
     - Hàm trả `true` ngay khi `state.blindListenCount >= 1` (sau Bước 1, chưa cần qua Bước 2 phản hồi/dictation). Trong `mountListeningCycle4Step` (`:233`) không bị ảnh hưởng vì dùng biểu thức riêng `step === 'diff' || step === 'replay'`, nhưng trên `RadioScreen.ts` / `LangRadioScreen.ts` điều này cho phép mở transcript ngay sau Bước 1 (hợp lý với Radio nghe tự do nếu Gaia chốt, nhưng khác thứ tự 4 bước chuẩn của SPEC).
  3. **LỆCH NHẸ TRẠNG THÁI BƯỚC 3 (`ListeningCycle4Step.ts:327-332`):**
     - Khi bấm `Nộp & Mở bản chép lời đối chiếu`, code gán thẳng `state.step = 'replay'` nên pill `3. Đối chiếu` trên stepper lập tức chuyển thành `done ✓` thay vì `active` (dù khối diff Bước 3 vẫn hiện ở `:268-275`).
  4. **THIẾU TOÀN BỘ PHẦN MỞ RỘNG CỦA `YL-154` (chưa thi công trên cây):**
     - **Extensive Listening ≥ 95% (`SPEC-VONG-HOC.md` Mục 3.1):** chưa tính `knownCoveragePct` hay gắn huy hiệu trên `StoriesScreen`/`RadioScreen`/`LangStoriesScreen`/`LangRadioScreen`.
     - **Hạng mục `(b)` Retention Check 14 ngày (Mục 3.2):** chưa có `unitCompletedAt`, `retentionCheckDone`, `delayedRetentionPct`.
     - **Hạng mục `(c)` Shadowing Overlay Waveform (Mục 3.3):** chưa có `scripts/extract-waveform-peaks.mjs` và `src/components/ShadowingWaveformOverlay.ts` *(phụ thuộc cứng `YL-012`)*.
     - **Hạng mục `(d)` 2 drill L1 người Việt (Mục 3.4):** chưa có `src/services/enFinalConsonantDrill.ts` (972 từ EN) và `src/services/jaDurationDrill.ts` (67 trường âm + 71 `っ` JA).
     - *(Ghi chú phạm vi: commit `dafd69c1` gắn nhãn `YL-132` — nếu Gaia chỉ xét đóng `YL-132` thì phần UI thẻ đã có; còn đóng trọn **`YL-154`** thì mới đạt ~40% vì thiếu 28 bài `dictation`, Extensive Listening và 3 mục `(b)/(c)/(d)`.)*

---

### 3. `YL-141` — Route Chính sách riêng tư (`#/privacy`) & Tuân thủ Nghị định 13 (`SPEC-YL-141-NGHI-DINH-13.md`)

- **Commit trên cây:** `e88b14e5` *(Tab B)* + `a21a2dcc` *(Tab A)* + `867f4cf9` *(Tab B fix strict tsc + domChaos)* + `3af24447` *(Tab B bổ sung mục COPPA `YL-140`)*.
- **Đã làm đúng SPEC (~92%):**
  1. **Route công khai 0 redirect (`src/router.ts:138-141`):** nhánh `else if (parts[0] === 'privacy')` nằm ngang cấp `for-parents`, tách khỏi nhánh `parts.length === 0` (`:110-121`) nên mở `#/privacy` khi `needsOnboarding === true` và `auth.kind === 'guest'` sẽ render thẳng `PrivacyScreen` không redirect.
  2. **Đủ 6/6 mục NĐ 13 + mục 7 song ngữ COPPA (`src/screens/PrivacyScreen.ts:45-123`):** đủ đủ 6 thuộc tính `[data-privacy-sec="controller"]`, `collected-data`, `voice-lifecycle`, `cross-border`, `children`, `rights`, phiên bản `2026-12-v1` (`:26`), cộng `[data-privacy-sec="coppa-summary"]` (`:108-123`).
  3. **Bất biến chống tick sẵn Điều 11 (`src/components/AuthModal.ts:101, 162-218, 296-454`):** `let consentChecked = false;` khởi tạo mỗi lần mở modal; 3 nút gửi (`[data-auth-google]`, `[data-send-sms]`/`[data-verify-sms]`/`[data-resend-sms]`, `[data-em-submit]`) vừa có `disabled` khi `!consentChecked`, vừa có guard chặn runtime trong click handler trả `CONSENT_REQUIRED_MSG` với 0 lời gọi Firebase Auth; riêng `[data-em-reset]` (`:215, 456`) vẫn hoạt động đúng SPEC.
  4. **Đủ 4/4 liên kết công khai tới `#/privacy`:** `AuthModal.ts:164`, `OnboardingScreen.ts:407`, `ForParentsScreen.ts:40`, `ProfileScreen.ts:400`.
  5. **Schema & cleanup phía Tab A (`a21a2dcc`):** `db.ts:96-97, 119-122` đã thêm `privacyPolicyVersion`/`privacyConsentAt` vào `SettingsRecord`; `srsEngine.ts` thêm vào `TRACKED_SETTINGS_FIELDS`; `securityGuard.ts:448-455` thêm validate/sanitize; `authService.ts:461-462, 800` thêm vào `MERGEABLE_SETTINGS_FIELDS` và gọi `purgeAllRecordedBuffers()`.
- **LỆCH / THIẾU SO VỚI SPEC:**
  1. **LỆCH KHỚP NỐI QUAN TRỌNG — `recordPrivacyConsent()` chưa ghi vào `SettingsRecord` (`src/services/privacyConsent.ts:32-45`):**
     - `SPEC-YL-141` Mục 2.1.2 & Tiêu chí #2 yêu cầu: *"lưu cả `localStorage` thiết bị **và `SettingsRecord`** (`privacyPolicyVersion` & `privacyConsentAt`)"* để bằng chứng đồng ý đi theo tài khoản khi đồng bộ đám mây `backup_v3`.
     - Thực tế hiện tại: `privacyConsent.ts:32-45` (Tab B viết trước lúc Tab A mở schema) **CHỈ gọi `safeStorageSetItem(PRIVACY_CONSENT_STORAGE_KEY, ...)` vào `localStorage`**, **0 lời gọi `updateSettings({ privacyPolicyVersion, privacyConsentAt })`**! Cả `AuthModal.ts:318, 403, 442` lẫn `authService.ts` đều không ghi 2 trường này vào IndexedDB `SettingsRecord`. Hệ quả: 2 trường mà Tab A vừa thêm ở `a21a2dcc` (`db.ts:119-122`, `authService.ts:461-462`, `securityGuard.ts:448-455`) đang **trống (`undefined`) 100% ở runtime**, bằng chứng đồng ý không được đồng bộ lên `backup_v3` và sẽ mất khi đổi thiết bị hoặc Safari dọn `localStorage`!
  2. **CHƯA XÁC MINH NGOÀI CODE — Hộp thư đầu mối (`src/services/privacyConsent.ts:18`):**
     - `PRIVACY_CONTACT_EMAIL = 'privacy@yubao.online'` đã gom về 1 hằng số đúng SPEC, nhưng cần user xác nhận đã cấu hình hộp thư/chuyển tiếp thật hoạt động trước khi phát hành rộng (tránh email bounce khi phụ huynh hoặc Store liên hệ).
  3. **Lưu ý bổ sung cho nộp Store (ngoài SPEC web):**
     - Route `#/privacy` là hash SPA (đủ cho `SPEC-YL-141` trên web); tuy nhiên khi điền ô *Privacy Policy URL* của Apple App Store / Google Play Console, crawler kiểm duyệt tự động thường không chạy JS hash route → cần kèm 1 bản HTML tĩnh song song tại `public/privacy/index.html` (`https://yubao.online/privacy`) có nội dung đồng bộ 1-1 với `PrivacyScreen.ts`.

---

### 4. Tóm tắt 4 điểm cần ưu tiên vá ngay trước khi Gaia chốt đóng trọn cụm

| Ưu tiên | Mã | File:Dòng cần vá | Mô tả ngắn gọn | Tab đề xuất |
|---|---|---|---|---|
| **1 (Cao)** | `YL-100` | `src/screens/MockTestScreen.ts:51-247, 357, 461-484` | Thay `buildMockExamQuestions()` bằng `buildMockExamBlueprint()` từ `mockExamGenerator.ts` (truyền `settings.ageBand`) + thêm gợi ý luyện kỹ năng yếu nhất (`< 75%`) trên màn kết quả | **Tab B** |
| **2 (Cao)** | `YL-141` | `src/services/privacyConsent.ts:32-45` | Bổ sung gọi `updateSettings({ privacyPolicyVersion: record.policyVersion, privacyConsentAt: record.consentedAt })` để nối khít vào schema `a21a2dcc` của Tab A | **Tab B** *(hoặc Tab A)* |
| **3 (Cao)** | `YL-048` | `src/config/releaseVersion.ts:11`, `public/sw.js:3` | Nâng `SW_AUDIO_CACHE_NAME` từ `'yubao-lang-audio-v3'` lên `'yubao-lang-audio-v4'` để người dùng cũ xả cache 496 MP3 trước sửa | **Tab K** |
| **4 (Trung bình)** | `YL-153` / `YL-154` | `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `duoSessionGenerator.ts` | Đưa `'free-production'` thành bước trong bài (không chỉ thẻ phụ ở summary) + kích hoạt `mountListeningCycle4Step` cho 28 bài `dictation` (`YL-035`) và lên kế hoạch tiếp phần `(b)/(c)/(d)` của `YL-154` | **Tab A + Tab B** |
