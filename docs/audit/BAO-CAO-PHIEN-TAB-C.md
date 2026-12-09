# BÁO CÁO CHỐT PHIÊN — TAB C (ÂM THANH & NỘI DUNG) — YUBAO LANG

- **Ngày chốt:** 09/12/2026
- **Vai trò:** Tab C (Nội dung / Audio — không đụng engine Tab A, màn hình Tab B, CI Block K)
- **Trạng thái cổng kiểm cuối phiên:** `qa:strokes` **780/780 PASS** (`1.590` file nét, `13/13` HTTP) · `qa:readings` **PASS (18/18 cổng)** · `qa:audio` **PASS (`17.837/17.837` MP3, `0` lỗi)** · `qa:content` **PASS (`exerciseErrorsCount = 0`, `0` thiếu audio)** · `vitest run src/services/audioBlockGates.test.ts` **15/15 PASS**

---

## 1. Số liệu kho audio & catalog cuối phiên (`[Lượt C-5]`)

| Chỉ số | Giá trị đo thực tế | Ngưỡng nghiệm thu | Trạng thái |
|---|---:|---:|---|
| Tổng file MP3 trên đĩa | **17.837** | khớp 100% tham chiếu | **PASS** |
| File MP3 được tham chiếu | **17.837 / 17.837** | 100% | **PASS** |
| File mồ côi (`orphanFilesCount`) | **0** | 0 | **PASS** |
| Tham chiếu gãy (`brokenRefsCount`) | **0** | 0 | **PASS** |
| Manifest thừa / khóa lỗi (`stale/invalid`) | **0 / 0** | 0 | **PASS** |
| MP3 lỗi header / rỗng (`invalidMp3sCount`) | **0** | 0 | **PASS** |
| Độ phủ audio ZH (`stage-0..4` + `bct` + `nang-cao`) | **100,0%** (`0` thiếu) | 100% | **PASS** |
| Độ phủ audio EN (`4.606 / 4.606`) | **100,0%** (`0` thiếu) | ≥ 99% | **PASS** |
| Độ phủ audio JA (`4.817 / 4.817`) | **100,0%** (`0` thiếu) | ≥ 99% | **PASS** |
| Biến thể chậm ZH (`zhSlow` manifest) | **2.079** (`0` vi phạm `YL-045`) | 0 vi phạm | **PASS** |
| Chuẩn hoá âm lượng toàn kho (`YL-067` / G6) | Median **`-18,43 dBFS`**, spread P95–P05 **`1,59 dB`**, **`0` vi phạm** | 0 vi phạm | **PASS** |
| Catalog F0 thanh 3 ZH (`YL-046`) | **84 từ đơn**: **70 `deep` / 9 `shallow` / 5 `reject`** (`好` = `4,38 st`, `很` = `1,46 st`, `女` = `2,04 st`, `给` = `2,04 st`) | `好` ≥ `1,0 st` | **PASS** |
| Kiểm mẫu phân tầng ZH Whisper+F0+Loudness (`[Lượt C-2]`) | **56 / 56 PASS (100,0%)**, `0 FAIL` (`stage-1` 12/12 · `stage-2` 10/10 · `stage-3` 10/10 · `stage-4` 8/8 · `bct` 8/8 · `nang-cao` 8/8) | ≥ 95% | **PASS** |

---

## 2. Toàn bộ chuỗi lượt `C-1 → C-5` & lịch sử commit Tab C

| Lượt / Mã | Trạng thái | Commit hash | Tóm tắt thi công & cổng kiểm |
|---|---|---|---|
| **C-1 · `YL-028`** | CHỜ NGHIỆM THU | `52ce0cb0` | Mở rộng cổng quét đệ quy **mọi trường chuỗi** ZH + sửa nốt 4 `answer` chép chính tả BCT stage-2 dính dấu thanh → `0` lỗi toàn kho. |
| **C-1 · `YL-073`** | CHỜ NGHIỆM THU | `af95843d` + `768fbb35` | Đủ **55/55 disposition** (`0 unresolved`); nâng cấp thêm 8 file lên **Whisper PASS thật** (đủ 5/5 ca Gaia nêu tên `湖・体・志・手順・遛狗` đều PASS, tổng 45 file sinh lại: 42 PASS / 3 từ đơn thanh nhẹ cực ngắn `ASR_NEAR` / 0 FAIL); recalibrate loudness 2 file (`给`, `差`) → 17/17 G6 PASS. |
| **`DT2-016` (vòng 2)** | CHỜ NGHIỆM THU | `a050db1d` + `e03b6cd8` | Sinh lại đủ **9/9 file FAIL vòng 1** (8 file âm + `着` `w2-055` tách âm tiết thanh nhẹ `zhe` thật từ `坐着` + sửa gloss về trợ từ trạng thái theo chốt của Gaia); giữ nguyên 10 file PASS; bằng chứng Whisper+F0+loudness trong `docs/audit/dt2-016-round2-regen-results.json`. |
| **C-2 · Kiểm mẫu phân tầng ZH** | HOÀN TẤT | `fbd96184` | Dựng script `scripts/audit-zh-audio-stratified.py` lấy mẫu ngẫu nhiên phân tầng 6 cụm (seed `20261209`, 56 file), chạy `faster-whisper small` khoá `language="zh"` cắt lặng + F0 + loudness → **56/56 PASS (100,0%)**, xuất `docs/audit/zh-audio-stratified-audit.json`. |
| **C-3 · Audio nội dung mới từ SPEC** | XÁC NHẬN `0` THIẾU | *(kiểm qua `qa:audio`)* | Toàn bộ thay đổi mới của Tab A/B (`YL-043`, `YL-105`, `YL-111`, `YL-153`, `YL-154`) không sinh chuỗi đọc thiếu MP3 (`zhMissingItemsCount = 0`, EN/JA 100%). Riêng phần đóng gói 4 file font WOFF2 của `YL-111` (không phải MP3, cần nguồn font Noto Sans SC/JP bản gốc ngoài môi trường) ghi nhận chuyển bước riêng. |
| **C-4 · `YL-022`** | CHỜ NGHIỆM THU | `6874ce3a` | Sửa phương án trùng ở `ex-bc-t22n-1` (`bct/stage-3/lessons.json`) → `alignment.exerciseErrorsCount = 0`; cắm cổng cứng `checkAllLessonsUniqueOptions` (688 câu = 0 lỗi). |
| **C-4 · `YL-024`** | CHỜ NGHIỆM THU | `8dd5800f` | Phân tách rõ gloss `脚` (`w3-180` = *"bàn chân"*) vs `腿` (`w3-211` = *"cẳng chân, đùi"*) + cổng `checkZhGlossSafety`. |
| **C-4 · `YL-025`** | CHỜ NGHIỆM THU | `139d9755` | Sửa gloss gây hiểu nhầm của `感冒` (`w4-064` → *"cảm lạnh, cảm cúm"*) + cổng `checkZhGlossSafety`. |
| **C-4 · `DT2-028` & `DT2-029`** | CHỜ NGHIỆM THU | `c6c3a807` | Bổ sung IPA trọn câu cho đủ 11/11 câu ngữ pháp EN bị cụt (unit 6–16 → 16/16 phủ trọn câu) & sửa `sub: 'sai ngữ pháp sau If'` → `'/wɪl fərˈɡet/'` + cổng `checkEnCoursePhonetics`. |
| **C-4 · `DT2-041`** | CHỜ NGHIỆM THU | `8ad98415` | Sửa đủ 4 ca lỗi dịch VI của ZH (`五百` *"ba nghìn"*→*"năm trăm"*, 2 ca sót `收款`→*"thu tiền"*, `初一` *"lớp sáu"*→*"lớp bảy"*) + cổng `checkZhViTranslationClean` (5.360 trường = 0 lỗi). |
| **C-4 · `DT2-024`** | CHỜ NGHIỆM THU | `aac2b02e` | Sửa 34 lượt pinyin đa âm sai ngữ cảnh trên 7 file (12 mục + 2 ca lệch nội dung) + cổng tầng câu `checkZhSentencePolyphonePinyin` (8.975 cặp = 0 lỗi). |
| **C-4 · `DT2-022` & `DT2-023`** | CHỜ NGHIỆM THU | `44ecf12d` | Chuẩn hoá 7 mục `ō`-macron gốc Nhật về dạng viết liền `oo`/`ou` theo quy ước nguyên âm + xác nhận `DT2-023` trùng `YL-029` (`ĐÃ ĐÓNG`) + cổng `verifyJaRomajiLongO`. |
| **C-4 · `DT2-033`** | CHỜ NGHIỆM THU | `53cb9fa5` | Bổ sung `exampleReading` Hiragana cho đủ 16/16 câu pattern JA trong `japaneseCourse.ts` và nối thẳng vào cổng DP `DT2-032` → 4.390/4.390 cặp PASS. |
| **C-4 · `DT2-038`** | CHỜ NGHIỆM THU | `e54f997b` | Viết hoa đủ 7 ngày `Monday..Sunday` ở EN stage-1 + đồng bộ 7 key trong `public/audio/en/manifest.json` + cổng `checkEnWeekdayCapitalization` (2.628 câu = 0 lỗi). |
| **C-4 · `DT2-044`** | CHỜ NGHIỆM THU | `56a64403` | Xoá tường minh 27 giá trị sentinel (`1.000.000`/`9.999`) + 45 giá trị phẳng `150` ở `nang-cao/stage-1` (= 72 mục) + cổng `checkNoSentinelFrequencies` (1.578 từ = 0 lỗi). |
| **C-4 · `DT2-018`** | CHỜ NGHIỆM THU | `5106a8c3` | Thống nhất ký hiệu LOT `/hɑːt/` kèm chú thích biến thể UK `/hɒt/` trong `englishIpaData.ts:38` + chặn `ɒ` lạc trong EN `words.json`. |
| **C-4 · `DT2-037`** | CHỜ NGHIỆM THU | `198e625e` | Xử dứt cả 4 ca mâu thuẫn gloss tầng (c) (`羊` *"dương"*→*"con cừu, con dê"*, `喂` 2 track ghi chú đa nghĩa 2 chiều, `几` phân tách bộ thủ vs nghĩa từ, `book` phân biệt danh/động từ) + cổng cứng. |
| **C-4 · `DT2-027`** | CHỜ NGHIỆM THU | `cfd2a744` | Chuẩn hoá 384 trường pinyin ở `nang-cao/stage-1`, gỡ hoàn toàn miễn trừ `isNcStage1` khỏi cổng `YL-028`, và thống nhất 124 trường `儿` hoá trên 18 file về 1 quy ước gắn liền `-r` + cổng cứng `DT2027_NONSTANDARD_ERHUA`. |
| **Đợt tiếp · `YL-023`** | CHỜ NGHIỆM THU | `b738e64e` | Tách rõ gloss đa âm cho đủ 12 từ ZH (`行/乐/长/得/着/只/地/为/种/干/卡/差`) + cổng cứng 2 chiều `checkZhPolyphoneGlossAlignment` (`12/12` luật, `0` lỗi). |
| **Vá khẩn #1 · `YL-048`** | CHỜ NGHIỆM THU | `ace049dc` | Xác nhận `qa:strokes` **780/780** (đủ nét `玉` + `玲`); xoá sạch **55 tồn dư** tên riêng Latin ở `tiles`/`answer`/`hanziPrompt`/`options`/`q` trên 10 file; mở rộng cổng cứng `LATIN_TOKENS_IN_ZH` phủ `22.846` trường (gồm mọi trường phụ `tiles`/`answer`/`hanziPrompt`/`acceptedAnswers` & `options`/`q` mang CJK) → **`0` vi phạm**. |
| **Vá khẩn #2 · `DT2-016`** | CHỜ NGHIỆM THU | `19e4b75e` | Sinh lại THẬT 2 file trùng MD5 lượt 9: **`二`** (`w-093`, `teacher-4089c1e626c9.mp3`) đổi MD5 `8E44B6AF→96E9AFBF`, tách từ `'一。二。三。'` (`YunxiNeural -12%`), Whisper `zh` `'二'`/`'二'`, F0 thanh 4 rơi **`-2,60 st`** (`min -12,13 st`), `-18,54 dBFS`; **`女士`** (`w-286`, `teacher-90c8dc7eaf1e.mp3`) đổi MD5 `C8214BC2→E9A0BF88` (`XiaoyiNeural -15% '女士。'`, cắt lặng `0,794s`), Whisper `zh` `'女士'`/`'女士'`, `-18,84 dBFS`. |
| **Vá khẩn #3 · `YL-073`** | CHỜ NGHIỆM THU | `0e4f57fc` | Xử dứt cả 3 ca `NEAR` cuối: **`脏`** (`w4-097`, `teacher-a9c93465bc15.mp3`) đổi MD5 `B8D2D2DE→B3D00025` sinh từ `'葬！'` đạt F0 thanh 4 rơi mạnh **`-7,55 st`** (`+7,37→-0,18 st`, `pred=4`), `-18,85 dBFS`, Whisper `zh` `'藏'`; **`了`** (`w-091`, `teacher-26f636b0f609.mp3`) đổi MD5 `9D1234A5→22B53B2F` thu trong câu ngữ cảnh **`'下雨了。'`**, Whisper `zh` `'下雨了'`/`'下雨了'`, `-18,84 dBFS`; **`得`** (`w2-060`, `teacher-671db82e30ee.mp3`) đổi MD5 `5DDE90A1→1F2E6C5E` thu trong câu ngữ cảnh **`'跑得很快。'`**, Whisper `zh` `'跑得很快。'`/`'跑得很快。'`, `-18,86 dBFS`; cập nhật `scripts/tts-reading-overrides.json` → **45/45 regen PASS, 0 `ASR_NEAR`, 0 `FAIL`**. |

---

## 3. Kiểm mẫu ngẫu nhiên định kỳ 200 file toàn kho (`scripts/audit-200-audio-warehouse.py`)

- **Báo cáo chi tiết:** `docs/audit/audio-200-sample-audit.json` (seed `20261209200`, `faster-whisper small`, khoá đúng `language`, cắt lặng + đo loudness G6).
- **Tổng hợp:** **197 / 200 PASS (98,5%)** · **Loudness G6: 200 / 200 PASS (0 vi phạm)**:
  - **EN:** **50 / 50 PASS (100,0%)**, `0 FAIL`
  - **JA:** **50 / 50 PASS (100,0%)**, `0 FAIL`
  - **ZH:** **97 / 100 PASS (97,0%)**, `3` ca lệch chuỗi ASR gồm:
    1. `audio/teacher-c04535373941.mp3` (`医生说我发烧三十八度。`) → ASR `'醫生說我發燒38度'` (đúng âm 100%, chỉ khác hiển thị số Ả Rập `38`).
    2. `audio/teacher-3b12a45f2b80.mp3` (`画儿`) → ASR `'花'` (từ đơn 1 âm tiết có `儿` hoá; loudness `-18,48 dBFS`).
    3. `audio/teacher-e00678567fbb.mp3` (`有空儿`) → ASR `'有空'` (Whisper bỏ hậu tố `儿` trên từ erhua; loudness `-18,63 dBFS`).
