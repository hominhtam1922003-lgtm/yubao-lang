# HỒ SƠ QUÉT TOÀN BỘ HÌNH ẢNH & MINH HOẠ BỀ MẶT (3 NGÔN NGỮ: ZH · EN · JA)

- **Ngày quét:** 10/12/2026
- **Người thực hiện:** Tab C (Âm thanh / Nội dung) — theo lệnh điều tra phản hồi live *"hình ảnh/minh hoạ lỗi rất nhiều"*.
- **Nguyên tắc xử lý:** Chỉ quét, đo thật, phân loại rành mạch và lập bảng đề xuất thay thế; **KHÔNG tự sinh hình ảnh mới khi chưa có lệnh**.
- **Dữ liệu gốc đầy đủ (JSON):** `docs/audit/visual-surface-audit-3langs.json`

---

## 1. Kết luận cốt lõi (Nguyên nhân thật của lỗi hình ảnh trên live)

1. **Toàn bộ kho ứng dụng (`public/`, `src/assets/`) có `0` tệp ảnh/SVG minh hoạ riêng theo nghĩa từ vựng.** Không có file nào hỏng hay gãy đường dẫn (`0` file hỏng / `0` link gãy trên `1.697` tài nguyên hiện hữu).
2. Toàn bộ phần "minh hoạ từ vựng" trong bài học thực chất chỉ được sinh bằng **3 bộ SVG nội tuyến vẽ nét đơn sơ (`35` mẫu tổng cộng)**:
   - **`src/services/earlyLearnerAdapter.ts` (`13` luật regex `VISUAL_RULES` + `5` hình học dự phòng `FALLBACK_CUES`)** — dùng cho nhóm tuổi `4–6` ở cả 3 ngôn ngữ (`DuoLessonScreen.ts:1629,1799,1846,1922`, `LangLessonScreen.ts:1406,1529,1576`).
   - **`src/utils/vocabVisuals.ts` (`16` icon vẽ nét theo Unit 1–16 `UNIT_SCENES`)** — gắn cứng lên **mọi** bài `listen-meaning` tiếng Anh & tiếng Nhật (`LangLessonScreen.ts:1511`) cho **tất cả 4 nhóm tuổi**.
   - **`src/services/adaptiveLessonGenerator.ts` (`1` khung hình tròn + 2 thanh ngang `buildTopicIllustrationSvg`)** — dùng cho mọi mục bài thích ứng cả 3 ngôn ngữ.
3. **Lỗi chí mạng trong `earlyLearnerAdapter.ts`:** Các biểu thức regex dùng `\b` (trong JavaScript `\b` chỉ nhận diện ASCII `[A-Za-z0-9_]`, coi nguyên âm tiếng Việt có dấu như `á, ề, ệ, ô, ơ, ư...` là ký tự phân cách `\W`!) và nhiều từ khoá không có biên từ (`ăn`, `anh`, `ba`, `bố`, `bà`, `em`, `ông`, `cô`, `uống`, `số`, `chín`, `eat`, `day`, `me\b`, `i\b`, `hi\b`). Hậu quả:
   - **`2.596 / 4.324` từ (`60,0%`) bị gán SAI NGHĨA HOÀN TOÀN** (trên nhóm từ `4–6` tuổi là **`598 / 1.048 = 57,1%`**!).
   - **`1.458 / 4.324` từ (`33,7%`) thiếu hình nên rơi vào 5 hình học vô nghĩa** (`tròn / kim cương / mây / lá / chuông` băm ngẫu nhiên theo hash).
   - **`1.275 / 4.324` từ (`29,5%`) tự ĐỔI ICON giữa thẻ giới thiệu và nút chọn đáp án trong cùng một bài** vì thẻ từ truyền `(meaningVi, targetText)` còn nút chọn `listen-meaning`/`match-pairs` lại truyền `(meaningVi, '')` hoặc `(meaningVi, pinyin)` làm thay đổi kết quả regex & `stableHash`.
   - Chỉ có **`270 / 4.324` từ (`6,2%`)** (và **`143 / 1.048 = 13,6%`** ở tập `4–6` tuổi) thực sự khớp đúng nghĩa!

---

## 2. Bảng tổng kết số liệu quét toàn bề mặt hình ảnh

### 2A. Theo cấp độ Tài nguyên vật lý & Mẫu SVG trong mã nguồn (`1.697` đơn vị)

| Nhóm tài nguyên hình ảnh | Nguồn | Tổng quét | Tồn tại / Nạp được | Đạt đúng chức năng / nghĩa | Sai nghĩa / Lỗi logic gán | Icon chung chung (KHÔNG minh hoạ nghĩa từ) | File hỏng / Link gãy |
|---|---|---:|---:|---:|---:|---:|---:|
| **Ảnh thương hiệu & PWA (`public/icons/*`)** | `bao-icon.svg`, `icon-180/192/512/512-maskable.png`, `og-yubao-world.png` (`11` tham chiếu) | **6** | 6 | **6** | 0 | 0 | **0** |
| **Dữ liệu nét vẽ Hán tự / Kanji (`public/strokes/*.json`)** | `HanziWriter` (`DuoLessonScreen`, `HanziLabScreen`, `LangLabScreen`) | **1.590** | 1.590 | **1.590** | 0 | 0 | **0** |
| **Biểu đồ sư phạm / Âm học / Lưới Mễ Tự Cách** | `FoundationLessonScreen` (5 thanh điệu), `PinyinLabScreen` (5 thanh điệu), `ToneContourSvg` (1), `ToneContourOverlay` (1), `ShadowingWaveformOverlay` (1), `app.css` Mễ Tự Cách (1) | **14** | 14 | **14** | 0 | 0 | **0** |
| **Icon điều hướng / giao diện (UI chrome)** | `AppShell` (15), `LearningPath` (14), `LangPath` (10), `DuoLesson` (9), `Foundation` (2), `Radio` (1), `SessionTimer` (1) | **52** | 52 | **52** | 0 | 0 | **0** |
| **Mẫu minh hoạ từ vựng `earlyLearnerAdapter.ts` (`VISUAL_RULES`)** | 13 SVG quy tắc từ khoá (`greet`, `thanks`, `bye`, `sorry`, `self`, `friend`, `drink`, `food`, `home`, `book`, `sun`, `star`, `count`) | **13** | 13 | 0 *(mẫu đơn sơ + lỗi regex ở 10/13 luật)* | **13** *(quy tắc gán sai 90,6% lượt khớp)* | — | **0** |
| **Mẫu thay thế hình học `earlyLearnerAdapter.ts` (`FALLBACK_CUES`)** | 5 SVG hình học ngẫu nhiên (`shape-sun`, `shape-diamond`, `shape-cloud`, `shape-leaf`, `shape-bell`) | **5** | 5 | 0 | 0 | **5** *(đánh dấu riêng)* | **0** |
| **Mẫu huy hiệu Unit `vocabVisuals.ts` (`UNIT_SCENES` 1–16)** | 16 SVG vẽ nét dùng chung cho mọi từ trong Unit (`mặt cười`, `tách trà`, `đồng hồ`, `ngôi nhà`...) | **16** | 16 | 0 | 0 | **16** *(đánh dấu riêng)* | **0** |
| **Mẫu hình bài thích ứng `adaptiveLessonGenerator.ts`** | 1 SVG hình tròn + 2 thanh ngang (`buildTopicIllustrationSvg`) | **1** | 1 | 0 | 0 | **1** *(đánh dấu riêng)* | **0** |
| **TỔNG CẤP TÀI NGUYÊN / MẪU SVG** | **Toàn bộ `public/` + `src/`** | **1.697** | **1.697 (100%)** | **1.662** | **13** | **22** | **0** |

### 2B. Theo cấp độ Lượt minh hoạ từ/câu thực tế người học thấy trong bài (`7.016` lượt gán × 3 ngôn ngữ)

| Bề mặt minh hoạ trong bài học | Phạm vi ngôn ngữ & dạng bài | Tổng lượt quét | Đạt đúng nghĩa | Sai nghĩa (gán nhầm) | Icon chung chung / thay thế (KHÔNG theo nghĩa từ) | File hỏng / không nạp được | Ghi chú lỗi bổ sung |
|---|---|---:|---:|---:|---:|---:|---|
| **Bề mặt A — `earlyLearnerAdapter.ts` (toàn kho 3 ngôn ngữ)** | ZH (`1.650`) · EN (`1.314`) · JA (`1.360`) — `introWords`, `listen-meaning`, `listen-hanzi`/`listen-target`, `match-pairs` (`4–6`) | **4.324** | **270** (`6,2%`) | **2.596** (`60,0%`) | **1.458** (`33,7%`) *(5 hình học `FALLBACK_CUES`)* | **0** | **1.275** từ (`29,5%`) đổi icon giữa thẻ từ và nút đáp án |
| ↳ *Riêng ZH (chính 1.315 + BCT 170 + NC 165)* | `DuoLessonScreen.ts` | 1.650 | 118 (`7,2%`) | 980 (`59,4%`) | 552 (`33,5%`) | 0 | 457 từ lệch icon thẻ↔nút |
| ↳ *Riêng EN (Stage 1–4)* | `LangLessonScreen.ts` | 1.314 | 53 (`4,0%`) | 794 (`60,4%`) | 467 (`35,5%`) | 0 | 446 từ lệch icon thẻ↔nút |
| ↳ *Riêng JA (Stage 1–4)* | `LangLessonScreen.ts` | 1.360 | 99 (`7,3%`) | 822 (`60,4%`) | 439 (`32,3%`) | 0 | 372 từ lệch icon thẻ↔nút |
| ↳ *Tập con hiện thực tế ở hồ sơ `4–6` tuổi (`ageBand: 4-6 \| all`)* | ZH `393` · EN `319` · JA `336` | *1.048* | *143 (`13,6%`)* | *598 (`57,1%`)* | *307 (`29,3%`)* | *0* | Tỉ lệ hỏng/sai nghĩa + vô nghĩa = **86,4%** |
| **Bề mặt B — `vocabVisuals.ts` (`UNIT_SCENES` 1–16)** | EN (`1.314`) + JA (`1.360`) — `LangLessonScreen.ts:1511` (`listen-meaning`, mọi nhóm tuổi) | **2.674** | **0** (`0,0%`) | **0** *(không gắn nghĩa từ)* | **2.674** (`100%`) *(16 icon Unit vẽ nét chung chung)* | **0** | Unit 1 mặt cười cho cả 166 từ; Unit 2 tách trà cho cả 163 từ... |
| **Bề mặt C — `adaptiveLessonGenerator.ts`** | ZH (`6`) · EN (`6`) · JA (`6`) — `buildTopicIllustrationSvg` | **18** | **0** (`0,0%`) | **0** | **18** (`100%`) *(1 khung hình tròn + 2 thanh)* | **0** | Chỉ đổi màu nền theo `learningStyle` |
| **TỔNG LƯỢT MINH HOẠ TRONG BÀI HỌC** | **Bề mặt A + B + C** | **7.016** | **270 (`3,8%`)** | **2.596 (`37,0%`)** | **4.150 (`59,2%`)** | **0** | **96,2% lượt minh hoạ từ vựng đang sai nghĩa hoặc dùng icon chung chung** |

---

## 3. Đánh dấu riêng nhóm "Icon vẽ tay / hình học chung chung dùng cho mọi từ" (KHÔNG phải minh hoạ theo nghĩa)

1. **`src/utils/vocabVisuals.ts` — 16 icon vẽ nét theo Unit (`UNIT_SCENES[1..16]`, áp lên `2.674` từ EN + JA):**
   - Unit 1 (`Chào hỏi & Giao tiếp`): **mặt cười** dùng chung cho mọi từ Unit 1 (**81** EN + **85** JA = **166** từ).
   - Unit 2 (`Ẩm thực & Đồ uống`): **tách trà nóng** dùng chung cho mọi từ Unit 2 (**78** EN + **85** JA = **163** từ).
   - Unit 3 (`Thời gian & Mua sắm`): **mặt đồng hồ** dùng chung cho **168** từ.
   - Unit 4 (`Gia đình & Sở thích`): **ngôi nhà** dùng chung cho **163** từ.
   - Unit 5–16 (`xe buýt`, `lịch`, `mây nắng`, `ngôi sao`, `bong bóng thoại`, `la bàn`, `trái tim dấu cộng`, `cặp táp`, `mũi tên tăng`, `vương miện`, `địa cầu`, `mũ tốt nghiệp`): dùng chung cho **2.014** từ còn lại (**152–178** từ/icon).
2. **`src/services/earlyLearnerAdapter.ts` — 5 icon hình học thay thế ngẫu nhiên (`FALLBACK_CUES`, áp lên `1.458` từ):**
   - `shape-sun` (hình tròn có chấm giữa): **316** từ · `shape-diamond` (hình thoi): **303** từ · `shape-bell` (chuông nhỏ): **298** từ · `shape-leaf` (chiếc lá): **276** từ · `shape-cloud` (đám mây): **265** từ. Hoàn toàn không liên quan nghĩa từ.
3. **`src/services/adaptiveLessonGenerator.ts` — `buildTopicIllustrationSvg` (áp lên `18` câu thích ứng):**
   - 1 hình tròn + 2 thanh ngang bo góc giống khung skeleton loading — không minh hoạ bất kỳ nội dung nào.

---

## 4. Danh sách chi tiết các nhóm ca SAI NGHĨA (`2.596` ca trong `earlyLearnerAdapter.ts`)

| # | Biểu tượng bị gán nhầm | Chuỗi regex gây lỗi | Số ca sai | Ví dụ điển hình thực tế (cả 3 ngôn ngữ) | Giải thích nguyên nhân kỹ thuật |
|---|---|---|---:|---|---|
| 1 | `self` (Hình người "Bản thân") | `/i\b/` | **1.747** | `zh:老师` ("thầy giáo, cô giáo") · `zh:早上` ("buổi sáng") · `zh:晚上` ("buổi tối") · `zh:坐` ("ngồi") · `zh:开心` ("vui vẻ") · `zh:水果` ("trái cây") · `zh:太阳` ("mặt trời") · `en:morning` ("buổi sáng") · `ja:先生` ("giáo viên") | JS `\b` chỉ tính ASCII; ký tự có dấu tiếng Việt (`á, ề, ộ, ư...`) bị xem là `\W`, nên mọi từ có chữ `i` trước chữ có dấu hoặc ở cuối tiếng (`giáo`, `buổi`, `ngồi`, `vui`, `trái`, `trời`, `hai`, `mười`...) đều khớp `/i\b/`! |
| 2 | `greet` (Mặt cười "Vẫy tay chào") | `/hi\b/` | **347** | `zh:吗` ("không? (trợ từ nghi vấn)") · `zh:下午` ("buổi chiều") · `zh:现在` ("bây giờ, hiện tại") · `zh:多少` ("bao nhiêu") · `zh:多` ("nhiều") · `zh:知道` ("biết, hiểu") · `zh:时候` ("khi") | Tương tự lỗi `\b` ASCII-only: `chiều`, `hiện`, `nhiều`, `hiểu`, `khi`, `nghi`, `chỉ`, `thi` đều khớp `hi\b` → hiện mặt cười "Vẫy tay chào"! |
| 3 | `home` (Ngôi nhà "Gia đình & Nhà") | `/ông/` | **95** | `zh:不` ("không") · `zh:不客气` ("không có gì") · `zh:没关系` ("không sao đâu") · `zh:没有` ("không có") · `zh:公司` ("công ty") · `en:no` ("không") | Thiếu biên từ → `"không"`, `"công"`, `"đông"`, `"sông"`, `"rộng"`, `"trống"` đều chứa chuỗi `"ông"` → hiện **Ngôi nhà**! |
| 4 | `food` (Bát cơm & đũa "Đồ ăn") | `/ăn/` | **71** | `zh:月` ("tháng, mặt trăng") · `zh:房间` ("căn phòng") · `zh:可能` ("khả năng") · `zh:文化` ("văn hóa") · `zh:难` ("khó khăn") · `zh:被` ("chăn") | Thiếu biên từ → `"trăng"`, `"căn"`, `"năng"`, `"văn"`, `"khăn"`, `"chăn"`, `"ngắn"`, `"răng"` đều hiện **Bát cơm & đũa**! |
| 5 | `friend` (Hai người "Bạn bè") | `/anh/` | **54** | `zh:快` ("nhanh") · `zh:绿色` ("màu xanh lá") · `zh:蓝色` ("màu xanh dương") · `zh:画` ("vẽ, bức tranh") · `zh:他` ("anh ấy") · `zh:快递` ("chuyển phát nhanh") | Thiếu biên từ → `"nhanh"`, `"xanh"`, `"tranh"`, `"thành"`, `"hành"`, `"lạnh"`, `"mạnh"` đều hiện **Hai người (Bạn bè)**! |
| 6 | `home` (Ngôi nhà "Gia đình & Nhà") | `/ba/` | **41** | `zh:三` ("ba" — số 3!) · `zh:飞机` ("máy bay") · `zh:飞` ("bay") · `zh:机场` ("sân bay") · `zh:白天` ("ban ngày") · `en:bag/bank/ball/banana` | Thiếu biên từ + `home` đứng trước `count` → **số 3**, **máy bay**, **sân bay**, **ban ngày** đều hiện **Ngôi nhà**! |
| 7 | `self` (Hình người "Bản thân") | `/em/` | **35** | `zh:看` ("nhìn, xem") · `zh:带` ("đem, mang") · `zh:蛋糕` ("bánh kem") · `zh:附件` ("tệp đính kèm") | Thiếu biên từ → `"xem"`, `"đem"`, `"kem"`, `"kèm"`, `"tem"` đều hiện **"Bản thân"**! |
| 8 | `self` (Hình người "Bản thân") | `/con\b/` | **31** | `zh:猫` ("con mèo") · `zh:儿子` ("con trai") · `zh:女儿` ("con gái") · `zh:孩子` ("trẻ con") · `en:cat/dog/fish` ("con mèo/chó/cá") | Khớp loại từ `"con"` trong tiếng Việt → động vật (`con mèo`, `con chó`, `con cá`) đều hiện **"Bản thân"**! |
| 9 | `home` (Ngôi nhà "Gia đình & Nhà") | `/nhà/`, `/bà/`, `/bố/` | **36** | `zh:车站` ("nhà ga") · `zh:饭店` ("nhà hàng") · `zh:洗手间` ("nhà vệ sinh") · `zh:脚` ("bàn chân") · `zh:四` ("bốn" — số 4!) · `en:lamp` ("đèn bàn") | `"nhà ga/nhà hàng/nhà vệ sinh"`, `"bàn chân/đèn bàn"` (`bà`), `"số bốn"` (`bố`) đều hiện **Ngôi nhà**! |
| 10 | `food` (Bát cơm & đũa) | `/quả/`, `/eat/` | **20** | `zh:球` ("quả bóng") · `zh:结果` ("kết quả") · `zh:广告` ("quảng cáo") · `en:sweater` ("áo len") · `en:seatbelt` ("dây an toàn") · `en:theater` ("nhà hát") | `"quả bóng"`, `"kết quả"`, `"quảng cáo"` (`quả`); `"sweater"`, `"seatbelt"`, `"breathe"`, `"creative"` (`eat`) hiện **Bát cơm & đũa**! |
| 11 | `count` (Số đếm) | `/chín/`, `/số/`, `/một/`, `/一/`, `/năm/` | **48** | `zh:正` ("chính") · `zh:发烧` ("bị sốt") · `zh:生活` ("sinh sống") · `zh:今年` ("năm nay") · `zh:一起` ("cùng nhau") · `zh:一定` ("nhất định") | `"chính"` (`chín`), `"sốt/sống"` (`số`), `"năm nay"` (`năm`), `"cùng nhau/nhất định"` (`一`) hiện **Số đếm**! |
| 12 | `drink` (Cốc nước nóng) | `/nước/`, `/uống/`, `/水/` | **19** | `zh:国家` / `en:country` / `ja:国` ("đất nước") · `zh:下车` / `ja:降りる` ("xuống xe") · `zh:情况` ("tình huống") · `zh:水平` ("trình độ") | `"đất nước"`, `"xuống xe"` (`uống`), `"tình huống"` (`uống`) hiện **Cốc nước nóng**! |
| 13 | Các ca lẻ khác (`sun`, `book`, `star`, `self:me`, `friend:chị`) | `/day/`, `/日/`, `/ngày/`, `/cô/`, `/trường/`, `/me\b/`, `/chị/`, `/好/` | **52** | `zh:她` ("cô ấy" → Quyển sách!) · `zh:难过` ("buồn, khó chịu" → Bạn bè!) · `en:birthday` ("sinh nhật" → Mặt trời!) · `en:income/surname` (`me\b` → Bản thân!) · `zh:市场` ("thị trường" → Quyển sách!) | Khớp chuỗi con hoặc đồng tự đa nghĩa. |

*(Danh sách đầy đủ từng từ sai và toàn bộ thống kê từng luật lưu trong `docs/audit/visual-surface-audit-3langs.json`.)*

---

## 5. Bảng đề xuất thay thế (Chờ lệnh duyệt — CHƯA tự sinh hình mới)

| Hạng mục lỗi | Phạm vi ảnh hưởng | Đề xuất xử lý trước mắt (không cần sinh hình mới) | Đề xuất dài hạn (cần lệnh sinh tài nguyên hình minh hoạ) |
|---|---|---|---|
| **1. Lỗi regex sai nghĩa `earlyLearnerAdapter.ts`** | **2.596** từ (cả 3 ngôn ngữ; **598** từ ở `4–6` tuổi) | Thay toàn bộ matching bằng **bảng ánh xạ `wordId → conceptId` tường minh** (tuyệt đối KHÔNG dùng regex chuỗi con trên `meaningVi`), truyền thống nhất `wordId` ở cả thẻ từ lẫn nút đáp án để xoá triệt để **1.275** ca lệch icon thẻ↔nút. | Với từ cụ thể (đồ vật, con vật, đồ ăn, gia đình, hành động, số, màu sắc — ưu tiên **1.048** từ `4–6` tuổi, ~300–400 khái niệm dùng chung cả 3 ngôn ngữ!), dựng **1 bộ icon/tranh minh hoạ SVG/WebP chuẩn theo khái niệm (`conceptId`)** chia sẻ cho cả ZH/EN/JA (1 tranh "quả táo" dùng cho `苹果` / `apple` / `りんご`). |
| **2. 5 icon hình học thay thế ngẫu nhiên (`FALLBACK_CUES`)** | **1.458** từ (**307** từ `4–6` tuổi) | **Ẩn hẳn hình giả** với từ trừu tượng/hư từ chưa có minh hoạ thật (như `rất`, `cũng`, `là`, `vì`, `nhưng`) thay vì gắn bừa kim cương/đám mây/chuông nhỏ gây nhiễu nhận thức cho trẻ. | Chỉ hiển thị minh hoạ cho từ có `conceptId` cụ thể đã qua duyệt nghĩa; từ hư từ/ngữ pháp hiển thị thẻ chữ + nút loa sạch sẽ. |
| **3. 16 icon vẽ nét theo Unit (`vocabVisuals.ts`)** | **2.674** từ EN + JA (`LangLessonScreen.ts:1511`, mọi nhóm tuổi) | Gỡ `renderUnitVisualBadgeHtml` khỏi hộp từng từ riêng lẻ trong `listen-meaning` (hoặc chuyển thành nhãn chủ đề Unit nhỏ ở góc header thay vì đặt to 68×68px cạnh mặt từ khiến người học tưởng mặt cười/tách trà là hình minh hoạ nghĩa của từ đó). | Nối cùng bộ kho `conceptId` theo nghĩa từ (ở mục 1) khi đã có lệnh sinh tài nguyên. |
| **4. Hình học rỗng `adaptiveLessonGenerator.ts`** | **18** câu mẫu thích ứng (3 ngôn ngữ) | Gỡ `buildTopicIllustrationSvg` (hình tròn + 2 thanh ngang vô nghĩa) khỏi UI hoặc thay bằng biểu tượng kỹ năng nghe/đọc/nói thật trong `AppShell`. | Nối minh hoạ chủ đề thật nếu cần mở rộng bài thích ứng. |
| **5. Cổng QA chống hồi quy hình ảnh (đề xuất bổ sung)** | Toàn bộ 3 ngôn ngữ | Sau khi chốt cơ chế `conceptId`, cắm cổng `qa:visuals` kiểm: 100% file tham chiếu tồn tại, 0 regex matching mù, 0 icon fallback vô nghĩa trên từ vựng `4–6` tuổi, 0 lệch icon giữa thẻ từ và nút câu hỏi. | Rà soát trực quan 100% bộ `conceptId` trước khi đóng gói. |
