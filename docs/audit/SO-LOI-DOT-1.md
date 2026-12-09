# SỔ LỖI ĐỢT 1 — YUBAO LANG (HỢP NHẤT)
Lập: 09/12/2026 · Người lập: agent hợp nhất (Gaia điều phối) · Bản code đối chiếu: main tải 08/12/2026
Nguồn hợp nhất: phase1.md · phase2.md (+work2/) · failure-mode-atlas.md · applicability-round1.md · BAO-CAO-TONG-HOP.md (mục 3, 4, 7–17, đã áp đính chính kiểm chứng vòng 1–2) · learner-tracking-design.md · tone-teaching-research.md · audio-standard-research.md · pilot-package.md

## 0. BẢNG TỔNG KẾT

**Tổng số mục sau khử trùng: 155** — Nhóm A (lỗi cần sửa): **140** (50 mục chi tiết YL-001…YL-050 + 90 mục atlas dạng bảng gọn YL-052…YL-141) · Nhóm B (xây mới): **15** (YL-142…YL-156).

| Theo mức độ | P0 | P1 | P2 | P3 | Tổng |
|---|---|---|---|---|---|
| Số mục | **12** | **73** | **66** | **4** | **155** |

| Theo cụm triển khai | Cụm 1 nền dữ liệu | Cụm 2 cửa vào/mic | Cụm 3 cổng nội dung & vận hành | Cụm 4 audio 0 đồng | Cụm 5 độ sâu |
|---|---|---|---|---|---|
| Số mục | 15 | 10 | 88 | 22 | 20 |

**Trạng thái Nhóm A:** 52 mục ĐÃ XẢY RA (có bằng chứng trên bản hiện tại) · 88 mục NGUY CƠ (cơ chế đã kiểm chứng, chưa ghi nhận ca thật). *(Đếm lại sau rà nhất quán 09/12 — bản đầu ghi 51/89 vì chưa tính YL-129 đã nâng trạng thái.)*

**10 mục đầu bảng (toàn bộ là P0):**
1. **YL-001** — Rò rỉ đáp án nhiễu ZH: pool = toàn stage, thi từ chưa học trong stage
2. **YL-039** — Safari ITP xoá dữ liệu học local sau 7 ngày (nhóm tab Safari) — rủi ro mất trắng tiến độ
3. **YL-015** — Câu ví dụ ZH rò rỉ từ stage sau: 30,4% tổng, S1 44,8% · S2 48,9%
4. **YL-031** — Bao phủ HSK chỉ ~54%; stage 4 chỉ có 34/599 từ HSK4
5. **YL-012** — Mic thu âm lỗi trên iPhone/iPadOS (6 điểm gãy trong recorder.ts)
6. **YL-010** — Onboarding 7 màn chặn cửa vào người mới
7. **YL-005** — Phản hồi lộ trọn đáp án + retry biết trước vẫn tính qua
8. **YL-006** — IRT/FSRS hiệu chuẩn lệch vì dữ liệu nhiễu
9. **YL-022** — Câu BCT có 2 option giống hệt nhau, chọn một bản bị chấm sai
10. **YL-145** — (Nhóm B) Bot theo dõi lỗi GĐ1: nền dữ liệu cho cổng phân tích item, re-optimize FSRS và đo KPI

**Quyết định còn chờ user chốt: 14 quyết định (D-01…D-14)** — liệt kê đầy đủ ở Mục C cuối sổ: 6 quyết định của bot theo dõi lỗi (D-01…D-06), duyệt module thanh điệu (D-07), nguồn tập hiệu chuẩn GĐ3 (D-08), nhãn HSK4 (D-09), nhãn CEFR/JLPT (D-10), làm tay 14 bước đăng ký free tier + gửi key (D-11), quyền thương mại đầu ra Azure F0 (D-12), chính sách vòng đời bản thu giọng (D-13), xác nhận bỏ thu người thật vì ngân sách 0 đồng (D-14).

### Cách đọc sổ
- **Mã YL-###** là mã duy nhất sau khử trùng. Cột "Nguồn gốc" ghi mọi mã nguồn đã gộp (P1-xx = phase1, P2-xxx = phase2, PLAT/AUD/DATA/ACC/ACAD/PERF/OPS/BEH/SEC = atlas, QĐn = quyết định thiết kế trong applicability-round1).
- **Mức độ:** P0 = sai dạy học trực tiếp / mất dữ liệu / quy mô hệ thống · P1 = cao · P2 = trung bình · P3 = nhẹ.
- **Trạng thái:** ĐÃ XẢY RA = đã có bằng chứng trên bản app/dữ liệu hiện tại · NGUY CƠ = cơ chế đã kiểm chứng nhưng chưa ghi nhận ca thật trên người dùng của app.
- **Cụm triển khai** theo applicability-round1 mục Phần 2: **Cụm 1** nền dữ liệu (DAG/taught_set + bot GĐ1) · **Cụm 2** cửa vào + gỡ phạt + sửa mic · **Cụm 3** cổng nội dung + backfill + vận hành/dữ liệu · **Cụm 4** audio 0 đồng · **Cụm 5** độ sâu.
- **Nghiệm thu:** mọi mục đóng chỉ khi Gaia kiểm lại đạt tiêu chí ghi ở mục đó; sửa lỗi bắt buộc kèm test tự động giữ lỗi (luật đóng lỗi đã chốt).
- Các mục atlas không có mục riêng chi tiết được liệt kê dạng bảng gọn ở cuối Nhóm A — trường đầy đủ 9 mục của chúng nằm tại failure-mode-atlas.md (ghi rõ số mục), không chép lại để tránh phình sổ.

---

# NHÓM A — LỖI CẦN SỬA TRÊN APP HIỆN TẠI

## A1. Cụm 1 — Nền dữ liệu: lộ trình, bộ sinh bài, dữ liệu học

### YL-001 · Rò rỉ đáp án nhiễu ZH: pool = toàn bộ stage, thi từ chưa học trong stage
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** `DuoLessonScreen.ts:209` nạp `stagePool` = toàn bộ từ của stage (S1 = 395 từ) ngay từ bài đầu; `pickSmartDistractors` (duoSessionGenerator.ts:473, lọc ở :486-495) chỉ loại đáp án đúng/trùng hanzi/trùng nghĩa/đồng âm, **không lọc theo bài đã học**; cùng topic chỉ là +30 điểm ưu tiên mềm. Ngoại lệ duy nhất: gentle-beginner S1 topic 1. (Nguồn: P2-LEAK-05; ACAD-01; applicability QĐ1.)
- **Việc cần làm:** sinh `prereq-map.json` tự động từ curriculum + lessons (cấm sửa tay); `getTaughtSet(user)` = hợp `newWords` các bài đã hoàn thành + bài hiện tại; `pickSmartDistractors` nhận thêm `allowedPool` = taught_set, stagePool chỉ còn là dự phòng khi taught_set < 4 từ và mọi lần dùng dự phòng phải gắn cờ `untaught-distractor`.
- **Nghiệm thu:** validator trong `npm test` mô phỏng sinh phiên cho 4 stage × mọi topic × mọi lessonIndex × 20 seed → **leakage = 0**; CI fail nếu prereq-map lệch curriculum.

### YL-002 · Rò rỉ đáp án nhiễu EN/JA: pool cấp unit vẫn chứa từ chưa dạy theo step, không có lọc cứng "đã dạy"
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** `pickSmartLangDistractors` (langCourseEngine.ts:554-610) chỉ cộng điểm ưu tiên (cùng unit +35, cùng stage +18), stage suy từ `Math.ceil(unitId/4)`; khi mergedWords < 6 thì fallback về `allCourseWords` toàn 4 stage. *(Đính chính kiểm chứng vòng 3 — chạy hàm thật với dữ liệu thật: pool bài học chính thực tế là cấp unit ~93 từ, vẫn chứa từ chưa dạy theo step chứ không phải toàn khoá; 3 đường phụ EN/JA có fallback toàn khoá về cấu trúc nhưng đo thật rò rỉ chéo stage ≈ 0 — ôn lỗi 0/5.415, hồi tim 0/720 — nhờ điểm ưu tiên. Bản trước ghi "3 đường phụ rút nhiễu cả 4 stage" là sai phạm vi: phía ZH ôn lỗi chỉ nạp stage 1+2, hồi tim chỉ stage 1, và ZH không có đường nhiễu FSRS. Lỗi cốt lõi còn lại: không có lọc cứng taught_set ở đường chính.)* (Nguồn: P2-LEAK-08; verification-round3.)
- **Việc cần làm:** áp cùng cơ chế taught_set/allowedPool như YL-001 cho engine EN/JA ở đường chính; bỏ fallback toàn khoá (thiếu nhiễu thì giảm số option, không bốc từ chưa học); đường phụ giữ nguyên cơ chế ưu tiên nhưng thêm lọc cứng taught_set làm chốt chặn.
- **Nghiệm thu:** mô phỏng sinh phiên EN/JA như YL-001 → leakage = 0 trên đường chính; đường phụ giữ mức đo ≈ 0 và có test giữ lỗi.

### YL-003 · Câu nghe ở buổi ôn lỗi/hồi tim ZH có thể chứa 2 đáp án đồng âm
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (lỗ hổng cơ chế trong code)
- **Bằng chứng:** `buildVariedMistakeSession` / `buildHeartRecoverySession` không loại từ đồng âm → câu NGHE có thể có 2 đáp án phát âm giống hệt （他/她/它 đều tā). Bộ sinh chính đã chặn, hai đường phụ thì không. ZH có 19 nhóm exact-pinyin cùng stage. (Nguồn: P2-ANS-05; P2-DIS-01.)
- **Việc cần làm:** dùng chung bộ lọc đồng âm của bộ sinh chính cho mọi đường sinh câu nghe; test giữ lỗi cho ca 他/她/它.
- **Nghiệm thu:** quét mô phỏng các phiên mistakes/recover-heart: 0 câu nghe có ≥2 option trùng pinyin tuyệt đối.

### YL-004 · Picker không xuất thẻ quan hệ chẩn đoán (relationTags)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (thiếu dữ kiện trong code)
- **Bằng chứng:** cả hai picker chấm điểm quan hệ tường minh (cùng topic +30 · cùng bộ thủ +26 · cùng từ loại +14 · trùng âm tiết đầu +40/+22...) nhưng chỉ trả `WordItem[]` — quan hệ bị vứt tại chỗ; đo thật: 100% từ đích có ≥3 ứng viên mang quan hệ mạnh, tone-only có cho 43–52% từ đích. Thiếu hẳn các quan hệ: tone-only tách initial/final-only · homophone-as-distractor có thẻ · lookalike-char · near-synonym/sense-overlap · antonym · grammar-form · keigo-register (JA). (Nguồn: P2-DIS-03; applicability Phần 0 + mục Bot.)
- **Việc cần làm:** `pickSmartDistractors`/`pickSmartLangDistractors` trả kèm `relation` (quan hệ thắng thế + điểm) cho từng nhiễu; DuoOption thêm `diagTag?`; bài tiền biên soạn suy thẻ ngược tại runtime từ words.json. Đây là **điều kiện tiên quyết của bot theo dõi lỗi (YL-145)**.
- **Nghiệm thu:** 100% nhiễu trong phiên mô phỏng mang ≥1 diagTag hợp lệ; bộ ca kiểm chuẩn phân loại đúng (nhiễu tone-only → mã zh.listen.tone.*).

### YL-005 · Phản hồi khi sai lộ trọn đáp án + retry biết trước đáp án vẫn tính qua
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** luồng chính khi sai: báo sai → lộ đáp án đúng qua `explainVi` + coach → khoá item → bản sao retry cuối phiên (đã biết đáp án; sai ở retry vẫn qua). Mọi số liệu "làm lại đúng" bị thổi phồng. Đồng thời phản hồi hiện tại là recast thuần, không có nấc gợi ý tự sửa (prompt-first). (Nguồn: P2-EX-06; applicability QĐ4.)
- **Việc cần làm:** prompt-first 3 nấc (nấc 1 đánh dấu vị trí lỗi từ diff · nấc 2 gợi ý metalinguistic dùng kho SmartMistakeCoach/prebakedTraps · nấc 3 mới hiện đáp án); dạng sản xuất phải tự sửa đúng mới xong item; trắc nghiệm cho chọn lại 1 lần trước khi hiện đáp án; retry cuối phiên không tính là "đúng lần đầu" trong mọi thống kê.
- **Nghiệm thu:** test luồng: sai 1 câu gõ → đáp án đúng không xuất hiện ở nấc 1–2; thống kê phiên tách riêng đúng-lần-đầu / đúng-sau-gợi-ý / đúng-retry.

### YL-006 · IRT/FSRS hiệu chuẩn lệch vì dữ liệu nhiễu (lỗi hệ thống bị tính thành lỗi người học)
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA (cơ chế đang chạy; atlas xếp nguy hiểm #2)
- **Bằng chứng:** `recordBrainAttempt` chỉ nhận {lang, kind, ok, isHardVariant} — không itemId, không đáp án đã chọn; độ khó β gắn theo 16 loại câu hỏi, không theo item; dữ liệu đầu vào bị nhiễm bởi YL-001/002 (thi từ chưa dạy), YL-005 (retry thổi phồng), YL-008 (tự xác nhận qua bài). Hệ thống tính lỗi của đề/bộ chấm thành lỗi người học rồi tự củng cố thành lộ trình sai kéo dài, vô hình. (Nguồn: ACAD-13; applicability Phần 0.)
- **Việc cần làm:** sau khi YL-001/002/005/008 sửa xong: gắn β theo item (dữ liệu từ attemptLog của bot YL-145); sự kiện `untaught` không bao giờ tính là lỗi người học; giai đoạn chuyển tiếp: hạ trọng số dữ liệu lịch sử nhiễm khi hiệu chuẩn.
- **Nghiệm thu:** hiệu chuẩn lại trên dữ liệu sạch: phân bố tỉ lệ đúng-lần-đầu theo stage nằm trong dải 75–85% mục tiêu; báo cáo đối chiếu β-item với tỉ lệ sai quan sát không còn lệch hệ thống ở các item từng rò rỉ.

### YL-007 · Chấm pinyin xoá cả dấu thanh — sai thanh vẫn được tính đúng
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** `normalizePinyinInput` (translationGrader.ts:20-31) xoá cả dấu thanh lẫn số thanh trước khi so. Hệ quả kép: không chấm oan nhưng phá chẩn đoán thanh điệu — dữ liệu lỗi thanh không bao giờ được ghi nhận từ dạng bài gõ pinyin. (Nguồn: P2-EX-01.)
- **Việc cần làm:** chấm 2 lớp: lớp âm (không thanh) và lớp thanh riêng; sai thanh ghi sự kiện chẩn đoán thanh, điểm xử lý theo thiết kế module thanh (không tính đúng hoàn toàn).
- **Nghiệm thu:** ca kiểm: gõ đúng âm sai thanh → kết quả ghi nhận là lỗi thanh (không phải "đúng"), sự kiện attemptLog mang mã zh.*.tone.*.

### YL-008 · Quick-speak: nút tự xác nhận cho qua 100% không chấm
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** ngưỡng ASR cứng 70% nhưng nút "Xác nhận đã thu âm" cho qua 100% không chấm gì (DuoLessonScreen.ts:1776; LangLessonScreen.ts:1290) → dữ liệu "đã nói đạt" bị nhiễm lượt tự xác nhận. (Nguồn: P2-EX-05.)
- **Việc cần làm:** lượt tự xác nhận ghi trạng thái riêng `self-confirmed` (không tính là đạt ASR, không vào hiệu chuẩn); giữ nút làm dự phòng mềm khi mic/ASR chết (đi cùng YL-012).
- **Nghiệm thu:** thống kê nói tách 3 loại: đạt ASR / dưới ngưỡng / tự xác nhận; tỉ lệ tự xác nhận hiển thị được trong báo cáo phiên.

### YL-009 · Bài tone-identify ép đáp án thanh nhẹ (neutral tone) = Thanh 1
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** duoSessionGenerator.ts ~dòng 876 ép đáp án thanh nhẹ thành "Thanh 1" — chấm sai khái niệm: thanh nhẹ không phải thanh 1. (Nguồn: P2-EX-04.)
- **Việc cần làm:** thanh nhẹ là đáp án riêng ("thanh nhẹ") hoặc loại các mục thanh nhẹ khỏi dạng bài này cho tới khi có đáp án đúng khái niệm.
- **Nghiệm thu:** bộ ca kiểm gồm từ thanh nhẹ → không ca nào bị chấm theo khóa "Thanh 1".

## A2. Cụm 2 — Cửa vào, gỡ phạt, mic, nói

### YL-010 · Onboarding 7 màn chặn cửa vào của người mới
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** OnboardingScreen.ts có 7 màn (step 0–6); router.ts:65 ép route onboarding khi `onboardingDone=false`; cộng cổng Chặng 0 cho người chọn "mới bắt đầu". Auth mặc định đã là guest, không ép đăng nhập — "tường" thực tế là onboarding + cổng này. (Nguồn: BEH-01; applicability QĐ2; BAO-CAO mục 3.)
- **Việc cần làm:** rút onboarding xuống ≤2 màn bỏ qua được (ngôn ngữ + mức, mặc định zh/mới bắt đầu); cho vào thẳng Bài 1 trước, onboarding đầy đủ làm sau; kiểm đường link-account để tiến độ guest không mất khi đăng nhập lần đầu.
- **Nghiệm thu:** test tự động trên bản build: cold start → câu hỏi đầu tiên của Bài 1 hiển thị với ≤2 lần chạm, không màn đăng nhập, ≤2 màn trung gian; e2e: làm 1 bài ở guest → đăng nhập → tiến độ còn nguyên.

### YL-011 · Cơ chế phạt đang bật: trừ tim, hồi tim bằng gem, streak freeze bán gem
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** sai trừ tim (DuoLessonScreen/LangLessonScreen: `hearts - 1`, `heartEmptyPrompt`); hồi tim 50 gem (`HEART_REFILL_GEM_PRICE`, srsEngine.ts:6) + mode recover-heart; streak freeze 150 gem (tối đa 2). Đây là đúng các cơ chế nghiên cứu đã kết luận phản sư phạm và cấm. (Nguồn: applicability Phần 0 + QĐ4/QĐ10; BEH-05 cho mặt streak.)
- **Việc cần làm:** bỏ trừ tim + bỏ HEART_REFILL + đổi recover-heart thành phiên ôn thường; bỏ bán streak freeze (phần streak xem YL-041).
- **Nghiệm thu:** grep `hearts`/`HEART_REFILL` trong code chạy = 0 kết quả ngoài test di tích; không còn đường code nào trừ tài nguyên vì trả lời sai.

### YL-012 · Mic thu âm lỗi trên iPhone/iPadOS — 6 điểm gãy trong recorder.ts
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA (user báo trực tiếp 04:29 09/12/2026)
- **Bằng chứng:** chỉ một service thu âm `src/services/recorder.ts`, dùng ở DuoLessonScreen.ts:330 và LangLessonScreen.ts:282. 6 điểm gãy (applicability mục riêng, đã áp đính chính kiểm chứng vòng 2): (1) ScriptProcessorNode deprecated là đường PCM chính — buffer toàn 0 → `empty-or-silent` và thông báo đổ lỗi người dùng "micro có thể đang bị tắt tiếng hoặc bạn bấm Dừng quá sớm"; (2) trạng thái AudioContext `interrupted` (chỉ iOS) không được xử lý, có nhánh `start()` trả false với `lastError = null` → thông báo vô định; (3) MediaRecorder trên iOS xuất `audio/mp4` AAC (có từ iOS 14.5 — KHÔNG phải iOS 17 như bản trình đầu), rủi ro ở bước phát lại/đóng gói/chấm file mp4; (4) manifest `display: standalone` là đường rủi ro cao nhất cho getUserMedia; (5) chấm ASR phụ thuộc Siri & Dictation bật trên máy, tắt là chết lặng không chỉ đúng nguyên nhân; (6) không có level meter — mic chết chỉ biết sau khi bấm Dừng.
- **Việc cần làm (đúng thứ tự của applicability):** AudioWorklet làm đường PCM chính + kiểm tra lặng sớm sau 300–500ms tự chuyển đường trong cùng phiên thu (worklet → ScriptProcessor → MediaRecorder); xử lý `interrupted` như `suspended`, mọi nhánh fail phải có mã lỗi; level meter trực tiếp từ mẫu PCM; thông báo lỗi đúng bệnh (ASR không khả dụng phải chỉ đích danh Siri & Dictation); dự phòng cuối: hạ cấp mềm "nghe mẫu + tự đọc + tự xác nhận".
- **Nghiệm thu:** ma trận máy thật bắt buộc: iPhone iOS 16 + iPhone iOS 17/18 × {tab Safari, standalone} — thu 5 giây → nghe lại được → chấm ASR chạy (máy bật Dictation) → ca cuộc gọi chen ngang (interrupted) có thông báo đúng bệnh. Verdict máy thật mới đóng lỗi.

### YL-013 · Điểm % phát âm giả + suy luận lỗi thanh từ ASR
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** pronunciationCoach.ts:411 hiển thị pill "Độ khớp: X%"; DuoLessonScreen.ts:1692 câu nói luôn được tính đúng kèm "Phát âm đạt X% (n/m chữ chuẩn)". Điểm % suy từ bản chép ASR — mà ASR tự sửa lỗi thanh trong 41,9–64,6% trường hợp (TingYin, đã kiểm chứng vòng 1) → % này là ảo giác tiến bộ và vi phạm lệnh cấm dùng ASR chấm thanh. (Nguồn: applicability QĐ9 + Phần 0; ACAD-14; ACAD-15 một phần.)
- **Việc cần làm:** gỡ toàn bộ hiển thị % gắn với phát âm; giữ phần diff ký tự của speechScore cho âm/vần với diễn đạt "máy nghe ra thành…"; riêng thanh chỉ hiện mức "chưa chắc chắn" hoặc không hiện cho tới khi có F0 (YL-143/144); kết quả nói không vào điểm % tổng.
- **Nghiệm thu:** grep giao diện không còn chuỗi "%" gắn phát âm; ca kiểm đọc sai có chủ đích → phản hồi chỉ ra ký tự sai, không hiện %.

### YL-014 · Pinyin mặc định tắt cho người mới bắt đầu
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (user bắt được ở đợt kiểm trước)
- **Bằng chứng:** BAO-CAO mục 3 — một trong hai lỗi P0 user trực tiếp bắt: lộ trình người mới thi từ/ngữ pháp chưa dạy kèm pinyin mặc định tắt.
- **Việc cần làm:** mặc định bật pinyin cho stage đầu/người mới; tắt là lựa chọn chủ động trong cài đặt theo stage.
- **Nghiệm thu:** tài khoản mới vào bài ZH stage 1: pinyin hiển thị mặc định ở từ/câu mẫu (trừ dạng bài kiểm tra nghe/đọc có chủ đích ẩn, có ghi rõ).

## A3. Cụm 3 — Cổng nội dung, dữ liệu nội dung, vận hành & dữ liệu người học

### YL-015 · Câu ví dụ ZH rò rỉ từ stage sau ở quy mô lớn
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** đo toàn bộ 1.585 câu ví dụ của 1.315 từ (số đo là mức tối thiểu): **482/1.585 câu (30,4%) có rò rỉ** — S1 226/505 = 44,8% · S2 194/397 = 48,9% · S3 62/379 = 16,4%; token rò rỉ 810/11.625 = 6,97%; 9,49% token ngoài từ điển app. Mục tệ nhất: ví dụ của 地铁 (S1) "地铁站就在前面！" 75% token thuộc S2. Danh sách 30 mục nặng nhất: work2/zh-leakage-worst.csv. (Nguồn: P2-LEAK-01; ACAD-16. Số 26%/412 câu của vòng áp dụng là đo mẫu theo ngưỡng khác — số toàn diện này thay thế.) *(Kiểm chứng vòng 3 — đo lại độc lập bằng thước HSK 2.0 chính thức thay stageOf nội bộ: **48,6% tổng** — S1 63,8% · S2 66,8% · S3 48,5%. Chênh là do định nghĩa: thước cũ đo "từ app chưa dạy", thước HSK đo "từ vượt cấp HSK" — app xếp nhiều từ HSK cao vào stage sớm (S1 chứa 83 từ HSK cao hơn) và hư từ phổ biến bị HSK xếp cấp cao （对 = HSK4, 吧/要 = HSK2). Cả hai thước đều kết luận rò rỉ nghiêm trọng; số 30,4% là thước dùng cho nghiệm thu nội bộ, 48,6% là thước đối chiếu chuẩn ngoài.)*
- **Việc cần làm:** cắm coverage gate (YL-021) rồi sửa dữ liệu theo đợt stage 1→4: viết lại câu chỉ dùng taught_set của stage đó, hoặc hạ stage từ gây rò (đi cùng YL-017); ngoại lệ tên riêng phải gắn cờ duyệt.
- **Nghiệm thu:** coverage gate chạy trên repo = 0 câu vi phạm (trừ danh sách ngoại lệ tên riêng có chữ ký duyệt); đo lại toàn bộ: tỉ lệ câu rò rỉ mọi stage = 0%.

### YL-016 · Bài đọc ZH rò rỉ + trường knownPercent là số ước lượng sai lệch
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** 126 đoạn readings: 26,2% đoạn có rò rỉ, 12,7% đoạn nặng; S2 là điểm nóng: 72,2% đoạn có rò rỉ, 38,9% đoạn nặng, 4,54% token. 32 bài tự khai `knownPercent` lệch tuyệt đối trung bình 3,6 điểm %, tối đa 11,0; r-t5 khai 100% đo thật 91,7% (bài S1 duy nhất rò rỉ thật). (Nguồn: P2-LEAK-02; P2-LEAK-03.) **Vòng giả định H4 (hypothesis-round1): giả định "lệch tăng đơn điệu theo stage" BỊ BÁC ở dạng gốc** (|lệch| TB: 1,56 → 3,49 → 4,48 → 3,43, gãy ở S4 vì bài S4 chứa nhiều token ngoài từ điển nhất kéo số đo thật xuống) — nhưng thiên hướng **khai THẤP hơn thật là hệ thống** (23/32 bài; 7 bài lệch 0 do hiệu ứng trần 100%), và nếu loại token ngoài từ điển thì độ lệch có tăng đơn điệu tới 7,40 ở S4.
- **Việc cần làm:** tính knownPercent bằng máy từ taught_set tại thời điểm build (cấm khai tay); **chốt quy ước xử lý token ngoài từ điển cho knownPercent (đặc biệt S4) trước khi tính**; sửa các đoạn rò rỉ S2 trước.
- **Nghiệm thu:** knownPercent hiển thị = số máy tính theo quy ước đã chốt, sai lệch 0; readings mọi stage: 0 đoạn nặng, tỉ lệ đoạn rò rỉ → 0 sau đợt sửa.

### YL-017 · Nguyên nhân gốc rò rỉ: hư từ cơ bản bị xếp stage quá cao
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** top từ vượt stage dùng tràn ở stage thấp: 美 (S3, 20 lần), 把 (S3, 16), 常常 (S4 — w4-028, 14 lần, dùng từ S1–S3 kể cả trong readings S2 không gắn isNew), 子 (S3, 12), 得 (S2, 10), 该/就/张/每 (9)... Đây là lỗi phân stage dữ liệu, không phải lỗi viết câu. (Nguồn: P2-LEAK-04.)
- **Việc cần làm:** rà danh sách hư từ/từ chức năng toàn kho, hạ stage hoặc dạy sớm các từ cơ bản; KHÔNG viết lại 482 câu để né lỗi phân stage.
- **Nghiệm thu:** sau phân lại stage: đo lại YL-015/YL-016 — phần rò rỉ do nhóm từ này gây ra biến mất mà không sửa câu; danh sách từ đổi stage có duyệt nội dung.

### YL-018 · Câu ví dụ EN rò rỉ + 43–51% token nội dung nằm ngoài từ điển app
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** tỉ lệ câu ví dụ chứa từ stage cao hơn (ví dụ chính): S1 35,0% · S2 37,6% · S3 18,1%; sàn cứng sau khi loại nhiễu tách-cụm thành ngữ: S1 8,6% · S2 9,6% · S3 1,4%. 43–51% token nội dung không thuộc bất kỳ stage nào — chủ yếu là chữ của template (natural 756, hear 751, feels 292 lượt). Mục nặng nhất: S1 `citizen` — "Global citizens appreciate cultural diversity." (Nguồn: P2-LEAK-06.)
- **Việc cần làm:** coverage gate áp cho EN (đi cùng YL-021, kho gồm cả englishCourse.ts — xem YL-020); viết lại ví dụ chính S1/S2 theo taught_set; giảm chữ template ngoài từ điển.
- **Nghiệm thu:** đo lại toàn bộ ví dụ chính EN: rò rỉ stage = 0%; tỉ lệ token ngoài từ điển giảm xuống mức chỉ còn tên riêng/thành ngữ đã gắn cờ.

### YL-019 · Ví dụ bị template chi phối (EN 59%; JA tiêm từ N3 vào mọi mục)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** EN: 59% câu ví dụ khớp mẫu template. JA: câu ví dụ #2 của mọi mục đều là `会話で「X」をよく使います。` — chứa 会話 (stage 4/N3, 1.022 lượt) và よく (S2). Sau khi loại template, rò rỉ thật của ví dụ chính JA: S1 21,2% · S2 14,7% · S3 7,1%. (Nguồn: P2-LEAK-07.) **Vòng giả định H2 (hypothesis-round1) phân rã nguồn rò rỉ: JA 90,4% lượt token rò rỉ nằm trong đúng một khung `会話で「X」をよく使います。`; EN 87,6% tổng rò rỉ là token NGOÀI từ điển app, chỉ 12,4% là từ nội dung vượt stage thật — ở cả hai ngôn ngữ, rò rỉ là bệnh của cơ chế sinh câu ví dụ, không phải của chương trình.** **Vòng giả định H9 (hypothesis-round2) census khung câu: JA ngoài khung 会話 (49,9% câu ví dụ) thì khung lặp lớn thứ hai chỉ có 2 câu — vấn đề template JA gói gọn trong đúng 1 khung; EN có 8 khung (thêm 4 khung chưa từng ghi nhận, gồm biến thể "B2 discussions") chiếm 60,0% toàn bộ câu ví dụ.**
- **Việc cần làm:** **đảo thứ tự sửa so với bản đầu:** (1) sửa khung template + cổng chặn token ngoài từ điển (đi cùng YL-021) TRƯỚC; (2) rò rỉ lộ trình nội dung xử lý sau. Thay template JA bằng mẫu câu chỉ dùng từ đã dạy theo stage của mục; giảm tỉ lệ template EN, ưu tiên câu viết riêng cho ví dụ chính.
- **Nghiệm thu:** 0 câu ví dụ dùng template chứa từ vượt stage của mục; 0 token ngoài từ điển trong câu ví dụ (trừ ngoại lệ gắn cờ); tỉ lệ template EN giảm rõ (đo lại bằng cùng bộ khớp mẫu của phase2).

### YL-020 · Hai kho từ tách rời: kho lõi course.ts nằm ngoài mọi cổng QA
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** EN 192 từ lõi trong englishCourse.ts, JA 169 từ lõi trong japaneseCourse.ts hầu như không nằm trong words.json (JA: 169/169 từ lõi vắng khỏi content/ja). Mọi cổng QA chỉ quét content/ đều mù toàn bộ kho lõi. Đính chính tiền đề cũ: content/ja thực tế có 340 mục/stage (số "3 mục" trước đây là đếm nhầm khoá cấp cao nhất). (Nguồn: P2-LEAK-09; ACAD-05.)
- **Việc cần làm:** hợp nhất hoặc ít nhất đưa cả hai kho lõi vào cùng không gian quét của mọi cổng (coverage, đáp án, phiên âm); japaneseKanaData.ts bổ sung stage số để đo được.
- **Nghiệm thu:** báo cáo QA liệt kê coverage trên cả 3 nguồn dữ liệu (content/ + 2 file course.ts); số mục quét = tổng thật của cả 3 kho.

### YL-021 · Cổng kiểm nội dung chưa cắm vào CI audit (coverage/alignment/ASR) — QA báo "sạch" giả
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** scripts/content-qa-gates.mjs đã có `checkOutOfLevelSentence`, `verifyExerciseAlignment`, `verifyAsrTranscriptMatch`/`verifyAudioFileWithAsr` nhưng `runRepoAudit` (qa:content, chặn deploy bằng exit 1) chỉ chạy: đọc đúng ZH theo từ điển · thiếu file audio · IPA Anh · cách đọc Nhật · bẫy ngữ pháp. Cổng bao phủ và alignment chỉ tồn tại trong unit test với dữ liệu mẫu; cổng ASR không chạy trong audit. Đây là gốc của lỗi "QA quét sai tầng báo sạch". (Nguồn: applicability QĐ3; OPS-03.)
- **Việc cần làm:** cắm coverage + alignment vào runRepoAudit (fail CI khi > 0); cổng ASR chạy theo đợt phát hành nội dung bằng ASR local (0 đồng), không chạy 100% trong CI; bổ sung trường `contentStatus: draft|pilot|verified` và nhãn "chưa kiểm chứng" cho nội dung pilot. **Vòng giả định H13 (hypothesis-round3): kho có HAI HỌ SẢN XUẤT với schema khác nhau** — stage chính vs track phụ (bct + nang-cao: topicId 0% vs 100%, literalVi/usageNoteVi/partOfSpeech 100% vs 12–20%, khuôn đúng 2,00 câu ví dụ/mục vs ~1,2, ngữ nghĩa `level` khác nhau) — **mọi cổng phải áp cho cả hai họ và đọc đúng schema của từng họ**, cổng viết theo schema stage chính sẽ lặng lẽ bỏ qua trường của track phụ. (Ngay trong họ chính, chỉ 12–20% mục có 3 trường ghi chú — dấu vết đổi schema giữa chừng.)
- **Nghiệm thu:** `npm run qa:content` báo thêm 2 mục coverage/alignment và fail khi có vi phạm; một ca vi phạm gieo thử bị CI chặn đứng.

### YL-022 · Câu BCT có 2 option giống hệt nhau, chọn một bản bị chấm sai
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** `ex-bc-t22n-1` (content/tracks/bct/stage-3/lessons.json): câu listen-meaning cho 展会 có 2 option chỉ khác chữ hoa — "hội chợ triển lãm" / "Hội chợ triển lãm" → thực chất 2 đáp án đúng, chọn bản viết hoa bị tính sai. Ca chấm oan bằng chứng cứng nhất đợt 2. (Nguồn: P2-ANS-01.)
- **Việc cần làm:** sửa dữ liệu câu này; thêm cổng audit: chuẩn hoá (trim + case-fold) các option trong cùng câu, trùng nhau sau chuẩn hoá = fail.
- **Nghiệm thu:** quét toàn bộ ngân hàng bài tập bằng cổng mới: 0 câu có option trùng sau chuẩn hoá; ca ex-bc-t22n-1 chọn cả hai bản đều không còn (chỉ còn 1 option).

### YL-023 · Từ đa âm gộp nghĩa của âm đọc khác vào gloss (12 mục xác nhận — lỗi theo LỚP, cận dưới)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** 5 mục đợt 2: 行 w3-075 (pinyin xíng, gloss gồm "hàng, ngành" của háng) · 乐 w3-239 (lè vs "âm nhạc" của yuè) · 长 w2-086 (cháng vs "trưởng" của zhǎng — đồng thời thiếu âm zhǎng) · 得 w2-060 (de vs "đạt được" của dé) · 着 w2-055 (zhe vs "nước cờ" của zhāo). **Vòng giả định H1 (hypothesis-round1) quét toàn kho 1.315 từ (267 mục chứa ký tự đa âm) + kiểm tay + quét chiều ngược: thêm 7 mục** — 只 zhǐ lẫn nghĩa lượng từ của zhī (S1) · 地 (ca ngược chiều: pinyin dạy dì nhưng gloss mô tả trợ từ de) · 为 wèi lẫn "là" của wéi · 种 zhǒng lẫn "trồng" · 干 gàn lẫn "khô" · 卡 kǎ lẫn "kẹt" của qiǎ · 差 chà lẫn "khác biệt" của chā. **12 là cận dưới** — đây là lỗi theo lớp, không phải 12 ca lẻ. (Nguồn: P2-ANS-02; chéo P2-PRON-02; hypothesis-round1 H1.)
- **Việc cần làm:** tách gloss theo âm đọc: mỗi mục từ chỉ gloss nghĩa của âm được dạy; nghĩa của âm khác tách mục riêng hoặc ghi chú rõ âm; bổ sung âm zhǎng cho 长. **Cấm vá từng từ**: dựng cổng kiểm hai chiều pinyin↔gloss cho mọi mục chứa ký tự đa âm (đi cùng YL-021/YL-148) để lớp lỗi không tái sinh khi thêm từ mới.
- **Nghiệm thu:** rà tay 12 mục đạt; cổng hai chiều chạy toàn kho từ đa âm: 0 mục gloss chứa nghĩa của âm không được dạy; gieo thử 1 mục sai bị cổng chặn.

### YL-024 · 脚 và 腿 cùng gloss "chân" trong cùng stage 3
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** 脚 w3-180 phải là "bàn chân", 腿 w3-211 mới là "chân" — vừa sai phân biệt nghĩa vừa tạo cặp trùng nghĩa exact trong cùng pool. (Nguồn: P2-ANS-04.)
- **Việc cần làm:** sửa gloss 脚 = "bàn chân"; rà các cặp trùng gloss exact cùng stage (ZH 10 nhóm/20 từ) theo cùng nguyên tắc phân biệt nghĩa.
- **Nghiệm thu:** 0 cặp trùng gloss exact cùng stage mà không có phân biệt nghĩa trong gloss/ghi chú.

### YL-025 · Gloss 感冒 w4-064 "hứng thú (với cái gì)" gây hiểu sai
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** nghĩa lóng này chỉ phổ biến trong phủ định 不感冒 (đã xác minh nguồn ngoài ở phase2); stage 2 dạy 感冒 = "bị cảm cúm". Đặt gloss này ở mục từ độc lập gây hiểu sai. (Nguồn: P2-ANS-03.)
- **Việc cần làm:** bỏ gloss lóng khỏi mục từ độc lập, hoặc chuyển thành ghi chú ngữ cảnh gắn với 不感冒.
- **Nghiệm thu:** mục w4-064 chỉ còn gloss chính + ghi chú ngữ cảnh đúng vị trí.

### YL-026 · Đa đáp án thật do sense-overlap chưa được lọc (ZH 41% từ có nguy cơ)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (nguy cơ đo được trên dữ liệu)
- **Bằng chứng:** trùng nghĩa exact đã được cả hai picker lọc; rò thật ở sense-overlap: ZH 539/1.315 từ (41%) chia sẻ ≥1 sense với từ khác cùng pool (S1: 144/395 = 36%), EN 40/1.314 (3%), JA 66/1.360 (5%). Với câu "từ X nghĩa là gì", từ chia sẻ sense tạo đáp án đúng thứ hai ở mức nghĩa. (Nguồn: P2-DIS-01; ACAD-08.)
- **Việc cần làm:** bổ sung lọc sense-overlap vào picker (dùng quan hệ near-synonym/sense-overlap của YL-004); câu hỏi nghĩa phải phân biệt được bằng gloss/ghi chú phân biệt (đi cùng YL-024).
- **Nghiệm thu:** mô phỏng sinh câu hỏi nghĩa trên toàn kho: 0 câu có nhiễu chia sẻ sense với đáp án đúng mà không có yếu tố phân biệt trong câu hỏi.

### YL-027 · Đáp án nhiễu quá dễ đoán qua 3 kênh rò
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** (i) trường từ loại (POS) chỉ phủ 17% ZH và 0% JA → tiêu chí "cùng từ loại" chết cho JA; (ii) ZH không có trường chủ đề cho pool toàn stage → nhiễu khác hẳn chủ đề; (iii) độ dài gloss tiếng Việt không được kiểm soát ở cả hai picker → đáp án đúng lộ vì dài/ngắn khác hẳn (chéo ACAD-10). (Nguồn: P2-DIS-02.)
- **Việc cần làm:** backfill POS (đi cùng YL-151); picker cộng điểm/ưu tiên cùng chủ đề cho ZH; kiểm soát độ dài gloss tương đối giữa đáp án đúng và nhiễu.
- **Nghiệm thu:** mô phỏng: phân bố độ dài gloss của đáp án đúng không còn lệch hệ thống so với nhiễu; tỉ lệ nhiễu cùng POS/chủ đề đạt ngưỡng của bộ ca kiểm phase2.

### YL-028 · Pinyin mâu thuẫn nội bộ (5 ca) + 2 ca dính âm tiết/vi phạm vị trí dấu thanh
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** cùng một từ ghi 2 cách: 一起 (words s2 + 13 readings ghi yī qǐ; words s3 ghi yì qǐ), 告诉 (gào su / gào sù song song), 喝, 乐, 子. 这时候 / 能不能 pinyin dính âm tiết (shíhòu, bùnéng) — đồng thời là 2 ca duy nhất vi phạm vị trí dấu thanh trên toàn kho. Câu ví dụ: 0 ca lấy sai dòng pinyin trên 1.585 câu. (Nguồn: P2-PRON-01; P2-PRON-02.)
- **Việc cần làm:** thống nhất theo chuẩn đã chốt: hiển thị giữ thanh gốc （一起 = yī qǐ ở mọi nơi; lớp đọc bề mặt chỉ ở màn luyện nói); tách âm tiết đúng cho 2 ca dính; 喝 trong readings s2 r-t10 cần người xác nhận theo ngữ cảnh trước khi sửa (nghi lấy sai dòng đọc). Không sửa máy móc theo pypinyin (có ca app đúng, pypinyin sai: 照片 zhàopiàn, 变为 biànwéi, 谁 shéi).
- **Nghiệm thu:** quét toàn kho: 0 từ có 2 dạng pinyin hiển thị khác nhau; 0 ca dính âm tiết; ca 喝 có xác nhận người kèm ngữ cảnh.

### YL-029 · Romaji JA không nhất quán ở mẫu っち (3 kiểu cho cùng một mẫu)
- **Mức độ:** P3 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** 抹茶 maccha, ストレッチ sutorecchi, 出張 shucchou — 3 kiểu; chuẩn thống nhất: matcha / sutoretchi / shutchou. Ngoài ca này JA rất sạch: 0 ca cùng từ 2 cách đọc trên 1.360 từ + 169 từ course + 101 kana. (Nguồn: P2-PRON-03.)
- **Việc cần làm:** thống nhất 3 ca theo chuẩn Hepburn đã nêu; thêm ca này vào bộ kiểm quy ước romaji.
- **Nghiệm thu:** quét toàn kho JA: mẫu っち chỉ còn 1 kiểu ghi.

### YL-030 · IPA tiếng Anh phủ 100% nhưng chưa kiểm đúng/sai từng từ
- **Mức độ:** P3 · **Trạng thái:** ĐÃ XẢY RA (khoảng trống kiểm chứng, không phải lỗi đã xác nhận)
- **Bằng chứng:** trường `phonetic` words.json EN phủ 1.314/1.314 (100%), 0 lỗi định dạng; đợt 2 chưa đối chiếu đúng/sai từng từ với từ điển phát âm. (Nguồn: P2-PRON-04.)
- **Việc cần làm:** đợt kiểm bổ sung: đối chiếu IPA từng từ với từ điển phát âm chuẩn, gắn cờ các ca lệch để người duyệt.
- **Nghiệm thu:** báo cáo đối chiếu đủ 1.314 từ; mọi ca lệch có kết luận đúng/sai kèm nguồn.

### YL-031 · Bao phủ HSK chỉ ~54%; stage 4 không phải HSK 4
- **Mức độ:** P0 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** app có 1.274 từ ZH riêng biệt, phủ 647/1.193 từ HSK 1–4 (≈54%): HSK1 thiếu 2 （小姐， 火车站）, HSK2 thiếu 6, HSK3 thiếu 29; **stage 4 chỉ có 34/599 từ đúng cấp HSK4, 509 từ HSK4 vắng khỏi toàn bộ app**. *(Mẫu số: 1.315 là tổng số mục từ ZH trong kho; 1.274 là số từ riêng biệt theo chuỗi Hán tự dùng khi đối chiếu HSK — chênh do cách đếm các mục trùng chuỗi/từ đa âm nhiều mục; tỉ lệ phủ 647/1.193 không đổi.)* Stage 4 thực chất là chương trình theo chủ đề khoác nhãn HSK4 — mọi tuyên bố "học hết HSK 4" trong app đều không có cơ sở dữ liệu. (Nguồn: P2-COV-01.)
- **Việc cần làm:** hai đường (cần user chốt — xem quyết định D-09): (a) bổ sung từ HSK còn thiếu theo đợt, HSK4 là chính; hoặc (b) hạ nhãn stage 4 thành chương trình theo chủ đề, bỏ tuyên bố HSK cho tới khi phủ đủ. Trước mắt: gỡ/điều chỉnh mọi câu chữ trong app khẳng định trình độ HSK 4.
- **Nghiệm thu:** bảng bao phủ máy tính lại theo danh sách HSK 2.0: tỉ lệ phủ từng cấp công bố trong audit; nhãn hiển thị trong app khớp số phủ thật.

### YL-032 · EN không khoá theo CEFR; JA chia stage theo quota chủ đề, nhãn cấp tự gắn
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (EN: đo mẫu; JA: đã xác minh cơ chế)
- **Bằng chứng:** EN đối chiếu mẫu n=12 với CEFR-J: mức rải ±2 quanh stage (S1 có từ A2, S2 có từ B2 — landing, commute; S4 có từ B1 — conclude); app chia stage theo chủ đề, không theo cấp. JA: 1.360 từ chia đều 340/stage theo quota chủ đề; badge tự gắn N5 → N5+ → N4 → N3 (japaneseCourse.ts). Số toàn lượng EN/JA chưa đo được trong đợt 2 (đã ghi rõ đo dở). (Nguồn: P2-COV-02; P2-COV-03.)
- **Việc cần làm:** nạp danh sách CEFR-J toàn lượng + danh sách JLPT tham chiếu, đo thiếu/thừa toàn lượng; chốt chính sách nhãn (khoá theo cấp thật hay ghi rõ "chương trình theo chủ đề") — gắn quyết định D-10.
- **Nghiệm thu:** báo cáo bao phủ toàn lượng EN/JA có số thiếu/thừa từng cấp; nhãn trong app khớp chính sách đã chốt.

### YL-033 · Gõ Hán tự: so khớp tuyệt đối, sai 1 chữ sai cả câu, không chỉ chữ sai
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** grader Hán tự chỉ strip dấu câu + quy Giản thể rồi `===` (translationGrader.ts:157-160): sai 1 chữ = sai toàn câu, không chỉ ra chữ nào sai, không luật tương đương — trong khi phía gõ tiếng Việt có ~30 luật linh hoạt (bất đối xứng rõ). (Nguồn: P2-EX-02; ACAD-02 một phần.)
- **Việc cần làm:** grader Hán tự trả diff theo ký tự (đúng/sai/thừa/thiếu từng vị trí), cho phép tương đương đã duyệt; kết quả diff nối vào prompt-first (YL-005) và phân loại lỗi của bot.
- **Nghiệm thu:** ca kiểm sai 1 chữ trong câu 6 chữ: hệ thống chỉ đúng chữ sai và không chấm sai toàn câu ở mức "không biết gì" — ghi nhận theo ký tự.

### YL-034 · Gõ EN/VI: chuẩn hoá tốt nhưng vẫn là bảng luật cứng
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** gõ EN: lowercase, bung ~35 viết tắt, Levenshtein ≤1 có guard (langCourseEngine.ts:218-300) — đồng nghĩa/trật tự tương đương ngoài danh sách cứng vẫn sai. Gõ VI: ~30 luật đồng nghĩa + đảo trạng ngữ + Levenshtein ≤1 (translationGrader.ts:51-150) nhưng vẫn là bảng đóng. Foundation syllable-build: `joined === q.answer` không qua normalize nào (FoundationLessonScreen.ts:653). (Nguồn: P2-EX-03; ACAD-02.)
- **Việc cần làm:** mở rộng luật tương đương theo dữ liệu lỗi thật từ bot (mã lỗi chấm oan); syllable-build đi qua cùng normalize như các dạng gõ khác.
- **Nghiệm thu:** bộ ca "đáp án đúng khác cách viết" (xây từ các ca phase2 + log bot sau này) đạt tỉ lệ chấp nhận đúng theo thiết kế; 0 ca chấm oan trong bộ ca chuẩn.

### YL-035 · Dictation có type + dữ liệu thật nhưng không màn hình nào render — dữ liệu chết
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** exercise `dictation` có type + dữ liệu thật trong content/stage-*/lessons.json nhưng KHÔNG màn hình nào render/chấm `lesson.exercises`. Đây là dạng bài nghe duy nhất có giá trị chẩn đoán giải mã theo nghiên cứu (quyết định 8). (Nguồn: P2-EX-07.)
- **Việc cần làm:** dựng màn hình dictation dùng lại cơ chế diff ký tự của speechScore (đi cùng vòng nghe chuẩn YL-154); trước mắt ít nhất render + chấm được dữ liệu đã có.
- **Nghiệm thu:** mọi bài dictation trong lessons.json mở và chấm được trong app; đếm: 0 exercise thuộc type đã khai báo mà không có đường render.

### YL-036 · Hồ sơ build ghi 6.682 file audio — thực tế 8.463 file
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** tồn kho ffprobe: 8.463 file mp3 (156,9 MB) trên đĩa; hồ sơ build ghi 6.682 (+1.781 chênh). Số liệu hồ sơ không khớp bản code main 08/12/2026. (Nguồn: P1-00.)
- **Việc cần làm:** chốt một nguồn số liệu duy nhất sinh tự động từ repo (script tồn kho chạy trong audit), sửa hồ sơ.
- **Nghiệm thu:** số file trong hồ sơ = số script tồn kho đếm trên cùng commit, sai lệch 0.

### YL-037 · 66 file audio mồ côi không nội dung nào trỏ tới
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** ánh xạ 7.949 cặp nội dung↔audio: 8.398/8.463 file được trỏ tới; 66 file mồ côi (gồm en, ja, story-*, teacher-*) — danh sách đầy đủ: work/mapping_summary.json. (Nguồn: P1-02.)
- **Việc cần làm:** từng file: gắn lại nội dung đúng hoặc xoá khỏi gói phát hành.
- **Nghiệm thu:** script ánh xạ chạy lại: số file mồ côi = 0.

### YL-038 · 1.789 file audio không gắn được câu gốc — không đối chiếu ASR được
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA (khoảng mù kiểm chứng)
- **Bằng chứng:** 6.674/8.463 file có câu gốc đã biết (zh 5.055 · en 566 · ja 1.053); 1.789 file còn lại không gắn được câu gốc từ content/manifest — vì vậy lỗi "đọc ra 字幕" của bản trước **chưa kết luận được đã hết hẳn** (không tái hiện trong 4.317 file đã chép của bản này). (Nguồn: P1-03; ACAD-04.) **Vòng giả định H5 (hypothesis-round1): phân bố tập trung mạnh** — **toàn bộ 738 file giọng slow (100%) không gắn được câu gốc nào**: cả một loại nội dung nằm ngoài mọi cổng kiểm; 4 tiền tố file phẳng (slow/teacher/female/male) chiếm 94,1% số file không gắn được, trong khi thư mục có manifest (en/ja) chỉ hỏng 0,4–0,5%. Hệ quả: caveat "lỗi 字幕 không tái hiện" phải giữ MẠNH cho các bể chưa từng qua đối chiếu (đặc biệt bể slow).
- **Việc cần làm:** **phạm vi đã thu hẹp rõ:** dựng manifest cho bể slow + bổ sung text cho 429 cặp thiếu text; Anti xác nhận cơ chế tham chiếu của phần còn lại (tham chiếu động trong code hay file thừa); file dùng động thì bổ sung manifest, file thừa thì dọn (đi cùng YL-037). **Đo mở rộng (phase1-extension) đã khôi phục ánh xạ cho 1.660/1.789 file (92,8%)** bằng ASR toàn bộ + khớp mờ 2 vòng (corpus = mọi chuỗi văn bản trong repo, 38.798 chuỗi + văn bản ghép readings) — bảng ánh xạ khôi phục nằm ở `work/ext_*`, dùng làm nền dựng manifest; còn **65 file gần khớp** (0,80–0,92, cần người chốt) và **64 file mồ côi thật (3,6%)**. Giả thuyết hash-dùng-chung bị bác (0 trùng). **Phát hiện mới trong lúc khôi phục: 15 file audio hội thoại điền khuyết đọc cả ký tự `___` thành tiếng** ("下划线" lặp trong bản chép) — đã xếp hàng vào Sổ lỗi đợt 2. **Vòng giả định H8 (hypothesis-round2): 731/734 file slow đã khôi phục (99,6%) có bản thường tương ứng** — việc dựng manifest cho bể slow rút thành việc cơ học suy từ bảng ánh xạ `ext_*`, không cần đợt đối chiếu mới.
- **Nghiệm thu:** 100% file trong gói phát hành gắn được câu gốc hoặc có ghi rõ cơ chế tham chiếu; nhóm đã gắn được đưa vào đợt chép ASR bổ sung và có kết luận.

### YL-039 · Safari ITP xoá dữ liệu học local sau 7 ngày (nhóm người dùng tab Safari)
- **Mức độ:** P0 · **Trạng thái:** NGUY CƠ (cơ chế đã kiểm chứng vòng 2; chưa ghi nhận ca mất thật của app)
- **Bằng chứng:** cơ chế WebKit ITP: storage bị xoá sau 7 ngày *có dùng Safari* mà không tương tác với site; sắc thái đã kiểm chứng vòng 2: đồng hồ chỉ cháy vào ngày có dùng Safari, chạm/gõ reset bộ đếm, **app đã cài ra màn hình chính được miễn trừ theo thiết kế**. Kiến trúc hiện tại chỉ lưu local, không có bản sao server → mất là mất trắng tiến độ FSRS. Atlas xếp rủi ro #1. (Nguồn: PLAT-02 = DATA-02 = PERF-03 — cùng một gốc, đã gộp; verification-round2.)
- **Việc cần làm:** (1) thúc người học cài ra màn hình chính (đúng nhóm rủi ro, chi phí rẻ nhất); (2) bản sao tiến độ ngoài máy — phụ thuộc quyết định đồng bộ D-02/YL-156; (3) nhắc quay lại trước mốc 7 ngày cho nhóm tab Safari.
- **Nghiệm thu:** người dùng tab Safari có đường cài Home Screen trong luồng học; khi quyết định đồng bộ được chốt: tiến độ khôi phục được trên máy mới từ bản sao.

### YL-040 · Deploy nhầm bản cũ + service worker giữ bản cũ + không giám sát (cụm vận hành đã xảy ra)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** lịch sử thật của app: deploy từng gãy vì test dữ liệu, yubao.online từng phục vụ bản cũ nhiều ngày (mục 15/13 báo cáo tổng hợp); service worker cache-first giữ file cũ theo tên; không có giám sát nên lỗi chỉ biết qua người học kể lại. (Nguồn: OPS-01; OPS-02 = PLAT-13 = DATA-15 — cùng gốc, đã gộp; OPS-05; OPS-12.)
- **Việc cần làm:** kiểm sau deploy tự động: so version/commit đang phục vụ với commit vừa deploy (fail = báo động); đổi file tĩnh cùng tên phải bump CACHE_NAME hoặc ?v=; trang trạng thái/giám sát tối thiểu cho bản đang chạy.
- **Nghiệm thu:** sau mỗi deploy, kiểm tự động xác nhận bản phục vụ = commit đích trong vòng kiểm đầu tiên; ca thử deploy bản cũ bị phát hiện ngay.

### YL-041 · Streak cứng: gãy streak làm người học bỏ hẳn
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA (cơ chế đang bật; hệ quả theo nghiên cứu đã kiểm chứng)
- **Bằng chứng:** app đang có streak cứng + bán freeze 150 gem; nghiên cứu đã kiểm chứng vòng 1: gãy streak làm engagement rơi xuống dưới mức không có streak (Silverman & Barasch 2023); lỡ 1 ngày không hại hình thành thói quen (Lally 2010). (Nguồn: BEH-05; applicability QĐ10b.)
- **Việc cần làm:** thay streak-cứng bằng nhịp tuần tự chọn + repair miễn phí; hàng đợi FSRS làm lý do mở app thay cho streak.
- **Nghiệm thu:** gãy 1 ngày không đưa bộ đếm về 0 trong test theo activeDates; không còn giao dịch gem gắn với streak.

### YL-042 · Điểm tiến bộ gộp 1 số + gán nhãn chứng chỉ giả
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** yubaoScore.ts: điểm 0–120 = hoàn thành bước (60) + ký tự đã thuộc (24) + legendary (16) + mock test tốt nhất (20) rồi gán thẳng nhãn chứng chỉ kiểu "HSK 3 · Trung cấp" khi ≥60 — điểm hoàn thành đội lốt trình độ. (Nguồn: applicability Phần 0 + QĐ10c; ACAD-15; BEH-06; BEH-07.)
- **Việc cần làm:** tách hiển thị 3 lớp: *đã học qua* (completedLessons) / *đã kiểm chứng* (chỉ từ mock/stage-test bằng vật liệu chưa luyện) / *can-do đã mở khoá*; cấm nhãn "đã đạt HSK n" khi chưa qua lớp kiểm chứng. (Thi công ở Cụm 5 cùng QĐ10.)
- **Nghiệm thu:** tài khoản chưa làm mock/stage-test lần nào: không nhãn chứng chỉ nào hiển thị; 3 lớp hiển thị độc lập, không gộp 1 số.

### YL-043 · Vòng nghe chưa chuẩn hoá: Radio hiện transcript ngay + phát bằng Web Speech TTS
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** RadioScreen.ts:235 hiển thị hanzi ngay khi phát và một số đường phát bằng Web Speech TTS (`speakChineseTts`) thay vì mp3; bài nghe trong phiên chưa có flow 4 bước thống nhất (nghe mù → dictation → transcript muộn có diff → nghe lại 1,0×); `audioSlow` mới có 260 tham chiếu. (Nguồn: applicability QĐ8.)
- **Việc cần làm:** flow component chung cho bài nghe trong phiên chính (làm ngay); Radio chuyển hẳn sang mp3 sau đợt audio 0 đồng (YL-149) và khoá transcript tới bước 3.
- **Nghiệm thu:** mọi item nghe trong phiên chính đi qua đúng 4 bước (test luồng); transcript không có trong DOM trước bước 3; Radio: 0 đường phát còn dùng Web Speech TTS sau YL-149.

## A4. Cụm 4 — Âm thanh (lỗi trên kho audio hiện tại)

### YL-044 · 2 file EN bị cắt cụt ở "o'clock" — audio đọc ra "backslash", tra cứu không bao giờ trúng
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** `public/audio/en/manifest.json:413`: key `"I wake up at seven o\"` và `"I checked my schedule, and three o\"` (lỗi escaping của pipeline sinh) → mp3 đọc "…seven o backslash" (ASR chép "I wake up at 70 backslash"); file: audio/en/587d3a6421b9.mp3, audio/en/41cb3ed1351e.mp3; câu đúng tại src/data/lang/englishCourse.ts:405, :840. Quét toàn manifest: chỉ 2 key chứa `\`. (Nguồn: P1-04.)
- **Việc cần làm:** sửa pipeline escaping, sinh lại 2 file, sửa key manifest; cổng audit quét key chứa ký tự thoát lỗi.
- **Nghiệm thu:** 2 câu tra cứu trúng file và nghe đúng "o'clock"; quét manifest: 0 key chứa `\`.

### YL-045 · 246 câu ZH đọc quá nhanh cho cấp độ (gồm 37 câu HSK 1)
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** đo trên 2.698 file đã chép: câu >4 chữ trung vị 3,62 âm tiết/giây; **246/1.368 câu (18,0%) vượt 4 âm tiết/giây** (S1: 37 · S2: 71 · S3: 65 · S4: 73); nhanh nhất 4,78 (teacher-afe26606ef53.mp3). Chuẩn HSK1 ~160 ký tự/phút ≈ 2,7 âm tiết/giây → các câu này nhanh gấp ~1,5–1,8 lần. Bản slow-* chỉ có 738 file, không phủ các câu này. (Nguồn: P1-05; ACAD-25; AUD-11.) **Vòng giả định H3 (hypothesis-round1): cơ chế là TĂNG TỐC THEO ĐỘ DÀI CÂU** — tương quan độ dài~tốc độ r = 0,647 (Spearman ρ = 0,767) trên 1.364 câu; trung vị tốc độ leo đơn điệu 3,21 → 4,31 ât/giây theo nhóm độ dài; tỉ lệ >4 ât/giây: 0% ở câu 5–7 âm tiết, 66,3% ở câu 15–19; **toàn bộ 246 câu quá nhanh đều ≥8 âm tiết**.
- **Việc cần làm:** xử lý dứt điểm trong đợt sinh lại audio 0 đồng (YL-149) theo dải tốc độ theo cấp (giữ dạng dải — số tốc độ HSK chỉ có một nguồn tự đo, đã hạ cấp ở kiểm chứng vòng 1); **bản chậm là BẮT BUỘC cho mọi câu ≥11 âm tiết** (theo cơ chế H3); trước mắt gắn cờ 246 câu để người học có bản chậm thay thế khi sinh kịp. **Vòng giả định H12 (hypothesis-round2): bệnh tăng tốc theo độ dài có ở cả 3 ngôn ngữ** — JA mạnh ngang ZH (r = 0,676, trung vị +46%), EN yếu hơn nhưng đơn điệu (r = 0,438, +40%); phân rã hồi quy: một phần hiệu ứng thô là khấu hao khoảng lặng đệm cố định, nhưng **tăng tốc lõi thật còn 12–20% ở cả ba ngôn ngữ** → cổng tốc độ khi sinh lại áp cho cả 3 ngôn ngữ và **đo trên đoạn tiếng đã cắt lặng**, không đo thời lượng file thô.
- **Nghiệm thu:** đo lại toàn bộ câu mẫu sau sinh lại: 0 câu vượt trần tốc độ của dải cấp độ tương ứng (±10%); 100% câu ≥11 âm tiết có bản chậm đi kèm.

### YL-046 · Thanh 3 của giọng mẫu: có võng nhưng phần lớn nông — 1 file nhòe hẳn thành thanh 2
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA (đã đo toàn bộ — mẫu lớn, đã kiểm chứng vòng 4)
- **Bằng chứng:** đợt 1 đo mẫu n=16 (thanh 3 chỉ 2/4 võng đúng). **Đo mở rộng (phase1-extension) trên TOÀN BỘ 84 file từ đơn thanh 3**, đối chứng 76 file thanh 2 (đúng hình 96,1% → bộ đo đáng tin): 72,6% (61 file) được bộ phân loại gốc gọi là "võng rõ", 15,5% (13) võng nông, còn lại đi lên/xuống/phẳng ~11%. **Kiểm chứng vòng 4 (phương pháp F0 khác hẳn) sửa diễn đạt:** "có võng hay không" đứng vững (khớp 26/30 mẫu; chiếu toàn bể ~81–88% có võng), nhưng **"võng rõ" là artefact của bộ phân loại không có ngưỡng độ sâu** — 61 file "rõ" có độ sâu trung vị chỉ 7,2%, 35/61 nằm dưới chính ngưỡng 7,7% dùng để gọi 13 file kia là "nông"; theo ngưỡng sâu ≥1 semitone chỉ ~21% là võng sâu. Kết luận đúng: **thanh 3 có võng nhưng phần lớn nông** — vẫn là thanh kém ổn định nhất so với thanh 2 (96,1% đúng hình). **Ý "nhòe sang thanh 2" chỉ còn đúng 1 file: 好 hǎo** — 往 wǎng đo lại là võng-rồi-lên (thanh 3 đầy đủ), không phải ca nhòe. (Nguồn: P1-06; phase1-extension; verification-round4.)
- **Việc cần làm:** **loại các file thanh 3 không đạt khỏi vai trò mẫu dạy** (danh sách trong phase1-extension.md — **rà lại 往 và 渴 trước khi chốt danh sách loại**: 往 đã được vòng 4 minh oan); phần lớn file còn lại dùng được nhưng khi dạy thanh 3 phải ưu tiên file võng sâu và có đối chiếu trực quan (đi cùng module thanh điệu YL-142); **không còn cơ sở chặn toàn bộ file thanh 3** như đề xuất đợt 1. File 好 sửa ở đợt sinh lại YL-148/149.
- **Nghiệm thu:** danh sách mẫu dạy thanh chỉ gồm file đã qua F0 đạt theo ngưỡng độ sâu đã chốt (ghi rõ ngưỡng trong hồ sơ); file bị loại không xuất hiện trong vai trò mẫu; file 好 sau sinh lại có contour thanh 3 đạt.

### YL-047 · File ZH từ đơn từng "ASR không kết luận được" — hoá ra mù ở phép đo, không phải ở file (bể đúng: 291 file)
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA (khoảng mù kiểm chứng — đã khép phần lớn)
- **Bằng chứng:** đợt 1 ghi 255 file (212 lệch âm + 43 nhả Latin). **Đo mở rộng (phase1-extension): áp đúng công thức lên dữ liệu đã lưu cho bể 291 file — hai con số con 212/43 không tái lập được, từ nay dùng 291.** Nguyên nhân không kết luận được **không nằm ở file** (thời lượng/năng lượng bình thường, 0 file câm) mà ở phép đo đợt 1: ASR chạy `language="auto"` định tuyến sai ngôn ngữ cho âm tiết rời (53% output là Latin/kana/hangul) + khoảng lặng đệm ~1,5s làm loãng tín hiệu. Chép lại sau khi cắt lặng + khoá `language="zh"` + đối chiếu F0: **kết luận thêm 272/291 (93,5%)** — 237 file chốt đọc đúng, 35 file chốt đúng thanh, **15 file nghi đọc sai** (ASR 3 lượt nhất quán nghe thành âm khác — danh sách ưu tiên nghe người thật trong phase1-extension.md; chưa phải bằng chứng kết tội vì ASR có cặp nhầm hệ thống), chỉ **4 file** còn chưa kết luận. (Nguồn: P1-07; phase1-extension.)
- **Việc cần làm:** (1) quy trình chuẩn từ nay: mọi lượt ASR tiếng Trung **khoá `language="zh"` + cắt khoảng lặng trước khi chép** (ghi vào cổng kiểm YL-148); (2) 15 file nghi sai + 4 file mở đưa vào danh sách nghe người thật khi sinh lại ở YL-148/149.
- **Nghiệm thu:** 19/19 file còn lại có kết luận nghe người trong hồ sơ thí điểm–sinh lại; cổng ASR của YL-148 áp quy tắc khoá ngôn ngữ + cắt lặng.

### YL-048 · Tên riêng Latin trong câu ZH bị đọc như âm tiết Hán
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** "Yubao" trong ít nhất 6 câu mẫu bị ASR nghe thành 鲍/包/报 (bāo), "Linh" thành 另 — người học nghe được một âm Hán chứ không phải tên. File mẫu: teacher-cf7ba996ebdc.mp3, teacher-a1165a6c8d53.mp3... (Nguồn: P1-08; liên quan ACAD-17.)
- **Việc cần làm:** quy ước phát âm tên riêng trong pipeline TTS (SSML/phoneme ép hoặc thay bằng tên Hán phù hợp ngữ cảnh) áp dụng ở đợt sinh lại YL-149.
- **Nghiệm thu:** các câu chứa tên riêng Latin được chép ASR/nghe người xác nhận nghe ra đúng tên; quy ước nằm trong đặc tả pipeline.

### YL-049 · Pipeline sinh audio qua kênh Edge không chính thức, không cổng ASR-ngược trong CI
- **Mức độ:** P1 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** pipeline hiện tại là MsEdgeTTS (scripts/generate-lang-audio.mjs) — endpoint không chính thức, không quyền thương mại, đã gãy hàng loạt 10/2026 khi Microsoft đổi token; giọng ZH đã là zh-CN-XiaoxiaoNeural (:91) nhưng đi qua kênh này. Không có cổng chép ASR đối chiếu câu gốc trong CI (chéo YL-021) — gốc của sự cố audio đọc sai lọt vào app ở bản trước. (Nguồn: applicability Phần 0; ACAD-04; audio-standard-research.)
- **Việc cần làm:** đóng băng pipeline Edge (chỉ sửa khẩn cấp); toàn bộ sinh mới đi qua kênh free tier chính thức ở YL-148/149 kèm cổng kiểm 5 lớp của pilot-package.
- **Nghiệm thu:** không còn đợt sinh audio nào chạy qua Edge sau khi YL-148 chốt giọng; mọi file sinh mới có hồ sơ qua cổng kiểm.

## A5. Cụm 5 — Độ sâu (lỗi cơ chế học hiện tại)

### YL-050 · FSRS chưa phải lịch ôn duy nhất — 3 cơ chế ôn song song không qua FSRS
- **Mức độ:** P2 · **Trạng thái:** ĐÃ XẢY RA
- **Bằng chứng:** ngoài FSRS (ts-fsrs, chưa đặt tường minh request_retention — mặc định 0,9; chưa phân tầng 0,90 lõi/0,85 phụ) còn: recapWords bốc theo bài trong phiên Duo, mistakeBank với luật riêng "đúng 2 lần thì xoá", MatchMadness. Chưa có review log nên chưa re-optimize được tham số. (Nguồn: applicability QĐ5.)
- **Việc cần làm:** đặt retention tường minh từ 1 hằng số duy nhất; recap trong phiên lấy từ hàng đợi FSRS due; mistakeBank chuyển thành view trên attemptLog (YL-145) + thẻ FSRS gắn tag `mistake`, bỏ luật xoá riêng. Re-optimize chuyển sang YL-155 (chờ dữ liệu).
- **Nghiệm thu:** phiên Duo mở đầu bằng tối đa N thẻ FSRS due; test: thẻ đến hạn xuất hiện trong phiên chính, không chỉ ở ReviewScreen; grep: 1 nguồn hằng số retention duy nhất.

### Bảng gọn atlas (YL-052…YL-141) — chi tiết 9 trường tại failure-mode-atlas.md
Các mục dưới đây đã khử trùng với toàn bộ mục chi tiết ở trên; "việc cần làm" và "xử lý khi xảy ra" lấy theo trường phòng ngừa/xử lý của chính mục atlas tương ứng — Anti mở atlas theo số mục ghi ở cột Nguồn khi thi công. Nghiệm thu chung cho cả bảng: ca kiểm tương ứng trong atlas đạt + test giữ lỗi cho các mục P1 trở lên.

| Mã | Tên lỗi | Mức | Trạng thái | Cụm | Nguồn |
|---|---|---|---|---|---|
| YL-052 | Mở link từ Zalo/Facebook/Messenger — webview chặn mic và storage | P1 | NGUY CƠ | 2 | PLAT-03 |
| YL-053 | Tab Safari và PWA Home Screen dùng hai kho dữ liệu riêng — tiến độ "biến mất" khi đổi cách mở | P1 | NGUY CƠ | 3 | PLAT-04 |
| YL-054 | Quyền mic/thông báo bị từ chối vĩnh viễn — app không xin lại được | P2 | NGUY CƠ | 2 | PLAT-05 |
| YL-055 | Duyệt riêng tư: học xong đóng tab là mất hết | P2 | NGUY CƠ | 3 | PLAT-06 |
| YL-056 | Máy đầy bộ nhớ — iOS evict toàn bộ dữ liệu web | P1 | NGUY CƠ | 3 | PLAT-07 = DATA-03 = PERF-03 (mặt evict) |
| YL-057 | Tab bị kill khi chuyển app/khoá màn hình giữa buổi học | P2 | NGUY CƠ | 3 | PLAT-08 |
| YL-058 | Cập nhật iOS/Safari làm gãy API cũ | P2 | NGUY CƠ | 3 | PLAT-09 |
| YL-059 | Hết pin/sập nguồn/Safari crash giữa buổi học | P2 | NGUY CƠ | 3 | PLAT-10 |
| YL-060 | Chặn cookie/storage bên thứ ba, nhúng iframe vỡ luồng học | P2 | NGUY CƠ | 3 | PLAT-11 |
| YL-061 | Lockdown Mode/giới hạn phụ huynh/MDM chặn Web Audio và mic | P2 | NGUY CƠ | 2 | PLAT-12 |
| YL-062 | Thông báo nhắc ôn không bao giờ tới dù đã cấp quyền | P2 | NGUY CƠ | 5 | PLAT-14 |
| YL-063 | Gạt im lặng (silent switch) làm mất tiếng phần phát bằng Web Audio | P1 | NGUY CƠ | 4 | AUD-03 |
| YL-064 | Autoplay bị chặn + AudioContext kẹt suspended/interrupted — bấm nghe lần đầu không tiếng | P1 | NGUY CƠ | 4 | AUD-04 |
| YL-065 | Tai nghe Bluetooth/AirPods đổi route giữa chừng làm ngắt/lệch tiếng | P2 | NGUY CƠ | 4 | AUD-06 |
| YL-066 | File audio tải dở/mạng chập chờn phát rè, cụt, im lặng | P2 | NGUY CƠ | 4 | AUD-07 |
| YL-067 | Âm lượng không chuẩn hoá giữa các file — câu to câu nhỏ | P2 | NGUY CƠ | 4 | AUD-08 |
| YL-068 | Cache audio cũ sống mãi sau khi đã thay file đã sửa | P1 | NGUY CƠ | 4 | AUD-09 |
| YL-069 | Bấm nhanh/bấm trùng: hai file phát chồng nhau | P2 | NGUY CƠ | 4 | AUD-10 |
| YL-070 | Nghe điện thoại/Siri/thông báo cắt ngang rồi không phát tiếp | P2 | NGUY CƠ | 4 | AUD-12 |
| YL-071 | Bản ghi người học câm/rè do mic sai nguồn, AGC Safari, ồn nền | P2 | NGUY CƠ | 2 | AUD-13 |
| YL-072 | File audio 404/thiếu trong gói nội dung (câu có chữ không tiếng) | P1 | NGUY CƠ | 4 | AUD-14 |
| YL-073 | TTS đọc sai cách đọc đa âm ZH / kanji JA theo ngữ cảnh ở các file chưa đối chiếu | P2 | NGUY CƠ | 4 | AUD-02; ACAD-17 |
| YL-074 | Người học tự xoá dữ liệu trình duyệt — mất toàn bộ tiến độ | P1 | NGUY CƠ | 3 | DATA-01 |
| YL-075 | Đổi máy/mất máy/hỏng máy — tiến độ không đi theo người học | P1 | NGUY CƠ | 3 | DATA-04 |
| YL-076 | Dữ liệu hỏng một phần — một bản ghi lỗi làm app treo/trắng trang | P1 | NGUY CƠ | 3 | DATA-05 |
| YL-077 | Xung đột đồng bộ 2 máy — last-write-wins ghi đè mất buổi học | P2 | NGUY CƠ | 3 | DATA-06 |
| YL-078 | Mất mạng/app đóng giữa buổi — kết quả phiên không được lưu | P1 | NGUY CƠ | 3 | DATA-07 |
| YL-079 | Đồng hồ máy sai/chỉnh giờ — lịch FSRS lệch, ôn dồn cục hoặc biến mất nhiều ngày | P2 | NGUY CƠ | 3 | DATA-08 |
| YL-080 | Đổi múi giờ/du lịch — ngày học và hạn ôn nhảy cóc | P2 | NGUY CƠ | 3 | DATA-09 |
| YL-081 | File sao lưu mất/bị sửa/nhập nhầm bản cũ ghi đè bản mới | P2 | NGUY CƠ | 3 | DATA-10 |
| YL-082 | Nâng cấp app đổi schema — migration gãy, dữ liệu cũ không đọc được | P1 | NGUY CƠ | 3 | DATA-11 |
| YL-083 | Hai tab/hai cửa sổ mở cùng lúc ghi đè, tranh chấp nhau | P2 | NGUY CƠ | 3 | DATA-12 |
| YL-084 | Quota localStorage/IndexedDB đầy vì dữ liệu phình — ghi mới thất bại im lặng | P1 | NGUY CƠ | 3 | DATA-14 |
| YL-085 | Quên mật khẩu, không khôi phục được — mất tài khoản + tiến độ | P1 | NGUY CƠ | 3 | ACC-01 |
| YL-086 | Đăng nhập kẹt vòng lặp — thành công nhưng bị đá về màn hình đăng nhập | P1 | NGUY CƠ | 3 | ACC-02 |
| YL-087 | Học khách lâu ngày rồi đăng ký — dữ liệu khách bị mất/gán nhầm | P1 | NGUY CƠ | 3 | ACC-03 |
| YL-088 | Một người nhiều tài khoản trùng lặp, không gộp được | P2 | NGUY CƠ | 3 | ACC-04 |
| YL-089 | Dùng chung tài khoản (anh em/bạn bè/phụ huynh) — hồ sơ lỗi và FSRS nhiễu chéo | P2 | NGUY CƠ | 3 | ACC-05 = BEH-02 |
| YL-090 | Đăng xuất nhầm/người khác đăng xuất hộ — tưởng mất hoặc mất thật dữ liệu khách | P2 | NGUY CƠ | 3 | ACC-06 |
| YL-091 | Tài khoản bị người khác đăng nhập (mật khẩu yếu/dùng chung/lộ qua máy chung) | P1 | NGUY CƠ | 3 | ACC-07 = SEC-06 |
| YL-092 | Phiên đăng nhập hết hạn giữa buổi thi thử/bài dài | P2 | NGUY CƠ | 3 | ACC-08 |
| YL-093 | Đổi số điện thoại/mất email — mất kênh khôi phục duy nhất | P1 | NGUY CƠ | 3 | ACC-09 |
| YL-094 | Trẻ tự đăng ký sai thông tin (tuổi/email/cấp độ), không sửa được | P2 | NGUY CƠ | 3 | ACC-10 |
| YL-095 | Đăng nhập qua Google/Apple bị mất phía nhà cung cấp (khoá/xoá tài khoản, đổi Apple ID) | P2 | NGUY CƠ | 3 | ACC-11 |
| YL-096 | Xoá tài khoản nhầm/phụ huynh yêu cầu xoá — xoá cứng không hoàn tác hoặc xoá sót nơi | P1 | NGUY CƠ | 3 | ACC-12 = SEC-09 |
| YL-097 | Chính đáp án đúng trong dữ liệu sai chính tả/ngữ pháp (các ca ngoài YL-022..026) | P2 | NGUY CƠ | 3 | ACAD-09 |
| YL-098 | Rò rỉ đáp án theo vị trí + học thuộc vị trí đáp án | P2 | NGUY CƠ | 1 | ACAD-11 |
| YL-099 | Học tủ theo pattern của bộ sinh bài (gaming the generator) | P2 | NGUY CƠ | 1 | ACAD-12 |
| YL-100 | Bài thi thử lệch chuẩn kỳ thi thật (HSK/JLPT/CEFR) | P1 | NGUY CƠ | 3 | ACAD-19 |
| YL-101 | Độ khó nhảy vọt giữa các stage — vách dựng đứng trong lộ trình | P2 | NGUY CƠ | 1 | ACAD-20 |
| YL-102 | Không có kiểm tra trì hoãn — tưởng đã thuộc vì mới ôn xong | P2 | NGUY CƠ | 5 | ACAD-21 |
| YL-103 | Dạy ngữ pháp sai phạm vi áp dụng — đúng mẫu câu, sai điều kiện dùng | P2 | NGUY CƠ | 3 | ACAD-22 |
| YL-104 | Câu mẫu/collocation không tự nhiên do dịch máy, ghép từ theo từ điển | P2 | NGUY CƠ | 3 | ACAD-23 |
| YL-105 | Không dạy phân biệt từ gần nghĩa — người học dùng lẫn từ đồng/trường nghĩa | P2 | NGUY CƠ | 3 | ACAD-24 |
| YL-106 | Tab bị iOS Safari giết giữa buổi khi phát audio kèm phân tích F0 (jetsam; con số ~200–450MB là đo cộng đồng, Apple không công bố) | P1 | NGUY CƠ | 5 | PERF-01 |
| YL-107 | Tải kho audio lớn làm nghẽn mạng 3G/4G, tốn cước người học (số file đúng: 8.463 — atlas ghi 6.682 theo hồ sơ cũ, xem YL-036) (Đính chính đo hiệu năng thật: PERF-02 sai cơ chế — app không prefetch, một bài chỉ ~0,2 MB; xem BAO-CAO mục 26) | P1 | NGUY CƠ | 4 | PERF-02 |
| YL-108 | Mạng rớt giữa buổi làm phiên dở dang, đáp án/điểm không được ghi | P1 | NGUY CƠ | 3 | PERF-04 = DATA-07 mặt hiệu năng (đã gộp vào YL-078 ở mặt dữ liệu; mục này giữ cho mặt phiên học) |
| YL-109 | Xử lý âm thanh liên tục làm máy nóng, tụt pin, bị bóp hiệu năng | P2 | NGUY CƠ | 5 | PERF-05 |
| YL-110 | Màn hình nhỏ: chữ Hán/kana và phiên âm chen chúc, khó đọc, bấm nhầm | P2 | NGUY CƠ | 5 | PERF-06 |
| YL-111 | Font thiếu glyph: chữ Hán hiếm/kanji hiện ô vuông hoặc glyph ngôn ngữ khác (đã đo thật — xem DT2-020; trạng thái thực tế: ĐÃ XẢY RA) | P2 | NGUY CƠ | 3 | PERF-07 |
| YL-112 | Không tải được Google Fonts (mạng chặn/chậm/offline) làm vỡ giao diện (Đính chính đo hiệu năng thật: PERF-08 sai hẳn — app tự host 100% font, CSP còn chặn font ngoài; xem BAO-CAO mục 26) | P2 | NGUY CƠ | 3 | PERF-08 |
| YL-113 | CPU yếu: animation/chuyển cảnh giật, mất tập trung | P3 | NGUY CƠ | 5 | PERF-09 |
| YL-114 | Dung lượng cài PWA + precache lần đầu quá lớn — bỏ cài/cài thất bại (Đính chính đo hiệu năng thật: PERF-10 sai ở kịch bản chính — SW không precache gì; xem BAO-CAO mục 26) | P1 | NGUY CƠ | 3 | PERF-10 |
| YL-115 | AudioContext treo theo chính sách autoplay + rò rỉ buffer sau nhiều câu (Đính chính đo hiệu năng thật: PERF-11 quá tay — một AudioContext dùng chung cho SFX, đã resume trong handler; xem BAO-CAO mục 26) | P2 | NGUY CƠ | 4 | PERF-11 |
| YL-116 | Codec/phần cứng giải mã không đồng nhất: máy cũ không phát được định dạng đã chọn (Đính chính đo hiệu năng thật: PERF-12 sai hẳn — toàn kho là MP3 24kHz/48kbps, độ phủ rộng nhất; xem BAO-CAO mục 26) | P2 | NGUY CƠ | 4 | PERF-12 |
| YL-117 | Sửa lỗi này sinh lỗi kia — không có test giữ lỗi (regression) | P1 | NGUY CƠ | 3 | OPS-04 |
| YL-118 | Nội dung đẩy từng phần làm app nửa cũ nửa mới (audio mới chạy trên code cũ) | P1 | NGUY CƠ | 3 | OPS-06 |
| YL-119 | GitHub Pages/CDN sập hoặc chạm giới hạn — không có nhà dự phòng | P1 | NGUY CƠ | 3 | OPS-07 |
| YL-120 | Tên miền yubao.online hết hạn 30/11/2027 — mất miền là mất toàn bộ người học | P1 | NGUY CƠ | 3 | OPS-08 |
| YL-121 | Chứng chỉ HTTPS hết hạn/gia hạn thất bại trên miền tuỳ chỉnh | P1 | NGUY CƠ | 3 | OPS-09 |
| YL-122 | Không có đường lui khi bản mới gãy dữ liệu — rollback mù | P1 | NGUY CƠ | 3 | OPS-10 |
| YL-123 | Một người duy nhất nắm quy trình phát hành — bus factor 1 | P2 | NGUY CƠ | 3 | OPS-11 |
| YL-124 | Dịch vụ TTS/API bên thứ ba đổi điều khoản/ngừng free tier/chạm quota giữa đợt sinh | P1 | NGUY CƠ | 4 | OPS-13 |
| YL-125 | Bấm bừa đoán mò qua bài (gaming) khiến IRT tưởng người học đã giỏi | P1 | NGUY CƠ | 1 | BEH-03 |
| YL-126 | Gian lận thi thử — tra đáp án ngoài, dùng máy dịch/AI làm hộ | P2 | NGUY CƠ | 3 | BEH-04 |
| YL-127 | Phụ huynh hiểu nhầm báo cáo tiến bộ của con | P2 | NGUY CƠ | 5 | BEH-07 |
| YL-128 | Học quá sức vì cơ chế thúc ép (thông báo, streak, bảng xếp hạng, mục tiêu ngày) | P2 | NGUY CƠ | 5 | BEH-08 |
| YL-129 | Nội dung không phù hợp độ tuổi lẫn vào kho học của trẻ em (đã có bằng chứng quét kho — chi tiết ở DT2-004, Sổ đợt 2) | P1 | ĐÃ XẢY RA | 3 | BEH-09 |
| YL-130 | Người học lớn tuổi/khuyết tật tiếp cận kém (chữ nhỏ, tương phản thấp, không hỗ trợ nghe kém) | P2 | NGUY CƠ | 5 | BEH-10 |
| YL-131 | Học lúc mệt/ồn/mất tập trung — dữ liệu buổi nhiễu bị tính như điểm yếu thật | P2 | NGUY CƠ | 1 | BEH-11 |
| YL-132 | Lệ thuộc gợi ý và đáp án mẫu — thuộc trong app, không dùng được ngoài đời | P2 | NGUY CƠ | 5 | BEH-12 |
| YL-133 | Dữ liệu học lưu chưa mã hoá trong trình duyệt (localStorage/IndexedDB) — máy dùng chung ai cũng đọc được | P1 | ĐÃ XẢY RA (quét store 08/12: 3 HIGH) | 3 | SEC-01 = SEC-04 (mặt lộ dữ liệu) |
| YL-134 | Firebase web API key hardcode trong repo công khai, còn trong lịch sử git | P1 | ĐÃ XẢY RA (đã đặt website restriction 07/12; key chưa rotate) | 3 | SEC-02 |
| YL-135 | Bản thu giọng người học (gồm giọng trẻ em) không có chính sách vòng đời — không rõ lưu đâu, bao lâu, ai nghe được | P1 | NGUY CƠ (atlas xếp ưu tiên ngang Top 10) | 2 | SEC-03 |
| YL-136 | XSS qua nội dung hiển thị — tên người dùng/nội dung tự do đánh cắp phiên | P1 | NGUY CƠ | 3 | SEC-05 |
| YL-137 | Dữ liệu tổng hợp "ẩn danh" bị tái định danh khi mẫu nhỏ | P2 | NGUY CƠ | 3 | SEC-07 |
| YL-138 | Bên thứ ba nhúng (font, analytics, CDN) thu thập dữ liệu trẻ em ngoài ý muốn | P1 | NGUY CƠ | 3 | SEC-08 |
| YL-139 | Chụp màn hình/chia sẻ báo cáo làm lộ thông tin cá nhân | P3 | NGUY CƠ | 5 | SEC-10 |
| YL-140 | Rủi ro pháp lý dữ liệu trẻ em — COPPA và quy định tương đương ở thị trường phát hành | P1 | NGUY CƠ | 3 | SEC-11 |
| YL-141 | Rủi ro pháp lý Việt Nam — Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân | P1 | NGUY CƠ | 3 | SEC-12 |

> Ghi chú chốt sổ: mã YL đã đánh liên tục — Nhóm A chi tiết YL-001…YL-050, bảng gọn atlas YL-052…YL-141, Nhóm B YL-142…YL-156. ACAD-18 (giả bạn bè Hán–Việt) không nằm ở Nhóm A vì việc xử lý là backfill dữ liệu — xem YL-150. ACAD-25 đã gộp vào YL-045. AUD-01/ACAD-04 đã gộp vào YL-038/YL-049. AUD-05 đã gộp vào YL-012.

---

# NHÓM B — HẠNG MỤC XÂY MỚI

## B1. Module dạy thanh điệu (3 giai đoạn) — nguồn: tone-teaching-research.md; BAO-CAO mục 7

### YL-142 · Module thanh điệu GĐ1 — bóc câu theo âm tiết + luyện tai + tone pairs
- **Loại:** xây mới · **Cụm:** 5 (bản rút gọn làm sớm được ở Cụm 2 theo applicability) · **Mức ưu tiên:** P1
- **Đặc tả:** màn "bóc câu" cho câu trong bài học thật: tách từng âm tiết (pinyin theo âm tiết đã có sẵn, tách bằng khoảng trắng; số ký tự Hán = số âm tiết) + đường cong thanh tĩnh vẽ SVG từ số thanh + nghe riêng từng âm tiết/nghe chậm giữ pitch; bài luyện tai nhận diện thanh, minimal pairs, tone pairs sinh tự động từ kho HSK 1–4 theo ma trận 4×4 (mật độ cặp 2–3 cao nhất) đưa vào phiên thường (thoát khỏi nhánh Legendary); thẻ 4 quy tắc biến điệu; chấm theo **thanh bề mặt** sau biến điệu （你好 → [2,3]; thanh 3 trước thanh khác chấp nhận nửa thanh 3). Nền đã có: PinyinLab (nhóm thanh, minimal/tone-pairs/quiz), detectAllTones, colorizeTonePinyin, thẻ biến điệu ở Chặng 0.
- **Điều kiện tiên quyết:** pinyin theo âm tiết đạt (đã đạt — xem YL-028 sau sửa); audio mẫu phải qua kiểm duyệt trước (YL-046 chặn file thanh 3 chưa đạt; audio từng âm tiết sinh ở YL-149 — trước khi có, GĐ1 chạy bản rút gọn với audio nguyên từ + highlight âm tiết).
- **Nghiệm thu (Gaia):** màn bóc câu mở được cho 100% câu ví dụ stage 1 (test tự động: mọi ExampleSentence tách được, ngoại lệ liệt kê hết); phân bố cặp thanh trong 1.000 phiên mô phỏng: cặp 2–3 có mật độ cao nhất; bộ ca biến điệu chuẩn chấm đúng theo thanh bề mặt.
- **Quyết định chờ user:** D-07 (duyệt hướng module — đã trình, chờ duyệt chung).

### YL-143 · Module thanh điệu GĐ2 — so contour F0 của người học với mẫu
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P2
- **Đặc tả:** thu âm theo từ/câu ngắn; vẽ F0 người học chồng lên contour mẫu (chuẩn hoá semitone tương đối theo giọng từng người; contour mẫu trích offline 1 lần từ mp3); chạm từng âm tiết nghe mẫu + giọng mình nối tiếp; nhãn lệch ở mức "gợi ý nhìn"; UI phải có trạng thái "không đo được" (tracker mất dấu ở thanh 3, nhảy octave, mic nhiễu) thay vì vẽ sai. Khả thi trên iOS: F0 chạy trên mảng PCM Float32 recorder đã gom sẵn, không cần MediaRecorder/ASR.
- **Điều kiện tiên quyết:** **YL-012 (sửa mic iOS) đạt nghiệm thu iPhone thật** — đây là điều kiện cứng duy nhất.
- **Nghiệm thu (Gaia):** trên iPhone thật (ma trận như YL-012): thu → contour vẽ đúng ca chuẩn (đọc đúng thanh contour khớp; đọc sai thanh contour lệch nhìn thấy được); ca nhiễu/mất dấu rơi vào "không đo được", 0 ca vẽ contour sai khẳng định.

### YL-144 · Module thanh điệu GĐ3 — chấm tự động thanh theo từng âm tiết từ F0
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P2
- **Đặc tả:** bộ phân loại rule-based trên đặc trưng F0 từng âm tiết, so với dãy thanh kỳ vọng đã áp biến điệu; phản hồi kiểu "âm tiết 2: bạn đọc thành thanh 2, đúng phải là thanh 3 đọc thấp"; luôn có trạng thái "chưa chắc chắn"; hồ sơ lỗi thanh cá nhân nối sang bài ôn GĐ1 và bot (YL-147). **Cấm tuyệt đối suy kết luận thanh từ ASR.**
- **Điều kiện tiên quyết:** YL-143 chạy ổn + **tập hiệu chuẩn: vài trăm bản thu người học Việt được giám khảo người chấm tay** (chưa có — xem quyết định D-08). Chấm sai còn hại hơn không chấm nên không mở khi chưa hiệu chuẩn.
- **Nghiệm thu (Gaia):** trên tập hiệu chuẩn giữ riêng (không dùng để chỉnh ngưỡng): độ chính xác theo âm tiết đạt ngưỡng chốt trong thiết kế; tỉ lệ "chấm sai khẳng định" (không qua trạng thái chưa chắc chắn) dưới ngưỡng chốt; mọi kết luận thanh đều truy được về đặc trưng F0.

## B2. Bot theo dõi lỗi người học (3 giai đoạn) — nguồn: learner-tracking-design.md; BAO-CAO mục 9

### YL-145 · Bot GĐ1 — nhật ký sự kiện + phân loại lỗi + bảng sau buổi học + drill đích danh
- **Loại:** xây mới · **Cụm:** 1 (làm một lượt với YL-001) · **Mức ưu tiên:** P0 (nền cho QĐ3-G4, QĐ5 re-optimize, đo KPI)
- **Đặc tả:** thêm object store `attemptLog` (IndexedDB) với schema {ts, lang, itemId, wordId, kind, chosen, correct, diagTag, untaught, sessionId, predictedP}; bộ suy mã lỗi 4 tầng `ngôn ngữ.kỹ năng.nhóm.chi tiết` từ (kind, diagTag, diff đáp án gõ); luật phân biệt: sai nghe đúng đọc = lỗi nghe · sai cả hai = chưa nhớ · đúng trắc nghiệm sai khi gõ = chưa sản xuất được · `untaught` không bao giờ là lỗi người học; "điểm yếu thật" cần ≥3 lần sai cùng mã, ≥2 buổi, tỉ lệ ≥40%; bảng sau buổi học: dòng tổng + tối đa 3 điểm vấp (mỗi điểm kèm ví dụ thật của chính người học + 1 câu giải thích không thuật ngữ, sinh bằng mẫu câu theo mã lỗi) + mục "Đã tiến bộ" + danh sách ôn tự sinh (Ôn ngay → FSRS + drill đích danh theo mã lỗi) + tối đa 2 lưu ý hành vi.
- **Điều kiện tiên quyết:** YL-004 (picker xuất diagTag) + YL-001 (taught_set cho cờ untaught). Mọi dữ kiện đã chảy qua đúng 2 điểm cắm DuoLessonScreen.ts:461 / LangLessonScreen.ts:381.
- **Nghiệm thu (Gaia):** 100% lượt làm bài ở phiên Duo + Lang ghi đúng 1 sự kiện (test đếm); bộ ca kiểm chuẩn phân loại đúng mã; bảng buổi học hiển thị ≤3 điểm vấp, mỗi điểm có ví dụ thật từ chính phiên; drill đích danh sinh được từ mã lỗi trong taught_set.
- **Quyết định chờ user:** D-01 (Trung sâu trước hay đều 3 ngôn ngữ — Gaia nghiêng Trung sâu), D-03 (trần 3 điểm yếu/bảng), D-04 (có ghi sự kiện nói ASR cờ tin cậy thấp ở GĐ1 không), D-05 (giữ sự kiện thô 90 ngày hay vô hạn).

### YL-146 · Bot GĐ2 — hồ sơ điểm yếu dài hạn + đồng bộ/tổng hợp ẩn danh + báo cáo bất thường nội dung
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P1
- **Đặc tả:** hồ sơ điểm yếu 4 trạng thái theo tiêu chí số (mới / dai dẳng / đang đỡ / đã khắc phục — đúng 2 buổi khác nhau mới tính khắc phục); góc nhìn nội dung: tỉ lệ sai quan sát vs kỳ vọng IRT theo item, cờ đỏ khi p<0,01 + ≥30 lượt + ≥10 người; item bị cờ đỏ thì treo trọng số lỗi của người học tại đó; β theo item cho hiệu chuẩn (đỡ YL-006); báo cáo bất thường nội dung định kỳ.
- **Điều kiện tiên quyết:** YL-145 có dữ liệu thật + quyết định đồng bộ D-02 (chỉ local thì góc nhìn tập thể không làm được).
- **Nghiệm thu (Gaia):** gieo thử 1 item hỏng vào dữ liệu kiểm: hệ thống gắn cờ đỏ đúng item đó và treo trọng số lỗi người học tại đó; hồ sơ trạng thái chuyển đúng theo bộ ca 2 buổi.
- **Quyết định chờ user:** D-02 (bật đồng bộ + tổng hợp ẩn danh opt-in không — atlas YL-039 nâng thành biện pháp chống mất trắng tiến độ), D-06 (báo cáo nội dung dạng file định kỳ hay màn quản trị).

### YL-147 · Bot GĐ3 — đón sự kiện nói/F0 vào hồ sơ lỗi chung
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P2
- **Đặc tả:** hồ sơ lỗi thanh của module thanh điệu là một lát cắt của cùng hồ sơ bot, ghi cùng schema attemptLog (sự kiện F0 theo âm tiết, thanh bề mặt sau biến điệu, cờ tin cậy thấp khi tracker không chắc); giai đoạn đầu bot chỉ bao phủ nghe/đọc/viết/ngữ pháp, phần nói ghi thô.
- **Điều kiện tiên quyết:** YL-144 (module thanh GĐ3) + tập hiệu chuẩn D-08.
- **Nghiệm thu (Gaia):** sự kiện F0 vào attemptLog đúng schema; drill ôn từ lỗi thanh sinh được từ hồ sơ chung.

## B3. Làm lại audio 0 đồng — nguồn: applicability mục Âm thanh; pilot-package.md; BAO-CAO mục 12.2

### YL-148 · Thí điểm giọng 0 đồng — 200 file HSK 1 A/B (Azure F0 vs Google Neural2, Kokoro làm mốc đo)
- **Loại:** xây mới (đợt 0) · **Cụm:** 4 · **Mức ưu tiên:** P0 (cổng quyết định cho toàn bộ chương trình audio)
- **Đặc tả:** gói đã chốt sẵn trong pilot-package.md: manifest 200 file đại diện (work/pilot200.json — đủ tầng thanh & cặp nhầm, ca TEST ép pinyin hai chiều cho từ đa âm, biến điệu thanh 3 + 一/不 đủ 5 trường hợp, hội thoại 3 vai giọng) + 6 mẫu SSML + cổng kiểm 5 lớp + phiếu chấm A/B với quy tắc chốt định trước. Chỉ tốn ~0,6% quota Azure F0. Chạy: Azure F0 (chính, XiaoxiaoNeural) + Google Neural2 (đối chứng) + Kokoro sinh cùng 200 file làm mốc đo thứ ba (không dùng làm giọng mẫu ZH — 8 giọng Mandarin của Kokoro bị chính VOICES.md chấm hạng D).
- **Điều kiện tiên quyết:** **user làm tay 14 bước đăng ký free tier** (pilot-package Mục 6: Phần A Azure 7 bước + Phần B Google 7 bước, ~15–20 phút trên máy net) và gửi 2 key qua kênh an toàn — xem quyết định D-11. Kỷ luật an toàn tiền: Azure giữ F0 không bao giờ nâng S0 (F0 vượt quota bị từ chối 429, không tự tính tiền); Google **không có metric ký tự/ngày** (đính chính vòng 2) → phanh thật là **bộ đếm ký tự phía client trong runner + budget alert**, ai không có bộ đếm thì không chạy đường Google.
- **Nghiệm thu (Gaia):** 200/200 file qua cổng kiểm 5 lớp có hồ sơ (ASR đối chiếu — từ đơn khớp 100%, câu CER ≤ 2% · kiểm thanh qua chuỗi pinyin có dấu · tốc độ trong dải cấp ±10% · toàn vẹn + đúng ánh xạ); phiếu A/B chốt giọng theo quy tắc định trước; 291 file của YL-047 được kết luận trong cùng đợt (nghe người/PA).
- **Quyết định chờ user:** D-11 (làm 14 bước + gửi key), D-12 (chấp nhận dùng giọng Azure F0 cho bản phát hành chính thức dù Microsoft không cam kết tường minh quyền thương mại đầu ra của F0 như S0 — điểm kiểm chứng vòng 2 nêu).

### YL-149 · Sinh lại toàn bộ audio theo lịch 0 đồng ~2 tháng + biến thể chậm/âm tiết + chuyển Radio sang mp3
- **Loại:** xây mới (chương trình) · **Cụm:** 4 · **Mức ưu tiên:** P1
- **Đặc tả:** nhu cầu đo thật từ repo: ZH 36.560 ký tự thật (đủ biến thể thường + chậm + tách âm tiết = 75.502; ≈151.000 ký tự tính tiền sau nhân đôi CJK, ≈227.000 kể cả biên sinh lại ×1,5 — gọn trong 1 tháng F0) · EN 118.927 (×2 biến thể = 237.854) · JA 45.352 (≈90.704 hai biến thể). Lịch: Tháng 1 — sau YL-148, sinh toàn bộ ZH trên Azure F0; Tháng 2 — EN (F0 hoặc Google) + JA (Google Neural2, có bộ đếm client). Mỗi ngôn ngữ 1 cặp giọng cố định (nữ + nam); bản chậm 0,75–0,8× tổng hợp lại, không kéo giãn file; từ mới ZH có bản tách từng âm tiết (nuôi YL-142); chuẩn hoá âm lượng/định dạng/metadata; nội dung Radio sinh mp3 thay Web Speech TTS (đỡ YL-043); quy ước tên riêng của YL-048 áp dụng trong pipeline; tốc độ theo dải cấp độ (đỡ YL-045). Cổng kiểm như YL-148 cho mọi đợt + người bản ngữ nghe lại ngẫu nhiên 3–5% mỗi đợt và 100% file bị gắn cờ.
- **Điều kiện tiên quyết:** YL-148 chốt giọng + ngưỡng; kỷ luật quota như YL-148.
- **Nghiệm thu (Gaia):** từng đợt: 100% file có hồ sơ qua cổng; đo tốc độ toàn bộ câu mẫu: 0 câu vượt trần dải cấp độ; ánh xạ file↔câu = 100% gắn được câu gốc (đóng luôn YL-038 cho phần sinh mới).
- **Đã loại (không thi công):** thu người thật bộ cờ đầu 300–500 file (ước 500–1.500 USD) — **bị lệnh ngân sách 0 đồng của user gạch**; chỉ mở lại khi user tự nhắc.

## B4. Backfill dữ liệu & dạng bài mới — nguồn: phase2; applicability QĐ5–QĐ8, QĐ10

### YL-150 · Backfill Hán-Việt + cờ giả bạn bè cho 1.315 từ ZH
- **Loại:** xây mới (dữ liệu) · **Cụm:** 3 (theo stage, stage 1 trước) · **Mức ưu tiên:** P1
- **Đặc tả:** schema WordItem chưa có trường `hanViet` (phủ 0% ở ZH; JA đã có 79% ở stage 1 làm mẫu); bổ sung `hanViet` + `falseFriendLevel: 0|1|2` cho 1.315 từ ZH (vd 方便 ≠ "phương tiện"); sinh bằng AI từ điển Hán-Việt + qua cổng duyệt người (G2), 0 đồng bằng quota AI sẵn có. (Nguồn: applicability QĐ10; ACAD-18.)
- **Nghiệm thu (Gaia):** audit đếm trường: 100% từ ZH có hanViet; mẫu 5% duyệt tay đạt; các ca giả bạn bè kinh điển (danh sách nghiên cứu L1) gắn cờ đúng 100%.

### YL-151 · Backfill partOfSpeech/usageNoteVi/literalVi cho 1.091 từ ZH (17% → ≥95%)
- **Loại:** xây mới (dữ liệu) · **Cụm:** 3 · **Mức ưu tiên:** P1
- **Đặc tả:** hiện chỉ 224/1.315 từ (17%, mỗi stage đúng 64/64/64/32 từ đầu) có literalVi/usageNoteVi/partOfSpeech; backfill phần còn lại theo cùng lượt duyệt nội dung với YL-150. POS đầy đủ là điều kiện để tiêu chí nhiễu "cùng từ loại" của YL-027 sống lại.
- **Nghiệm thu (Gaia):** đếm trường ≥95% cho cả 3 trường; mẫu duyệt tay theo stage đạt.

### YL-152 · Backfill ngữ pháp: phủ GrammarSpotlight 100% topic + bổ sung chuyên đề thiếu hẳn
- **Loại:** xây mới (nội dung) · **Cụm:** 3 (authoring) + 5 (cổng production) · **Mức ưu tiên:** P1
- **Đặc tả:** hai phần: (a) GrammarSpotlight hiện phủ ~25% topic (stage 1: 9/34 bài, stage 2: 8/33) — phủ 100% topic theo mẫu 5 bước tường minh ngắn: thẻ explainVi ≤120 từ tiếng Việt + vsVietnameseVi + commonMistakeVi (1 "bẫy người Việt" mỗi điểm); thứ tự đòi sản sinh theo Processability suy từ curriculum. (b) Bổ sung chuyên đề thiếu hẳn (P2-COV-04): ZH — 把 · 被 · bổ ngữ （得/趋向/可能） · so sánh 比 chuyên đề riêng · 离合词 · 存现 · 连动/兼语 · 反问 · trùng điệp (hiện chỉ 29 spotlight/117 bài, phần lớn là khung từ vựng đội lốt); EN — reported speech, tag questions, used to, hệ thống so sánh; JA — nhóm điều kiện と/ば/たら/なら, bị động/sai khiến (N3), thể ない hệ thống. Cổng qua bài: production đạt ≥1 câu tự tạo (dùng YL-153).
- **Nghiệm thu (Gaia):** 100% topic có spotlight đạt chuẩn (đếm + đo độ dài explainVi bằng script); danh sách chuyên đề thiếu ở phase2 có đủ bài trong curriculum; bài có điểm ngữ pháp chỉ hoàn thành khi production đạt.

### YL-153 · Dạng bài tự tạo câu (free production) + chấm bằng grader sẵn có
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P1
- **Đặc tả:** hiện mọi bài đều đóng khung theo 1 đáp án mẫu — chưa có free production. Đường khả thi: translationGrader + aiGuardrail sẵn có; tiêu chí câu đạt: chứa từ đích + không sao chép câu ví dụ + grader đạt. Đồng thời là điều kiện "mastered" của thẻ từ 5 lớp (≥1 câu tự tạo đạt + FSRS đạt stability ngưỡng) và cổng qua bài của YL-152.
- **Điều kiện tiên quyết:** grader Hán tự theo ký tự (YL-033) để phản hồi chỉ đúng chỗ sai.
- **Nghiệm thu (Gaia):** bộ ca: câu sao chép nguyên văn ví dụ bị loại; câu mới đúng đạt; câu sai được chỉ đúng vị trí sai.

### YL-154 · Vòng nghe chuẩn 4 bước cho mọi bài nghe + retention check + shadowing overlay + drill đích danh âm cuối/trường âm
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P2
- **Đặc tả (4 hạng mục con, thi công tách được):** (a) vòng nghe chuẩn: nghe mù → dictation (dùng YL-035) → mở transcript muộn + diff ký tự → nghe lại 1,0×; extensive listening lọc theo độ phủ từ ≥95% bằng coverage gate. (b) Retention check: 14 ngày sau hoàn thành unit, chèn 5–8 câu kiểm tra không báo trước vào phiên; tỉ lệ nhớ trì hoãn hiển thị riêng. (c) Shadowing overlay: waveform mẫu trích offline từ mp3 (decode → peaks, tính 1 lần, cache) + waveform người học từ bản thu WAV, phát chồng/so sánh — thuần client. (d) Module đích danh "Giữ âm cuối" (EN) và "Độ dài là nghĩa" (JA) sinh từ kho từ theo tiêu chí âm cuối/trường âm (dữ liệu phonetic/reading đã phủ 100%).
- **Điều kiện tiên quyết:** (a) cần YL-035 + YL-149 (mp3 Radio); (c) cần YL-012 (mic đạt nghiệm thu).
- **Nghiệm thu (Gaia):** theo từng hạng mục con: luồng 4 bước đúng thứ tự có test; retention check xuất hiện đúng lịch trên tài khoản kiểm; overlay hiển thị được trên iPhone thật sau YL-012.

### YL-155 · Hợp nhất lịch ôn FSRS (phần chờ dữ liệu) + re-optimize tham số
- **Loại:** xây mới · **Cụm:** 5 · **Mức ưu tiên:** P2
- **Đặc tả:** phần làm ngay đã tách sang YL-050; phần này chỉ gồm: lưu review log theo thẻ (db.ts hiện chưa có store cho review log) và chạy FSRS optimizer khi có ≥1.000 lượt review thật; phân tầng retention 0,90 lõi / 0,85 phụ áp dụng đầy đủ khi có số liệu.
- **Điều kiện tiên quyết:** YL-145 ghi sự kiện review đủ lâu để đạt ≥1.000 lượt.
- **Nghiệm thu (Gaia):** optimizer chạy trên log thật, tham số mới được ghi kèm báo cáo so sánh retention dự đoán vs thực tế; không còn tham số mặc định thư viện chạy lặng.

### YL-156 · Bản sao tiến độ ngoài máy (đồng bộ) — chống mất trắng tiến độ
- **Loại:** xây mới · **Cụm:** 3 · **Mức ưu tiên:** P0 (theo rủi ro YL-039)
- **Đặc tả:** tiến độ (FSRS + hồ sơ học) có bản sao ngoài thiết bị để khôi phục khi mất local (ITP 7 ngày, evict, đổi máy — YL-039/056/075); hình thức tối thiểu: đồng bộ tài khoản opt-in như thiết kế bot; dữ liệu học đồng bộ không gồm đáp án gõ nguyên văn; tổng hợp ẩn danh là opt-in riêng tách hẳn (ngưỡng ≥10 người/mục).
- **Điều kiện tiên quyết:** quyết định D-02 của user.
- **Nghiệm thu (Gaia):** ca kiểm: học trên máy A → xoá sạch dữ liệu site → đăng nhập máy B → tiến độ khôi phục đủ (thẻ FSRS + lịch sử tóm tắt), sai lệch 0 ở các trường chốt.

---

# C. QUYẾT ĐỊNH CÒN CHỜ USER CHỐT

| Mã | Quyết định | Nguồn | Ghi chú/Gaia nghiêng |
|---|---|---|---|
| D-01 | Bot GĐ1: ưu tiên tiếng Trung sâu trước hay đều cả 3 ngôn ngữ? | learner-tracking-design (1) | Gaia nghiêng: Trung sâu trước |
| D-02 | Bật đồng bộ tài khoản + tổng hợp ẩn danh (opt-in) không? | learner-tracking-design (2); atlas YL-039 | Quyết định này nay gánh cả việc chống mất trắng tiến độ (YL-156) và góc nhìn nội dung của bot GĐ2; tổng hợp ẩn danh nên là opt-in riêng |
| D-03 | Bảng sau buổi học giữ trần tối đa 3 điểm yếu không? | learner-tracking-design (3) | — |
| D-04 | Bot GĐ1 có ghi sự kiện nói qua ASR kèm cờ tin cậy thấp không? | learner-tracking-design (4) | Chỉ ghi thô, cấm kết luận thanh từ ASR |
| D-05 | Sự kiện thô giữ 90 ngày rồi gộp hay giữ vô hạn? | learner-tracking-design (5) | — |
| D-06 | Báo cáo bất thường nội dung: file định kỳ là đủ hay cần màn quản trị riêng? | learner-tracking-design (6) | — |
| D-07 | Duyệt hướng module thanh điệu 3 giai đoạn (GĐ1 làm trước) | BAO-CAO mục 7 | Đã trình 04:07, chờ duyệt |
| D-08 | Nguồn tập hiệu chuẩn cho thanh GĐ3/bot GĐ3: ai thu vài trăm bản thu người học Việt, ai chấm tay? | tone-teaching-research; YL-144 | Không có tập này thì GĐ3 không mở |
| D-09 | HSK4: bổ sung 509 từ còn thiếu hay hạ nhãn stage 4 bỏ tuyên bố HSK? | YL-031 | Trước mắt gỡ khẳng định HSK4 trong app dù chọn đường nào |
| D-10 | EN/JA: khoá nhãn theo CEFR/JLPT thật hay ghi rõ "chương trình theo chủ đề"? | YL-032 | Cần đo toàn lượng trước khi chốt số |
| D-11 | User làm tay 14 bước đăng ký free tier (Azure 7 + Google 7, ~15–20 phút) và gửi 2 key qua kênh an toàn | pilot-package Mục 6 | Điều kiện duy nhất còn thiếu để chạy thí điểm YL-148; không bước nào trừ tiền nếu làm đúng điểm in đậm trong gói |
| D-12 | Chấp nhận dùng giọng Azure F0 cho bản phát hành chính thức? (Microsoft không cam kết tường minh quyền thương mại đầu ra của F0 như S0) | verification-round2 | Điểm cân nhắc pháp lý duy nhất của đường 0 đồng |
| D-13 | Chính sách vòng đời bản thu giọng người học/trẻ em: lưu ở đâu, bao lâu, ai nghe được, xoá thế nào? | SEC-03 (YL-135) | Phải chốt trước khi mở rộng thu âm (YL-143/144) |
| D-14 | Xác nhận bỏ hẳn hướng thu người thật bộ cờ đầu (500–1.500 USD) theo lệnh ngân sách 0 đồng | BAO-CAO mục 8 | Đã gạch trong YL-149; chỉ mở lại khi user tự nhắc |

---

## Phụ lục — Ánh xạ khử trùng chính (nguồn → mã YL)
- Rò rỉ lộ trình: P2-LEAK-05 + ACAD-01 + QĐ1 → YL-001 · P2-LEAK-08 → YL-002 · P2-LEAK-01 + ACAD-16 → YL-015 · P2-LEAK-02/03 → YL-016 · P2-LEAK-04 → YL-017 · P2-LEAK-06 → YL-018 · P2-LEAK-07 → YL-019 · P2-LEAK-09 + ACAD-05 → YL-020.
- Đáp án/nhiễu: P2-ANS-01 → YL-022 · ANS-02 → YL-023 · ANS-03 → YL-025 · ANS-04 → YL-024 · ANS-05 → YL-003 · DIS-01 + ACAD-08 → YL-026 · DIS-02 + ACAD-10 → YL-027 · DIS-03 → YL-004.
- Phiên âm: PRON-01/02 → YL-028 · PRON-03 → YL-029 · PRON-04 → YL-030. (Số "kana hiện sai dòng" ở đợt kiểm trước đây không tái hiện ở phase2 — JA phiên âm sạch, chỉ còn mẫu romaji YL-029.)
- Bao phủ: COV-01 → YL-031 · COV-02/03 → YL-032 · COV-04 → YL-152 (Nhóm B).
- Chấm/dạng bài: EX-01 → YL-007 · EX-02 → YL-033 · EX-03 + ACAD-02 → YL-034 · EX-04 → YL-009 · EX-05 → YL-008 · EX-06 → YL-005 · EX-07 → YL-035 (dictation) + YL-153/154 (dạng bài mới).
- Âm thanh phase1: P1-00 → YL-036 · P1-02 → YL-037 · P1-03 → YL-038 · P1-04 → YL-044 · P1-05 + ACAD-25 + AUD-11 → YL-045 · P1-06 → YL-046 · P1-07 → YL-047 · P1-08 → YL-048. (P1-01 đã bác ở nguồn — không vào sổ.)
- Truy vết bổ sung (rà nhất quán 09/12 — ánh xạ theo nội dung do agent rà đề xuất, Gaia ghi nhận): ACAD-03 → YL-028 · ACAD-06 → YL-045/046/049 + YL-148/149 · ACAD-07 → YL-142…144.
- Mic/nói: PLAT-01 + applicability mục mic + AUD-05 → YL-012 · QĐ9 + ACAD-14 → YL-013.
- Dữ liệu/vận hành: PLAT-02 = DATA-02 = PERF-03 → YL-039 · OPS-01/02/05/12 + PLAT-13 + DATA-15 → YL-040 · OPS-03 → YL-021 · DATA-13 (Firebase bị xoá) đã gộp vào rủi ro nền của YL-039/YL-156 và mục atlas DATA-13 — không cấp mã riêng vì việc xử lý nằm ở YL-156 + YL-040.
- Số đã đính chính được dùng trong sổ này: MediaRecorder iOS từ 14.5 (không phải 17) · Google không có daily quota cap (dùng bộ đếm client + budget alert) · ITP 7 ngày chỉ áp nhóm tab Safari, Home Screen được miễn trừ · rò rỉ câu ví dụ ZH dùng số toàn diện 30,4% (thay số mẫu 26%) · Kornell & Bjork ~61% vs ~35% (không dùng trong sổ, chỉ ghi nhận đã sửa ở nguồn).
