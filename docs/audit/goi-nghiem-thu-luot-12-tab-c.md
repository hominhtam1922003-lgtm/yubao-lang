# GÓI BẰNG CHỨNG NGHIỆM THU LƯỢT 12 — TAB C (ÂM THANH & NỘI DUNG)

- **Ngày đóng gói:** 09/12/2026
- **Vai trò:** Tab C (Âm thanh & Nội dung — không đụng engine Tab A, màn hình Tab B, CI Block K)
- **Trạng thái sổ riêng:** [docs/audit/trang-thai/TAB-C.md](trang-thai/TAB-C.md) *(tuân thủ Luật Bảng Mới — không chỉnh sửa `BANG-TRANG-THAI.md`)*
- **Bộ lệnh kiểm chứng tổng thể trên cây hiện tại (đều XANH):**
  ```bash
  npm run qa:audio
  npm run qa:readings
  npm run qa:fonts
  npm run qa:strokes
  npx vitest run src/services/audioBlockGates.test.ts
  ```

---

## 1. 57/58 ca đa âm ngữ cảnh ZH (`UAT-BUG-002` + đối chiếu Whisper mẫu 15 ca)
- **Commit:** `fad81a03` (vá 58 ca + nâng cổng 44 luật) · `a870568b` (xác nhận Whisper khoá `zh` mẫu 15/15 ca)
- **Số liệu kiểm đo thực tế:**
  - Thống nhất **9/9** vị trí `谁` (`shuí → shéi`, khớp `w-059` & Edge TTS `XiaoxiaoNeural`).
  - Vá **49 ca lệch đa âm ngữ cảnh thật** (`都:dū→dōu` 6 ca · `得:dé/děi→de/děi/dé` 23 ca · `地:dì→de` 15 ca · `便宜:biàn yí→pián yi` · `两行:liǎng xíng→liǎng háng` · `调大:diào dà→tiáo dà` · `用处:yòng chǔ→yòng chù` · `落下:là xià→luò xià` · `饿不着:è bù zhe→è bù zháo`), tổng **58 ca**.
  - Đối chiếu Whisper khoá `language="zh"` trên mẫu **15/15 ca đa âm** phủ đủ 10 họ đa âm: **15/15 PASS (100,0%)** (`docs/audit/zh-polyphone-15-whisper-verify.json`).
  - Cổng cứng `dt2024_zhPolyphoneSentence` (`scripts/verify-content-readings.mjs`): **46 luật / 17.097 trường kiểm / `0` lỗi**.
- **Cách Gaia kiểm lại được:**
  1. `git show --stat fad81a03` và đọc `docs/audit/zh-polyphone-15-whisper-verify.json`.
  2. Chạy `npm run qa:readings` → kiểm `dt2024_zhPolyphoneSentence: { checked: 17097, rules: 46, errors: 0 }`.
  3. Chạy `npx vitest run src/services/audioBlockGates.test.ts -t "Đa âm ngữ cảnh"` (gieo thử 9/9 ca lỗi phải bị chặn cứng).

---

## 2. Manifest Waveform Peaks 64 cột offline (`YL-154(c)`)
- **Commit:** `2f294fb7` (dựng script + 12 manifest) · `efc0739d` (đồng bộ lại theo `YL-017`)
- **Số liệu kiểm đo thực tế:**
  - Dựng `scripts/extract-waveform-peaks.mjs` dùng đúng thuật toán RMS 64 cột chuẩn hoá `[2..100]` cắt khoảng lặng đầu/cuối khớp 1–1 `ShadowingWaveformOverlay.ts:extractWaveformPeaks64`.
  - Xuất đủ **12 manifest** `public/audio/{zh,en,ja}/peaks-s{1..4}.json` phủ **8.161 / 8.161 MP3** (`zh` 2.815 · `en` 2.627 · `ja` 2.719), **`0` thiếu, `0` lỗi schema**.
- **Cách Gaia kiểm lại được:**
  1. Chạy `node scripts/extract-waveform-peaks.mjs --verify` → phải trả `0` thiếu, `0` lỗi schema trên đủ 12 manifest.
  2. Chạy `npx vitest run src/services/audioBlockGates.test.ts -t "YL-154"`.

---

## 3. Kiểm định kỳ mẫu ngẫu nhiên 200 file toàn kho (Đợt 1 & Đợt 2)
- **Commit:** `9f91e3ed` (Đợt 2 seed `20261209202` + sinh lại 2 ca trượt thật)
- **Số liệu kiểm đo thực tế:**
  - Script định kỳ: `scripts/audit-200-audio-warehouse.py` (`faster-whisper small`, khoá đúng `language`, cắt lặng + đo loudness G6).
  - **Đợt 1** (`docs/audit/audio-200-sample-audit.json`, seed `20261209200`): **197/200 PASS (98,5%)**, Loudness G6 **200/200 PASS**.
  - **Đợt 2** (`docs/audit/audio-200-sample-audit-round2.json`, seed `20261209202`): **196/200 PASS ban đầu** (EN 50/50 · JA 50/50 · ZH 96/100), Loudness G6 **200/200 PASS**.
  - Đã sinh lại ngay 2 ca trượt thật:
    - `public/audio/teacher-5613f379c956.mp3` (`禁忌`, MD5 `4E38A472 → 14EF6259`, `-17,81 dBFS`) → Whisper `zh` = **`'禁忌'` (100% khớp)**.
    - `public/audio/teacher-5974d9d8cfa2.mp3` (`洗衣机`, MD5 `9D01E796 → 8CAB4DE2`, `-18,18 dBFS`) → Whisper `zh` = **`'洗衣機'`** (`'洗衣机'`, **100% khớp**).
  - Sau xử lý: **0 lỗi âm thanh thật còn tồn**, **200/200 Loudness G6 PASS**.
- **Cách Gaia kiểm lại được:**
  1. Kiểm MD5 2 file trên đĩa + đọc `docs/audit/audio-200-sample-audit-round2.json`.
  2. Tự chạy mẫu mới bằng `python scripts/audit-200-audio-warehouse.py --seed <seed-moi>` (với `faster-whisper`, `imageio-ffmpeg`, `numpy`).

---

## 4. Kiểm âm lẫn clip 6 mục đích danh + Cổng chống lẫn clip 3 ngôn ngữ (`ZH · EN · JA`)
- **Commit:** `7558e567` (kiểm 6 mục đích danh + cắt khoảng lặng thừa 10 clip) · `63b6ed49` (dựng cổng chống lẫn clip 4 tầng + cắm `qa:audio` + sinh lại 1 clip ZH)
- **Số liệu kiểm đo thực tế:**
  - **6 mục đích danh từ live** (`docs/audit/clip-bleed-6-suspects-audit.json`): chép Whisper cả khoá ngôn ngữ lẫn tự nhận diện ngôn ngữ + bao biên độ `0,15s` trên 22 clip (`JA 0.1`, thẻ `hello`, nghe thử Anh UK ở Hồ sơ, ZH nghe câu `1..11`, Radio tập 1, thẻ `あ`) → **`0/6` bị lẫn clip trên đĩa**.
  - Đã cắt sạch `~1,5s` khoảng lặng thừa cuối file trên 9 clip JA 0.1 (`1,87s → 0,32–0,46s`) & EN `hello` (`1,87s → 0,73s`) để triệt gốc ảo giác Whisper (`ご視聴ありがとうございました`, lặp `Hi`) → **10/10 sạch, `0` hallucination**. *(Bàn giao Tab B: các ca lẫn tiếng liên màn trên bản live là do lớp phát `audioPlayer`/`speechSynthesis` chưa ngắt khi chuyển màn + bản live cũ.)*
  - **Cổng chống lẫn clip toàn kho 3 ngôn ngữ** (`scripts/audit-clip-integrity.py` + `scripts/verify-audio-integrity.mjs`, báo cáo `docs/audit/clip-integrity-gate-report.json`, seed `202612093`):
    - **17.837 / 17.837 MP3:** `manifestCollisionsCount = 0`, `clipDurationAnomaliesCount = 0`.
    - **5.183 / 5.183 clip ngắn (ZH + EN + JA):** `multiBurstSuspectsCount = 0` (`0` clip chứa 2 cụm âm tách rời).
    - **Whisper 3 ngôn ngữ (90 clip: 30 ZH + 30 EN + 30 JA):** `hallucinationsCount = 0`, **89/90 PASS ban đầu** (`30/30 EN`, `30/30 JA`, `29/30 ZH`); đã sinh lại ca trượt duy nhất `public/audio/male-0e0fb2167fb4.mp3` (*`太好了！新娘是谁？`*, MD5 `55DEC24D → 2ABEB013`, `zh-CN-YunjianNeural -6%`, `-18,56 dBFS`) → Whisper `zh` **`sim = 1,0`** (`'太好了新娘是谁'`) → **90/90 PASS (100,0%)**.
- **Cách Gaia kiểm lại được:**
  1. Chạy `npm run qa:audio` → kiểm `manifestCollisionsCount: 0`, `clipDurationAnomaliesCount: 0`, `orphanFilesCount: 0`, `brokenRefsCount: 0`.
  2. Chạy `npx vitest run src/services/audioBlockGates.test.ts -t "Cổng chống lẫn clip"` (gieo thử 2 văn bản trỏ chung 1 MP3 + clip từ đơn dài 6s phải làm `qa:audio` đỏ).
  3. Chạy lại `python scripts/audit-clip-integrity.py --seed <seed-moi> --per-lang 30`.

---

## 5. 108 mục chuẩn hoá thẻ↔ví dụ ZH + 2 lỗi cứng (`音乐`/`变为`) + rà tay 100% ví dụ chưa căn tự động
- **Commit:** `f10d2bf4` (vá 207 trường / 68 cụm từ thẻ↔ví dụ + sửa `音乐` & `变为` + Gate #26) · `570c23cd` (rà tay 144 cặp chưa căn tự động, vá 38 ca thật + nâng bộ căn 儿 hoá về `0` unaligned)
- **Số liệu kiểm đo thực tế:**
  - **Đợt chuẩn hoá thẻ↔ví dụ (`f10d2bf4`):** sửa **207 trường** trên **20 tệp ZH** đồng nhất **68 cụm từ đa âm tiết** giữa thẻ từ và ví dụ/hội thoại/bài đọc; sửa dứt **`音乐`** (`yīn lè → yīn yuè` ở `w-089`, `w-292`, `w-353`) và **`变为`** (`biàn wèi → biàn wéi` ở `stage-4/words.json`); vá thêm 1 câu lệch hẳn pinyin (`努力学习` ở `nang-cao/stage-1/lessons.json`).
  - **Rà tay 100% ví dụ/đoạn chưa căn tự động (`570c23cd`, báo cáo `docs/audit/zh-unaligned-examples-manual-audit.json`):** rà toàn bộ **144 cặp** (gồm **61 ví dụ từ** + **83 câu/đoạn**) từng bị bộ căn 1-1 bỏ qua, sửa dứt **38 ca lỗi thật** (nổi bật: `一下儿子` bị gộp nhầm `yī xiàr zi → yī xià ér zi` ở `w-032`/`w3-076`; thẻ `不一会儿` `bù yī huǐr → bù yī huìr` + mnemonic + reading; `笑话儿` `xiào huàr → xiào huar`; `老头儿` `lǎo tour → lǎo tóur`; `回来/下来/身上/起来/别人/那边/网上/对不起`; 17 `passagePinyin` còn `Yubao/Linh` che khuất `dōng xī/yí dìng/yì tiān/yí ge/bà bà/mā mā/jiě jiě/xǐ huān/yǎn jīng/bú yào/yì qǐ`).
  - **Cổng cứng Gate #26 `zhCardExamplePinyin`:** **15.293 cặp kiểm · `unaligned = 0` · `canonicalWords = 1.222` · `errors = 0`**.
- **Cách Gaia kiểm lại được:**
  1. Đọc danh sách 38 ca sửa trong `docs/audit/zh-unaligned-examples-manual-audit.json` và diff `git show --stat f10d2bf4 570c23cd`.
  2. Chạy `npm run qa:readings` → kiểm `zhCardExamplePinyin: { checked: 15293, unaligned: 0, canonicalWords: 1222, errors: 0 }`.
  3. Chạy `npx vitest run src/services/audioBlockGates.test.ts -t "Nhất quán thẻ↔ví dụ ZH"` (gieo thử `音乐 yīn lè`, `变为 biàn wèi`, `学生 xué shēng` đều phải đỏ).

---

## 6. `DT2-016` — Dứt điểm mục cuối `二` (`w-093`)
- **Commit:** `8408bca0` (sinh lại bản `二` mới + cập nhật `f0-contours-s1.json`) · `985ad181` (hồ sơ đo kiểm F0 lõi 2 bộ đo & đối chuẩn 4 giọng `zh-CN`)
- **Số liệu kiểm đo thực tế (`docs/audit/dt2-016-er-f0-final-dossier.json`):**
  - File trên đĩa: `public/audio/teacher-4089c1e626c9.mp3` (4.076B, `0,414s`, `-18,85 dBFS`, `zh-TW-HsiaoChenNeural -12% '二。'`).
  - MD5: `96E9AFBF6D905EC467C753906A127117` (bản phẳng lõi cũ `-0,4 st`) → **`EE6A54C22FBE0224165A197611C775A9`** (đã có trên `origin/main` từ `8408bca0`).
  - **F0 lõi năng lượng cao (YIN):**
    - Lõi `-6 dB` (15 khung `0,10→0,24s`): rơi đơn điệu **`258,1 Hz → 188,2 Hz`**, **`Q1→Q3 = -5,19 st`**, **`delta = -5,47 st`**, **`linearDrop = -6,73 st`** (`isSteepTone4 = true`).
    - Lõi `-12 dB` (17 khung `0,09→0,25s`): **`Q1→Q3 = -5,20 st`**, **`delta = -5,26 st`**, **`linearDrop = -6,93 st`**.
  - **Whisper khoá `language="zh"`:** raw = **`'2'`**, prompted = **`'二，'`**.
  - **Lý do không đốt thêm lượt sinh:** đã đối chuẩn cả 4 giọng `zh-CN` (`Xiaoxiao/Xiaoyi/Yunjian/Yunxi` trên `'二！'`) — cả 4 đều bị Whisper raw nghe thành `'R'`/`'啊'` hoặc F0 phẳng/đi lên; bản `EE6A54C2` là bản duy nhất đạt cả F0 lõi rơi mạnh `> 5 st` lẫn Whisper raw = `'2'`.
- **Cách Gaia kiểm lại được:**
  1. Kiểm MD5 trên đĩa: `md5sum public/audio/teacher-4089c1e626c9.mp3` phải ra `ee6a54c22fbe0224165a197611c775a9`.
  2. Đọc `docs/audit/dt2-016-er-f0-final-dossier.json` & nghe trực tiếp `public/audio/teacher-4089c1e626c9.mp3` (8/9 file còn lại của `DT2-016` đã ĐẠT lượt 11).

---

## 7. Kiểm GIÁ TRỊ cách đọc Anh/Nhật mẫu ngẫu nhiên 100 + 100 từ & nhất quán 3 ngôn ngữ
- **Commit:** `a870568b` (cổng `enIpaCrossConsistency` + `jaKanaRomajiAlignment`) · `28da12c8` (kiểm giá trị mẫu 100 EN + 100 JA + vá 2 IPA GenAm)
- **Số liệu kiểm đo thực tế (`docs/audit/en-ja-100-reading-value-audit.json`, seed `2026120912`, 25 từ/chặng × 4 chặng):**
  - **Anh (100 từ ngẫu nhiên vs `CMUdict` + Oxford/MW GenAm):** **`0/100` (0,0%) lệch trọng âm chính**, **`0/100` (0,0%) lỗi IPA thật**. Quét mở rộng trọng âm toàn kho **1.314 từ EN** vá thêm 2 ca lạc chuẩn Anh-Anh về GenAm (`multitask` `/ˌmʌltiˈtɑːsk/→/ˌmʌltiˈtæsk/`, `renaissance` `/rɪˈneɪsəns/→/ˈrenəsɑːns/`).
  - **Nhật (100 từ ngẫu nhiên vs `UniDic-lite` + `pykakasi` + Hepburn):** **`0/100` (0,0%) lỗi `text→reading`**, **`0/100` (0,0%) lỗi romaji** (`ū` đồng nhất 95/95 từ, `0` trộn `uu`), **`0/100` (0,0%) lỗi furigana câu ví dụ** (11/11 ca khác `UniDic` đều do app đọc chuẩn ngữ cảnh hơn: `にちようび`, `いちば`, `しょたいめん`, `ろっこ`, `じゅっぷん`, `いちにち`, `にほんじん`, `きゅうりょうび`, `あした`, `えぬに`, `にほんご`).
  - **Cổng tự động toàn kho:** `dt2017_enIpa` (`1.314/1.314`, `0` lỗi) · `enIpaCrossConsistency` (`1.532 mục / 1.504 từ`, `0` lỗi) · `jaKanaRomajiAlignment` (`1.554 mục`, `0` lỗi).
- **Cách Gaia kiểm lại được:**
  1. Đọc toàn bộ danh sách 100 EN + 100 JA cùng đối chiếu nguồn từ điển tại `docs/audit/en-ja-100-reading-value-audit.json`.
  2. Chạy `npm run qa:readings` và `npx vitest run src/services/audioBlockGates.test.ts -t "Nhất quán cách đọc 3 ngôn ngữ"`.

---

## 8. Các mã lõi Tab C đang `CHỜ NGHIỆM THU` khác trong cùng đợt nghiệm thu Lượt 12

| Mã | Commit | Số liệu kiểm đo | Lệnh Gaia kiểm lại |
|---|---|---|---|
| **YL-017** *(hạ 75 hư từ cơ bản ZH)* | `efc0739d` (+`f3e589ad`) | 75/75 hư từ đúng chặng (`57→S1`, `18→S2`), lượt rò rỉ nhóm hư từ giảm **205→11 (-94,6%)**, `knownPercent` 32 bài chính + 64 bài track `drift=0` | `npm run qa:readings` (`yl017_functionWordsStage: 75/75`) · `npx vitest run src/services/audioBlockGates.test.ts -t "YL-017"` |
| **YL-016** *(32/32 bài đọc ZH hết rò rỉ)* | `ea1f929f` | Sửa 35 đoạn trên 18 bài đọc rò rỉ → **0/32 bài rò rỉ**, `maxDrift=0`; sinh lại 70 MP3 (35 thường + 35 chậm), Whisper `zh` **35/35 PASS** (`minSim=0,9063`) | `npm run qa:readings` (`yl016_readingStageLeak: 32/32, maxDrift=0`) · `npx vitest run src/services/yl016ReadingCoverage.test.ts` |
| **YL-111 / DT2-020** *(4 file WOFF2 subset CJK)* | `377826d1` | `src/assets/fonts/yubao-{zh-sc,ja-jp}-{400,700}.woff2` tổng **`463,17 KB ≤ 550 KB`**, phủ **2.253/2.253 ZH** + **1.345/1.345 JA** (`0` thiếu glyph) | `npm run qa:fonts` & `npm run build && npm run qa:fonts:dist` |
| **YL-143** *(phần C — F0 contours thật)* | `541b92a5` (+`8408bca0`, `efc0739d`) | 4 manifest `public/audio/zh/f0-contours-s{1..4}.json` phủ **1.591/1.591** mục (`0` thiếu, `0` lỗi schema) | `node scripts/extract-zh-f0-contours.mjs --verify` |
| **YL-042 / YL-127** *(phần dữ kiện C)* | `da9ccd69` | Gỡ 100% nhãn dải chứng chỉ giả ở `englishCourse.ts` (27), `japaneseCourse.ts` (23), `foundationCourse.ts` (8) | `npm run qa:readings` (`yl042_courseDataCertLabels: 72/72, 0 lỗi`) |
| **DT2-025 · DT2-026 · YL-030** | `f44bf28f` · `d862ed16` · `e61da982` | `dt2025_yiBuCitation` (`17.705/0`), `dt2026_neutralTone` (`17.705/0`), `dt2017_enIpa` (`1.314/1.314/0`) | `npm run qa:readings` |
