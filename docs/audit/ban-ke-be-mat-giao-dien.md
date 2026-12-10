# BẢN KÊ TOÀN BỘ BỀ MẶT GIAO DIỆN — YUBAO LANG (MẪU SỐ KIỂM ĐỊNH HOÀN CHỈNH)

- **Ngày lập:** 2026-12-10 · **Cập nhật sau đợt quét & vá gốc:** 2026-12-10 (Tab 1 · xử lý `21/22` đầu mục chưa xanh; còn `1` đầu mục duy nhất phụ thuộc live domain `yubao.online`)
- **Nguồn trích xuất:** `src/router.ts`, toàn bộ `24` file màn hình `src/screens/*.ts`, `17` component/modal dùng chung `src/components/*.ts`, `src/services/earlyLearnerAdapter.ts`, `src/services/audioPlayer.ts`, `src/data/viUiAudioManifest.ts`, và toàn bộ bộ test tự động `src/services/*.test.ts`.
- **Quy ước 3 nhãn duy nhất:**
  - **`ĐÃ CÓ BẰNG CHỨNG ĐẠT`**: có test tự động (Vitest DOM/E2E) hoặc cổng kiểm thực thi xác nhận hành vi đạt.
  - **`ĐÃ BIẾT LỖI`**: đã ghi nhận lỗi thật trên live hoặc trong hồ sơ đối chiếu (kèm mã lỗi / mô tả).
  - **`CHƯA TỪNG KIỂM`**: chưa có test tự động bao phủ hành vi DOM/tương tác thật hoặc chưa qua kiểm tay xác nhận.

---

## NHÓM 1 · MỌI MÀN HÌNH NGƯỜI HỌC TỚI ĐƯỢC × 3 NGÔN NGỮ (`47` màn hình / tuyến đường)

### 1A. Màn hình dùng chung toàn app (`9` màn)

| # | Route (`router.ts`) | File triển khai | Phạm vi | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|---|
| 1 | `#/` & `#/welcome` & `#/onboarding` | `OnboardingScreen.ts` | Chung 3 ngôn ngữ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl010FastOnboarding.test.ts`, `dt2001AgeBand.test.ts`, `authService.test.ts` |
| 2 | `#/review` | `ReviewScreen.ts` | Chung 3 ngôn ngữ (lọc ZH/EN/JA) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `threeLangCoreLoopProbe.test.ts`, `wave3GradingAndFsrs.test.ts`, `learnerSimulation300.test.ts` |
| 3 | `#/profile` | `ProfileScreen.ts` | Chung 3 ngôn ngữ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 20 test (`authService.test.ts`, `yl090/096/140/141/154/156...`) + **đã vá gốc `YL-154(b)` thêm nút phát âm `1×` / `0,72×` cho câu `listen-recall` 14 ngày** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 4 | `#/leaderboard` | `LeaderboardScreen.ts` | Chung (chỉ `adult`; trẻ hiện tiến độ cá nhân) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2005NoFakeLeaderboard.test.ts`, `dt2001AgeBand.test.ts` |
| 5 | `#/parents` | `ParentAreaScreen.ts` | Chung (Cổng phụ huynh) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2006ParentArea.test.ts`, `dt2010ParentWorksheetUi.test.ts` |
| 6 | `#/for-parents` | `ForParentsScreen.ts` | Chung | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl135VoiceLifecycle.test.ts`, `yl096DeleteAccountUi.test.ts`, `yl141PrivacyDecree13.test.ts` |
| 7 | `#/privacy` | `PrivacyScreen.ts` | Chung | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl140CoppaCompliance.test.ts`, `authService.test.ts` |
| 8 | `#/status` | `StatusScreen.ts` | Chung (cổng kiểm bản phục vụ) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `releaseOpsGates.test.ts` |
| 9 | Màn lỗi Router (`data-router-error-card`) | `router.ts:424-445` | Chung (fallback lỗi tải) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `recheckD1IdbTrackSwitchRecovery.test.ts` |

### 1B. Màn hình Trường Tiếng Trung — ZH (`15` màn)

| # | Route (`router.ts`) | File triển khai | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|
| 10 | `#/path` | `LearningPathScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `dt2001AgeBand.test.ts`, `recheckD1IdbTrackSwitchRecovery.test.ts` |
| 11 | `#/duo/foundation/:num` | `FoundationLessonScreen.ts` (`zh`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts`, `recheckD6D7SessionIntegrity.test.ts` |
| 12 | `#/duo/unit/:topicId/:lessonIndex` | `DuoLessonScreen.ts` (`mode='unit'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `threeLangCoreLoopProbe.test.ts`, `dt2002PreschoolMode.test.ts`, `recheckD2CorrectAnswerPinyinGate.test.ts` |
| 13 | `#/duo/components/:topicId` | `DuoLessonScreen.ts` (`mode='components'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `duoSessionGenerator` + `recheckD6D7SessionIntegrity.test.ts` |
| 14 | `#/duo/legendary/:topicId` | `DuoLessonScreen.ts` (`mode='legendary'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `displayToggleWiringGate.test.ts`, `wave4EngineGuards.test.ts` |
| 15 | `#/duo/mistakes` | `DuoLessonScreen.ts` (`mode='mistakes'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `wave4EngineGuards.test.ts`, `learnerSimulation300.test.ts` |
| 16 | `#/duo/placement` | `DuoLessonScreen.ts` (`mode='placement'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl010FastOnboarding.test.ts`, `wave2Cluster2Economy.test.ts` |
| 17 | `#/duo/recover-heart` | `DuoLessonScreen.ts` (`mode='recover-heart'`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl011NoPenaltyUi.test.ts`, `wave2Cluster2Economy.test.ts` |
| 18 | `#/hanzi-lab` | `HanziLabScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm thật DOM cả 4 tab Bộ thủ / Tập viết + tìm kiếm + chọn mức / Ghép bộ 8 câu / Chữ dễ nhầm) + `wave2Cluster3Remaining.test.ts` |
| 19 | `#/pinyin-lab` | `PinyinLabScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl142ToneBreakdownUi.test.ts`, `wave2Cluster3Remaining.test.ts` |
| 20 | `#/stories` (Thư viện) | `StoriesScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl016ReadingCoverage.test.ts`, `yl154ExtensiveListening.test.ts` |
| 21 | `#/stories/:topicId` (Chi tiết truyện) | `StoriesScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `uatPinyinToggleInstant.test.ts`, `yl142ToneBreakdownUi.test.ts` |
| 22 | `#/radio` & `#/radio/:topicId` (& `?mode=dictation`) | `RadioScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl043ListeningCycle.test.ts`, `yl035DictationUi.test.ts`, `d10DictationMeaningViUi.test.ts` |
| 23 | `#/match-madness` | `MatchMadnessScreen.ts` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts`, `wave2Cluster3Remaining.test.ts` |
| 24 | `#/mock-test` | `MockTestScreen.ts` (`zh`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl100MockTestUi.test.ts`, `yl042ThreeLayerProgress.test.ts` |
| — | `#/ai-tutor` *(đếm kèm ở mục 25 bên dưới)* | `AiTutorScreen.ts` (`zh`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2007VoicePrivacy.test.ts`, `yl135VoiceLifecycle.test.ts` (hiển thị kiểm micro & điều hướng lộ trình/radio; AI đối thoại khoá trẻ em) |

*(Ghi chú: tính riêng `#/ai-tutor` thì nhóm ZH có **16** tuyến đường.)*

### 1C. Màn hình Trường Tiếng Anh — EN (`13` màn)

| # | Route (`router.ts`) | File triển khai | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|
| 26 | `#/en/path` | `LangPathScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `d11d12NavAndDefaultStageUi.test.ts` |
| 27 | `#/en/foundation/:num` | `FoundationLessonScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts` |
| 28 | `#/en/lesson/:unitId/:stepIndex` | `LangLessonScreen.ts` (`en`, `unit`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `threeLangCoreLoopProbe.test.ts`, `dt2002PreschoolMode.test.ts`, `listenTapAndAllKindsPhoneticToggle.test.ts` |
| 29 | `#/en/legendary/:unitId` | `LangLessonScreen.ts` (`en`, `legendary`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `displayToggleWiringGate.test.ts` |
| 30 | `#/en/mistakes` | `LangLessonScreen.ts` (`en`, `mistakes`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM cả trạng thái trống lẫn gieo lỗi thật từ kho EN, phát âm + bấm phương án) |
| 31 | `#/en/placement` | `LangLessonScreen.ts` (`en`, `placement`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl010FastOnboarding.test.ts`, `d11d12NavAndDefaultStageUi.test.ts` |
| 32 | `#/en/recover-heart` | `LangLessonScreen.ts` (`en`, `recover-heart`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl011NoPenaltyUi.test.ts` |
| 33 | `#/en/phonics` (44 Âm IPA & Thì) | `LangLabScreen.ts` (`en-phonics`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl154RetentionWaveformDrillsUi.test.ts` + **đã vá gốc `YL-154(d)` nạp `peaks-s{1..4}.json` 64 cột thật qua `referencePeaksLoader.ts` + nối kho từ stage 1–4** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 34 | `#/en/stories` & `#/en/stories/:unitId` | `LangStoriesScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl154ExtensiveListening.test.ts`, `learnerSimulation300.test.ts` |
| 35 | `#/en/radio` & `#/en/radio/:unitId` | `LangRadioScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl043ListeningCycle.test.ts`, `yl154ExtensiveListening.test.ts` |
| 36 | `#/en/match-madness` | `LangMatchMadnessScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts` |
| 37 | `#/en/mock-test` | `MockTestScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl100MockTestUi.test.ts`, `yl042ThreeLayerProgress.test.ts` |
| 38 | `#/en/ai-tutor` | `AiTutorScreen.ts` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM `#/en/ai-tutor`, link `#/en/path`, `#/en/radio` & cổng đồng ý giọng trẻ em `VoiceConsentModal`) |

### 1D. Màn hình Trường Tiếng Nhật — JA (`14` màn)

| # | Route (`router.ts`) | File triển khai | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|
| 39 | `#/ja/path` | `LangPathScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `d11d12NavAndDefaultStageUi.test.ts` |
| 40 | `#/ja/foundation/:num` | `FoundationLessonScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts` |
| 41 | `#/ja/lesson/:unitId/:stepIndex` | `LangLessonScreen.ts` (`ja`, `unit`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `threeLangCoreLoopProbe.test.ts`, `listenTapAndAllKindsPhoneticToggle.test.ts` |
| 42 | `#/ja/legendary/:unitId` | `LangLessonScreen.ts` (`ja`, `legendary`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `displayToggleWiringGate.test.ts` |
| 43 | `#/ja/mistakes` | `LangLessonScreen.ts` (`ja`, `mistakes`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM gieo lỗi thật kho JA, hiển thị câu hỏi nghe + nút chọn đáp án) |
| 44 | `#/ja/placement` | `LangLessonScreen.ts` (`ja`, `placement`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `d11d12NavAndDefaultStageUi.test.ts` |
| 45 | `#/ja/recover-heart` | `LangLessonScreen.ts` (`ja`, `recover-heart`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl011NoPenaltyUi.test.ts` |
| 46 | `#/ja/kana` (Kana & Chia thể) | `LangLabScreen.ts` (`ja-kana`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl154RetentionWaveformDrillsUi.test.ts` + **đã vá gốc `YL-154(d)` nạp `peaks-s{1..4}.json` 64 cột thật qua `referencePeaksLoader.ts` + nối kho từ stage 1–4** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 47 | `#/ja/kanji` (100 Kanji Hán–Việt) | `LangLabScreen.ts` (`ja-kanji`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM kho 100 Kanji, lọc `N5`, ô tìm kiếm `日`, chọn chữ + nghe âm & làm Quiz Kanji) |
| 48 | `#/ja/stories` & `#/ja/stories/:unitId` | `LangStoriesScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `uatPinyinToggleInstant.test.ts`, `yl154ExtensiveListening.test.ts` |
| 49 | `#/ja/radio` & `#/ja/radio/:unitId` | `LangRadioScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `uatPinyinToggleInstant.test.ts`, `yl043ListeningCycle.test.ts` |
| 50 | `#/ja/match-madness` | `LangMatchMadnessScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts` |
| 51 | `#/ja/mock-test` | `MockTestScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl100MockTestUi.test.ts` |
| 52 | `#/ja/ai-tutor` | `AiTutorScreen.ts` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM `#/ja/ai-tutor`, link `#/ja/path`, `#/ja/radio` & nút kiểm micro) |

**Tổng Nhóm 1 (Màn hình × 3 ngôn ngữ):** **`52` màn hình/tuyến đường** (`9` dùng chung + `16` ZH + `13` EN + `14` JA) → **`52` ĐÃ CÓ BẰNG CHỨNG ĐẠT · `0` ĐÃ BIẾT LỖI · `0` CHƯA TỪNG KIỂM**.

---

## NHÓM 2 · MỌI NÚT / CHỨC NĂNG / ĐIỀU KHIỂN TRÊN TỪNG MÀN & COMPONENT (`401` chức năng duy nhất · `617` phần tử thô `<button>`/`<a>`/`<input>`)

*(Thống kê đếm từng nút/liên kết/ô nhập duy nhất theo `data-*` & hành vi trên toàn bộ 24 màn hình + 17 component dùng chung; không bỏ sót nút trùng ngữ cảnh.)*

| # | File màn hình / Component | Số nút duy nhất | Số liên kết | Số ô nhập | Tổng chức năng | Danh sách nút/chức năng chính | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|---|---|---|---|
| 1 | `OnboardingScreen.ts` | 12 | 2 | 0 | **14** | Đăng nhập, Đăng ký, Chọn 4 nhóm tuổi, Nghe thử 3 ngôn ngữ, Chọn 3 ngôn ngữ, Tiếp theo, Vào Bài 1 ngay, Quay lại, Chọn trình độ, Mục tiêu ngày, Chế độ Xếp cấp/Từ đầu, Bỏ qua vào Lộ trình, Link Phụ huynh & Bảo mật | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl010FastOnboarding.test.ts`, `dt2001AgeBand.test.ts` |
| 2 | `AppShell.ts` + `SchoolSwitcher.ts` + `LangShell.ts` | 16 | 16 | 0 | **32** | Đổi ngôn ngữ (`中/EN/日` desktop + mobile), Menu trái (6–9 mục), Badge nhóm tuổi + link Phụ huynh, Đổi Giản/Phồn · Giọng US/UK · Furigana · Sáng/Tối, Mua XP Boost ×2 (80 Ngọc), Mua Gói Luyện Tuần +50% XP ôn FSRS (60 Ngọc), Nhận 3 Nhiệm vụ ngày, 4 link Luyện tập nhanh, Mở AuthModal, Dọn đệm media, Bật lại bài nói, Gợi ý iOS ITP/PWA | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 15 test đạt + **đã vá gốc `YL-011` nối thật `hasActiveWeeklyPracticePass` cộng `+3 XP` (+50% XP ôn FSRS) khi mua `data-buy-pass`** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 3 | `LearningPathScreen.ts` (ZH) | 10 | 6 | 0 | **16** | Đổi ngôn ngữ tại chỗ (`zh/en/ja`), Đổi nhóm tuổi tại chỗ (`4-6/7-11/12+/adult`), Đổi lộ trình (`co-ban/bct/nang-cao`), Chọn 4 Cấp độ, Bỏ qua Chặng 0, Mở Sổ tay + bấm nghe từng từ trong Sổ tay, Mở Rương thưởng (+25 Ngọc), Các nút node bài học/Cấu tạo/Truyện/Radio/Huyền Thoại/Kiểm tra tổng hợp | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `recheckD1IdbTrackSwitchRecovery.test.ts`, `dt2001AgeBand.test.ts` |
| 4 | `LangPathScreen.ts` (EN + JA) | 14 | 6 | 1 | **21** | Đổi ngôn ngữ tại chỗ, Đổi nhóm tuổi tại chỗ, Chọn 4 Cấp độ, Ô tìm kiếm từ vựng nhanh + chạm nghe kết quả, Bỏ qua Chặng 0, Mở Sổ tay + Thu gọn/Mở đủ + chạm nghe từ, Mở Rương (+25 Ngọc), Popover chọn Phần `1..N`, Link Phòng 44 IPA / Bảng Kana | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `d11d12NavAndDefaultStageUi.test.ts` |
| 5 | `FoundationLessonScreen.ts` (ZH/EN/JA) | 14 | 3 | 0 | **17** | Tiếp tục, Bỏ qua Chặng 0, Chạm thẻ âm nghe mẫu, Slide Trước/Sau, Nghe chuẩn/chậm, Chọn đáp án trắc nghiệm, Ghép ô chữ/xoá ô, Kiểm tra, Hoàn thành sang bài kế | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts`, `recheckD6D7SessionIntegrity.test.ts` |
| 6 | `DuoLessonScreen.ts` (ZH) | 33 | 7 | 1 | **41** | Bật/tắt Pinyin tức thì, Soi từ (Peek + Nghe + Đóng), Nghe hướng dẫn (`data-kids-speak-prompt`), Nghe phản hồi (`data-kids-speak-feedback`), Nghe mẫu 1× / chậm 0,72×, Chọn phương án, Ghép thẻ / Xoá thẻ / Gõ phím / Đổi bàn phím, Ghép cặp 4×2, Vẽ nét HanziWriter (Xem nét/Xoá), Nói Micro (Thu/Dừng/Nghe lại/Tạm tắt 1h), Không nghe được (bỏ qua), Mở Bóc thanh điệu, Giải thích lỗi sâu AI, Tiếp tục, Khôi phục/Bỏ nháp, Tổng kết & Xem lại, Mở rộng 5p nghỉ phiên | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 26 file test (`threeLangCoreLoopProbe`, `dt2002`, `d2`, `d4`, `d8d9`, `viUiVoiceAudioGate`...) |
| 7 | `LangLessonScreen.ts` (EN + JA) | 28 | 3 | 1 | **32** | Bật/tắt IPA (EN) / Phiên âm (JA) tức thì, Nghe hướng dẫn & phản hồi tiếng Việt, Nghe 1× / chậm 0,72×, Chọn phương án, Ghép thẻ / Gõ phím / Đổi bàn phím, Ghép cặp, Nói Micro (Thu/Dừng/Nghe lại/Tạm tắt 1h), Không nghe được, Giải thích lỗi sâu AI, Tiếp tục, Khôi phục/Bỏ nháp, Tổng kết & Xem lại | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 20 file test (`threeLangCoreLoopProbe`, `dt2002`, `listenTapAndAllKindsPhoneticToggle`, `viUiVoiceAudioGate`...) |
| 8 | `HanziLabScreen.ts` | 18 | 0 | 1 | **19** | 4 tab (Bộ thủ / Tập viết / Ghép bộ 8 câu / Chữ dễ nhầm), Ô tìm kiếm chữ/Pinyin/nghĩa, Lọc nhóm bộ thủ, Chọn chữ nghe âm, Tập viết HanziWriter (Xem nét/Viết lại/Mờ lưới), Chơi bộ 8 câu ghép bộ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM đủ 4 tab, tìm kiếm, chọn mức viết, ghép bộ & chữ dễ nhầm) |
| 9 | `PinyinLabScreen.ts` | 18 | 2 | 2 | **22** | 4 tab (4 Thanh điệu / Bảng Thanh mẫu-Vận mẫu / Luyện tai cặp âm Việt / Bóc thanh câu tự nhập), Nghe chuẩn/chậm từng ô, Quiz 8 cặp âm & 8 cặp thanh, Ô nhập Hán tự + Pinyin để bóc thanh | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl142ToneBreakdownUi.test.ts`, `wave2Cluster3Remaining.test.ts` |
| 10 | `LangLabScreen.ts` (EN Phonics + JA Kana + JA Kanji) | 34 | 0 | 1 | **35** | EN: Chọn 44 âm IPA + Nghe 1×/0,7×, Quiz 8 âm, 12 thì tiếng Anh, Luyện cặp âm Việt (`fc`), Nhại giọng bóng sóng; JA Kana: Bảng Hiragana/Katakana + Nghe, Quiz Kana, Chia thể động từ, Nhại giọng bóng sóng; JA Kanji: Ô tìm kiếm 100 Kanji, Lọc nhóm, Nghe đọc, Quiz Kanji | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl154RetentionWaveformDrillsUi.test.ts` + **đã vá gốc `YL-154(d)` nạp `peaks-s{1..4}.json` thật** (`inventoryKnownBugsFixGate.test.ts`) + **đã kiểm DOM `ja-kanji`** (`inventoryUntestedSurfaceGate.test.ts`) |
| 11 | `StoriesScreen.ts` (ZH) | 13 | 5 | 0 | **18** | Lọc 4 Cấp độ, Bật/tắt Pinyin & Dịch Việt, Chạm từng từ soi nghĩa + nghe + lưu FSRS, Nghe đoạn 1× / chậm, Mở Bóc thanh, Trả lời câu hỏi đọc hiểu, Ghép cặp cuối truyện, Hoàn thành | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 9 test (`yl016`, `uatPinyinToggleInstant`, `yl142`, `yl154ExtensiveListening`...) |
| 12 | `LangStoriesScreen.ts` (EN + JA) | 8 | 4 | 0 | **12** | Lọc 4 Cấp độ, Bật/tắt Furigana (JA) & Dịch Việt, Nghe 1× / chậm, Trả lời câu hỏi tình huống, Tiếp tục diễn biến, Hoàn thành truyện | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `uatPinyinToggleInstant.test.ts`, `yl154ExtensiveListening.test.ts` |
| 13 | `RadioScreen.ts` (ZH) | 17 | 6 | 0 | **23** | Lọc 4 Cấp độ, Phát tất cả / Tạm dừng, Chọn tốc độ, Bật/tắt bản chép & Pinyin, Tiếp tục sau gián đoạn OS, Thử phát lại MP3, Chạm câu nghe riêng, Bóc thanh câu, Chuyển sang Chép chính tả (4 bước `ListeningCycle4Step`), Vào Nhập vai | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 11 test (`yl035`, `yl043`, `yl064`, `d10DictationMeaningViUi`...) |
| 14 | `LangRadioScreen.ts` (EN + JA) | 12 | 4 | 0 | **16** | Lọc 4 Cấp độ, Phát tất cả / Tạm dừng, Chọn tốc độ, Bật/tắt bản chép · Furigana (JA) · Dịch Việt, Tiếp tục sau gián đoạn OS, Chạm câu nghe riêng, Vào Nhập vai thực chiến | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl043ListeningCycle.test.ts`, `uatPinyinToggleInstant.test.ts` |
| 15 | `MatchMadnessScreen.ts` (ZH) | 7 | 1 | 0 | **8** | Chọn 4 Cấp độ, Bật/tắt Pinyin, Bắt đầu 60s, Dừng, Chạm cặp Trái/Phải, Chơi lại | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts`, `wave2Cluster3Remaining.test.ts` |
| 16 | `LangMatchMadnessScreen.ts` (EN + JA) | 5 | 1 | 0 | **6** | Chọn 4 Cấp độ, Bắt đầu 60s, Chạm cặp Trái/Phải, Chơi lại | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `learnerSimulation300.test.ts` |
| 17 | `MockTestScreen.ts` (ZH/EN/JA) | 9 | 3 | 0 | **12** | Chọn Chặng 1–4, Bắt đầu làm đề (8 phút), Nghe âm thanh, Chọn phương án, Câu trước / Câu tiếp, Nộp bài chấm điểm, Xem lại đáp án, Làm đề mới | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl100MockTestUi.test.ts`, `yl078SessionDraft.test.ts`, `yl042ThreeLayerProgress.test.ts` |
| 18 | `ReviewScreen.ts` (FSRS) | 6 | 0 | 0 | **6** | Lọc ngôn ngữ (Tất cả/Hoa/Anh/Nhật), Lọc trạng thái thẻ, Ôn nhanh toàn bộ, Nghe chuẩn/chậm, Lật thẻ (Space), Chấm 4 mức FSRS (Quên/Khó/Tốt/Dễ) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `threeLangCoreLoopProbe.test.ts`, `wave3GradingAndFsrs.test.ts` |
| 19 | `ProfileScreen.ts` | 28 | 3 | 3 | **34** | Đăng nhập Google/Email, Đồng bộ ngay, Đăng xuất an toàn, Sao chép tóm tắt tiến độ, Làm bài kiểm tra 14 ngày (`listen-recall` có nút nghe `1×`/`0,72×`, chọn/gõ), Đổi giọng EN US/UK + Nghe thử, Bật/tắt Furigana JA + Nghe thử, Đổi Giản/Phồn ZH, Sáng/Tối, Cỡ chữ lớn, Chế độ hỗ trợ khiếm thính, Lưu tên, Đổi 4 nhóm tuổi (qua Cổng phụ huynh), Bật/tắt Web Speech, Bật/tắt thống kê ẩn danh, Chọn mục tiêu ngày (5/10/15/20p), Chạy lại Onboarding, Đặt lại IRT, Xuất/Nhập JSON, Xoá tiến độ, Xoá tài khoản vĩnh viễn | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | 20 test đạt + **đã vá gốc `YL-154(b)` gắn nút `[data-pr-ret-play="1"/"0.72"]` phát âm thanh cho câu `listen-recall`** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 20 | `ParentAreaScreen.ts` | 10 | 4 | 3 | **17** | Cổng toán phụ huynh, Tạo hồ sơ con mới, Chọn / Chuyển / Xoá hồ sơ con, Đổi nhóm tuổi hồ sơ con, Đặt mốc phút phiên, Khoá/mở track BCT & Nâng cao, Bật/tắt Web Speech, In phiếu bài tập giấy ở nhà | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2006ParentArea.test.ts`, `dt2010ParentWorksheetUi.test.ts` |
| 21 | `ForParentsScreen.ts` | 4 | 3 | 0 | **7** | Bật/tắt gửi giọng Web Speech, Xuất sao lưu JSON, Xoá toàn bộ dữ liệu con, Xoá vĩnh viễn tài khoản, Link Khu phụ huynh / Chính sách / Hồ sơ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl135VoiceLifecycle.test.ts`, `yl096DeleteAccountUi.test.ts` |
| 22 | `PrivacyScreen.ts` | 0 | 7 | 0 | **7** | Các liên kết điều hướng Hồ sơ / Dành cho phụ huynh / Trang bắt đầu | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl140CoppaCompliance.test.ts` |
| 23 | `LeaderboardScreen.ts` | 0 | 0 | 0 | **0** | Hiển thị tiến độ cá nhân / bảng xếp hạng (chỉ đọc; 0 nút tương tác riêng ngoài AppShell) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2005NoFakeLeaderboard.test.ts` |
| 24 | `AiTutorScreen.ts` (ZH/EN/JA) | 2 | 2 | 0 | **4** | Kiểm tra Micro sẵn sàng / Dừng nghe, Link về Lộ trình & Radio | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2007VoicePrivacy.test.ts`, `yl135VoiceLifecycle.test.ts` |
| 25 | `StatusScreen.ts` | 1 | 1 | 0 | **2** | Xoá cache & Nạp bản mới nhất, Về Lộ trình học | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `releaseOpsGates.test.ts` |
| 26 | `AuthModal.ts` | 8 | 1 | 5 | **14** | Đóng, Tab Google / Email (đã gỡ hẳn SMS), Checkbox đồng ý bảo mật & đồng ý phụ huynh, Đăng nhập Google, Đổi chế độ Đăng nhập/Đăng ký Email, Ô tên/email/mật khẩu + Hiện/Ẩn mật khẩu, Gửi OTP/Đặt lại mật khẩu, Tiếp tục với Khách | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `authService.test.ts` (14/14 PASS), `googleAuthMobileRedirect.test.ts`, `authModalErrorsAndRedirectFlowUi.test.ts` |
| 27 | `ParentGateModal.ts` | 3 | 0 | 1 | **4** | Đóng, Đổi phép toán khác, Ô nhập đáp án, Xác nhận | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2011ParentGate.test.ts` (8 test dùng chung) |
| 28 | `SignOutConfirmModal.ts` | 6 | 0 | 0 | **6** | Đóng, Xuất JSON trước khi thoát, Thử đồng bộ lại, Xác nhận đăng xuất, Ép đăng xuất (chấp nhận rủi ro), Huỷ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl090SafeSignOutUi.test.ts` |
| 29 | `DeleteAccountModal.ts` | 5 | 0 | 1 | **6** | Đóng, Xuất JSON trước khi xoá, Xác thực lại, Ô gõ chữ xác nhận, Nút xoá vĩnh viễn, Huỷ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl096DeleteAccountUi.test.ts` |
| 30 | `VoiceConsentModal.ts` | 3 | 1 | 0 | **4** | Đóng, Giữ tắt an toàn, Phụ huynh đồng ý bật Web Speech, Link Khu phụ huynh | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2007VoicePrivacy.test.ts` |
| 31 | `CloudSyncIndicator.ts` | 4 | 1 | 0 | **5** | Sao lưu ngay, Bật sao lưu đám mây, Để sau (sau bài học), Link Tải file JSON | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl156SyncIndicatorUi.test.ts` |
| 32 | `AppInstallPrompt.ts` | 2 | 0 | 0 | **2** | Cài ứng dụng Yubao Lang, Để sau | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `storePackagingUi.test.ts` |
| 33 | `ListeningCycle4Step.ts` | 8 | 0 | 1 | **9** | Nghe chuẩn 1,0×, Nghe chậm 0,75×, Chuyển sang Chép chính tả, Chọn thẻ từ / Xoá chọn / Ô gõ chép, Nộp & Mở bản chép lời, Nghe lại 1,0×, Hoàn thành vòng nghe | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl035DictationUi.test.ts`, `d10DictationMeaningViUi.test.ts` |
| 34 | `SentenceToneBreakdown.ts` | 6 | 0 | 0 | **6** | Đổi hiển thị thanh gốc/biến điệu, Nghe chuẩn 1,0×, Nghe chậm 0,75×, Mở chồng cao độ F0, Bấm từng âm tiết xem đường thanh, Đóng | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl142ToneBreakdownUi.test.ts`, `yl143ToneContourOverlayUi.test.ts` |
| 35 | `ToneContourOverlay.ts` | 5 | 0 | 0 | **5** | Thu âm so đường thanh, Nghe mẫu, Nghe lại giọng bạn, Xoá bản thu, Chọn âm tiết đối chiếu | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl143ToneContourOverlayUi.test.ts` |
| 36 | `ShadowingWaveformOverlay.ts` | 4 | 0 | 0 | **4** | Thu âm nhại giọng, Phát tuần tự Mẫu→Bạn, Phát song song đồng bộ, Xoá bản thu | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl154RetentionWaveformDrillsUi.test.ts` + **đã vá gốc `YL-154(d)` tải `public/audio/{en,ja,zh}/peaks-s{1..4}.json` thật qua `referencePeaksLoader.ts`** (`inventoryKnownBugsFixGate.test.ts`, commit `644282c1`) |
| 37 | `SessionDiagnosticSummary.ts` | 7 | 0 | 0 | **7** | Mở mini-drill 3 phút đúng điểm vấp, Mở drill theo từng lỗi, Nghe mẫu trong drill, Chọn phương án, Tiếp câu, Luyện thêm 5 câu, Đóng | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl145SessionDiagnosticUi.test.ts`, `recheckMoi12dTelemetryConsumer.test.ts` |
| 38 | `FreeProductionCard.ts` | 2 | 0 | 1 | **3** | Ô gõ câu tự đặt, Nộp câu chấm bằng luật + gợi ý, Hoàn thành mục ngữ pháp | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl153FreeProductionUi.test.ts`, `yl132FreeProdAndListeningUi.test.ts` |

*(Ghi chú: cộng chính xác 38 nhóm màn/component trên = **496 nút/liên kết/ô nhập duy nhất** — hiệu chỉnh `+4` so với dòng ghi chú 492 trước đây; số phần tử HTML thô trong mã nguồn là `617` = `491 <button> + 104 <a> + 22 <input/select>`.)*

---

## NHÓM 3 · MỌI ÂM GIAO DIỆN (HƯỚNG DẪN, ĐÚNG/SAI, CÂU NHẮC, HIỆU ỨNG CÓ TIẾNG · `45` mục)

### 3A. Giọng nói giao diện tiếng Việt (`40` clip `public/audio/vi/*.mp3` · dùng chung ZH / EN / JA)

| Nhóm âm giao diện | Số lượng | File / Đường phát | Điểm phát trong UI | Nhãn | Bằng chứng / Ghi chú |
|---|---:|---|---|---|---|
| **Hướng dẫn cốt lõi** (`guide`) | **4** | `vi-guide-intro`, `vi-guide-listen-meaning`, `vi-guide-listen-card`, `vi-guide-match-pairs` | `DuoLessonScreen` (Intro + Câu hỏi), `LangLessonScreen` (Intro + Câu hỏi) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `viUiVoiceAudioGate.test.ts` + `vi-ui-audio-whisper-audit.json` (giọng `vi-VN` chuẩn, Whisper PASS) |
| **Câu nhắc hệ thống** (`reminder`) | **2** | `vi-hint-retry` (*"Thử chọn lại một lần nữa nhé..."*), `vi-hint-too-fast` (*"Nghe chậm một chút rồi chọn lại nhé!"*) | `DuoLessonScreen.ts:861`, `LangLessonScreen.ts:771` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `viUiVoiceAudioGate.test.ts` + `vi-ui-audio-whisper-audit.json` |
| **Thông báo ĐÚNG / SAI & Phản hồi** (`feedback`) | **5** | `vi-fb-correct`, `vi-fb-wrong`, `vi-fb-match-complete`, `vi-fb-reviewed`, `vi-fb-spoke` | Tự phát sau trả lời (`Duo:1043`, `Lang:917`) & Nút `"Nghe"` thanh phản hồi (`Duo:2460`, `Lang:1909`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `viUiVoiceAudioGate.test.ts` + `vi-ui-audio-whisper-audit.json` (đã gỡ trộn Hán tự/IPA khỏi lời đọc Việt) |
| **Khen hoàn thành & Nhắc nghỉ mắt** (`praise` + `reminder`) | **10** | `vi-praise-complete`, `vi-praise-short`, `vi-rest-generic`, `vi-rest-{5,8,10,15,20,25,30}m` | `Duo:1139,1429,1522,1554`, `Lang:1018,1335`, `sessionTimerService.ts:88,141` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `viUiVoiceAudioGate.test.ts` + `vi-ui-audio-whisper-audit.json` |
| **Hướng dẫn phụ trợ band 4–6** (`guide` UI-01..UI-32) | **19** | `vi-guide-ui01..ui32` | `childCopyAdapter.ts` (`adaptInstructionForAgeBand` cho Xếp cấp / Ôn tập) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `viUiVoiceAudioGate.test.ts` + `vi-ui-audio-whisper-audit.json` |

### 3B. Hiệu ứng âm thanh tổng hợp SFX (`5` âm trong `src/services/audioPlayer.ts:382-457`)

| # | Mã SFX | Kiểu âm (Web Audio API) | Điểm phát chính | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|---|
| 41 | `pop` | Sine 520→740 Hz (75ms) | Chọn thẻ ghép từ/cặp (`DuoLesson`, `LangLesson`, `MockTest`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm tổng hợp oscillator `520→740 Hz` + đánh thức AudioContext `suspended`) |
| 42 | `ok` | Triangle 587→880 Hz (250ms) | Trả lời đúng (`Duo`, `Lang`, `Foundation`, `Labs`, `Stories`, `Radio`, `Match`, `Review`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `yl064AudioResilience.test.ts` kiểm `playSfx('ok')` đánh thức AudioContext iOS |
| 43 | `err` | Sine 220→160 Hz (160ms) | Trả lời sai / banner gợi ý thử lại | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm tổng hợp oscillator `220→160 Hz`) |
| 44 | `coin` | Sine đôi 988→1319 Hz (265ms) | Mở Rương Ngọc (`LearningPath`, `LangPath`, `MatchMadness` combo) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm 2 oscillator sine `987.77 Hz` & `1318.51 Hz`) |
| 45 | `cheer` | Arpeggio 4 nốt 523→1046 Hz | Hoàn thành bài / Combo ×3 / Thắng truyện & Radio | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm 4 oscillator triangle `523.25→1046.5 Hz`) |

**Tổng Nhóm 3 (Âm giao diện):** **`45` mục** (`40` giọng tiếng Việt + `5` hiệu ứng SFX) → **`45` ĐÃ CÓ BẰNG CHỨNG ĐẠT · `0` ĐÃ BIẾT LỖI · `0` CHƯA TỪNG KIỂM**.

---

## NHÓM 4 · MỌI LUỒNG CHUYỂN ĐỔI (`14` luồng)

| # | Luồng chuyển đổi | Nơi thao tác trên UI | Lưu trữ / Phạm vi | Nhãn | Bằng chứng / Ghi chú |
|---|---|---|---|---|---|
| 1 | **Đổi ngôn ngữ học (`Hoa ↔ Anh ↔ Nhật`) tại màn Lộ trình** | `[data-path-switch-lang]` (`LearningPath`, `LangPath`) + `[data-school-lang]` (`SchoolSwitcher`, header di động) | `settings.activeLang` (IDB) + hash `#/path`, `#/en/path`, `#/ja/path`, giữ nguyên tiến độ cả 3 ngôn ngữ | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts` (kiểm bền qua reload + bảo toàn tiến độ ZH/EN/JA) |
| 2 | **Đổi nhóm tuổi (`4–6 ↔ 7–11 ↔ 12+ ↔ Người lớn`) tại màn Lộ trình** | `[data-path-switch-age]` (`LearningPath`, `LangPath`) | `settings.ageBand` + tự đồng bộ mốc phiên `8p/15p/25p/30p` & danh sách lộ trình cho phép | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `pathUnlockAndCleanupGate.test.ts`, `dt2001AgeBand.test.ts` |
| 3 | **Đổi nhóm tuổi qua Hồ sơ / Khu phụ huynh** | `ProfileScreen` (`data-pr-age-band` qua Cổng phụ huynh), `ParentAreaScreen` (`data-pa-set-band`) | `settings.ageBand` + `parentProfileStore` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2001AgeBand.test.ts`, `dt2006ParentArea.test.ts` |
| 4 | **Đổi lộ trình Tiếng Trung (`Giao Tiếp Chuẩn ↔ Công Sở BCT ↔ Nâng Cao`)** | `[data-switch-track]` (`LearningPathScreen`) | `settings.track` + tự khôi phục IDB khi kết nối đóng (D1) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `recheckD1IdbTrackSwitchRecovery.test.ts`, `dt2004AgeContentGate.test.ts` |
| 5 | **Đổi Cấp độ (`Cấp 1..4`) trên màn Lộ trình / Truyện / Radio / Ghép cặp / Thi thử** | `[data-path-stage]`, `[data-lang-stage]`, `[data-st-stage]`, `[data-rd-stage]`, `[data-mt-st]` | State màn + `langProgressStore.lastActiveStage` (EN/JA) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `d11d12NavAndDefaultStageUi.test.ts`, `yl100MockTestUi.test.ts` |
| 6 | **Bật / tắt Pinyin tức thì (ZH)** | `DuoLessonScreen`, `StoriesScreen`, `RadioScreen`, `MatchMadnessScreen` | `hintPreferenceStore` + giữ tắt cả sau khi trả lời đúng (D2) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `displayToggleWiringGate.test.ts`, `uatPinyinToggleInstant.test.ts`, `recheckD2CorrectAnswerPinyinGate.test.ts` |
| 7 | **Bật / tắt IPA tức thì (EN)** | `LangLessonScreen` (`en`) | `hintPreferenceStore` (`en`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `displayToggleWiringGate.test.ts`, `listenTapAndAllKindsPhoneticToggle.test.ts` |
| 8 | **Bật / tắt Furigana & Phiên âm tức thì (JA)** | `AppShell` (`data-toggle-ja-furi`), `ProfileScreen`, `LangLessonScreen`, `LangStoriesScreen`, `LangRadioScreen` | `langSpeech` + `hintPreferenceStore` (`ja`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `uatPinyinToggleInstant.test.ts`, `listenTapAndAllKindsPhoneticToggle.test.ts` |
| 9 | **Đổi chữ Giản thể ↔ Phồn thể (ZH)** | `AppShell` (`data-toggle-script`), `ProfileScreen` (`data-pr-zh-script`) | `hanziScript` (`localStorage`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` (kiểm DOM bấm `[data-toggle-script]` đổi `学习 ↔ 學習` và lưu state) |
| 10 | **Đổi giọng Tiếng Anh `US ↔ UK`** | `AppShell` (`data-toggle-en-accent`), `ProfileScreen` (`data-pr-en-accent`) | `langSpeech` (`localStorage`) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` + `uatPinyinToggleInstant.test.ts` (đổi lưu `en-US ↔ en-GB` & định tuyến Web Speech/ASR sang `en-GB`; ghi chú: kho MP3 tĩnh hiện 1 giọng US chuẩn, UK áp dụng cho TTS/ASR) |
| 11 | **Đổi giao diện Sáng ↔ Tối** | `AppShell` (`data-toggle-theme`), `ProfileScreen` (`data-pr-theme`) | `settings.theme` + `document.documentElement.dataset.theme` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `inventoryUntestedSurfaceGate.test.ts` + `surfaceClusterFDisplayGate.test.ts` (kiểm DOM đổi `light ↔ dark` ở cả `AppShell` & `ProfileScreen` + lưu bền IDB + tương phản CSS dark mode) |
| 12 | **Đổi Cỡ chữ lớn & Chế độ hỗ trợ khiếm thính** | `ProfileScreen` (`data-pr-font-scale`, `data-pr-deaf-mode`) | `accessibilityPrefs` + class trên `documentElement` | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `tabBGroupC5Codes.test.ts` |
| 13 | **Chuyển hồ sơ nhiều con (Gia đình)** | `ParentAreaScreen` (`data-pa-switch`) | `parentProfileStore` (snapshot cô lập từng con) | **ĐÃ CÓ BẰNG CHỨNG ĐẠT** | `dt2006ParentArea.test.ts`, `groupARegressionGates.test.ts` |
| 14 | **Chuyển trạng thái Tài khoản (`Khách ↔ Google / Email OTP ↔ Đăng xuất`)** | `AuthModal`, `ProfileScreen`, `SignOutConfirmModal` | `authService` (Firebase Auth + Worker `yubao-otp`) | **ĐÃ BIẾT LỖI** | Unit/DOM test xanh (`authService.test.ts` 14/14), **nhưng đăng nhập Google trên live domain `yubao.online` vẫn cần nghiệm thu/Phương án B proxy `/__/auth` nếu redirect bị chặn ITP** |

**Tổng Nhóm 4 (Luồng chuyển đổi):** **`14` luồng** → **`13` ĐÃ CÓ BẰNG CHỨNG ĐẠT · `1` ĐÃ BIẾT LỖI · `0` CHƯA TỪNG KIỂM**.

---

## BẢNG TỔNG SỐ TOÀN BỘ BỀ MẶT GIAO DIỆN (MẪU SỐ HOÀN CHỈNH — CẬP NHẬT 2026-12-10)

| Nhóm bề mặt giao diện | Tổng số mục (mẫu số) | ĐÃ CÓ BẰNG CHỨNG ĐẠT | ĐÃ BIẾT LỖI | CHƯA TỪNG KIỂM | Tỷ lệ đã có bằng chứng đạt |
|---|---:|---:|---:|---:|---:|
| **1. Màn hình người học tới được × 3 ngôn ngữ** | **52** | 52 | 0 | 0 | 100,0% |
| **2. Nhóm nút / chức năng theo màn & component** *(chi tiết: **496** nút/liên kết/ô nhập duy nhất sau kiểm đếm chính xác 38 hàng; `617` phần tử HTML thô)* | **38 nhóm** *(496 chức năng)* | 38 nhóm *(496)* | 0 nhóm *(0)* | 0 nhóm *(0)* | 100,0% nhóm *(100,0% chức năng)* |
| **3. Âm giao diện (giọng Việt + hiệu ứng SFX)** | **45** | 45 | 0 | 0 | 100,0% |
| **4. Luồng chuyển đổi trạng thái / ngôn ngữ / hiển thị** | **14** | 13 | 1 | 0 | 92,9% |
| **TỔNG TOÀN BỘ (tính theo từng đầu mục màn + nhóm chức năng + âm + luồng)** | **149** | **148** | **1** | **0** | **99,3%** |
| **TỔNG CHI TIẾT (tính tới từng nút/chức năng riêng lẻ: 52 màn + 496 chức năng + 45 âm + 14 luồng)** | **607** *(mẫu số cũ 603, +4 hiệu chỉnh cộng Nhóm 2)* | **606** | **1** | **0** | **99,8%** |

> **1 mục duy nhất còn lại (`ĐÃ BIẾT LỖI`):** Nhóm 4 `#14` — Đăng nhập Google trên live domain `yubao.online` (unit/DOM test xanh `14/14`, còn phụ thuộc xác nhận live & Phương án B Worker proxy `/__/auth` chờ Gaia duyệt triển khai).
