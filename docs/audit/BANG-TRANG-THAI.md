# BẢNG TRẠNG THÁI THI CÔNG — YUBAO LANG

Bảng chung duy nhất cho 5 tab Anti + Gaia. Luật: một mã một chủ · chỉ nhận mã có trạng thái SẴN SÀNG (mã phụ thuộc đã ĐÃ ĐÓNG) · sửa xong kèm test tự động rồi chuyển CHỜ NGHIỆM THU · chỉ Gaia chuyển ĐÃ ĐÓNG sau khi kiểm lại đạt.

Trạng thái thi công: CHƯA LÀM → ĐANG LÀM → CHỜ NGHIỆM THU → ĐÃ ĐÓNG. Cột Tab: A=engine/dữ liệu · B=màn hình/cửa vào · C=nội dung/audio · K=kiểm vào/ra (cổng phát hành) · N=nghiên cứu/đặc tả.

| Mã | Tên ngắn | Tab | Phụ thuộc | Trạng thái |
|---|---|---|---|---|
| YL-001 | Rò rỉ đáp án nhiễu ZH: pool = toàn bộ stage, thi từ chưa học trong stage | A |  | ĐÃ ĐÓNG |
| YL-002 | Rò rỉ đáp án nhiễu EN/JA: pool cấp unit vẫn chứa từ chưa dạy theo step, không có | A |  | ĐÃ ĐÓNG |
| YL-003 | Câu nghe ở buổi ôn lỗi/hồi tim ZH có thể chứa 2 đáp án đồng âm | A |  | ĐÃ ĐÓNG |
| YL-004 | Picker không xuất thẻ quan hệ chẩn đoán (relationTags) | A |  | ĐÃ ĐÓNG |
| YL-005 | Phản hồi khi sai lộ trọn đáp án + retry biết trước đáp án vẫn tính qua | A |  | ĐÃ ĐÓNG |
| YL-006 | IRT/FSRS hiệu chuẩn lệch vì dữ liệu nhiễu (lỗi hệ thống bị tính thành lỗi người  | A |  | ĐÃ ĐÓNG |
| YL-007 | Chấm pinyin xoá cả dấu thanh — sai thanh vẫn được tính đúng | A |  | ĐÃ ĐÓNG |
| YL-008 | Quick-speak: nút tự xác nhận cho qua 100% không chấm | A |  | ĐÃ ĐÓNG |
| YL-009 | Bài tone-identify ép đáp án thanh nhẹ (neutral tone) = Thanh 1 | A |  | ĐÃ ĐÓNG |
| YL-010 | Onboarding 7 màn chặn cửa vào của người mới | B |  | ĐÃ ĐÓNG |
| YL-011 | Cơ chế phạt đang bật: trừ tim, hồi tim bằng gem, streak freeze bán gem |  |  | CHƯA LÀM |
| YL-012 | Mic thu âm lỗi trên iPhone/iPadOS — 6 điểm gãy trong recorder.ts | B | Đã xử lý đủ 6 điểm gãy mã nguồn: (1) `AudioWorklet` làm đường PCM chính (`Worklet → ScriptProcessor → MediaRecorder 250ms`) + `stopWithPcm()` + watchdog câm sớm 400ms; (2) xử lý `AudioContext` `interrupted` + mọi nhánh fail có mã lỗi cụ thể (0 `lastError=null`); (3) phát `audio/mp4` qua `<audio playsinline>`; (4) hướng dẫn iOS PWA standalone (`YL-054`); (5) chỉ đích danh **Siri & Dictation** trong `speechScore.ts`; (6) thanh level meter trực tiếp (`YL-071`) + nút hạ cấp mềm tự đọc trên `DuoLessonScreen`/`LangLessonScreen` + `yl012IosMicRecorder.test.ts` (3/3 PASS; chờ user kiểm ma trận iPhone thật) | CHỜ NGHIỆM THU |
| YL-013 | Điểm % phát âm giả + suy luận lỗi thanh từ ASR | A |  | ĐÃ ĐÓNG |
| YL-014 | Pinyin mặc định tắt cho người mới bắt đầu | B |  | ĐÃ ĐÓNG |
| YL-015 | Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn |  |  | CHƯA LÀM |
| YL-016 | Bài đọc ZH rò rỉ + trường knownPercent là số ước lượng sai lệch |  |  | CHƯA LÀM |
| YL-017 | Nguyên nhân gốc rò rỉ: hư từ cơ bản bị xếp stage quá cao |  |  | CHƯA LÀM |
| YL-018 | Câu ví dụ EN rò rỉ + 43–51% token nội dung nằm ngoài từ điển app |  |  | CHƯA LÀM |
| YL-019 | Ví dụ bị template chi phối (EN 59%; JA tiêm từ N3 vào mọi mục) |  |  | CHƯA LÀM |
| YL-020 | Hai kho từ tách rời: kho lõi course.ts nằm ngoài mọi cổng QA |  |  | CHƯA LÀM |
| YL-021 | Cổng kiểm nội dung chưa cắm vào CI audit (coverage/alignment/ASR) — QA báo "sạch | K |  | ĐÃ ĐÓNG |
| YL-022 | Câu BCT có 2 option giống hệt nhau, chọn một bản bị chấm sai | C |  | CHỜ NGHIỆM THU *(đã sửa phương án trùng ở ex-bc-t22n-1 bct/stage-3/lessons.json, alignment.exerciseErrorsCount = 0; cắm hard gate checkAllLessonsUniqueOptions 688 câu = 0 lỗi trong verify-content-readings.mjs + test gieo thử)* |
| YL-023 | Từ đa âm gộp nghĩa của âm đọc khác vào gloss (12 mục xác nhận — lỗi theo LỚP, cậ |  |  | CHƯA LÀM |
| YL-024 | 脚 và 腿 cùng gloss "chân" trong cùng stage 3 | C |  | CHỜ NGHIỆM THU *(đã tách nghĩa rõ: 脚 w3-180 = "bàn chân" vs 腿 w3-211 = "cẳng chân, đùi" + mnemonic phân biệt + hard gate checkZhGlossSafety)* |
| YL-025 | Gloss 感冒 w4-064 "hứng thú (với cái gì)" gây hiểu sai | C |  | CHỜ NGHIỆM THU *(đã sửa 感冒 w4-064 về nghĩa đúng "cảm lạnh, cảm cúm" ở meaningVi & mnemonic + hard gate checkZhGlossSafety)* |
| YL-026 | Đa đáp án thật do sense-overlap chưa được lọc (ZH 41% từ có nguy cơ) | A |  | CHỜ NGHIỆM THU *(lọc cứng detectSenseOverlap trong pickSmartDistractors ZH, pickSmartLangDistractors EN/JA, match-pairs & mockExamGenerator, không rò ngoài allowedPool + yl026SenseOverlapFilter.test.ts 3/3 PASS: 0 sense-overlap toàn kho 4 chặng × 3 ngôn ngữ & wave1EngineGuards leakage=0 PASS)* |
| YL-027 | Đáp án nhiễu quá dễ đoán qua 3 kênh rò | A |  | CHỜ NGHIỆM THU *(distractorBalance.ts: normalizeOptionGlossForChoice + inferCoarsePos + computeDistractorBalanceScore nối vào pickSmartDistractors ZH & pickSmartLangDistractors EN/JA + yl099AntiGamingDistractors.test.ts 300 câu PASS: attacker độ dài <=33%, tỷ số <=1.45, POS >=65% ZH/EN & >=60% JA, leakage=0)* |
| YL-028 | Pinyin mâu thuẫn nội bộ (5 ca) + 2 ca dính âm tiết/vi phạm vị trí dấu thanh | C |  | CHỜ NGHIỆM THU *(Trả lại lần 2 đã xử dứt: 24 token dính ở mnemonic/cultureTipVi/usageNoteVi + 4 answer chép chính tả BCT stage-2 đều đã sạch; cổng verify-content-readings.mjs mở rộng quét đệ quy MỌI trường chuỗi ZH -> 0 lỗi)* |
| YL-029 | Romaji JA không nhất quán ở mẫu っち (3 kiểu cho cùng một mẫu) | C |  | ĐÃ ĐÓNG |
| YL-030 | IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ |  |  | CHƯA LÀM |
| YL-031 | Bao phủ HSK chỉ ~54%; stage 4 không phải HSK 4 |  |  | CHƯA LÀM |
| YL-032 | EN không khoá theo CEFR; JA chia stage theo quota chủ đề, nhãn cấp tự gắn |  |  | CHƯA LÀM |
| YL-033 | Gõ Hán tự: so khớp tuyệt đối, sai 1 chữ sai cả câu, không chỉ chữ sai | A |  | ĐÃ ĐÓNG |
| YL-034 | Gõ EN/VI: chuẩn hoá tốt nhưng vẫn là bảng luật cứng | A |  | ĐÃ ĐÓNG |
| YL-035 | Dictation có type + dữ liệu thật nhưng không màn hình nào render — dữ liệu chết | B | Đã mở rộng `ListeningCycle4Step.ts` (hỗ trợ đáp án Pinyin/Hán tự + thẻ chạm `tiles` cho trẻ 4–11) và nối đủ 28/28 bài `dictation` trong `content/stage-{1..4}/lessons.json` vào `RadioScreen.ts` (`#/radio/:id?mode=dictation` + nút từ thư viện & phòng nghe) + `yl035DictationUi.test.ts` (28/28 bài PASS) | CHỜ NGHIỆM THU |
| YL-036 | Hồ sơ build ghi 6.682 file audio — thực tế 8.463 file | K |  | ĐÃ ĐÓNG |
| YL-037 | 66 file audio mồ côi không nội dung nào trỏ tới | C |  | ĐÃ ĐÓNG |
| YL-038 | 1.789 file audio không gắn được câu gốc — không đối chiếu ASR được |  |  | CHƯA LÀM |
| YL-039 | Safari ITP xoá dữ liệu học local sau 7 ngày (nhóm người dùng tab Safari) | A+B |  | CHỜ NGHIỆM THU *(A xong engine detectPlatformEnv + safariItpGuard; B đã hoàn tất UI thẻ [data-shell-ios-itp-card] + hướng dẫn A2HS 2 bước + cooldown 7 ngày + chip [data-pr-storage-tier] trên AppShell & ProfileScreen + test yl039SafariItpUi 2/2 PASS)* |
| YL-040 | Deploy nhầm bản cũ + service worker giữ bản cũ + không giám sát (cụm vận hành đã | K |  | ĐÃ ĐÓNG |
| YL-041 | Streak cứng: gãy streak làm người học bỏ hẳn | A |  | ĐÃ ĐÓNG |
| YL-042 | Điểm tiến bộ gộp 1 số + gán nhãn chứng chỉ giả | A+B |  | CHỜ NGHIỆM THU *(A xong engine 3 lớp; B đã hoàn tất UI tách 3 lớp độc lập + gỡ 100% nhãn chứng chỉ giả trên 5 màn hình Profile/MockTest/AppShell/LearningPath/ParentArea + test yl042ThreeLayerProgress 4/4 PASS)* |
| YL-043 | Vòng nghe chưa chuẩn hoá: Radio hiện transcript ngay + phát bằng Web Speech TTS | B |  | CHỜ NGHIỆM THU *(theo SPEC-YL-043: khoá bản chép lời & Nhập vai tới sau 1 lượt nghe mù trên Radio ZH/EN/JA, ngoại lệ trợ năng nghe kém YL-130, gỡ 100% fallback tự động speakChineseTts khi có MP3 + ListeningCycle4Step + test yl043ListeningCycle 3/3 PASS)* |
| YL-044 | 2 file EN bị cắt cụt ở "o'clock" — audio đọc ra "backslash", tra cứu không bao g |  |  | ĐÃ ĐÓNG |
| YL-045 | 246 câu ZH đọc quá nhanh cho cấp độ (gồm 37 câu HSK 1) | C |  | ĐÃ ĐÓNG |
| YL-046 | Thanh 3 của giọng mẫu: có võng nhưng phần lớn nông — 1 file nhòe hẳn thành thanh | C+A |  | CHỜ NGHIỆM THU *(Tab C xong đo F0 84 từ + sinh lại 好 đạt 4,38st + zhTone3Catalog.json; Tab A xong nối engine duoSessionGenerator: isEligibleTone3TeachingSample + prioritizeDeepTone3Samples + pickEligibleToneIdentifyWord + yl046Tone3Filter.test.ts 200 câu = 0 reject PASS)* |
| YL-047 | File ZH từ đơn từng "ASR không kết luận được" — hoá ra mù ở phép đo, không phải  |  |  | ĐÃ ĐÓNG |
| YL-048 | Tên riêng Latin trong câu ZH bị đọc như âm tiết Hán | C |  | CHỜ NGHIỆM THU *(Tab C xong chuẩn hoá 30 file ZH + sinh lại 496 MP3 + 17 slow + Whisper 30/30 + hard error gate; Tab K bump SW cache khi phát hành)* |
| YL-049 | Pipeline sinh audio qua kênh Edge không chính thức, không cổng ASR-ngược trong C | C |  | ĐÃ ĐÓNG |
| YL-050 | FSRS chưa phải lịch ôn duy nhất — 3 cơ chế ôn song song không qua FSRS | A |  | ĐÃ ĐÓNG |
| YL-052 | Mở link từ Zalo/Facebook/Messenger — webview chặn mic và storage | B |  | ĐÃ ĐÓNG |
| YL-053 | Tab Safari và PWA Home Screen dùng hai kho dữ liệu riêng — tiến độ "biến mất" kh | B |  | CHỜ NGHIỆM THU *(gộp cùng YL-039: cảnh báo kho tách biệt trong hướng dẫn cài Home Screen + thẻ khôi phục [data-shell-pwa-first-open] lần đầu mở PWA + test PASS)* |
| YL-054 | Quyền mic/thông báo bị từ chối vĩnh viễn — app không xin lại được | B |  | CHỜ NGHIỆM THU *(theo SPEC-YL-054: queryMicrophonePermissionState + 5 nhánh OS guide ở recorder.ts + thẻ [data-mic-permission-guide] nối DT2-083 trên Duo/Lang + chip [data-pr-mic-perm] ở ProfileScreen + test yl054MicPermission 3/3 PASS)* |
| YL-055 | Duyệt riêng tư: học xong đóng tab là mất hết | B |  | CHỜ NGHIỆM THU *(gộp cùng YL-084: probeStorageEphemerality ở main.ts + banner [data-shell-storage-warning="private-mode"] trên AppShell cả 3 ngôn ngữ ZH/EN/JA + test PASS)* |
| YL-056 | Máy đầy bộ nhớ — iOS evict toàn bộ dữ liệu web | K |  | CHỜ NGHIỆM THU *(đã nối dây production thật: runProductionQuotaGuard >=80% gọi checkQuotaAndPurgeMediaCaches trong initStoragePersistenceHooks [src/main.ts], onUserSignedInStoragePersist [authService.ts] & QuotaExceededError [storageGuard.ts] + test thật wave4BlockKGates PASS)* |
| YL-057 | Tab bị kill khi chuyển app/khoá màn hình giữa buổi học | B |  | CHỜ NGHIỆM THU *(gộp theo SPEC-YL-078)* |
| YL-058 | Cập nhật iOS/Safari làm gãy API cũ |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — user duyệt 09/12/2026)* |
| YL-059 | Hết pin/sập nguồn/Safari crash giữa buổi học | B |  | CHỜ NGHIỆM THU *(gộp theo SPEC-YL-078)* |
| YL-060 | Chặn cookie/storage bên thứ ba, nhúng iframe vỡ luồng học |  |  | ĐÃ ĐÓNG |
| YL-061 | Lockdown Mode/giới hạn phụ huynh/MDM chặn Web Audio và mic |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-062 | Thông báo nhắc ôn không bao giờ tới dù đã cấp quyền |  |  | ĐÃ RÚT |
| YL-063 | Gạt im lặng (silent switch) làm mất tiếng phần phát bằng Web Audio | B |  | CHỜ NGHIỆM THU *(gộp theo SPEC-YL-064: audioSession='playback' + ưu tiên `<audio playsinline>` + test)* |
| YL-064 | Autoplay bị chặn + AudioContext kẹt suspended/interrupted — bấm nghe lần đầu khô | B |  | CHỜ NGHIỆM THU *(theo SPEC-YL-064: audioUnlock + playDetailed + không fallback TTS khi NotAllowedError + test 5/5 PASS)* |
| YL-065 | Tai nghe Bluetooth/AirPods đổi route giữa chừng làm ngắt/lệch tiếng |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-066 | File audio tải dở/mạng chập chờn phát rè, cụt, im lặng | B |  | CHỜ NGHIỆM THU *(gộp theo SPEC-YL-064: watchdog stalled + retry 1 lần khi online + test)* |
| YL-067 | Âm lượng không chuẩn hoá giữa các file — câu to câu nhỏ | C |  | ĐÃ ĐÓNG |
| YL-068 | Cache audio cũ sống mãi sau khi đã thay file đã sửa |  |  | ĐÃ ĐÓNG |
| YL-069 | Bấm nhanh/bấm trùng: hai file phát chồng nhau |  |  | ĐÃ ĐÓNG |
| YL-070 | Nghe điện thoại/Siri/thông báo cắt ngang rồi không phát tiếp | B |  | CHỜ NGHIỆM THU *(gộp theo SPEC-YL-064: phát hiện OS pause + nút tiếp tục đúng câu ở RadioScreen/LangRadioScreen + test)* |
| YL-071 | Bản ghi người học câm/rè do mic sai nguồn, AGC Safari, ồn nền | B | Đã dựng `audioQualityAnalyzer.ts` (5 trạng thái RMS/peak/clipRatio/SNR P90–P15 + thanh level meter 5 cột + hộp gợi ý không đổ lỗi), tích hợp `AnalyserNode`/`onLevel` + watchdog câm sớm 400ms tự chuyển `MediaRecorder.start(250)` + `track.onended` + `captureMode: 'tone-f0'` vào `recorder.ts`, gắn `[data-mic-level-meter]` & `[data-mic-quality-advice]` lên `DuoLessonScreen`/`LangLessonScreen` + `yl071MicQuality.test.ts` (3/3 PASS) | CHỜ NGHIỆM THU |
| YL-072 | File audio 404/thiếu trong gói nội dung (câu có chữ không tiếng) |  |  | ĐÃ ĐÓNG |
| YL-073 | TTS đọc sai cách đọc đa âm ZH / kanji JA theo ngữ cảnh ở các file chưa đối chiếu | C |  | CHỜ NGHIỆM THU *(Trả lại lần 2 đã xử dứt: đủ 55/55 disposition trong yl-073-polyphone-audit.json (0 unresolved); sinh lại 45 file — 42 Whisper PASS + 3 từ đơn thanh nhẹ/cực ngắn ASR_NEAR + 0 FAIL; đủ 5/5 ca Gaia nêu tên 湖・体・志・手順・遛狗 đều Whisper PASS)* |
| YL-074 | Người học tự xoá dữ liệu trình duyệt — mất toàn bộ tiến độ |  |  | ĐÃ ĐÓNG |
| YL-075 | Đổi máy/mất máy/hỏng máy — tiến độ không đi theo người học |  |  | ĐÃ ĐÓNG |
| YL-076 | Dữ liệu hỏng một phần — một bản ghi lỗi làm app treo/trắng trang |  |  | ĐÃ ĐÓNG |
| YL-077 | Xung đột đồng bộ 2 máy — last-write-wins ghi đè mất buổi học |  |  | ĐÃ ĐÓNG |
| YL-078 | Mất mạng/app đóng giữa buổi — kết quả phiên không được lưu | B+A |  | CHỜ NGHIỆM THU *(Tab B xong sessionDraft + Duo/Lang/MockTest + yl078SessionDraft.test.ts PASS; Tab A xong online-sync listener + cờ yubao-pending-cloud-sync-v1 + clearSessionDraft trong authService.ts + yl078OfflineSyncAndReset.test.ts PASS)* |
| YL-079 | Đồng hồ máy sai/chỉnh giờ — lịch FSRS lệch, ôn dồn cục hoặc biến mất nhiều ngày |  |  | ĐÃ ĐÓNG |
| YL-080 | Đổi múi giờ/du lịch — ngày học và hạn ôn nhảy cóc |  |  | ĐÃ ĐÓNG |
| YL-081 | File sao lưu mất/bị sửa/nhập nhầm bản cũ ghi đè bản mới |  |  | ĐÃ ĐÓNG |
| YL-082 | Nâng cấp app đổi schema — migration gãy, dữ liệu cũ không đọc được | A |  | ĐÃ ĐÓNG |
| YL-083 | Hai tab/hai cửa sổ mở cùng lúc ghi đè, tranh chấp nhau |  |  | ĐÃ ĐÓNG |
| YL-084 | Quota localStorage/IndexedDB đầy vì dữ liệu phình — ghi mới thất bại im lặng | A+B |  | CHỜ NGHIỆM THU *(A xong engine; B đã hoàn tất banner 3 nhánh ram-fallback/private-mode/quota-high + nút dọn cache media [data-shell-purge-cache] & [data-pr-purge-media-cache] trên AppShell/ProfileScreen + gọi probeStorageEphemerality ở main.ts + test yl084QuotaUi 3/3 PASS)* |
| YL-085 | Quên mật khẩu, không khôi phục được — mất tài khoản + tiến độ |  |  | ĐÃ ĐÓNG |
| YL-086 | Đăng nhập kẹt vòng lặp — thành công nhưng bị đá về màn hình đăng nhập |  |  | ĐÃ ĐÓNG |
| YL-087 | Học khách lâu ngày rồi đăng ký — dữ liệu khách bị mất/gán nhầm |  |  | ĐÃ ĐÓNG |
| YL-088 | Một người nhiều tài khoản trùng lặp, không gộp được |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-089 | Dùng chung tài khoản (anh em/bạn bè/phụ huynh) — hồ sơ lỗi và FSRS nhiễu chéo |  |  | ĐÃ ĐÓNG |
| YL-090 | Đăng xuất nhầm/người khác đăng xuất hộ — tưởng mất hoặc mất thật dữ liệu khách | B+A |  | CHỜ NGHIỆM THU *(Tab B xong SignOutConfirmModal + ProfileScreen + yl090SafeSignOutUi 3/3 PASS; Tab A xong engine signOutAccountSafely đồng bộ trước khi xoá IDB + timeout mềm 4s + giữ nguyên IDB khi mất mạng + purgeAllRecordedBuffers + yl090SafeSignOut 4/4 PASS)* |
| YL-091 | Tài khoản bị người khác đăng nhập (mật khẩu yếu/dùng chung/lộ qua máy chung) | B |  | ĐÃ ĐÓNG |
| YL-092 | Phiên đăng nhập hết hạn giữa buổi thi thử/bài dài |  |  | ĐÃ ĐÓNG |
| YL-093 | Đổi số điện thoại/mất email — mất kênh khôi phục duy nhất |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-094 | Trẻ tự đăng ký sai thông tin (tuổi/email/cấp độ), không sửa được |  |  | ĐÃ ĐÓNG |
| YL-095 | Đăng nhập qua Google/Apple bị mất phía nhà cung cấp (khoá/xoá tài khoản, đổi App |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-096 | Xoá tài khoản nhầm/phụ huynh yêu cầu xoá — xoá cứng không hoàn tác hoặc xoá sót  | A+B |  | CHỜ NGHIỆM THU *(engine A đã ĐẠT lượt 8; B đã hoàn tất UI DeleteAccountModal 2 tầng ParentGate + gợi ý JSON + gõ XOA + requires-recent-login trên ForParentsScreen & ProfileScreen + test yl096DeleteAccountUi 3/3 PASS)* |
| YL-097 | Chính đáp án đúng trong dữ liệu sai chính tả/ngữ pháp (các ca ngoài YL-022..026) |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-098 | Rò rỉ đáp án theo vị trí + học thuộc vị trí đáp án |  |  | ĐÃ ĐÓNG |
| YL-099 | Học tủ theo pattern của bộ sinh bài (gaming the generator) | A |  | CHỜ NGHIỆM THU *(A xong phần engine theo SPEC-YL-099: distractorBalance + xoay vòng top-6 theo seed + bịt 3 kênh rò YL-027 + test 300 câu & wave1EngineGuards leakage=0 PASS; phần khung ví dụ lặp DT2-036/043 & backfill POS YL-151 thuộc C)* |
| YL-100 | Bài thi thử lệch chuẩn kỳ thi thật (HSK/JLPT/CEFR) | A |  | CHỜ NGHIỆM THU *(A xong trọn engine mockExamGenerator.ts: buildMockExamBlueprint đủ 16 câu 4×4 cho 12 tổ hợp ZH/EN/JA × Chặng 1..4, ưu tiên taught_set, lọc ageContentGate DT2-004, chặn đồng âm Pinyin/Kana & sense-overlap, lọc 8 khung EN + 1 khung JA, ưu tiên examples[1] ZH + gradeMockExamAttempt chấm điểm CHỈ TRÊN taught_set [không phạt/không bơm điểm câu ngoài taught_set, mẫu số 0 = 0%, tách 4 kỹ năng & weakestSection <75%] + yl100MockExam.test.ts 4/4 PASS; bàn giao UI MockTestScreen.ts cho Tab B: nối buildMockExamBlueprint + gradeMockExamAttempt, gắn [data-mt-disclaimer], nhãn Chặng 1..4, hiển thị số câu ngoài taught_set tách riêng & nút ôn kỹ năng yếu)* |
| YL-101 | Độ khó nhảy vọt giữa các stage — vách dựng đứng trong lộ trình |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-102 | Không có kiểm tra trì hoãn — tưởng đã thuộc vì mới ôn xong | A |  | ĐÃ ĐÓNG |
| YL-103 | Dạy ngữ pháp sai phạm vi áp dụng — đúng mẫu câu, sai điều kiện dùng |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-104 | Câu mẫu/collocation không tự nhiên do dịch máy, ghép từ theo từ điển |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-105 | Không dạy phân biệt từ gần nghĩa — người học dùng lẫn từ đồng/trường nghĩa | A *(xong engine; nội dung chờ C)* |  | CHỜ NGHIỆM THU *(Tab A xong trọn engine họ YL-105: lọc cứng sense-overlap YL-026 + nearSynonymEngine.ts: detectNearSynonymClusters 3 ngôn ngữ, buildNearSynonymCoachTip nối buildSmartMistakeCoach/buildLangMistakeCoach, buildNearSynonymContrastDrill 100% trong taught_set + yl105NearSynonymEngine.test.ts 3/3 PASS; phần nội dung gloss/usageNoteVi YL-024/DT2-037/DT2-042/YL-151 thuộc C; phần UI thẻ drill đối chiếu bàn giao B)* |
| YL-106 | Tab bị iOS Safari giết giữa buổi khi phát audio kèm phân tích F0 (jetsam; con số |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-107 | Tải kho audio lớn làm nghẽn mạng 3G/4G, tốn cước người học (số file đúng: 8.463  |  |  | ĐÃ RÚT |
| YL-108 | Mạng rớt giữa buổi làm phiên dở dang, đáp án/điểm không được ghi |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-109 | Xử lý âm thanh liên tục làm máy nóng, tụt pin, bị bóp hiệu năng |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-110 | Màn hình nhỏ: chữ Hán/kana và phiên âm chen chúc, khó đọc, bấm nhầm | B |  | ĐÃ ĐÓNG |
| YL-111 | Font thiếu glyph: chữ Hán hiếm/kanji hiện ô vuông hoặc glyph ngôn ngữ khác (đã đ | A *(xong engine/codepoint; UI bàn giao B, WOFF2 bàn giao C)* |  | CHỜ NGHIỆM THU *(Tab A xong phần engine/dữ kiện theo SPEC-YL-111: cjkFontPolicy.ts [resolveDomLangForActiveLanguage/resolveCjkFontCssVar/analyzeCorpusGlyphCoverage/formatUnicodeRangesForSubset], scripts/extract-cjk-corpus-codepoints.mjs, scripts/data/cjk-corpus-codepoints.json [ZH=2.081 gồm bộ thủ radicals.json, JA=1.348 gồm shinjitai+Kana] + yl111CjkFontPolicy.test.ts 3/3 PASS; bàn giao UI CSS --ac-font-ja & DOM lang="zh-Hans"/"ja" cho Tab B; bàn giao tạo 4 WOFF2 subset + verify-font-glyphs cho Tab C)* |
| YL-112 | Không tải được Google Fonts (mạng chặn/chậm/offline) làm vỡ giao diện (Đính chín |  |  | ĐÃ RÚT |
| YL-113 | CPU yếu: animation/chuyển cảnh giật, mất tập trung | B |  | ĐÃ ĐÓNG |
| YL-114 | Dung lượng cài PWA + precache lần đầu quá lớn — bỏ cài/cài thất bại (Đính chính  |  |  | ĐÃ RÚT |
| YL-115 | AudioContext treo theo chính sách autoplay + rò rỉ buffer sau nhiều câu (Đính ch |  |  | ĐÃ ĐÓNG |
| YL-116 | Codec/phần cứng giải mã không đồng nhất: máy cũ không phát được định dạng đã chọ |  |  | ĐÃ RÚT |
| YL-117 | Sửa lỗi này sinh lỗi kia — không có test giữ lỗi (regression) | K |  | ĐÃ ĐÓNG |
| YL-118 | Nội dung đẩy từng phần làm app nửa cũ nửa mới (audio mới chạy trên code cũ) | K |  | ĐÃ ĐÓNG |
| YL-119 | GitHub Pages/CDN sập hoặc chạm giới hạn — không có nhà dự phòng | K |  | CHỜ NGHIỆM THU *(đã dựng & kiểm chứng gương tĩnh Cloudflare Pages Free tại https://yubao-lang-mirror.pages.dev — 19.570 tệp, verify-live-deploy PASS, words.json=404, học thử Bài 1 1/12→2/12 đạt 0 lỗi console + hoàn thiện docs/audit/RUNBOOK-FAILOVER.md kèm quy trình failover/failback 1 bước & bước CI đồng bộ gương)* |
| YL-120 | Tên miền yubao.online hết hạn 30/11/2027 — mất miền là mất toàn bộ người học | K |  | ĐÃ ĐÓNG |
| YL-121 | Chứng chỉ HTTPS hết hạn/gia hạn thất bại trên miền tuỳ chỉnh | K |  | ĐÃ ĐÓNG |
| YL-122 | Không có đường lui khi bản mới gãy dữ liệu — rollback mù | K |  | ĐÃ ĐÓNG |
| YL-123 | Một người duy nhất nắm quy trình phát hành — bus factor 1 |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-124 | Dịch vụ TTS/API bên thứ ba đổi điều khoản/ngừng free tier/chạm quota giữa đợt si |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-125 | Bấm bừa đoán mò qua bài (gaming) khiến IRT tưởng người học đã giỏi | A |  | ĐÃ ĐÓNG |
| YL-126 | Gian lận thi thử — tra đáp án ngoài, dùng máy dịch/AI làm hộ |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-127 | Phụ huynh hiểu nhầm báo cáo tiến bộ của con | B |  | CHỜ NGHIỆM THU *(gộp cùng YL-042: chú thích 3 lớp & phân biệt tiến độ app với chứng chỉ khảo thí trên ParentAreaScreen + test PASS)* |
| YL-128 | Học quá sức vì cơ chế thúc ép (thông báo, streak, bảng xếp hạng, mục tiêu ngày) |  |  | ĐÃ ĐÓNG |
| YL-129 | Nội dung không phù hợp độ tuổi lẫn vào kho học của trẻ em (đã có bằng chứng quét |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-130 | Người học lớn tuổi/khuyết tật tiếp cận kém (chữ nhỏ, tương phản thấp, không hỗ t | B |  | ĐÃ ĐÓNG |
| YL-131 | Học lúc mệt/ồn/mất tập trung — dữ liệu buổi nhiễu bị tính như điểm yếu thật |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-132 | Lệ thuộc gợi ý và đáp án mẫu — thuộc trong app, không dùng được ngoài đời | A+B |  | CHỜ NGHIỆM THU *(engine A đã ĐẠT lượt 8; B đã hoàn tất UI YL-153 FreeProductionCard nối gradeFreeProduction + recordFreeProductionPass vào DuoLessonScreen/LangLessonScreen & vòng nghe 4 bước YL-154 ListeningCycle4Step trên Duo/Lang/Radio/LangRadio + test yl132FreeProdAndListeningUi 3/3 PASS)* |
| YL-133 | Dữ liệu học lưu chưa mã hoá trong trình duyệt (localStorage/IndexedDB) — máy dùn | K |  | ĐÃ ĐÓNG |
| YL-134 | Firebase web API key hardcode trong repo công khai, còn trong lịch sử git | K |  | ĐÃ ĐÓNG |
| YL-135 | Bản thu giọng người học (gồm giọng trẻ em) không có chính sách vòng đời — không  | B+A |  | CHỜ NGHIỆM THU *(Tab B xong SPEC-YL-135 + test 5/5 PASS; Tab A xong nối purgeAllRecordedBuffers() tường minh trong signOutAccountSafely, deleteAccountCompletely & clearAllLocalLearningDataUnlocked ở authService.ts + yl135_140_141ComplianceEngine.test.ts PASS)* |
| YL-136 | XSS qua nội dung hiển thị — tên người dùng/nội dung tự do đánh cắp phiên | K |  | ĐÃ ĐÓNG |
| YL-137 | Dữ liệu tổng hợp "ẩn danh" bị tái định danh khi mẫu nhỏ | K |  | ĐÃ ĐÓNG |
| YL-138 | Bên thứ ba nhúng (font, analytics, CDN) thu thập dữ liệu trẻ em ngoài ý muốn |  |  | CHƯA LÀM *(N đã xử lý, chờ Gaia duyệt)* |
| YL-139 | Chụp màn hình/chia sẻ báo cáo làm lộ thông tin cá nhân |  |  | ĐÃ ĐÓNG *(chấp nhận rủi ro — Gaia duyệt theo uỷ quyền của user 09/12/2026, đã rà từng mã)* |
| YL-140 | Rủi ro pháp lý dữ liệu trẻ em — COPPA và quy định tương đương ở thị trường phát  | B+A | Đã dựng `childComplianceGuard.ts` (`resolveChildCompliancePolicy` & `openAuthModalWithComplianceGate`), chặn trẻ `4–6`/`7–11`/chưa khai tuổi mở `AuthModal` qua `ParentGateModal` (requireFresh) trên `AppShell`/`ProfileScreen`/`DuoLessonScreen`/`LangLessonScreen`/`OnboardingScreen` kèm chú thích phụ huynh `[data-auth-parental-notice]`, bổ sung `[data-privacy-sec="coppa-summary"]` song ngữ VI+EN trên `#/privacy` + `yl140CoppaCompliance.test.ts` (4/4 PASS); Tab A đã khoá cứng `allowAnonymousTelemetry=false` & `allowLiveAiConversation=false` trong `ageBandPolicy.ts` + `yl135_140_141ComplianceEngine.test.ts` PASS | CHỜ NGHIỆM THU |
| YL-141 | Rủi ro pháp lý Việt Nam — Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân | B+A | Đã dựng `PrivacyScreen` (`#/privacy` công khai 100% đủ 6 mục + `2026-12-v1`), `privacyConsent.ts` (`getTrustedNowIso`), checkbox đồng ý KHÔNG tick sẵn trong `AuthModal` (khoá 3 nút Google/SMS/Email + 0 call Firebase), gắn link `#/privacy` trên `Onboarding/ForParents/Profile/AuthModal`, nối `purgeAllRecordedBuffers()` vào cleanup `DuoLessonScreen`/`LangLessonScreen` + `yl141PrivacyDecree13.test.ts` (4/4 PASS); Tab A đã mở rộng `SettingsRecord`/`TRACKED_SETTINGS_FIELDS`/`securityGuard`/`mergeFullBackups` cho `privacyPolicyVersion` & `privacyConsentAt` + `yl135_140_141ComplianceEngine.test.ts` PASS | CHỜ NGHIỆM THU |
| YL-142 | Module thanh điệu GĐ1 — bóc câu theo âm tiết + luyện tai + tone pairs |  |  | CHƯA LÀM *(đặc tả SPEC-THANH-DIEU đã được Gaia duyệt ở lượt 6 — chờ thi công)* |
| YL-143 | Module thanh điệu GĐ2 — so contour F0 của người học với mẫu |  |  | CHƯA LÀM *(đặc tả SPEC-THANH-DIEU đã được Gaia duyệt ở lượt 6 — chờ thi công)* |
| YL-144 | Module thanh điệu GĐ3 — chấm tự động thanh theo từng âm tiết từ F0 |  |  | CHƯA LÀM *(đặc tả SPEC-THANH-DIEU đã được Gaia duyệt ở lượt 6 — chờ thi công)* |
| YL-145 | Bot GĐ1 — nhật ký sự kiện + phân loại lỗi + bảng sau buổi học + drill đích danh |  |  | CHƯA LÀM *(đặc tả SPEC-BOT-LOI đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-146 | Bot GĐ2 — hồ sơ điểm yếu dài hạn + đồng bộ/tổng hợp ẩn danh + báo cáo bất thường |  |  | CHƯA LÀM *(đặc tả SPEC-BOT-LOI đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-147 | Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung |  |  | CHƯA LÀM *(đặc tả SPEC-BOT-LOI đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-148 | Thí điểm giọng 0 đồng — 200 file HSK 1 A/B (Azure F0 vs Google Neural2, Kokoro l |  |  | ĐÃ RÚT *(tiền đề chết: user chốt Edge TTS 09/12/2026, huỷ D-11)* |
| YL-149 | Sinh lại toàn bộ audio theo lịch 0 đồng ~2 tháng + biến thể chậm/âm tiết + chuyể |  |  | ĐÃ RÚT *(tiền đề chết: user chốt Edge TTS 09/12/2026, huỷ D-11)* |
| YL-150 | Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH |  |  | CHƯA LÀM *(đặc tả SPEC-BACKFILL đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-151 | Backfill partOfSpeech/usageNoteVi/literalVi cho 1.091 từ ZH (17% → ≥95%) |  |  | CHƯA LÀM *(đặc tả SPEC-BACKFILL đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-152 | Backfill ngữ pháp: phủ GrammarSpotlight 100% topic + bổ sung chuyên đề thiếu hẳn |  |  | CHƯA LÀM *(đặc tả SPEC-BACKFILL đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-153 | Dạng bài tự tạo câu (free production) + chấm bằng grader sẵn có | A+B | Engine A (`freeProductionGrader.ts` + `recordFreeProductionPass`) đã đạt ở `YL-132`; Tab B đã rà & hoàn thiện `FreeProductionCard` + cổng `GrammarSpotlight` (`productionPromptVi`, `grammarMustMatchRe`, nút `[data-fp-grammar-complete]` khoá tới khi đạt >= 1 câu, gộp ví dụ ngữ pháp chống sao chép, khoá cứng AI cho hồ sơ trẻ) trên `DuoLessonScreen`/`LangLessonScreen` + `yl153FreeProductionUi.test.ts` (2/2 PASS) | CHỜ NGHIỆM THU |
| YL-154 | Vòng nghe chuẩn 4 bước cho mọi bài nghe + retention check + shadowing overlay +  | B *(xong mục (a) vòng nghe 4 bước + 28 dictation YL-035 + Extensive Listening >= 95%; chờ A/C ở mục (b)/(c)/(d))* | Đã dựng `ListeningCycle4Step.ts` (4 bước bắt buộc + diff 3 màu + khoá nghe lại 1,0× + 28/28 `dictation` `YL-035`), `extensiveListeningCoverage.ts` tính độ phủ từ thật & đẩy bài `>= 95%` lên đầu trên `StoriesScreen`/`RadioScreen`/`LangStoriesScreen`/`LangRadioScreen`, vá lỗi TDZ cleanup thư viện EN/JA + `yl154ExtensiveListening.test.ts` (2/2 PASS) | CHỜ NGHIỆM THU |
| YL-155 | Hợp nhất lịch ôn FSRS (phần chờ dữ liệu) + re-optimize tham số |  |  | CHƯA LÀM *(đặc tả SPEC-VONG-HOC đã được Gaia duyệt ở lượt 7 — chờ thi công)* |
| YL-156 | Bản sao tiến độ ngoài máy (đồng bộ) — chống mất trắng tiến độ | A *(phần engine sync queue & kiểm định backup_v3; chỉ báo UI bàn giao B)* |  | ĐANG LÀM *(theo SPEC-VONG-HOC.md: cloudSyncQueue.ts debounce 3s + backoff 5s/30s/120s + online/visibilitychange + kiểm định 0 sai lệch FSRS & 0 đáp án gõ tự do D-02)* |
| DT2-001 | Không khai band tuổi khi tạo hồ sơ — app không có khái niệm "trẻ em" (KP-01) | B |  | ĐÃ ĐÓNG |
| DT2-002 | Band 4–6 bị khoá ngoài: hướng dẫn 100% bằng chữ, viết nét + gõ chữ bắt buộc (KP- | B |  | ĐÃ ĐÓNG |
| DT2-003 | Không có điểm dừng phiên theo band, không có giới hạn thời gian mềm của phụ huyn | B |  | ĐÃ ĐÓNG |
| DT2-004 | Nội dung người lớn nằm sẵn trong kho chung, không cổng tuổi — hẹn hò ở stage 1 Z | B |  | CHỜ NGHIỆM THU *(đã điền ageBand 4.324/4.324 mục thật [4-6:1048, 7-11:2920, 12+:178, adult:178, missing:0], cắm hard gate verifyWordAgeBandGate vào đường nhập tự động runRepoAudit + ai-content-factory + test gieo đủ 2 đường PASS 4/4)* |
| DT2-005 | Bảng xếp hạng dùng "bạn cùng giải" GIẢ — tên trẻ em hardcode + XP mô phỏng (KP-0 | B |  | ĐÃ ĐÓNG |
| DT2-006 | Không có khu vực phụ huynh: 0 hồ sơ con, 0 báo cáo, 0 khoá nội dung (KP-06) | B |  | ĐÃ ĐÓNG |
| DT2-007 | Giọng trẻ rời thiết bị tới server Apple/Google qua Web Speech API — không thông  | B |  | ĐÃ ĐÓNG |
| DT2-008 | Tiếng Việt hướng dẫn/giải thích chưa theo chuẩn cho trẻ: 20% usageNoteVi chứa th | B |  | ĐÃ ĐÓNG |
| DT2-009 | Thông báo lỗi đổ lỗi cho người dùng + văn hành chính trẻ không hiểu (KP-09) | B | Đã viết lại toàn bộ thông báo lỗi mic/thu âm/ASR/AI tutor theo mẫu 3 phần không đổ lỗi (`GUARDRAIL_REFUSAL_VI`, `too-long`, `file-blocked`, `locked-out`, `cooldown` trong `aiGuardrail.ts`, kết hợp `recorder.ts` `YL-012/071` & `speechScore.ts`), gỡ 100% chuỗi quy lỗi/văn hành chính + `dt2009FriendlyErrors.test.ts` (2/2 PASS, quét tĩnh 0 vi phạm toàn `src/`) | CHỜ NGHIỆM THU |
| DT2-010 | Chưa có hoạt động ôn ở nhà / worksheet in được từ từ yếu của con (KP-10) | A |  | ĐÃ ĐÓNG |
| DT2-011 | Chưa có parent gate cho cài đặt nhạy cảm + chưa có trang "Dành cho phụ huynh" (K | B |  | ĐÃ ĐÓNG |
| DT2-012 | Bật lại AI live cho hồ sơ trẻ mà chưa có bộ lọc an toàn trẻ em riêng (KP-12) |  |  | CHƯA LÀM |
| DT2-013 | 15 file audio hội thoại điền khuyết đọc cả ký tự `___` thành tiếng "下划线" | C |  | ĐÃ ĐÓNG |
| DT2-014 | 64 file audio mồ côi thật (3,6%) — không xác định được nguồn sau 2 vòng khôi phụ | C |  | ĐÃ ĐÓNG |
| DT2-015 | 65 file gần khớp 0,80–0,92 — ánh xạ khả năng cao đúng nhưng chưa ai chốt | C |  | ĐÃ ĐÓNG |
| DT2-016 | 15 file từ đơn ZH nghi đọc sai + 4 file chưa kết luận — chờ nghe người thật | C |  | CHỜ NGHIỆM THU *(Vòng 2 xong đủ 9/9: sinh lại 8 file FAIL + chốt 着 w2-055 theo Gaia giữ pinyin 'zhe', sửa gloss sang trợ từ trạng thái và sinh lại audio thanh nhẹ zhe thật tách từ 坐着; giữ nguyên 10 file PASS; bằng chứng Whisper+F0+loudness trong dt2-016-round2-regen-results.json)* |
| DT2-017 | 4 IPA tiếng Anh sai xác nhận (gồm 1 ca mất 2 nguyên âm) | C |  | ĐÃ ĐÓNG |
| DT2-018 | Ký hiệu ɒ chỉ xuất hiện đúng 1 lần trong toàn bộ dữ liệu | C |  | CHỜ NGHIỆM THU *(đã thống nhất hiển thị chuẩn Anh-Mỹ /hɑːt/ kèm chú thích biến thể UK /hɒt/ trong englishIpaData.ts:38; 0 ký tự ɒ đơn độc trong toàn kho words.json EN + cổng cứng trong verify-content-readings.mjs)* |
| DT2-019 | Cache audio/strokes không có trần + không xin quyền lưu bền (nối YL-039) | A |  | ĐÃ ĐÓNG |
| DT2-020 | Font CJK vừa nặng vừa thiếu glyph; không có font Nhật | C |  | CHƯA LÀM |
| DT2-021 | Dữ liệu stage tải nguyên khối dù bài chỉ dùng 6 từ |  |  | CHƯA LÀM |
| DT2-022 | Romaji âm dài: quy ước ngầm theo nguyên âm chưa được công bố — 7 mục ō-macron lệ | C |  | CHỜ NGHIỆM THU *(công bố quy ước âm dài theo nguyên âm: ū/ā macron, ō gốc Nhật viết liền oo/ou, ō katakana giữ macron; đã sửa đủ 7 mục 大盛り oomori · 遠い tooi · 氷 koori · 大きい ookii · 多い ooi · 大雨 ooame · 省エネ shouene + cổng cứng checkJaLongVowelRomaji)* |
| DT2-023 | Họ っち viết 3 kiểu romaji trong 3 mục | C |  | CHỜ NGHIỆM THU *(trùng YL-029 đã ĐÃ ĐÓNG: 3/3 mục 抹茶 matcha · ストレッチ sutoretchi · 出張 shutchou đã thống nhất 1 kiểu + cổng cứng yl029_jaRomajiTchi = 0 lỗi)* |
| DT2-024 | 12 mục pinyin sai xác nhận (gồm cụm đa âm sai cách đọc theo ngữ cảnh) | C |  | CHỜ NGHIỆM THU *(đã sửa đủ 34 lượt trên 7 file: 遛狗 liú→liù ×19, 成为 wèi→wéi, 接种 zhǒng→zhòng ×2, 不得了 le→liǎo ×2, 睡觉 jué→jiào, 成绩 jī→jì, 麻将 jiāng→jiàng, 栅栏 shān→zhà, 照片 piān→piàn, 各奔东西 bēn→bèn, 咖哩 kā lī→kā lǐ ×2, 四个人 sì kǒu→sì gè, 着名→著名; cắm cổng cứng tầng câu checkZhSentencePolyphonePinyin 12 luật + test gieo thử)* |
| DT2-025 | Biến điệu 一/不 không có quy ước thống nhất trong toàn kho | C |  | CHƯA LÀM |
| DT2-026 | Quy ước thanh trung tính nửa vời | C |  | CHƯA LÀM |
| DT2-027 | Track nang-cao stage-1 dùng chính tả khác toàn app + 儿 hoá 3 kiểu viết | C |  | CHƯA LÀM |
| DT2-028 | Phiên âm câu ví dụ ngữ pháp EN bị cụt ở 11/16 câu — cụt có hệ thống theo unit | C |  | CHỜ NGHIỆM THU *(đã bổ sung IPA trọn câu cho đủ 11/11 câu unit 6–16 trong englishCourse.ts → 16/16 phủ trọn câu; cắm cổng cứng checkEnCoursePhonetics chặn phiên âm cụt + test gieo thử)* |
| DT2-029 | Một trường phiên âm chứa câu tiếng Việt thay vì IPA | C |  | CHỜ NGHIỆM THU *(đã sửa englishCourse.ts:869 sub='/wɪl fərˈɡet/'; cắm cổng cứng checkEnPhoneticsFormatAndCoverage chặn chữ tiếng Việt trong mọi trường phiên âm EN + test gieo thử)* |
| DT2-030 | Chữ phồn thể lẫn vào corpus giản thể: 21 lượt / 12 ký tự / 16 câu | C |  | ĐÃ ĐÓNG |
| DT2-031 | 10 ca cách đọc cấp câu JA sai thật (gồm 1 ca đọc sang từ khác hẳn) | C |  | ĐÃ ĐÓNG |
| DT2-032 | Không có cổng kiểm cách đọc ở TẦNG CÂU cho JA (cấp từ đạt 0% sai, cấp câu vẫn lọ | C |  | ĐÃ ĐÓNG |
| DT2-033 | 16 câu pattern `exampleTarget` không có trường reading | C |  | CHỜ NGHIỆM THU *(đã thêm exampleReading vào LangPattern [langTypes.ts] + điền đủ 16/16 câu trong japaneseCourse.ts + cắm thẳng vào cổng DP cấp câu DT2-032 → 4.390/4.390 cặp PASS)* |
| DT2-034 | Ký hiệu hàng ヴァ không thống nhất | C |  | ĐÃ ĐÓNG |
| DT2-035 | Readings của 2 track phụ khai knownPercent = 100 phẳng ở 100% bài (giá trị giữ c | C |  | ĐÃ ĐÓNG |
| DT2-036 | Kho câu ví dụ EN "loãng" ở cấp toàn kho: 8 khung chiếm 62% token, chỉ luân chuyể | C |  | CHƯA LÀM |
| DT2-037 | Gloss không nhất quán đáng lo ở 19 nhóm headword (gồm 4 ca mâu thuẫn thật) | C |  | ĐANG LÀM |
| DT2-038 | 7 câu khuôn trích nguyên dạng từ điển viết thường cho 7 ngày trong tuần | C |  | CHỜ NGHIỆM THU *(đã viết hoa đủ 7 ngày Monday..Sunday ở content/en/stage-1/words.json & đồng bộ 7 key trong public/audio/en/manifest.json giữ 100% phủ audio; cắm cổng cứng checkEnWeekdayCapitalization)* |
| DT2-039 | Phủ audio EN/JA sụp sau stage 1: câu ví dụ 5.346 câu gần như 0%, từ vựng stage 2 *(sinh full bằng Edge theo lệnh user 09/12; huỷ D-11)* | C |  | ĐÃ ĐÓNG |
| DT2-040 | 66 file audio mồ côi + 16 mục manifest thừa trỏ tới text không còn tồn tại *(K đã shard header MP3 ZH/EN/JA + giữ 100% file + bắt MP3 hỏng gieo thử, không nới trần 60s)* | C |  | ĐÃ ĐÓNG |
| DT2-041 | 4 ca lỗi dịch thật ở lớp dịch VI của ZH (gồm ca sai số tiền 500 → "ba nghìn tệ") | C |  | CHỜ NGHIỆM THU *(đã sửa đủ 4 ca: 五百→"năm trăm tệ" ở nang-cao/stage-2/lessons.json, 2 ca sót chữ Hán 收款→"thu tiền" ở bct/stage-2 readings & words, 初一→"lớp bảy" ở stage-4/words.json + cắm cổng cứng checkZhViTranslationClean chặn CJK lọt vào bản dịch VI)* |
| DT2-042 | Hai kho từ EN trùng khái niệm không phối hợp: 16 cặp xác nhận cứng, không trường | C |  | CHƯA LÀM |
| DT2-043 | Kho câu ví dụ JA bị MỘT khung duy nhất chiếm 49,9% — chỉ luân chuyển 13 types xu | C |  | CHƯA LÀM |
| DT2-044 | 27 từ mang giá trị tần suất sentinel (1.000.000 / 9.999) do tra corpus trượt | C |  | CHỜ NGHIỆM THU *(đã xoá tường minh 27 giá trị sentinel 1.000.000/9.999 ở stage-1..4 + 45 giá trị phẳng 150 ở nang-cao/stage-1/words.json = 72 mục; cắm cổng cứng checkNoSentinelFrequencies chặn sentinel & khối phẳng >=50%)* |
| DT2-045 | TOÀN BỘ tính năng nét chữ chết: file dữ liệu đặt tên `#U<hex>.json`, code xin `< | K |  | ĐÃ RÚT |
| DT2-046 | Dữ liệu nét thiếu 48 ký tự của 2 track (phủ 89,3%) và 37 dạng bộ thủ Kangxi *(đí | K |  | ĐÃ ĐÓNG |
| DT2-047 | Ảnh chia sẻ og-image và icon-512 sản xuất xong nhưng chưa từng được nối dây | K |  | ĐÃ ĐÓNG |
| DT2-048 | [ĐÃ RÚT LẠI — KHÔNG PHẢI LỖI] Font 'Be Vietnam Pro' khai đứng đầu chồng font UI  |  |  | ĐÃ RÚT |
| DT2-049 | IndexedDB mở lỗi → app rơi lặng lẽ sang DB trong RAM: toàn bộ tiến độ mất khi re | B | Đã xuất `renderMemoryFallbackBannerHtml()` (kèm lý do `getMemoryFallbackReason()` & bộ đếm lỗi lưu trữ), hiển thị cảnh báo mất-lưu-trữ tức thì trên `OnboardingScreen` (ngay lúc khởi động), `AppShell` (`[data-shell-storage-warning="ram-fallback"]`) và `renderFocusShell` (trong bài học) + `dt2049MemoryFallbackUi.test.ts` (2/2 PASS; kết hợp nền `db.ts` của A) | CHỜ NGHIỆM THU |
| DT2-050 | contentVault gộp mọi lỗi nạp thành `null` + throttle tự kích hoạt: một điểm mù h | K |  | ĐÃ ĐÓNG |
| DT2-051 | Giao diện ghi "phát âm bản xứ" trong khi ~75% từ và ~100% câu ví dụ EN/JA là giọ | C |  | ĐÃ ĐÓNG |
| DT2-052 | Số nét khai tay trong radicals.json lệch quy ước của chính kho dữ liệu nét (2/18 | K |  | ĐÃ ĐÓNG |
| DT2-053 | firestore.rules chỉ cho phép `backup_v2` nhưng code ghi `backup_v3` — sao lưu đá | K |  | ĐÃ ĐÓNG |
| DT2-054 | Service worker cache-first tuyệt đối cho /audio/ và /strokes/, không đường vô hi | K |  | ĐÃ ĐÓNG |
| DT2-055 | Thanh thị giác thanh điệu Chặng 0 ép hiển thị 100% trong khi dữ kiện ghi 0/4 bài | B |  | ĐÃ ĐÓNG |
| DT2-056 | Họ ghi localStorage nuốt lỗi 100% im lặng: tiến độ EN/JA + ngân hàng lỗi mất nga | A |  | ĐÃ ĐÓNG |
| DT2-057 | Merge đồng bộ kiểu max/union làm HỒI SINH tiền tệ đã tiêu, không thu hồi được gì | A |  | ĐÃ ĐÓNG |
| DT2-058 | Backup đám mây hỏng/không qua kiểm hợp lệ bị ghi đè bằng local trơn trong lúc đồ | A |  | ĐÃ ĐÓNG |
| DT2-059 | Clamp sanitize cắt trúng số dư HỢP LỆ của người học nặng, rồi ghi ngược giá trị  | A |  | ĐÃ ĐÓNG |
| DT2-060 | Streak freeze mua được bằng gems nhưng KHÔNG có đường tiêu thụ — tính năng giữ c | B |  | ĐÃ ĐÓNG |
| DT2-061 | Nút "Hồi ngay" Tim ở ZH nạp đầy MIỄN PHÍ — thiếu hẳn lệnh trừ gems mà EN/JA có | B |  | CHƯA LÀM *(Tab B dừng chờ Gaia chốt hướng: bỏ phạt Tim/50 Ngọc cả 3 ngôn ngữ theo BAO-CAO-TONG-HOP #4 & YL-011 hay thêm chặn + 50 Ngọc ở ZH?)* |
| DT2-062 | Hết Tim ở ZH không chặn gì — chỉ hiện banner, trong khi EN/JA chặn cứng bằng màn | B |  | CHƯA LÀM *(Tab B dừng chờ Gaia chốt hướng cùng DT2-061)* |
| DT2-063 | Nhãn thưởng trên UI lệch với thứ được cộng thật: toast rương ZH ghi "+25 Xu" như | B |  | ĐÃ ĐÓNG |
| DT2-064 | Theta IRT không có vòng đời: không đường reset trong production, không khoá theo | A |  | ĐÃ ĐÓNG |
| DT2-065 | XP Boost chạy theo thời gian thực từ lúc kích hoạt nhưng không áp cho bài đang h | B |  | ĐÃ ĐÓNG |
| DT2-066 | Vòng farm XP/gems không giới hạn: không trần ngày, không chống trùng theo bài, c | A |  | ĐÃ ĐÓNG |
| DT2-067 | Phủ tiến độ quest ngày lệch hệ thống: ôn FSRS, thi thử, Match/Radio/Stories ZH v | A |  | ĐÃ ĐÓNG |
| DT2-068 | Kế toán XP phiên ôn FSRS mất đối xứng: thoát giữa chừng mất sạch XP phiên (trạng | A |  | ĐÃ ĐÓNG |
| DT2-069 | Trần nhận thưởng quest ngày chỉ theo THIẾT BỊ, không theo tài khoản + khoá ngày  | A |  | ĐÃ ĐÓNG |
| DT2-070 | Năm cơ chế nữa khoá cứng vào đồng hồ máy (streak, boost, XP tuần, XP ngày, thẻ F | A |  | ĐÃ ĐÓNG |
| DT2-071 | Kinh tế gems lạm phát cấu trúc: nguồn ~800–900/tuần ở nhịp học thật, toàn repo c | A |  | ĐÃ ĐÓNG |
| DT2-072 | "Chữ ký chống sửa" điểm thi thử + envelope backup là FNV-1a với salt ghi cứng tr | K |  | ĐÃ ĐÓNG |
| DT2-073 | Yubao Score (kèm nhãn tương đương chứng chỉ HSK 4+ · B2 · N3+) tính từ danh sách | A |  | ĐÃ ĐÓNG |
| DT2-074 | Mẫu số Score nhỏ hơn khoá học thật ~3,4–3,6 lần: người học thật chỉ xong stage 1 | A |  | ĐÃ ĐÓNG |
| DT2-075 | Store quest ngày không khoá theo tài khoản: tiến độ + claim rò rỉ giữa các tài k | A |  | ĐÃ ĐÓNG |
| DT2-076 | Không có bất kỳ đường xoá dữ kiện nào trong app + merge không tombstone — xoá ở  | A |  | ĐÃ ĐÓNG |
| DT2-077 | Đua đọc-ghi trong cùng một máy: học tiếp trong lúc sync đang bay bị bản chụp đầu | A |  | ĐÃ ĐÓNG |
| DT2-078 | Nhập file sao lưu cũ ghi đè tức thì, không merge/không xác nhận/không so mốc thờ | A |  | ĐÃ ĐÓNG |
| DT2-079 | Ngân hàng lỗi EN/JA đuổi mục mù số lần sai (cắt đuôi theo thứ tự chèn) — chẩn đo | A |  | ĐÃ ĐÓNG |
| DT2-080 | Theta "nói" chỉ có đường tăng: attempts nói hoặc tự xác nhận đúng vô điều kiện,  | A |  | ĐÃ ĐÓNG |
| DT2-081 | Band support tự bật lại pinyin/gợi ý đè lựa chọn tay của người dùng (ZH: lặp lại | B |  | ĐÃ ĐÓNG |
| DT2-082 | Chip streak hiển thị chuỗi cũ sau ngày nghỉ — trường lưu sẵn không được tính lại | B |  | ĐÃ ĐÓNG |
| DT2-083 | Nút "tắt bài nói 1 giờ" ngay trong bài không lọc lại queue của chính phiên đang  | B |  | ĐÃ ĐÓNG |

## Ghi chú nghiệm thu lượt 4 (Gaia, 09/12/2026 — snapshot b5c56a9)

- **DT2-059 — ĐÃ ĐÓNG:** clamp sanitize nâng lên 5.000.000 XP / 500.000 Ngọc; bản đọc bị clamp gắn cờ `wasClamped` và sync từ chối ghi ngược lên cloud (mã `cloud-backup-clamped`, 0 lần ghi, cloud nguyên byte). Probe độc lập: backup 600.000 XP / 60.000 Ngọc khôi phục + sync giữ nguyên; 10^9 bị kẹp đúng trần mới.
- **DT2-066 — ĐÃ ĐÓNG:** trần + dedup tại điểm nghẽn `recordStudyActivity` (trần ngày 600 XP / 35 Ngọc, review 120 XP/ngày, lặp bài lần 2 = 25% XP + 0 Ngọc, lần 3+ = 0; placement 1 lần/ngôn ngữ 0 Ngọc; boost miễn phí từ legendary 1 lần/ngày); 18/18 điểm gọi production truyền `activityKey` + `source`; Review chỉ trả cho thẻ đến hạn theo đồng hồ tin cậy. Probe độc lập của Gaia: kênh farm mạnh nhất cũ (Review kho 60, nhịp 2s/thẻ) sụp từ 41.850 Ngọc/giờ xuống 12 Ngọc/giờ; legendary x10 lần còn 394 XP / 31 Ngọc.
- **DT2-069 — ĐÃ ĐÓNG:** `claimedIds` vào `LangCloudBackup.dailyQuests` (export/merge/import theo tài khoản), khoá ngày theo đồng hồ tin cậy; máy B đăng nhập cùng tài khoản không nhận trùng; chỉnh đồng hồ ±3 ngày không reset trần ngày.
- **DT2-070 — ĐÃ ĐÓNG:** `trustedClock` — neo server (Firestore `serverUpdatedAt`), tiến theo đồng hồ đơn điệu `performance.now()`, vạch cao nhất đã thấy lưu bền; áp cho streak, XP ngày, XP tuần, boost (kèm kẹp mốc boost tương lai khi merge), FSRS due và snooze bài nói. Test ±3 ngày: streak/XP ngày/XP tuần/queue due không đổi, boost/snooze hết hạn theo thời lượng thật.
- **DT2-071 — GIỮ CHỜ NGHIỆM THU (chưa đạt):** phần nguồn đạt (quest 70 → 40 Ngọc/ngày, Ngọc = XP/10 thay XP/4, trần ngày; hồi Tim miễn phí còn trả thưởng đã bịt: 0 Ngọc, XP ≤ 10, ≤ 2 lần/ngày; mô phỏng nguồn tuần ~297 so với 800–900 cũ). THIẾU: hai sink mới (`buyXpBoostWithGems` 80 Ngọc, `buyPracticePassWithGems` 60 Ngọc) có **0 điểm gọi production** — mới ở tầng service + test, chưa có đường UI nào cho người dùng mua; tỉ lệ sink/nguồn 35–85% công bố chỉ đo bằng mô phỏng qua các hàm chưa nối dây. Yêu cầu: nối UI cho ít nhất các sink đã làm (hoặc một sink lặp lại được khác) rồi nghiệm thu lại.
- **Phần CI của Khối K (commit 1c77af4, thuộc DT2-040 đã đóng):** trần riêng của test DT2-040 nâng 20_000 → 60_000 ms kèm ghi chú lý do trong code; full `npm test` trên máy Gaia: 104/104 test, 21 file — hai lượt liên tiếp xanh sạch (62,45s và 62,04s, exit 0; test DT2-040 chạy 39,9s ở lượt cuối, vượt trần cũ 20s nên bản vá là cần thiết thật). Món nợ trần test khép.

## Ghi chú phối hợp file dùng chung — Tab B (Cụm Tuổi + Phụ huynh, 09/12/2026)

- **File dùng chung đã chạm (chỉ bổ sung trường hồ sơ/UI không đụng engine Khối A):** `src/services/db.ts` (`SettingsRecord.ageBand/sessionLimitMinutes/lockedTracks/voiceCloudAllowed`), `src/services/srsEngine.ts` (chỉ thêm key vào `TRACKED_SETTINGS_FIELDS` và kẹp track an toàn), `src/services/securityGuard.ts` (validate tương thích ngược cho trường hồ sơ mới), `src/services/authService.ts` (merge LWW các trường hồ sơ mới), `src/components/AppShell.ts` (ẩn bảng xếp hạng với hồ sơ trẻ + hiển thị badge nhóm tuổi). Không có tab nào khác đang ở trạng thái ĐANG LÀM trên các file này tại thời điểm sửa.

## Ghi chú nghiệm thu lượt 5 (Gaia, 09/12/2026 — snapshot 0b60592)

- **DT2-064 — ĐÃ ĐÓNG:** theta IRT có vòng đời đủ: attempts placement không đốt hệ số K (cả 2 engine truyền `isPlacement`), cuối placement khởi tạo theta sạch (`initBrainFromPlacement` nối ở cả Duo/Lang Lesson, stage 3 → θ 0,9, stage 4 → 1,35); khoá theo uid + key v2 tách 3 ngôn ngữ (probe Gaia: làm hỏng key EN, ZH/JA nguyên vẹn); sanitize chặn Infinity/NaN/bộ đếm lệch; theta vào cloud backup + khôi phục nguyên vẹn; decay >3 ngày xả streak, >14 ngày kéo theta về 0; nút "Đặt lại mức độ thích ứng (IRT)" ở Profile.
- **DT2-067 — ĐÃ ĐÓNG:** phủ quest đủ hai chiều: FSRS (ReviewScreen ghi quest Bài học), MockTest/Match/Radio/Stories/HanziLab/PinyinLab đều nối `recordDailyQuestProgress`; legendary chỉ ghi highAcc khi acc thật ≥ 90% ở cả 2 engine; phiên hồi Tim và placement bị loại khỏi credit quest ở cả 2 engine; 4 công thức accuracy hết mặc định 100 khi mẫu số 0.
- **DT2-068 — ĐÃ ĐÓNG:** XP phiên ôn ghi theo từng thẻ ngay khi chấm (`reviewCardAndAward` trong ReviewScreen; bản ghi cập nhật `res.card` thay bản cũ, token thế hệ + reset bộ đếm khi đổi bộ lọc). Kiểm độc lập: thoát sau 5/10 thẻ giữ đúng 30 XP; đổi bộ lọc ôn tiếp 5 thẻ EN tổng đúng 60 XP, ôn lại thẻ chưa đến hạn 0 XP; đường production chấm lại = 0 XP. Quan sát phụ (không chặn): gọi API bằng object thẻ stale (đường UI không đi qua) còn lọt +2 XP qua luật credit lặp 25% của DT2-066.
- **DT2-073 — ĐÃ ĐÓNG:** Score hết đếm độ dài danh sách trần: bộ lọc theo danh mục khoá học (khoá ma t99999/u99/chuỗi rác → Score 0); mock-best là store có chữ ký — probe Gaia: sửa tay JSON không chữ ký bị bỏ qua (mockBestPct = 0); nhãn đổi thành "Tiến độ nội bộ · Chặng X (Mục tiêu ...)", bỏ tuyên bố tương đương chứng chỉ; nhận rương thành check-and-set ngay lúc bấm ở cả 2 màn hình path (hết nhận trùng qua tab/render cũ).
- **DT2-074 — GIỮ CHỜ NGHIỆM THU (chưa đạt trọn):** mẫu số đã khớp khoá học thật (Gaia đếm độc lập từ dữ liệu: ZH 302 = 218 micro + 84 comp/story/radio, 729 chữ Hán phân biệt khớp tuyệt đối; EN 292 = 260 micro + 32 story/radio; JA 291 = 259 + 32; EN 44 IPA khớp) và học hết stage 1 chỉ đạt dải Chặng 1 (probe ZH: 18 điểm). NHƯNG bộ lọc khoá của DT2-073 (`VALID_LANG_STEP_RE`) chỉ nhận step s1–s14 trong khi unit EN/JA thật có 15–18 micro (EN u10/u11/u14 = 18; JA mọi unit 16–17) → khoá hợp lệ đếm được tối đa 256/292 (EN) và 256/291 (JA), thành phần bước trần 53/60, Score của người học xong 100% EN/JA trần 113/120 thay vì 120 (ZH đạt đúng 120). Cần nới dải step trong bộ lọc theo số micro thật từng unit rồi nghiệm thu lại.
- **DT2-075 — ĐÃ ĐÓNG:** các store tiến độ/thưởng khoá theo uid (`accountScopedKey`, scope đặt khi đăng nhập/xoá khi đăng xuất trong authService), IndexedDB dùng chung được dọn khi đăng xuất; kiểm A → khách → B → A: B và khách trắng hoàn toàn, A quay lại nguyên vẹn (quest claim, rương, node, lang progress, mock-best, theta). Khoá còn dùng chung chỉ là tuỳ chọn thiết bị (theme, giọng đọc, device id, đồng hồ tin cậy).
- **DT2-076 — ĐÃ ĐÓNG:** Profile có nút "Xóa toàn bộ tiến độ" kèm hộp xác nhận → `resetAllProgressAndCloud` xoá local + cloud (deleteDoc 1 lần); tombstone thắng merge union/max: máy cũ giữ backup trước-xoá merge/sync vào cloud đã tombstone → dữ kiện đã xoá không hồi sinh, local máy cũ tự dọn sạch; tài khoản khác cùng máy không ảnh hưởng.
- **DT2-078 — ĐÃ ĐÓNG:** `importBackupSafely` so `exportedAt` với mốc local (`isOlderThanLocal`); replace bằng file cũ bị chặn khi chưa xác nhận tường minh (`requiresConfirmation`); UI Profile chỉ đi đường gộp an toàn + bắt buộc kiểm chữ ký toàn vẹn và báo rõ khi file cũ hơn; nhập file cũ theo gộp: tiến độ mới hơn ở cả 3 ngôn ngữ + stability/due FSRS giữ nguyên từng giá trị.
- **DT2-079 — ĐÃ ĐÓNG:** mục lỗi EN/JA/ZH mang `misses` + `missTimestamps` + `sessionDates` (đủ dữ kiện ngưỡng); đuổi mục ở local và merge đều ưu tiên số lần sai (ZH `sortAndCapZhMistakes` dùng ở nạp/lưu/merge; merge EN/JA kiểm bằng probe hợp nhất 75 mục: mục sai 5 lần cũ nhất vẫn sống sót); ngưỡng "3 lần sai qua 2 buổi" tính đúng cả 3 ngôn ngữ (3 lần cùng buổi = chưa đạt, thêm 1 lần ngày khác = đạt).
- **DT2-080 — ĐÃ ĐÓNG:** theta nói hai chiều thật: lượt tự xác nhận được gắn cờ `selfConfirmed` từ cả 2 màn hình bài học → không nuôi theta.speak (đếm riêng `selfConfirmedSpeakCount`); ASR sai ghi `ok:false` kéo theta.speak giảm (probe Gaia: ASR đạt tăng, tự xác nhận đứng yên, ASR trượt giảm); match-pairs bị loại khỏi cập nhật theta ngay trong `recordBrainAttempt` production.
- **DT2-039 — ĐÃ ĐÓNG:** census độc lập trên snapshot: EN 4.607 file = 4.607 mục manifest (0 thiếu, 0 mồ côi, file nhỏ nhất 9.216 B), JA 5.107 = 5.107 (nhỏ nhất 6.480 B); diff cây git b5c56a9 → 2df4d32: EN +4.054, JA +4.055 file mới — khớp tuyên bố; `qa:audio` PASS (0 gãy tham chiếu, 0 mồ côi, 0 manifest thừa) và phủ EN/JA mọi stage 0–4 đều 100% (từ vựng + câu ví dụ stage 2–4 = 100%, vượt tiêu chí 99%). Chép kiểm faster-whisper độc lập (khoá ngôn ngữ, cắt lặng, mẫu ngẫu nhiên chỉ từ file mới): EN 24/24 đạt (23/24 khớp tuyệt đối; 1 ca Whisper nghe "B2" thành "V2"); JA 24/24 đạt ở mức phát âm sau chuẩn hoá kana (mức chữ thô 16/24 — cả 8 ca lệch đều là Whisper chọn kanji đồng âm: おもてなし↔表なし, 疲労↔拾う, 買って↔勝手, 我慢↔がまん...; 0 ca TTS đọc sai thật).
- **YL-040 — ĐÃ ĐÓNG:** `release-meta.json` đóng dấu commit SHA lúc build (vite.config, `GITHUB_SHA`); đối chiếu live: yubao.online đang chạy đúng HEAD 0b60592 — commitSha, swSha256, indexSha256 và audioFilesCount 16.496 khớp snapshot; cổng parity chạy thật: `--expected-sha` đúng → PASS, SHA cũ 7ff7e24 → FAIL đúng mã `STALE_COMMIT_SHA`; workflow `monitor-live.yml` cron mỗi 6 giờ + chạy tay; route `#/status` + StatusScreen + releaseMonitor (fetch no-store); bộ test release gates 9/9 đạt.
- **DT2-071 — GIỮ CHỜ NGHIỆM THU (kiểm lại lượt 5, vẫn chưa đạt):** hai sink `buyXpBoostWithGems` / `buyPracticePassWithGems` vẫn **0 điểm gọi production** (chỉ định nghĩa trong `srsEngine.ts` + test Cụm 2; không có Cửa hàng Ngọc hay nút mua nào trong AppShell/màn hình). Yêu cầu cũ giữ nguyên: nối UI mua thật rồi nghiệm thu lại.
- **Cổng chung lượt 5:** build PASS; `qa:content` PASS (0 lỗi); `qa:audio` PASS; `qa:strokes` PASS (223/223 bộ thủ, HTTP 13/13); `prereq:check` PASS. Full `npm test`: 116/117 ở cả 3 lượt chạy trên máy Gaia — test duy nhất đỏ là test cổng DT2-040 trong `audioBlockGates.test.ts` **timeout 60.000 ms** khi chạy song song (kho MP3 tăng gấp đôi 8.383 → 16.496 sau DT2-039 làm thời gian quét phình theo); chạy riêng file đó đạt 5/5 trong ~7s và bản CLI `qa:audio` tương đương PASS — đây là món nợ trần test hạ tầng (đề xuất Khối K: nới trần riêng hoặc tách phần quét khỏi suite song song), không phải lỗi của các mã nghiệm thu lượt này.


## Ghi chú nghiệm thu lượt 6 (Gaia, 09/12/2026 — snapshot origin/main mới nhất)

- **YL-005 — ĐÃ ĐÓNG:** prompt-first 3 nấc (đáp án không lộ ở nấc 1–2, `sanitizeHintAgainstAnswerLeak`); lượt retry sau khi xem đáp án bị loại khỏi theta/attempts/FSRS/XP ở cả 2 engine (Duo/Lang) và thống kê phiên tách 3 loại (đúng lần đầu / sau gợi ý / đã xem đáp án). Probe độc lập của Gaia: attempt `seenAnswerRetry` đúng → theta và attempts đứng yên, chỉ tăng `seenAnswerRetryCount`.
- **YL-006 — ĐÃ ĐÓNG:** `recordBrainAttempt` loại tuyệt đối sự kiện nhiễu (`untaught`, `untaught-distractor`, `systemError`, `seenAnswerRetry`, `ungraded`/`selfConfirmed`) trước khi chạm theta/FSRS; β hiệu chuẩn theo từng `itemId` từ dữ liệu sạch (`itemBetaMap` + `recalibrateItemBetasFromCleanLog`). Probe Gaia: untaught/systemError sai → theta/attempts không đổi; lượt thường sai → attempts +1 và theta đổi đúng skill.
- **YL-007 — ĐÃ ĐÓNG:** chấm pinyin 2 lớp theo thanh bề mặt sau biến điệu (`computeSurfaceTones`: 3+3, 不, 一). Probe Gaia: 你好 → [2,3]; 不是 → [2,4]; 一个 → [2,4]; 一起 → [4,3]; 我很好 → [2,2,3]; 谢谢 → [4,5]; gõ `nǐ hǎo` cho 你好 → `toneError` + `diagCode = zh.write.tone.2->3`; gõ không dấu `ni hao` không còn tính đúng.
- **YL-008 — ĐÃ ĐÓNG:** quick-speak không còn đường tự xác nhận tính ĐẠT: cả 2 màn hình ghi trạng thái riêng "chưa chấm được" (không cộng correct/combo, không nuôi theta.speak), nút đổi nhãn "Tiếp tục (chưa chấm được — thiếu ASR)", tổng kết phiên tách 3 loại nói kèm % chưa chấm. Probe Gaia: attempt `ungraded + selfConfirmed` → theta.speak đứng yên, `ungradedSpeakCount` tăng.
- **YL-009 — ĐÃ ĐÓNG:** `buildToneIdentifyQuestion` có đáp án "Thanh nhẹ" (5) riêng, dùng thanh bề mặt. Probe Gaia: từ thanh nhẹ âm đầu (吧 `ba`) → đáp án `5` (không ép về 1); 妈妈 → `1` hợp lệ vì âm đầu thật là thanh 1; 谢谢 → `4`.
- **YL-050 — ĐÃ ĐÓNG:** FSRS là lịch ôn duy nhất: 1 hằng số `FSRS_RETENTION_CONFIG` duy nhất (lõi 0,90 / phụ 0,85) trong `srsEngine.ts`; thẻ đến hạn + thẻ gắn tag `mistake` được tiêm vào phiên Duo chính qua `getUnifiedDueCardsForSession` (không chỉ ở ReviewScreen); mistakeBank đồng bộ 2 chiều với thẻ FSRS (view trên FSRS). Probe Gaia: 1 item = đúng 1 thẻ/lịch chính tắc (`matchingCardCount = 1`), mistake gắn tag trên cùng thẻ, thẻ xuất hiện trong hàng đợi due của phiên.
- **DT2-001 — ĐÃ ĐÓNG:** band tuổi vào hồ sơ (`parentProfileStore` + `ageBandPolicy`), có mặt trong danh sách trường backup đám mây của `authService`, hồ sơ cũ chuẩn hoá về band an toàn (`7-11`); test dt2001AgeBand đạt.
- **DT2-002 — ĐÃ ĐÓNG:** band 4–6 học trọn bài ZH/EN chỉ bằng nghe + chạm hình (nút ≥ 76px), không viết nét/gõ chữ bắt buộc, không phạt Tim; test dt2002PreschoolMode đạt.
- **DT2-003 — ĐÃ ĐÓNG:** điểm dừng phiên theo band (mặc định 8 phút cho 4–6) + màn hình nghỉ không phạt, bảo toàn tiến độ; giới hạn mềm của phụ huynh áp dụng ngay phiên kế; test dt2003SessionLimit đạt.
- **DT2-011 — ĐÃ ĐÓNG:** parent gate chặn 100% cài đặt nhạy cảm (đổi band, bật gửi giọng, xoá tiến độ) khi chưa qua cổng + trang "Dành cho phụ huynh"; test dt2011ParentGate đạt.
- **DT2-006 — GIỮ CHỜ NGHIỆM THU (trả lại Tab B):** chức năng đạt (test dt2006ParentArea chạy đạt: khu phụ huynh, hồ sơ con, báo cáo tuần từ dữ kiện thật), NHƯNG file test của chính mã này làm gãy cây gộp: `tsc --noEmit` trên snapshot gộp báo đúng 2 lỗi `TS2322: Type '"tone"' is not assignable to type 'DistractorRelationTag | undefined'` tại `src/services/dt2006ParentArea.test.ts:136` và `:214` (dùng `diagTag: 'tone'` không thuộc hợp lệ — tag đúng dạng `tone-only`), khiến `npm run build` (tsc && vite build) đỏ. Yêu cầu Tab B: sửa 2 điểm này (đổi sang tag hợp lệ hoặc nới kiểu), nghiệm thu lại khi `tsc --noEmit` sạch và `npm run build` PASS trên cây gộp. Cảnh báo cũ của Khối K là đúng và vẫn còn nguyên.
- **YL-021 — ĐÃ ĐÓNG:** cổng nội dung cắm CI thật: `.github/workflows/deploy-pages.yml` chạy `qa:content`, `qa:audio`, `qa:strokes`, `qa:regression`, `qa:profile`, `npm test` và build trước bước deploy (deploy `needs: build`). Gaia gieo thử lỗi nội dung (sửa hanzi 1 từ trong `content/stage-1/words.json`) → `qa:content` exit 1 với "Hard gate errors > 0 (1)"; khôi phục → exit 0.
- **YL-036 — ĐÃ ĐÓNG:** `qa:profile` PASS với sai lệch 0; Gaia đếm độc lập trên snapshot: 16.496 MP3 và 1.588 file nét — khớp hồ sơ build; cổng tự đối chiếu số file chạy trong CI (bước `qa:profile` ở deploy-pages.yml).
- **YL-117 — ĐÃ ĐÓNG:** cổng `qa:regression` đọc động danh sách ĐÃ ĐÓNG từ chính bảng này và quét test đang chạy (loại skip/todo): kết quả 33/33 mã đã đóng có test giữ lỗi, 0 mã thiếu; cổng đã cắm vào CI.
- **YL-118 — ĐÃ ĐÓNG:** phát hành nguyên tử: bản dựng sinh `release-meta.json` + `release-manifest.json` (releaseId + bundleDigest + bộ phiên bản SW/Vault/Audio); client đối chiếu manifest no-store và khi lệch thì purge toàn bộ cache SW (`YUBAO_ATOMIC_PURGE`) nạp lại trọn bộ — không còn trạng thái nửa cũ nửa mới; test releaseOpsGates đạt.
- **YL-122 — ĐÃ ĐÓNG:** có workflow rollback riêng (nhận target ref bản tốt + lý do, kiểm QA trên ref đích, build, verify artifact rồi mới deploy) + bộ lệnh local `ops:snapshot` / `ops:rollback` / `ops:verify-dist`. Gaia diễn tập trọn vòng trên bản dựng thật: snapshot bản tốt → làm hỏng `dist/sw.js` + xoá 1 file nét → `ops:verify-dist` FAIL đúng mã `SW_HASH_MISMATCH` (exit 1) → `ops:rollback` khôi phục (bản hỏng được lưu vào `failed-build/`) → verify lại PASS (`ok: true`).
- **YL-044 — ĐÃ ĐÓNG (theo xử lý rủi ro của Tab N, Gaia kiểm độc lập):** 2 file EN hỏng cũ (`587d3a6421b9.mp3`, `41cb3ed1351e.mp3`) đã xoá; 2 câu o'clock đã sinh lại (`7369c5422dd3.mp3` 15.696 B cho "I wake up at seven o'clock.", `6348ab7d232f.mp3` 24.624 B cho "...three o'clock works well for me.") và manifest trỏ đúng; khóa manifest chứa backslash = 0 (quét parsed keys EN + JA); cổng `verify-audio-integrity` chặn tái diễn.
- **YL-047 — ĐÃ ĐÓNG (theo xử lý rủi ro của Tab N, Gaia kiểm độc lập):** nguyên nhân mù đo đã khoá cứng trong cổng `scripts/audio-qa-gate.mjs` (buộc `language === 'zh'` → `ASR_LANGUAGE_NOT_LOCKED`, buộc cắt lặng → `ASR_SILENCE_NOT_TRIMMED`) và test `audioBlockGates.test.ts:253-257` khẳng định cả 2 mã lỗi; phần tồn dư 19 file chờ nghe người thật đã tách sang DT2-016 (đang thi công) nên không trùng sổ.
- **YL-049 — ĐÃ ĐÓNG:** vế cổng kiểm audio 5 lớp + ASR-ngược đã hoàn thành và chạy trong CI (`scripts/audio-qa-gate.mjs`, `audioBlockGates.test.ts`, `qa:audio` ở deploy workflow — đều PASS ở lượt này); vế tiền đề "đóng băng Edge, chuyển kênh Azure/Google theo D-11" hết hiệu lực theo quyết định user ngày 09/12/2026 (chốt Edge TTS, huỷ D-11) — rủi ro gián đoạn của Edge được theo dõi tiếp tại YL-124.
- **YL-058 — ĐÃ ĐÓNG dạng CHẤP NHẬN RỦI RO (user duyệt 09/12/2026, theo đề xuất Tab N + nghiệm thu lượt 6 của Gaia):** API lỗi thời duy nhất (ScriptProcessorNode) đã có fallback; việc thay bằng AudioWorklet nằm ở YL-012; mở mã mới nếu Apple công bố khai tử API app đang dùng.
- **YL-142/143/144 — ĐẶC TẢ ĐÃ DUYỆT:** `docs/audit/SPEC-THANH-DIEU.md` đạt đủ: hiện trạng đo thật (1.315 từ ZH, ma trận cặp thanh 4×4 đủ 16 ô, khớp âm tiết 1.533/1.585 câu), thiết kế dữ liệu/luồng, bước thi công chia theo tab (A/B/C/K), tiêu chí nghiệm thu định lượng từng giai đoạn; tuân thủ D-07 (cấm tuyệt đối ASR chấm thanh, có test tĩnh chặn import), D-13 (PCM chỉ trong RAM, 0 byte lên server), D-14 (0 đồng); GĐ3 (YL-144) khoá cứng sau cổng D-08 (≥300 bản thu người Việt chấm tay, κ ≥ 0,80, split speaker-disjoint 60/40, holdout ≥85%, chấm sai khẳng định ≤8%, uncertain ≤20%, cờ `ENABLE_AUTO_F0_TONE_GRADING = false`). Ba mã giữ CHƯA LÀM chờ thi công theo đặc tả.
- **YL-148 — ĐÃ RÚT:** thí điểm A/B Azure F0 vs Google Neural2 — tiền đề chết theo quyết định user 09/12/2026 (dẹp đăng ký Azure/Google, chốt Edge TTS, huỷ D-11).
- **YL-149 — ĐÃ RÚT:** lịch sinh lại audio 0 đồng ~2 tháng qua kênh free tier chính thức — tiền đề chết cùng quyết định trên; việc sinh full EN/JA đã hoàn thành bằng Edge tại DT2-039.
- **Cổng chung lượt 6:** full `npm test` 149/149 PASS (29 file — gồm cả `audioBlockGates` chạy 40,9s, dưới trần 60s ở lượt này); `qa:content` PASS; `qa:audio` PASS (0 gãy/0 mồ côi, ZH phủ 100%); `qa:strokes` PASS (HTTP 13/13); `qa:regression` PASS 33/33; `qa:profile` PASS. `tsc --noEmit`: còn đúng 2 lỗi, cả hai ở `dt2006ParentArea.test.ts` (xem DT2-006 ở trên) → `npm run build` đỏ ở bước tsc (vite build đơn lẻ PASS, dist dùng cho diễn tập YL-122 được sinh bằng `vite build`).

## Ghi chú nghiệm thu lượt 7 (Gaia, 09/12/2026 — snapshot origin/main sau merge của Tab K)

- Cổng chung trên cây gộp: `npm run build` PASS (tsc --noEmit 0 lỗi); full test 196/197 PASS — 1 ca đỏ `domChaosAllScreens` là lỗi khởi tạo module khi chạy song song, chạy riêng đạt 4/4 (nợ hạ tầng test song song, không tính lỗi mã); qa:content / qa:audio / qa:readings / qa:strokes / qa:regression (51/51) / qa:profile (17.820 MP3, sai lệch 0) / qa:secrets (0/162) / qa:xss (0/93) / qa:domain-tls đều PASS; prereq:check khớp 100%.
- ĐÓNG 25 mã trong 33 mã chờ: YL-010/013/014/029/033/034/041/045/067/102/120/121/125/134/136, DT2-005/006/008/014/015/017/019/030/071/074. DT2-006 đạt vì tsc sạch + build PASS trên cây gộp. DT2-071 đạt: 2 nút mua trong Cửa hàng Ngọc gọi đúng hàm qua DOM test (trừ đúng 80/60 Ngọc). DT2-074 đạt: đếm độc lập theo micro-unit EN 292/292, JA 291/291 (mẫu số khớp, đạt chuẩn 120/120). YL-134 chỉ đóng vế code (env + cổng secret); vế Console chờ user thao tác.
- GIỮ CHỜ NGHIỆM THU 8 mã, đã ghi tiêu chí kiểm lại trong báo cáo lượt 7: DT2-010 (worksheet chưa có nút in ở khu phụ huynh — 0 điểm gọi production), DT2-004 (thiếu trường ageBand/cổng quét nhạy cảm ở qa:content), DT2-007 (nút mic AiTutorScreen gọi Web Speech không qua cổng đồng ý), YL-028 (còn 2 ca pinyin dính ở trường mnemonic ngoài vùng quét của cổng), YL-073 (55 ca đa âm lệch: 32 ca chưa có kết luận, 5 file sinh lại FAIL chưa xử lý), DT2-016 (0/19 kết luận nghe người thật — verdict hiện tại là nhãn máy "chờ tai người"), YL-119 (chưa có hạ tầng failover thật — chờ user chốt phương án trong CDN-FAILOVER-PROPOSAL), YL-133 (hàm AES-256-GCM có 0 điểm gọi production, IndexedDB chưa mã hoá, khoá lưu plaintext cùng nơi dữ liệu; tuyên bố "AES-256-GCM" trong XU-LY-RUI-RO không khớp code).
- Nhóm (a) XU-LY-RUI-RO: đóng thêm 21 mã có bằng chứng phủ đúng (YL-060/068/069/072/074/075/076/077/079/080/081/083/085/086/087/089/092/094/098/115/128; trong đó YL-086/089/094/128 đủ điều kiện sau khi YL-010, DT2-006, DT2-005, YL-041 đạt ở lượt này/lượt 6). Giữ nguyên YL-108 (phụ thuộc YL-119 chưa đạt), YL-129 (phụ thuộc DT2-004 chưa đạt), YL-138 (phụ thuộc DT2-007 chưa đạt).
- Nhóm (d): rút 5 mã hết ý nghĩa YL-062/107/112/114/116 (tiền đề đã chết, bằng chứng đo trong báo cáo lượt 7).
- Nhóm (b): 12 mã chấp nhận rủi ro (YL-061/065/088/093/095/106/109/123/124/126/131/139) chờ user duyệt — không tự đóng. (YL-058 đã đóng dạng chấp nhận rủi ro ở lượt 6.)
- Đặc tả Tab N đạt chuẩn, đã ghi chú duyệt cho YL-145/146/147 (SPEC-BOT-LOI), YL-150/151/152 (SPEC-BACKFILL), YL-153/154/155/156 (SPEC-VONG-HOC) — chờ thi công.
- Tổng sau lượt 7: 98 ĐÃ ĐÓNG · 9 ĐÃ RÚT · 8 CHỜ NGHIỆM THU · 123 CHƯA LÀM/ĐANG LÀM.

## Ghi chú nghiệm thu lượt 8 (Gaia, 09/12/2026 — snapshot origin/main HEAD 983f044)

- Cổng chung trên cây gộp: tsc --noEmit 0 lỗi; npm run build PASS; full vitest chạy song song 219/224 (4 file đỏ do tranh chấp tài nguyên trên máy yếu — chạy riêng đều PASS: dt2007VoicePrivacy 4/4, learnerSimulation300 6/6, audioBlockGates 10/10 trong ~37s); qa:content / qa:audio / qa:readings / qa:strokes / qa:profile / qa:secrets / qa:xss / qa:assets / qa:anonymity / qa:domain-tls / prereq:check đều PASS; qa:loudness PASS (17.820 file, 0 vi phạm, spread p95–p05 = 1,59 dB).
- NGOẠI LỆ CỔNG: qa:regression ĐANG ĐỎ — 21 mã đóng ở lượt 7 theo nhóm (a) (YL-060/068/069/072/074/075/076/077/079/080/081/083/085/086/087/089/092/094/098/115/128) chưa được đăng ký test giữ lỗi vào cổng YL-117 (phủ 78,4% trên 97 mã được đếm). Việc của Khối K: đăng ký đủ 21 mã để cổng xanh trở lại. Nghi ngờ liên quan: bản live yubao.online tại thời điểm kiểm (16:33) vẫn ở commit 374328e, CHƯA deploy HEAD 983f044 — cần kiểm tra workflow deploy (có thể bị chặn bởi cổng đỏ hoặc đang xếp hàng).
- ĐÓNG 22 mã: YL-052/082/091/110/113/130/133/137, DT2-007/010/031/032/034/035/047/055/060/063/065/081/082/083. Nổi bật: YL-133 đạt trọn tiêu chí đọc thô (probe fake-indexeddb độc lập: store chỉ có ciphertext yb-aesgcm-v1, khoá non-extractable ở DB riêng, di trú plaintext cũ tự nâng cấp); DT2-007 đạt (toàn repo chỉ còn 3 điểm gọi recognizeOnce, tất cả qua 1 cổng requestVoiceCloudGate; test start=0 khi bị chặn 4/4); DT2-010 đạt (nút in worksheet có điểm gọi production thật tại ParentAreaScreen + test DOM bấm nút 1/1).
- ĐẠT VẾ ENGINE, giữ CHỜ NGHIỆM THU chờ Tab B: YL-096 (chờ UI DeleteAccountModal), YL-132 (chờ UI YL-153 + vòng nghe YL-154).
- KHÔNG ĐẠT, giữ CHỜ NGHIỆM THU kèm tiêu chí kiểm lại trong báo cáo lượt 8: DT2-004 (thiếu ageBand trên dữ kiện thật 0/4.324 + cổng chưa cắm đường nhập), YL-056 (purge >=80% chưa nối dây production), YL-028 (còn 24 token dính ở trường phụ, cổng mù trường phụ), YL-073 (55 ca: 0 disposition, 23 sinh lại — 18 PASS/5 CHECK, >=32 ca chưa xử lý), DT2-016 (gói nghe thử không tồn tại trong repo — chờ user nghe, không đóng). YL-119 giữ nguyên chờ user quyết đề xuất failover.
- Sản phẩm Tab N: BANG-QUYET-DINH-RUI-RO.md khớp 12/12 mã đã đóng (lệch hồ sơ nhỏ: tham chiếu YL-139 lệch số dòng ProfileScreen.ts:329 vs :298 — cần N sửa số dòng). 12 mã nhóm (b) ghi "chờ user duyệt" trong ghi chú lượt 7 là trạng thái TẠI THỜI ĐIỂM lượt 7; sau đó user đã uỷ quyền và Gaia đã đóng cả 12 (xem trạng thái từng dòng). 13 SPEC mới (YL-039/042/043/048/064/078/084/100/111/135/140/141 + YL-046) đều ĐẠT CHUẨN — đã ghi chú duyệt trên từng dòng, chờ thi công.
- Tổng sau lượt 8: 132 ĐÃ ĐÓNG · 9 ĐÃ RÚT · 8 CHỜ NGHIỆM THU · 89 CHƯA LÀM.
