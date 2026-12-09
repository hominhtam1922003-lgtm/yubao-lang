# BÁO CÁO CHỐT PHIÊN — TAB C (ÂM THANH & NỘI DUNG) — YUBAO LANG

- **Ngày chốt:** 09/12/2026
- **Vai trò:** Tab C (Nội dung / Audio — không đụng engine Tab A, màn hình Tab B, CI Block K)
- **Trạng thái cổng kiểm cuối phiên:** `qa:strokes` **780/780 PASS** (`1.590` file nét, `13/13` HTTP) · `qa:fonts` + `qa:fonts:dist` **PASS** (`463,17 KB ≤ 550 KB`, `0` thiếu glyph trên `2.253` ZH + `1.345` JA) · `qa:readings` **PASS (26/26 cổng, `0` lỗi)** · `qa:audio` **PASS (`17.837/17.837` MP3, `0` đụng độ, `0` bất thường độ dài, `0` lỗi)** · `qa:profile` **PASS (`sai lệch 0`)** · `audit-clip-integrity.py` **PASS (`0` đụng độ · `0` bất thường độ dài · `0/5.183` multi-burst · `90/90` Whisper 3 ngôn ngữ PASS, `0` hallucination)** · `vitest` (`audioBlockGates` 24/24) **PASS**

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
| **Vá lượt 10 · `DT2-027`** | CHỜ NGHIỆM THU | `b8faed27` | Sửa đúng 9 vị trí `"er"` trung tính tách rời (`w-324`, `w2-176`, `w2-272`, `w2-291`, `w2-299`, `w2-303`, `w3-187`, `w4-227`, `w4-237`) sang `-r`; mở rộng cổng `DT2027_NONSTANDARD_ERHUA` (`hasNonstandardErhua`) bắt cả `" er"` trung tính → quét lại toàn bộ **17.731** trường pinyin trong 41 file ZH (`17.954` gồm radicals/pinyin): **`0` lỗi**. |
| **Vá lượt 10 · `YL-111` (+ `DT2-020`)** | CHỜ NGHIỆM THU | `377826d1` | Tạo 4 file subset TrueType WOFF2 từ nguồn mở SIL OFL 1.1 Noto Sans CJK SC/JP (`src/assets/fonts/yubao-{zh-sc,ja-jp}-{400,700}.woff2`): ZH **295,26 KB** `≤ 300 KB` (**2.253/2.253** glyph, `0` thiếu), JA **167,91 KB** `≤ 250 KB` (**1.345/1.345** glyph, `0` thiếu), tổng **463,17 KB** `≤ 550 KB` (giảm **74,1%** so với 1,14 MB cũ); dựng `src/styles/cjk-fonts.css`, thay import `src/main.ts`, gỡ `@fontsource/noto-sans-sc`, dựng `scripts/build-cjk-font-subsets.{mjs,py}` + cổng thuần Node `scripts/verify-font-glyphs.mjs` (`npm run qa:fonts` & `qa:fonts:dist` PASS, `npm run build` PASS). |
| **Đợt mới · `DT2-016` vòng 3** | CHỜ NGHIỆM THU | `6592eb33` | Xuất gói sạch vòng 3 cho Gaia nghe lại (`docs/audit/dt2-016-round3-gaia-pack.{json,md}`), đối chiếu MD5 trực tiếp trên đĩa cho đủ 2 file mới (`二` `96E9AFBF...`, `女士` `E9A0BF88...`) + 7 file PASS vòng 2 + 3 file `YL-073`. |
| **Đợt mới · `YL-143` (bàn giao C)** | CHỜ NGHIỆM THU | `541b92a5` | Dựng `scripts/extract-zh-f0-contours.mjs` (YIN 16 kHz khớp 1–1 `toneF0Core.ts`) và trích offline 4 manifest `public/audio/zh/f0-contours-s{1..4}.json` phủ **1.591/1.591** từ + câu ngắn Stage 1–4 (`0` thiếu, `0` lỗi schema) + cổng `--verify` & test trong `audioBlockGates.test.ts`. |
| **Đợt mới · `DT2-025`** | CHỜ NGHIỆM THU | `f44bf28f` | Chốt quy ước âm gốc GB/T 16159-2012 cho `一` (`yī`) và `不` (`bù`), chuẩn hoá **565 vị trí** trên toàn kho ZH (nhất quán 100% với biến điệu 3+3 và engine đọc thật `YL-142`) + cổng cứng `dt2025_yiBuCitation` (**17.731/17.731** trường = **`0` lỗi**). |
| **Đợt mới · `DT2-026`** | CHỜ NGHIỆM THU | `d862ed16` | Chốt bảng 25 mục thanh trung tính chuẩn Hiện Đại Hán Ngữ Từ Điển (`这个/那个/一个/东西/告诉/意思/喜欢/朋友/知道…`, giữ nguyên `东西方`/`各奔东西`), chuẩn hoá **509 vị trí** trên 34 file ZH + cổng cứng `dt2026_neutralTone` (**17.731/17.731** trường = **`0` lỗi**). |
| **Đợt mới · `YL-030`** | CHỜ NGHIỆM THU | `e61da982` | Đối chiếu toàn bộ **1.314/1.314** từ EN với CMUdict (1.215 từ đơn + 86 cụm ghép) & chuẩn Oxford/MW (13 từ hiện đại OOV) → mở rộng `scripts/en-cmudict-ref.json` đạt **100,0% phủ 1.314/1.314**; sửa 2 ca (`contemporary`, `mindfulness`); nâng cổng `verifyEnIpaEntry` kiểm ký tự IPA + khung phụ âm + khoảng cách âm vị → **`0` lỗi**, xuất `docs/audit/yl-030-en-ipa-audit.json`. |
| **Vá sau Lượt 11 · `YL-042/YL-127` (dữ kiện C)** | CHỜ NGHIỆM THU | `da9ccd69` | Gỡ sạch 100% nhãn dải chứng chỉ giả (`CEFR A1–B2`, `JLPT N5–N3`) trên `englishCourse.ts` (27 điểm), `japaneseCourse.ts` (23 điểm), `foundationCourse.ts` (8 điểm) + cắm cổng cứng `yl042_courseDataCertLabels` (`72` trường = `0` lỗi). |
| **Vá sau Lượt 11 · `DT2-016` (`二` vòng cuối)** | CHỜ NGHIỆM THU | `8408bca0` | Sinh lại RIÊNG file `二` (`w-093`, `public/audio/teacher-4089c1e626c9.mp3`) bằng `zh-TW-HsiaoChenNeural -12% '二。'`, MD5 `96E9AFBF→EE6A54C2` (4.076B, `0,414s`, `-18,85 dBFS`), Whisper `zh` = `'2'`/`'二'`, **F0 lõi (13 khung) rơi đơn điệu thanh 4 `Q1→Q3 = -5,46 st`, `coreDelta = -5,72 st`**; đồng bộ lại `public/audio/zh/f0-contours-s1.json`. |
| **Vá sau Lượt 11 · `YL-016` (phần C + `YL-017`)** | CHỜ NGHIỆM THU | `ea1f929f` | Chuẩn hoá 14 từ Stage-1 (`level: 1`) + `w-073 在` (`topicId: 5`); sửa sạch **35 đoạn** trên 18 bài đọc rò rỉ (`stage-1..4/readings.json`), nướng `knownPercent` (`maxDrift = 0`) vào **32/32** bài đọc; sinh lại **70 MP3** (35 thường + 35 chậm), **Whisper khoá `zh` PASS 35/35** (`minSim = 0,9063`); cắm cổng cứng `yl016_readingStageLeak` (**0/32 bài rò rỉ, `maxDrift = 0`**). |
| **Đợt mới #1 · `UAT-BUG-002` (Đa âm ngữ cảnh)** | CHỜ NGHIỆM THU | `fad81a03` | Thống nhất **9/9** `谁` (`shuí → shéi`) + sửa **49 ca lệch đa âm pinyin↔audio** (`都`, `得`, `地`, `便宜`, `两行`, `调大`, `用处`, `落下`, `饿不着`, tổng **58 ca**); mở rộng cổng cứng `dt2024_zhPolyphoneSentence` lên **44 luật ngữ cảnh + quét token đọc** (**17.097/17.097 trường = `0` lỗi**). |
| **Đợt mới #2 · `YL-154(c)` (Waveform peaks)** | CHỜ NGHIỆM THU | `2f294fb7` | Dựng `scripts/extract-waveform-peaks.mjs` + xuất 12 manifest `public/audio/{zh,en,ja}/peaks-s{1..4}.json` phủ **8.161/8.161** MP3 (`0` thiếu, `0` lỗi schema) + cổng `--verify` & test `audioBlockGates.test.ts` (**20/20 PASS**). |
| **Đợt mới #3 · Kiểm 200 file đợt 2** | HOÀN TẤT | `9f91e3ed` | Chạy `audit-200-audio-warehouse.py --seed 20261209202`: **196/200 PASS**, Loudness G6 **200/200 PASS**; sinh lại 2 ca trượt thật (`禁忌`, `洗衣机`) → Whisper `zh` PASS 100%. |
| **Đợt mới #4 · Nhất quán đọc 3 ngôn ngữ (ZH+EN+JA)** | CHỜ NGHIỆM THU | `a870568b` | **ZH:** Whisper khoá `zh` mẫu **15/15 ca đa âm PASS** (`zh-polyphone-15-whisper-verify.json`). **EN:** vá xung đột `chair` (`/tʃeər/→/tʃer/` ở `englishIpaData.ts`) + cổng `enIpaCrossConsistency` (**1.532 mục / 1.504 từ, `0` lỗi**). **JA:** cổng `jaKanaRomajiAlignment` (**1.554 mục, `0` lỗi**, gieo thử bị chặn cứng). |
| **Đợt mới #5 · `YL-017` (Hạ stage 75 hư từ ZH)** | CHỜ NGHIỆM THU | `efc0739d` | Hạ **75 hư từ cơ bản** (`57→S1 topicId=8`, `18→S2 topicId=16`, giữ 1.315 từ & không đụng `topicId=1`), sửa 2 gloss lỗi (`过`, `比`), đồng bộ `readings.json` (chính + track `bct`/`nang-cao`), `f0-contours` & `peaks`; giảm **-94,6%** lượt rò rỉ của nhóm hư từ gốc (`205→11`, tổng `631→501`, `-58` câu rò rỉ); cắm cổng cứng `yl017_functionWordsStage` (**75/75 PASS**). |
| **Đợt mới #6 · Kiểm âm lẫn clip 6 mục đích danh** | CHỜ NGHIỆM THU | `7558e567` | Chép Whisper (khoá ngôn ngữ + auto-detect) & đo bao biên độ 22 clip liên quan 6 mục từ live (`JA 0.1`, `EN hello`, `Hồ sơ Anh UK`, `ZH nghe câu 1..11`, `Radio tập 1`, `thẻ あ`): **0/6 lẫn clip trên đĩa** (`0` đụng độ, `0` bất thường độ dài, `0/5.183` multi-burst); cắt ~1,5s khoảng lặng thừa cuối 9 clip JA 0.1 + `EN hello` → `0` hallucination (`docs/audit/clip-bleed-6-suspects-audit.json`). |
| **Đợt mới #7 · Chuẩn hoá lệch đọc thẻ↔ví dụ ZH + `音乐`/`变为`** | CHỜ NGHIỆM THU | `f10d2bf4` | Vá **207 trường** trên **20 tệp ZH** đồng nhất **68 cụm từ đa âm tiết** giữa thẻ từ và ví dụ/hội thoại/bài đọc; sửa dứt **2 lỗi cứng** (`音乐` `yīn lè→yīn yuè` 3 chỗ, `变为` `biàn wèi→biàn wéi`) + 1 ca sai hẳn pinyin (`努力学习`); cắm cổng cứng `zhCardExamplePinyin` (**16.539 cặp / 1.196 từ chuẩn, `0` lỗi**) + `dt2024_zhPolyphoneSentence` **46 luật**. |
| **Đợt mới #8 · Cổng chống lẫn clip 3 ngôn ngữ** | CHỜ NGHIỆM THU | `63b6ed49` | Dựng `scripts/audit-clip-integrity.py` (4 tầng) + cắm `manifestCollisionsCount=0` & `clipDurationAnomaliesCount=0` vào `verify-audio-integrity.mjs` (`qa:audio`) + test gieo thử lẫn clip vào `audioBlockGates.test.ts` (24/24 PASS); quét toàn kho **17.837/17.837 MP3** (`0` đụng độ, `0` bất thường độ dài, `0/5.183` multi-burst), Whisper 3 ngôn ngữ **89/90→90/90 PASS (100,0%)**, `0` hallucination sau khi sinh lại `audio/male-0e0fb2167fb4.mp3` (`太好了！新娘是谁？`, `sim=1,0`). |
| **Đợt mới #9 · `DT2-016` hồ sơ F0 cuối `二`** | CHỜ NGHIỆM THU | `985ad181` (+`8408bca0`) | Đo kiểm F0 lõi `-6 dB`/`-12 dB` trên bản `EE6A54C2`: rơi đơn điệu **`258,1→188,2 Hz`, `Q1→Q3 = -5,19 st`, `delta = -5,47 st`**, Whisper raw = `'2'`; đối chuẩn 4 giọng `zh-CN` đều trượt → giữ `EE6A54C2` (`docs/audit/dt2-016-er-f0-final-dossier.json`). |
| **Đợt mới #10 · Rà tay 144 cặp ZH chưa căn tự động** | CHỜ NGHIỆM THU | `570c23cd` | Sửa sạch **38 ca lỗi thật** (`一下儿子 yī xiàr zi→yī xià ér zi`, `不一会儿`, `笑话儿`, `老头儿`, 17 `passagePinyin` còn `Yubao/Linh`...); nâng Gate #26 hiểu `儿` hoá + Latin → **15.293 cặp, `unaligned = 0`, `errors = 0`** (`docs/audit/zh-unaligned-examples-manual-audit.json`). |
| **Đợt mới #11 · Kiểm giá trị đọc 100 EN + 100 JA** | CHỜ NGHIỆM THU | `28da12c8` | Mẫu ngẫu nhiên 100 EN (`CMUdict`/Oxford) + 100 JA (`UniDic`/`pykakasi`/Hepburn): **`0/100` (0,0%) lỗi thật ở cả hai ngôn ngữ**; quét thêm trọng âm toàn kho 1.314 EN vá 2 ca GenAm (`multitask`, `renaissance`) (`docs/audit/en-ja-100-reading-value-audit.json`). |
| **Đợt mới #12 · Gói bằng chứng nghiệm thu lượt 12** | CHỜ NGHIỆM THU | `a76f388c` | Tổng hợp đầy đủ toàn bộ hạng mục Tab C kèm commit + số liệu đo + lệnh kiểm lại cho Gaia tại `docs/audit/goi-nghiem-thu-luot-12-tab-c.md`. |
| **Đợt mới #13 · Chốt 2 mục treo + Nguyên liệu Vòng kiểm nội dung** | CHỜ NGHIỆM THU | `11ec98ab` · `0edb77d1` | Chốt rõ số đo `DT2-016` `二` & kiểm mẫu EN/JA 100+100 vào `TAB-C.md`; xuất trọn bộ **4.324/4.324 từ vựng 3 ngôn ngữ** kèm nghĩa VI + ví dụ tại `docs/audit/vong-kiem-noi-dung/`. |
| **Đợt mới #14 · `YL-150` (Backfill Hán-Việt + Cờ giả bạn bè ZH)** | CHỜ NGHIỆM THU | `3b52c115` | Backfill **1.650/1.650 từ ZH** (1.315 lõi + 335 track) từ `ph0ngp/hanviet-pinyin-wordlist` + bảng lọc Nôm `scripts/data/unihan-hanviet-map.json` (35,25 KB, 929 chữ), **33 giả bạn bè `level 2` + 32 `level 1`**, cổng QA 2 chiều `scripts/verify-zh-backfill.mjs` (Gate #27 `qa:readings`, `0` lỗi) + `audioBlockGates.test.ts` (**25/25 PASS**). |
| **Đợt mới #15 · Quét nhánh phụ `bct`/`nang-cao` (8.119 cặp)** | CHỜ NGHIỆM THU | `931c774c` | Quét đủ 24 tệp track (`0` xung đột thẻ, `0` unaligned, `0` lệch paragraph↔tokens), mở rộng Gate #26 sang `hanziPrompt/pinyinPrompt` + tách `tracksChecked=8.119`, vá sạch **2 ca lệch thật** (`网上`, `对不起`). |
| **Đợt mới #16 · `YL-151` (Backfill POS/literalVi/usageNoteVi ZH)** | CHỜ NGHIỆM THU | `0fb8a547` | Nâng độ phủ **17,0% → 100,0%** (**1.650/1.650 từ ZH**), khoá 12 nhãn POS chuẩn, `0` thuật ngữ `DT2-008`, `0` mẫu lặp >3 từ, Gate #28 `yl151_zhMetadata` (`qa:readings` 28/28 PASS + `audioBlockGates` 26/26 PASS + `yl099AntiGamingDistractors` 3/3 PASS). |
| **Đợt mới #17 · Gộp bằng chứng audio thành 1 mục trong `TAB-C.md`** | CHỜ NGHIỆM THU | *(commit local)* | Gom đủ 4 trụ cột audio (`peaks`, kiểm 200 file, sửa clip lẫn + cổng chống lẫn clip, `DT2-016` `二`) vào Mục `3` duy nhất trong `docs/audit/trang-thai/TAB-C.md` cho Lượt 12 đối chiếu một lần. |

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

### Kiểm định kỳ Đợt 2 (seed mới `20261209202`, `docs/audit/audio-200-sample-audit-round2.json`)
- **Tổng hợp trước xử lý:** **196 / 200 PASS (98,0%)** · **Loudness G6: 200 / 200 PASS (0 vi phạm)**:
  - **EN:** **50 / 50 PASS (100,0%)**, `0 FAIL`
  - **JA:** **50 / 50 PASS (100,0%)**, `0 FAIL`
  - **ZH:** **96 / 100 PASS (96,0%)**, `4` ca bị gắn cờ gồm:
    1. `audio/teacher-5613f379c956.mp3` (`禁忌`) → ASR cũ `'近期'` (**ĐÃ SINH LẠI NGAY** bằng `zh-CN-XiaoxiaoNeural -12%`, MD5 `4E38A472→14EF6259`, `-17,81 dBFS` → Whisper `zh` = **`'禁忌'` PASS 100%**).
    2. `audio/teacher-5974d9d8cfa2.mp3` (`洗衣机`) → ASR cũ `'CG'` (**ĐÃ SINH LẠI NGAY** bằng `zh-CN-XiaoxiaoNeural -12%`, MD5 `9D01E796→8CAB4DE2`, `-18,18 dBFS` → Whisper `zh` = **`'洗衣機'`** = `'洗衣机'` **PASS 100%**).
    3. `audio/teacher-507874b6346f.mp3` (`长大`) → ASR `'長大'` (khớp 100% chữ Hán, chỉ khác phồn/giản thể; loudness `-17,55 dBFS`).
    4. `audio/teacher-d6c4e6abf937.mp3` (`一下儿`) → ASR `'一下'` (Whisper bỏ hậu tố erhua `儿`; loudness `-17,41 dBFS`).
- **Tỷ lệ thực sau khi sinh lại 2 ca trượt thật:** **199 / 200 (99,5%)** tính cả `長大` phồn thể, **0 lỗi âm thanh thật còn tồn**, **200 / 200 Loudness G6 PASS**.
