# BẢN KÊ TOÀN BỘ BỀ MẶT NỘI DUNG + HÌNH ẢNH (3 NGÔN NGỮ: ZH · EN · JA)

- **Ngày lập:** 10/12/2026 (xếp ngay sau khi chốt `DT2-043` `dd2a73a5` và quét hình ảnh `58a66166`)
- **Phạm vi & Nguyên tắc:** **CHỈ KÊ + ĐẾM + PHÂN LOẠI** (CHƯA sửa nội dung ở bước này). Thà kê thừa còn hơn sót — mỗi mục/nhóm đều gắn đúng **1 nhãn trạng thái**:
  - `ĐÃ CÓ BẰNG CHỨNG ĐẠT (dẫn vòng kiểm nào)`
  - `ĐÃ BIẾT LỖI`
  - `CHƯA TỪNG KIỂM`
- **Dữ liệu kiểm đếm tự động đi kèm:** `docs/audit/ban-ke-be-mat-noi-dung-hinh-anh.json` & `docs/audit/visual-surface-audit-3langs.json`

---

## 1. MỌI HÌNH / ICON MINH HOẠ Ở MỌI DẠNG BÀI × 3 NGÔN NGỮ

### 1A. Cấp tài nguyên vật lý & mẫu SVG trong mã nguồn (`1.697` đơn vị)

| # | Nhóm hình / icon | Vị trí nguồn & Dạng bài sử dụng | Ngôn ngữ áp dụng | Số lượng | Nhãn trạng thái |
|---|---|---|---|---:|---|
| 1.1 | Ảnh thương hiệu & PWA (`bao-icon.svg`, `icon-180/192/512/512-maskable.png`, `og-yubao-world.png`) | `public/icons/*` (`11` tham chiếu tại `index.html`, `manifest.webmanifest`, `AppInstallPrompt.ts`) | Chung 3 ngôn ngữ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Quét hình ảnh 10/12/2026 — 58a66166: 6/6 hợp lệ, 0 link gãy)` |
| 1.2 | Dữ liệu nét viết Hán tự & Kanji (`HanziWriter`) | `public/strokes/*.json` (`DuoLessonScreen: stroke-mini`, `HanziLabScreen`, `LangLabScreen`) | ZH + JA | **1.590** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:strokes + Quét hình ảnh 10/12/2026 — 58a66166: 1.590/1.590 JSON hợp lệ)` |
| 1.3 | Lưới ô Mễ Tự Cách CSS SVG | `src/styles/app.css:962` (`stroke-mini`, `HanziLabScreen`, `LangLabScreen`) | ZH + JA | **1** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Quét hình ảnh 10/12/2026 — 58a66166)` |
| 1.4 | SVG đường thanh điệu Chặng 0 & Pinyin Lab | `FoundationLessonScreen.ts` (5 thanh) + `PinyinLabScreen.ts` (5 thanh) | ZH | **10** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Quét cú pháp & hướng nét 10/12/2026 — 58a66166)` |
| 1.5 | Biểu đồ cao độ & sóng âm tương tác | `ToneContourSvg.ts` (1), `ToneContourOverlay.ts` (1), `ShadowingWaveformOverlay.ts` (1) | ZH (F0) · 3 ngôn ngữ (sóng âm) | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-143 541b92a5 + YL-154(c) 2f294fb7 + Quét 10/12/2026)` |
| 1.6 | Icon điều hướng & nút thao tác UI (UI chrome) | `AppShell` (15), `LearningPath` (14), `LangPath` (10), `DuoLesson` (9), `Foundation` (2), `Radio` (1), `SessionTimer` (1) | Chung 3 ngôn ngữ | **52** | `CHƯA TỪNG KIỂM` *(đã kiểm cú pháp 52/52 cân bằng, nhưng chưa có vòng kiểm thẩm mỹ/ngữ cảnh UI riêng)* |
| 1.7 | Mẫu SVG minh hoạ từ vựng theo luật regex (`VISUAL_RULES`) | `src/services/earlyLearnerAdapter.ts` (`4–6`: thẻ từ, `listen-meaning`, `listen-hanzi`/`listen-target`, `match-pairs`) | ZH + EN + JA | **13** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`: lỗi regex `\b` ASCII-only & thiếu biên từ gây sai nghĩa 90,6% lượt khớp)* |
| 1.8 | Mẫu SVG hình học thay thế ngẫu nhiên (`FALLBACK_CUES`) | `src/services/earlyLearnerAdapter.ts` (`shape-sun`, `shape-diamond`, `shape-cloud`, `shape-leaf`, `shape-bell`) | ZH + EN + JA | **5** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`: icon hình học chung chung vô nghĩa + tự đổi icon giữa thẻ từ & nút đáp án)* |
| 1.9 | Mẫu SVG huy hiệu Unit vẽ nét (`UNIT_SCENES` 1–16) | `src/utils/vocabVisuals.ts` (`LangLessonScreen.ts:1511` — mọi `listen-meaning` của cả 4 nhóm tuổi) | EN + JA | **16** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`: icon vẽ nét chung chung theo Unit, không minh hoạ nghĩa từ)* |
| 1.10 | Mẫu SVG minh hoạ bài thích ứng | `src/services/adaptiveLessonGenerator.ts:101` (`buildTopicIllustrationSvg`) | ZH + EN + JA | **1** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`: 1 hình tròn + 2 thanh ngang rỗng)* |
| | **CỘNG NHÓM 1A (Tài nguyên & Mẫu SVG)** | | | **1.697** | *Đạt: **1.610** · Đã biết lỗi: **35** · Chưa từng kiểm: **52*** |

### 1B. Cấp lượt gán minh hoạ thực tế trên từng từ/câu trong bài học (`7.016` lượt × 3 ngôn ngữ)

| # | Bề mặt lượt minh hoạ | Ngôn ngữ | Tổng lượt | Nhãn trạng thái |
|---|---|---|---:|---|
| 1B.1 | `earlyLearnerAdapter.ts` — Lượt khớp **đúng nghĩa** (ZH 118 · EN 53 · JA 99) | ZH + EN + JA | **270** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Quét hình ảnh 10/12/2026 — 58a66166)` |
| 1B.2 | `earlyLearnerAdapter.ts` — Lượt **sai nghĩa** do lỗi regex (ZH 980 · EN 794 · JA 822) | ZH + EN + JA | **2.596** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`; tập con `4–6` tuổi có 598 ca)* |
| 1B.3 | `earlyLearnerAdapter.ts` — Lượt rơi vào **5 hình học vô nghĩa** (ZH 552 · EN 467 · JA 439) | ZH + EN + JA | **1.458** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`; tập con `4–6` tuổi có 307 ca)* |
| 1B.4 | `vocabVisuals.ts` — Lượt gắn **16 icon Unit chung chung** tại `listen-meaning` (EN 1.314 · JA 1.360) | EN + JA | **2.674** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`: không phải minh hoạ theo nghĩa từ)* |
| 1B.5 | `adaptiveLessonGenerator.ts` — Lượt gắn **khung hình tròn + 2 thanh** (ZH 6 · EN 6 · JA 6) | ZH + EN + JA | **18** | **`ĐÃ BIẾT LỖI`** *(Quét 10/12/2026 `58a66166`)* |
| | **CỘNG NHÓM 1B (Lượt minh hoạ trong bài học)** | **3 ngôn ngữ** | **7.016** | *Đạt: **270** · Đã biết lỗi: **6.746** · Chưa từng kiểm: **0*** |

---

## 2. MỌI ÂM NỘI DUNG THEO TỪNG NGÔN NGỮ (`18.137` MP3 nội dung + `40` MP3 UI tiếng Việt của tab khác)

> Tổng số tệp MP3 vật lý trên kho 3 ngôn ngữ đối khớp 1–1 với `qa:audio` (`0` broken, `0` stale, `0` collision, `0` bất thường độ dài, `100,0%` độ phủ).

### 2A. Tiếng Trung (ZH) — **`8.408` tệp MP3 vật lý** (`8.374` tại `public/audio/` + `34` tại `public/audio/zh/`)

| # | Nhóm âm thanh ZH | Số mục phát / clip | Tệp vật lý quy đổi | Nhãn trạng thái |
|---|---|---:|---:|---|
| 2.1 | Chặng 0 — Nền tảng, Onboarding & Pinyin Lab | 39 mục (`165` clip) | 165 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip Đ1/Đ2 + Cổng 4 tầng)` |
| 2.2 | Nhánh chính (S1–S4) — Từ vựng (tốc độ thường) | 1.315 mục | 1.274 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + DT2-016 + YL-046 + Đợt kiểm 200 clip + Cổng 4 tầng 90 clip)` |
| 2.3 | Nhánh chính (S1–S4) — Câu ví dụ (tốc độ thường) | 1.585 mục | 1.552 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-015 147462a6 Whisper 817/817 + UAT-BUG-002 + Đợt kiểm 200 clip)` |
| 2.4 | Nhánh chính (S1–S4) — Hội thoại (`177`), Bài nghe (`112` track + `211` bước), Mẫu câu (`87`), Nhập vai (`87`), Ví dụ ngữ pháp (`82`) | 756 mục | 895 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt #6 ZH nghe 1..11 + Đợt #8 90 clip + YL-152)` |
| 2.5 | Nhánh chính (S1–S4) — Bài đọc & đoạn đọc (tốc độ thường) | 158 mục (`32` bài + `126` đoạn) | 126 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-016 ea1f929f Whisper 35/35 + mẫu 624 1a408806 Whisper 9/9)` |
| 2.6 | Bản đọc chậm ZH (`slow`: từ vựng, câu ví dụ, bài đọc các nhánh) | 2.184 clip chậm | 2.184 *(chứa trùng nhóm với track bên dưới)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + YL-045 kiểm tốc độ + YL-015/YL-016 tái sinh)` |
| 2.7 | Nhánh phụ `BCT` (S1–S4: từ `170` + ví dụ `340` + bài đọc/thoại/nghe/ngữ pháp `916`) | 1.426 mục | 1.930 *(gồm bản chậm)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip + Cổng 4 tầng)` |
| 2.8 | Nhánh phụ `Nâng cao` (S1–S4: từ `165` + ví dụ `330` + bài đọc/thoại/nghe/ngữ pháp `893`) | 1.388 mục | 2.011 *(gồm bản chậm)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip + Cổng 4 tầng)` |
| | **CỘNG ZH (Tệp MP3 vật lý duy nhất trên đĩa)** | **6.667 mục phát thường + 2.184 bản chậm** | **8.408** | *Đạt toàn bộ 8.408 MP3 ở tầng kỹ thuật/loudness/chống lẫn & mẫu Whisper (lưu ý: các clip chưa rơi vào mẫu Whisper vẫn được kiểm 100% qua header, G6, duration, multi-burst)* |

### 2B. Tiếng Anh (EN) — **`4.616` tệp MP3 vật lý** (`public/audio/en/`)

| # | Nhóm âm thanh EN | Số mục phát | Tệp vật lý duy nhất | Nhãn trạng thái |
|---|---|---:|---:|---|
| 2.9 | Chặng 0 — Nền tảng (`23`), Onboarding (`2`), IPA Lab (`57`) | 82 | 19 *(+dùng chung từ kho từ)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt #6 EN hello + Đợt kiểm 200 clip)` |
| 2.10 | Stage 1–4 — Từ vựng (`1.301` stage-word + `185` course-word = `1.314` từ) | 1.486 | 1.314 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip EN 50/50 + Cổng 4 tầng EN 30/30 + 15 clip độc lập)` |
| 2.11 | Stage 1–4 — Câu ví dụ (`2.628` stage-example + `192` course-example) | 2.820 | 2.628 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-036+YL-018 e5278534 Whisper 119/120 + YL-152 Whisper 8/8 + peaks 4/4)` |
| 2.12 | Stage 1–4 — Hội thoại (`157`), Mẫu câu (`54`), Nhập vai (`16`), Truyện/Ngữ pháp | 227 | 655 *(gồm câu ngữ pháp/truyện)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip + Cổng 4 tầng + YL-152)` |
| | **CỘNG EN (Tệp MP3 vật lý duy nhất)** | **4.615** | **4.616** | *Đạt: **4.616** · Đã biết lỗi: **0** · Chưa từng kiểm: **0*** |

### 2C. Tiếng Nhật (JA) — **`5.113` tệp MP3 vật lý** (`public/audio/ja/`)

| # | Nhóm âm thanh JA | Số mục phát | Tệp vật lý duy nhất | Nhãn trạng thái |
|---|---|---:|---:|---|
| 2.13 | Chặng 0 — Nền tảng (`33`), Onboarding (`1`), Kana/Kanji Lab (`264`) | 298 | 185 *(+dùng chung từ kho từ)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt #6 cắt khoảng lặng JA 0.1 + thẻ あ)` |
| 2.14 | Stage 1–4 — Từ vựng (`1.297` stage-word + `160` course-word = `1.360` từ) | 1.457 | 1.360 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip JA 50/50 + Cổng 4 tầng JA 30/30)` |
| 2.15 | Stage 1–4 — Câu ví dụ (`2.717` stage-example + `169` course-example) | 2.886 | 2.719 | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-043 dd2a73a5 Whisper 122/122 + YL-152 Whisper 6/6 + peaks 4/4)` |
| 2.16 | Stage 1–4 — Hội thoại (`123`), Mẫu câu (`43`), Nhập vai (`16`), Truyện/Ngữ pháp | 182 | 849 *(gồm câu ngữ pháp/truyện)* | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + Đợt kiểm 200 clip + Cổng 4 tầng + YL-152)` |
| | **CỘNG JA (Tệp MP3 vật lý duy nhất)** | **4.823** | **5.113** | *Đạt: **5.113** · Đã biết lỗi: **0** · Chưa từng kiểm: **0*** |

### 2D. Âm thanh ngoài kho nội dung 3 ngôn ngữ (ghi nhận để không sót)

| # | Nhóm âm thanh | Vị trí | Số tệp MP3 | Nhãn trạng thái |
|---|---|---|---:|---|
| 2.17 | Lời nhắc giao diện tiếng Việt (`vi` UI prompts — do tab khác mới tạo untracked trên cây dùng chung) | `public/audio/vi/*.mp3` | **40** | **`CHƯA TỪNG KIỂM`** *(chưa vào manifest/baseline Tab C; phát hiện 2 tệp tạm gây cảnh báo orphan)* |

---

## 3. MA TRẬN MỌI DẠNG BÀI × NGÔN NGỮ × NHÓM TUỔI (`258` Ô TỒN TẠI THỰC TẾ TRONG APP)

> Ký hiệu nhóm tuổi theo `src/services/ageBandPolicy.ts`: `4–6` (Mầm non · Audio-first, chỉ 3 dạng nghe–chạm/ghép hình, ẩn viết/gõ, chỉ track Cơ bản) · `7–11` (Tiểu học · track Cơ bản) · `12+` (Thiếu niên · Cơ bản + Nâng cao) · `adult` (Người lớn · đủ Cơ bản + BCT + Nâng cao). Dấu `—` = bị khoá có chủ đích trong mã nguồn.

### 3A. Dạng câu hỏi bài học lõi Tiếng Trung (`DuoLessonScreen.ts` — 13 `DuoQuestionKind`, **`42` ô tồn tại**)

| Dạng bài (`DuoQuestionKind`) | `4–6` | `7–11` | `12+` | `adult` | Số ô | Nhãn trạng thái |
|---|:---:|:---:|:---:|:---:|---:|---|
| `listen-meaning` (Nghe → chọn nghĩa / hình) | ✅ *(Lỗi hình)* | ✅ | ✅ | ✅ | **4** | Ô `4–6`: **`ĐÃ BIẾT LỖI`** *(hình `earlyLearnerAdapter`)* · 3 ô còn lại: `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings + yl022 + E2E)` |
| `listen-hanzi` (Nghe → chọn chữ Hán / thẻ) | ✅ *(Lỗi hình)* | ✅ | ✅ | ✅ | **4** | Ô `4–6`: **`ĐÃ BIẾT LỖI`** *(hình `earlyLearnerAdapter`)* · 3 ô còn lại: `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings + E2E)` |
| `match-pairs` (Ghép cặp chữ/âm – nghĩa/hình) | ✅ *(Lỗi hình)* | ✅ | ✅ | ✅ | **4** | Ô `4–6`: **`ĐÃ BIẾT LỖI`** *(hình `earlyLearnerAdapter`)* · 3 ô còn lại: `ĐÃ CÓ BẰNG CHỨNG ĐẠT (E2E)` |
| `meaning-to-hanzi` (Nghĩa → chọn chữ Hán) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings + yl099AntiGamingDistractors)` |
| `listen-tap` (Nghe câu → xếp thẻ) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (listenTapAndAllKindsPhoneticToggle.test.ts)` |
| `word-bank` (Dịch Việt → xếp thẻ Trung) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings + E2E)` |
| `translate-zh-vi` (Dịch Trung → Việt) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (dt2041 + E2E)` |
| `tone-identify` (Nhận diện thanh điệu) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-046 + DT2-016 + ToneContourSvg)` |
| `tone-pair` (Nhận diện cặp thanh điệu) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (toneBreakdown + YL-046)` |
| `cloze-blank` (Điền khuyết trong câu) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-015 + qa:content)` |
| `radical-build` (Ghép bộ thủ tạo chữ Hán) | — | ✅ | ✅ | ✅ | **3** | `CHƯA TỪNG KIỂM` *(nội dung 223 bộ thủ chưa qua vòng kiểm ngữ nghĩa độc lập)* |
| `stroke-mini` (Viết nét chữ Hán `HanziWriter`) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:strokes 780/780 + writingAndSpeakingFixes.test.ts)` |
| `quick-speak` (Nói nhanh / Shadowing) | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (d4SpeakMicStatesUi + YL-154(c) peaks)` |

### 3B. Dạng câu hỏi bài học lõi Tiếng Anh & Tiếng Nhật (`LangLessonScreen.ts` — 9 `LangQuestionKind` × 2 ngôn ngữ, **`60` ô tồn tại**)

| Dạng bài (`LangQuestionKind`) | Ngôn ngữ | `4–6` | `7–11` | `12+` | `adult` | Số ô | Nhãn trạng thái |
|---|---|:---:|:---:|:---:|:---:|---:|---|
| `listen-meaning` (Nghe → chọn nghĩa / hình + huy hiệu Unit) | EN & JA | ✅ *(Lỗi hình)* | ✅ *(Lỗi hình)* | ✅ *(Lỗi hình)* | ✅ *(Lỗi hình)* | **8** | **`ĐÃ BIẾT LỖI`** *(cả 8 ô gắn 16 icon Unit `vocabVisuals.ts`; riêng 2 ô `4–6` cộng thêm lỗi regex `earlyLearnerAdapter`)* |
| `listen-target` (Nghe → chọn từ đích) | EN & JA | ✅ *(Lỗi hình)* | ✅ | ✅ | ✅ | **8** | 2 ô `4–6`: **`ĐÃ BIẾT LỖI`** *(hình)* · 6 ô còn lại: `ĐÃ CÓ BẰNG CHỨNG ĐẠT (threeLangCoreLoopProbe + qa:audio)` |
| `match-pairs` (Ghép cặp từ – nghĩa/hình) | EN & JA | ✅ *(Lỗi hình)* | ✅ | ✅ | ✅ | **8** | 2 ô `4–6`: **`ĐÃ BIẾT LỖI`** *(hình)* · 6 ô còn lại: `ĐÃ CÓ BẰNG CHỨNG ĐẠT (threeLangCoreLoopProbe)` |
| `meaning-to-target` (Nghĩa → chọn từ đích) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings + threeLangCoreLoopProbe)` |
| `listen-tap` (Nghe câu → xếp thẻ) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-036 + DT2-043 + listenTap test)` |
| `pattern-cloze` (Điền khuyết mẫu câu) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-152 + qa:readings)` |
| `translate-to-vi` (Dịch sang tiếng Việt) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-036 + DT2-043)` |
| `translate-to-target` (Dịch sang EN/JA) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-036 + DT2-043)` |
| `quick-speak` (Nói nhanh / Shadowing) | EN & JA | — | ✅ | ✅ | ✅ | **6** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-154(c) peaks + d4SpeakMicStatesUi)` |

### 3C. Chặng 0 Nền tảng, Phòng thí nghiệm, Đọc, Radio, Ôn tập, Kiểm tra & Mở rộng (**`156` ô tồn tại**)

| Chế độ / Dạng bài | Ngôn ngữ | `4–6` | `7–11` | `12+` | `adult` | Số ô | Nhãn trạng thái |
|---|---|:---:|:---:|:---:|:---:|---:|---|
| `FoundationLessonScreen` — 4 dạng (`concept-pick`, `sound-listen`, `syllable-build`, `match-pairs`) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **48** | `CHƯA TỪNG KIỂM` *(audio đã qua `qa:audio` + Đợt #6, nhưng toàn bộ 48 ô luồng lời giảng & độ tuổi `4–6` trên `syllable-build` chưa kiểm độc lập)* |
| `Stories` / `LangStories` (Đọc hiểu truyện có lọc `ageContentGate`) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-016 + mẫu 624 1a408806 + DT2-004)` |
| `Radio` / `LangRadio` (Nghe mở rộng thụ động) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-154 + Đợt #6 Radio tập 1 + qa:audio)` |
| `ReviewScreen` (Ôn tập FSRS & sổ lỗi) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | `CHƯA TỪNG KIỂM` *(về mặt copy/nội dung ôn từng band tuổi; lõi FSRS đã có unit test Tab B)* |
| `MatchMadness` / `LangMatchMadness` (Ghép nhanh tính giờ) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | `CHƯA TỪNG KIỂM` *(chưa kiểm độ phù hợp nhịp tính giờ cho nhóm `4–6` tuổi)* |
| `MockTestScreen` (Kiểm tra tổng hợp nội bộ 4 phần: Nghe · Từ · Ngữ pháp · Đọc) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-100 yl100MockExam.test.ts + DT2-004)` |
| `ListeningCycle4Step` (Chu trình nghe 4 bước) | ZH · EN · JA | — | ✅ | ✅ | ✅ | **9** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (yl132FreeProdAndListeningUi.test.ts)` |
| `FreeProductionCard` (Sản xuất tự do viết/nói câu) | ZH · EN · JA | — | ✅ | ✅ | ✅ | **9** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (yl153FreeProductionUi.test.ts + freeProductionGrader.test.ts)` |
| `AdaptiveLessonGenerator` (Bài thích ứng theo hồ sơ) | ZH · EN · JA | ✅ | ✅ | ✅ | ✅ | **12** | **`ĐÃ BIẾT LỖI`** *(hình `buildTopicIllustrationSvg` là khung hình học rỗng — `58a66166`)* |
| `PinyinLabScreen` (Phòng thí nghiệm Pinyin & 5 thanh) | ZH | ✅ | ✅ | ✅ | ✅ | **4** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:audio + qa:readings)` |
| `HanziLabScreen` (Phòng thí nghiệm nét viết & bộ thủ Hán tự) | ZH | — | ✅ | ✅ | ✅ | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:strokes + HanziWriter)` |
| `LangLabScreen` — IPA Lab + Drill Âm cuối (`enFinalConsonantDrill`) | EN | ✅ | ✅ | ✅ | ✅ | **4** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (enIpaCrossConsistency + YL-154(d))` |
| `LangLabScreen` — Kana/Kanji Lab + Drill Trường âm/Âm ngắt (`jaDurationDrill`) | JA | ✅ | ✅ | ✅ | ✅ | **4** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (jaKanaRomajiAlignment + YL-154(d) + qa:strokes)` |
| Nhánh phụ ZH `BCT` (`adult`) & `Nâng cao` (`12+`, `adult`) | ZH | — | — | ✅ *(NC)* | ✅ *(BCT+NC)* | **3** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Đợt #14 + DT2-035 + ageBandPolicy)` |
| `AiTutorScreen` (AI đối thoại trực tiếp) | ZH · EN · JA | — | — | — | — *(khoá live)* | **0** | *Khoá cứng live ở cả 4 nhóm tuổi (`allowLiveAiConversation: false`); không tính vào ô mở* |
| | **CỘNG TOÀN BỘ MA TRẬN DẠNG BÀI × NGÔN NGỮ × NHÓM TUỔI** | | | | | **258** | *Đạt: **156** · Đã biết lỗi: **27** · Chưa từng kiểm: **75*** |

---

## 4. MỌI VĂN BẢN NGƯỜI HỌC ĐỌC THEO NHÓM NGUỒN (`29.940` ĐƠN VỊ)

### 4A. Nhóm nguồn Dữ kiện bài học (`content/` + `src/data/` — **`26.785` đơn vị**)

| # | Ngôn ngữ & Nhóm dữ kiện | Nguồn tệp | Tổng số đơn vị | Nhãn trạng thái |
|---|---|---|---:|---|
| 4.1 | **ZH** — Nghĩa từ vựng (`meaningVi`) | `content/stage-{1..4}/words.json` + `tracks/{bct,nang-cao}` | **1.650** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Mẫu 624 1a408806 + yl024_025 + dt2041; 2 mục sắc thái chờ Gaia)` |
| 4.2 | **ZH** — Âm Hán–Việt (`hanViet`) & Ghi chú giả bạn bè (`falseFriendNoteVi`) | nt | **1.715** (`1.650` + `65`) | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-150 3b52c115 — Gate #27)` |
| 4.3 | **ZH** — Chiết tự (`literalVi`) & Mẹo dùng từ (`usageNoteVi`) | nt | **3.300** (`1.650` × 2) | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-151 0fb8a547 — Gate #28 + DT2-008)` |
| 4.4 | **ZH** — Mẹo nhớ chữ (`mnemonic`) | nt | **1.650** | **`CHƯA TỪNG KIỂM`** *(trọn bộ thủ công; mới qua cổng tự động `dt2041`/`yl048` & sửa lẻ vài ca)* |
| 4.5 | **ZH** — Câu ví dụ & bản dịch VI (`examples` — `1.585` chính + `670` BCT/NC) | nt | **2.255** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-015 147462a6 Gate #30 cho 1.585 chính + Đợt #14 cho 670 track; 1 câu BCT outOfLevel trong baseline)` |
| 4.6 | **ZH** — Chuyên đề ngữ pháp (`99` spotlight → `705` trường lời giảng/công thức/so sánh VI/lỗi hay gặp/ví dụ) | `content/**/lessons.json` | **705** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-152 f79027c8 — Gate #29)` |
| 4.7 | **ZH** — Hội thoại (`648`), Mẫu câu (`261`), Nhập vai (`261`) | `content/**/lessons.json` | **1.170** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (qa:readings 32/32 + Đợt #7/#9/#14)` |
| 4.8 | **ZH** — Bài tập & câu hỏi nghe trong bài (`exercises/listening`) | `content/**/lessons.json` | **1.026** | **`ĐÃ BIẾT LỖI`** *(1 ca lệch đáp án `ex-bc-t22n-1` đang trong baseline `qa:content`; 1.025/1.026 đạt)* |
| 4.9 | **ZH** — Bối cảnh truyện, lời nối & mẹo văn hoá (`storyContextVi`, `bridge*`, `cultureTipVi`) | `content/**/lessons.json` | **348** | **`CHƯA TỪNG KIỂM`** *(chưa có vòng kiểm văn phong/ngữ nghĩa độc lập)* |
| 4.10 | **ZH** — Bài đọc (`96` bài: `326` đoạn văn + `301` câu hỏi đọc hiểu) | `content/**/readings.json` | **627** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-016 ea1f929f + DT2-035 + mẫu 624 1a408806; 1 mục sắc thái chờ Gaia)` |
| 4.11 | **ZH** — Bộ thủ (`223`) & giải nghĩa cấu tạo chữ (`1.442`) | `content/radicals.json` | **1.665** | **`CHƯA TỪNG KIỂM`** *(nghĩa tiếng Việt & độ chính xác chiết tự chưa kiểm độc lập)* |
| 4.12 | **ZH** — Bẫy ngữ pháp Việt→Trung (`vi-traps.json`) & Tên chủ đề lộ trình (`curriculum*.json`) | `content/explanations/vi-traps.json`, `content/curriculum*.json` | **114** (`30` + `84`) | **`CHƯA TỪNG KIỂM`** *(chưa có vòng kiểm biên tập tiếng Việt độc lập)* |
| 4.13 | **EN** — Nghĩa từ vựng (`meaningVi`) | `content/en/stage-{1..4}/words.json` | **1.314** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Mẫu 624 1a408806 + YL-030 + DT2-017; 5 mục sắc thái chờ Gaia)` |
| 4.14 | **EN** — Câu ví dụ & bản dịch VI (`examples`) | `content/en/stage-{1..4}/words.json` | **2.628** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-036+YL-018 e5278534 — Gate #31; 0 câu khuôn, 0 B2, 0 rò rỉ stage)` |
| 4.15 | **EN** — Khoá học (16 unit: `37` ngữ pháp + `54` mẫu câu + `100` thoại + `16` truyện + `17` câu hỏi + `34` nhập vai + `72` mẹo/lỗi hay gặp + `16` tiêu đề unit) | `src/data/lang/englishCourse.ts` | **346** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-152 + YL-042 + DT2-028/029 + mẫu 624 1a408806)` |
| 4.16 | **EN** — Dữ liệu 44 âm IPA & hướng dẫn khẩu hình | `src/data/lang/englishIpaData.ts` | **50** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (enIpaCrossConsistency a870568b)` |
| 4.17 | **JA** — Nghĩa từ vựng (`meaningVi`) | `content/ja/stage-{1..4}/words.json` | **1.360** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (Mẫu 624 1a408806 + Đợt #10 + DT2-032/034; 4 mục sắc thái chờ Gaia)` |
| 4.18 | **JA** — Âm Hán–Việt chữ Kanji (`hanViet`) | `content/ja/stage-{1..4}/words.json` | **1.194** | **`CHƯA TỪNG KIỂM`** *(chưa đối chiếu toàn kho với từ điển Hán–Việt như YL-150 bên ZH)* |
| 4.19 | **JA** — Câu ví dụ & bản dịch VI (`examples`) | `content/ja/stage-{1..4}/words.json` | **2.720** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (DT2-043 dd2a73a5 — Gate #32; 0 câu khuôn, Whisper 122/122; 2 mục sắc thái chờ Gaia)` |
| 4.20 | **JA** — Khoá học (16 unit: `35` ngữ pháp + `43` mẫu câu + `77` thoại + `16` truyện + `16` câu hỏi + `32` nhập vai + `70` mẹo/lỗi + `16` tiêu đề unit) | `src/data/lang/japaneseCourse.ts` | **305** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (YL-152 + YL-042 + jaKanaRomajiAlignment)` |
| 4.21 | **JA** — Dữ liệu Kana, biến âm & Kanji cơ bản | `src/data/lang/japaneseKanaData.ts` | **194** | `ĐÃ CÓ BẰNG CHỨNG ĐẠT (jaKanaRomajiAlignment a870568b)` |
| 4.22 | **3 ngôn ngữ** — Chặng 0 Nền tảng (`72` bài/bước + `377` lời giảng/mẹo/gợi ý) | `src/data/foundationCourse.ts` | **449** | **`CHƯA TỪNG KIỂM`** *(mới qua cổng `YL-042` & `qa:audio`, chưa qua vòng kiểm nội dung lời giảng tiếng Việt)* |
| | **CỘNG NHÓM 4A (Dữ kiện bài học)** | | **26.785** | *Đạt: **20.339** · Đã biết lỗi: **1.026** *(1 lỗi thật trong nhóm)* · Chưa từng kiểm: **5.420*** |

### 4B. Nhóm nguồn Chuỗi giao diện & thông báo trong bài (`UI strings` — **`3.155` chuỗi tiếng Việt duy nhất**)

| # | Nhóm mã nguồn UI | Số tệp | Tổng chuỗi tiếng Việt duy nhất | Nhãn trạng thái |
|---|---|---:|---:|---|
| 4.23 | Màn hình học & điều hướng (`src/screens/*.ts`: `DuoLessonScreen`, `LangLessonScreen`, `ProfileScreen`, `OnboardingScreen`, `PinyinLab`, `HanziLab`, `LangLab`, `Stories`, `Radio`, `Review`, `MockTest`, `ParentArea`, `ForParents`, `Privacy`...) | 24 | **1.306** | **`CHƯA TỪNG KIỂM`** *(chưa có vòng kiểm biên tập nội dung Tab C; một phần nhỏ có test UI `DT2-008`/`moi12b` bên Tab B)* |
| 4.24 | Thành phần giao diện (`src/components/*.ts`: `AppShell`, `LangShell`, `FreeProductionCard`, `ListeningCycle4Step`, `SentenceToneBreakdown`, `SessionDiagnosticSummary`, hộp thoại xác nhận/phụ huynh...) | 17 | **340** | **`CHƯA TỪNG KIỂM`** *(tương tự mục 4.23)* |
| 4.25 | Dịch vụ sinh lời nhắc, phản hồi, gợi ý & chuyển ngữ theo tuổi (`src/services/*.ts`: `childCopyAdapter`, `earlyLearnerAdapter`, `ageBandPolicy`, `promptFirstFeedback`, `pronunciationCoach`, `enFinalConsonantDrill`, `jaDurationDrill`, `mockExamGenerator`, `duoSessionGenerator`, `langCourseEngine`, `parentHomeWorksheet`...) | 77 | **1.509** | **`CHƯA TỪNG KIỂM`** *(tương tự mục 4.23)* |
| | **CỘNG NHÓM 4B (UI strings)** | **118 tệp** | **3.155** | *Đạt: **0** · Đã biết lỗi: **0** · Chưa từng kiểm: **3.155*** |

---

## 5. BẢNG TỔNG SỐ THEO TỪNG NHÓM + TỔNG TOÀN BỘ

| Trục bề mặt | Đơn vị tính | Tổng số | ĐÃ CÓ BẰNG CHỨNG ĐẠT | ĐÃ BIẾT LỖI | CHƯA TỪNG KIỂM | Ghi chú trọng yếu |
|---|---|---:|---:|---:|---:|---|
| **1A. Hình ảnh / Icon — Cấp tài nguyên & mẫu SVG** | tệp / mẫu SVG | **1.697** | **1.610** (`94,9%`) | **35** (`2,1%`) | **52** (`3,1%`) | 0 file hỏng; 35 mẫu minh hoạ từ vựng (`13` regex + `5` fallback + `16` Unit + `1` thích ứng) đều lỗi/chung chung |
| **1B. Hình ảnh / Icon — Cấp lượt minh hoạ từ/câu trong bài** | lượt gán × 3 NN | **7.016** | **270** (`3,8%`) | **6.746** (`96,2%`) | **0** (`0,0%`) | 2.596 sai nghĩa + 4.150 icon chung chung/thay thế; là điểm đỏ lớn nhất trên live |
| **2. Âm thanh nội dung (ZH · EN · JA)** | tệp MP3 vật lý | **18.137** | **18.137** (`100,0%`) | **0** (`0,0%`) | **0** (`0,0%`) | ZH `8.408` · EN `4.616` · JA `5.113`; *(+riêng **40** MP3 UI `vi` của tab khác xếp `CHƯA TỪNG KIỂM`)* |
| **3. Ma trận Dạng bài × Ngôn ngữ × Nhóm tuổi** | ô tồn tại thật | **258** | **156** (`60,5%`) | **27** (`10,5%`) | **75** (`29,1%`) | 27 ô lỗi nằm ở các màn có gắn hình minh hoạ (`4–6` + EN/JA `listen-meaning` + thích ứng) |
| **4A. Văn bản người học đọc — Dữ kiện bài học** | đơn vị văn bản | **26.785** | **20.339** (`75,9%`) | **1.026** (`3,8%`) | **5.420** (`20,2%`) | 5.420 chưa kiểm độc lập: `mnemonic` ZH (1.650), `radicals` (1.665), `hanViet` JA (1.194), Chặng 0 (449), ghi chú văn hoá (348), `vi-traps`/curriculum (114) |
| **4B. Văn bản người học đọc — Chuỗi giao diện (`UI strings`)** | chuỗi VI duy nhất | **3.155** | **0** (`0,0%`) | **0** (`0,0%`) | **3.155** (`100,0%`) | Toàn bộ `src/screens`, `src/components`, `src/services` chưa qua vòng kiểm biên tập văn bản tổng thể |
| **TỔNG TOÀN BỘ BỀ MẶT (CỘNG DỒN MỌI ĐƠN VỊ ĐÃ KÊ)** | **đơn vị bề mặt** | **57.048** *(+40 MP3 UI `vi` = **57.088**)* | **40.512** (`71,0%`) | **7.834** (`13,7%`) | **8.702** (`15,3%`) *(+40 = **8.742**)* | Đủ 100% 4 trục, không sót nhánh phụ (`bct`/`nang-cao`), không sót Chặng 0, Lab, UI hay âm UI tab khác |
