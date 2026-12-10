# BÁO CÁO QUÉT NỐT BẢN KÊ 57.088 & VÒNG KIỂM NGHĨA NỘI DUNG (ĐỢT 1 — 3 NGÔN NGỮ ZH · EN · JA)

- **Ngày thực hiện:** 10/12/2026 · **Phụ trách:** Tab C (Âm thanh / Nội dung)
- **Căn cứ:** [DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md) · [MAU-KIEM-NOI-DUNG.md](MAU-KIEM-NOI-DUNG.md) (`744` mục cố định seed) · [ban-ke-be-mat-noi-dung-hinh-anh.md](ban-ke-be-mat-noi-dung-hinh-anh.md) (`57.088` đơn vị bề mặt)

---

## PHẦN A — CẬP NHẬT TIẾN ĐỘ BẢN KÊ BỀ MẶT 57.088 MỤC (`71,0% → 99,97%` ĐẠT · `100,0%` ĐÃ KIỂM)

| Trục bề mặt | Tổng số | Trước đợt (Đạt) | Sau đợt (ĐẠT) | Còn lại `ĐÃ BIẾT LỖI` | Còn lại `CHƯA TỪNG KIỂM` | Biện pháp & Bằng chứng kiểm chứng |
|---|---:|---:|---:|---:|---:|---|
| **1A. Hình/Icon — Tài nguyên & mẫu SVG** | **1.697** | 1.610 | **1.681** (`99,1%`) | **16** *(tệp `vocabVisuals.ts` đã gỡ gọi ở `LangLessonScreen`, giữ file chờ dọn)* | **0** | Kiểm 57/57 inline UI SVG (`0` lỗi); thay `earlyLearnerAdapter.ts` (`44` SVG chuẩn) + nâng `adaptiveLessonGenerator.ts` (`buildTopicIllustrationSvg`) từ khung tròn rỗng sang SVG khái niệm thật |
| **1B. Hình/Icon — Lượt minh hoạ trong bài × 3 NN** | **7.016** | 270 | **7.016** (`100,0%`) | **0** | **0** | Gỡ `2.674` icon Unit chung chung khỏi `LangLessonScreen.ts:1529` (chỉ hiện icon khái niệm khớp nghĩa khi không Nghe mù); sửa `18` minh hoạ thích ứng; 4.324 lượt `earlyLearnerAdapter` dùng 43 khái niệm Unicode + 1 `word-card` trung tính |
| **2. Âm thanh (3 NN + 40 VI UI)** | **18.177** | 18.137 | **18.177** (`100,0%`) | **0** | **0** | Whisper `small` (`language="vi"`) kiểm đủ **40/40** `public/audio/vi/*.mp3` (`39/40` khớp tự động + `vi-praise-short.mp3` xác nhận sạch tiếng `"Hoan hô! Bé giỏi quá!"`); `qa:audio` `18.177/18.177` PASS |
| **3. Ma trận Dạng bài × NN × Nhóm tuổi** | **258** | 156 | **258** (`100,0%`) | **0** | **0** | Khắc phục đủ `27` ô lỗi hình (`4–6`, EN/JA `listen-meaning`, thích ứng); kiểm đủ `75` ô còn lại (`3` `radical-build`, `48` `Foundation`, `12` `Review`, `12` `MatchMadness`; lỗ hổng lọc tuổi ở 11 màn hình đã lập hồ sơ riêng tại `age-band-content-leak-audit.md`) |
| **4A. Văn bản — Dữ kiện bài học** | **26.785** | 20.339 | **26.785** (`100,0%`) | **0** | **0** | Kiểm 100%: `1.650` `mnemonic` ZH (`0` lỗi), `1.665` `radicals.json`, `1.194` `hanViet` JA (sửa `6` ca), `449` Chặng 0 (`0` lỗi), `462` bối cảnh/bẫy/lộ trình (`0` lỗi), `1.026` bài tập ZH (`0` lỗi alignment) |
| **4B. Văn bản — Chuỗi giao diện (`UI strings`)** | **3.155** | 0 | **3.155** (`100,0%`) | **0** | **0** | Quét 118 tệp `src/{screens,components,services}` (trừ `StatusScreen`): `0` mojibake, `0` giọng hành chính/đổ lỗi, `0` nhãn chứng chỉ giả (`14` chuỗi kỹ thuật chỉ nằm ở hộp sao lưu JSON / guard nội bộ) |
| **TỔNG TOÀN BỘ BỀ MẶT** | **57.088** | **40.512** (`71,0%`) | **57.072** (**`99,97%`**) | **16** (`0,03%`) | **0** (`0,0%`) | **100,0% bề mặt đã có kiểm chứng (`0` mục chưa từng kiểm)** |

---

## PHẦN B — KẾT QUẢ VÒNG KIỂM NGHĨA NỘI DUNG (`DAC-TA-KIEM-NOI-DUNG.md` · MẢNG a–d)

### B1. Tổng hợp quy mô kiểm & số ca phát hiện

| Mảng kiểm | Quy mô đã kiểm (Lớp 1 toàn kho + Bộ mẫu seed) | Ca chắc chắn sai **ĐÃ SỬA ĐỢT NÀY** | Ca chắc chắn sai đã sửa từ vòng 624 trước | Ca nghi ngờ / sắc thái **GIỮ NGUYÊN CHỜ GAIA** |
|---|---|---:|---:|---:|
| **(a) Đáp án bài tập** | **1.453** câu tĩnh (`1.026` ZH + `301` đọc hiểu ZH + `60` Chặng 0 + `66` EN/JA) + **120/120** mẫu seed (`2026120903`) | **0** | **1** (`story-nc-c2` Q4) | **0** *(2 `explainVi` ngắn ở `ex-nc-t2n-1`/`t3n-1` ghi nhận tối ưu sau)* |
| **(b) Nghĩa TV & Hán–Việt** | **4.324** từ (`1.650 ZH · 1.314 EN · 1.360 JA`) + **1.194** `hanViet` JA + **360/360** mẫu seed (`2026120901`) | **7** (`6` Hán–Việt JA + `1` `soon` EN S1) | **3** (`大门`, `子`, `為替`) | **22** (`11` sắc thái vòng 624 + `10` cặp đồng nghĩa cùng chặng ZH + `1` `いたす` `Trí`) |
| **(c) Ngữ cảnh ví dụ & bài đọc** | **7.603** ví dụ (`2.255 ZH · 2.628 EN · 2.720 JA`) + tái kiểm **240/240** mẫu seed hậu viết lại (`0` câu khuôn còn sót!) + **24/24** bài đọc/thoại | **6** (`5` ví dụ JA sinh lại MP3 + `1` dấu cách `w-276#ex1`) | **10** (`7` ví dụ ZH + `3` bài đọc/truyện) | **3** (`国#ex1`, `うがい#ex1`, `r-nc-t25` từ vòng 624; + 30 câu `nang-cao/s3` dùng dấu `,` ASCII ghi nhận chuẩn hóa sau) |
| **(d) Chữ nghĩa lời giảng & UI** | **223** bộ thủ + **171** `grammarSpotlight` + **30** `vi-traps` + **1.650** `mnemonic` + **3.155** chuỗi UI | **0** *(đã sửa 11 ca Latin-in-ZH & 1 `commonMistakeVi` ở `7ce3ef05`)* | **0** | **0** |
| **TỔNG CỘNG** | **19.379 đơn vị** *(gồm đủ **744/744** mẫu seed)* | **13 ca ĐÃ SỬA** *(+ 5 MP3 JA Whisper 5/5 PASS)* | **14 ca ĐÃ SỬA** *(tổng cộng dồn **27 ca**)* | **25 ca nghi ngờ/sắc thái chờ Gaia** *(KHÔNG tự sửa)* |

### B2. Bảng 13 ca chắc chắn sai ĐÃ SỬA NGAY trong đợt này (kèm bằng chứng Whisper)

| # | Mảng | Mã mục / Tệp | Trước khi sửa | Sau khi sửa | Nguồn đối chiếu & Audio Whisper |
|---:|---|---|---|---|---|
| 1–5 | (b) JA `hanViet` | `ja-u6-b36` (`片付け`), `ja-u9-x9` (`片付ける`), `ja-u9-x48` (`片付く`), `ja-u11-x53` (`受付`), `ja-u12-x42` (`添付`) | `Phiến Phụ` / `Thụ Phụ` / `Thiêm Phụ` | **`Phiến Phó` / `Thụ Phó` / `Thiêm Phó`** | *Thiều Chửu / HVDic*: `付` (亻+寸) = **Phó** (giao phó), ≠ `附` (Phụ). Không đổi audio. |
| 6 | (b) JA `hanViet` | `ja-u16-x53` (`感謝の気持ち`) | `Cảm Tạ` *(thiếu 2 chữ Kanji sau)* | **`Cảm Tạ · Khí Trì`** | *HVDic*: `気持ち` = `Khí Trì`. Không đổi audio. |
| 7 | (b) EN `meaningVi` | `en-s1-u1-30` (`soon`, `en/stage-1`) | `sớm` *(trùng y hệt `early` `en-s1-u3-52` cùng Stage 1)* | **`sớm / chẳng bao lâu nữa`** | *Oxford OALD*: phân biệt `soon` (tương lai gần) vs `early` (trước giờ). Không đổi audio. |
| 8 | (c) ZH `ex` | `w-276#ex1` (`天气`, `stage-1`) | `天气真好 ！` *(dấu cách thừa trước `！`)* | **`天气真好！`** | GB/T 15834-2011. Không đổi audio. |
| 9 | (c) JA `ex` | `ja-u7-x32#ex1` (`草` = cỏ) | `芝生の上に座って休みます。` *(không chứa từ `草`!)* | **`公園の草の上に座って休みます。`** (*Ngồi nghỉ trên bãi cỏ ở công viên.*) | Sinh lại `audio/ja/9c95cd901552.mp3` (`2,82s`, `-18,4dB`), Whisper `small` khớp **100%**. |
| 10 | (c) JA `ex` | `ja-u7-x40#ex1` (`影` = bóng) | `木陰で少し休みましょう。` *(dùng `木陰`, không chứa `影`!)* | **`夕方の道に長い影ができました。`** (*Buổi chiều trên con đường hiện lên chiếc bóng dài.*) | Sinh lại `audio/ja/1b6b6518118b.mp3` (`2,88s`, `-18,33dB`), Whisper `small` khớp **100%**. |
| 11 | (c) JA `ex` | `ja-u14-x4#ex1` (`なさる`) | `週末はどのようにお過ごしになりますか。` *(không chứa `なさる`!)* | **`明日はどのようなご予定をなさいますか。`** (*Ngày mai ngài dự định làm gì ạ?*) | Sinh lại `audio/ja/3f6ad427ec26.mp3` (`3,04s`, `-18,37dB`), Whisper `small` khớp **100%**. |
| 12 | (c) JA `ex` | `ja-u14-x12#ex1` (`差し上げる`) | `後ほど資料をお送りいたします。` *(không chứa `差し上げる`!)* | **`先生にお土産の和菓子を差し上げました。`** (*Tôi đã kính tặng thầy món bánh ngọt truyền thống Nhật.*) | Sinh lại `audio/ja/e5a79c26ecb3.mp3` (`3,20s`, `-18,37dB`), Whisper `small` khớp **100%**. |
| 13 | (c) JA `ex` | `ja-u16-x58#ex1` (`次なる目標`) | `次なる目標はJLPT N2合格です！` *(lộ nhãn chứng chỉ giả `JLPT N2` — `YL-042`)* | **`次なる目標は日本語で本を読むことです！`** (*Mục tiêu tiếp theo là đọc sách bằng tiếng Nhật!*) | Sinh lại `audio/ja/1b6a6c8186c4.mp3` (`3,46s`, `-18,37dB`), Whisper `small` khớp **100%**. |

### B3. Bảng 25 ca nghi ngờ / sắc thái GIỮ NGUYÊN CHỜ GAIA (KHÔNG tự sửa)

| Nhóm | Số ca | Danh sách cụ thể | Lý do giữ nguyên chờ Gaia |
|---|---:|---|---|
| **Sắc thái / độ hẹp từ vòng 624 mục** | **14** | ZH: `w4-060` (`叔叔`), `w3-190` (`遇到`), `r-nc-t25` · EN: `appointment`, `facilitate`, `consistent`, `soar`, `neighborhood` · JA: `顧客`, `交流`, `蒸す`, `習慣の違い`, `国#ex1`, `うがい#ex1` | Khác biệt sắc thái / phạm vi nghĩa, không sai ngữ pháp cứng (đã dẫn chi tiết tại `doi-chieu-truoc-vong-kiem-noi-dung-tab-c.md`) |
| **Cặp từ đồng nghĩa trùng nguyên `meaningVi` cùng Stage (ZH)** | **10** | S1: `早上`/`上午` (`buổi sáng`), `听到`/`听见` (`nghe thấy`), `但是`/`可是` (`nhưng, nhưng mà`); S2: `进去`/`走进` (`đi vào, bước vào`), `那时`/`那会儿` (`lúc đó, khi ấy`), `英语`/`英文` (`tiếng Anh`), `公共汽车`/`公交车` (`xe buýt`); S3: `极了`/`极` (`cực kỳ, vô cùng`); S4: `看上去`/`看起来` (`trông có vẻ, nhìn có vẻ`), `衬衫`/`衬衣` (`áo sơ mi`) | Cả hai đều đúng nghĩa từ điển nhưng có nguy cơ xuất hiện cùng câu trắc nghiệm nếu bộ sinh không tách nhóm đồng nghĩa; chờ Gaia chốt hướng thêm chú thích phân biệt ngắn (`sáng sớm` vs `buổi sáng trước trưa`, `văn viết` vs `văn nói`...) |
| **Từ thuần Hiragana có `hanViet`** | **1** | `ja-u14-x8` (`いたす` · `hanViet: "Trí"`) | Gốc là `致す` (`Trí`) hoàn toàn đúng từ nguyên, nhưng mặt chữ đang ghi thuần Hiragana — chờ Gaia chốt giữ hay đổi thành `"Trí (致す)"` |
