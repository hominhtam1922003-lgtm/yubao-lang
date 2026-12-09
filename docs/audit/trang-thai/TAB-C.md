# SỔ TRẠNG THÁI RIÊNG — TAB C (ÂM THANH / NỘI DUNG)

> **Tuân thủ Luật Bảng Mới:** Tab C chỉ ghi trạng thái, số đo cổng kiểm, hash commit & bàn giao vào tệp này; **KHÔNG sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (chỉ Gaia tổng hợp và lật `ĐÃ ĐÓNG` vào bảng chính).

- **Cập nhật lần cuối:** 09/12/2026 (~20:15)

---

## 1. Các mã Tab C đang `CHỜ NGHIỆM THU` (đã hoàn tất, có cổng kiểm thật & commit riêng)

| Mã | Tên ngắn | Trạng thái | Commit | Bằng chứng & Số đo cổng kiểm |
|---|---|---|---|---|
| **DT2-016** | Sinh lại riêng file `二` (`w-093`) cho F0 lõi rơi rõ thanh 4 (file cuối cùng của mã; 8/9 file còn lại đã ĐẠT lượt 11) | **CHỜ NGHIỆM THU** | `8408bca0` | `public/audio/teacher-4089c1e626c9.mp3` (4.076B, `0,414s`, `-18,85 dBFS`, `zh-TW-HsiaoChenNeural -12% '二。'`), MD5 `96E9AFBF…` → **`EE6A54C22FBE0224165A197611C775A9`**; Whisper khoá `zh` = **`'2'` (raw) / `'二'` (prompted)**; **F0 lõi âm tiết (13 khung >= -12 dB) rơi đơn điệu thanh 4: `Q1→Q3 = -5,46 st`, `coreDelta = -5,72 st`** (`+1,20 → +0,89 → 0,00 → -1,40 → -4,47 → -4,51 st`), `pred=4`; đã đồng bộ lại `public/audio/zh/f0-contours-s1.json` & cập nhật `dt2-016-round3-gaia-pack.{json,md}`. `qa:audio` PASS (0 lỗi). |
| **YL-111 / DT2-020** | 4 file WOFF2 TrueType subset ZH-SC + JA-JP & cổng kiểm glyph | **CHỜ NGHIỆM THU** | `377826d1` | `src/assets/fonts/yubao-{zh-sc,ja-jp}-{400,700}.woff2` tổng **`463,17 KB <= 550 KB`** (ZH `295,26 KB <= 300 KB`, **2.253/2.253** glyph; JA `167,91 KB <= 250 KB`, **1.345/1.345** glyph; **`0` thiếu glyph**); gỡ `@fontsource/noto-sans-sc`; `npm run qa:fonts` & `qa:fonts:dist` & `npm run build` PASS. *(Đã commit cục bộ — chờ User bấm Push origin để Gaia thấy trên remote.)* |
| **YL-143** *(phần C)* | Script trích xuất + 4 manifest contour F0 mẫu thật Stage 1–4 | **CHỜ NGHIỆM THU** | `541b92a5` (+`8408bca0`) | `scripts/extract-zh-f0-contours.mjs` + `public/audio/zh/f0-contours-s{1..4}.json` (**1.591/1.591** mục ZH từ đơn & câu ngắn `<= 6` chữ, **`0` thiếu, `0` lỗi schema**); đã làm mới `f0-contours-s1.json` theo bản `二` mới (`8408bca0`). **Bàn giao Tab B:** nối `SentenceToneBreakdown.ts:235` nạp `f0-contours-s*.json` truyền `referenceContour` vào `ToneContourOverlay` để bỏ fallback tổng hợp Chao. |
| **YL-042 / YL-127** *(phần dữ kiện C)* | Gỡ nhãn dải chứng chỉ giả (`CEFR A1–B2`, `JLPT N5–N3`) ở dữ kiện khoá học | **CHỜ NGHIỆM THU** | `da9ccd69` | Gỡ sạch 100% nhãn dải chứng chỉ trên `src/data/lang/englishCourse.ts` (27 điểm), `src/data/lang/japaneseCourse.ts` (23 điểm), `src/data/foundationCourse.ts` (8 điểm); cắm cổng cứng `yl042_courseDataCertLabels` trong `verify-content-readings.mjs` (**72 trường kiểm, `0` lỗi**). *(Còn 2 màn UI `OnboardingScreen.ts` & `LangLabScreen.ts` thuộc Tab B.)* |
| **YL-016** *(phần nội dung C, phối hợp `YL-017`)* | Xử rò rỉ 18/32 bài đọc ZH + nướng `knownPercent` sai lệch `0` + sinh lại audio 35 đoạn sửa | **CHỜ NGHIỆM THU** | `ea1f929f` | Chuẩn hoá 14 từ Stage-1 (`level: 1`) + `w-073 在` (`topicId: 5`, khớp `t5-giao-tiep/nghe`) trong `content/stage-1/words.json`; sửa sạch **35 đoạn** (kèm `vi`, `tokens`, `questions`) trên 18 bài đọc rò rỉ (`stage-1..4/readings.json`), nướng `knownPercent` máy tính (`maxDrift = 0`) vào toàn bộ **32/32** bài đọc; sinh lại **35 MP3 thường + 35 MP3 chậm** (`zh-CN-XiaoxiaoNeural`, G6 `-18,4 dBFS`), **Whisper khoá `zh` PASS 35/35** (`minSim = 0,9063`, báo cáo `docs/audit/yl-016-reading-audio-regen.json`); cắm cổng cứng `yl016_readingStageLeak` (**32/32 PASS, `0` bài rò rỉ, `maxDrift = 0`**, gieo thử `常常` bị chặn cứng). |
| **UAT-BUG-002** *(Đợt mới #1 — Đa âm ngữ cảnh)* | Chuẩn hoá 100% `谁` (`shéi` vs `shuí`) & 58 ca lệch đa âm pinyin↔audio (`都/得/地/便宜/行/调/处/落/着`) + cổng cứng | **CHỜ NGHIỆM THU** | *(đang chốt commit)* | Thống nhất **9/9** vị trí `shuí → shéi` (khớp `w-059` & Edge TTS `XiaoxiaoNeural`); vá thêm **49 ca lệch đa âm ngữ cảnh thật** (`都:dū→dōu` 6 ca, `得:dé/děi→de/děi/dé` 23 ca gồm `我得去→wǒ děi qù`, `贵得/跑得/生活得/玩得/过得/工作得/看得/长得/比得上/沉得/瘦得/快得很`, `地:dì→de` 15 ca gồm `高兴地/不停地/耐心地/慢慢地/努力地/一般地说/无一例外地`, `便宜:biàn yí→pián yi`, `两行:liǎng xíng→liǎng háng`, `调大:diào dà→tiáo dà`, `用处:yòng chǔ→yòng chù`, `落下:là xià→luò xià`, `饿不着:è bù zhe→è bù zháo`); mở rộng cổng `dt2024_zhPolyphoneSentence` trong `verify-content-readings.mjs` lên **44 luật ngữ cảnh + quét cả `w/pinyin` & token liền kề `Adj+地`** → **17.097/17.097 trường kiểm, `0` lỗi**, test gieo thử 9/9 ca lỗi bị chặn cứng (`audioBlockGates.test.ts` 19/19 PASS). |
| **DT2-025** | Quy ước biến điệu `一/不` âm gốc (`yī`/`bù`) | **CHỜ NGHIỆM THU** | `f44bf28f` | Chuẩn hoá 565 vị trí; cổng cứng `dt2025_yiBuCitation` (**17.705/17.705, `0` lỗi**). |
| **DT2-026** | Quy ước thanh trung tính chuẩn 25 luật | **CHỜ NGHIỆM THU** | `d862ed16` | Chuẩn hoá 509 vị trí trên 34 tệp ZH; cổng cứng `dt2026_neutralTone` (**17.705/17.705, `0` lỗi**). |
| **YL-030** | Đối chiếu 100% IPA tiếng Anh với CMUdict / Oxford | **CHỜ NGHIỆM THU** | `e61da982` | Phủ **1.314/1.314** (100,0%) trong `scripts/en-cmudict-ref.json`, sửa `contemporary` & `mindfulness`, nâng cổng `verifyEnIpaEntry` (**1.314/1.314, `0` lỗi**). |

---

## 2. Đợt mới đang thi công (09/12/2026)

| Hạng mục / Mã | Trạng thái | Ghi chú tiến độ |
|---|---|---|
| **Đợt mới #1 (`UAT-BUG-002`) — Rà từ đa âm/dị âm (`谁 shéi/shuí`, `都`, `得`, `地`, `便宜`, `行`, `调`, `处`, `落`, `着`)** | **CHỜ NGHIỆM THU** | Đã vá 58/58 ca lệch pinyin↔audio, mở rộng cổng `dt2024_zhPolyphoneSentence` (44 luật, 17.097 trường = 0 lỗi) + test gieo lỗi PASS. |
| **Đợt mới #2 — `YL-154(c)` (`scripts/extract-waveform-peaks.mjs` + manifest peaks 64 cột `zh/en/ja` stage 1–4)** | **ĐANG LÀM** | Dựng script trích peaks offline + 12 manifest `public/audio/{zh,en,ja}/peaks-s{1..4}.json` + cổng kiểm schema & phủ 100%. |
| **Đợt mới #3 — Kiểm định kỳ mẫu ngẫu nhiên 200 file toàn kho (Whisper + loudness G6)** | **ĐANG LÀM** | Chạy mẫu ngẫu nhiên mới 200 file (`zh` 100 / `en` 50 / `ja` 50, seed mới `20261209-round2`), sinh lại ngay mọi file trượt, ghi đầy đủ số liệu vào `docs/audit/BAO-CAO-PHIEN-TAB-C.md`. |
