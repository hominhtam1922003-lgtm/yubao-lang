# ĐỐI CHIẾU TRƯỚC VÒNG KIỂM NỘI DUNG — KHỐI DỮ KIỆN TAB C (ZH · EN · JA)

- **Người thực hiện:** Tab C (Âm thanh / Nội dung) — đã cập nhật đợt 10/12/2026: **SỬA DỨT 14 mục chắc chắn sai (có nguồn chuẩn đối chiếu & xác minh audio Whisper 10/10 PASS)**; **GIỮ NGUYÊN 14 mục sắc thái/phân vân** chờ Gaia chốt ở vòng kiểm nội dung; các mục khuôn mẫu/rò rỉ cấu trúc chuyển theo đúng mã ưu tiên `YL-015`, `DT2-036 + YL-018`, `DT2-043`.
- **Báo cáo xác minh audio sửa lỗi:** `docs/audit/sample-624-confirmed-fixes-report.json` (`10/10` MP3 mới/sinh lại đạt G6 `-18,61` đến `-19,71 dBFS`, Whisper `10/10 PASS`).
- **Nguồn mẫu đối chiếu:** [MAU-KIEM-NOI-DUNG.md](MAU-KIEM-NOI-DUNG.md) (`5ae26b31`, Mulberry32 + Fisher–Yates, cố định seed).
- **Phạm vi kiểm phía dữ kiện Tab C:** **624 mục** gồm:
  - **Mảng (b) Nghĩa tiếng Việt từ vựng:** `360` từ (`120 ZH` · `120 EN` · `120 JA`, `seed = 2026120901`).
  - **Mảng (c1) Ngữ cảnh & dịch câu ví dụ:** `240` câu (`80 ZH` · `80 EN` · `80 JA`, `seed = 2026120902`).
  - **Mảng (c2) Bài đọc / Hội thoại:** `24` bài (`8 ZH` · `8 EN` · `8 JA`, `seed = 2026120902`).
- **Nguồn chuẩn đối chiếu:** *Hiện Đại Hán Ngữ Từ Điển (现代汉语词典)* · *Hán–Việt Tự Điển (Thiều Chửu / Trần Văn Chánh)* · *Oxford Advanced Learner's Dictionary / Merriam-Webster (GenAm)* · *JMdict / Kōjien / Đại Từ Điển Nhật–Việt*.

---

## 1. Tóm tắt số liệu đối chiếu

| Mảng kiểm | Ngôn ngữ | Cỡ mẫu | Mục nghi sai / lỗi thật | Mục góp ý sắc thái / độ hẹp | Ghi chú cấu trúc (đã có mã xử riêng) |
|---|---|---:|---:|---:|---|
| **(b) Nghĩa từ vựng** | **ZH** | 120 | **2** (`w2-212`, `w3-128`) | **2** (`w4-060`, `w3-190`) | 116/120 đạt chuẩn từ điển |
| **(b) Nghĩa từ vựng** | **EN** | 120 | **0** | **5** (`appointment`, `facilitate`, `soar`, `consistent`, `neighborhood`) | 115/120 đạt chuẩn Oxford/MW |
| **(b) Nghĩa từ vựng** | **JA** | 120 | **1** (`為替`) | **4** (`顧客`, `交流`, `蒸す`, `習慣の違い`) | 115/120 đạt chuẩn JMdict |
| **(c1) Câu ví dụ** | **ZH** | 80 | **7** (`w4-063`, `w-100`, `w-386`, `w4-071`, `w-bc-t26-4`, `w2-167`, `w-nc-t18-1`/`w2-221`) | **3** (`w-089`, `w3-264`, `w4-016`) | Phần lớn ca nặng do câu Tatoeba cũ & khớp chuỗi con (`YL-015`) |
| **(c1) Câu ví dụ** | **EN** | 80 | **15** câu khuôn gãy ngữ nghĩa/ngữ pháp + **4** câu sót nhãn `B2` | **31** câu khuôn meta-quote | **50/80 (62,5%)** là khuôn mẫu — khớp bài toán **`DT2-036 + YL-018`**; 30/80 câu tự nhiên đều chuẩn |
| **(c1) Câu ví dụ** | **JA** | 80 | **0** lỗi ngữ pháp cứng | **2** (`国`, `うがい`) + **39** câu khuôn `会話で「X」をよく使います。` | **39/80 (48,8%)** là khuôn đơn điệu — khớp bài toán **`DT2-043`** |
| **(c2) Bài đọc / Thoại** | **ZH/EN/JA** | 24 | **4** (`r-t12`, `r-t21`, `story-nc-c2`, `en:u16:story`) | **1** (`r-nc-t25`) | 19/24 bài sạch (8/8 JA đọc/thoại sạch; 7/8 EN sạch) |

---

## 2. Danh sách chi tiết các mục nghi sai / cần Gaia chốt

### 2.1 Mảng (b) — Nghĩa tiếng Việt từ vựng (`360` từ)

| Mức | Mã mục | Từ (`Cách đọc`) | Nghĩa hiện tại | Nghĩa đề xuất | Lý do & Nguồn đối chiếu |
|---|---|---|---|---|---|
| **ĐÃ SỬA (LỖI NẶNG)** | `zh:chinh:w2-212` | `大门` (`dà mén`) | ~~`cửa lớn, ban nhạc The Doors`~~ → **`cửa lớn, cổng chính`** | Đã xoá rác dịch tự động CC-CEDICT (`The Doors (rock band)`) ở cả `meaningVi` & `mnemonic`. *Nguồn: Hiện Đại Hán Ngữ Từ Điển & Hán–Việt (Đại Môn).* |
| **ĐÃ SỬA (LỖI LỆCH)** | `zh:chinh:w3-128` | `子` (`zǐ`) | ~~`那是一只有恶意的兔子。` (`yī zhǐ`)~~ → **`他的子女都在北京工作。`** (`tā de zǐ nǚ dōu zài Běi jīng gōng zuò.`) | Đã thay ví dụ dùng đúng âm/nghĩa `子 (zǐ = con)` (`子女`), xoá lỗi `yī zhǐ`, đồng bộ `usageNoteVi` + sinh lại `audio` & `audioSlow` (Whisper `sim=1,0`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **ĐÃ SỬA (LỆCH NGHĨA)** | `ja:chinh:ja-u3-b54` | `為替` (`かわせ`) | ~~`tỷ giá hối đoái`~~ → **`hối đoái, giao dịch ngoại hối`** | `為替` là hối đoái / giao dịch ngoại hối; "tỷ giá hối đoái" là `為替レート` (đã cập nhật cả `examples[1].vi`). *Nguồn: JMdict & Đại Từ Điển Nhật–Việt.* |
| **CHỜ GAIA CHỐT (Sắc thái / Hẹp)** | `zh:chinh:w4-060` | `叔叔` (`shū shu`) | `chú, bác` | `chú (em trai bố; cách gọi đàn ông trạc tuổi bố)` | Trong hệ thân tộc Hán ngữ, `叔叔` = chú (em bố), khác `伯伯` = bác (anh bố). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **CHỜ GAIA CHỐT (Sắc thái)** | `zh:chinh:w3-190` | `遇到` (`yù dào`) | `gặp gỡ, bắt gặp` | `gặp phải, tình cờ gặp` | `遇到` mang nghĩa tình cờ gặp hoặc gặp phải (vấn đề/khó khăn), không phải hẹn gặp gỡ (`见面`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển (`碰到`).* |
| **CHỜ GAIA CHỐT (Hẹp nghĩa)** | `en:chinh:en-s2-u7-5` | `appointment` (`/əˈpɔɪntmənt/`) | `lịch hẹn khám` | `cuộc hẹn / lịch hẹn (khám, gặp gỡ)` | Nghĩa hiện tại thu hẹp theo Unit 7 (y tế); nghĩa gốc dùng cho mọi cuộc hẹn có lịch trước. *Nguồn: Oxford / Merriam-Webster.* |
| **CHỜ GAIA CHỐT (Lệch sắc thái)** | `en:chinh:en-s4-u13-37` | `facilitate` (`/fəˈsɪlɪteɪt/`) | `điều phối hỗ trợ` | `tạo điều kiện thuận lợi / thúc đẩy (hỗ trợ điều phối)` | Nghĩa chính của động từ là làm cho tiến trình/hành động diễn ra dễ dàng hơn. *Nguồn: Oxford / Merriam-Webster.* |
| **CHỜ GAIA CHỐT (Lệch sắc thái)** | `en:chinh:en-s2-u6-b11` | `consistent` (`/kənˈsɪstənt/`) | `kiên trì đều đặn` | `nhất quán / đều đặn` | Tránh lẫn với `persistent` (kiên trì). *Nguồn: Oxford / Merriam-Webster.* |
| **CHỜ GAIA CHỐT (Lệch sắc thái)** | `en:chinh:en-s4-u16-t71` | `soar` (`/sɔːr/`) | `bay cao bứt phá mạnh mẽ` | `bay vút lên / tăng vọt` | Nghĩa chuẩn dùng cho vật thể bay vút hoặc giá cả/chỉ số tăng vọt. *Nguồn: Oxford / Merriam-Webster.* |
| **CHỜ GAIA CHỐT (Dễ nhầm)** | `en:chinh:en-s3-u12-54` | `neighborhood` (`/ˈneɪbərhʊd/`) | `khu phố hàng xóm` | `khu phố / vùng lân cận` | Chữ "hàng xóm" dễ làm người học nhầm với `neighbor` (người hàng xóm). *Nguồn: Oxford / Merriam-Webster.* |
| **CHỜ GAIA CHỐT (Hẹp nghĩa)** | `ja:chinh:ja-u12-b88` | `顧客` (`こきゃく`) | `khách hàng doanh nghiệp` | `khách hàng / thân chủ` | Không giới hạn khách B2B (`法人顧客`). *Nguồn: JMdict / Kōjien.* |
| **CHỜ GAIA CHỐT (Hẹp nghĩa)** | `ja:chinh:ja-u10-x47` | `交流` (`こうりゅう`) | `giao lưu văn hóa` | `giao lưu / trao đổi (văn hóa, thông tin)` | Nghĩa rộng hơn "giao lưu văn hóa" (`文化交流`). *Nguồn: JMdict.* |
| **CHỜ GAIA CHỐT (Hẹp nghĩa)** | `ja:chinh:ja-u2-b50` | `蒸す` (`むす`) | `hấp cách thủy` | `hấp (đồ ăn)` | Dùng cho mọi cách hấp (xửng, nồi hơi...), không chỉ hấp cách thủy. *Nguồn: JMdict.* |
| **CHỜ GAIA CHỐT (Sắc thái)** | `ja:chinh:ja-u15-x23` | `習慣の違い` (`しゅうかんのちがい`) | `sự khác biệt phong tục` | `sự khác biệt về thói quen / tập quán` | `習慣` = thói quen / tập quán (phong tục sát hơn là `風習`). *Nguồn: JMdict.* |

### 2.2 Mảng (c1) — Ngữ cảnh & bản dịch câu ví dụ (`240` câu)

#### Tiếng Trung (`80` câu mẫu)

| Mức | Mã câu ví dụ | Từ mục tiêu | Nội dung hiện tại | Đề xuất xử lý | Lý do & Nguồn đối chiếu |
|---|---|---|---|---|---|
| **ĐÃ SỬA (LỖI CỰC NẶNG)** | `zh:chinh:w4-063#ex1` | `晚会` (*tiệc tối, dạ hội*) | ~~`今晚会下雪吗？`~~ → **`今天晚上学校有一个新年晚会。`** (*Tối nay trường học có một buổi tiệc tối năm mới.*) | Đã thay câu chứa đúng `晚会`, đồng bộ `usageNoteVi` + sinh lại MP3 (Whisper `sim=1,0`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **ĐÃ SỬA (LỖI CỰC NẶNG)** | `zh:chinh:w-100#ex2` | `小` (*nhỏ, bé*) | ~~`走了一个小时后，我们停下来休息。`~~ → **`这件衣服太小了。`** (*Chiếc áo này nhỏ quá.*) | Đã thay câu Stage-1 sạch chứa đúng tính từ `小` + sinh MP3 mới (`audio/teacher-71bf99266115.mp3` không đụng `stage-3/lessons.json`) & `audioSlow` (Whisper `sim=1,0`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **ĐÃ SỬA (LỖI DỊCH)** | `zh:chinh:w-386#ex1` | `半年` | `她半年后就要出国了。` → **`Nửa năm nữa cô ấy sẽ ra nước ngoài rồi.`** | Đã sửa dịch VI & `usageNoteVi` (`出国` = ra nước ngoài ≠ `留学`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **ĐÃ SỬA (LỖI DỊCH)** | `zh:bct:w-bc-t26-4#ex1` | `对手` | `对手的单价不高。` → **`Đơn giá của đối thủ không cao.`** | Đã sửa dịch VI (`不高` = không cao ≠ `很低`). *Nguồn: Hiện Đại Hán Ngữ Từ Điển.* |
| **ĐÃ SỬA (LỖI CHÍNH TẢ)** | `zh:chinh:w4-071#ex1` | `图书馆` | ~~`hai triệu rưởi`~~ → **`hai triệu rưỡi`** | Đã sửa chính tả tiếng Việt ở cả `vi` & `usageNoteVi`. *Nguồn: Từ điển Tiếng Việt (Hoàng Phê).* |
| **ĐÃ SỬA (THIẾU TỪ DỊCH)** | `zh:chinh:w2-167#ex1` | `心中` | ~~`trở thành diễn viên.`~~ → **`trở thành nữ diễn viên.`** | Đã khôi phục từ `nữ` (`女演员`) ở cả `vi` & `usageNoteVi`. *Nguồn: Đối chiếu văn bản gốc.* |
| **ĐÃ SỬA (LỖI DẤU CÂU)** | `zh:nang-cao:w-nc-t18-1` & `zh:chinh:w2-221#ex1` | `回忆` · `走路` | Đã bổ sung `。`/`.` cho 2 ví dụ `w-nc-t18-1` & xoá dấu cách thừa trước `。` ở `w2-221` + `usageNoteVi` | Chuẩn hoá dấu câu cuối câu. *Nguồn: GB/T 15834-2011.* |
| **Sư phạm / Tatoeba** | `zh:chinh:w-089#ex1` (`和`) · `zh:chinh:w3-264#ex1` (`中间`) · `zh:chinh:w4-016#ex1` (`安静`) | `和` · `中间` · `安静` | Câu quá khó cho S1 (`周到/耐心`), tên lạ `梅格/Meg`, ý gượng `trầm tính và hơi hói đỉnh đầu` | Chuyển vào đợt viết lại câu ví dụ **`YL-015`** sau khi Gaia chốt. | Không khớp trình độ / ngữ cảnh học tập cho người Việt. |

#### Tiếng Anh (`80` câu mẫu) & Tiếng Nhật (`80` câu mẫu)

| Mức | Nhóm / Mã mục | Thực trạng đo trên mẫu | Đề xuất xử lý | Lý do & Nguồn đối chiếu |
|---|---|---|---|---|
| **LỖI NGỮ NGHĨA/NGỮ PHÁP (`15` câu EN)** | `en-s2-u8-49#ex1` (`talented`), `en-s2-u7-11#ex1` (`dizzy`), `en-s3-u11-23#ex2` (`regret`), `en-s3-u11-28#ex1` (`suppose`), `en-s3-u10-18#ex1` (`upload`), `en-s3-u12-47#ex1` (`honor`), `en-s3-u10-25#ex1` (`share`), `en-s4-u15-9#ex2` (`get over`), `en-s4-u14-41#ex2` (`investigate`), `en-s2-u7-16#ex2` (`recover`), `en-s2-u7-20#ex2` (`jog`), `en-s2-u7-43#ex2` (`mild`), `en-s3-u11-53#ex1` (`inspiring`), `en-s3-u11-49#ex1` (`reasonable`), `en-s4-u16-46#ex1` (`insightful`) | Khuôn điền ô máy móc sinh câu vô nghĩa hoặc thiếu tân ngữ bắt buộc: *"This experience feels genuinely talented/dizzy today."*, *"We try to regret/get over well every single day."*, *"We practice how to upload/suppose/honor clearly in real life."* | Viết lại thành câu ngữ cảnh tự nhiên theo mã **`DT2-036 + YL-018`** (ghi đè đúng tên MP3 cũ). | Sai kết hợp từ & khung tham trị động từ (transitivity). *Nguồn: Oxford Advanced Learner's Dictionary.* |
| **Khuôn meta & sót nhãn `B2` (`35` câu EN)** | 30 câu `"You will often hear \"X\" in natural conversation."` + **4 câu sót nhãn giả `B2`**: `en-s3-u12-t65#ex2` (`merger`), `en-s3-u11-t45#ex2` (`dosage`), `en-s4-u16-t68#ex2` (`capstone`), `en-s4-u16-t69#ex2` (`accolade`) + 1 câu `Native speakers often say...` | **50/80 (62,5%)** mẫu EN không tạo ngữ cảnh thật; 4 câu còn dính chữ `B2` (liên quan `YL-042`). | Xử lý triệt để trong **`DT2-036 + YL-018`**. | Khớp đúng hiện trạng `DT2-036` đã ghi trong `SO-LOI-DOT-2.md`. |
| **Khuôn đơn điệu (`39` câu JA)** | **39/80 (48,8%)** mẫu JA dùng nguyên câu `会話で「X」をよく使います。` (thậm chí nhét cụm đã chia thể `会話で「のどが渇いた」をよく使います。`) | Không minh họa được ngữ cảnh dùng từ thật trong giao tiếp Nhật. | Xử lý theo mã **`DT2-043`**. | Khớp đúng hiện trạng `DT2-043` đã ghi trong `SO-LOI-DOT-2.md`. |
| **Sắc thái (`2` câu JA)** | `ja:chinh:ja-u1-x14#ex1` (`国`) · `ja:chinh:ja-u11-x44#ex1` (`うがい`) | `あなたの国はどこですか。` *(dùng `あなた` hơi trực diện)* · `うがい` dịch `"súc miệng"` | Đề xuất: `お国はどちらですか。` (chuẩn *Minna no Nihongo* Bài 3) · `うがい` = `"súc họng / khò họng"` (JMdict). | Chuẩn ngữ dụng học tiếng Nhật & JMdict. |

### 2.3 Mảng (c2) — Bài đọc / Hội thoại (`24` bài: `8 ZH · 8 EN · 8 JA`)

| Mức | Mã bài | Tệp nguồn | Hiện trạng phát hiện | Đề xuất xử lý | Nguồn / Căn cứ |
|---|---|---|---|---|---|
| **ĐÃ SỬA (LỖI CHÍNH TẢ)** | `zh:chinh:s2:r-t12` (+ `s3:r-t23`) | `content/stage-2/readings.json`, `stage-3/readings.json` | ~~`Tiêu Minh` / `Tiêu Mỹ`~~ → **`Tiểu Minh` / `Tiểu Mỹ`** | Đã sửa sạch toàn bộ `Tiêu Minh/Tiêu Mỹ` trong `r-t12` & `r-t23`. | Hán–Việt (Thiều Chửu `小 = Tiểu`) & nhất quán nội bộ. |
| **ĐÃ SỬA (MÂU THUẪN CỐT TRUYỆN)** | `zh:chinh:s3:r-t21` | `content/stage-3/readings.json` | Đoạn 4: ~~`他们带的行李不多。`~~ → **`他们带的行李很多。`** | Đã đồng bộ Đoạn 4 (`vi`, `tokens`) khớp Đoạn 1 (`带了很多行李`) + sinh lại MP3 đoạn 4 (`normal`, `slow`) & `audioFull` (Whisper `sim=1,0` / `0,992`). | Đối chiếu logic nội văn bản (`r-t21` Đoạn 1 & `rq21-1`). |
| **ĐÃ SỬA (THÊM Ý NGOÀI BÀI)** | `zh:nang-cao:s2:story-nc-c2` | `content/tracks/nang-cao/stage-2/readings.json` | Đáp án Câu #4: rút gọn về **`"Điểm đến tiếp theo ở bên biển"`** & đồng bộ `explainVi` | Đã khớp đúng 100% văn bản đoạn 4 (`老师说，下一个地方在海边。`). | Đối chiếu trực tiếp văn bản gốc. |
| **ĐÃ SỬA (SÓT NHÃN `B2`)** | `en:u16:story` | `src/data/lang/englishCourse.ts` | ~~`Congratulations on reaching Level B2! How do you feel?`~~ → **`Congratulations on finishing Stage 4! How do you feel?`** | Đã bỏ nhãn giả `B2` (`vi` → `"Chúc mừng bạn đã hoàn thành Chặng 4!..."`), cập nhật `en/manifest.json` + sinh lại `audio/en/650f72ad338a.mp3` (Whisper `sim=1,0`). | Quy định `YL-042` bỏ nhãn chứng chỉ giả. |
| **CHỜ GAIA CHỐT (Diễn đạt nhẹ)** | `zh:nang-cao:s4:r-nc-t25` | `content/tracks/nang-cao/stage-4/readings.json` | Đoạn 3: `今天的说话让他们很开心。` *(hơi gượng)* | Đề xuất: `今天的聊天让他们很开心。` / `今天的谈话让他们很开心。` | *Hiện Đại Hán Ngữ Từ Điển* (`说话` là động từ ly hợp, ít dùng làm chủ ngữ danh từ). |
