# DT2-008 · Danh sách chuỗi hướng dẫn & giải thích đã viết lại cho band trẻ

- **Mã mục:** `DT2-008` (Tab B — Màn hình / Cửa vào / Lớp hiển thị theo band tuổi)
- **Module thực thi:** `src/services/childCopyAdapter.ts` (gắn tại `DuoLessonScreen.ts`, `LangLessonScreen.ts`, `LearningPathScreen.ts`, `LangPathScreen.ts`)
- **Nguyên tắc chuẩn hóa:**
  - 1 ý 1 câu; câu hướng dẫn **≤ 10 từ** (band `4–6`), **≤ 14 từ** (band `7–11`).
  - **0 thuật ngữ ngôn ngữ học / văn hành chính trần** (`biến điệu`, `thanh nhẹ`, `phủ định`, `giới từ`, `bổ ngữ`, `trạng ngữ`, `to-infinitive`, `trợ từ`, `lượng từ`, `tính từ`, `động từ`, `danh từ`, `chủ ngữ`, `vị ngữ`, `tân ngữ`, `mệnh đề`, `định ngữ`, `ly hợp`, `âm tiết`, `đường cao độ`, `Hán tự`, `bộ thủ`, `Mễ Tự Cách`, `thiếu ASR`, `không cập nhật năng lực`...).
  - **Hai tầng văn bản:** Tầng 1 hiển thị ngay lời đời thường kèm ví dụ cho trẻ; Tầng 2 (`<details data-child-learn-more>`) giữ bản chuyên sâu trong mục *"Tìm hiểu thêm (cho ba mẹ & anh chị lớn)"* ở band `7–11`/`12+`. Band `adult` giữ nguyên 100% văn bản gốc.

## Bảng 1 · 34 chuỗi hướng dẫn & phản hồi UI đã viết lại

| Mã | Màn hình / Ngữ cảnh | Trước khi sửa | Sau (Band 4–6 · ≤10 từ/câu) | Max từ 4–6 | Sau (Band 7–11 · ≤14 từ/câu) | Max từ 7–11 |
|---|---|---|---|---:|---|---:|
| `UI-01` | DuoLessonScreen · Nghe chọn chữ | Nghe âm thanh và chọn đúng chữ Hán tương ứng: | Nghe rồi chạm đúng chữ nhé! | 6 | Nghe rồi chọn đúng chữ vừa đọc nhé! | 8 |
| `UI-02` | DuoLessonScreen / LangLessonScreen · Nghe chọn nghĩa | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: | Nghe rồi chạm nghĩa đúng nhé! | 6 | Nghe từ rồi chọn nghĩa tiếng Việt đúng nhé! | 9 |
| `UI-03` | DuoLessonScreen · Ghép cặp 4x2 | Chạm từng thẻ Hán tự bên trái rồi nối đúng nghĩa tiếng Việt bên phải: | Chạm chữ bên trái. Nối nghĩa bên phải! | 4 | Chạm chữ bên trái rồi nối với nghĩa bên phải nhé! | 11 |
| `UI-04` | LangLessonScreen · Ghép cặp 4x2 | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng nghĩa bên phải: | Chạm thẻ bên trái. Nối nghĩa bên phải! | 4 | Chạm thẻ bên trái để nghe rồi nối nghĩa bên phải nhé! | 12 |
| `UI-05` | DuoLessonScreen · Nghe thuần chọn chữ | Nghe kỹ phát âm (tốc độ chuẩn hoặc chậm) và chọn đúng chữ Hán: | Nghe kỹ nhé. Chạm đúng chữ vừa nghe! | 5 | Nghe kỹ rồi chọn đúng chữ vừa đọc nhé! | 9 |
| `UI-06` | LangLessonScreen · Nghe thuần chọn từ | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa nghe: | Nghe kỹ nhé. Chạm đúng từ vừa nghe! | 5 | Nghe kỹ rồi chọn đúng từ vừa đọc nhé! | 9 |
| `UI-07` | DuoLessonScreen · Ghép Lego 1 chữ lên 2-3 chữ | Ghép chính những chữ đơn bạn vừa học để tạo cụm tiếng Trung: | Ghép các chữ vừa học thành từ nhé! | 8 | Ghép các chữ vừa học thành cụm từ đúng nhé! | 10 |
| `UI-08` | DuoLessonScreen · Nghĩa Việt chọn từ Trung | Chọn từ tiếng Trung đúng với nghĩa tiếng Việt sau: | Chạm từ tiếng Trung đúng nghĩa nhé! | 7 | Chọn từ tiếng Trung đúng với nghĩa bên dưới nhé! | 10 |
| `UI-09` | DuoLessonScreen · Nghe câu xếp thẻ | Nghe câu tiếng Trung rồi chạm thẻ ghép lại đúng câu vừa nghe: | Nghe câu rồi chạm thẻ ghép lại nhé! | 8 | Nghe câu mẫu rồi chạm thẻ ghép lại cho đúng nhé! | 11 |
| `UI-10` | LangLessonScreen · Nghe câu xếp thẻ | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đúng câu vừa nghe: | Nghe câu rồi chạm thẻ ghép lại nhé! | 8 | Nghe câu mẫu rồi chạm từng thẻ để ghép lại nhé! | 11 |
| `UI-11` | DuoLessonScreen · Dịch sang tiếng Việt | Đọc hoặc nghe câu tiếng Trung và dịch sang tiếng Việt: | Nghe câu rồi chọn nghĩa tiếng Việt nhé! | 8 | Nghe hoặc đọc câu rồi ghép nghĩa tiếng Việt nhé! | 10 |
| `UI-12` | LangLessonScreen · Dịch sang tiếng Việt | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ để soi nghĩa): | Nghe câu rồi ghép nghĩa tiếng Việt nhé! | 8 | Nghe câu rồi ghép nghĩa tiếng Việt. Chạm từng từ để xem nghĩa! | 7 |
| `UI-13` | DuoLessonScreen · Dịch sang tiếng Trung | Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc chuyển sang gõ phím): | Chạm thẻ để nói câu này nhé! | 7 | Chạm các thẻ từ để ghép thành câu tiếng Trung nhé! | 11 |
| `UI-14` | LangLessonScreen · Dịch sang EN/JA | Dịch câu tiếng Việt sang tiếng Anh (chạm thẻ từ hoặc gõ phím): | Chạm thẻ để nói câu này nhé! | 7 | Chạm các thẻ từ để ghép thành câu tiếng Anh nhé! | 11 |
| `UI-15` | DuoLessonScreen · Đọc to chấm điểm | Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán: | Nghe mẫu rồi đọc to theo nhé! | 7 | Nghe mẫu rồi bấm micro đọc to theo nhé! | 9 |
| `UI-16` | LangLessonScreen · Đọc to chấm điểm | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: | Nghe mẫu rồi đọc to theo nhé! | 7 | Nghe mẫu rồi bấm micro đọc to để nghe lại giọng nhé! | 12 |
| `UI-17` | DuoLessonScreen · Khung câu chọn mảnh | Chọn mảnh ngữ pháp đúng để hoàn thành khung câu: | Chạm mảnh đúng để nối câu nhé! | 7 | Chọn mảnh còn thiếu để hoàn thành câu nhé! | 9 |
| `UI-18` | DuoLessonScreen · Ôn lại từ nhầm | Nghe âm thanh và chọn đúng chữ Hán bạn từng nhầm: | Nghe lại rồi chạm đúng chữ nhé! | 7 | Nghe lại và chọn đúng chữ lần này nhé! | 9 |
| `UI-19` | DuoLessonScreen · Chốt ghép cặp ôn lỗi | Ghép chuẩn toàn bộ các từ vừa ôn để chốt trí nhớ: | Nối các cặp từ vừa học nhé! | 7 | Nối đúng các cặp từ vừa ôn để nhớ lâu hơn nhé! | 12 |
| `UI-20` | DuoLessonScreen · Thanh điệu (hướng dẫn nghe) | Nghe kỹ đường cao độ thanh điệu | Nghe xem giọng lên hay xuống nhé! | 7 | Nghe kỹ xem giọng đọc đi ngang, lên hay xuống nhé! | 11 |
| `UI-21` | DuoLessonScreen · Cặp thanh điệu 2 âm tiết | Nghe từ 2 âm tiết "你好" và chọn đúng cặp thanh điệu (thanh đọc thực tế): | Nghe rồi chọn giọng lên xuống nhé! | 7 | Nghe từ "你好" rồi chọn đúng cặp giọng đọc nhé! | 10 |
| `UI-22` | DuoLessonScreen · Thanh điệu đơn | Nghe và chọn đúng thanh điệu của "你": | Nghe "你" rồi chọn dấu giọng nhé! | 7 | Nghe chữ "你" rồi chọn đúng dấu giọng nhé! | 9 |
| `UI-23` | DuoLessonScreen · Ghép bộ thủ | Chọn bộ thủ chỉ nghĩa ghép với "青" để tạo chữ "清" (trong trẻo): | Chạm mảnh chữ ghép thành "清" nhé! | 7 | Chọn mảnh gợi nghĩa ghép với "青" thành chữ "清" nhé! | 11 |
| `UI-24` | DuoLessonScreen · Viết nét chữ trên ô Mễ Tự Cách | Tô đúng thứ tự nét chữ "你" trên ô Mễ Tự Cách: | Tô theo nét mờ chữ "你" nhé! | 7 | Tô đúng thứ tự nét chữ "你" trong ô vuông nhé! | 11 |
| `UI-25` | DuoLessonScreen · Mở đầu bài chữ đơn | Học chắc từng chữ đơn 1 âm tiết trước — cuối bài bạn sẽ tự ghép ngay chúng thành từ 2–3 chữ! | Chạm từng thẻ để nghe nhé! | 6 | Chạm từng chữ để nghe trước. Cuối bài con sẽ ghép thành từ nhé! | 8 |
| `UI-26` | DuoLessonScreen · Mở đầu làm quen từ mới | Xem mặt chữ, Pinyin và cách ghép từng chữ rồi chạm từng thẻ để nghe phát âm chuẩn: | Chạm từng hình để nghe từ mới nhé! | 8 | Chạm từng thẻ bên dưới để nghe trước khi làm bài nhé! | 12 |
| `UI-27` | LangLessonScreen · Mẹo IPA người mới (EN) | Chạm từng thẻ để nghe phát âm mẫu; phần trong dấu /.../ là ký hiệu IPA giúp đọc chuẩn từng âm. | Chạm từng thẻ để nghe đọc mẫu nhé! | 8 | Chạm từng thẻ để nghe đọc mẫu. Dòng phiên âm bên dưới giúp đọc dễ hơn! | 9 |
| `UI-28` | DuoLessonScreen / LangLessonScreen · Phản hồi bấm nhanh | Bạn bấm quá nhanh — lượt này không tính đạt và không cập nhật năng lực. | Nghe chậm một chút rồi chọn lại nhé! | 8 | Con bấm hơi nhanh rồi. Nghe kỹ thêm một chút nhé! | 6 |
| `UI-29` | DuoLessonScreen / LangLessonScreen · Ghi nhận sau xem đáp án | Đã ôn lại sau khi xem đáp án (ghi nhận riêng, không tính đạt lần đầu). | Tốt lắm! Con vừa nhớ thêm từ mới! | 6 | Con đã xem và ôn lại từ này rồi. Lần sau sẽ nhớ ngay! | 9 |
| `UI-30` | DuoLessonScreen / LangLessonScreen · Không có ASR | Đã ghi nhận luyện nói ở trạng thái "chưa chấm được" (thiếu ASR — không tính là ĐẠT). | Con đã đọc to rồi. Giỏi lắm! | 5 | Con đã luyện đọc to. Bấm nghe lại giọng mình để tự kiểm tra nhé! | 10 |
| `UI-31` | DuoLessonScreen · Mẹo bộ thủ | Bộ thủ là phần gợi ý nghĩa của chữ Hán (ví dụ: 氵 liên quan tới nước, 亻 liên quan tới người, 口 liên quan tới miệng/lời nói). | Mảnh nhỏ gợi nghĩa của chữ đó con! | 8 | Mảnh chữ nhỏ giúp đoán nghĩa. Ví dụ 氵 là nước, 口 là miệng! | 8 |
| `UI-32` | LangLessonScreen · Nghe kỹ âm thanh mẫu | Nghe kỹ âm thanh mẫu rồi chọn đúng từ tương ứng. | Nghe rồi chạm đúng từ nhé! | 6 | Nghe kỹ rồi chọn đúng từ vừa đọc nhé! | 9 |
| `UI-33` | LearningPathScreen · Mục tiêu Du lịch & Phim ảnh | Mục tiêu Du lịch · Ưu tiên nghe nói thực chiến | Cùng nghe nói khi đi chơi nhé! | 7 | Luyện nghe nói các câu dùng khi đi chơi nhé! | 10 |
| `UI-34` | LearningPathScreen · Nút Cấu tạo Hán tự | Cấu tạo Hán tự | Ghép hình chữ | 3 | Ghép mảnh tạo chữ | 4 |

## Bảng 2 · 46/224 ghi chú `usageNoteVi` (stage-1..4) chứa thuật ngữ trần đã chuyển đổi cho trẻ

| ID từ | Chữ | Thuật ngữ trần bị bắt | Bản gốc (giữ ở Tìm hiểu thêm / Người lớn) | Bản hiển thị cho trẻ (7–11) |
|---|---|---|---|---|
| `w-001` | 你好 | `biến điệu` | Biến điệu thanh 3: hai thanh 3 đi liền (nǐ + hǎo) đọc thành ní hǎo cho êm miệng! | Mẹo đọc nhẹ giọng: hai thanh 3 đi liền (nǐ + hǎo) đọc thành ní hǎo cho êm miệng! |
| `w-004` | 谢谢 | `thanh nhẹ` | Chữ 谢 thứ hai đọc thanh nhẹ (xiè xie). Thêm 你 thành 谢谢你 (cảm ơn bạn). | Chữ 谢 thứ hai đọc thật nhẹ và ngắn (xiè xie). Thêm 你 thành 谢谢你 (cảm ơn bạn). |
| `w-005` | 不客气 | `biến điệu` | Biến điệu của 不: trước thanh 4 (kè), 不 đọc thành bú (bú kè qi). | Mẹo đọc chữ 不: trước thanh 4 (kè), 不 đọc thành bú (bú kè qi). |
| `w-019` | 是 | `phủ định, tính từ` | Phủ định của 是 là 不是 (bú shì). Không dùng 是 trước tính từ đơn (nói 我很好, không nói 我是好). | Muốn nói "không" với 是 là 不是 (bú shì). Không dùng 是 trước từ tả đặc điểm (nói 我很好, không nói 我是好). |
| `w-056` | 名字 | `thanh nhẹ` | Chữ 字 đọc thanh nhẹ (míng zi). | Chữ 字 đọc thật nhẹ và ngắn (míng zi). |
| `w-067` | 今天 | `chủ ngữ` | Đứng đầu câu hoặc ngay sau chủ ngữ: 今天我有课 / 我今天有课. | Đứng đầu câu hoặc ngay sau người nói hoặc làm (như 我 tôi, 你 bạn): 今天我有课 / 我今天有课. |
| `w-074` | 有 | `phủ định` | TUYỆT ĐỐI không nói 不有 — phủ định của 有 luôn là 没有 (méi yǒu)! | TUYỆT ĐỐI không nói 不有 — cách nói "không" của 有 luôn là 没有 (méi yǒu)! |
| `w-112` | 杯 | `danh từ` | Danh từ cái cốc gọi là 杯子 (bēi zi). | Cái cốc nói là 杯子 (bēi zi). |
| `w-133` | 东西 | `thanh nhẹ` | Khi nghĩa là 'đồ đạc', chữ 西 đọc thanh nhẹ (dōng xi). | Khi nghĩa là 'đồ đạc', chữ 西 đọc thật nhẹ và ngắn (dōng xi). |
| `w-135` | 岁 | `động từ` | Đặt trực tiếp sau số: 二十岁 (20 tuổi), KHÔNG cần động từ 是 (nói 我二十岁, không nói 我是二十岁). | Đặt trực tiếp sau số: 二十岁 (20 tuổi), KHÔNG cần chữ 是 (nói 我二十岁, không nói 我是二十岁). |
| `w-139` | 妈妈 | `thanh nhẹ` | Chữ thứ hai đọc thanh nhẹ (mā ma). Bố mẹ nói chung là 爸爸妈妈 hoặc 父母. | Chữ thứ hai đọc thật nhẹ và ngắn (mā ma). Bố mẹ nói chung là 爸爸妈妈 hoặc 父母. |
| `w-141` | 今年 | `chủ ngữ` | Đặt trước hoặc sau chủ ngữ đều được: 今年我二十岁 hoặc 我今年二十岁. | Đặt trước hoặc sau người nói hoặc làm (như 我 tôi, 你 bạn) đều được: 今年我二十岁 hoặc 我今年二十岁. |
| `w-142` | 爸爸 | `thanh nhẹ` | Chữ thứ hai đọc thanh nhẹ (bà ba). | Chữ thứ hai đọc thật nhẹ và ngắn (bà ba). |
| `w-144` | 哥哥 | `thanh nhẹ` | Chữ thứ hai đọc thanh nhẹ (gē ge). Em trai là 弟弟 (dì di). | Chữ thứ hai đọc thật nhẹ và ngắn (gē ge). Em trai là 弟弟 (dì di). |
| `w-151` | 左边 | `thanh nhẹ` | Chữ 边 đọc thanh nhẹ (zuǒ bian). | Chữ 边 đọc thật nhẹ và ngắn (zuǒ bian). |
| `w-170` | 怎么 | `động từ` | Luôn đứng TRƯỚC động từ: 怎么走, 怎么写 (viết thế nào). | Luôn đứng TRƯỚC từ chỉ việc làm: 怎么走, 怎么写 (viết thế nào). |
| `w2-003` | 希望 | `mệnh đề` | 希望 + Mệnh đề: 我希望明年去北京工作. | 希望 + cả một câu ngắn: 我希望明年去北京工作. |
| `w2-005` | 事情 | `thanh nhẹ, lượng từ` | Chữ 情 đọc thanh nhẹ (shì qing). Lượng từ là 件 (jiàn): 一件事情. | Chữ 情 đọc thật nhẹ và ngắn (shì qing). Khi đếm dùng kèm chữ 件 (jiàn): 一件事情. |
| `w2-013` | 里面 | `danh từ` | Đặt sau danh từ: 房间里面 (bên trong phòng). | Đặt sau tên người hoặc đồ vật: 房间里面 (bên trong phòng). |
| `w2-022` | 床 | `lượng từ` | Lượng từ cho giường là 张 (zhāng): 一张大床. | Từ đếm đi cùng giường là 张 (zhāng): 一张大床. |
| `w2-023` | 教 | `tân ngữ` | Mẫu câu 2 tân ngữ: 教 + Ai + Cái gì (教我中文). | Cách nói có 2 phần đi sau: 教 + Ai + Cái gì (教我中文). |
| `w2-025` | 运动 | `động từ, danh từ` | Vừa là động từ (去运动), vừa là danh từ (做运动). | Vừa dùng nói hành động (去运动 = đi tập), vừa gọi tên hoạt động (做运动 = tập thể dục). |
| `w2-026` | 累 | `khẩu ngữ` | 太累了 (mệt quá rồi), 累死了 (mệt muốn xỉu — khẩu ngữ vui). | 太累了 (mệt quá rồi), 累死了 (mệt muốn xỉu — cách nói vui hằng ngày). |
| `w2-036` | 跳舞 | `động từ, ly hợp` | Động từ ly hợp: 跳一会儿舞 (nhảy một lát). | Từ 2 chữ có thể tách đôi khi nói: 跳一会儿舞 (nhảy một lát). |
| `w2-042` | 照片 | `lượng từ` | Lượng từ cho ảnh là 张 (zhāng). | Từ đếm đi cùng ảnh là 张 (zhāng). |
| `w2-044` | 周末 | `chủ ngữ` | Đứng đầu câu hoặc sau chủ ngữ: 周末你去哪儿？ | Đứng đầu câu hoặc sau người nói hoặc làm (như 我 tôi, 你 bạn): 周末你去哪儿？ |
| `w2-c001` | 喜欢 | `thanh nhẹ, phủ định` | Chữ 欢 đọc thanh nhẹ (xǐ huan). Phủ định: 不喜欢. | Chữ 欢 đọc thật nhẹ và ngắn (xǐ huan). Nói "không": 不喜欢. |
| `w2-c007` | 凉快 | `thanh nhẹ` | Chữ 快 đọc thanh nhẹ (liáng kuai). | Chữ 快 đọc thật nhẹ và ngắn (liáng kuai). |
| `w2-c008` | 课 | `lượng từ` | Lượng từ cho tiết học là 节 (jié): 一节课. | Từ đếm đi cùng tiết học là 节 (jié): 一节课. |
| `w2-c012` | 公司 | `lượng từ` | Lượng từ cho công ty là 家 (jiā): 一家公司. | Từ đếm đi cùng công ty là 家 (jiā): 一家公司. |
| `w2-c021` | 房子 | `lượng từ` | Lượng từ cho căn hộ là 套 (tào): 一套房子. | Từ đếm đi cùng căn hộ là 套 (tào): 一套房子. |
| `w2-c022` | 房间 | `lượng từ` | Lượng từ là 间 (jiān): 一间房间. | Khi đếm dùng kèm chữ 间 (jiān): 一间房间. |
| `w2-c024` | 短信 | `lượng từ` | Lượng từ cho tin nhắn là 条 (tiáo): 一条短信. | Từ đếm đi cùng tin nhắn là 条 (tiáo): 一条短信. |
| `w3-004` | 比赛 | `lượng từ` | Lượng từ cho trận đấu là 场 (chǎng): 一场比赛. | Từ đếm đi cùng trận đấu là 场 (chǎng): 一场比赛. |
| `w3-011` | 其实 | `chủ ngữ` | Đứng đầu câu hoặc sau chủ ngữ. | Đứng đầu câu hoặc sau người nói hoặc làm (như 我 tôi, 你 bạn). |
| `w3-024` | 故事 | `thanh nhẹ` | Chữ 事 đọc thanh nhẹ (gù shi). | Chữ 事 đọc thật nhẹ và ngắn (gù shi). |
| `w3-037` | 礼物 | `lượng từ` | Lượng từ là 件 (jiàn) hoặc 份 (fèn): 一份礼物. | Khi đếm dùng kèm chữ 件 (jiàn) hoặc 份 (fèn): 一份礼物. |
| `w3-039` | 聪明 | `thanh nhẹ` | Chữ 明 đọc thanh nhẹ (cōng ming). | Chữ 明 đọc thật nhẹ và ngắn (cōng ming). |
| `w3-043` | 行李 | `thanh nhẹ` | Chữ 李 đọc thanh nhẹ (xíng li). | Chữ 李 đọc thật nhẹ và ngắn (xíng li). |
| `w3-285` | 聊天 | `động từ, ly hợp` | 跟朋友聊天 (trò chuyện với bạn bè). Động từ ly hợp: 聊一会儿天. | 跟朋友聊天 (trò chuyện với bạn bè). Từ 2 chữ có thể tách đôi khi nói: 聊一会儿天. |
| `w3-290` | 热闹 | `thanh nhẹ` | Chữ 闹 đọc thanh nhẹ (rè nao). | Chữ 闹 đọc thật nhẹ và ngắn (rè nao). |
| `w3-c006` | 一起 | `động từ` | Luôn đứng TRƯỚC động từ: 一起去 (cùng đi), 一起吃 (cùng ăn). | Luôn đứng TRƯỚC từ chỉ việc làm: 一起去 (cùng đi), 一起吃 (cùng ăn). |
| `w3-c007` | 电影 | `lượng từ` | Lượng từ cho phim là 部 (bù): 一部电影. | Từ đếm đi cùng phim là 部 (bù): 一部电影. |
| `w3-c013` | 厉害 | `thanh nhẹ` | Chữ 害 đọc thanh nhẹ (lì hai). | Chữ 害 đọc thật nhẹ và ngắn (lì hai). |
| `w4-c024` | 帮忙 | `động từ, ly hợp` | Động từ ly hợp: nói 帮我 (giúp tôi) hoặc 帮我忙, KHÔNG nói 帮忙我! | Từ 2 chữ tách đôi được: nói 帮我 (giúp tôi) hoặc 帮我忙, KHÔNG nói 帮忙我! |
| `w4-c025` | 麻烦 | `thanh nhẹ` | Chữ 烦 đọc thanh nhẹ (má fan). | Chữ 烦 đọc thật nhẹ và ngắn (má fan). |

## Bảng 3 · 25/30 mục giải thích bẫy ngôn ngữ (`vi-traps.json`) đã chuyển đổi sang lớp trẻ em

| ID bẫy | Ngôn ngữ | Thuật ngữ trần bị bắt | Tiêu đề gốc (Tìm hiểu thêm / Người lớn) | Tiêu đề hiển thị cho trẻ (7–11) |
|---|---|---|---|---|
| `en-look-forward-to-v` | EN | `giới từ, to-infinitive, động từ` | Bẫy Việt→Anh: Sau "look forward to" phải là V-ing | Bẫy Việt→Anh: Sau "look forward to" phải là V-ing |
| `en-marry-with` | EN | `giới từ, chủ động, bị động` | Bẫy Việt→Anh: "Marry" không dùng "with" | Bẫy Việt→Anh: "Marry" không dùng "with" |
| `en-depend-of` | EN | `giới từ` | Bẫy giới từ: "Depend" luôn đi với "on / upon" | Mẹo dùng từ nối: "Depend" luôn đi với "on / upon" |
| `en-double-comparative` | EN | `tính từ, so sánh kép` | Bẫy so sánh kép: Không dùng "more" trước tính từ đã có đuôi -er | Mẹo so sánh: Không dùng "more" trước từ tả đặc điểm đã có đuôi -er |
| `en-next-missing-to` | EN | `giới từ` | Bẫy giới từ: "Bên cạnh" là "next to" | Mẹo dùng từ nối: "Bên cạnh" là "next to" |
| `en-missing-tobe` | EN | `động từ, tính từ, danh từ, chủ ngữ` | Bẫy kinh điển Việt→Anh: Thiếu động từ to-be (am / is / are) | Bẫy kinh điển Việt→Anh: Thiếu từ nối am / is / are (am / is / are) |
| `en-suggest-to` | EN | `nguyên mẫu` | Bẫy cấu trúc: "Suggest" không dùng "suggest someone to V" | Bẫy cấu trúc: "Suggest" không dùng "suggest someone to V" |
| `en-explain-me` | EN | `giới từ, động từ` | Bẫy giới từ: "Explain something to someone" | Mẹo dùng từ nối: "Explain something to someone" |
| `ja-wo-suki` | JA | `trợ từ, đối tượng cảm xúc` | Bẫy trợ từ tiếng Nhật: Trước 好き/嫌い/分かる dùng が, không dùng を | Mẹo nối câu tiếng Nhật: Trước 好き/嫌い/分かる dùng が, không dùng を |
| `ja-kirei-na` | JA | `tính từ, danh từ, bổ nghĩa` | Bẫy kinh điển: きれい / 有名 là Tính từ đuôi な (không phải い) | Bẫy kinh điển: きれい / 有名 là Từ tả đặc điểm có đuôi な (không phải い) |
| `ja-ni-vs-de` | JA | `trợ từ` | Phân biệt trợ từ địa điểm / phương tiện: で và に | Phân biệt chữ chỉ nơi chốn và cách đi lại: で và に |
| `ja-missing-ka` | JA | `trợ từ, khẳng định` | Câu hỏi lịch sự tiếng Nhật cần trợ từ か ở cuối câu | Câu hỏi lịch sự tiếng Nhật cần chữ nối nhỏ か ở cuối câu |
| `ja-aru-vs-iru` | JA | `động từ, vô tri` | Phân biệt động từ tồn tại: います (người/động vật) và あります (đồ vật/cây cối) | Phân biệt từ nói "có ai / có vật gì": います (người/động vật) và あります (đồ vật/cây cối) |
| `ja-wa-vs-wo` | JA | `trợ từ, động từ, tân ngữ, ngoại động từ, danh từ` | Tân ngữ trực tiếp của ngoại động từ cần trợ từ を | Đồ vật đi kèm sau từ chỉ việc làm cần chữ nối nhỏ を |
| `ja-no-order` | JA | `bổ ngữ, trợ từ, danh từ` | Trật tự bổ ngữ của trợ từ の ngược với tiếng Việt | Thứ tự chữ trước sau của chữ nối nhỏ の ngược với tiếng Việt |
| `ja-missing-polite` | JA | `thể lịch sự, tính từ, động từ` | Chú ý thể lịch sự です / ます trong giao tiếp chuẩn | Chú ý cách nói lễ phép です / ます trong giao tiếp chuẩn |
| `zh-bu-you` | ZH | `phủ định, động từ` | Phủ định của 有 (có) luôn là 没有, KHÔNG BAO GIỜ nói 不有 | Muốn nói "không" với 有 (có) luôn là 没有, KHÔNG BAO GIỜ nói 不有 |
| `zh-missing-hen` | ZH | `tính từ, vị ngữ` | Bẫy Việt→Trung: Trước tính từ làm vị ngữ thường phải có 很 (hěn) | Bẫy Việt→Trung: Trước từ tả (như 忙 bận, 好 khỏe) thường phải có 很 (hěn) |
| `zh-place-after-verb` | ZH | `động từ, chủ ngữ` | Trật tự câu ngược Việt→Trung: Địa điểm (在...) đặt TRƯỚC động từ | Trật tự câu ngược Việt→Trung: Địa điểm (在...) đặt TRƯỚC từ chỉ việc làm |
| `zh-bi-with-hen` | ZH | `tính từ` | Bẫy câu so sánh 比: Không dùng 很 / 非常 sau cấu trúc A 比 B | Bẫy câu so sánh 比: Không dùng 很 / 非常 sau cấu trúc A 比 B |
| `zh-missing-measure` | ZH | `lượng từ, danh từ, số từ` | Bẫy tiếng Trung: Giữa Số từ và Danh từ BẮT BUỘC có Lượng từ | Bẫy tiếng Trung: Giữa số đếm và tên đồ vật/người phải có chữ đếm ở giữa (như 个, 杯) |
| `zh-er-measure` | ZH | `lượng từ` | Phân biệt 二 (èr) và 两 (liǎng) | Phân biệt 二 (èr) và 两 (liǎng) |
| `zh-missing-de` | ZH | `trợ từ, định ngữ, danh từ, bổ nghĩa` | Thiếu trợ từ định ngữ/sở hữu 的 (de) | Thiếu chữ nối "của" 的 (de) |
| `zh-missing-ma` | ZH | `trợ từ, khẳng định` | Câu hỏi Có/Không tiếng Trung cần trợ từ 吗 (ma) ở cuối câu | Câu hỏi Có/Không tiếng Trung cần chữ nối nhỏ 吗 (ma) ở cuối câu |
| `zh-missing-le` | ZH | `trợ từ, động từ` | Thiếu trợ từ 了 (le) chỉ hành động đã hoàn thành / trạng thái thay đổi | Thiếu chữ nối nhỏ 了 (le) chỉ hành động đã hoàn thành / trạng thái thay đổi |
