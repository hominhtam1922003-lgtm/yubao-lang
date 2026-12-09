# BÁO CÁO TỔNG HỢP — YUBAO LANG
Thời điểm lập: 04:07, 09/12/2026 · Người lập: Gaia (điều phối & kiểm nội dung)
Bản kiểm: code main tải ngày 08/12/2026 · App đang chạy: yubao.online, bản v10.7

## 1. Đội hình và luật vận hành (chốt 09/12/2026)

- **Gaia — điều phối + kiểm nội dung:** kiểm đúng/sai về ngôn ngữ và sư phạm trên toàn bộ nội dung (âm thanh, câu hỏi, đáp án, cách chấm, hiển thị); giữ sổ lỗi có mã số + bằng chứng; nghiệm thu lại sau khi sửa, đạt mới đóng lỗi. Không sửa code.
- **Tab Anti Nghiên cứu:** tìm nội dung, cách học, cách dạy, dạng bài tập; chỉ ra đề xuất thiết kế, không code.
- **Tab Anti Kiểm đầu vào/đầu ra:** canh đường ống dữ liệu — đầu vào ghép đúng chỗ không, đầu ra người học nhận được có khớp đầu vào không, bản deploy có đúng bản đã kiểm không.
- **3 tab Anti sửa code:** tự chia việc theo vùng file, không giẫm nhau; một tab tích hợp và phát hành.
- **Luật đóng lỗi:** sửa lỗi nào phải kèm test tự động cho lỗi đó; không có bằng chứng kiểm lại thì lỗi còn nguyên trong sổ.

## 2. Hiện trạng app (số liệu dự án)

- 3 ngôn ngữ: Trung (HSK 1–4), Anh (A1–B2), Nhật (N5–N3).
- 3.989 mục từ vựng, 6.682 file âm thanh (theo hồ sơ build của Anti, qa:content đạt 0 lỗi).
- Quét tuân thủ store ngày 08/12/2026: CLEAR, 0 critical, 3 HIGH (lưu dữ liệu chưa mã hoá trong trình duyệt — chỉ đáng ngại nếu sau này bọc app lên store).

## 3. Lỗi đã xác nhận từ các đợt kiểm trước

Nguồn nội dung (`content/*.json` tiếng Trung) sạch gần tuyệt đối, nhưng tầng chạy có lỗi thật, quy về 5 cơ chế gốc:

1. **Dữ liệu Anh/Nhật nằm trong file code viết tay, chưa từng qua cổng kiểm** — cổng QA chỉ quét thư mục nội dung nên báo "sạch" trong khi lỗi nằm ngoài vùng quét. (P1)
2. **Bộ sinh bài tập bốc từ toàn bộ bể của stage** — người học bị thi từ chưa được dạy. (P1)
3. **Chấm điểm khớp chuỗi tuyệt đối** — trả lời đúng bằng cách diễn đạt khác vẫn bị chấm sai. (P1)
4. **Lỗi hiển thị phiên âm** — dữ liệu kana đúng nhưng hiện sai dòng; pinyin bị nối sai. (P2)
5. **Âm thanh TTS không có cổng đối chiếu nội dung** — đã phát hiện file mp3 đề thi thử HSK đọc ra chữ "字幕" thay vì nội dung đề. (P1)

Hai lỗi nặng user trực tiếp bắt được (P0):
- Lộ trình người mới: thi từ và ngữ pháp chưa dạy, pinyin mặc định tắt.
- Tường đăng nhập + 6 bước onboarding chắn trước khi được học bất cứ thứ gì.

## 4. Khiếm khuyết ghi nhận đêm 09/12/2026 (đang kiểm chứng)

1. **Thiếu hẳn module dạy đọc đúng thanh điệu:** tiếng Trung không có cơ chế nào chỉ người học đọc chính xác một câu ở mức âm tiết/thanh (ví dụ shi / shí / shǐ / shì). Đây là thiếu tính năng, không phải lỗi lẻ.
2. **Chất lượng giọng mẫu kém:** file âm thanh phát âm chung chung, giọng máy móc, hướng dẫn yếu — user phản ánh trực tiếp. Đang được lượng hoá bằng 3 phép đo: tốc độ đọc (âm tiết/giây), độ rõ thanh điệu qua đường cao độ F0, tỉ lệ ASR chép khớp câu gốc.
3. **Bật mic thu âm lỗi trên iPhone/iPad** — user báo 04:29, 09/12/2026. Nặng vì người học đích dùng iPhone và đây là điều kiện tiên quyết của module thanh điệu GĐ2–3 (thu âm + trích F0 trong trình duyệt). Đã giao vòng áp dụng thực tế: rà đường thu âm trong code (getUserMedia/MediaRecorder/AudioContext) đối chiếu ràng buộc iOS Safari, kết luận sửa gì + F0 trên iOS có khả thi không.

## 5. Các tuyến đang chạy tại thời điểm lập báo cáo

| Tuyến | Nội dung | Trạng thái |
|---|---|---|
| Kiểm âm thanh đợt 1 | Tồn kho + toàn vẹn 6.682 file; ASR đối chiếu câu gốc (ưu tiên toàn bộ đề thi thử); đo tốc độ đọc + độ rõ thanh điệu | **Đã xong** (chạy lại đạt) — kết quả ở mục 17. Lưu ý: số file thật là 8.463, không phải 6.682 như hồ sơ build |
| Nghiên cứu dạy thanh điệu | Cách các app lớn dạy thanh; quy tắc biến điệu; đề xuất module 3 giai đoạn | **Đã xong** — kết quả ở mục 7 |
| Nghiên cứu chuẩn âm thanh | Tiêu chí giọng mẫu; chọn giọng/engine cho Trung–Anh–Nhật kèm chi phí; kế hoạch làm lại âm thanh theo đợt + cổng kiểm | **Đã xong** — kết quả ở mục 8 |

Chỉ còn tuyến kiểm âm thanh đợt 1 (đang chạy lại) chưa về — mục 5 sẽ cập nhật khi tuyến trả về.

## 6. Việc tiếp theo

1. Nhận kết quả 3 tuyến trên → tổng hợp thành **sổ lỗi đợt 1** (mã số, mức độ, bằng chứng) để chuyển 3 tab Anti.
2. **Kiểm đợt 2:** rà từng câu hỏi trong ngân hàng bài tập (đáp án đúng/sai, đáp án nhiễu, từ chưa dạy) + kiểm chấm điểm giọng đọc ở 3 mức (đọc đúng / gần đúng / sai rõ).
3. Trình user duyệt các đề xuất thiết kế (module thanh điệu — mục 7; chuẩn âm thanh — mục 8; bot theo dõi lỗi — mục 9) trước khi giao Anti thực hiện.
4. Anti sửa theo sổ lỗi → Gaia kiểm lại từng mã → đóng lỗi hoặc trả lại.

## 7. Kết quả nghiên cứu dạy thanh điệu (xong 04:07, 09/12/2026)

Chi tiết đầy đủ: `tone-teaching-research.md` trong cùng thư mục.

**Cách dạy hiệu quả nhất theo bằng chứng:**
- Luyện tai trước luyện miệng bằng **nhiều giọng đọc** (HVPT): nhận diện thanh tăng 21% sau 2 tuần, giữ được sau 6 tháng. Cách hiện tại của app (nghe cả câu rồi bắt chước) là cách yếu nhất.
- Luyện theo **cặp thanh trên từ hai âm tiết**, không chỉ âm tiết rời; cặp thanh 2–3 là cặp nhầm nhiều nhất, cần mật độ bài cao nhất.
- **Đường cao độ (pitch contour)** là tín hiệu thị giác chính; tô màu theo thanh chỉ là phụ trợ — ghép hai tín hiệu thị giác cùng lúc không tốt hơn một (hiệu ứng dư thừa).
- Không app phổ thông nào chấm riêng thanh điệu theo từng âm tiết trong câu — khoảng trống Yubao Lang có thể chiếm. HelloChinese làm thanh tốt nhất nhóm phổ thông; mẫu phản hồi tốt nhất là TonePerfect (chấm từng âm tiết, tách điểm thanh/vần).

**Hai chốt kỹ thuật:**
- **Cấm dùng ASR để chấm thanh:** kiểm chứng 11/2026 trên 31.928 bản chép cho thấy khi đổi thanh một âm tiết, ASR vẫn chép ra từ định nói trong 41,9–64,6% trường hợp — mô hình ngôn ngữ tự sửa lỗi thanh. Thanh phải chấm từ **đường F0** chạy ngay trong trình duyệt (Web Audio API); contour mẫu trích offline một lần từ chính mp3 sẵn có.
- **Biến điệu:** pinyin hiển thị giữ thanh gốc theo chuẩn quốc tế （你好 = nǐ hǎo); lớp "đọc thật" (ní hǎo, bú shì, yí ge) chỉ hiện ở màn luyện nói; thanh kỳ vọng khi chấm phải là **thanh bề mặt** sau biến điệu （你好 chấm theo [2,3]; thanh 3 đứng trước thanh khác chấp nhận nửa thanh 3 đọc thấp).

**Module đề xuất 3 giai đoạn:**
- **GĐ1 (làm ngay bằng dữ liệu hiện có):** màn "bóc câu" tách từng âm tiết + pinyin + đường cong thanh tĩnh; nghe riêng từng âm tiết và nghe chậm giữ pitch; bài luyện tai nhận diện thanh, minimal pairs, tone pairs sinh tự động từ kho HSK 1–4 theo ma trận 4×4; thẻ 4 quy tắc biến điệu. *Điều kiện cứng: pinyin theo âm tiết và audio mẫu phải qua kiểm duyệt trước — mẫu sai thì dạy sai có hệ thống; app hiện chỉ có một giọng TTS nên hiệu quả luyện nhiều giọng bị giảm, cần bổ giọng ở tuyến chuẩn âm thanh.*
- **GĐ2 (so contour):** thu âm theo từ/câu ngắn, vẽ F0 người học chồng lên contour mẫu (chuẩn hoá semitone theo giọng từng người), chạm từng âm tiết để nghe mẫu và giọng mình nối tiếp; hệ thống phải chấp nhận trạng thái "không đo được" thay vì vẽ sai (tracker hay mất dấu ở thanh 3, nhảy octave, mic nhiễu).
- **GĐ3 (chấm tự động theo âm tiết):** phân loại rule-based trên đặc trưng F0 từng âm tiết, so với dãy thanh kỳ vọng đã áp biến điệu; phản hồi kiểu "âm tiết 2: bạn đọc thành thanh 2, đúng phải là thanh 3 đọc thấp"; luôn có trạng thái "chưa chắc chắn" + hồ sơ lỗi thanh cá nhân nối sang bài ôn. *Điều kiện mở: cần vài trăm bản thu người học Việt được chấm tay để hiệu chuẩn — chấm sai còn hại hơn không chấm.*

## 8. Kết quả nghiên cứu chuẩn âm thanh (xong 04:08, 09/12/2026)

Chi tiết đầy đủ: `audio-standard-research.md` trong cùng thư mục.

**Phát hiện quan trọng nhất: tiền không phải vấn đề.** Toàn bộ ~6.682 file chỉ khoảng 200–300 nghìn ký tự/lượt sinh; sinh đủ biến thể (thường + chậm + tách âm tiết), kể cả Azure nhân đôi ký tự CJK khi tính tiền, **làm lại toàn bộ thư viện bằng TTS cao cấp tốn dưới ~100 USD cho mọi phương án**. Cái app thiếu là chuẩn giọng + cổng kiểm, không phải ngân sách.

> **CẬP NHẬT 04:26, 09/12/2026 — user lệnh NGÂN SÁCH = 0 ĐỒNG:** mọi phương án trả phí đều bị gạch, kể cả Azure trả phí (~15–22 USD). Phương án âm thanh chuyển sang đường 0 đồng: dùng free tier (Azure F0 0,5M ký tự/tháng, Google Neural2 1M ký tự/tháng — cùng họ giọng neural, chia đợt sinh theo tháng) và/hoặc TTS mã nguồn mở chạy local (Kokoro); cổng kiểm 4 lớp giữ nguyên. Vòng áp dụng thực tế đang đánh giá lại theo ràng buộc này. Các đoạn chi phí trả phí bên dưới chỉ còn giá trị hồ sơ.

**Phương án khuyến nghị — dùng chung một nhà cung cấp Azure Neural TTS:**
- **Trung:** zh-CN-XiaoxiaoNeural (nữ, MOS 4.51 so với 4.54 của người thật, chính xác thanh điệu cao) + zh-CN-YunxiNeural (nam). Azure thắng nhờ SSML ép phát âm pinyin cho từ đa âm và xử lý biến điệu theo câu. OpenAI TTS bị loại cho tiếng Trung (lệch thanh Mandarin).
- **Anh:** en-US-Ava/JennyNeural + Andrew/GuyNeural (Jenny MOS 4.29 vs 4.33 người thật).
- **Nhật:** ja-JP-NanamiNeural + KeitaNeural — tiêu chí quyết định là có lexicon/tag ép cách đọc kanji. Google Chirp 3 HD giọng hay nhưng không nhận SSML nên không ép được cách đọc (chỉ dùng đối chứng); Google Neural2 là dự phòng, còn free tier 1 triệu ký tự/tháng.

**Các đường bị loại/hạ cấp:**
- **Edge TTS: loại khỏi bản thương mại** — endpoint không chính thức của Edge Read Aloud, điều khoản không cấp quyền thương mại, đã gãy hàng loạt khi Microsoft đổi token tháng 10/2026.
- **Thu người thật toàn bộ: không khả thi** — ~7.000–15.000 USD + hậu kỳ ~6.700 file lẻ, sửa nội dung là phải thu lại. Chỉ đề xuất thu người thật cho **bộ cờ đầu ~300–500 file tiếng Trung** (cặp thanh tối thiểu, mẫu biến điệu thanh 3, hội thoại cốt lõi HSK 1) ở đợt cuối, ước 500–1.500 USD.

**Chuẩn giọng mẫu (đã định lượng):** mỗi ngôn ngữ 1 cặp giọng cố định (nữ + nam); mỗi câu có bản thường (tốc độ bám chuẩn thi: HSK1 ~160 → HSK4 ~200 ký tự/phút; Anh A1 90–110 → B2 150–170 wpm; Nhật N5 ~240–280 → N3 ~370–400 mora/phút) + bản chậm 0,75–0,8× tổng hợp lại chứ không kéo giãn file; từ mới tiếng Trung thêm bản tách từng âm tiết; chuẩn hoá âm lượng/định dạng/metadata cho mọi file.

**Lộ trình làm lại:** Đợt 0 thí điểm 200 file HSK 1 chạy song song Azure vs Google để chốt giọng + ngưỡng kiểm → Đợt 1: Trung HSK 1–2 → Đợt 2: Trung HSK 3–4 → Đợt 3: Anh A1–B2 → Đợt 4: Nhật N5–N3 (phải xây từ điển ép cách đọc kanji trước) → Đợt 5 (tuỳ chọn): thu người thật bộ cờ đầu.

**Cổng kiểm 4 lớp bắt buộc trước khi file vào app** (thứ đã thiếu và là nguyên nhân lỗi lọt):
1. ASR chép lại đối chiếu câu gốc — từ đơn khớp 100%, câu CER ≤ 2% (chặn được kiểu lỗi đọc ra "字幕").
2. Kiểm thanh điệu tiếng Trung: đối chiếu chuỗi pinyin có dấu thanh từ bản chép ASR (khớp ≥ 98%) + điểm Azure Pronunciation Assessment — lưu ý Azure PA không có điểm thanh riêng cho zh-CN nên lớp đối chiếu pinyin là bắt buộc.
3. Đo tốc độ thực tế phải nằm trong dải cấp độ ±10%.
4. Toàn vẹn kỹ thuật + đúng ánh xạ file↔câu.
Cuối cùng: người bản ngữ nghe lại ngẫu nhiên 3–5% mỗi đợt và 100% file bị gắn cờ.

## 9. Thiết kế bot theo dõi lỗi người học (xong 04:14, 09/12/2026)

Chi tiết đầy đủ: `learner-tracking-design.md` trong cùng thư mục.

**Hiện trạng trong code (đã kiểm):** app chấm được đúng/sai nhưng *không nhớ gì sau mỗi câu* — sự kiện làm bài cập nhật θ IRT xong bị vứt (không lưu mã bài, không lưu đáp án đã chọn); `mistakeBank` chỉ đếm số lần sai theo từ tiếng Trung, không phân loại; chẩn đoán của SmartMistakeCoach hiện 1 lần rồi mất. Thiết kế bổ sung lớp ghi–phân loại–tổng hợp trên hạ tầng sẵn có, không thay IRT/FSRS.

**Điều kiện tiên quyết:** mỗi đáp án nhiễu phải mang **thẻ chẩn đoán** (`tone-only`, `initial-only`, `final-only`, `homophone`, `lookalike-char`, `same-topic`, `grammar-form`) — khi đó "chọn đáp án X" dịch thẳng thành "nhầm ở tầng Y", phân loại hoàn toàn bằng quy tắc, không cần AI đoán.

**Phân loại lỗi cốt lõi** — mã 4 tầng `ngôn ngữ.kỹ năng.nhóm.chi tiết`:
- **Trung:** ma trận nhầm thanh 4×4 có hướng (nghe và nói tách riêng) + biến điệu （一/不/thanh 3); cặp âm đầu (zh–ch, z–c, n–l); cặp vần (an–ang, in–ing); mặt chữ (đồng âm, gần hình — dùng dữ liệu `lookalikes` sẵn có, bộ thủ, nét); từ vựng; ngữ pháp theo từng điểm （的/在/是–很/比/把）.
- **Anh:** âm theo IPA (dài–ngắn, /θ/, bỏ âm cuối — lỗi đặc trưng người Việt, trọng âm), chính tả homophone, collocation, thì/mạo từ/giới từ.
- **Nhật:** kana (giống hình, trường âm, âm ngắt, âm đục), cách đọc on/kun, trợ từ （は/が, に/へ), thể ngữ pháp, lượng từ.
- **Luật phân biệt then chốt:** sai bài nghe nhưng đúng bài đọc cùng mục = lỗi *nghe*; sai cả hai = *chưa nhớ*; đúng trắc nghiệm nhưng sai khi gõ = *chưa sản xuất được*. Sai vì chưa dạy (`untaught`) **không bao giờ** tính là lỗi người học — nó là chỉ số đo lỗi của lộ trình/bộ sinh bài. "Điểm yếu thật" cần ≥3 lần sai cùng mã, qua ≥2 buổi, tỉ lệ ≥40% (hoặc tái sai sau khi đã từng đúng).

**Bảng sau buổi học:** dòng tổng (thời gian, số câu, tỉ lệ đúng) · tối đa **3 điểm vấp**, mỗi điểm kèm ví dụ thật của chính người học (câu đã sai, họ chọn gì, đáp án đúng, 1 câu giải thích không thuật ngữ — sinh bằng mẫu câu theo mã lỗi, không AI viết tự do) · mục "Đã tiến bộ" · **danh sách ôn tự sinh từ lỗi của buổi** (Ôn ngay → FSRS + drill đích danh theo mã lỗi) · tối đa 2 lưu ý hành vi (vd trả lời quá nhanh ở bài nghe). Hồ sơ điểm yếu dài hạn có 4 trạng thái theo tiêu chí số: mới / dai dẳng / đang đỡ / đã khắc phục.

**Góc nhìn nội dung (cho tuyến kiểm nội dung):** so tỉ lệ sai quan sát với kỳ vọng IRT theo từng mục; cờ đỏ khi vượt ý nghĩa thống kê (p<0,01, ≥30 lượt làm, ≥10 người học); phân rã theo đáp án nhiễu/mã lỗi để phân biệt "người học yếu" với "câu hỏi/audio/bài dạy hỏng". Mục đang bị cờ đỏ thì lỗi của người học tại đó bị treo trọng số (không đổ lỗi cho người học).

**Tích hợp:** sự kiện ghi kèm dự đoán IRT trước khi làm; lỗi mức mục → thẻ FSRS chấm Again; lỗi mức kỹ năng con → gói drill đích danh. Hồ sơ lỗi thanh của module thanh điệu là một lát cắt của cùng hồ sơ này, ghi cùng schema (sự kiện F0 theo âm tiết, thanh bề mặt sau biến điệu). **Cấm suy kết luận thanh điệu từ ASR ở mọi giai đoạn.**

**Lưu trữ/riêng tư (khuyến nghị):** local làm nền + đồng bộ tài khoản opt-in + tổng hợp ẩn danh opt-in riêng (ngưỡng ≥10 người/mục, không gửi đáp án gõ nguyên văn). Lưu ý: chỉ local thì góc nhìn nội dung tập thể không làm được.

**Lộ trình:** GĐ1 — thẻ nhiễu + nhật ký sự kiện + phân loại (Trung sâu, Anh/Nhật cơ bản) + bảng buổi học v1 + drill đích danh; GĐ2 — hồ sơ dài hạn đầy đủ, đồng bộ/tổng hợp ẩn danh, báo cáo bất thường nội dung; GĐ3 — đón sự kiện nói từ module F0 khi sẵn sàng + tập hiệu chuẩn giọng người Việt.

**6 quyết định cần user chốt:** (1) GĐ1 ưu tiên Trung sâu hay đều cả 3 ngôn ngữ; (2) có bật đồng bộ + tổng hợp ẩn danh không (quyết định này quyết định luôn việc có phát hiện được nội dung hỏng hay không); (3) trần hiển thị 3 điểm yếu/bảng có giữ không; (4) GĐ1 có ghi sự kiện nói qua ASR kèm cờ tin cậy thấp không; (5) sự kiện thô giữ 90 ngày rồi gộp hay giữ vô hạn; (6) báo cáo nội dung dạng file định kỳ là đủ hay cần màn quản trị riêng.

## 10. Nghiên cứu tổng hợp sâu — 12 câu hỏi "làm thế nào?" (xong 04:18, 09/12/2026)

Chi tiết đầy đủ: `deep-research-synthesis.md` (+ 4 phần gốc deep-part-A/B/C/D.md) trong cùng thư mục.

**Phát hiện lớn nhất:**
1. **"Vấn đề sư phạm" lớn nhất của app thực ra là vấn đề kiến trúc dữ liệu:** không có đồ thị tiên quyết thì bộ sinh bài thi cả cái chưa dạy (P0), và dữ liệu nhiễu đó đang làm hỏng hiệu chuẩn IRT/FSRS. Thứ tự sửa bắt buộc: **lộ trình → khởi đầu → lịch ôn**, không làm ngược.
2. **Khoa học học tập hội tụ về rất ít kỹ thuật thật sự mạnh:** retrieval practice + giãn cách là 2 kỹ thuật duy nhất đạt "high utility" (Dunlosky 2013); dạy ngữ pháp tường minh thắng học ngầm ~2:1 (Norris & Ortega 2000); sửa lỗi bằng gợi mở tự sửa đạt uptake 78–100% so với 31% của nói-lại-đáp-án (Lyster & Ranta 1997, SSLA 19(1)); nghe chỉ tiến bộ bằng dictation chẩn đoán lỗi giải mã — "nghe + trắc nghiệm" là kiểm tra chứ không phải luyện (Field 2008).
3. **Hai cơ chế phổ biến của app học ngôn ngữ là phản sư phạm:** cơ chế phạt (kiểu Hearts) phạt đúng hành vi thử–sai mà việc học cần; điểm % phát âm/điểm tiến bộ gộp là *ảo giác tiến bộ* (Koriat & Bjork 2005).
4. **Streak có mặt trái đã qua peer-review:** gãy streak làm engagement rơi xuống dưới mức không có streak (Silverman & Barasch 2023); lỡ 1 ngày không hại hình thành thói quen (Lally 2010). Số liệu tích cực về streak đều là công ty tự công bố.
5. **Lợi thế cạnh tranh thật của Yubao Lang là địa phương hoá cho người Việt** — bản đồ lỗi L1 cụ thể (13 điểm Việt→Trung gồm giả bạn bè Hán-Việt như 方便 ≠ phương tiện; âm cuối là lỗi số 1 của Việt→Anh; âm dài/促音 của Việt→Nhật) mà Duolingo toàn cầu không làm.
6. **Liêm chính bằng chứng:** số liệu lan truyền "retention 12%→55% nhờ trì hoãn signup" không truy được nguồn gốc — đã gắn cờ, không dùng ra quyết định. Quy tắc 85% chỉ là heuristic mô hình tính toán, không phải RCT trên người.

**Top 10 quyết định thiết kế (xếp theo tác động):**
1. Chương trình = đồ thị tiên quyết (DAG) + bộ sinh bài chỉ lấy mẫu trong `taught_set` của từng người; chỉ số phát hành leakage = 0 (P0) — validator CI quét toàn bộ không gian sinh + lọc cứng runtime.
2. Guest mode mặc định — "học trước, xin tài khoản sau", vào bài đầu < 60 giây (P0); onboarding ≤2 màn hình bỏ qua được; đăng nhập chỉ để gắn tiến độ sau Bài 1.
3. Pipeline kiểm định nội dung 5 cổng G0–G4 + phân tích item hằng tuần (P0); AI chỉ soạn nháp, item có độ phân biệt âm = loại ngay.
4. Sửa lỗi prompt-first 3 nấc, bắt buộc tự sửa mới xong item, **cấm tuyệt đối cơ chế phạt** (P0).
5. FSRS là lịch ôn duy nhất; mọi phiên đều là retrieval; tỉ lệ đúng-lần-đầu mục tiêu 75–85%, dưới 70% tự động dạy lại (P0/P1).
6. Từ vựng sâu: thẻ từ 5 lớp + cổng chặn câu ví dụ chứa >5% từ ngoài stage (P0); chữ Hán/kanji học theo component, nhận diện:viết tay 3:1.
7. Ngữ pháp: mẫu 5 bước tường minh ngắn (thẻ ≤120 từ tiếng Việt) + phải tự tạo câu mới qua được bài (P0); mỗi điểm kèm 1 "bẫy người Việt".
8. Một vòng nghe chuẩn cho mọi bài: nghe mù → dictation → transcript mở muộn tô chỗ chép sai → nghe lại tốc độ thường (P0).
9. Luyện nói = shadowing + ghi âm chồng lên mẫu; **cấm hiển thị điểm % phát âm giả** (P0); module đích danh "Giữ âm cuối" (Anh) và "Độ dài là nghĩa" (Nhật).
10. Hệ thẻ lỗi L1 người Việt cho cả 3 ngôn ngữ + giữ chân trung thực + tiến bộ 3 lớp (P0): thay streak cứng bằng nhịp tuần tự chọn + sửa miễn phí; tiến bộ tách *đã học qua / đã kiểm chứng / can-do đã mở khoá*, cấm gộp 1 số.

**Thứ tự triển khai khuyến nghị:** 1 → 2 → 3 (nền dữ liệu, cửa vào, cổng nội dung) → 4 → 5 (vòng lặp học hằng ngày) → 6 → 7 (độ sâu nội dung) → 8 → 9 (nghe/nói) → 10 làm song song từ sớm vì thẻ L1 phải kịp cài vào nội dung khi qua cổng kiểm định.

## 11. Kiểm chứng vòng 1 các báo cáo nghiên cứu (xong 04:24, 09/12/2026)

Chi tiết đầy đủ: `verification-round1.md` trong cùng thư mục.

- Đã kiểm **~28 khẳng định trọng yếu: 27 đúng, 1 sai (2 con số)**, cộng 6 con số phụ không truy được/chưa kiểm được.
- **Khẳng định sai duy nhất — Kornell & Bjork 2008** (trong deep-research-synthesis): báo cáo ghi điểm kiểm tra interleaved 78% vs blocked 50% và "85% người học tin blocked hơn". Số đúng: điểm kiểm tra ~61% vs ~35% (Exp 1a; Exp 1b 59% vs 36%); 78% là tỉ lệ người làm tốt hơn ở điều kiện interleaved và tỉ lệ đánh giá blocked "tốt bằng hoặc hơn". **Đã sửa tại chỗ trong deep-research-synthesis.md, deep-part-A.md và mục 10 của báo cáo này.** Quyết định #5 (interleaving) **không đổi hướng** vì Rohrer & Taylor 2007, Rohrer et al. 2014 và meta Donoghue & Hattie đều đã kiểm đúng và đỡ độc lập.
- **Các khẳng định gánh quyết định đắt nhất đều đúng:** TingYin (ASR tự sửa thanh 41,9–64,6% trong câu — mở trực tiếp trang gốc đối chiếu từng số) → quyết định cấm ASR chấm thanh đứng vững; Wang 1999 HVPT (+21%, giữ sau 6 tháng; lưu ý mẫu nhỏ n=8); Li 2016; Azure TTS (giá ~$15/1M ký tự, CJK ×2, MOS Xiaoxiao 4,51 / Jenny 4,29) — **tính lại chi phí làm lại toàn bộ audio: ~$15–22 kịch bản xấu + ~$6 ASR kiểm → "dưới 100 USD" đúng với dư địa lớn**; Edge TTS gãy vì đổi token Sec-MS-GEC tháng 10/2026 + không quyền thương mại; Chirp 3 HD không nhận SSML; Dunlosky 2013; Norris & Ortega (1,13 vs 0,54); Silverman & Barasch 2023; Lally 2010.
- **Hạ cấp diễn đạt (đã ghi vào file kiểm chứng):** số "+20% DAU nhờ trì hoãn signup" của Duolingo là số công ty tự báo cáo dạng giai thoại (quyết định #2 vẫn đứng nhờ căn cứ khác); tốc độ nghe HSK theo cấp chỉ có một nguồn tự đo → giữ dạng dải khi đặt mục tiêu tốc độ TTS; "FSRS ít hơn 20–30% lượt ôn" và "Cepeda 2008 +64%" chưa có kiểm chứng độc lập; Lyster & Ranta đúng số uptake, sai tập san (SSLA 19(1)) — đã sửa ở mục 10.
- **Kết luận: không quyết định thiết kế nào phải đổi hướng sau vòng kiểm chứng 1.**

## 12. Vòng áp dụng thực tế — đối chiếu code thật (xong 04:32, 09/12/2026)

Chi tiết đầy đủ: `applicability-round1.md` trong cùng thư mục (Phần 0 sự thật nền · Phần 1 đối chiếu từng hạng mục · Âm thanh 0 đồng · Lỗi mic iOS · Phần 2 thứ tự triển khai).

### 12.1 Lỗi mic iOS/iPadOS — đã tìm ra nguyên nhân trong code

Đường thu âm chỉ có một service `src/services/recorder.ts` (dùng ở DuoLessonScreen và LangLessonScreen). Đường chính = Web Audio PCM WAV qua **ScriptProcessorNode**; dự phòng = MediaRecorder; chấm điểm riêng bằng `webkitSpeechRecognition`. Code đã có nhiều xử lý iOS nhưng còn **6 điểm gãy**:
1. **ScriptProcessorNode là đường chính** — node đã deprecated, mắt xích yếu nhất trên WebKit: buffer thu về toàn 0 thì `stop()` trả `empty-or-silent` và người học bị báo *"micro có thể đang bị tắt tiếng hoặc bạn bấm Dừng quá sớm"* — đổ lỗi cho người dùng trong khi lỗi ở pipeline. Ứng viên số 1 cho phản ánh của user.
2. **Trạng thái AudioContext `interrupted` (chỉ iOS có) không được xử lý** — code chỉ check `suspended`; khi `interrupted`, cổng PCM đóng → rơi xuống MediaRecorder (có từ iOS 14.5 — *đính chính kiểm chứng vòng 2: bản trước ghi iOS < 17 không có MediaRecorder là SAI*) → vẫn có ca fail với `lastError = null` → thông báo mặc định vô định, không đường thoát.
3. **MediaRecorder trên iOS xuất `audio/mp4` AAC, không phải webm** (có từ iOS 14.5 — *đính chính vòng 2*) — rủi ro nằm ở các bước phát lại/đóng gói/chấm khi xử lý file mp4, nhẹ hơn bức tranh "mất toàn bộ đường dự phòng" đã trình trước đó.
4. **App để `display: standalone`** — chế độ cài màn hình chính là đường rủi ro cao nhất cho getUserMedia trên iOS; nghiệm thu phải chạy cả tab Safari lẫn standalone trên máy thật.
5. **Chấm ASR phụ thuộc Siri & Dictation của máy** — tắt Dictation là chết lặng, cần mạng; mọi trình duyệt iOS đều WebKit nên đổi trình duyệt không cứu được.
6. **Không có level meter** — mic chết chỉ phát hiện sau khi bấm Dừng, mất trọn một lượt thu.

**Kết luận sửa:** AudioWorklet lên làm đường PCM chính + kiểm tra lặng sớm sau 300–500ms để tự chuyển đường ngay trong phiên thu (worklet → ScriptProcessor → MediaRecorder); xử lý `interrupted` như `suspended`, mọi nhánh fail phải có mã lỗi; level meter trực tiếp (dùng lại cho màn contour GĐ2); thông báo lỗi đúng bệnh; nghiệm thu bắt buộc trên iPhone thật iOS 16 + iOS 17/18 × {tab Safari, standalone}; dự phòng cuối là hạ cấp mềm "nghe mẫu + tự đọc + tự xác nhận" (nút đã có sẵn).

**Module F0 GĐ2–3 trên iOS: KHẢ THI, không cần đường khác** — recorder đã gom sẵn mẫu PCM Float32 thô trong bộ nhớ, YIN/pitchy (JS thuần) chạy thẳng trên mảng mẫu đó; điều kiện tiên quyết duy nhất là sửa xong mic.

### 12.2 Âm thanh 0 đồng — đã chốt đường đi bằng số đo thật

Đo từ repo: ZH cần 36.560 ký tự thật (đủ biến thể thường + chậm + tách âm tiết = 75.502); EN 118.927 (×2 biến thể = 237.854); JA 45.352 (≈90.704 hai biến thể).
- **Azure F0 = đường chính cho ZH:** free 0,5M ký tự neural/tháng; XiaoxiaoNeural là giọng Neural tiêu chuẩn → nằm trong F0. Chữ Hán tính ×2 khi trừ quota → toàn bộ ZH ≈ 151.000 ký tự tính tiền (≈227.000 kể cả biên sinh lại ×1,5) — **gọn trong 1 tháng**. **Có chặn cứng thật:** F0 vượt quota thì từ chối request, không tự tính tiền; tốn tiền chỉ khi có người chủ động nâng S0 → luật vận hành: không bao giờ nâng. Đánh đổi: đăng ký cần thẻ xác minh danh tính (thủ tục, không phải chi phí); giới hạn 20 giao dịch/60s, không batch → sinh chậm, phải throttle.
- **Google Neural2 = đường chính cho JA, phụ cho EN:** free 1M ký tự/tháng, tính ×1 → JA chỉ tốn 9–16% quota. **Không có chặn cứng sẵn:** phải bật billing mới gọi được, vượt hạn mức tự tính tiền → **bắt buộc có bộ đếm ký tự phía client theo đợt + budget alert trước khi chạy** (*đính chính vòng 2: Google không có metric ký tự/ngày — "daily quota cap" như ghi trước đó là cơ chế không tồn tại*). Google không có lexicon ép cách đọc kanji như Azure → JA phải qua cổng kiểm reading chặt hơn.
- **Kokoro local: chỉ làm phụ** — chính bảng VOICES.md của Kokoro chấm **cả 8 giọng Mandarin hạng D** (thấp nhất), giọng Nhật hạng C; dùng làm giọng mẫu ZH là tái phạm đúng lỗi "chung chung, máy móc" user phàn nàn. Vai trò đúng: chạy thử pipeline/QC không tốn quota, ứng viên cho EN (giọng Anh hạng A), dự phòng khẩn cấp. **Piper bị loại** (G2P zh yếu + giọng ja CC BY-NC-SA cấm thương mại).
- **Lịch 0 đồng:** Tháng 1 — thí điểm 200 file HSK 1 song song Azure F0 + Google (A/B, ~1% quota), rồi sinh toàn bộ ZH trên F0; Tháng 2 — EN + JA. **Xong 3 ngôn ngữ trong ~2 tháng lịch, 0 đồng**; đánh đổi duy nhất là thời gian chờ quota + tốc độ sinh — chất lượng giọng không đổi vì dùng đúng cùng giọng neural. Thí điểm chốt: Azure F0 (chính) + Google Neural2 (đối chứng); Kokoro sinh cùng 200 file làm mốc đo thứ ba, không dùng làm giọng mẫu ZH.

### 12.3 Đối chiếu Top 10 + bot với code thật

**Làm được ngay:** QĐ1 (chương trình đã tuyến tính hoàn toàn → DAG suy tự động; rò rỉ gốc đã xác định: distractor pool = toàn bộ stage tại DuoLessonScreen.ts:209; quan hệ chẩn đoán được `pickSmartDistractors` tính rồi vứt — đo thật 100% từ đích có ≥3 ứng viên nhiễu mang quan hệ chẩn đoán); QĐ2 (rào duy nhất là onboarding 7 màn — guest đã là mặc định); QĐ3 phần G1 (hàm cổng đã có trong content-qa-gates.mjs nhưng chưa cắm vào CI audit); QĐ4 (hearts + hồi tim bằng gem tồn tại thật, gỡ được ngay); QĐ9 phần gỡ điểm %; Bot GĐ1 (mọi dữ kiện sự kiện chảy qua đúng 2 điểm cắm DuoLessonScreen.ts:461 / LangLessonScreen.ts:381 nhưng `recordBrainAttempt` vứt hết, chỉ nhận {lang, kind, ok}); thanh điệu GĐ1 bản rút gọn (PinyinLab/tone-pair/detectAllTones đã có nền).

**Kẹt rõ nguyên nhân:** QĐ5 re-optimize FSRS kẹt vì chưa có review log; QĐ6 đo thật **26% câu ví dụ ZH chứa >5% từ của stage sau** (412/1.585 câu), partOfSpeech/usageNoteVi mới phủ 17%; QĐ7 GrammarSpotlight phủ ~25% topic; QĐ8 phần Radio đang phát bằng Web Speech TTS, thiếu file mp3; QĐ10 kẹt backfill Hán-Việt cho 1.315 từ ZH (hiện 0%, trong khi JA đã 79%).

**Thứ tự triển khai thực tế (đã đối chiếu code):** (1) QĐ1 + Bot GĐ1 một lượt (chung điểm cắm) → (2) cửa vào + gỡ phạt + sửa mic iOS (QĐ2 + QĐ4 + gỡ % + mic — mic là tiền đề mọi tính năng nói nên xếp sớm) → (3) cổng nội dung QĐ3 + backfill theo stage → (4) audio 0 đồng theo lịch 2 tháng → (5) độ sâu: QĐ5 hợp nhất ôn, QĐ7, QĐ8, QĐ10; thanh GĐ2 sau khi mic đạt nghiệm thu iPhone thật; GĐ3 khi có tập hiệu chuẩn.

**Ba đính chính so với nghiên cứu gốc:** (1) QĐ1 không cần thiết kế DAG từ đầu — việc thật là validator + lọc runtime; (2) âm thanh không cần chọn giọng mới cũng không cần tiền — **giọng hiện tại đã là XiaoxiaoNeural nhưng đi qua kênh Edge không chính thức**; việc thật là chuyển kênh free tier chính thức + SSML + biến thể + cổng kiểm; (3) QĐ9 không cần xây bộ chấm mới — speechScore đã có căn chỉnh ký tự; việc thật là gỡ lớp % và bỏ suy luận thanh từ ASR sau khi sửa mic.

## 13. Bản đồ lỗi toàn diện (xong 04:36, 09/12/2026)

Chi tiết đầy đủ: `failure-mode-atlas.md` (+ 5 phần gốc trong `atlas-parts/`) — **129 mục** (~125 phân biệt; vài mục là cùng một gốc nhìn từ 3 mảng), mỗi mục đủ 9 trường: mô tả · nguyên nhân gốc · khả năng xảy ra có căn cứ · mức hại · phát hiện sớm · phòng ngừa · xử lý khi đã xảy ra · câu hỏi "làm thế nào...?" · trạng thái. Phân bố: Học thuật 25 · Dữ liệu & Đồng bộ 15 · Nền tảng/Trình duyệt 14 · Âm thanh 14 · Triển khai & Vận hành 13 · Tài khoản 12 · Hiệu năng 12 · Hành vi 12 · Bảo mật 12. **17 mục đã xảy ra thật** với app này.

**Top 10 nguy hiểm nhất (khả năng × mức hại):**
1. **Safari tự xoá dữ liệu lưu trữ sau 7 ngày không tương tác** (cơ chế ITP của WebKit, đã kiểm chứng — *sắc thái vòng 2: đồng hồ chỉ cháy vào ngày người học có dùng Safari; nhóm rủi ro thật là người dùng tab Safari, còn app đã cài ra màn hình chính được WebKit miễn trừ theo thiết kế; chạm/gõ là reset bộ đếm*) — mất tiến độ FSRS nhiều tháng, không khôi phục được vì không có bản sao server. **Rủi ro số 1 của kiến trúc "chỉ local"**; thuốc rẻ và trúng đúng nhóm rủi ro là thúc người học cài ra màn hình chính + có bản sao tiến độ ngoài máy. Nó cũng nâng quyết định "có đồng bộ tài khoản không" của bot theo dõi lỗi (mục 9, quyết định 2) từ chuyện phân tích lên thành chuyện chống mất trắng tiến độ.
2. **IRT/FSRS hiệu chuẩn lệch vì dữ liệu nhiễu** — hệ thống tính lỗi của đề/bộ chấm thành lỗi người học rồi tự củng cố, khuếch đại mọi lỗi khác thành lộ trình sai kéo dài, vô hình.
3. **Thi từ/ngữ pháp chưa dạy** (ĐÃ XẢY RA, P0) — nguồn nhiễm dữ liệu lớn nhất, phá niềm tin ngay buổi đầu.
4. **Audio TTS đọc sai nội dung ở quy mô hàng nghìn file** (ĐÃ XẢY RA) — người học không tự phát hiện được mẫu sai; chưa có cổng ASR-ngược nên không có cơ sở nói chỉ 1 file sai trong 6.682 file.
5. **Mic chết trên iOS/iPadOS** (ĐÃ XẢY RA) — sập mảng luyện nói trên nền tảng chính; 5 lớp nguyên nhân WebKit chồng nhau.
6. **Deploy nhầm bản cũ nhiều ngày + không giám sát** (ĐÃ XẢY RA) — mọi "đã sửa/đã giao" thành giả trong suốt cửa sổ sự cố.
7. **Dữ liệu học chưa mã hoá trong trình duyệt** (ĐÃ XẢY RA, 3 HIGH) — máy dùng chung thì ai cầm máy cũng đọc được dữ liệu học của trẻ.
8. **Rollback mù khi bản mới gãy dữ liệu** — lùi code không cứu được dữ liệu đã di trú một chiều.
9. **Học khách lâu ngày rồi đăng ký thì mất dữ liệu khách** — đánh đúng khoảnh khắc chuyển đổi quan trọng nhất.
10. **Backend miễn phí bị xoá/hết quota** (ĐÃ XẢY RA với Firebase) — sự cố local + server gặp nhau là mất trắng.

Ngoài Top 10 nhưng ưu tiên ngang hàng: **SEC-03** — bản thu giọng trẻ em chưa có chính sách vòng đời (giọng là dữ liệu định danh không đổi được); **BEH-09** — nội dung không phù hợp độ tuổi lẫn vào kho trẻ em.

**17 lỗi đã xảy ra thật:** Học thuật 7 (thi từ chưa dạy · chấm khớp chuỗi oan · hiển thị phiên âm sai · audio đọc sai "字幕" · nội dung Anh/Nhật ngoài cổng QA · giọng mẫu chung chung/máy móc · thiếu module thanh điệu) · Vận hành 4 (deploy nhầm bản cũ · service worker giữ bản cũ · QA quét sai tầng báo sạch giả · không giám sát) · Bảo mật 2 (dữ liệu chưa mã hoá · Firebase key hardcode trong repo công khai) · PLAT-01 mic iOS · AUD-01 ánh xạ/đọc sai audio · BEH-01 tường đăng nhập + onboarding · DATA-13 Firebase bị xoá sạch.

112 mục còn lại là nguy cơ lý thuyết, nhiều cơ chế đã kiểm chứng trên tài liệu WebKit/Apple/MDN (ITP 7 ngày, jetsam giết tab iOS, MediaRecorder iOS chỉ MP4/AAC, WKWebView của Zalo/Facebook chặn mic, GitHub Pages khoá Cache-Control max-age=600) — chỉ chưa ghi nhận ca cụ thể trên người dùng thật của app.

## 14. Làn sóng nghiên cứu 2 (mở 04:57, 09/12/2026 theo lệnh user "dùng mọi nguồn lực")

- **Kiểm nội dung đợt 2** (ĐÃ XONG — kết quả ở mục 16): rà toàn bộ ngân hàng câu hỏi 3 ngôn ngữ — rò rỉ lộ trình toàn diện trên không gian sinh bài, đáp án đúng có thật đúng không (kiểm chéo từ điển/danh sách chính thức), đáp án nhiễu đa đáp án/quá dễ, hiển thị phiên âm toàn bộ, bao phủ chương trình so với HSK/CEFR/JLPT chính thức, dạng bài và cách chấm. Đầu ra: phase2.md.
- **Kiểm chứng vòng 2** (đang chạy): kiểm các khẳng định kỹ thuật gánh quyết định trong failure-mode-atlas + applicability-round1 — trọng tâm là sắc thái đúng của cơ chế ITP 7 ngày (có áp cho app cài màn hình chính không), MediaRecorder iOS 17, chặn cứng Azure F0, daily quota cap của Google, chấm hạng giọng Kokoro. Đầu ra: verification-round2.md.
- **Gói thí điểm giọng 0 đồng** (ĐÃ XONG): danh sách 200 file HSK 1 đại diện (đủ tầng: phủ thanh & cặp nhầm, từ đa âm có ca TEST ép pinyin hai chiều, biến điệu thanh 3 và 一/不 đủ 5 trường hợp, hội thoại 3 vai giọng) + SSML 6 mẫu + cổng kiểm 5 lớp + phiếu chấm A/B có quy tắc chốt định trước + kế hoạch sinh theo quota tháng + checklist đăng ký free tier 14 bước cho user làm tay (~15–20 phút). Thí điểm chỉ tốn ~0,6% quota Azure F0. *Đã sửa 1 điểm sai trong gói theo kiểm chứng vòng 2: bước Google "đặt daily quota cap" là cơ chế không tồn tại — phanh thật là bộ đếm ký tự phía client trong runner + budget alert.* Chi tiết: pilot-package.md (+ manifest work/pilot200.json).
- Khi làn sóng này về cùng kết quả kiểm âm thanh đợt 1, toàn bộ sẽ hợp nhất thành **Sổ lỗi đợt 1** (mã hoá đầy đủ, kèm đặc tả sửa) để chuyển Anti. — *Cập nhật 05:15: ĐÃ HỢP NHẤT XONG — xem mục 18.*

## 15. Kiểm chứng vòng 2 — atlas + applicability (xong 05:01, 09/12/2026)

Chi tiết đầy đủ: `verification-round2.md` trong cùng thư mục. **15 nhóm khẳng định: 9 đúng, 4 đúng một phần, 2 sai.**

**Hai khẳng định SAI (đã sửa tại chỗ trong applicability-round1.md và mục 12 của báo cáo này):**
1. **MediaRecorder "chỉ có từ iOS 17.0" — SAI.** Sự thật: có từ Safari desktop 14.1 và **iOS 14.5 (ổn định)**. Lập luận "iOS ≤ 16 mất toàn bộ đường dự phòng" bị bác; bức tranh lỗi mic thật ra *nhẹ hơn* đã trình. Hai gãy gốc (ScriptProcessor trả bản thu lặng; trạng thái `interrupted` không được xử lý) và kết luận sửa (AudioWorklet + kiểm tra lặng sớm) **không đổi**.
2. **Google "đặt daily quota cap làm chặn cứng" — SAI về cơ chế.** Google chỉ có metric request/phút, **không tồn tại metric ký tự/ngày**. Chặn cứng thật cho đường JA/EN: **bộ đếm ký tự phía client theo đợt + budget alert**. Văn bản cũ tạo cảm giác an toàn giả — đã sửa ở mọi chỗ liên quan. Phần còn lại của khẳng định Google (phải bật billing, vượt free tự tính tiền $16/1M) là ĐÚNG.

**Đúng một phần — rủi ro ITP (mục 13, top 1):** cơ chế đúng nguyên văn WebKit nhưng headline thiếu 3 sắc thái: đồng hồ 7 ngày chỉ cháy vào ngày có dùng Safari; nhóm rủi ro thật chỉ là người dùng tab Safari (app cài Home Screen được miễn trừ theo thiết kế); chạm/gõ reset bộ đếm. Kết luận chiến lược không đổi — và thúc cài Home Screen thành thuốc rẻ trúng đúng nhóm rủi ro. Các mục một phần khác: WKWebView mic (quyền do app chủ quyết từ iOS 14.3, kết luận vận hành vẫn đúng); số jetsam "~200–450MB" là đo nghiệm cộng đồng, Apple không công bố; persist() trên Safari cấp theo heuristic.

**Đều ĐÚNG:** Azure F0 cả 3 ý (vượt quota bị 429 từ chối, không tự tính tiền — Microsoft Q&A chính thức; XiaoxiaoNeural thuộc F0; 20 giao dịch/60 giây) — *lưu ý thêm: quyền thương mại đầu ra của F0 không được Microsoft cam kết tường minh như S0, đây là điểm cần cân nhắc khi dùng giọng F0 cho bản phát hành chính thức*; Kokoro VOICES.md (8 giọng Mandarin hạng D, Nhật C+/C/C−, af_heart A); GitHub Pages max-age=600; ScriptProcessor deprecated; AudioWorklet có từ iOS 14.5.

**Kết luận: không kết luận lớn nào phải đảo ngược** — thứ tự ưu tiên sửa, đường audio 0 đồng Azure F0 + Google Neural2, và việc loại Kokoro khỏi giọng mẫu tiếng Trung đều đứng vững sau 2 vòng kiểm chứng.

## 16. Kiểm nội dung đợt 2 — ngân hàng câu hỏi (xong 05:07, 09/12/2026)

Chi tiết đầy đủ: `phase2.md` (+ các tuyến trong `work2/`: zh-leakage.md, enja-leakage.md, answers-distractors.md, pronunciation-coverage.md, exercise-scoring.md và 2 CSV mục nặng nhất).

**Rò rỉ lộ trình toàn diện:**
- **ZH câu ví dụ: 30,4% tổng (482/1.585 câu)** — Stage 1: 44,8%, Stage 2: 48,9%, Stage 3: 16,4% (số đo là mức tối thiểu). Bài đọc: 26,2% đoạn rò rỉ, Stage 2 là điểm nóng (72,2% đoạn, 38,9% đoạn nặng). Trường `knownPercent` tự khai lệch trung bình 3,6 điểm %, tối đa 11 — là số ước lượng, không tính từ dữ liệu.
- **EN ví dụ chính:** S1 35,0% · S2 37,6% · S3 18,1% (sàn cứng sau loại nhiễu thành ngữ: 8,6/9,6/1,4%); thêm 43–51% token nội dung nằm ngoài từ điển app (chữ của template). **JA:** S1 21,2% · S2 14,7% · S3 7,1% — cộng hiệu ứng template: câu ví dụ #2 của mọi mục JA chứa 会話 (từ N3) tiêm vào 1.022 lượt.
- **Pool đáp án nhiễu: cả 2 engine đều KHÔNG lọc "đã dạy"** — ZH pool = toàn bộ stage; EN/JA chỉ ưu tiên mềm, có fallback về toàn khoá + 3 đường phụ (FSRS, ôn lỗi, hồi tim) rút nhiễu từ cả 4 stage. Nguyên nhân gốc phía ZH một phần là **hư từ cơ bản bị xếp stage quá cao** （常常 xếp S4 nhưng dùng từ S1; 把/美 xếp S3) — sửa phân stage dữ liệu, không phải viết lại câu.

**Đáp án sai/tranh cãi: 10 ca dữ liệu cứng + 2 rủi ro cơ chế + 21 ca gloss lệch nhẹ.** Nặng nhất: câu BCT `ex-bc-t22n-1` có **2 option giống hệt nhau chỉ khác chữ hoa** (chọn đúng bị chấm sai); lớp lỗi **đa âm gộp nghĩa sai âm đọc** ở 5 mục từ （行 xíng gloss nghĩa của háng; 乐； 长； 得； 着）; 脚/腿 cùng gloss "chân" trong cùng stage; cơ chế ôn lỗi/hồi tim không loại đồng âm → câu nghe có thể có 2 đáp án phát âm giống hệt （他/她/它）. Đa đáp án thật nằm ở sense-overlap chưa lọc: **ZH 41% từ (539/1.315) có nguy cơ**, EN 3%, JA 5%. Cả hai picker **không xuất relationTags** → bot theo dõi lỗi chưa gắn thẻ chẩn đoán được nếu không sửa picker.

**Bao phủ chương trình:**
- **ZH: chỉ phủ 647/1.193 từ HSK 1–4 (≈54%). HSK4 là lỗ hổng lớn nhất: stage 4 chỉ có 34/599 từ đúng cấp, 509 từ HSK4 vắng khỏi toàn app** — stage 4 thực chất là chương trình theo chủ đề khoác nhãn HSK4. HSK1 thiếu 2 từ, HSK3 thiếu 29.
- **EN: không khoá CEFR** — đối chiếu mẫu rải ±2 cấp quanh stage (stage 2 có từ B2); chưa có số toàn lượng (đo dở, đã ghi rõ). **JA: chia đều 340 từ/stage theo quota chủ đề, nhãn N5→N3 tự gắn**; nguồn JLPT là tham chiếu không chính thức nên không kết luận toàn lượng.
- **Ngữ pháp thiếu hẳn các điểm cốt lõi:** ZH thiếu 把， 被， bổ ngữ, 离合词， 存现， 连动/兼语， 反问 (chỉ 29 spotlight/117 bài); EN thiếu reported speech/tag questions/used to; JA thiếu nhóm điều kiện と/ば/たら/なら và bị động/sai khiến.

**Phiên âm sạch hơn dự đoán:** pinyin chỉ 5 ca mâu thuẫn nội bộ （一起 yī/yì qǐ là ca thật), lỗi thanh chắc chắn rất ít, **0 ca lấy sai dòng trong 1.585 câu ví dụ**; JA chỉ 1 mẫu romaji ghi 3 kiểu; IPA EN phủ 100%, 0 lỗi định dạng (chưa kiểm đúng/sai từng từ).

**Dạng bài & cách chấm:** chấm pinyin **xoá dấu thanh nên sai thanh vẫn được tính đúng** (phá luôn chẩn đoán thanh); gõ Hán tự so khớp tuyệt đối (sai 1 chữ = sai cả câu); tone-identify ép thanh nhẹ = Thanh 1; quick-speak có nút tự xác nhận qua 100% không chấm; **phản hồi khi sai lộ trọn đáp án + retry biết trước đáp án vẫn tính qua** → thổi phồng mọi số liệu học và hiệu chuẩn IRT/FSRS; **dictation có type + dữ liệu thật trong lessons.json nhưng không màn hình nào render** — dữ liệu chết; thiếu free production, shadowing, retention check.

**5 lỗi nặng nhất:** (1) hệ rò rỉ lộ trình (pool nhiễu thi từ chưa học + ~45–49% câu ví dụ ZH S1/S2 rò rỉ) — P0; (2) lỗ hổng HSK4 (34/599 đúng cấp) — nhãn cấp độ không có cơ sở dữ liệu; (3) câu BCT 2 option giống hệt nhau — ca chấm oan bằng chứng cứng nhất; (4) phản hồi lộ đáp án + retry biết trước vẫn tính qua — nhiễm mọi số liệu học; (5) gloss đa âm dạy sai nghĩa cho âm đang học (5 mục) + cơ chế tạo câu nghe 2 đáp án đồng âm ở đường ôn lỗi/hồi tim.

**Hai đính chính so với tiền đề ban đầu:** content/ja thực tế có 340 mục/stage (số "3 mục" trước đây là đếm nhầm khoá cấp cao nhất của file); số rò rỉ JA là cận dưới (không có MeCab thì nhóm "ngoài từ điển" không đo được).

## 17. Kiểm âm thanh đợt 1 (xong 05:09, 09/12/2026)

Chi tiết đầy đủ: `phase1.md`; dữ liệu trung gian (tồn kho, ffprobe từng file, bản chép ASR từng file, F0) trong `work/`.

**Quy mô đã kiểm:** tồn kho + toàn vẹn **8.463/8.463 file mp3** bằng ffprobe (156,9 MB, ~436 phút nghe) + ánh xạ 7.949 cặp nội dung↔audio, 49 file JSON nội dung. ASR đối chiếu câu gốc **4.317 file** (toàn bộ bể đề thi thử: zh 2.658, en 566, ja 1.053 + mẫu 40 file zh ngoài bể). F0 thanh điệu: 16 file từ đơn (4 file/thanh).

**Kết quả chính:**
- **Tầng file sạch tuyệt đối:** 0 file hỏng/rỗng/0 giây, định dạng đồng nhất 24 kHz/48 kbps; nội dung thật thiếu **0 file** (chuỗi "thiếu 1 file" duy nhất là ví dụ trong file test — đã bác).
- **Không có đọc sai nội dung hàng loạt.** Lỗi đọc ra "字幕" của bản trước **không tái hiện** trong 4.317 file của bản main 08/12/2026 — giới hạn: còn 1.789 file không gắn được câu gốc nên chưa kết luận được về chúng. Mức khớp âm: zh 87,2% · en 86,7% · ja CER thô cao nhưng rà 12/12 file "lệch nặng" đều là cùng cách đọc (kana↔kanji), không thấy lỗi âm.
- **Sổ lỗi đợt âm thanh: 8 mã — 0 P0, 3 P1, 5 P2.**

**5 lỗi nặng nhất:**
1. **P1-04 (P1) — 2 file EN bị cắt cụt ở "o'clock":** key manifest là `"I wake up at seven o\"` và `"I checked my schedule, and three o\"` (lỗi escaping của pipeline sinh) → mp3 đọc thành "…seven o backslash", và key cụt khiến tra cứu lúc chạy không bao giờ trúng file. Bằng chứng: `public/audio/en/manifest.json:413`, `audio/en/587d3a6421b9.mp3`, `audio/en/41cb3ed1351e.mp3`.
2. **P1-05 (P1) — Câu ZH đọc quá nhanh:** 246/1.368 câu (18%) trên 4 âm tiết/giây, gồm **37 câu stage-1/HSK 1**; nhanh nhất 4,78 ât/giây. Từ đơn thì chậm rõ (trung vị 1,07 ât/giây), câu mẫu trung vị 3,62 — đây là số đo cứng cho phản ánh "phát âm chung chung".
3. **P1-06 (P1) — Thanh 3 của giọng mẫu không ổn định:** F0 trên 16 file: thanh 1/2/4 đúng hình (2 và 4 đạt 4/4), thanh 3 chỉ 2/4 đúng contour võng; **好 hǎo đọc thành contour đi lên = nhòe sang thanh 2**, 我 wǒ thành thấp-phẳng. Chặn dùng các file thanh 3 hiện tại làm mẫu dạy thanh cho tới khi kiểm chứng thêm.
4. **P1-00/P1-03 (P2) — Số liệu và ánh xạ không kiểm soát được:** hồ sơ build ghi 6.682 file, thực tế **8.463 (+1.781)**; 1.789 file không gắn được câu gốc nên không cổng kiểm nào với tới; thêm 66 file mồ côi.
5. **P1-07/P1-08 (P2) — Vùng mù từ đơn + tên riêng:** 255 file ZH từ đơn nằm trong vùng ASR không kết luận được (cần nghe người thật/chấm PA khi sinh lại); tên riêng Latin trong câu ZH ("Yubao", "Linh") bị TTS đọc như âm Hán （鲍/包/另） — người học không nghe ra tên.

**Bằng chứng định lượng cho nhận xét "giọng máy móc":** tiếng Trung gần như **một giọng TTS duy nhất** (teacher = 4.253/6.800 file zh), tốc độ hai cực (từ chậm – câu nhanh), và thanh khó nhất (thanh 3) lại là thanh giọng mẫu thể hiện kém nhất.

## 18. Sổ lỗi đợt 1 — hợp nhất toàn bộ (xong 05:15, 09/12/2026)

Tài liệu thi công chính thức: **`SO-LOI-DOT-1.md`** trong cùng thư mục (155 mục, mã YL-001…YL-156).

- **Tổng 155 mục sau khử trùng:** Nhóm A lỗi cần sửa **140** (50 mục chi tiết YL-001…YL-050 + 90 mục atlas dạng bảng gọn YL-052…YL-141) · Nhóm B xây mới **15** (YL-142…YL-156).
- **Theo mức độ:** P0 **12** · P1 **73** · P2 **66** · P3 **4**. Theo cụm triển khai: Cụm 1 nền dữ liệu 15 · Cụm 2 cửa vào/mic 10 · Cụm 3 cổng nội dung & vận hành 88 · Cụm 4 audio 0 đồng 22 · Cụm 5 độ sâu 20.
- **Trạng thái Nhóm A: 52 mục đã xảy ra thật** (có bằng chứng trên bản hiện tại), 88 mục nguy cơ. Khử trùng chính: rò rỉ lộ trình 8 mã nguồn → 5 mục; PLAT-02 = DATA-02 = PERF-03 → 1 mục; P1-01 đã bác ở nguồn nên không vào sổ. Mọi số trong sổ đã dùng số đính chính sau 2 vòng kiểm chứng (rò rỉ ZH 30,4%; MediaRecorder iOS từ 14.5; Google không có daily quota cap; ITP chỉ áp nhóm tab Safari).
- **10 mục đầu bảng (P0):** YL-001 rò rỉ đáp án nhiễu ZH (pool = toàn stage) · YL-039 Safari ITP xoá dữ liệu local · YL-015 câu ví dụ ZH rò rỉ 30,4% · YL-031 bao phủ HSK ~54%, stage 4 chỉ 34/599 từ HSK4 · YL-012 mic iOS lỗi · YL-010 onboarding 7 màn chặn cửa vào · YL-005 phản hồi lộ đáp án + retry vẫn tính qua · YL-006 IRT/FSRS hiệu chuẩn lệch vì dữ liệu nhiễu · YL-022 câu BCT 2 option giống hệt nhau · YL-145 (Nhóm B) bot theo dõi lỗi GĐ1.
- **Nhóm B 15 hạng mục:** module thanh 3 giai đoạn (GĐ2 chờ mic đạt nghiệm thu iPhone thật, GĐ3 chờ tập hiệu chuẩn) · bot theo dõi lỗi 3 giai đoạn · thí điểm giọng 200 file + sinh lại audio 0 đồng ~2 tháng (thu người thật đã bị lệnh 0 đồng gạch) · backfill Hán-Việt/POS/ngữ pháp · free production · vòng nghe chuẩn/retention/shadowing · re-optimize FSRS · bản sao tiến độ chống mất dữ liệu.
- **14 quyết định chờ user chốt** nằm ở Mục C của Sổ lỗi (D-01…D-14): phạm vi bot GĐ1 · đồng bộ + tổng hợp ẩn danh · trần điểm yếu/bảng · ghi sự kiện nói GĐ1 · thời hạn giữ sự kiện thô · dạng báo cáo nội dung · duyệt module thanh · nguồn tập hiệu chuẩn GĐ3 · HSK4 bổ từ hay hạ nhãn · nhãn CEFR/JLPT · 14 bước đăng ký free tier · chấp nhận giọng Azure F0 cho bản chính thức · chính sách vòng đời bản thu giọng trẻ em · xác nhận bỏ thu người thật.

**Trạng thái chung cuộc của đợt nghiên cứu–kiểm chứng 09/12/2026: ĐÓNG GÓI XONG.** Mọi tuyến đã về đủ, đã qua 2 vòng kiểm chứng và đối chiếu code thật. Việc tiếp theo thuộc về quyết định của user (Mục C) và thi công của Anti theo 5 cụm; Gaia nghiệm thu từng mã YL theo tiêu chí trong sổ.

## 19. Nghiên cứu trẻ em + phụ huynh (xong 05:28, 09/12/2026)

Chi tiết đầy đủ: `kids-parents-research.md` trong cùng thư mục. 12 mục đề xuất KP-01…KP-12 đã xếp hàng vào Sổ lỗi đợt 2.

**5 phát hiện lớn nhất:**
1. **App không có khái niệm "trẻ em".** Không hỏi tuổi ở bất cứ đâu, không hồ sơ con, không khu vực phụ huynh. Onboarding hỏi mục tiêu kiểu người lớn ("Phát triển sự nghiệp & Tăng thu nhập — Phỏng vấn, làm việc công ty quốc tế") trong khi người học đích gồm trẻ em cầm iPhone/iPad của phụ huynh. Mọi vấn đề khác chảy từ gốc này.
2. **Band 4–6 tuổi bị khoá ngoài về thực chất.** Hướng dẫn/nghĩa từ 100% bằng chữ cho trẻ chưa biết đọc; hai thao tác bắt buộc trong lộ trình — viết nét Hán tự và gõ chữ — đúng là hai thao tác khó nhất với band này (trẻ 4 tuổi cần target chạm ~2 cm, drag/tracing lỗi nhiều nhất); không giới hạn phiên theo tuổi ở bất kỳ band nào. Trẻ chỉ học được khi người lớn ngồi cạnh đọc hộ — mà app không hề thiết kế cho việc ngồi cạnh đó.
3. **Bảng xếp hạng dùng "bạn cùng giải" GIẢ.** `LeaderboardScreen.ts` hardcode danh sách tên trẻ em Việt Nam (Minh Anh, Khánh Vy, Quốc Bảo…) với XP mô phỏng theo khoảng ngẫu nhiên + 7 giải leo hạng theo XP tuần. Với trẻ em đây là so sánh xã hội bịa đặt — trẻ tin mình đang thua "bạn" thật.
4. **Giọng trẻ rời thiết bị mà phụ huynh không hề biết.** Bản thu trong app chỉ là blob trong bộ nhớ (tương đối sạch), nhưng chấm nói dùng Web Speech API → trên iOS giọng được gửi tới **server Apple**, trên Chrome tới Google, mỗi lần chấm nói — không màn đồng ý, không thông báo, không công tắc cho hồ sơ trẻ. Ngược lại app sạch bất thường ở các mặt còn lại: **không quảng cáo, không IAP, không tracker bên thứ ba, không link ngoài, không chat người lạ, AI live đang tắt** (nếu bật lại AI live cho trẻ cần lớp lọc an toàn riêng — aiGuardrail hiện chỉ chống jailbreak).
5. **BEH-09 từ nguy cơ thành có bằng chứng đo được.** Quét toàn kho: 女朋友/男朋友 (hẹn hò) nằm ngay stage-1 tiếng Trung; 酒 ở stage 1 tiếng Nhật; 结婚/离婚 ở stage 2–3; nguyên track BCT tiếng Trung thương mại （客户 305 lượt, 合同 101 lượt) mở chung cho mọi hồ sơ, không cổng tuổi. Kho dùng chung + không trường nhãn tuổi bắt buộc trong QA = nội dung người lớn nằm sẵn trên đường học của trẻ.

**Thêm:** usageNoteVi trung bình 8,6 từ (ngắn là điểm cộng) nhưng 20% chứa thuật ngữ trần ("biến điệu", "thanh nhẹ", "phủ định"); vi-traps viết hoàn toàn cho người lớn; thông báo lỗi mic đổ lỗi cho người dùng, thông báo từ chối của AI tutor là văn hành chính trẻ không hiểu được. Về phụ huynh: Khan Academy Kids/Lingokids đều có tài khoản người lớn + nhiều hồ sơ con + báo cáo tiến độ + giới hạn thời gian; Yubao hiện có **0** công cụ cho phụ huynh — nhưng bot theo dõi lỗi đã thiết kế sẵn dữ kiện nên **tổng kết tuần cho phụ huynh** (đơn vị tuần, dịch mã lỗi thành kết quả đời thường, mở đầu bằng tiến bộ, kèm hoạt động ôn ở nhà không màn hình, không điểm số/so sánh) là lợi thế làm được rẻ.

**12 mục KP đề xuất vào Sổ lỗi đợt 2:** KP-01 khai band tuổi khi tạo hồ sơ (tiền đề toàn bộ lớp trẻ em) · KP-02 chế độ 4–6 audio-first · KP-03 điểm dừng phiên theo band + giới hạn mềm của phụ huynh · KP-04 cổng nội dung theo tuổi + ẩn track BCT khỏi hồ sơ trẻ · KP-05 bảng xếp hạng: tắt với hồ sơ trẻ hoặc công khai đối thủ là máy · KP-06 khu vực phụ huynh sau parent gate (nhiều hồ sơ con, tổng kết tuần, giới hạn mềm, khoá track) · KP-07 đồng ý của phụ huynh cho chấm nói/thu âm + ưu tiên chấm trên máy cho hồ sơ trẻ · KP-08 chuẩn viết tiếng Việt cho trẻ + rà 224 usageNoteVi · KP-09 viết lại thông báo lỗi theo mẫu 3 phần không đổ lỗi · KP-10 hoạt động ôn ở nhà + worksheet in được · KP-11 parent gate cho cài đặt nhạy cảm + trang "Dành cho phụ huynh" · KP-12 lớp lọc an toàn trẻ em riêng trước khi bật lại AI live.

## 20. Kiểm chứng vòng 3 — đo lại độc lập các số đầu bảng (xong 05:29, 09/12/2026)

Chi tiết đầy đủ: `verification-round3.md`. Phương pháp khác đợt gốc: thước HSK chính thức thay stageOf nội bộ · đếm lại từ danh sách gốc · **chạy logic sinh nhiễu thật** thay vì đọc code tĩnh · công thức tốc độ riêng từ ffprobe thô · mở trực tiếp từng ca dữ liệu. **Kết quả: 4/5 con số đứng vững; 1 con số đúng ở lõi nhưng sai chi tiết phạm vi.**

1. **Rò rỉ ZH 30,4% — ĐÚNG trong định nghĩa gốc; theo thước HSK còn cao hơn: 48,6% tổng** (S1 63,8% · S2 66,8% · S3 48,5%). Chênh do định nghĩa, không phải lỗi đo: thước cũ đo "từ app chưa dạy", thước HSK đo "từ vượt cấp HSK" (app xếp nhiều từ HSK cao vào stage sớm; hư từ phổ biến bị HSK xếp cấp cao). → YL-015 giữ nguyên, đã bổ sung ghi chú thước 48,6% vào sổ.
2. **Bao phủ HSK 647/1.193 (54%) · stage 4 có 34/599 · 509 từ vắng — XÁC NHẬN TOÀN BỘ, khớp từng số.** → YL-031 giữ nguyên.
3. **Pool nhiễu — ZH ĐÚNG (pool = toàn stage; 69/540 nhiễu chắc chắn chưa dạy); chi tiết EN/JA + đường phụ SAI phạm vi:** pool bài học chính EN/JA thực tế là cấp unit ~93 từ (vẫn chứa từ chưa dạy theo step), không phải toàn khoá; "3 đường phụ rút nhiễu cả 4 stage" sai — ZH ôn lỗi chỉ nạp stage 1+2, hồi tim chỉ stage 1, ZH không có đường nhiễu FSRS; EN/JA đường phụ đo thật rò rỉ chéo stage ≈ 0 (0/5.415 và 0/720) nhờ điểm ưu tiên. → YL-001 giữ nguyên P0; **YL-002 đã sửa phạm vi + hạ mức mô tả trong sổ**.
4. **Tốc độ đọc 18% >4 ât/giây — XÁC NHẬN:** đo lại 244/1.327 = 18,4%; trung vị 3,62 và nhanh nhất 4,78 khớp tuyệt đối (cùng file); mẫu tươi n=400: 18,8%, CI 95% [15,2–22,9]. → YL-045 giữ nguyên.
5. **Câu BCT 2 option giống hệt + 5 gloss đa âm — XÁC NHẬN 6/6 ca nguyên văn** trên dữ liệu gốc; riêng 着 zhe còn tệ hơn đã báo: không nghĩa nào trong gloss khớp zhe. → YL-022, YL-023 giữ nguyên.

Ảnh hưởng chung lên Sổ lỗi đợt 1: chỉ nhóm mục pool nhiễu EN/JA/đường phụ phải sửa; 6 mục đầu bảng còn lại không đổi.

## 21. Vòng giả định H1–H6 — kiểm chứng trên dữ liệu thật (xong 05:33, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round1.md`. Mỗi giả định phát biểu thành khẳng định có thể sai rồi kiểm trên dữ liệu thật. **Kết quả: 5 được ủng hộ · 1 bị bác (ở dạng gốc) · 0 chưa kết luận được.** Sổ lỗi đợt 1 đã cập nhật theo.

- **H1 (gloss đa âm lan rộng) — ỦNG HỘ.** Không dừng ở 5 mục: quét toàn kho + kiểm tay + quét chiều ngược xác nhận **12 mục sai** (thêm 只 zhǐ, 地, 为 wèi, 种 zhǒng, 干 gàn, 卡 kǎ, 差 chà). 12 là cận dưới → YL-023 đổi cách sửa thành cổng kiểm hai chiều pinyin↔gloss cho cả lớp, cấm vá từng từ.
- **H2 (rò rỉ do template) — ỦNG HỘ.** JA: **90,4%** token rò rỉ nằm trong đúng một khung câu `会話で「X」をよく使います。`. EN: 87,6% rò rỉ là token *ngoài từ điển app*, chỉ 12,4% là nội dung vượt stage thật. → Ở cả hai ngôn ngữ, rò rỉ là bệnh của cơ chế sinh câu ví dụ: **đảo thứ tự sửa** — khung template + cổng chặn token ngoài từ điển trước, rò rỉ lộ trình sau (đã sửa YL-019).
- **H3 (tốc độ tăng theo độ dài câu) — ỦNG HỘ MẠNH.** r = 0,647, ρ = 0,767 trên 1.364 câu; tỉ lệ câu >4 ât/giây: 0% ở câu 5–7 âm tiết → 66,3% ở câu 15–19; toàn bộ 246 câu quá nhanh đều ≥8 âm tiết. → YL-045 ghi cơ chế "tăng tốc theo độ dài"; bản chậm bắt buộc cho câu ≥11 âm tiết.
- **H4 (knownPercent lệch đơn điệu theo stage) — BỊ BÁC ở dạng gốc.** |lệch| TB đi 1,56 → 3,49 → 4,48 → **3,43** (gãy ở S4 do token ngoài từ điển kéo số đo xuống). Phần lõi đúng một nửa: thiên hướng **khai thấp hơn thật là hệ thống** (23/32 bài); loại token ngoài từ điển thì lệch có tăng đơn điệu tới 7,40 ở S4. → YL-016 tách hai việc: số tính bằng máy + chốt quy ước token ngoài từ điển cho S4.
- **H5 (1.789 file không gắn được tập trung) — ỦNG HỘ MẠNH.** **Toàn bộ 738 file giọng slow (100%) không gắn được câu gốc** — cả một loại nội dung nằm ngoài mọi cổng kiểm; 4 tiền tố file phẳng chiếm 94,1%; thư mục có manifest chỉ hỏng 0,4–0,5%. → Phạm vi sửa YL-038 thu hẹp rõ: dựng manifest cho bể slow + 429 cặp thiếu text; caveat "lỗi 字幕 không tái hiện" giữ mạnh cho các bể chưa qua đối chiếu.
- **H6 (nhiễu ZH có quan hệ chẩn đoán chiếm đa số) — ỦNG HỘ.** Mô phỏng picker nguyên văn: 78,4% ở kịch bản xấu nhất, ~100% ở điều kiện chạy thật. → Gắn thẻ chẩn đoán cho bot (YL-004/YL-145) **khả thi và rẻ**: picker đã tính quan hệ rồi vứt đi; thẻ còn tái dựng được ngoại tuyến từ cặp (từ đích, đáp án đã chọn) vì topicId/pinyin/radical có sẵn 100% trong dữ liệu.

## 22. Đo mở rộng âm thanh — khép 3 vùng mù của đợt 1 (xong 05:54, 09/12/2026) — LÀN SÓNG 3 HOÀN TẤT

Chi tiết đầy đủ: `phase1-extension.md` (dữ liệu trung gian `work/ext_*`). Sổ lỗi đợt 1 đã cập nhật YL-038, YL-046, YL-047.

**1. Thanh 3 trên mẫu lớn — kết luận đợt 1 yếu đi một nửa, giữ nguyên một nửa.** Đo toàn bộ 84 file từ đơn thanh 3 (đợt 1 chỉ 4), đối chứng 76 file thanh 2 đúng hình 96,1% (bộ đo đáng tin): thanh 3 võng rõ **72,6% (61 file)**, võng nông 15,5% (13), còn lại đi lên/xuống/phẳng ~11%. **"Nhòe sang thanh 2" không phải lỗi hệ thống** — chỉ 2/84 file （好 hǎo, 往 wǎng); con số 50% của đợt 1 là artefact mẫu nhỏ. Nhưng "thanh 3 kém ổn định nhất" giữ nguyên (72,6% võng rõ vs 96,1% của thanh 2). Hệ quả thực tế: **loại 10 file không đạt khỏi mẫu dạy; 61 + 13 file dùng được — huỷ đề xuất chặn toàn bộ file thanh 3.**

**2. 1.789 file chưa gắn câu gốc — khôi phục 1.660 file (92,8%).** Pattern: slow 738 (100%) · teacher 470 · female 263 · male 211 · story 97. Khôi phục bằng ASR toàn bộ + khớp mờ 2 vòng (vòng 2 mở corpus ra mọi chuỗi văn bản trong repo — 38.798 — cộng văn bản ghép readings cho file story). Còn 65 file gần khớp (cần người chốt) + **64 file mồ côi thật (3,6%)**. Bảng ánh xạ khôi phục ở `work/ext_*` — là nền để Anti dựng manifest. **Phát hiện thêm một loại lỗi mới: 15 file audio hội thoại điền khuyết đọc cả ký tự `___` thành tiếng** ("下划线" lặp lại trong bản chép) — TTS đọc nguyên ký tự gạch dưới của chỗ trống. Đã xếp hàng vào Sổ lỗi đợt 2.

**3. Từ đơn "ASR không kết luận được" — lỗi nằm ở phép đo, không nằm ở file.** Bể đúng là **291 file, không phải 255** (hai con số con 212/43 của đợt 1 không tái lập được — sổ đã dùng số nhất quán 291). Nguyên nhân: ASR chạy `language="auto"` định tuyến sai ngôn ngữ cho âm tiết rời (53% output ra Latin/kana/hangul) + khoảng lặng đệm ~1,5s làm loãng tín hiệu; bản thân file bình thường, 0 file câm. Chép lại đúng cách (cắt lặng + khoá `language="zh"` + đối chiếu F0): **kết luận thêm 272/291 (93,5%)** — 237 file đọc đúng, 35 file đúng thanh, **15 file nghi đọc sai** (danh sách ưu tiên nghe người thật), chỉ 4 file còn mở. Quy trình chuẩn từ nay: ASR tiếng Trung luôn khoá ngôn ngữ + cắt lặng trước khi chép.

## 23. Sổ lỗi đợt 2 đã hợp nhất (xong 05:57, 09/12/2026)

File: `SO-LOI-DOT-2.md` — **82 mục hiệu lực** (83 mã DT2-001…DT2-083; DT2-048 đã rút lại — xem mục 56): 12 mục trẻ em/phụ huynh (từ KP-01…KP-12) + 4 mục tồn dư âm thanh + 5 mục bổ sung IPA/hiệu năng (mục 25–26) + 2 mục kiểm cách đọc JA (mục 28) + 4 mục kiểm pinyin ZH (mục 30) + 3 mục quét đầu mối lỏng (mục 31) + 4 mục kiểm furigana câu JA (mục 34) + 2 mục vòng giả định 4 (mục 36) + 1 mục census gloss (mục 37) + 1 mục kiểm ngữ pháp câu EN (mục 38) + 2 mục census phủ audio (mục 39) + 3 mục vòng giả định 5 (mục 41) + 1 mục census giá trị giữ chỗ (mục 43) + 2 mục kiểm stroke (mục 50) + 1 mục census tài sản (mục 52) + 2 mục census fallback im lặng (mục 55) + 1 mục vòng giả định 8 (mục 56) + 1 mục vòng giả định 9 (mục 58) + 4 mục các lượt độc lập của đội kiểm chứng (mục 61) + 2 mục vòng giả định 11 (mục 64) + 2 mục vòng giả định 12 (mục 66) + 4 mục vòng giả định 13 (mục 68) + 1 mục vòng giả định 14 (mục 70) + 2 mục vòng giả định 15 (mục 72) + 2 mục vòng giả định 16 (mục 74) + 3 mục vòng giả định 17 (mục 76) + 1 mục vòng giả định 19 (mục 80) + 1 mục vòng giả định 20 (mục 82) + 1 mục vòng giả định 21 (mục 84) + 1 mục vòng giả định 24 (mục 90) + 1 mục vòng giả định 28 (mục 98) + 2 mục vòng giả định 29 (mục 100) + 1 mục vòng giả định 32 (mục 106) + 1 mục vòng giả định 36 (mục 114) + 1 mục vòng giả định 37 (mục 116) + 1 mục vòng giả định 41 (mục 124). Phân bố: **1 P0 · 17 P1 · 44 P2 · 20 P3**; trạng thái: 70 đã xảy ra · 11 nguy cơ · 1 xây mới (+1 đã rút lại). *(Bản đầu của mục này ghi 16 mục do chưa tính các phần Bổ sung — đã đồng bộ lại sau rà nhất quán, mục 27.)* Mọi mục đủ bằng chứng trích nguyên văn, việc cần làm, nghiệm thu đo được; có bảng tra cứu nguồn và bảng liên kết sang mã YL đợt 1.

**Mục nặng nhất đợt 2: DT2-004 — cổng nội dung theo tuổi** (nội dung hẹn hò ở stage 1, rượu ở stage 1 tiếng Nhật, track thương mại mở chung mọi hồ sơ; gốc là cơ chế hệ thống — kho dùng chung + QA không có trường nhãn tuổi — nên không vá lẻ được). Nặng thứ hai: DT2-007 — giọng trẻ gửi tới server Apple/Google qua Web Speech API mà không thông báo/đồng ý (còn phụ thuộc quyết định D-13).

**Hai đồng bộ ngược về đợt 1 đã xử lý:** YL-129 (BEH-09) nâng trạng thái NGUY CƠ → ĐÃ XẢY RA theo bằng chứng quét kho; YL-047 đã đồng bộ bể 291 file từ lượt cập nhật trước (mục DT2-016 tách riêng 15 file nghi đọc sai + 4 file chưa kết luận để theo dõi không bị chìm).

## 24. Vòng giả định thứ hai H7–H12 (xong 05:59, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round2.md`. Kết quả: **3 ủng hộ · 1 chia đôi theo ngôn ngữ · 1 bác ở ví dụ cụ thể nhưng ủng hộ ở dạng tổng quát · 1 bị bác.** Sổ lỗi đã cập nhật YL-019, YL-038, YL-045.

- **H7 (15 file nghi đọc sai tụ thành cụm) — ỦNG HỘ.** 15/15 ca rơi vào đúng **5 cụm nhầm**: mất âm cuối -ng (4 ca) · âm tiết yếu/trung thanh bị nghe thành âm mạnh -a/-an (5) · vần ü→i (2) · âm đầu trượt về n (2) · 2 ca âm đầu đơn lẻ. Lệch vần chiếm 12/15 (80%). Lưu ý quy thuộc: cụm nhầm là giao của yếu điểm giọng TTS và thiên lệch của chính máy chép — 5 cụm này là danh sách ưu tiên nghe người thật (cho DT2-016), chưa kết tội riêng TTS.
- **H8 (bể slow trùng nội dung bể thường) — ỦNG HỘ MẠNH.** **731/734 file slow đã khôi phục (99,6%) có bản thường tương ứng** → dựng manifest cho bể slow (YL-038) rút thành việc cơ học suy từ bảng ánh xạ đã khôi phục, không cần đợt đối chiếu mới.
- **H9 (còn khung template khác) — JA BỊ BÁC, EN ỦNG HỘ.** JA: ngoài khung 会話 (49,9%), khung lặp lớn thứ hai chỉ có 2 câu — bệnh template JA gói gọn trong đúng 1 khung. EN: census tìm **8 khung** (thêm 4 khung chưa từng ghi nhận, gồm biến thể "B2 discussions") chiếm **60,0%** toàn bộ câu ví dụ EN.
- **H10 (thanh 3 võng nông tụ theo âm cuối) — BÁC ở ví dụ -n/-ng, ỦNG HỘ ở dạng tổng quát (post-hoc).** -n như nhau ở hai nhóm (p = 1,0), -ng vắng mặt ở nhóm nông. Cụm thật là **vần nhân nguyên âm cao-trước i/ü: 69,2% nhóm nông vs 11,5% nhóm rõ (p ≈ 5×10⁻⁵)** — khám phá post-hoc, cần kiểm lại khi sinh audio mới, chưa dùng làm luật.
- **H11 (khai thấp knownPercent tập trung ở bài nhiều token ngoài từ điển) — BỊ BÁC.** Tương quan ≈ 0 (Spearman +0,05): thiên hướng khai thấp rải đều vì là tính chất của cách gán số tay; nhóm bài ngoài-từ-điển cao còn lệch *ít* hơn vì token lạ kéo số đo thật xuống và che bớt độ lệch — đúng cơ chế đã làm gãy H4.
- **H12 (bệnh tăng tốc theo độ dài lây sang EN/JA) — ỦNG HỘ.** JA mạnh ngang ZH (r = 0,676, trung vị +46%), EN yếu hơn nhưng đơn điệu (r = 0,438, +40%). Một phần hiệu ứng thô là khấu hao khoảng lặng đệm cố định, nhưng tăng tốc lõi thật còn **12–20% ở cả ba ngôn ngữ** → cổng tốc độ khi sinh lại áp cho cả 3 ngôn ngữ và đo trên đoạn tiếng đã cắt lặng (đã ghi vào YL-045).

## 25. Kiểm phiên âm IPA tiếng Anh toàn lượng (xong 06:02, 09/12/2026)

Chi tiết đầy đủ: `en-ipa-check.md` (bộ đối chiếu tái chạy được ở `ipa-work/`). Trích 1.601 cặp (từ, IPA) từ cả 3 nguồn, đối chiếu CMUdict (Anh-Mỹ, phủ 98,9%; 18 mục ngoài từ điển kiểm tay đều đúng) + rà tay 100% ca máy gắn cờ để loại dương tính giả Anh-Anh. **Tỉ lệ IPA sai xác nhận: 5/1.600 = 0,31% — không có lỗi hệ thống** (khoảng ngỏ P2-PRON-04 của đợt kiểm 2 đã đóng). 5 ca đã vào sổ đợt 2 (DT2-017): nặng nhất là sedentary mất hẳn 2 nguyên âm (/ˈsedntri/ thay vì /ˈsed.ən.ter.i/), overhead sai trọng âm cho nghĩa danh từ, erudite thiếu /j/. Khoảng 15% mục khác CMUdict nhưng đều là biến thể hợp lệ đã rà tay (có danh sách "không rà lại" trong báo cáo).

Phát hiện phụ: quy ước phiên âm của app là **lai** — chất nguyên âm Anh-Anh nhưng rhotic /r/ + oʊ kiểu Anh-Mỹ + dấu dài ː (nhất quán 93–98%); điểm không nhất quán thật duy nhất: ký hiệu ɒ xuất hiện đúng 1 lần (hot ở bảng 44 âm) trong khi mọi từ vựng viết LOT bằng ɑː (DT2-018). Hai ghi nhận ngoài phạm vi: một trường `sub` trong englishCourse.ts chứa câu tiếng Việt thay vì IPA (cần xác nhận chủ đích), và phiên âm câu ví dụ ngữ pháp bị cụt ở 11/16 câu (chỉ phiên âm mệnh đề đầu).

## 26. Đo hiệu năng thật từ repo (xong 06:02, 09/12/2026) — LÀN SÓNG 4 HOÀN TẤT

Chi tiết đầy đủ: `performance-measurement.md` (build `vite build` thật trên bản copy repo + tarball font chính thức). **Tổng trọng lượng bản ship ≈ 183 MB**, audio 157,04 MB — khớp tuyệt đối với đợt 1 (8.463 file / 156.945.456 byte; bản đồ lỗi còn ghi số cũ 6.682 file). **Tải lần đầu nhẹ, không nghẽn ở cửa ngõ:** first paint ≈ 0,12–0,20 MB; tích lũy tới khi học xong bài đầu ≈ 2,5–2,6 MB; mục đơn lẻ lớn nhất là font Noto Sans SC 1,14 MB. Audio theo bài rất nhẹ (ZH ~200–218 KB/bài, EN/JA ~67–68 KB); **không có prefetch hàng loạt** — hàm `preload()` là dead code 0 nơi gọi, service worker không precache gì.

**Vấn đề thật (đã vào sổ đợt 2):** (1) DT2-019 — cache audio/strokes **không có trần**, không LRU, không `storage.persist()` ở bất cứ đâu; trần lý thuyết 163 MB trên máy người học và iOS best-effort có thể dọn cả IndexedDB tiến độ khi máy đầy (đường mất tiến độ thứ hai, nối YL-039). (2) DT2-020 — font CJK vừa nặng vừa **thiếu glyph**: 35/1.453 ký tự ZH (bộ thủ trong phần phân tích chữ) và 39/1.232 ký tự JA (gồm shinjitai thật）; không có font Nhật, JA dùng font SC không gắn `lang`; thuốc chung là subset font theo danh sách ký tự của kho (1,14 MB → ~0,15–0,30 MB). (3) DT2-021 — dữ liệu stage tải nguyên khối ~0,56 MB dù bài dùng 6 từ (P3).

**Đối chiếu 12 khẳng định PERF của bản đồ lỗi:** 2 sai hẳn (PERF-08 Google Fonts — app tự host 100%, CSP còn chặn font ngoài; PERF-12 codec — toàn kho MP3 24kHz/48kbps phủ rộng nhất) · PERF-10 sai ở kịch bản chính (không precache nên không có chuyện cài app tải hàng trăm MB) · PERF-02 sai cơ chế (không prefetch; một bài chỉ ~0,2 MB) · PERF-01/05 quá lo xa · PERF-11 quá tay · PERF-03/07 được số đo ủng hộ · PERF-04/06/09 chưa đo được đợt này (cần rà luồng code/thiết bị thật).

## 27. Rà nhất quán sổ lỗi (xong 06:08, 09/12/2026)

Chi tiết đầy đủ: `ledger-consistency-audit.md`. Rà toàn văn hai sổ + báo cáo tổng hợp, đếm lại bằng script. **24 vấn đề:** trùng lặp/chồng lấn 5 · mâu thuẫn cách sửa 3 · tham chiếu gãy/sai 6 · số liệu tự mâu thuẫn 7 · thiếu trường 0 · 3 điểm giả định sẵn đáp án quyết định (đều nhẹ). Phần khớp đã kiểm chứng: đợt 1 đúng 155 mục, phân bố 12/73/66/4 và cụm 15/10/88/22/20 khớp đầu sổ; cả 167 mã nguồn trích dẫn đều tồn tại; bảng liên kết đợt 2 đúng ngữ nghĩa mọi hàng; số học ở YL-031/038/045 và tổng 3.989 từ đều khớp.

**10 đề xuất sửa của agent rà đã được Gaia áp toàn bộ:**
1. Đầu sổ đợt 1 + mục 18 báo cáo này: 51 đã xảy ra/89 nguy cơ → **52/88** (YL-129 nâng trạng thái mà chưa đếm lại).
2. Đầu sổ đợt 2 + mục 23: 16 mục → **21 mục** (P1 10 · P2 9 · P3 2; trạng thái 18/2/1); bổ sung 5 hàng tra cứu nguồn DT2-017…021; ghi chú "trong 16 mục" ở phần đánh giá → 21.
3. YL-006: tham chiếu sai "bot YL-105" → **YL-145**.
4. YL-049: "sau khi YL-106 bắt đầu" → "sau khi **YL-148** chốt giọng".
5. YL-148: "255 file của YL-047" → "**291 file**".
6. YL-111 (font thiếu glyph): gắn ghi chú đã đo thật ở DT2-020, trạng thái thực tế ĐÃ XẢY RA.
7. YL-107/112/114/115/116: gắn đính chính theo đo hiệu năng thật (PERF-02 sai cơ chế · PERF-08 và PERF-12 sai hẳn · PERF-10 sai kịch bản chính · PERF-11 quá tay) để Anti không thi công theo mô tả cũ.
8. YL-031: cước chú mẫu số 1.274 vs 1.315.
9. Phụ lục khử trùng đợt 1: truy vết ACAD-03 → YL-028 · ACAD-06 → YL-045/046/049 + YL-148/149 · ACAD-07 → YL-142…144.
10. Tiêu đề mang mã "YL-051" (thực chất là tiêu đề chương bảng gọn) → đổi thành tiêu đề không mang mã.

## 28. Kiểm cách đọc tiếng Nhật toàn lượng (xong 06:12, 09/12/2026)

Chi tiết đầy đủ: `ja-reading-check.md` (dữ liệu + script tái chạy được ở `ja-reading-work/`). Nguồn đối chiếu: JMdict chính thức của EDRDG (bản 08/12/2026, 219.475 mục). Phạm vi: **1.722 mục từ** (1.360 words.json + 169 course.ts + 193 compounds), kiểm 3 lớp lồng nhau (khớp trực tiếp → phân đoạn cụm → dạng chia cơ học).

**Kết quả: tỉ lệ cách đọc sai = 0%.** Kana đúng 1.722/1.722 (1.640 khớp trực tiếp · 67 qua phân đoạn · 15 qua bảng chia); các lớp rendaku (1.066 từ ghép), âm dài (339), xúc âm (82) đều 0 lỗi. Romaji đúng 1.529/1.529, bảng kana phủ đủ 46+46. Phía dữ liệu katakana/hiragana: **0 ca lẫn sai chỗ** — lỗi render đã biết nằm hoàn toàn ở tầng hiển thị, dữ liệu sạch đúng như đợt kiểm 2 nhận định.

Hai ca suýt bị kết luận oan đáng ghi: 五分 （ごふん) và 十分 （じゅっぷん) bị máy gắn cờ vì JMdict ưu tiên cách đọc khác, nhưng kiểm tay theo nghĩa đang dạy ("5 phút"/"10 phút") thì **app đúng** — sửa theo máy mới là sửa đúng thành sai. Vấn đề thật duy nhất nằm ở ký hiệu romaji: âm dài lẫn hai hệ (macron/viết liền) ở 313 mục, **17 mục phá lệ** quy ước chung (DT2-022, P2) và họ っち viết 3 kiểu trong 3 mục (DT2-023, P3). Giới hạn: furigana của câu ví dụ chưa kiểm được bằng từ điển cấp từ (cần bộ phân tích hình thái cấp câu).

## 29. Kiểm chứng vòng 4 — đo lại các khẳng định sóng 3–4 (xong 06:13, 09/12/2026)

Chi tiết đầy đủ: `verification-round4.md`. **5 khẳng định đều đúng ở kết luận định tính; 2 chỗ sửa diễn đạt/chi tiết; không khẳng định nào bị bác bỏ hoàn toàn.** Sổ đã cập nhật YL-046 và DT2-017.

1. **Thanh 3 "võng rõ 72,6%" — sửa diễn đạt.** Đo lại bằng phương pháp F0 khác hẳn: "có võng" đứng vững (~81–88%), nhưng "rõ" là artefact của bộ phân loại không có ngưỡng độ sâu — độ sâu trung vị của nhóm "rõ" chỉ 7,2%, theo ngưỡng ≥1 semitone chỉ ~21% là võng sâu. Kết luận đúng: **có võng nhưng phần lớn nông**. Thêm: 往 wǎng đo lại là thanh 3 đầy đủ (võng-rồi-lên) → ca nhòe thanh 2 thuần chỉ còn 好 (1 file); danh sách loại phải rà lại 往/渴.
2. **IPA "sai 5/1.600 = 0,31%" — đứng ở kết luận chính, sửa chi tiết.** Mẫu độc lập 200 cặp đối chiếu bằng ipa-dict (nguồn khác CMUdict): **0 lỗi mới**. Kiểm lại 5 ca cũ: sedentary/overhead xác nhận bởi cả hai nguồn; **erudite được minh oan** (CMUdict không có /j/, ipa-dict Anh-Anh khớp app) → tỉ lệ hiệu chỉnh **4/1.600 = 0,25%**.
3. **Bể slow 99,6% — đứng vững tuyệt đối** (tái lập từng số; sau chuẩn hoá, nội dung slow-riêng có thể là 0 file). YL-038 không đổi.
4. **Hiệu năng — đứng vững.** Không build lại được vì quota đĩa lúc đo (nay đã dọn — mục 26 vẫn nguyên giá trị), agent đo trên production thật yubao.online + tarball npm chính thức: 4 con số khớp từng byte, entry JS/CSS gzip lệch ≤1,4%. DT2-020 không đổi.
5. **Census template EN "8 khung = 60,0%" — đứng vững tuyệt đối** qua 3 ngưỡng khớp (tái lập từng số; không sót khung ≥14 câu ngoài top-8). YL-019 giữ số 60,0%.

## 30. Kiểm pinyin tiếng Trung toàn lượng (xong 06:16, 09/12/2026) — LÀN SÓNG 5 HOÀN TẤT

Chi tiết đầy đủ: `zh-pinyin-check.md` (bộ kiểm tái chạy được ở `zh-pinyin-work/`). Phạm vi: 14.800 cặp (hanzi, pinyin) = **56.317 âm tiết** — 1.650 mục từ (cả tracks), 6.421 token readings, 223 bộ thủ, toàn bộ câu ví dụ/lessons. Đối chiếu CC-CEDICT bản MDBG chính thức (125.565 mục) + rà tay 100% ca lệch cứng.

**Tỉ lệ sai: 31 lượt xác nhận / 56.317 âm tiết ≈ 0,06%**, quy về 12 mục (DT2-024). *(Số gốc 33 lượt/13 mục đã được kiểm chứng vòng 5 đính chính — mục 33.)* 0 lỗi thiếu dấu thanh, 0 lỗi ü, 100% dấu thanh dạng ký tự — không có lỗi hệ thống về âm. Ca đáng chú ý nhất: 遛狗 ghi *liú gǒu* thay vì *liù gǒu* — lỗi thanh duy nhất lặp diện rộng (17 lượt: 1 mục từ + 15 câu ví dụ khắp các stage, mẫu hình lan truyền từ một mục gốc). Cụm 8 mục đa âm ghi sai cách đọc theo ngữ cảnh （成为 wèi→wéi, 接种 zhǒng→zhòng, 睡觉 jué→jiào...) là **phía pinyin của cùng lớp lỗi với YL-023** — cổng kiểm hai chiều của YL-023 phải kiểm cả phía này.

Phát hiện cấu trúc quan trọng hơn lỗi lẻ: **biến điệu 一/不 không có quy ước thống nhất** (DT2-025) — cùng một từ hai cách ghi giữa các stage （一起 yī qǐ ở stage-2 vs yì qǐ ở stage-3; 一个 yí ×70 vs yī ×11; 不 trước thanh 4 chỉ ghi bề mặt 159/246 chỗ), trong khi biến điệu 3+3 nhất quán tuyệt đối 2.746/2.746 — kho không thiếu quy ước, chỉ riêng 一/不 bị ghi tuỳ tiện theo đợt nội dung. Thêm: quy ước thanh trung tính nửa vời (DT2-026), track nang-cao stage-1 dùng chính tả khác toàn app + 儿 hoá 3 kiểu viết (DT2-027), 2 ca hanzi↔pinyin lệch nội dung, vài hanzi phồn thể lẫn trong corpus giản thể.

## 31. Quét đầu mối lỏng — 3 quan sát lẻ được đo toàn lượng (xong 06:20, 09/12/2026)

Chi tiết đầy đủ: `loose-ends-sweep.md` (script + dữ liệu tái chạy được ở `loose-work/`). Cả 3 đã vào sổ đợt 2 (DT2-028…DT2-030).

1. **Phiên âm câu ngữ pháp EN bị cụt: 11/16 câu (68,8%)** — S1 0/4 · S2 3/4 · S3 4/4 · S4 4/4. Cụt có hệ thống theo unit: unit 1–5 trọn câu, unit 6–16 cụt 100%, phiên âm luôn dừng đúng ranh giới mệnh đề đầu. Ca nặng nhất (S3 unit 10): câu điều kiện chỉ được phiên âm mệnh đề *if*, phần bị bỏ mới chứa cấu trúc đích của bài. Cần Anti xác nhận chủ đích trước khi sửa (DT2-028, P2).
2. **Trường phiên âm chứa tiếng Việt: đúng 1 ca trong 1.601 trường** — `englishCourse.ts:869`, lựa chọn "will forget" mang `sub: 'sai ngữ pháp sau If'` trong khi trường giải thích riêng đã có sẵn. Sửa 1 dòng (DT2-029, P3). Một lượt quét nháp từng báo 17 ca — kiểm lại bằng khớp ngoặc xác nhận 16 ca là dương tính giả.
3. **Phồn thể lẫn corpus giản thể: 23 lượt / 14 ký tự / 18 câu ví dụ** (≈0,021% ký tự CJK hướng người học; headword, lessons, readings, cả 2 track đều sạch; stage 1 có 1 ca biên ở tầng câu). *(Số gốc 21/12/16 đã được kiểm chứng vòng 6 đính chính bằng bảng OpenCC — mục 35.)* Một câu nhiễm bị nhân bản ở 4 mục từ thuộc 3 stage (chiếm 8/23 lượt); ca còn lại lẫn ngay trong từ đang dạy （紐约， 演員， 沒有 — nửa giản nửa phồn cùng một từ). Đề xuất cổng kiểm giản/phồn bằng bảng OpenCC (DT2-030, P2). Hai vùng nhìn giống nhưng **không phải nhiễm** đã ghi riêng: radicals.json (254 lượt — từ nguyên dùng phồn thể có hệ thống theo nguồn, chờ Anti xác nhận chủ đích hiển thị) và vi-traps.json (19 lượt — chữ Hán trong câu tiếng Nhật, đúng quy ước JA).

## 32. Vòng giả định thứ ba H13–H16 (xong 06:23, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round3.md` (bộ kiểm tái chạy được ở `h3-work/`). Kết quả: **1 ủng hộ · 1 ủng hộ có đính chính · 1 ủng hộ một nửa · 1 bị bác.** Sổ đã cập nhật DT2-024, DT2-025, DT2-030, YL-021.

- **H13 (track phụ là pipeline khác) — ỦNG HỘ, đính chính quan trọng.** Nang-cao lệch hệ thống khỏi stage chính ở 4/6 chiều ngoài chính tả: schema trường (topicId 0% vs 100%; literalVi/usageNoteVi/partOfSpeech 100% vs 12–20%), khuôn đúng 2,00 câu ví dụ/mục (main ~1,2), ngữ nghĩa `level` khác nhau, rò rỉ câu S1 78% vs 42%. **Nhưng bct chia sẻ mọi dấu vết đó** — đường chia thật là hai họ sản xuất: *stage chính* vs *track phụ (bct + nang-cao)*. Chiều audio bác tính tách biệt (cả 12 nhóm 100% giọng teacher). Hệ quả: cổng QA phải áp theo họ và đọc đúng schema từng họ (đã ghi vào YL-021). Phát hiện phụ: chỉ 12–20% mục stage chính có 3 trường ghi chú — chính pipeline chính cũng đổi schema giữa chừng.
- **H14 (lỗi biến điệu do hợp nhất nhiều nguồn) — BỊ BÁC.** Phân rã 1.197 vị trí 一/不 theo 36 nguồn: nhất quán nội bộ theo track chỉ 56–61%, từng file words/lessons tự trộn ~50/50 (thấp nhất 51%). Hỗn loạn sinh ngay trong từng đợt viết; hợp nhất không tạo ra nó. Readings nghiêng âm gốc 86–100% nhưng chỉ chứa 12% vị trí — 88% nằm ở words/lessons. Hệ quả cho DT2-025: áp quy ước cưỡng chế trong từng file, không có "nguồn tốt" để sao chép.
- **H15 (phồn thể tập trung theo track) — ỦNG HỘ.** Đo độc lập bằng tập ký tự chỉ-phồn dựng từ CC-CEDICT: 21 lượt, **100% ở track chính** (S2 48% · S3 33% · S4 19% · S1 0%), bct + nang-cao sạch tuyệt đối. *(Chi tiết "S1 = 0" đã bị kiểm chứng vòng 6 đính chính — S1 có 1 ca biên; tổng đúng 23 lượt. Xem mục 35.)* Nhiều ca là từ lai giản–phồn （職員， 规則， 攝影机） — vết nhiễm lẻ của đợt soạn track chính S2–S3. Phạm vi rà DT2-030 thu hẹp còn stage chính S2–S4.
- **H16 (lỗi lan từ mục gốc xuống câu) — ỦNG HỘ MỘT NỬA.** Truy 31/33 lượt: chỉ 2 lượt (6%) nằm ở mục gốc, 25 lượt (81%) ở câu. Mẫu "1 gốc → nhiều câu" là thật nhưng là chuyện của đúng một cụm 遛狗 (gốc sai ở nang-cao S2 + 16 lượt hạ nguồn = 55% thiệt hại). 11 mục còn lại lỗi sinh ngay tại câu: 3 mục gốc đúng mà câu sai, 7 mục không có mục gốc nào để sửa. Sửa gốc + sinh lại câu giảm tối đa ~68% — **liều thuốc chung phải là cổng QA từ điển ở tầng câu** (đã ghi vào DT2-024).

## 33. Kiểm chứng vòng 5 — đo lại số sóng 5 + đếm lại sổ (xong 06:23, 09/12/2026)

Chi tiết đầy đủ: `verification-round5.md` (dữ liệu trung gian `work5/`). Sổ đã cập nhật DT2-022, DT2-024.

1. **JA "cách đọc sai 0%" — ĐỨNG VỮNG.** Bể độc lập 1.721 mục, mẫu 150 đối chiếu JMdict: 0 ca sai; hai ca suýt bị oan （五分/十分） kiểm lại ngay trong file gốc — app đúng theo nghĩa đang dạy. (Cận trên 95% của tỉ lệ sai thật ≈ 2% theo mẫu.)
2. **Pinyin "33 lượt / 13 mục" — lõi đứng, sai 3 chi tiết.** 10/12 mục khớp nguyên văn; **成为 chỉ sai 1 lượt, không phải 3** → tổng đúng **31 lượt / 12 mục**. Dạng sửa 咖哩 trong báo cáo gốc (gā lí) chỉ là biến thể colloquial — entry chính CC-CEDICT là kā lǐ; 栅栏 dạng đúng zhàlán. Mẫu 300 âm tiết ngoài danh sách lỗi: 0 lỗi sót. DT2-024 đã sửa số + dạng sửa.
3. **Romaji "17 mục phá lệ" — KHÔNG ĐỨNG VỮNG.** Số 17 chỉ tái lập bằng chính regex mù của đợt gốc (mù với âm dài ū và một phần họ おお). Dân số âm dài thật: **477 mục**; app có quy ước ngầm nhất quán *theo nguyên âm* (ū macron 91/0, ā 10/0; ō viết liền 271/15, ē 117/8) — hai ví dụ "phá lệ điển hình" thực ra theo đúng quy ước đó. Phần lệch thật chỉ còn **7 mục ō-macron gốc Nhật**. DT2-022 đã viết lại bằng chứng và hạ P2 → P3.
4. **Số đếm sổ:** đợt 1 khớp toàn bộ (155 mục · 12/73/66/4 · Nhóm A 52/88 — khớp đầu sổ và mục 18). Đợt 2: vòng 5 đọc bản trước khi phần quét đầu mối lỏng được cộng lên đầu sổ; **trạng thái hiện tại đã khớp: 30 mục · 0/10/13/7 (sau khi DT2-022 hạ mức) · trạng thái 27/2/1**. Tổng hai sổ: **185 mục**.

## 34. Kiểm furigana/cách đọc cấp câu tiếng Nhật (xong 06:26, 09/12/2026) — LÀN SÓNG 6 HOÀN TẤT

Chi tiết đầy đủ: `ja-furigana-check.md` (dữ liệu + script tái chạy được ở `ja-furigana-work/`). App **không có furigana ruby từng từ** — dạng duy nhất là cặp `target` (câu kanji) + `reading` (toàn câu hiragana): **3.001 cặp phân biệt (4.371 lượt lưu trữ)**. Kiểm bằng phân đoạn DP (kho từ app đã kiểm chứng + JMdict + bộ sinh dạng chia, gồm bộ sinh thể ない/ば/bị động/khả năng dựng riêng đợt này) + rà tay mọi ca máy không tái tạo được.

**Kết quả: 10 ca sai thật = 0,33% số cặp** (17/4.371 lượt lưu trữ). 2.978 cặp máy kiểm chứng đúng; 12 ca rà tay đúng (tên riêng/thương hiệu — Yubao → ゆばお, Wi-Fi → わいふぁい); 1 ca biến thể ký hiệu tương đương. Ca nặng nhất: ví dụ của 意見 ghi cách đọc câu là **きけん** — tức 危険 "nguy hiểm" — trong khi cách đọc cấp từ của chính từ đó là いけん đúng. Các ca còn lại chủ yếu là chuỗi reading không khớp câu của chính nó (mất âm tiết て/ん/え, thừa す, rơi trợ từ, sai thì) — và đáng chú ý: vài ca câu mẫu *khác* của cùng từ lại ghi đúng, tức lỗi nằm ở từng bản ghi, không ở dữ kiện từ. Khoảng trống cấu trúc: **16 câu pattern là loại câu duy nhất không có trường reading**. Độ phủ phép kiểm ≈100% ký tự kanji khi hợp nhất các từ điển; giới hạn đã ghi thẳng: phép kiểm chứng minh reading tái tạo được từ cách đọc chuẩn, không bắt được ca dùng cách đọc hợp lệ nhưng sai ngữ cảnh (rủi ro thấp).

4 mục mới vào sổ đợt 2 (DT2-031…034): sửa 10 ca · **cắm cổng kiểm tầng câu vào QA** (cấp từ đạt 0% sai mà cấp câu vẫn lọt — cùng lớp thiếu cổng với phía ZH ở DT2-024) · bổ sung reading cho 16 câu pattern · thống nhất ký hiệu hàng ヴァ. Tổng hai sổ: **189 mục**.

## 35. Kiểm chứng vòng 6 — đo lại số sóng 6 (xong 06:30, 09/12/2026)

Chi tiết đầy đủ: `verification-round6.md`. Sổ đã cập nhật DT2-030, DT2-031.

1. **Furigana JA — ĐỨNG VỮNG.** Kiểm nguyên văn cả 10 ca trong dữ liệu gốc: 10/10 xác nhận (gồm ca 意見 → きけん và ca 家 → い ở stage 1); số 17 lượt lưu trữ khớp cơ chế nhân đôi example/examples[0]. Một đính chính mô tả không đổi kết luận: ca いただき thực tế là *thừa một い chèn vào* (いただいき). Đếm lại độc lập "16 câu pattern thiếu reading": đúng 16.
2. **Phiên âm câu ngữ pháp EN cụt 11/16 — ĐỨNG VỮNG** bằng định nghĩa độc lập khác (đếm từ, không dùng ngưỡng cũ): trùng từng câu, cả 11 ca dừng đúng từ cuối mệnh đề đầu. DT2-028 nguyên trạng.
3. **Phồn thể — SỐ CŨ SAI, đã sửa.** Đo bằng bảng OpenCC + quét mọi chuỗi JSON: **23 lượt / 14 ký tự / 18 câu** (không phải 21/12/16). Hai vòng trước cùng sót 2 ca vì bảng suy từ CC-CEDICT tự loại chúng: 於 ở stage-1 w-108 (ca biên thành ngữ) và 奬 ở stage-2 w2-063 (nhiễm thật). Phân bố đúng: S1:1 · S2:11 · S3:7 · S4:4 — khẳng định "stage 1 sạch" sai ở tầng câu ví dụ; kết luận chính vẫn đứng (toàn bộ ở examples, lessons/readings sạch, hai track phụ sạch, câu nhân bản 4 nơi = 8/23 lượt). **Bài học cổng: cổng giản/phồn phải dùng bảng OpenCC, không dùng bảng suy từ CC-CEDICT** (đã ghi vào DT2-030).
4. **H13 hai họ sản xuất — chiều mới ủng hộ một phần.** Cấu trúc trường của object câu ví dụ đồng nhất 100% ở cả 3 họ (không tách ở tầng câu); độ dài câu tách bct rất rõ (trung bình 8,49 ký tự, trần cứng 16, 0% câu ≥20) nhưng nang-cao (10,02) nằm giữa, gần main (10,88). Đường chia hai họ thật ở tầng mục từ, yếu hơn ở tầng câu; bct là họ có khuôn câu chặt nhất. Không mục sổ nào đổi.
5. **Số đếm sổ đợt 2 — KHỚP TOÀN BỘ.** Đếm lại độc lập từ thân sổ: 34 mục · 0/10/15/9 · trạng thái 31/2/1 — đúng như đầu sổ. Đợt 1 cũng đã khớp ở vòng 5. Sau 6 vòng kiểm chứng, cả hai sổ đang tự nhất quán.

## 36. Vòng giả định thứ tư H17–H20 (xong 06:31, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round4.md` (script tái chạy được ở `h4-work/`). Kết quả: **3 ủng hộ (2 kèm đính chính) · 1 bị bác.** Hai phát hiện đã vào sổ đợt 2 (DT2-035, DT2-036).

- **H17 (kho câu EN loãng) — ỦNG HỘ, mạnh.** 1.576 câu thuộc 8 khung (62% token) chỉ luân chuyển **43 types** từ vựng xung quanh (đã thay từ đích bằng token giữ chỗ) so với 2.091 types của câu tự do; rarefied types @3.000 token: 43 vs 1.160; MATTR 0,265 vs 0,794. Điểm tinh tế: ở cấp từng câu câu khung chỉ nghèo hơn −7% — sự loãng nằm ở cấp toàn kho: đọc hàng trăm câu mà vốn từ xung quanh gần như không mở rộng. → DT2-036 (P2).
- **H18 (lỗi cách đọc câu JA tập trung ở file lõi viết tay) — ỦNG HỘ ở mức tín hiệu mạnh.** Tỉ lệ sai ở japaneseCourse.ts 1,056% (3/284 cặp) vs words.json 0,257% (7/2.719) — gấp 4,1×; nhưng n = 10 sự kiện, Fisher p = 0,061 chưa qua ngưỡng 0,05 — ghi rõ là tín hiệu mạnh, chưa phải bằng chứng cứng. Ca nặng nhất （意見→きけん） nằm ở course.
- **H19 (gloss không nhất quán vượt 5%) — ỦNG HỘ, đính chính mẫu số.** Trên nhóm headword có ≥2 bản ghi gloss (nhóm duy nhất *có thể* không nhất quán giữa các nơi): ZH **61,8%** (42/68), JA **28,4%** (33/116) — vượt xa 5%; trên toàn bộ từ vựng chỉ 2,5%/2,1%. Mức độ phần lớn lành tính (đổi thứ tự nghĩa, thêm nghĩa phụ/ghi chú); mâu thuẫn thật: ZH 2 ca (1 ca là ghi chú phát âm nằm sai trường `meaningVi` ở thẻ foundation của 我）, JA 0 ca. EN đặc biệt: 192 từ course lõi và 1.314 từ words.json **rời nhau hoàn toàn** — 0% không nhất quán theo cấu trúc, nhưng hai kho từ song song không bao giờ đối chiếu chéo. (Census gloss độc lập đang chạy ở làn riêng — sẽ đối chiếu hai phép đo khi về.)
- **H20 (khai thấp knownPercent tập trung theo file readings) — BỊ BÁC.** Khai thấp có ở cả 4 file readings chính (23/32 bài); ANOVA F(3,28) = 1,42 không ý nghĩa, chỉ 13% phương sai nằm giữa các file. **Phát hiện phụ đáng giá hơn giả định:** 64 bài readings của 2 track phụ khai knownPercent = **100 phẳng ở 100% bài** (giá trị giữ chỗ), cao hơn đo thật tới +35,9 điểm — bệnh ngược với track chính và nguy hiểm hơn về hiển thị → DT2-035 (P1).

## 37. Census nhất quán gloss 3 ngôn ngữ (xong 06:32, 09/12/2026) — đối chiếu với H19

Chi tiết đầy đủ: `gloss-consistency-census.md` (script + dữ liệu tái chạy được ở `gloss-work/`; 5.467 cặp headword–gloss đã trích, 225 nhóm không nhất quán rà tay 100%). Đã vào sổ đợt 2: DT2-037 (P2).

Tỉ lệ gloss khác nhau ở mức chuỗi trên headword xuất hiện ≥2 nơi: **ZH CORE 53,7%** (36/67; toàn bộ nguồn gồm radicals + gloss inline: 74,5%) · **JA 43,0%** (64/149) · **EN 33,3%** (6/18 — mẫu lặp rất nhỏ vì hai kho từ EN gần như rời nhau). Sau rà tay phân tầng: phần lớn là tầng (a) vô hại (stage/track sau rút gọn bằng đồng nghĩa); **đáng lo (tầng b + c) còn 19 nhóm**: ZH 9 · EN 3 · JA 7 — tương đương ~4–6% nhóm đa bản ghi mỗi ngôn ngữ. **4 ca mâu thuẫn thật (tầng c):** 羊 gloss "dương" (âm Hán–Việt thay nghĩa) · 喂 hai nghĩa "alô"/"cho ăn" không ghi chú đa nghĩa · 几 nghĩa bộ thủ thay nghĩa từ · EN book hai từ loại/nghĩa tách đôi không ghi chú. Mẫu hình hệ thống: gloss radicals/kanji là nghĩa của *bộ thủ/chữ*, gloss words.json là nghĩa của *từ* — hai vai không được phân biệt trong dữ liệu; JA mất phân biệt kính ngữ ở thẻ kanji （母）; lỗi thu hẹp "nước lọc" cho 水 lặp ở cả JA và EN.

**Đối chiếu H19 (mục 36):** hai phép đo độc lập khác phạm vi trích (H19: ZH 61,8% trên 68 headword, JA 28,4% trên 116; census: ZH CORE 53,7%/67, JA 43,0%/149) — mẫu số khác nhau nhưng cùng kết luận: đa số headword đa bản ghi khác gloss ở mức chuỗi, phần đáng lo sau rà tay ~4–6%, mâu thuẫn thật đếm trên đầu ngón tay và đã liệt kê đủ ở DT2-037.

## 38. Kiểm ngữ pháp toàn bộ câu tiếng Anh bằng LanguageTool (xong 06:33, 09/12/2026) — LÀN SÓNG 7 HOÀN TẤT

Chi tiết đầy đủ: `en-grammar-check.md` (script + dữ liệu tái chạy được ở `en-grammar-work/`; LanguageTool 6.6 đã xoá để tiết kiệm ổ, tải lại khi cần). Phạm vi: **3.004 câu EN duy nhất** hướng người học (2.627 câu ví dụ words.json 4 stage + 380 câu englishCourse.ts + 4 foundation). Trước khi tin kết quả đã kiểm độ nhạy: LanguageTool bắt đủ 6/6 câu sai kinh điển của người học Việt gieo thử.

**Kết quả: 0 lỗi ngữ pháp thật / 3.004 câu** — không một lỗi thì, hoà hợp chủ–vị, mạo từ, giới từ hay dạng động từ nào trong câu mẫu. Đây là tầng sạch nhất toàn đợt kiểm toán. Chỉ 40 câu (1,3%) bị gắn cờ, rà tay 100%: 22 dương tính giả (tên riêng Việt Nam, thương hiệu, thuật ngữ + 2 quy tắc LT tự sai), 13 ca phong cách không tính lỗi, 1 gợi ý dấu câu trên lựa chọn đúng. **Ca sai thật duy nhất (DT2-038, P3): 7 câu khuôn** trích nguyên dạng lowercase của từ điển cho 7 ngày trong tuần ("monday" thay vì "Monday") — rà toàn bộ 749 câu cùng khuôn xác nhận chỉ 7 ca này dính. Điểm cộng ghi nhận: lựa chọn roleplay sai có chủ đích ở S4 bị LT bắt đúng quy tắc — distractor hoạt động đúng thiết kế; toàn bộ lựa chọn đúng + câu NPC đều sạch. Giới hạn đã ghi thẳng: "0 lỗi" là 0 trong tầm bắt của LanguageTool mức default (yếu ở collocation hẹp, không kiểm mạch lạc liên câu); 17 câu hỏi story là tiếng Việt nên đã loại khỏi corpus.

## 39. Census độ phủ audio toàn lượng (xong 06:39, 09/12/2026)

Chi tiết đầy đủ: `audio-coverage-census.md` (script + số liệu tái chạy được ở `audio-census-work/`). Đã vào sổ đợt 2: DT2-039 (P1), DT2-040 (P3).

**ZH gần như tuyệt đối:** 8.052 tham chiếu path trực tiếp, **0 gãy** — từ vựng 100% · câu ví dụ 100% · bài đọc 100% · đoạn readings 99,7% · step nghe 97,7%; manifest ZH 97/97 = 100%. Thiếu cục bộ duy nhất: 1 đoạn readings (stage-1 r-t7) + 14 step nghe.

**EN/JA sụp sau stage 1:** tổng trúng manifest EN **12,7%** (589/4.633 text), JA **23,0%** (1.218/5.303). Stage-1 words phủ 100% cả hai — dấu vết chế độ "core" của script sinh audio; nhưng **câu ví dụ words.json: 5.346 câu duy nhất trúng đúng 1** (EN 0/2.627 · JA 1/2.719), **từ vựng stage 2–4: EN 0/994 · JA 25/1.020 (2,5%)**. Câu ví dụ dạng tuple của course (EN 1,0% · JA 4,7%) thiếu có tính cấu trúc: script sinh audio trích text bằng regex theo tên trường nên *không nhìn thấy hàng tuple* — chạy full cũng không tự phủ. Theo code, vùng thiếu rơi xuống Web Speech của thiết bị (không im lặng trừ khi trình duyệt thiếu giọng) — tức người học EN/JA qua stage 1 nghe giọng máy cho gần như mọi nội dung. Script đã có sẵn chế độ full en/ja: vùng trống là **chưa chạy sinh full**, không phải thiếu cơ chế. Phụ: **66 file mồ côi** (0,8% tồn kho) + 16 mục manifest thừa; toàn bộ 8.463 file có 0 file rỗng.

## 40. Kiểm chứng vòng 7 — đo lại số sóng 7 (xong 06:39, 09/12/2026)

Chi tiết đầy đủ: `verification-round7.md` (script + dữ liệu tái chạy được ở `work7/`). **Kết quả: 5/5 khẳng định ĐỨNG VỮNG — không mục sổ nào phải đổi số.**

1. **EN "0 lỗi ngữ pháp / 3.004 câu" — đứng vững ở mức kiểm nghiêm hơn.** Trích độc lập 2.989 câu, mẫu hệ thống 499 câu chạy lại LanguageTool ở mức `picky`: 169 match gồm 162 gợi ý dấu ngoặc cong + 7 typo đã rà tay (5 dương tính giả đã biết, wifi/endeavour là phong cách) — **0 match thuộc nhóm GRAMMAR**. Lỗi thật duy nhất bị bắt lại là "friday" viết thường — chính DT2-038. Ghi chú phụ: văn xuôi báo cáo gốc ghi "893 câu khuôn", hai lần trích độc lập đều cho **749** — đã sửa trong DT2-038 và mục 38 (7 ca dính không đổi).
2. **Census gloss — đứng vững.** 4/4 ca mâu thuẫn tầng (c) xác nhận nguyên văn; mẫu số ZH CORE 67 khớp tuyệt đối; tử số thô 41 trừ đúng 5 ca đồng hình biến điệu mà census đã công bố loại trừ （一般/一起/不但/照顾/看来） = 36 → 53,7% — census đếm thận trọng hơn số thô, không đếm thiếu theo hướng có lợi.
3. **H17 "43 types" — thứ hạng giữ nguyên bằng phương pháp đo khác** (biến thể RAW thiên vị *có lợi* cho nhóm template vẫn thua 5/5 chỉ số). Vi mô: "43" tính cả token giữ chỗ — types từ thật là 42 (phía tự do 2.090); hai phía cùng +1 nên kết luận và DT2-036 nguyên trạng.
4. **H20 phụ (DT2-035) — khớp từng số thập phân:** 64 bài track, tập giá trị khai = {100} duy nhất; lệch nhất +35,9 tại nang-cao stage-1 r-nc-t2 (đo thật 64,1%); trung bình nang-cao S1 +14,9, bct S1 +4,0.
5. **Số đếm sổ đợt 2 — khớp toàn bộ** tại thời điểm đọc (38 mục · 0/11/17/10 · 35/2/1); hai mục DT2-039/040 của census phủ audio cộng vào ngay sau đó, đầu sổ đã đồng bộ lên 40 mục.

## 41. Vòng giả định thứ năm H21–H24 (xong 06:40, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round5.md` (script tái chạy được ở `h5-work/`). Kết quả: **1 ủng hộ · 1 ủng hộ tín hiệu/bác lỗi thật · 1 bị bác · 1 chia đôi.** Ba phát hiện đã vào sổ đợt 2 (DT2-041…043).

- **H21 (lớp dịch VI của ZH có lỗi số/tên riêng ≥0,5%) — ỦNG HỘ ở tín hiệu thô, BỊ BÁC ở lỗi thật.** Đo 4.881 cặp: lệch tên riêng **0 ca**; lệch giá trị số ≥2 ở 138 ca (2,83%) nhưng rà tay 100% thì 137 ca là quy ước địa phương hoá đúng （星期五 = "thứ Sáu" do lệch hệ đếm tuần, 双方 → "hai bên", chục/rưởi) hoặc giới hạn parser. **Lỗi dịch số thật: đúng 1 ca (0,02%)** — 五百块钱 (500 tệ) dịch thành "ba nghìn tệ" (3.000), sai 6 lần, ngay trong câu dạy chuyển tiền → DT2-041 (P2). Bài học cổng: kiểm dịch tự động mà không mã hoá các quy ước này sẽ báo động giả ~99%.
- **H22 (phủ audio giảm theo thứ tự sản xuất) — BỊ BÁC.** ZH phủ mp3 100% ở mọi nguồn — hai track phụ (họ mới nhất) ở mức *cao nhất*. Gradient chỉ tồn tại ở EN/JA theo stage (stage-1 100% → EN stage 2–4 = 0%, JA 4,7%/1,5%/1,2%): đợt audio chỉ phủ EN/JA ở stage-1 + course, ~994 từ EN và ~1.015 từ JA stage 2–4 chưa từng có mp3; câu ví dụ EN/JA không có cơ chế mp3 ở bất kỳ stage nào. Phát biểu đúng này khớp DT2-039.
- **H23 (hai kho EN trùng khái niệm) — ỦNG HỘ.** 16 cặp xác nhận cứng theo tiêu chí của vòng giả định (reservation↔book, consequently↔therefore, perspective↔viewpoint, manager↔manage, delayed↔delay...), ước tính ~26–36 cặp tính cả đồng nghĩa gần. *(Kiểm chứng vòng 8 thắt tiêu chí theo nghĩa chính: còn 13 cặp cứng — 5 đồng nghĩa thật + 8 họ từ; 3 cặp bị loại là va nét nghĩa phụ. Xem mục 46.)* Hai schema không có trường tham chiếu chéo nào — FSRS/IRT tính như hai mục độc lập → DT2-042 (P2).
- **H24 (bệnh khung nghèo lây sang ZH/JA) — JA ỦNG HỘ mạnh, ZH BỊ BÁC.** JA: **một khung duy nhất** chiếm 1.360/2.720 câu (50,0%) — câu ví dụ thứ hai của 100% số từ có câu thứ hai — chỉ luân chuyển 13 types xung quanh, tập trung hơn cả EN → DT2-043 (P2). ZH sạch hẳn: khung lặp chỉ phủ 3,4% câu. Bệnh khung là của EN/JA — hai ngôn ngữ đi qua pipeline sinh câu theo khuôn; ZH đi đường khác và sạch.

## 42. Quét đối khớp bản dịch VI của ZH + JA (xong 06:41, 09/12/2026) — LÀN SÓNG 8 HOÀN TẤT

Chi tiết đầy đủ: `translation-alignment-sweep.md` (script + dữ liệu tái chạy được ở `trans-work/`). Phạm vi: **5.702 cặp duy nhất ZH** (stage chính + 2 track) và **3.043 cặp JA**, kiểm 5 tín hiệu máy (lệch số · lệch tên riêng · sót ký tự CJK/kana trong bản dịch · tỉ lệ độ dài bất thường · thiếu dịch), rà tay 100% ca gắn cờ thực chất.

**Tỉ lệ sai thật: ZH 4/5.701 ≈ 0,07% · JA 0/3.043 = 0%** trong tầm tín hiệu. Ca nặng nhất trùng khớp với H21 (mục 41) bắt độc lập: dialogue nang-cao stage-2, chuyển **500** tệ cho mẹ bị dịch thành "ba nghìn tệ" — sai 6 lần trong câu dạy chuyển tiền (mọi cặp 五百 khác đều dịch đúng). Ba ca còn lại (đều ZH): 收款 để nguyên chữ Hán chưa dịch trong 2 bản dịch (cùng track bct stage-2), và 初一 dịch "lớp sáu" (đúng tương đương: lớp 7). DT2-041 đã gộp cả 4 ca. Phần lớn cờ là dương tính giả có hệ thống đã phân loại rõ: lệch số thứ trong tuần là quy ước đúng; 1.360 ca "sót kana" của JA là khuôn trích nguyên văn từ đang dạy theo thiết kế; 1 trường `vi` chứa ghi chú "Sai trợ từ thời gian." là nội dung bài bắt lỗi có chủ đích. Giới hạn ghi thẳng: máy chỉ bắt lệch dạng tín hiệu — dịch sai nghĩa mà giữ nguyên số/tên/ký tự thì ngoài tầm kiểm này.

**Đối chiếu H21:** hai phép đo khác phạm vi (4.881 vs 5.702 cặp ZH) cùng bắt đúng ca tiền là ca sai số duy nhất; phép quét rộng hơn tìm thêm 3 ca thuộc hai tín hiệu mà H21 không đo (sót chữ Hán chưa dịch, quy đổi cấp học). Lớp dịch là lớp sạch thứ hai toàn đợt kiểm, sau ngữ pháp câu EN.

## 43. Census giá trị giữ chỗ trên mọi trường số khai báo (xong 06:45, 09/12/2026)

Chi tiết đầy đủ: `placeholder-census.md` (script + số liệu tái chạy được ở `ph-work/`). Quét **20 tên trường số** (13 trong JSON nội dung + 7 trong file .ts), lập phân bố cho 46 cặp (nhóm file × trường) JSON và 13 cặp TS trên toàn bộ words/lessons/readings/curriculum của ZH chính + 2 track + EN + JA.

**Kết luận: giữ chỗ xác nhận đúng 1 trường duy nhất — chính ca đã biết** `knownPercent` ở readings 2 track ZH (DT2-035), không phát hiện thêm trường nào khác. Census bổ sung cho DT2-035 hai bằng chứng mới: (1) *bằng chứng cấu trúc* — mọi bài track đều có newWords nằm trong chính văn bản nên tỉ lệ thật không thể bằng 100% ở bất kỳ bài nào, vậy mà 64/64 khai đúng 100, và giá trị hiển thị nguyên văn cho người học ("% quen thuộc", `StoriesScreen.ts:106`); (2) đo lại độc lập bằng phân đoạn theo vốn từ đã dạy: bct 78,8–98,6 (lệch TB +8,7), nang-cao 61,5–94,6 (lệch TB +15,5), ca nặng nhất r-nc-t2 lệch +38,5 — cùng độ lớn với số của kiểm chứng vòng 7 (+35,9) bằng phương pháp khác. Các trường phẳng còn lại đều vô hại theo thiết kế (`level` là nhãn dải gán theo file, `stage` phẳng vì mỗi file một stage); xp/coinReward/strokes biến thiên thật.

Hai quan sát phụ: trường `frequency` có cụm sentinel — 15 từ mang đúng 1.000.000 và 12 từ mang 9.999 (mặc định khi tra corpus trượt); hiện vô hại vì chưa code nào đọc, nhưng là mìn cho mọi lần sắp xếp theo tần suất tương lai → DT2-044 (P3). Và EN/JA gần như không khai báo metadata số nào (chỉ unitId/id/stage) — không có gì để giữ chỗ, nhưng cũng đồng nghĩa hai ngôn ngữ đó không có tín hiệu độ khó ở tầng dữ liệu.

## 44. Vòng giả định thứ sáu H25–H28 (xong 06:45, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round6.md` (dữ liệu trung gian tái chạy được ở `h6-work/`). Kết quả: **2 ủng hộ · 2 bị bác.** Sổ đã cập nhật DT2-024, DT2-043, DT2-044.

- **H25 (lỗi pinyin tập trung ở câu nhân bản) — BỊ BÁC.** Dò lại 28 lượt lỗi tầng câu (khớp đính chính vòng 5): 42,9% nằm ở câu nhân bản so với tỉ lệ nền 36,0% của toàn kho câu (5.420 mục) — chênh 1,19×, đa số lỗi (57,1%) ở câu xuất hiện 1 lần. Không có đường tắt: DT2-024 vẫn phải quét toàn kho. Ngoại lệ rẻ duy nhất: câu ví dụ 遛狗 nhân bản ×5 — sửa 1 chuỗi gỡ 5 lượt.
- **H26 (khung JA chiếm một nửa trải nghiệm nghe) — ỦNG HỘ.** Khung 会話で「§」をよく使います。chiếm **1.360/2.720 lượt phát câu ví dụ = 50,0%** (51,1% theo proxy thời lượng ký tự). Manifest JA chứa **0/2.720 câu ví dụ** — 1.360 câu khung là 1.360 text phân biệt, đều do Web Speech tổng hợp tại máy. Một nửa trải nghiệm nghe câu ví dụ JA là một khuôn duy nhất qua giọng máy — tăng trọng số DT2-043; thay câu khung không tốn chi phí audio sinh sẵn.
- **H27 (bệnh giữ chỗ còn ở trường số khác) — ỦNG HỘ.** Kiểm 3 trường nghi vấn nhất: `frequency` (ZH words) nhiễm nặng — sentinel 1.000.000 ×15 từ và 9.999 ×12 từ trên các từ rất thường gặp （公交车， 银行卡， 快递， 联系， 感谢， 人工智能...; trung vị thật của trường chỉ 1.027), **cộng khối phẳng 150 ở 45/65 từ (69%) của track nang-cao stage-1** (phần census giữ chỗ chưa gắn cờ — đã bổ sung vào DT2-044). Hai trường còn lại sạch: xp biến thiên có cấu trúc theo stage; durationMin bằng chứng yếu/chưa kết luận.
- **H28 (nhiễu trắc nghiệm đúng trong ngữ cảnh khác) — BỊ BÁC.** Quét toàn bộ bài tập tĩnh ZH (780 MCQ lessons + 261 pattern slots + 301 MCQ readings): **0 ca**. Lý do cấu trúc: không tồn tại MCQ options dạng pinyin (0/780) và words.json chứa 0 cặp mục từ dị âm tách riêng nên "gloss của âm khác" không tồn tại thành chuỗi để bốc làm nhiễu; 88 MCQ chạm đa âm đều dùng nhiễu không liên quan. Giới hạn ghi thẳng: bài tập sinh tại runtime bởi picker nằm ngoài dữ liệu tĩnh — rủi ro tương tự chỉ có thể phát sinh ở đó, gắn với việc sửa YL-023 theo lớp.

## 45. Quét đối khớp bản dịch EN→VI (xong 06:46, 09/12/2026)

Chi tiết đầy đủ: `en-translation-sweep.md` (script + dữ liệu tái chạy được ở `en-trans-work/`). Phạm vi: 4.314 cặp thô → **2.996 cặp duy nhất** (words.json 4 stage: 2.627 · englishCourse.ts: 356 · foundation: 13), áp cùng khung 5 tín hiệu với bản quét ZH/JA (mục 42); loại trừ có ghi số: 20 lựa chọn roleplay sai có chủ đích, ~1.330 gloss cấp từ (thuộc census gloss), câu hỏi không có phía EN. Rà tay 100% ca gắn cờ các nhóm số/tên/sót-dịch/trùng-dịch + mẫu nhóm độ dài; kiểm phụ riêng ánh xạ thứ trong tuần Anh–Việt: 0 cờ.

**Kết quả: 0 lỗi thật / 2.996 cặp = 0%** trong tầm tín hiệu — ngang JA (0%), sạch hơn ZH (0,07%) trong cùng khung đo. Không có ca nặng nhất vì không có ca sai thật nào; các ca "suýt soát" đều đứng vững khi rà tay (giờ viết bằng chữ, "fortnight" → "hai tuần", "thousands of" → "hàng nghìn"...). Toàn bộ cờ là dương tính giả có hệ thống (lớp mạo từ a/an ↔ "một", số ẩn được nói rõ trong bản Việt, artifact của bộ phân tích tiếng Việt; 21 ca "sót tiếng Anh" đều là từ vay/thuật ngữ chuẩn). **Lớp dịch của cả 3 ngôn ngữ đến đây đã kiểm xong: EN 0% · JA 0% · ZH 0,07% (4 ca, DT2-041).** Giới hạn giữ nguyên: máy không phán được dịch sai nghĩa mà giữ nguyên các tín hiệu.

## 46. Kiểm chứng vòng 8 — đo lại số sóng 8 (xong 06:49, 09/12/2026) — LÀN SÓNG 9 HOÀN TẤT

Chi tiết đầy đủ: `verification-round8.md` (script tái chạy được ở `work8/`). Sổ đã sửa DT2-042, DT2-043.

1. **Phủ audio — đứng vững gần như tuyệt đối.** EN tổng đo lại 587/4.633 = 12,67% vs công bố 589 (lệch 2 trúng ở một nhóm trường course; mẫu số 4.633 tái dựng khớp từng nhóm, mọi nhóm khác khớp từng đơn vị). Câu ví dụ words.json 1/5.346, từ vựng EN stage 2–4 0/994, file mồ côi đúng 66 với phân bố khớp tuyệt đối — DT2-039/040 nguyên trạng.
2. **Bản dịch — 4/4 ca xác nhận nguyên văn.** Tổng cặp đo lại lệch nhẹ do phạm vi trích (ZH 5.480 vs 5.702: bản quét gốc ghép cả cặp roleplay cấp step trong lessons.json, words.json khớp từng số; JA 3.028 vs 3.043) — tỉ lệ lỗi ZH vẫn 0,07%, DT2-041 nguyên trạng. Sắc thái ghi nhận: ca 初一→"lớp sáu" có phán quyết mức độ khác nhau giữa hai đội đo (H21 xếp quy ước, bản quét xếp lỗi nhẹ; dữ kiện khớp, chính meaningVi của mục từ cũng ghi "lớp sáu").
3. **H23 "16 cặp trùng EN" — giữ 13/16.** Tiền đề xác nhận (giao headword = 0; 16 cặp tồn tại đúng vị trí, gloss nguyên văn). Theo tiêu chí nghĩa chính: 5 đồng nghĩa thật + 8 họ từ = **13 cặp cứng**; 3 cặp loại (project↔capstone hẹp hơn; efficient↔save, achieve↔acquire chỉ va nét nghĩa phụ) — và chính mẫu rà tay của H23 cũng từng xếp 3 cặp này là không trùng. DT2-042 đã sửa 16 → 13; kết luận lõi (trùng thật + 0 tham chiếu chéo) không đổi.
4. **H24 khung JA — đúng về chất, tử số lệch 2:** đo lại 1.360/2.720 = 50,0% và 100% số từ có đúng một câu khung (công bố 1.358/49,9%). DT2-043 đã sửa vi mô.
5. **Số đếm sổ đợt 2 — khớp ở trạng thái hiện tại, chênh lệch đã truy rõ:** ảnh chụp lúc giao việc là 43 mục; DT2-044 cộng vào giữa lúc vòng 8 chạy và đầu sổ đồng bộ cùng lượt — đếm lại hiện tại **44 mục · 0/12/20/12 · 41/2/1**, khớp toàn bộ. Không có lỗi đếm.

## 47. Census chính tả headword tiếng Anh (xong 06:51, 09/12/2026)

Chi tiết đầy đủ: `en-spelling-census.md` (script + dữ liệu tái chạy được ở `spelling-work/`). Phạm vi: 1.608 mục trích → **1.576 headword phân biệt** (words.json đúng 1.314: S1 320 · S2 306 · S3 349 · S4 339; englishCourse lõi đúng 192; + 50 lựa chọn pattern + 52 ví dụ IPA). Đối chiếu hợp nhất CMUdict + dwyl words_alpha + danh sách LanguageTool = 438.505 dạng; rà tay 100% ca gắn cờ ở cả hai lớp kiểm (ngoài mọi từ điển, và lớp nghiêm ngặt ngoài CMUdict).

**Kết quả: 0 lỗi chính tả thật / 1.576 = 0%** ở cả 4 stage. Kiểm phụ cũng sạch: 7 thứ trong tuần viết hoa đúng ở vị trí headword (lỗi viết thường của DT2-038 chỉ nằm trong câu khuôn, không phải ở từ điển từ vựng), 0 bất thường chuỗi thô. Chỉ 6 headword bị gắn cờ vì từ điển nguồn thiếu phủ — đều là từ hiện đại hợp lệ (cybersecurity, interoperability, microgrid, KPI, onboarding, webcam); lớp rà nghiêm ngặt có 18 token, tất cả đều là từ chuẩn. Không phát sinh mục sổ mới. **Lớp từ vựng EN đến đây đã kiểm đủ ba mặt: chính tả 0% · IPA 0,25% (4 ca) · gloss thuộc DT2-037.**

## 48. Vòng giả định thứ bảy H29–H32 (xong 06:54, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round7.md` (trung gian + script tái chạy được ở `h7-work/`). Kết quả: **0 ủng hộ · 3 bị bác · 1 bị bác ở nghĩa lỗi dữ liệu.** Không phát sinh mục sổ mới; một phát hiện phụ chờ đối chiếu với làn kiểm stroke chuyên sâu đang chạy.

- **H29 (chính tả EN tập trung ở stage 4) — BỊ BÁC.** Đo độc lập toàn bộ 1.506 headword: 0 lỗi thật ở mọi stage (khớp census chính tả, mục 47). 6 ca gắn cờ đều là thuật ngữ công nghệ vắng mặt trong từ điển cũ. Không có gradient theo stage — cái tăng theo stage là từ vựng kỹ thuật, ngược dấu dự đoán.
- **H30 (phủ stroke phản chiếu phủ audio) — BỊ BÁC.** Phủ stroke theo ký tự headword: **cả 4 stage chính đều 100%** (285/285 · 320/320 · 359/359 · 342/342) — không gradient như audio. Điểm thiếu thật nằm ở 2 track phụ: bct 89,9% · nang-cao 90,8% (hợp nhất 929 ký tự: 94,8%) — phạm vi vá nếu cần là ~48 ký tự của track, không phải stage 2–4. (Chờ làn kiểm stroke chuyên sâu xác nhận cơ chế + tính đúng sai trước khi quyết có vào sổ hay không.)
- **H31 (phân tích bộ thủ lệch nguồn chuẩn >2%) — BỊ BÁC ở nghĩa lỗi dữ liệu.** Dân số 833 ký tự được dạy: so với **Make Me a Hanzi, 0/833 lệch** trường radical; nhất quán nội bộ 1.057/1.057. So với Unihan kRSUnicode lệch thô ~2,3–2,6% nhưng rà tay 100% ca lệch là **khác biệt quy ước hệ thống** (MMAH gán theo thành phần giản thể, Unihan giữ gán Khang Hy theo phồn thể) — 0 ca sai ngẫu nhiên. **Ghi nhớ cho các đợt kiểm sau: dữ liệu bộ thủ của app là bản sao trung thực của Make Me a Hanzi; "lệch Unihan" là lựa chọn quy ước, không phải lỗi — đừng gắn cờ lại.**
- **H32 (bệnh hai họ sản xuất có ở EN) — BỊ BÁC.** Ba chiều đo đều ngược hoặc hoà: số trường/mục words.json 8,0 vs course 7 khoá; tỉ lệ thiếu trường lõi 0% cả hai phía; gloss có ghi chú cùng bậc. Không có vết chia kiểu H13. Họ course chỉ giàu hơn ở tầng unit (grammar/patterns/story). **Bệnh hai họ là bệnh riêng của ZH**; vấn đề thật của hai kho EN vẫn là headword rời nhau + trùng khái niệm không tham chiếu chéo (DT2-042), không phải lệch schema.

## 49. Kiểm chứng vòng 9 — đo lại số sóng 9 (xong 06:54, 09/12/2026)

Chi tiết đầy đủ: `verification-round9.md` (script tái chạy được ở `work9/`). **Kết quả: 5/5 khẳng định ĐỨNG VỮNG — không mục sổ nào phải đổi số.**

1. **Bản dịch EN "0 lỗi / 2.996 cặp" — đứng vững.** Đếm lại: words.json và course khớp từng số; foundation 14 thay vì 13 → tổng 2.997 (+1, đã truy rõ: 4 card đối âm foundation, tiêu chí "cụm/câu" của bản gốc loại một card). Mẫu hệ thống 400 cặp bằng bộ tín hiệu độc lập: 55 cờ, rà tay 100% → **0 ca sai thật**.
2. **Census giữ chỗ "chỉ 1 trường" — đứng vững.** Quét lại 5 trường tự chọn (xp, coinReward, frequency, level, strokes): chỉ `level` phẳng theo file — đúng ca census đã kê là nhãn dải theo thiết kế. **Sentinel khớp tuyệt đối cả 3 số:** 1.000.000 ×15 · 9.999 ×12 · khối phẳng 150 ở nang-cao stage-1 = 45/65 (69,2%). DT2-035/044 nguyên trạng.
3. **H26 khung JA 50,0% — đứng vững tuyệt đối:** 1.360/2.720 (340/340 từ mỗi stage có đúng 1 câu khung).
4. **H28 "0 ca nhiễu đúng ngữ cảnh khác" — đứng vững:** mẫu rà tay 100 MCQ chạm đa âm (gồm toàn bộ 41 MCQ rủi ro cao nhất) → 0 ca; đếm lại khung bài tập khớp (lessons 779 vs 780 do dạng lưu trữ, readings 301 khớp tuyệt đối).
5. **Số đếm sổ đợt 2 — khớp toàn bộ:** 44 mục liên tục · 0/12/20/12 · 41/2/1, đúng như đầu sổ.

## 50. Kiểm dữ liệu nét chữ — phát hiện P0 của đợt 2 (xong 06:55, 09/12/2026) — LÀN SÓNG 10 HOÀN TẤT

Chi tiết đầy đủ: `stroke-data-check.md` (script + số liệu tái chạy được ở `stroke-work/`). Đã vào sổ đợt 2: DT2-045 (P0), DT2-046 (P3).

**Dữ liệu đúng tuyệt đối, tính năng chết toàn bộ.** App dùng thư viện ngoài `hanzi-writer` ^3.7.3, dữ liệu là 1.495 file JSON trong `public/strokes/` (nội dung hanzi-writer-data, gốc Make Me a Hanzi), nạp qua `charDataLoader` tự viết (`src/utils/hanziWriterHelper.ts`), dùng ở 3 màn hình (DuoLesson, HanziLab, LangLab cho Kanji). Kiểm đúng/sai: mẫu 345 ký tự đối chiếu bản tải tươi — khớp tuyệt đối 345/345 (số nét, đường SVG, medians); 1.495/1.495 file hợp lệ. Độ phủ trên đĩa: ZH stage 1–4 100%, 85/85 chữ luyện viết 100%, JA 100 Kanji 100% sau fallback Shinjitai của app; 2 track 89,3% (thiếu 48 chữ — DT2-046, khớp H30); bộ thủ 85,3% (giới hạn của nguồn chuẩn).

**Nhưng mọi loader trong code đều xin file tên `<ký tự>.json`, trong khi 1.495/1.495 file trên đĩa mang tên `#U<hex>.json`** — quy ước khớp **0 file**, và tên `#U…` không thể truy cập qua HTTP vì `#` là ký tự fragment. Đã rà vite.config, sw.js, _headers, workflow deploy, toàn bộ src/scripts: không tồn tại cơ chế ánh xạ/đổi tên ở bất cứ đâu. Hệ quả: mọi lần mở HanziWriter đều 404 → rơi vào fallback tĩnh ở cả 3 màn hình — **toàn bộ tính năng chiếu thứ tự nét + quiz viết chết với 100% ký tự** dù dữ liệu nằm ngay trong bundle và đúng tuyệt đối. Test sẵn có của repo (khẳng định 100/100 file Kanji theo quy ước `<ký tự>.json`) lẽ ra phải trượt trên cây này — cần đối chiếu log CI để hiểu vì sao không bắt, hoặc cây deploy có khác cây đã kiểm. Giới hạn bằng chứng đã ghi vào DT2-045: kết luận suy từ trạng thái đĩa + code trên bản sao repo; cần Anti xác nhận cây deploy/log CI trước khi kết luận về bản live. Cách sửa rẻ: đổi tên file về `<ký tự>.json` + bổ sung 48 ký tự track + test nạp thật qua HTTP.

## 51. Kiểm chứng vòng 10 — tái chứng minh P0 stroke + đo lại sóng 10 (xong 06:56, 09/12/2026)

Chi tiết đầy đủ: `verification-round10.md` (trung gian tái chạy được ở `/tmp/v10/` của máy kiểm). **Kết quả: P0 XÁC NHẬN độc lập · 3/3 khẳng định còn lại đứng vững · số đếm sổ khớp toàn bộ.**

1. **P0 stroke (DT2-045) — XÁC NHẬN bằng mọi tầng bằng chứng độc lập:** (a) code nguyên văn — loader duy nhất ở `hanziWriterHelper.ts:88-92` xin `strokes/${encodeURIComponent(c)}.json`, preload ở contentLoader cùng quy ước, grep toàn repo 0 chuỗi `#U`/0 cơ chế rename, `package.json` không có gói dữ liệu thay thế; (b) đếm đĩa độc lập: 1.495 file, **0 file** khớp quy ước code xin; (c) **chứng minh sống qua HTTP** — server tĩnh trỏ vào `public/`: URL quy ước code (`/strokes/%E4%B8%80.json`) trả **404**; URL tên file thật (`/strokes/#U4e00.json`) bị client cắt fragment, server nhận `GET /strokes/` và trả listing HTML thay vì JSON; file chỉ tới được qua `%23U4e00.json` (200, JSON thật) — đường không code nào sinh ra; (d) fallback cả 3 màn hình đều là tĩnh (mặt chữ + dòng "chưa có dữ liệu"/"bỏ qua viết") — chiếu nét + quiz viết chết 100% ký tự; (e) phép tương đương test repo bằng script: **trượt 100/100** Kanji (cùng 100 ký tự trúng 100/100 theo tên `#U`). Workflow deploy có `npm test` trước build — trên cây này CI phải đỏ ở test đó hoặc cây deploy khác cây kiểm; điều kiện mở duy nhất còn lại là đối chiếu cây deploy/log CI thật (Anti).
2. **Chính tả EN "0/1,576" — đứng vững:** mẫu độc lập 200 headword stage 3–4 đối chiếu wordlist khác hẳn (308.472 dạng): 4 cờ, rà tay 0 ca sai thật (onboarding + 3 từ ghép gạch nối hợp lệ).
3. **H30 phủ stroke track — đứng vững tuyệt đối:** đếm lại 400/448 = 89,3%; bct 232/258 = 89,9% · nang-cao 247/272 = 90,8% — khớp từng số thập phân.
4. **Số đếm sổ đợt 2 — khớp toàn bộ:** 46 mục liên tục · 1/12/20/13 · trạng thái 43/2/1, đúng như đầu sổ.

## 52. Census toàn vẹn tham chiếu tài nguyên (xong 06:59, 09/12/2026)

Chi tiết đầy đủ: `asset-integrity-census.md`. Đã vào sổ đợt 2: DT2-047 (P3).

Tổng quát hoá phát hiện stroke — quét hai chiều mọi họ tài nguyên tĩnh (tham chiếu trỏ tới file không tồn tại / file không tham chiếu nào chạm tới):

- **Content JSON (niêm phong .ybc): sạch tuyệt đối cả hai chiều** — 49 file, 0 gãy, 0 mồ côi; mọi mẫu đường dẫn động (stage × loại × track × ngôn ngữ) mở rộng đều trúng file thật.
- **File gốc public (sw.js, manifest, robots.txt, _headers): sạch** — 0 gãy, 0 mồ côi.
- **Font: app không đóng gói webfont nào** — không có `@font-face` ở bất cứ đâu. *(Đính chính từ lượt kiểm chứng độc lập, mục 54: CSS có khai `'Be Vietnam Pro'` đứng đầu chồng font UI tại `src/styles/app.css:52` — khai nhưng không có đường nạp nào nên không bao giờ tải được; xem DT2-048.)*
- **Audio: đối chiếu chéo** — 3/3 manifest tồn tại và được gọi đúng mẫu; phần trong họ đã có ở DT2-039/040.
- **Ảnh/icons: 2/4 file mồ côi (94,6% dung lượng của họ)** — `og-yubao-world.png` (1200×630, 130 KB) không có thẻ `og:`/`twitter:` nào trong toàn repo để dùng tới: chia sẻ qua Zalo/Facebook/Messenger không có ảnh xem trước (→ DT2-047); `icon-512.png` không được manifest khai. Cách vá rất rẻ.
- **Hai kết luận trấn an:** tham chiếu gãy = 0 ở mọi họ ngoài strokes (không có ca "code xin file không tồn tại" thứ hai), và quét tên file toàn `public/` ngoài strokes cho 0 tên chứa ký tự đặc biệt — bệnh tên mã hoá gãy qua HTTP là duy nhất của họ strokes, không lây.

## 53. Vòng giả định thứ tám H33–H35 (xong 07:01, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round8.md` (trung gian tái chạy được ở `h8-work/`). Kết quả: **3/3 BỊ BÁC** — không phát sinh mục sổ mới; cả ba bệnh đã biết đều khoanh đúng phạm vi đã vào sổ, không lan thêm.

- **H33 (bệnh lệch quy ước tên file còn ở họ khác) — BỊ BÁC.** Hai họ nghi vấn nhất được kiểm độc lập: icons/manifest của HTML (2 tham chiếu đều tồn tại 2/2) và toàn bộ 49 đường dẫn nội dung do code sinh theo mẫu (49/49 tồn tại). Kiểm phụ manifest audio: 1.704/1.704 tham chiếu tồn tại. Vụ strokes là ca đơn độc — khớp kết luận của census tài nguyên (mục 52).
- **H34 (test suite còn khẳng định khác bị cây hiện tại vi phạm) — BỊ BÁC.** Đối chiếu tĩnh 8 nhóm khẳng định file/dữ liệu trong 16 file test: **7 nhóm đạt sạch** (manifest audio, 12 bài Chặng 0, kho ZH 1.315 từ/0 trường rỗng/0 audio thiếu, reading JA 0 vi phạm, IPA EN 0 vi phạm, khử trùng stage JSON 0 trùng). Đúng **1 điểm trượt duy nhất: file nét Kanji 0/100 — chính DT2-045**, không có điểm thứ hai. (Giới hạn: không chạy được vitest tại máy kiểm — đối chiếu tĩnh; câu hỏi "vì sao CI không bắt" trong DT2-045 vẫn mở.)
- **H35 (còn chỉ số hiển thị giữ chỗ ngoài knownPercent) — BỊ BÁC.** Truy ngược 3 chỉ số nghi vấn nhất tới dữ kiện nguồn: "Thi thử X%" lưu từ bài thi thử thật; "223 bộ thủ · 698 chữ hình thanh" ở HanziLab tuy viết cứng trong template nhưng khớp tuyệt đối dữ liệu đếm trực tiếp (223 mục bộ thủ; chữ hình thanh đúng 698/1.442); tiến độ node LearningPath tính từ hồ sơ hoàn thành thật. **knownPercent (DT2-035) vẫn là ca khai khống hiển thị duy nhất.**

## 54. Lượt kiểm chứng độc lập của census tài sản — đồng thuận + 1 phát hiện mới (xong 07:01, 09/12/2026)

Mục này là lượt chạy độc lập thứ hai của cùng census ở mục 52 (chạy lại từ đầu trên cây thật, không dùng số của lượt trước): **mọi con số của mục 52 khớp**, và lượt này bổ sung các họ lượt trước chưa nêu (audio kiểm từng mục, SFX, quét quy ước tên) + 1 phát hiện mới (font). Chi tiết đã ghi vào chính file `asset-integrity-census.md`.

**Kết luận tổng quát: ngoài strokes, không họ nào có tham chiếu gãy** (code xin file không tồn tại = 0 ở mọi họ). Content .ybc: 49 file, 0 gãy, 0 mồ côi — sạch tuyệt đối hai chiều. Audio: 3/3 manifest được gọi đúng mẫu, kiểm từng mục (EN 566 · JA 1.053 · ZH 85) 0 mục trỏ file thiếu; quét 6.744 đường dẫn phân biệt nhúng trong content JSON — 100% là mp3, 0 gãy (phủ nội dung thấp của EN/JA là chuyện DT2-039, không phải gãy tham chiếu). SFX không có file (tổng hợp bằng WebAudio oscillator). Quét quy ước tên: ngoài strokes, **0 tên file trong public/ chứa ký tự không truy cập được qua HTTP** — không có họ thứ hai cùng bệnh `#U`.

Hai phát hiện mới đã vào sổ: họ ảnh/icons **mồ côi 2/4 file (94,6% dung lượng họ)** — ảnh OG 130 KB không có bất kỳ thẻ meta og:/twitter: nào trong repo (tính năng xem trước khi chia sẻ chưa từng được nối dây) và icon-512 không được khai trong manifest (DT2-047, P3); font **'Be Vietnam Pro' khai đứng đầu chồng font UI nhưng không tồn tại đường nạp nào** (không @font-face/file/link, CSP còn chặn Google Fonts) — giao diện luôn chạy font hệ thống thay vì font thiết kế (DT2-048, P3). *(Phần font của mục này đã bị bác bỏ và DT2-048 đã rút lại — font nạp qua gói @fontsource import ở `src/main.ts`, census rà sót cơ chế này. Xem mục 56.)*

## 55. Census fallback im lặng toàn app (xong 07:03, 09/12/2026)

Chi tiết đầy đủ: `silent-fallback-census.md` (29 điểm fallback được rà từ 180 điểm catch + 60+ `.catch()` trong src, phân loại (a) hợp lệ theo thiết kế / (b) nuốt lỗi hệ thống / (c) chưa kết luận). Đã vào sổ đợt 2: DT2-049 (P1, nguy cơ), DT2-050 (P2, nguy cơ).

**Kết quả: nhóm (b) đúng 2 ca — cả hai đều là ca đã biết, không phát hiện thêm ca (b) mới chứng minh được.** DT2-045 được xác nhận lại bằng số (0/223 ký tự writingChars khớp quy ước loader) và mở rộng sắc thái: kanji ở LangLab dùng cùng helper + cùng kho nên chết 100% như 3 màn hình ZH, và fallback ở đó còn cho "đánh dấu đã nhớ" mà không hề viết. DT2-039 được lượng hoá theo lượt dùng thực tế: EN trúng manifest 320/3.941 text (8%), JA 366/4.079 (9%) — khoảng 91% lượt nghe thực tế là Web Speech (khung đo khác census phủ nên số khác DT2-039, cùng kết luận), cộng cache `null` vĩnh viễn cả phiên khi manifest fetch lỗi một lần.

**Ca nặng nhất ngoài hai ca đã biết (DT2-049):** `src/services/db.ts:127` — IndexedDB mở lỗi thì app rơi lặng lẽ sang DB trong RAM: toàn bộ tiến độ/thẻ FSRS/cài đặt mất sạch khi reload, không banner/log/cờ nào. Xếp nhóm (c) vì chưa có bằng chứng tỉ lệ kích hoạt trên máy thật, nhưng là fallback duy nhất có thể gây mất dữ liệu không cứu được — đề xuất nghiệm thu máy thật ưu tiên (học vài thẻ → reload → kiểm tiến độ; thử chế độ riêng tư xem có cảnh báo không — hiện: không). **Điểm mù hạ tầng (DT2-050):** contentVault gộp mọi lỗi nạp thành `null` + throttle 40 fetch/30s tự kích hoạt được — nếu .ybc gãy, họ 20+ điểm `.catch(() => [])` ở các màn hình ZH sẽ rỗng lặng lẽ như "chưa có nội dung". Census cũng tái phát hiện độc lập vụ bảng xếp hạng 100% đối thủ giả (đã có ở nhóm trẻ em/phụ huynh đợt 2) và kiểm chứng các điểm lành: audio ZH khoẻ (6.745 tham chiếu, 0 file thiếu; 1.315/1.315 từ có audio), giáo trình 2 track đầy đủ, AI Tutor là nội dung prebaked cố ý và công khai (không phải fallback lén; `workers/gemini-proxy.ts` là bề mặt chết nên dọn). Báo cáo nguồn có nguyên tắc chung 7 điểm — cốt lõi: mọi fallback phải có bộ đếm lần rơi, tầng vault phải phân biệt "không có dữ liệu" với "nạp lỗi", và UI phải có dấu hiệu giảm cấp.

Hai ghi nhận bổ sung từ lượt xử lý của Gaia: (1) **chấm nói tự xác nhận** — khi không có Web Speech ASR (code tự nêu Safari/Firefox thuộc nhóm này) hoặc ASR lỗi một lần, bài nói chuyển thành thu WAV → tự nghe → tự bấm xác nhận → ghi ĐẠT không qua kiểm chứng phát âm; cơ chế đã biết từ đợt 1, census bổ sung điều kiện kích hoạt và cách kiểm rẻ nhất: app tự phơi trạng thái ở chip chẩn đoán tại ProfileScreen ("Chấm giọng ASR: ✓ / Fallback WAV") — mở trên iPhone đích là biết ngay. (2) `loadLangStageWords` nuốt lỗi thành mảng rỗng không log — lành trên cây này (đường nội dung đã kiểm 49/49) nhưng là điểm mù quan sát: nếu fetch gãy thật, EN/JA sẽ trông như "stage ít nội dung" thay vì báo lỗi; đưa vào brief sửa cùng đợt bỏ im lặng cho fallback.

## 56. Vòng giả định thứ tám, lượt độc lập thứ hai — và một mục sổ bị rút lại (xong 07:04, 09/12/2026)

Chi tiết đầy đủ: `hypothesis-round8.md` (lượt 2 bổ sung vào cùng file với lượt 1 của mục 53, không ghi đè; số thô ở `h8r-work/`). Kết quả lượt 2: **H33 bị bác · H34 bị bác · H35 (theo định nghĩa fallback được giao ở lượt này) được ủng hộ.** Một phát hiện đã vào sổ (DT2-051) và **một mục sổ bị rút lại (DT2-048)**.

- **H33 — BỊ BÁC, đồng thuận với lượt 1.** Không có ca thứ hai của bệnh lệch quy ước: 4.324 ID từ (0 trùng), 7 chuỗi ngày đều ISO, 8.398 tham chiếu audio quét toàn repo → 0 trỏ file thiếu; icons/content/manifest khớp lượt 1 từng số (2/2 · 49/49 · 1.704/1.704). Riêng họ font: tên họ khớp CSS và **có import ở `src/main.ts:1–12`** — điểm này dẫn thẳng tới việc rút DT2-048 (dưới đây).
- **H34 — BỊ BÁC, đồng thuận và rộng hơn lượt 1.** Trích 16 file test / 532 `expect(`; 13 nhóm khẳng định tĩnh đều đạt — kể cả tái lập logic `mergeUnitWords`: EN totalMerged **1.506 ≥ 1.480**, JA **1.529 ≥ 1.480**, ZH 1.315 từ (0 rỗng, 0 MP3 thiếu), topicId 1–28 0 vi phạm, kana 46/46, kanji 100, IPA 44. Điểm trượt tĩnh duy nhất vẫn là Kanji stroke 0/100 (DT2-045). Khẳng định logic/generator nằm ngoài tầm kiểm tĩnh, đã ghi rõ.
- **H35 — ĐƯỢC ỦNG HỘ ở ca chính:** giao diện tại điểm nghe ghi **"phát âm bản xứ"** trong khi manifest MP3 chỉ trúng EN 320/1.314 từ (24,4%), JA 365/1.360 (26,8%), câu ví dụ EN 0/1.313 · JA 1/1.359 — phần còn lại là Web Speech của thiết bị, tín hiệu duy nhất là nhãn giọng ở màn Profile, không gắn từng lần phát → DT2-051 (P2), mặt ghi nhãn của cùng gốc với DT2-039. Hai ca phụ chỉ ủng hộ một phần và đều đã có trong sổ: icon PWA khai mỏng (DT2-047) và JA hiển thị bằng chồng font Noto Sans SC, không có Noto Sans JP (DT2-020). Kiểm phụ bác: .ybc seal/unseal khớp thuật toán, round-trip 49/49; ảnh minh họa từ không tồn tại dạng fallback giấu.
- **DT2-048 BỊ RÚT LẠI:** lượt này kiểm họ font thì thấy `src/main.ts:1–12` import tường minh `@fontsource/be-vietnam-pro` (vietnamese + latin, 400–800) và `@fontsource/noto-sans-sc`, cả hai gói có trong `package.json` — font được Vite đóng gói tự host, CSP `font-src 'self'` không chặn. Gaia kiểm lại trực tiếp trong code và xác nhận: **census tài sản đã rà sót cơ chế nạp qua gói npm** (chỉ tìm @font-face/file/link trong public/ và CSS). DT2-048 đã sửa thành mục rút lại kèm lý do, giữ làm vết kiểm toán, không tính vào tổng hiệu lực. Đây là ca thứ hai một phát hiện của chính đội kiểm bị vòng/lượt sau bác bỏ bằng bằng chứng code (sau vụ romaji ở vòng 5) — và là lý do các lượt độc lập tiếp tục tồn tại.

## 57. Thăm dò bản live + kiểm chứng vòng 11 + phân tích sâu DB (xong 07:08, 09/12/2026) — LÀN SÓNG 12 ĐANG CHẠY

Chi tiết: `live-probe.md` · `verification-round11.md` · `db-fallback-deepdive.md`. Sổ đã đính chính DT2-045, DT2-046, DT2-049.

**Thăm dò bản live — kết quả bác bỏ quan trọng nhất của đợt kiểm: DT2-045 KHÔNG gãy trên live.** Bản live là build thế hệ v10 (sw live `yubao-lang-v10`; cây repo đã tiến lên v11, chưa deploy — diff toàn file sw chỉ khác đúng dòng đó). Trên live, file nét được phục vụ theo tên ký tự thật (`/strokes/一.json` → 200, nội dung giống hệt từng byte file `#U…` tương ứng trong repo; tên `#U…` trên live → 404) — bước đổi tên đã xảy ra ở một khâu ngoài cây repo, và repo không chứa bước đó. **DT2-045 đã đọc lại thành: hồi quy P0 đang chờ ở lần deploy kế tiếp từ cây repo hiện tại — chặn deploy cho tới khi đưa bước đổi tên vào trong repo + test nạp thật đạt.** Các điểm live còn lại khớp repo: vault `.ybc` 3 file đại diện đều 200 niêm phong đúng (đường .json thuần 404 đúng thiết kế — điểm mù DT2-050 vẫn là nguy cơ cấu trúc, chưa phải sự cố), 3/3 manifest audio tồn tại kích thước trùng từng byte, trang chủ 0 thẻ og (DT2-047 đúng trên live), và **DT2-046 đúng trên live** （专/仓/伙 404 mọi dạng tên).

**Kiểm chứng vòng 11 — 4/4 xử lý xong:** (1) việc rút DT2-048 được xác nhận độc lập là đúng — font nạp thật qua gói `@fontsource` import ở `main.ts` (cả hai census tài sản đều rà sót lớp import này); (2) census fallback đứng vững (đếm lại đúng 180 dòng catch; ca DB trong RAM đúng nguyên văn, cộng đường rơi thứ hai khi `indexedDB` không tồn tại; 0 file nào khác biết trạng thái fallback); (3) lượng hoá lượt nghe của DT2-039 khớp tuyệt đối cả 4 số (EN 320/3.941 = 8,1% · JA 366/4.079 = 9,0%); (4) số đếm sổ khớp toàn bộ ở trạng thái hiện hành (51 mã, 50 mục hiệu lực).

**Phân tích sâu DT2-049:** chỉ 2 đường rơi, cả hai ở lúc mở DB; catch nuốt mọi lý do không phân biệt, không log; quyết định fallback chốt cứng cho cả phiên (lỗi thoáng qua ở giây đầu đầu độc cả buổi học); lỗi giữa phiên thành unhandled rejection im lặng; mất dữ liệu không đồng đều (chỉ lõi ZH trong IDB — ZH trắng trong khi EN/JA còn nguyên) và **chế độ Khách mặc định mất trắng không đường cứu**; app không gọi `navigator.storage.persist()`. Điều kiện kích hoạt khả dĩ nhất: DB hỏng sau khi iOS giết tiến trình (một khi hỏng thì rơi vĩnh viễn trên máy đó), rồi tới trình duyệt nhúng Zalo/Messenger. Bộ 5 test nghiệm thu trên iPhone đích đã có trong báo cáo nguồn, điểm quyết định là ép openDB fail bằng Block All Cookies.

## 58. Vòng giả định thứ chín H36–H38 (xong 07:09, 09/12/2026) — LÀN SÓNG 12 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round9.md` (script tái chạy được ở `h9-work/`). Kết quả: **2 ủng hộ · 1 bị bác.** Đã vào sổ: DT2-052 (P3).

- **H36 (lớp kana) — ỦNG HỘ nguyên vẹn, lớp sạch tuyệt đối:** hiragana đúng 46/46, katakana đúng 46/46 (0 thiếu/thừa/trùng, romaji Hepburn lệch 0, thứ tự gojūon khớp 100%, dakuten/handakuten chuẩn); quiz nhận diện lấy nhiễu từ chính hai bảng, lọc theo romaji ≠ đáp án → 0 khả năng sinh ký tự không tồn tại. Hai ghi nhận phụ không vào sổ: pool nhiễu gộp hai bảng nên ~3,4% câu (≈29%/lượt 10 câu) có 2 nút đáp án trùng romaji nhau (trùng hiển thị, không sai đáp án); lượt quiz đầu luôn là 10 hiragana cố định (seed 41), katakana chỉ vào pool sau khi bấm chơi lại.
- **H37 (ngưỡng điểm bất khả thi) — BỊ BÁC.** Rà toàn bộ hằng số ngưỡng code + content: 351 trường xp (25–60) + 351 coinReward (30–100), 0 âm, 0 cực trị vô lý; XP sàn 15/bài nên nhiệm vụ ngày 30 XP luôn đạt bằng 2 bài; thi thử đạt ở ≥70% (12/16 câu); placement ZH cần 2/3 mỗi stage, EN/JA chỉ cần ≥1; trần Yubao Score cộng đúng 120 và mọi mẫu số đều dưới dung lượng thật. Ghi nhận phụ: giải Kim Cương cần 4.000 XP/tuần (~10–23 bài/ngày — cực nặng nhưng khả thi), và khoảng XP của đối thủ giả [480, 1.380] nằm *dưới* ngưỡng vào giải — thêm một biểu hiện của bệnh bảng xếp hạng giả đã có trong sổ.
- **H38 (trường số nét khai tay lệch dữ liệu nét) — ỦNG HỘ sát ngưỡng: lệch 2/186 = 1,08%.** Dân số đính chính: trường `strokes` dạng số chỉ có ở `radicals.json` (223 mục); 186 mục có cả hai nguồn; 2 ca lệch （廴 3 vs 2 · 瓦 5 vs 4) đều là khác biệt quy ước Kangxi vs Make Me a Hanzi — đúng mẫu hình H31, không phải lỗi gõ, nhưng tạo mâu thuẫn nội bộ giữa số nét hiển thị và hoạt họa nét; cộng 37 mục khai mà không có file nét để đối chiếu → DT2-052 (P3), cổng kiểm chốt theo hanzi-writer-data chạy cùng lượt DT2-045/046.

## 59. Kiểm chứng vòng 12 — đo lại số sóng 12 (xong 07:11, 09/12/2026)

Chi tiết đầy đủ: `verification-round12.md`. **Kết quả: 4/4 khẳng định ĐỨNG VỮNG — không mục sổ nào phải đổi số.**

1. **Bản live không đổi so với lúc thăm dò:** sw.js vẫn `yubao-lang-v10` (chưa deploy v11); `/strokes/一.json` vẫn 200, đúng 373 bytes, đối chiếu `cmp` giống hệt từng byte với file `#U4e00.json` trong repo; tên dạng `#U…` vẫn 404. Không có diễn biến mới trên live giữa hai lần đo.
2. **H38 khớp tuyệt đối:** đếm lại độc lập — 223/223 mục bộ thủ có trường số nét; 186 mục có cả hai nguồn; 37 mục khai mà không có file; lệch đúng 2/186 = 1,08%, đúng hai ca （廴・瓦）, không có ca thứ ba.
3. **Trích dẫn code của phân tích sâu DT2-049 đúng nguyên văn:** db.ts dòng 115–135 có đúng hai đường rơi như mô tả; `resetDbHandle` chỉ được gọi trong 3 file test, 0 lời gọi ngoài test; grep `storage.persist|storage.estimate` toàn src: **0 kết quả** — app không gọi persist().
4. **Số đếm sổ đợt 2 khớp toàn bộ:** 52 mã liên tục, 0 trùng, 0 thiếu; hiệu lực 51 mục = 1/13/22/15; trạng thái 45/5/1 + 1 đã rút — khớp đầu sổ ở mọi con số.

## 60. Truy vết delta v11 — nguồn gốc tên file `#U<hex>` (xong 07:12, 09/12/2026)

Chi tiết đầy đủ: `v11-delta-forensics.md`. Đã bổ sung vào DT2-045. Giới hạn: bản sao repo không có `.git`, mtime đồng nhất theo lúc sao chép snapshot — không đọc được commit, kết luận dựa trên đối chiếu file + thăm dò live.

**Delta v11 so với live v10 chỉ có đúng hai thứ:** (a) bump `CACHE_NAME` v10→v11 trong sw.js (diff toàn file: một dòng); (b) toàn bộ thư mục strokes bị thay bằng bộ dữ liệu **cùng nội dung, khác quy ước tên**. Mọi lớp còn lại khớp live (vault version, content niêm phong, manifest audio trùng từng byte, trang chủ).

**Tên `#U<hex>` không đến từ upstream và không đến từ repo.** Gói gốc hanzi-writer-data@2.0.1 (9.580 file) đặt tên theo ký tự — file 一.json của upstream đúng 373 B, khớp từng byte với cả bản live lẫn file `#U4e00.json` trong cây （語・水 cũng khớp tuyệt đối); Make Me a Hanzi cũng không dùng `#U`. Trong repo: chuỗi `#U` xuất hiện 0 lần ở code/docs, build chỉ niêm phong content và sao chép `public/` nguyên văn, workflow không rename, 3 script trong `scripts/` không script nào chạm strokes; loader, prefetch và test của repo đều theo quy ước tên ký tự. **Khả dĩ nhất (tin cậy trung bình–cao): bộ 1.495 file (~15,6% upstream) được trích bằng một script dùng một lần ngoài repo — không được commit — tự đặt tên đầu ra `'#U' + hex` để giữ tên file thuần ASCII; thư mục kết quả bị chép nguyên vào `public/strokes/` thay thế bộ tên ký tự, không ai đối chiếu loader/test.** Hệ quả phụ nhất quán: cây v11 nhiều khả năng chưa từng qua cổng CI đầy đủ, vì workflow có `npm test` trước build mà test strokes trên cây này trượt 100/100.

## 61. Báo cáo hợp nhất của đội kiểm chứng + các lượt độc lập thứ hai (nhận 07:14, 09/12/2026)

Chi tiết: `verification-round10.md` (báo cáo hợp nhất) + `verification-round11.md` + `hypothesis-round8.md`/`hypothesis-round9.md` (lượt 2). Đã vào sổ: DT2-053 (P1, nguy cơ), DT2-054 (P2), DT2-055 (P3), DT2-056 (P1, nguy cơ — hợp nhất với H40 ở mục 62); bổ sung bằng chứng cho DT2-005, DT2-035, DT2-051.

Đội kiểm chứng (coordinator vòng 10) chạy tiếp các lượt độc lập sau khi nộp vòng 10 và gửi báo cáo hợp nhất muộn. Các kết quả chính ngoài những gì các mục trước đã ghi:

- **DT2-051 được kiểm chứng vòng 11 xác nhận toàn bộ:** 34 dòng chứa "bản xứ" trong src + 6 điểm cùng tính chất ngoài danh sách đầu; tỉ lệ trúng manifest khớp tuyệt đối 4/4 (từ EN 24,4% · JA 26,8% · câu ví dụ EN 0/1.313 · JA 1/1.359); đường `/api/tts` chỉ tồn tại ở môi trường DEV.
- **DT2-047 đứng vững** (header PNG của icon-512 đo thật 512×512, 0 tham chiếu; grep og neo thuộc tính meta = 0 — grep thô cho 3 hit giả từ đuôi `log:`/`watchdog:`).
- **Lượt giả định thứ hai (đánh số H36–H39 trong báo cáo nguồn — KHÁC bộ H36–H38 của mục 58):** bảng xếp hạng là mô phỏng 100% tại client và *kiến trúc thật bị chính firestore.rules cấm* (bổ sung DT2-005); họ ghi storage nuốt lỗi im lặng (→ DT2-056, mục 62); knownPercent phẳng-100 xuất hiện cả ở track chính 70/96 bài (bổ sung có cờ đối chiếu vào DT2-035 — chờ lượt đo phân định ở sóng 14) + thanh thị giác Chặng 0 (→ DT2-055); service worker cache-first không vô hiệu hoá + hai nhịp phiên bản lệch nhau (→ DT2-054). Đề xuất R9-A về lệch tên doc sao lưu đám mây → DT2-053 (P1, nguy cơ — cần Anti đối chiếu rules đã deploy).

## 62. Vòng giả định thứ mười H39–H41 (xong 07:15, 09/12/2026) — LÀN SÓNG 13 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round10.md` (script + dữ liệu tái chạy được ở `h10-work/`). Kết quả: **2 ủng hộ · 1 bị bác.** Đã vào sổ: DT2-056; đính chính DT2-046.

- **H39 (lệch live↔repo còn ở bề mặt khác) — BỊ BÁC ở mức byte:** nhân bản hàm niêm phong trong vite.config và đối chiếu **toàn bộ 49/49 file .ybc byte-identical**; 6/6 file public nguyên văn byte-identical; mp3 đối chiếu HEAD + tải trọn đều khớp. Tổng độ lệch live↔repo vẫn đúng 2 điểm đã biết (phiên bản sw + tên file strokes — và đó là lệch *tên*, nội dung byte-identical). Lớp nội dung của cây repo không trôi chút nào so với live.
- **H40 (kho localStorage hỏng im lặng như DT2-049) — ỦNG HỘ về cơ chế, đính chính điều kiện kích hoạt:** 100% điểm ghi tiến độ phía localStorage nuốt lỗi (`catch { // ignore }`, có chú thích trong code cho thấy đội phát triển biết mà chọn im lặng); 0 kiểm tra đọc-lại/log/cờ. Nhánh "đầy quota" bị bác — mọi kho có trần cứng, dấu chân chỉ vài chục KB; kích hoạt thật là storage bị chặn/bị xoá. Phía localStorage không có đệm RAM nên mất ngay trong phiên → DT2-056 (P1, nguy cơ), hợp nhất với lượt độc lập thứ hai của đội kiểm chứng (34/34 lần ghi storage nuốt lặng + 11 điểm `db.put` không try/catch trong srsEngine).
- **H41 (hai danh sách thiếu bộ thủ là một) — ỦNG HỘ chính xác từng ký tự:** danh sách 37 của H38 chứa trọn danh sách 32 của DT2-046, phần bù đúng 5 ký tự biến thể bộ thủ ở khối Radicals Supplement/Extension A. Nguyên nhân lệch mẫu số: census gốc của DT2-046 gom ký tự bằng regex chỉ khớp khối CJK cơ bản. **DT2-046 đã đính chính: bộ thủ thiếu 37 (không phải 32), phủ 83,4% (không phải 85,3%); hợp nhất 992/1.082 = 91,7%.**

## 63. Kiểm chứng vòng 13 + đo phân định knownPercent (xong 07:19, 09/12/2026)

Chi tiết: `verification-round13.md` + `knownpercent-tiebreak.md` (script + bảng từng bài ở `kp-tiebreak-work/`).

**Kiểm chứng vòng 13: 6/7 đứng vững nguyên vẹn · 1 đúng về chất nhưng sai chi tiết đơn thuốc · 0 số hiệu lực đổi.**
- DT2-053 khớp nguyên văn (rules khoá `backup_v2`, code ghi `backup_v3`, payload khớp mọi ràng buộc còn lại).
- **DT2-054 — đơn thuốc trong sổ sai:** handler activate của sw.js xoá mọi cache *trừ* CACHE_NAME và *trừ* AUDIO_CACHE, mà /audio/ + /strokes/ ghi vào chính AUDIO_CACHE → **bump CACHE_NAME không purge được cache nét/audio**; đã sửa mục: phải đổi chiến lược cache /strokes/ hoặc đổi tên AUDIO_CACHE trong cùng bản phát hành.
- DT2-055 khớp nguyên văn (cả hai màn đều có biểu thức ép; sắc thái: EN là 0/5 chứ không phải 0/4).
- DT2-056 khớp (34 điểm ghi storage; 17 điểm liên quan tiến độ, 17/17 nuốt lỗi; trần ngân hàng lỗi 60/80 xác nhận).
- Đính chính DT2-046 khớp tuyệt đối (223/186/37; cả 5 ký tự khối phụ đều trong danh sách thiếu).
- **Live vẫn không đổi:** sw.js live vẫn v10 (Last-Modified 08/12 12:11 GMT), diff với repo đúng một dòng — cửa sổ chặn deploy của DT2-045 còn nguyên. Số đếm sổ khớp ở mọi con số.

**Đo phân định knownPercent track chính — mâu thuẫn đã giải xong.** Phép đo tái lập nguyên văn quy ước của các lượt trước (kiểm chứng tái lập khớp chính xác: lệch TB −2,83). Ba kết luận: (1) "70/96 bài track chính" là **lỗi mẫu số trong câu hợp nhất của Gaia** — số 70/96 là của toàn kho 96 bài 3 track (71 bài khai 100 = 64 track phụ + 7 bài stage-1 track chính); văn bản gốc của lượt 2 ghi đúng; (2) kết luận gốc "track chính khai thấp" **đúng** ở 25/32 bài (lệch TB −2,83, nặng nhất stage-3 −4,48); phân bố dứt khoát: khai 100 = 7/32 (đều stage-1, 7/7 đo thật đúng 100,0) · thấp hơn đo >2 = 19/32 · khớp ±2 = 4/32 · cao hơn đo >2 (không phải 100) = 2/32, tối đa +3,11; (3) phần đúng còn lại của lượt 2 là vấn đề *định nghĩa*: nếu "đã biết" tính trước khi mở bài, 7 bài stage-1 đo 80,95–96,08 (khai cao hơn 3,9–19,1 điểm) — app chưa chốt định nghĩa; việc cần làm là chốt định nghĩa rồi tính lại stage-1. Bổ sung của DT2-035 đã viết lại theo kết luận phân định.

## 64. Vòng giả định thứ mười một H42–H44 (xong 07:19, 09/12/2026) — LÀN SÓNG 14 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round11.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-057, DT2-058; bổ sung DT2-053, DT2-055.

- **H42 (merge đồng bộ hồi sinh/thổi phồng) — ỦNG HỘ:** cả ba tầng merge dùng max/union không tombstone. Gems và freezesLeft *tiêu được thật* nhưng merge bằng max → tiêu ở máy A, đồng bộ container cũ là hồi sinh nguyên vẹn (nhân đôi tiền tệ); tập hoàn thành union nên không thu hồi được gì; placedStage là chốt một chiều; chiều ngược lại XP gộp bằng max làm mất XP kiếm thật ở cả hai nhánh; đăng xuất không dọn local nên đổi tài khoản cùng máy là merge chéo dữ liệu hai người → DT2-057 (P1, nguy cơ).
- **H43 (lỗi ghi backup bị nuốt) — ỦNG HỘ ở tầng hành vi:** service tự trả lỗi nhưng mọi tầng gọi tự động đều vứt kết quả và báo ok:true vô điều kiện; tín hiệu duy nhất là nút đồng bộ thủ công; mapFirebaseError không có case cho mã lỗi Firestore. Cộng một đường mất dữ liệu riêng: backup cloud không qua kiểm hợp lệ bị **ghi đè bằng local trơn** trong lúc sync, vẫn trả ok:true → DT2-058 (P1, nguy cơ); phần hành vi đã bổ sung vào DT2-053.
- **H44 (mẫu ép 100% còn điểm khác) — ỦNG HỘ:** mẫu của DT2-055 có đúng 2 thể hiện — điểm thứ hai ở LangPathScreen.ts:196 cho Chặng 0 EN+JA mà DT2-055 bản đầu thiếu hẳn; các điểm nghi còn lại được rà và loại trừ có lý do. DT2-055 đã cập nhật đủ hai điểm.

## 65. Kiểm chứng vòng 14 — đo lại số sóng 14 (xong 07:22, 09/12/2026)

Chi tiết đầy đủ: `verification-round14.md`. **Kết quả: 6/6 nhóm khẳng định đứng vững về chất · 0 con số hiệu lực thay đổi · live không đổi.**

- **DT2-057 khớp nguyên văn cả ba tầng merge** (authService/langProgressStore/mistakeBank): gems + freezesLeft merge bằng `Math.max` (authService.ts:214/217); gems tiêu được thật — `spendGems` mua hồi tim, `buyStreakFreezeWithGems` trừ 150 gems/+1 freeze; XP gộp max/nhánh-mới-hơn, không cộng; tập hoàn thành union không tombstone ở cả 3 tầng; áp backup chỉ put thẻ FSRS không xoá; placedStage chốt một chiều; signOut không dọn local. **Một sắc thái đã sửa vào mục:** trên bản sao này không tìm thấy đường mã nào *tiêu thụ* freezesLeft — vector hồi sinh chứng minh trọn vẹn là gems; freezesLeft là số dư mua được nhưng chưa thấy nơi tiêu.
- **DT2-058 khớp nguyên văn + mạnh hơn sau kiểm chứng:** `syncCloudProgress` (authService.ts:271–296) giữ local trơn khi validator trượt rồi setDoc ghi đè vô điều kiện, trả ok:true. Trong 7 điều kiện từ chối của validator, **hai điều kiện trúng cả backup hợp lệ**: `version !== 2` (lệch schema đích danh — bản mới bump version là bản cũ ghi đè) và trần 512 KB thô (backup người dùng nặng vượt được ngay ở schema hiện tại vì sanitize cho phép tới 5.000 thẻ). Đã bổ sung vào mục.
- DT2-054 khớp (activate miễn trừ đúng AUDIO_CACHE; hai nhánh ghi vào chính cache đó; lệch nhịp phiên bản như đã ghi). DT2-055 khớp (hai dòng trích nguyên văn, header hiện số thật).
- **Live vẫn không đổi:** sw.js vẫn v10 (Last-Modified 08/12 12:11:02 GMT); `/strokes/一.json` vẫn 200 · 373 B · byte-identical với bản trong repo.
- Số đếm sổ khớp ở mọi con số (58 mã liên tục; hiệu lực 57 = 1/17/23/16; trạng thái 47/9/1 + 1 đã rút).

## 66. Vòng giả định thứ mười hai H45–H47 (xong 07:24, 09/12/2026) — LÀN SÓNG 15 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round12.md`. Kết quả: **H45 ủng hộ một phần (2/3 clamp) · H46 ủng hộ một phần + đính chính · H47 ủng hộ mạnh.** Đã vào sổ: DT2-059, DT2-060; bổ sung DT2-057, DT2-058.

- **H45 (clamp cắt người hợp lệ):** phía local cộng XP/gems không trần và phần lớn nguồn XP lặp lại được (XP "một lần" của 351 bài ZH chỉ 10.710) → clamp gems 50.000 chạm ở ~200.000 XP, clamp xp 500.000 chạm sau ~1,4–2,4 năm nhịp nặng; mất thật ở đường khôi phục (sanitize đọc-vào + merge local trống → ghi ngược giá trị đã cắt lên cloud) → DT2-059 (P2, nguy cơ). Nhánh freezes 0–2 bị bác (trùng trần cứng của chính code). Phát hiện phụ nặng hơn mọi clamp số: **trần backup 512 KB từ chối toàn bộ file ở ~800–1.000 thẻ FSRS** (kho ZH có 1.650 id từ) — đã lượng hoá vào DT2-058.
- **H46 (census thứ tiêu được):** gems là spendable lưu trữ duy nhất hồi sinh thật (sinks: hồi tim 50, freeze 150). Đính chính: freezesLeft merge max nhưng **không có đường tiêu thụ nào trong code** — mua được mà không bao giờ bị trừ → tính năng giữ chuỗi bằng freeze chết ở phía tiêu → DT2-060 (P2). Không tồn tại xu/coin/vé/năng lượng lưu trữ ("Xu" ở nhiệm vụ ngày là nhãn UI, chi bằng gems); tim là biến phiên.
- **H47 (bề mặt merge chéo đổi tài khoản) — ỦNG HỘ mạnh:** không tầng lưu nào khoá uid (IDB id cố định, scopedWorldKey là hàm đồng nhất, đăng xuất không dọn); mọi đăng nhập tự chạy sync và **ghi bản merge vĩnh viễn lên cloud của tài khoản mới**. Lẫn sang: XP/gems/streak, thẻ FSRS, ngân hàng lỗi 3 ngôn ngữ, placedStage, rương đã nhận (mất quyền nhận lại), settings gồm tên hiển thị + onboardingDone. Chỉ ở thiết bị: theta IRT, điểm thi thử tốt nhất, nhiệm vụ ngày, API key Gemini. Đã bổ sung vào DT2-057.

## 67. Kiểm chứng vòng 15 — đo lại số sóng 15 (xong 07:27, 09/12/2026)

Chi tiết đầy đủ: `verification-round15.md`. **Kết quả: 6/6 nhóm khẳng định KHỚP — không con số hiệu lực nào thay đổi.**

- **DT2-059 khớp từng bước:** clamp xp 0–500.000 (securityGuard.ts:169), gems 0–50.000 (:172); sanitize chỉ có đúng 2 call site phía đọc-vào (đọc cloud + nhập file ở Profile), đường ghi setDoc ghi thô không qua clamp; local trống → merge max với cloud đã clamp → ghi ngược lên cloud đúng như mô tả. `MAX_STREAK_FREEZES = 2` xác nhận.
- **DT2-060 đúng tuyệt đối:** grep toàn src kể cả test — freezesLeft chỉ được ghi ở khởi tạo/mua/merge/clamp, **0 điểm trừ**; frozenDates **0 điểm append**, computeStreak chỉ đọc. Giá mua trừ đúng 150 gems.
- **Bổ sung DT2-057/H47 khớp, 1 sắc thái cơ chế đã sửa vào sổ:** scopedWorldKey là hàm đồng nhất; IDB id cố định; 5/5 luồng đăng nhập (kể cả onAuthStateChanged) đều tự chạy sync; tên hiển thị lẫn qua cơ chế bản ghi settings thắng nguyên khối theo updatedAt (không phải OR từng trường như câu gộp ban đầu) — kết luận lẫn sang tài khoản B không đổi.
- **Bổ sung DT2-058/H45 số học khớp:** thẻ FSRS mẫu đo độc lập 609 B điển hình (412–715 B) → 512 KB chạm ở ~860–910 thẻ, trong khoảng 800–1.000 đã công bố; kho ZH đúng 1.650 id phân biệt (1.315 cơ bản + 170 BCT + 165 nâng cao, ba tập rời nhau).
- **Live vẫn không đổi:** fetch 00:26 UTC — vẫn `yubao-lang-v10`, cây v11 chưa deploy.
- Số đếm sổ khớp ở mọi con số (60 mã liên tục; hiệu lực 59 = 1/17/25/16; trạng thái 48/10/1 + 1 đã rút).

## 68. Vòng giả định thứ mười ba H48–H50 (xong 07:29, 09/12/2026) — LÀN SÓNG 16 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round13.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-061, DT2-062, DT2-063, DT2-064.

- **H48 (census tính năng nửa vời) — ỦNG HỘ:** truy cả hai đầu mua ↔ tiêu cho 14 mục. Ngoài DT2-060 (tái xác nhận độc lập), còn **2 lệch mới, cả hai ở hệ Tim của ZH**: nút "Hồi ngay" nạp đầy Tim *miễn phí* (handler không gọi spendGems ở đâu cả) trong khi EN/JA thu đúng 50 Ngọc qua cùng hằng số → DT2-061 (P2); và hết Tim ở ZH *không chặn gì* (chỉ đặt cờ banner) trong khi EN/JA chặn cứng bằng màn riêng → DT2-062 (P2). Các mục còn lại đạt thật (rương cộng/kích hoạt thật, XP Boost nhân thật ở cả 2 engine — sắc thái: multiplier chụp lúc mở bài nên boost kích giữa bài áp từ bài sau; quest ngày, chứng nhận thi thử, cổng Chặng 0, placement đều thật). Thăng giải là hiển thị thuần, không hứa thưởng.
- **H49 (nhãn tiền tệ lệch) — ỦNG HỘ:** toast mở rương ở lộ trình ZH ghi **"+25 Xu"** trong khi handler cộng Ngọc — cùng màn hình tự mâu thuẫn (nhãn phụ ghi đúng "+25 Ngọc"), là hoá thạch đợt đổi tên tiền tệ sửa sót đúng 1 chuỗi trong toàn UI; cộng nhãn "Rương XP ×2" không chứa XP và sàn hiển thị XP ở hai Lab báo thấp hơn số cộng thật → DT2-063 (P3).
- **H50 (vòng đời theta IRT) — ỦNG HỘ:** theta lưu localStorage khoá theo ngôn ngữ, không theo uid, không vào backup; hàm reset duy nhất chỉ có caller là test (0 caller production); placement không chạm theta (hai hệ song song không nối); đăng xuất không xoá; updatedAt ghi mà không ai đọc để decay. Tự hiệu chỉnh Elo có nhưng chậm (lệch ~1,0 cần ~15–25 câu) và người mới trên máy cũ mất cả giai đoạn hội tụ nhanh → DT2-064 (P2).

## 69. Kiểm chứng vòng 16 — đo lại số sóng 16 (xong 07:32, 09/12/2026)

Chi tiết đầy đủ: `verification-round16.md`. **Kết quả: 6/6 nhóm khẳng định đứng vững về chất · 0 con số hiệu lực thay đổi · live không đổi.** Hai sửa vi mô đã áp vào sổ:

- **DT2-061/062 khớp nguyên văn từng dòng:** handler hồi Tim ZH chỉ gán hearts = max + render (grep spendGems trong toàn file DuoLessonScreen = 0); EN/JA trừ đúng 50 qua hằng số và chỉ hồi khi trừ thành công. ZH hết Tim chỉ đặt cờ banner inline, câu hỏi làm tiếp được; EN/JA thay toàn bộ body bằng thẻ chặn.
- **DT2-063 khớp, sửa 1 vi mô:** toast "+25 Xu" (:679) vs handler cộng Ngọc (:677) vs nhãn phụ "+25 Ngọc" (:497) — mâu thuẫn nội tại xác nhận; nhãn "Rương XP ×2" có ở cả hai màn lộ trình, handler rương không cộng XP. Sàn XP: HanziLab báo +0…+12 nhưng **PinyinLab là +0…+10** (hệ số ×5) — sổ đã sửa cho từng Lab.
- **DT2-064 khớp về chất, sửa 1 câu chữ:** caller của hàm reset theta đúng chỉ ở 2 file test; nhưng "placement không chạm theta" chưa chặt — từng câu placement vẫn cập nhật Elo vào theta qua recordBrainAttempt không guard; điều đúng là placement **không khởi tạo/reset theta từ kết quả xếp lớp**. Sổ đã viết lại theo dạng chặt.
- **Live vẫn không đổi:** sw.js vẫn v10, cây v11 chưa deploy.
- Số đếm sổ khớp ở mọi con số (64 mã liên tục; hiệu lực 63 = 1/17/28/17; trạng thái 52/10/1 + 1 đã rút).

## 70. Vòng giả định thứ mười bốn H51–H53 (xong 07:32, 09/12/2026) — LÀN SÓNG 17 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round14.md`. Kết quả: **2 ủng hộ · 1 bị bác.** Đã vào sổ: DT2-065; bổ sung DT2-062.

- **H51 (hệ Tim ZH còn khâu không nối) — ỦNG HỘ ở nhánh lưu trữ:** đường trừ Tim nối thật (ZH −1/câu sai, giống EN/JA), nhưng Tim là **biến cục bộ của màn bài ở cả 3 ngôn ngữ** — không trường hearts trong bất kỳ store/type nào, không khoá lưu; mở bài là đầy 5/5. Điểm gãy riêng của ZH là tổ hợp (trong bài không chặn + hồi miễn phí + giữa các bài tự đầy) → Tim ZH vô hậu quả ở mọi thang thời gian; đã bổ sung vào DT2-062.
- **H52 (XP Boost lãng phí thời lượng) — ỦNG HỘ:** boost 15 phút chạy theo thời gian thực từ lúc kích hoạt (kể cả khi đóng app) nhưng multiplier chụp một lần lúc mở bài ở cả 2 engine → kích giữa bài bị loại khỏi bài hiện tại trong khi pill đếm ngược vẫn hiện như đang áp dụng, không UI nào nói "từ bài sau"; kích cuối bài ở EN/JA im lặng hoàn toàn (ZH có banner) → DT2-065 (P3). Đối trọng: hết hạn giữa bài không cắt ×2 của bài hiện tại.
- **H53 (Yubao Score giữ chỗ) — BỊ BÁC:** cả 120 điểm tính từ dữ kiện học thật (tiến độ 60 · ký tự thuộc 24 · Huyền Thoại 16 · thi thử 20 — tử số đều truy được tới hàm ghi sự kiện; store điểm thi thử có ký chống sửa tay). Phần khai sẵn duy nhất là các mẫu số hằng số, và chúng nhỏ hơn dung lượng kho thật nên các thành phần **bão hoà sớm** — lệch hiệu chuẩn, không phải lỗi dữ kiện, không mở mục mới.

## 71. Kiểm chứng vòng 17 — đo lại số sóng 17 (xong 07:35, 09/12/2026)

Chi tiết đầy đủ: `verification-round17.md`. **Kết quả: 6/6 nhóm khẳng định KHỚP — không con số hiệu lực nào thay đổi.**

- **DT2-065 đứng nguyên vẹn, đúng từng số dòng:** activateXpBoost ở mistakeBank.ts:292 lưu mốc hết hạn ISO theo thời gian thực tuyệt đối (đồng hồ chạy cả khi đóng app); boostMult là const chụp một lần ở DuoLessonScreen.ts:311 và LangLessonScreen.ts:268, dùng cho cả XP từng câu lẫn bonus hoàn hảo; pill đếm ngược ở Duo :1296/:1302; kích hoạt cuối bài ở Lang :474/:489 không có bất kỳ banner/UI nào về boost trong toàn file, ZH có banner ở Duo :693–694; đường kích hoạt giữa bài qua rail AppShell (:397) tồn tại thật. Một sửa vi mô đã áp: khoá localStorage thật của boost là `yubao-duo-xp-boost-v1` (`xpBoostUntil` là tên trường trong snapshot đám mây) — sổ đã chặt lại.
- **Bổ sung DT2-062/H51 khớp tuyệt đối:** hearts chỉ xuất hiện ở 4 file màn hình, 0 file store/service/type; ProgressRecord (db.ts:23–39) đọc nguyên văn không có hearts; hearts là biến let cục bộ khởi tạo đầy ở Duo :282 / Lang :239; điểm trừ Tim ZH ở đúng Duo :497.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 00:26 UTC), cây v11 chưa deploy — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (65 tiêu đề liên tục; hiệu lực 64 = 1/17/28/18; trạng thái 53/10/1 + 1 đã rút).

## 72. Vòng giả định thứ mười lăm H54–H56 (xong 07:36, 09/12/2026) — LÀN SÓNG 18 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round15.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ** (H54 kèm một đính chính khâu cuối). Đã vào sổ: DT2-066, DT2-067; bổ sung DT2-065.

- **H54 (vòng farm XP/gems) — ỦNG HỘ, đính chính nhánh cộng-từng-câu:** XP bài học chỉ ghi khi hoàn thành bài (thoát giữa chừng mất hết) — nhưng vòng farm vẫn khép kín qua recordStudyActivity không trần ngày/không dedup + chơi lại bài đã thuộc cho trọn XP + boost tự kích lại. Ước lượng thận trọng ~6.000–12.000 XP/giờ, ~1.500–3.000 gems/giờ; ngưỡng Kim Cương 4.000 XP/tuần vỡ trong ~30–40 phút → DT2-066 (P2).
- **H55 (phủ quest ngày) — ỦNG HỘ:** EN/JA nối quest có hệ thống; ZH chỉ 2 engine bài học được nối. Ôn FSRS (vòng lặp cốt lõi), thi thử, Match/Radio/Stories ZH và HanziLab/PinyinLab **không ghi gì** cho quest Bài học/Mastery (Lab ZH ghi 0 symbols trong khi Lab EN/JA ghi từng chữ); các hoạt động này chỉ nuôi quest XP gián tiếp qua dailyXp → DT2-067 (P2).
- **H56 (boost vô hình ở EN/JA) — ỦNG HỘ:** trong luồng bài EN/JA boost vô hình tuyệt đối (0 pill, 0 banner, 0 nhắc ở tổng kết); chỉ báo duy nhất là thẻ tĩnh ở rail AppShell ngoài luồng → đã bổ sung vào DT2-065.

## 73. Kiểm chứng vòng 18 — đo lại số sóng 18 (xong 07:38, 09/12/2026)

Chi tiết đầy đủ: `verification-round18.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — không con số hiệu lực nào thay đổi.**

- **DT2-066 khớp toàn bộ:** `recordStudyActivity` (srsEngine.ts:188–223) cộng XP/gems vô điều kiện — không trần ngày, không dedup (completedLessonId chỉ dedup danh sách đã-hoàn-thành; DuoLessonScreen:636–639 còn không truyền tham số này) → chơi lại bài đã thuộc cho trọn XP mỗi lần. Boost tự nạp lại 15 phút khi xong unit/Huyền Thoại (chỉ khi đã hết — không cộng dồn, không đổi kết luận). Trần quest ngày đúng 70 gems (20+25+25, claim chặn lần 2/ngày).
- **DT2-067 khớp toàn bộ:** ReviewScreen, HanziLab, MockTest, Radio ZH đều có `recordDailyQuestProgress` = **0** (MockTest còn có `highAcc` = 0 lần trong toàn file; HanziLab dùng markHanziMastered đi kho ZH riêng → 0 symbols). Đối chiếu EN/JA: LangLabScreen gọi markLangSymbolMastered từng ký tự và hàm này tự gọi recordDailyQuestProgress({symbols:1}) — kênh gián tiếp tồn tại thật, chỉ phía phụ trợ ZH bị thiếu.
- **Bổ sung DT2-065/H56 khớp:** getXpBoostRemainingSec trong LangLessonScreen = 0 lần; thẻ "Mục tiêu hôm nay" ở AppShell render số phút tại thời điểm render và AppShell không có setInterval nào → ảnh chụp tĩnh, chỉ tươi khi điều hướng.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 00:26 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (67 mã liên tục; hiệu lực 66 = 1/17/30/18; trạng thái 55/10/1 + 1 đã rút).

## 74. Vòng giả định thứ mười sáu H57–H59 (xong 07:39, 09/12/2026) — LÀN SÓNG 19 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round16.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-068, DT2-069; bổ sung DT2-066.

- **H57 (toàn vẹn ôn tập FSRS) — ỦNG HỘ cả 3 nhánh + 1 phát hiện phụ:** ôn trùng không có bất kỳ chặn nào (filter 'all' trả mọi thẻ bất kể hạn, reviewCard áp rating vô điều kiện, nút "Ôn nhanh toàn bộ" cho ôn lại cả kho ăn trọn 6 XP + ~1,5 gems/thẻ, lặp vô hạn — ~4.500–6.000 XP/giờ, ngang đường farm chính; XP phẳng không phân biệt đến hạn/ôn sớm) → bổ sung DT2-066. Nhánh mất đối xứng: XP phiên chỉ ghi ở thẻ cuối queue — thoát giữa chừng mất sạch XP trong khi trạng thái từng thẻ đã ghi DB ngay; đổi bộ lọc giữa phiên không reset bộ đếm → queue thứ hai trả trùng XP queue trước → DT2-068 (P2).
- **H58 (nhận thưởng quest hai lần) — ỦNG HỘ cả 2 vector:** claimedIds chỉ ở localStorage từng thiết bị, không vào backup cloud, không hàm merge nào chạm → trần 70 gems/ngày là theo thiết bị chứ không theo tài khoản (máy sạch nhận lại cả 3 quest cùng ngày; ITP xoá storage cũng reset); khoá ngày dựng từ đồng hồ máy, không đối chiếu server → đẩy đồng hồ/đổi múi giờ là reset toàn bộ, lặp vô hạn → DT2-069 (P2).
- **H59 (kinh tế thi thử) — ỦNG HỘ:** finishExam cộng vô điều kiện mỗi lần nộp (sàn 25 XP kể cả 0 câu đúng) + 6–20 gems/lượt, có nút nộp ngay và làm đề mới tức thì → vòng nộp trống <1 phút farm ~1.500–3.000 XP/giờ — kênh farm thứ ba → bổ sung DT2-066. Riêng điểm tốt nhất/chứng nhận sạch (chỉ ghi khi phá kỷ lục, có ký chống sửa).

## 75. Kiểm chứng vòng 19 — đo lại số sóng 19 (xong 07:41, 09/12/2026)

Chi tiết đầy đủ: `verification-round19.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, 0 mục sổ cần sửa.**

- **DT2-068 khớp cả 3 nhánh:** XP phiên ôn chỉ ghi ở đúng 1 điểm (ReviewScreen.ts:90–93, khi chạm thẻ cuối queue, trả reviewed × 6; grep toàn file chỉ 1 call site); reviewCard ghi DB ngay từng thẻ + tăng totalReviews trước khi biết phiên có hoàn thành; cả hai handler đổi bộ lọc đều **không reset `reviewed`** — điểm reset duy nhất là nút "Ôn nhanh toàn bộ" → trả trùng XP queue trước khi đổi lọc là thật.
- **DT2-069 khớp toàn bộ:** khoá quest ngày ở langProgressStore.ts:244; LangCloudBackup chỉ có progress/settings/cards/duoState/langState; cả 3 hàm merge đều không chạm claimedIds (claimedChests là rương — khác hẳn); khoá ngày từ `new Date()` local, grep `serverTimestamp`/`serverTime` toàn src = **0 kết quả** — không đối chiếu server ở đâu cả.
- **Bổ sung DT2-066 khớp cả hai kênh:** filter 'all' trả mọi thẻ không lọc hạn (srsEngine.ts:308) + tự chuyển 'all' khi queue đến hạn rỗng; finishExam (MockTestScreen.ts:290) cộng Math.max(25, correct×5) XP mọi lần nộp, không trần/đếm lượt.
- **Live vẫn không đổi:** sw.js nguyên văn v10 (crawl 00:26 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (69 tiêu đề liên tục; hiệu lực 68 = 1/17/32/18; trạng thái 57/10/1 + 1 đã rút).

## 76. Vòng giả định thứ mười bảy H60–H62 (xong 07:42, 09/12/2026) — LÀN SÓNG 20 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round17.md` (script chứng minh của H62 tái chạy được ở `h17-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-070, DT2-071, DT2-072.

- **H60 (bán kính đồng hồ máy) — ỦNG HỘ mạnh:** ngoài khoá ngày quest, **5 cơ chế nữa khoá cứng vào đồng hồ máy** và toàn repo có 0 mốc thời gian server: streak (đẩy tiến chế được streak giả; đẩy lùi làm streak sụt dù học thật), XP Boost (giữ đồng hồ lùi = ×2 vô hạn; mốc tương lai lan sang máy khác qua merge max), weeklyXp/giải (lệch biên tuần hai chiều đều reset + re-seed), dailyXp (lệch ngày hai chiều đều xoá), FSRS due (đẩy tiến biến 'due' thành 'all', đẩy lùi làm thẻ đến hạn biến mất) → DT2-070 (P2). DT2-069 chỉ là một điểm trong bán kính này.
- **H61 (cân bằng kinh tế gems) — ỦNG HỘ chiều lạm phát, BÁC chiều khan hiếm:** không call site nào truyền gemsEarned (mọi hoạt động cộng theo mặc định XP/4); nguồn nhịp học thật ~800–900 gems/tuần (quest 490 áp đảo); toàn repo chỉ 2 sink — hồi Tim 50 (chỉ EN/JA, tránh được 100%) và freeze 150 với sink trọn đời đúng một lần duy nhất → sink ≤ ~6% nguồn. Freeze mua nổi ngày 2; số dư qua 10.000 sau ~3 tháng, chạm clamp 50.000 sau ~1,2–1,5 năm (khớp độc lập H45) → DT2-071 (P2).
- **H62 (chữ ký chống sửa) — ỦNG HỘ, có chứng minh chạy thật:** chữ ký là FNV-1a kép + salt ghi cứng trong source client (securityGuard.ts:14), không HMAC/khoá server; script sao nguyên văn thuật toán ký điểm giả {100,100,100} được unwrapSignedStore chấp nhận hợp lệ — chỉ chặn người không đọc code, đúng mức đe doạ docstring của chính file tuyên bố chống. Cùng cơ chế bảo vệ backup envelope; đường nhập file còn để chữ ký tuỳ chọn mặc định → DT2-072 (P3).

## 77. Kiểm chứng vòng 20 — đo lại số sóng 20 (xong 07:45, 09/12/2026)

Chi tiết đầy đủ: `verification-round20.md`. **Kết quả: 5/5 nhóm khẳng định đứng vững — 0 con số hiệu lực thay đổi · live không đổi · 1 chi tiết bằng chứng đã sửa câu chữ.**

- **DT2-072 khớp, giả mạo tái lập bằng 2 đường độc lập:** chạy lại script gốc cho chữ ký hợp lệ; viết lại thuật toán từ securityGuard.ts (salt dòng 14 nguyên văn, FNV-1a kép :16–28) cho chữ ký **giống hệt từng ký tự** và được unwrapSignedStore chấp nhận. Sửa 1 chi tiết gán đường trong sổ: tham số requireSignature mặc định false là thật, nhưng đường chạy với mặc định đó là *khôi phục từ cloud* (authService.ts:281); đường nhập file truyền true (ProfileScreen.ts:367) — kết luận không đổi vì chữ ký giả mạo được trong cả hai trường hợp.
- **DT2-070 khớp nguyên văn cả 2 cơ chế kiểm điểm:** computeStreak (srsEngine.ts:170–186) đi ngược từ `new Date()` của máy qua activeDates ∪ frozenDates, gặp khoảng trống là dừng — ngày tương lai không bao giờ được chạm tới; mergeDuoCloudSnapshots chọn xpBoostUntil theo Date.parse lớn hơn (max) nên mốc tương lai lan qua đồng bộ. Grep mốc thời gian server toàn src = 0.
- **DT2-071 khớp tuyệt đối:** gemsEarned chỉ xuất hiện 2 lần, cả hai trong định nghĩa — 0 call site truyền; công thức mặc định max(5, round(xp/4)). Sink production đúng 2 (hồi Tim 50 tại LangLessonScreen.ts:630 · freeze 150 tại AppShell.ts:382), không sink thứ ba; freezesLeft 0 điểm trừ toàn src → sink trọn đời của freeze đúng 150 một lần. Đường "Ôn 5 câu hồi Tim miễn phí" nằm ngay trong chính màn chặn hết Tim → sink hồi Tim tránh được 100%.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 00:26 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (72 tiêu đề liên tục; hiệu lực 71 = 1/17/34/19; trạng thái 60/10/1 + 1 đã rút).

## 78. Vòng giả định thứ mười tám H63–H65 (xong 07:46, 09/12/2026) — LÀN SÓNG 21 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round18.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ** (H63 ủng hộ ở nhánh chính, hai nhánh phụ bị bác có lý do). Cả ba đều bổ sung vào mục có sẵn, không sinh số mới.

- **H63 (người dùng thật bị hại bởi múi giờ) — ỦNG HỘ nhánh mất streak:** computeStreak nhất quán khoá ngày local (không lệch UTC/local nội bộ); DST bị bác (số học lịch qua constructor, không phép toán mili giây) và đếm trùng bị bác (activeDates là tập phân biệt). Kịch bản mất streak oan có thật: bay Mỹ → Á qua đường đổi ngày làm ngày local nhảy +2 → lỗ 1 ngày trong dãy đi ngược → streak bị ghi đè thành 1; freeze không cứu được vì không đường mã nào ghi frozenDates. Chiều Á → Mỹ chỉ đếm thiếu tạm thời, tự hồi → đã bổ sung vào DT2-070.
- **H64 (census con dấu FNV) — ỦNG HỘ:** toàn app chỉ 3 nơi chạm con dấu — store điểm thi thử (bắt buộc, giá trị ≤20/120 điểm), envelope backup (nhập file bắt buộc nhưng giả mạo được; **đọc từ cloud tuỳ chọn** — thiếu integrity vẫn nhận lặng lẽ, trong khi envelope chứa toàn bộ tiến độ tài khoản nuôi đường ống DT2-057/058), và bản ghi tiến độ sống trong IndexedDB **không có con dấu nào** dù docstring tuyên bố chống sửa cả Ngọc — Ngọc không được ký ở bất kỳ đâu → đã bổ sung vào DT2-072.
- **H65 (đường tránh sink hồi Tim) — ỦNG HỘ, mạnh hơn diễn đạt gốc:** màn chặn hết Tim tự chào phiên "Ôn 5 câu hồi Tim" miễn phí — không trừ Tim, không cổng đúng/sai, không cooldown/trần ngày, link thường trực ở rail cả 3 ngôn ngữ; phiên hồi còn **trả ngược ≥25 XP + gems + 1 credit quest Bài học** vì chạy chung đường ghi thưởng. Thứ duy nhất 50 Ngọc mua là giữ vị trí câu đang dở (mở bài mới Tim đã đầy sẵn) → sink hồi Tim doanh thu kỳ vọng ~0, "đường tránh" thực chất là một nguồn nữa → đã bổ sung vào DT2-071.

## 79. Kiểm chứng vòng 21 — đo lại số sóng 21 (xong 07:48, 09/12/2026)

Chi tiết đầy đủ: `verification-round21.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.**

- **Bổ sung DT2-070/H63 khớp:** grep mọi mẫu ghi vào `frozenDates` toàn src = **0 đường ghi thêm** (chỉ khởi tạo `[]`, sanitize sao chép, merge union lan truyền; còn lại toàn điểm đọc); buyStreakFreezeWithGems chỉ tăng freezesLeft, không chạm frozenDates. computeStreak đi ngược từ hôm nay, thiếu ở i≥1 là dừng; recordStudyActivity ghi đè streak đã lưu bằng giá trị tính lại → kịch bản lỗ ngày cho streak = 1 đúng nguyên văn.
- **Bổ sung DT2-071/H65 khớp, đúng cả số dòng:** link "Ôn 5 câu hồi Tim miễn phí" ở đúng LangLessonScreen.ts:624; miễn trừ trừ Tim ở :409; sai chỉ đẩy thêm đúng 1 retry, không cổng đúng/sai; phiên lấy mẫu từ toàn kho; không cooldown/trần ngày; link rail thường trực AppShell.ts:155. Summary chạy chung đường thưởng: sàn totalXp = max(25, …), nhánh else cộng recordDailyQuestProgress({lessons: 1}), mọi mode đều qua recordStudyActivity → có gems mặc định.
- **Bổ sung DT2-072/H64 khớp:** wrap/unwrap con dấu chỉ có 1 nơi dùng (mock-best); envelope backup: nhập file truyền true (ProfileScreen.ts:367), đọc cloud truyền **false** nguyên văn ở authService.ts:281 và validator cho qua lặng lẽ khi thiếu integrity; nơi thứ ba của census chính là bản ghi tiến độ IndexedDB — grep integrity/digest/sign trong db.ts = 0, không lớp ký nào.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 00:26 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (72 tiêu đề liên tục; hiệu lực 71 = 1/17/34/19; trạng thái 60/10/1 + 1 đã rút).

## 80. Vòng giả định thứ mười chín H66–H68 (xong 07:49, 09/12/2026) — LÀN SÓNG 22 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round19.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-073; bổ sung DT2-060, DT2-067.

- **H66 (phiên hồi Tim farm quest) — ỦNG HỘ:** phiên hồi ghi credit vào lessonsDone (LangLessonScreen.ts:498–500); quest Bài học cần 2 → **2 phiên hồi là xong quest mà không học bài thật nào**; hàm ghi quest cộng dồn không cap/dedup, không cooldown, không cần đang hết Tim; sai cũng xong; mỗi phiên còn nuôi quest XP + Mastery → phiên hồi một mình đủ hoàn thành **cả 3 quest ngày**. Phía ZH còn hở hơn: DuoLessonScreen.ts:639 ghi {lessons: 1} vô điều kiện cho **mọi mode** → đã bổ sung vào DT2-067 (bản đồ nối quest phải sửa cả hai chiều).
- **H67 (vòng đời freeze, census toàn repo) — ỦNG HỘ dứt điểm:** frozenDates đúng 8 điểm chạm, **0 điểm ghi nội dung** (kể cả scripts/workers/public/test ngoài fixture rỗng); freezesLeft 1 điểm tăng, 0 điểm trừ; computeStreak không đọc freezesLeft. UI đủ hình thức (chip, tooltip hứa giữ chuỗi, nút mua, trạng thái ❄) nhưng cơ chế không tồn tại ở tầng dữ kiện → đã bổ sung, đóng kín DT2-060 ở mức census.
- **H68 (nguồn gốc dữ kiện Score) — ỦNG HỘ kèm đính chính phạm vi:** 100/120 điểm (83,3%) đọc từ 3 danh sách JSON trần trong localStorage, hàm tính chỉ dùng `.length` — nhét chuỗi rác cũng đủ điểm tối đa; chỉ 20 điểm thi thử ở store có con dấu (và con dấu giả mạo được — DT2-072) → thực tế 120/120. Đính chính: Score không đọc trực tiếp Ngọc/XP/streak như giả định gốc → DT2-073 (P2): nhãn tương đương chứng chỉ HSK 4+ · B2 · N3+ đang gắn cho số tự tính từ dữ kiện local tự sửa được trong ~1 phút bằng DevTools.

## 81. Kiểm chứng vòng 22 — đo lại số sóng 22 (xong 07:51, 09/12/2026)

Chi tiết đầy đủ: `verification-round22.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-073 khớp:** calculateYubaoScoreFromMetrics (yubaoScore.ts:97–100) đúng 60/24/16/20; getYubaoScore chỉ truyền `.length` của 3 danh sách (mục tiêu ZH 90/180, EN/JA 80 bước · 44/120 ký tự); cả 3 danh sách là JSON localStorage trần; wrap/unwrap con dấu chỉ dùng đúng 1 nơi (store mock-best trong chính yubaoScore.ts). Nhãn chứng chỉ nguyên văn ở yubaoScore.ts:104–124 (dải ≥90: HSK 4+ · Thành thạo / CEFR B2 · Độc lập cao / JLPT N3+ · Trung cấp) và hiển thị cạnh Score tại ProfileScreen.ts:146–167 — khối "Hồ sơ Năng lực & Yubao Score (0–120)" kèm nút sao chép **"Chứng nhận năng lực"** (:289), AppShell.ts:245, MockTestScreen.ts:363.
- **Bổ sung DT2-067/H66 khớp:** DuoLessonScreen.ts:639 nguyên văn, vô điều kiện theo mode; quest 'lesson' cần đúng 2 (langProgressStore.ts:324–329); recordDailyQuestProgress chỉ cộng dồn, không cap/dedup. Vi mô duy nhất: ở LangLessonScreen, dòng 498 là lời gọi của nhánh placement, nhánh else (phiên hồi) ở dòng **500** — khoảng "498–500" trong báo cáo gốc vẫn bao đúng, nội dung không đổi.
- **Bổ sung DT2-060/H67 khớp:** 11 dòng frozenDates toàn repo gộp đúng **8 điểm chạm** như bảng gốc; mẫu ghi nội dung = 0; mẫu trừ freezesLeft = 0; scripts/workers/public = 0 lần xuất hiện.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 00:26 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (73 tiêu đề liên tục; hiệu lực 72 = 1/17/35/19; trạng thái 61/10/1 + 1 đã rút; tổng các nhóm ở đầu sổ cũng cộng đúng 72).

## 82. Vòng giả định thứ hai mươi H69–H71 (xong 07:54, 09/12/2026) — LÀN SÓNG 23 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round20.md` (script đo tái chạy được ở `h20-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ** (H71 còn mạnh hơn phát biểu gốc). Đã vào sổ: DT2-074; bổ sung DT2-067, DT2-073.

- **H69 (nhãn chứng chỉ với người học thật) — ỦNG HỘ:** mẫu số Score ghi cứng nhỏ hơn khoá học thật ~3,4–3,6 lần (ZH 90 vs 302 steps — 3,36×; EN/JA 80 vs 292/291 — 3,65×/3,64×); riêng stage 1 ZH đã có 93 node keys + 285 chữ Hán phân biệt so với mẫu số 90/180; Huyền Thoại bão hoà trong 1 stage). Người học thật chỉ xong stage 1 đạt **100/120 (ZH) · 95 (EN) · 96 (JA)** → nhãn cao nhất HSK 4+ · B2 · N3+ cho nội dung HSK 1/A1/N5; kịch bản tối thiểu cũng cao hơn trình độ thật đúng 1 bậc ở cả 3 ngôn ngữ → DT2-074 (P2) — khác DT2-073: đây là người học trung thực bị gắn nhãn quá cao.
- **H70 (kiểm nội dung 3 danh sách nuôi Score) — ỦNG HỘ:** cả 4 tầng (nạp · ghi cloud · merge · sanitize backup) không đối chiếu danh mục; sanitize còn truyền thẳng duoState/langState không đụng. Thử nghiệm chạy thật: rác ZH sống sót 90/90 node · 180/180 chữ · 8/8 legendary qua nạp + khôi phục; phía EN loadLangProgress chỉ kiểm Array.isArray nên nhận cả phần tử số/null và unit id không tồn tại; rác thuần cho 100/120 → đã bổ sung vào DT2-073.
- **H71 (quest ZH bằng mode phụ) — ỦNG HỘ, mạnh hơn phát biểu:** census 6 mode ZH — chỉ `unit` là bài học thật; 5 mode phụ (components, legendary, mistakes, recover-heart, **placement**) đều chạy chung renderSummary với dòng 639 ghi {lessons: 1, highAcc} không cổng mode, cộng sàn 15 XP/phiên → **cả 3/3 quest ngày** xong được chỉ bằng mode phụ (rẻ nhất: 2 phiên recover-heart + 1 phiên ≥90%) → đã bổ sung vào DT2-067.

## 83. Kiểm chứng vòng 23 — đo lại số sóng 23 (xong 07:56, 09/12/2026)

Chi tiết đầy đủ: `verification-round23.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa** (một tỉ lệ xấp xỉ đã chặt lại câu chữ).

- **DT2-074 khớp toàn bộ:** chạy lại script h20-work — steps toàn khoá ZH **302** · EN **292** · JA **291**; node keys stage 1 ZH **93**; đếm độc lập trên words.json stage 1 cho **285** chữ Hán phân biệt; đối chiếu generator thật khớp từng tham số; mô phỏng người học xong stage 1 cho Score **100 (ZH) · 95 (EN) · 96 (JA)** khớp từng thành phần. Chặt lại câu chữ: tỉ lệ mẫu số/khoá thật là 3,36×/3,65×/3,64× — sổ và mục này đã sửa "~3,3 lần" thành "~3,4–3,6 lần", kết luận không đổi.
- **Bổ sung DT2-073/H70 khớp toàn bộ:** đọc nguyên văn 4 tầng (nạp ZH chỉ lọc typeof string; loadLangProgress EN/JA chỉ kiểm Array.isArray cho cả 4 danh sách — số/null đi qua; ghi cloud setItem thô; merge hợp nhất thuần; sanitize securityGuard.ts:207–208 truyền thẳng duoState/langState). Chạy lại test rác cho **y hệt từng số**: 90/180/8 sống sót 100%, rác thuần = 100/120 điểm.
- **Bổ sung DT2-067/H71 khớp toàn bộ:** DuoLessonMode đúng 6 mode, chỉ `unit` là bài học thật; dòng 639 nằm trong khối dùng chung của renderSummary, không cổng mode; sàn XP 15 ở :584; ngưỡng quest đọc lại đúng (Bài học target 2 · Mastery highAcc≥1 hoặc symbols≥3 · XP target max(30, dailyGoalXp)) → hệ quả 3/3 quest xong bằng mode phụ đứng vững.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (74 tiêu đề liên tục; hiệu lực 73 = 1/17/36/19; trạng thái 62/10/1 + 1 đã rút).

## 84. Vòng giả định thứ hai mươi mốt H72–H74 (xong 07:57, 09/12/2026) — LÀN SÓNG 24 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round21.md` (script đo ở `h21-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-075; bổ sung DT2-066, DT2-067, DT2-074.

- **H72 (vòng lặp thi xếp lớp) — ỦNG HỘ:** placement không có bất kỳ khoá nào (router dispatch thẳng, link thường trực ở rail cả 3 ngôn ngữ, không cooldown/timestamp); mỗi lượt trả thưởng như bài học thật ở cả 2 engine (đúng hết 190 XP ZH / **≥145 XP EN-JA** + 48/36 gems — số EN-JA kiểm chứng vòng 24 chặt lại, mạnh hơn ước đầu vì bậc 20 điểm theo chuỗi đúng liên tiếp; **sai hết vẫn nhận sàn 15/25 XP + credit lessons**); phiên chỉ 12 câu (ZH) / 8 câu (EN/JA), không trừ Tim, không trạng thái trượt → 2 lượt là xong quest Bài học, một mình nó đủ cả 3 quest ngày. placedStage chốt một chiều nên làm lại chỉ có lợi, đồng thời phá tính chẩn đoán → kênh farm **thứ tư, ngắn nhất** — đã bổ sung vào DT2-066.
- **H73 (store quest dùng chung) — ỦNG HỘ:** một khoá localStorage duy nhất cho cả 3 ngôn ngữ (header code ghi nguyên văn "CHUNG CẢ 3 TRƯỜNG") — dùng chung theo ngôn ngữ là thiết kế có tuyên bố, nhưng nó khuếch đại mọi kênh credit vô điều kiện (farm một ngôn ngữ xong quest cho cả ba; trần 70 gems/ngày là toàn cục) → đã bổ sung vào DT2-067. Ngoài ý đồ: khoá **không chứa uid, không xoá khi đăng xuất, không vào backup** → tiến độ + claim rò rỉ giữa các tài khoản trên cùng máy → DT2-075 (P2).
- **H74 (Score xuyên ngôn ngữ) — ỦNG HỘ:** mẫu số steps tương đương (~27–30% khoá thật) nhưng mẫu số ký tự lệch hẳn theo vũ trụ thật — ZH 24,7% · JA 59,7% · EN 100%. Cùng số tuyệt đối: ZH 75 · EN 100 · JA 85 (lệch 25 điểm, EN hơn ZH một dải nhãn); cùng 25% khoá thật: ZH 91 · EN 77 · JA 81 — chiều lệch **đảo ngược**, không tồn tại hệ số quy đổi ổn định. Score tính riêng từng ngôn ngữ nhưng trình bày cùng thang 120 + cùng ngưỡng nhãn + cùng mẫu "Chứng nhận năng lực" → đã bổ sung vào DT2-074.

## 85. Kiểm chứng vòng 24 — đo lại số sóng 24 (xong 08:00, 09/12/2026)

Chi tiết đầy đủ: `verification-round24.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi; 1 số ước lượng đã chặt lại (kênh farm mạnh hơn đã ghi).**

- **DT2-075 khớp toàn bộ:** khoá quest là hằng số thuần (langProgressStore.ts:244), không nội suy uid ở bất kỳ điểm get/set nào; signOutAccount (authService.ts:434–446) chỉ gọi Firebase signOut + notify — grep removeItem toàn src = 0 điểm xoá khoá quest; LangCloudBackup đúng 7 trường, không có state quest, exportFullBackup không đọc nó.
- **Bổ sung DT2-066/H72 khớp về cơ chế, 1 số chặt lại:** không cooldown/timestamp nào quanh placement; placedStage chốt Math.max đúng langProgressStore.ts:181; credit Duo :639 vô điều kiện, Lang :498/:503 nguyên văn; phiên 12 câu (ZH) / 8 câu (EN/JA); cả 2 engine miễn trừ trừ Tim cho placement. ZH đúng hết = **190 XP / 48 gems** đúng tuyệt đối. **EN/JA đúng hết đo lại = ≥145 XP / 36 gems** (không phải ≈125 / ~31): phép suy gốc bỏ qua bậc 20 điểm kích hoạt từ câu đúng liên tiếp thứ 5 (combo>=4, LangLessonScreen.ts:392+400) — kênh farm thực tế *mạnh hơn* đã ghi; sổ và mục 84 đã chặt lại.
- **Bổ sung DT2-074/H74 khớp tuyệt đối, đếm lại bằng 2 phương pháp:** vũ trụ ký tự ZH **729** chữ Hán phân biệt · JA **201** (101 kana + 100 kanji) · EN **44** IPA; tỉ lệ mẫu số 24,7% / 59,7% / 100%; cùng số tuyệt đối 80/44/4 → **ZH 75 · EN 100 · JA 85** y hệt từng thành phần.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (75 tiêu đề liên tục; hiệu lực 74 = 1/17/37/19; trạng thái 63/10/1 + 1 đã rút).

## 86. Vòng giả định thứ hai mươi hai H75–H77 (xong 08:02, 09/12/2026) — LÀN SÓNG 25 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round22.md` (script mô phỏng của H76 ở `h22-work/`). Kết quả: **H75 ỦNG HỘ · H76 ỦNG HỘ · H77 BỊ BÁC.** Đã bổ sung vào DT2-064, DT2-075; không sinh số mới.

- **H75 (census rò rỉ liên tài khoản) — ỦNG HỘ, bệnh là phổ quát:** 17 store mang tiến độ/thưởng/định danh (3 IndexedDB + 14 localStorage): **17/17 không có uid**, **0/17 được xoá/chuyển chủ khi đăng xuất**; tên hiển thị + onboardingDone cũng của "người trước" (người thứ hai trên cùng máy bị bỏ qua onboarding — router.ts:65). `scopedWorldKey()` mà mọi khoá ZH đi qua là **hàm no-op** (`return k;`) — tầng scope chỉ tồn tại trên danh nghĩa. Nghịch lý hai lớp: 14/17 store vào backup → dữ kiện sót của A bị merge "hợp thức hoá" lên cloud của B (cơ chế DT2-057); 3 store không vào backup (quest, theta, mock-best) rò rỉ thuần tại chỗ → phạm vi sửa của DT2-075 mở rộng cho cả 17 store.
- **H76 (làm lại placement phá theta) — ỦNG HỘ cả hai đầu, có số mô phỏng:** recordBrainAttempt gọi vô điều kiện ở đầu hàm chấm câu cả hai engine (Duo:461 · Lang:381) — placement miễn trừ Tim/retry nhưng **không** miễn trừ cập nhật brain. Người học thật (θ nghe 0,8) làm lại placement ZH sai hết **một lượt** → θ −0,05, dải optimal → support; đúng hết → 1,10/challenge. Người mới: sai hết → −1,03, đúng hết → +0,77 trước khi học bài nào; 2 câu sai liên tiếp cũng ghim dải support; placement đốt 12/15 attempts hệ số K cao của người mới. Theta lệch chảy vào bài thật qua kế hoạch phiên, gợi ý giữa bài và ngân hàng câu theo dải → đã bổ sung vào DT2-064.
- **H77 (quest XP xuyên ngôn ngữ đếm sai) — BỊ BÁC:** không tồn tại bộ đếm XP theo ngôn ngữ để mà lệch — LangProgressStore không có trường XP; census 20 điểm gọi trên 13 màn hình của cả hai họ đều chảy vào **một** ProgressRecord lõi qua recordStudyActivity; quest XP suy ra tại điểm gọi duy nhất từ chính bản ghi lõi; cả hai engine có cờ chống ghi trùng; khoá ngày cùng cơ sở local. Học xen kẽ ZH 100 + EN 80 → quest hiện đúng 180. Sắc thái phụ: XP EN/JA ghi xong thì không phân biệt được nguồn ngôn ngữ ở bất kỳ đâu (bể chung hoàn toàn), và AiTutor là hoạt động duy nhất ghi 0 XP.

## 87. Kiểm chứng vòng 25 — đo lại số sóng 25 (xong 08:04, 09/12/2026)

Chi tiết đầy đủ: `verification-round25.md`. **Kết quả: 4/4 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-075/H75 khớp toàn bộ:** census độc lập đúng **17 store** (14 khoá localStorage tiến độ/thưởng/định danh + 3 IndexedDB: progress/settings/cards), **17/17 không uid** (uid tài khoản chỉ ở AuthUserView và đường dẫn Firestore), **0/17 xoá khi đăng xuất** (mọi removeItem trong src đều là tính năng riêng lẻ). `scopedWorldKey` (mistakeBank.ts:1–3) nguyên văn no-op `return k;`. router.ts:65 đúng dòng quyết định needsOnboarding từ onboardingDone. Backup đúng 5 trường — quest/theta/mock-best vắng mặt (14/17 vào backup). (Sắc thái vi mô: LangPathScreen có biến local tên `uid` nhưng là *unit id* từ DOM dataset, không phải uid tài khoản — không ảnh hưởng kết luận.)
- **Bổ sung DT2-064/H76 khớp toàn bộ:** chạy lại script mô phỏng — θ nghe 0,8 sai hết 1 lượt placement ZH → **−0,0477 ≈ −0,05** (band support); đúng hết → **1,0954 ≈ 1,10** (challenge); người mới −1,0278/+0,7677 — khớp từng số; thuật toán đối chiếu nguyên văn yubaoBrain.ts (K 0,28/0,16, speedBonus 1,15, ngưỡng band). recordBrainAttempt gọi vô điều kiện ở đúng DuoLessonScreen.ts:461 và LangLessonScreen.ts:381, đầu hàm chấm câu, ngoài mọi rẽ nhánh mode; placement chỉ bị trừ khỏi trừ Tim/retry, **không** khỏi cập nhật brain.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (75 tiêu đề liên tục; hiệu lực 74 = 1/17/37/19; trạng thái 63/10/1 + 1 đã rút).

## 88. Vòng giả định thứ hai mươi ba H78–H80 (xong 08:05, 09/12/2026) — LÀN SÓNG 26 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round23.md`. Kết quả: **H78 ỦNG HỘ · H79 ỦNG HỘ · H80 BỊ BÁC (dạng mạnh).** Đã bổ sung vào DT2-057, DT2-075; không sinh số mới.

- **H78 (độ sâu thừa hưởng của người thứ hai) — ỦNG HỘ kèm 1 sắc thái:** cả 5 trường đều thừa hưởng, có cơ chế từng trường — placedStage (path mở ở stage của A; ZH path hiện các unit đã xong sẵn), dailyGoalXp từ SettingsRecord của A, boost (pill ×2 ở rail áp cho bài của B nếu còn trong cửa sổ), rương hai chiều (B nhận thay rương A chưa nhận +25 Ngọc; A đã nhận thì B mất phần), liga/tuần (suy từ XP + tên của A). Sắc thái: placement không phải cổng bắt buộc — cái B thừa hưởng là *kết quả phân lớp* của A, và vì placedStage chỉ tăng theo max + steps chỉ union nên B làm lại placement cũng không hạ/thay mới được → đã bổ sung vào DT2-075.
- **H79 (biên khách → tài khoản) — ỦNG HỘ:** mọi đường đăng nhập (Google/OTP/email/khôi phục phiên) đều tự gọi syncCloudProgress ngay, không hỏi, không kiểm chủ dữ kiện: cloud có doc → merge union/max đúng máy của DT2-057 → ghi ngược cloud, **không thể đảo ngược**; tài khoản trắng → local upload nguyên vẹn (header file tự ghi là chủ ý "gộp tiến độ khách") — trên máy dùng chung, "tiến độ khách" có thể là của người khác và tài khoản hấp thụ vĩnh viễn. Thêm vector settings (bên thắng quyết bởi preferCloudSettings: local trắng ∧ cloud có dữ kiện, hoặc settings cloud mới hơn theo updatedAt — local không trắng vẫn thua khi cloud mới hơn; chỉ onboardingDone/Version được OR/max bảo vệ) → đã bổ sung vào DT2-057.
- **H80 (census sa mạc thưởng) — BỊ BÁC dạng mạnh:** census mọi hoạt động × 3 kênh (gems ⇔ XP vì 0 điểm gọi truyền gemsEarned) — mọi hoạt động học thật được UI dẫn tới đều ghi ít nhất XP + gems; sa mạc-một-kênh (quest) đúng bằng đúng tập DT2-067, **không thành viên mới**. Ứng viên AiTutor đúng 0/0/0 nhưng là màn placeholder "Sắp Ra Mắt" và **không link UI nào dẫn tới** (route mồ côi) → rớt điều kiện giả định. Dictation chỉ là member của union type, không màn hình nào render.

## 89. Kiểm chứng vòng 26 — đo lại số sóng 26 (xong 08:08, 09/12/2026)

Chi tiết đầy đủ: `verification-round26.md`. **Kết quả: 4/4 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi; 1 câu chữ đã chặt lại.**

- **Bổ sung DT2-075/H78 khớp toàn bộ:** LangPathScreen.ts:58 nguyên văn mở theo `lastActiveStage ?? placedStage` của store dùng chung; applyLangPlacementStage (langProgressStore.ts:172–184) ghi placedStage bằng Math.max (:181) + union completedSteps, khoá store không uid. ZH: nhánh placement ở DuoLessonScreen (:622–633) đánh dấu hoàn thành mọi unit/node của các stage dưới vào duoState. Rương: LearningPathScreen.ts:499 nguyên văn điều kiện mở rương; B claim được rương A chưa nhận qua handler earnGems(25) (:677) vào ProgressRecord dùng chung; EN/JA tương tự (LangPathScreen.ts:667).
- **Bổ sung DT2-057/H79 khớp về cơ chế, 1 chi tiết đã chặt:** cả 5 đường (onAuthStateChanged :310 · Google :325 · OTP :383 · signUp :399 · signIn :412) đều tự gọi syncCloudProgress vô điều kiện; header :7 ghi nguyên văn chủ ý gộp khách. Chi tiết sửa: quy tắc settings ở :228–245 là `preferCloudSettings = (local trắng ∧ cloud có dữ kiện) ∨ (cloud.settings.updatedAt > local.settings.updatedAt)` — local *không* trắng vẫn thua nếu settings cloud mới hơn; phát biểu gốc thiếu điều kiện này. Sổ và mục 88 đã chặt lại; kết luận + mức P1 không đổi.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (75 tiêu đề liên tục; hiệu lực 74 = 1/17/37/19; trạng thái 63/10/1 + 1 đã rút).

## 90. Vòng giả định thứ hai mươi bốn H81–H83 (xong 08:08, 09/12/2026) — LÀN SÓNG 27 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round24.md`. Kết quả: **H81 ỦNG HỘ có đính chính · H82 ỦNG HỘ · H83 tiền đề BỊ BÁC nhưng cơ chế hồi sinh có thật.** Đã vào sổ: DT2-076; bổ sung DT2-057, DT2-075.

- **H81 (rương xuyên tài khoản ở tầng cloud) — ỦNG HỘ, đính chính chiều lan:** cả hai hệ rương đều ở store local không gắn uid, claim ghi ngay vào nồi local dùng chung → trên máy chung B cướp được rương của A tại chỗ. Nhưng sync của B chỉ ghi doc cloud **theo uid của B** — **không chạm cloud của A**; máy riêng của A vẫn claim được. A chỉ mất trên mọi thiết bị khi chính A đăng nhập lại trên máy chung (nồi local đã nhiễm union vào cloud A rồi lan xuống các máy khác) → đã bổ sung vào DT2-075.
- **H82 (settings bị ghi đè) — ỦNG HỘ:** merge settings là winner-takes-all toàn bản ghi theo updatedAt (chỉ onboardingDone/Version được bảo vệ); saveSettings dập updatedAt mới ở mọi lần sửa nên settings local của máy dùng chung gần như luôn thắng → tài khoản mất lặng lẽ tên hiển thị, ngôn ngữ, track, mục tiêu ngày, pinyin, theme… và bản thắng ghi ngược lên cloud làm mất luôn bản gốc. Không UI xung đột nào. (SettingsRecord không có trường âm thanh) → đã bổ sung vào DT2-057.
- **H83 (hồi sinh sau reset) — tiền đề BỊ BÁC, sinh mục mới:** app **không có bất kỳ chức năng reset/xoá tiến độ nào** (0 deleteDoc, 0 nút xoá; rules có allow delete nhưng chỉ cho backup_v2 trong khi code ghi backup_v3 — xem DT2-053 — và code không bao giờ gọi xoá) → người dùng không có đường tự xoá dữ kiện. Nhưng tính chất hồi sinh là thật ở tầng cơ chế: merge union/max không có tombstone nên xoá một phía (kể cả xoá doc cloud ngoài app) đều bị phía còn lại hồi sinh nguyên vẹn ở lần sync kế → DT2-076 (P2).

## 91. Kiểm chứng vòng 27 — đo lại số sóng 27 (xong 08:10, 09/12/2026)

Chi tiết đầy đủ: `verification-round27.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-076 khớp toàn bộ:** grep `deleteDoc` toàn src (kể cả test) = **0**; ProfileScreen chỉ có các nút đồng bộ/đăng xuất/đăng nhập/sao chép chứng nhận/cài đặt/tải file sao lưu — **không nút xoá tiến độ hay xoá tài khoản**; 0 hàm reset/clear tiến độ ở production. firestore.rules: cả ba quyền read/create-update/**delete** đều khoá `docId == 'backup_v2'` — allow delete chỉ áp cho backup_v2 trong khi code ghi backup_v3 (authService.ts:274). Tombstone = 0 marker; merge union/max thuần và sync khi cloud trống tải local lên lại — cơ chế hồi sinh đúng như sổ ghi.
- **Bổ sung DT2-075/H81 khớp:** toàn app chỉ có **1 lệnh ghi cloud duy nhất** (setDoc authService.ts:288) với ref theo uid của chính tài khoản đang đăng nhập; updateDoc/writeBatch/runTransaction = 0 → không đường ghi chéo uid. claimedChests cả hai hệ vào snapshot và merge union.
- **Bổ sung DT2-057/H82 khớp:** saveSettings (srsEngine.ts:92–100) dập updatedAt mới vô điều kiện mọi lần gọi; merge settings (authService.ts:230–248) đúng công thức preferCloudSettings, nhánh thắng phủ toàn bản ghi — chỉ onboardingDone (OR) và onboardingVersion (max) được bảo vệ → winner-takes-all đúng khẳng định. SettingsRecord đúng 11 trường, không trường âm thanh.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (76 tiêu đề liên tục; hiệu lực 75 = 1/17/38/19; trạng thái 64/10/1 + 1 đã rút).

## 92. Vòng giả định thứ hai mươi lăm H84–H86 (xong 08:10, 09/12/2026) — LÀN SÓNG 28 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round25.md` (script mô phỏng của H84 ở `h25-work/`). Kết quả: **H84 ỦNG HỘ · H85 BỊ BÁC · H86 ỦNG HỘ.** Đã bổ sung vào DT2-053, DT2-057 và đính chính một dòng cũ trong DT2-057; không sinh số mới.

- **H84 (settings ping-pong hai máy cùng tài khoản) — ỦNG HỘ, kèm nhánh phụ mạnh hơn:** mô phỏng sao nguyên văn saveSettings + merge — máy 1 đổi tên (t1) → máy 2 trên nền cũ chỉ sửa mục tiêu ngày (t2) sync → **tên hoàn nguyên về giá trị cũ ngay tại cloud**, máy 1 sync lại cũng mất vĩnh viễn dù máy 2 không chạm trường tên. Nhánh phụ: router tự gọi saveSettings({activeLang}) khi điều hướng → máy cũ chỉ cần *điều hướng* cũng dập mốc mới và thắng merge kế tiếp. Khác H82: đây là hai máy của chính chủ tài khoản, không cần máy dùng chung → đã bổ sung vào DT2-057.
- **H85 (khoá Gemini theo thiết bị bị thừa hưởng) — BỊ BÁC ở dạng phát biểu:** phía client **không còn khoá Gemini nào** — slot cũ bị geminiKeyPool xoá ngay khi nạp module; các hàm truy cập/proxy đều vô hiệu hoá cứng, 0 điểm gọi ngoài file đó; backup + SettingsRecord không có trường khoá. Khoá thật duy nhất ở secret mã hoá của worker proxy (tài sản người vận hành, không gắn tài khoản người học) và client bản này không gọi worker đó → không quota nào bị tiêu qua app. Sổ đã đính chính: dòng "API key Gemini khoá theo thiết bị" trong bổ sung H47 của DT2-057 là thiết kế cũ, bản hiện tại đã gỡ hẳn.
- **H86 (lệch rules ngoài phép ghi) — ỦNG HỘ:** census toàn repo — code chỉ chạm đúng 1 doc Firestore (backup_v3), 0 phép list/query/doc khác. Ngoài phép ghi của DT2-053, **phép ĐỌC getDoc trên backup_v3 cũng không được rules trong repo cho phép** — và nó đứng trước phép ghi trong luồng nên theo rules repo, sync chết ở bước đọc trước. Phát hiện phụ: kể cả quay về v2, rules còn trần ghi json.size() ≤ 450.000 trong khi validator app cho qua tới 512 KB → dải backup 450–512 KB (~750–910 thẻ FSRS) vẫn chết ghi → đã bổ sung vào DT2-053.

## 93. Kiểm chứng vòng 28 — đo lại số sóng 28 (xong 08:12, 09/12/2026)

Chi tiết đầy đủ: `verification-round28.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-053/H86 khớp toàn bộ:** đọc toàn văn firestore.rules — phép read chỉ cấp cho `docId == 'backup_v2'`, backup_v3 rơi vào catch-all deny → getDoc trên backup_v3 (authService.ts:276, đứng trước setDoc :288) không được phép theo rules repo. Trần rules đúng `json.size() <= 450000`; validator app (securityGuard.ts:12) đúng `MAX_BACKUP_BYTES = 512 * 1024` — dải 450–512 KB qua cổng app nhưng chết ghi theo rules là thật.
- **Bổ sung DT2-057/H84 khớp toàn bộ:** chạy lại mô phỏng — máy 1 đổi tên → cloud "Bình"; máy 2 nền cũ chỉ sửa goal rồi sync → cloud hoàn nguyên **"An"**; máy 1 sync lại cũng "An" — tên mất vĩnh viễn; nhánh điều hướng cho cùng kết quả. Đối chiếu code thật: saveSettings dập updatedAt mọi lần gọi, merge winner-takes-all chỉ bảo vệ onboardingDone/Version; router.ts:105 nguyên văn tự gọi saveSettings({activeLang}) khi điều hướng (lặp ở :160–202 cho nhánh zh).
- **Đính chính DT2-057/H85 khớp, 1 sắc thái vi mô:** geminiKeyPool.ts:8–16 nguyên văn — slot khoá cũ bị removeItem ở top-level khi nạp module; cả 4 hàm truy cập vô hiệu hoá cứng. Sắc thái: ngoài file đó còn 1 file **test** tham chiếu 2 hàm — nhưng chỉ để khẳng định trạng thái tắt; **điểm gọi production = 0**, kết luận không đổi.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (76 tiêu đề liên tục; hiệu lực 75 = 1/17/38/19; trạng thái 64/10/1 + 1 đã rút).

## 94. Vòng giả định thứ hai mươi sáu H87–H89 (xong 08:14, 09/12/2026) — LÀN SÓNG 29 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round26.md` (script mô phỏng của H87 ở `h26-work/`). Kết quả: **H87 ỦNG HỘ (kèm điều kiện) · H88 ỦNG HỘ (chặt lại cơ chế) · H89 BỊ BÁC.** Đã bổ sung vào DT2-053, DT2-057; ghi chú liên hệ ở DT2-058.

- **H87 (chỉ điều hướng cũng đầu độc merge) — ỦNG HỘ:** saveSettings dập updatedAt = now lên toàn bộ bản ghi local ở mọi lần gọi; điều kiện cháy là điều hướng **qua biên ngôn ngữ** so với activeLang lưu local (chuyển tab ngôn ngữ là điều hướng thuần) — router gọi tại :105 (en/ja) và 7 điểm route zh. Mô phỏng sao nguyên văn: máy cũ chỉ bấm sang tab EN → bản ghi cũ (tên/goal/theme tháng trước) thắng merge vì mốc vừa dập, ghi ngược cloud, máy chính sync sau cũng bị hoàn nguyên. Điều kiện hại: con dấu rơi trước một lần sync thành công — 3 đường thật (cửa sổ đua lúc mở app: router chạy ngay, auth init hoãn ≥400 ms + mạng; offline rồi sync sau; khách → đăng nhập theo H79). Vector thứ ba của họ DT2-057, nhẹ nhất: không cần sửa settings, không cần người thứ hai.
- **H88 (dải chết 450–512 KB trong luồng thật) — ỦNG HỘ, chặt lại cơ chế:** tầng chặn duy nhất ở đường sync-đi là **rules tại bước setDoc** — validator 512 KB của app *không đứng trong đường này* (chỉ áp cho file nhập + bản cloud đọc về). Thêm lệch đơn vị đo: validator so rawText.length (ký tự UTF-16) dù hằng tên là BYTES, rules so json.size() (byte UTF-8) → dải chết thực tế là byte > 450.000 ∧ ký tự ≤ 524.288, chạm ở ~750–910 thẻ FSRS. Payload chỉ tăng đơn điệu (không đường xoá — DT2-076) → mất đồng bộ lặng lẽ **vĩnh viễn** → đã bổ sung vào DT2-053 + ghi chú ở DT2-058.
- **H89 (sản phẩm Firebase ngoài Firestore + Auth) — BỊ BÁC:** census toàn repo chỉ 3 module Firebase được import (app ×1, auth ×12, firestore ×3); ensureFirebase chỉ khởi tạo Auth + Firestore; không Storage/Analytics/Functions/RemoteConfig/Messaging/Performance ở đâu cả, không firebase.json/storage.rules; storageBucket/messagingSenderId chỉ là chuỗi cấu hình chết. Khoá cấu hình client lộ trong bundle là theo thiết kế (apiKey là định danh) — ý nghĩa duy nhất: rules là điểm tựa bảo vệ duy nhất, và đó chính là chỗ đang lệch ở DT2-053. Giá trị của vòng: thu hẹp đối chiếu rules deploy xuống đúng **1 doc × 3 phép + trần kích thước**.

## 95. Kiểm chứng vòng 29 — đo lại số sóng 29 (xong 08:16, 09/12/2026)

Chi tiết đầy đủ: `verification-round29.md`. **Kết quả: 4/4 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-057/H87 khớp toàn bộ:** chạy lại mô phỏng (exit 0) — máy cũ chỉ bấm chuyển tab EN → updatedAt bị dập mới, preferCloudSettings = false, settings sau merge = bản cũ (An/10/light) ghi ngược lên cloud: chỉ điều hướng thuần cũng thắng merge. Đối chiếu code thật: saveSettings dập mốc lên toàn bộ bản ghi mọi lần gọi; công thức merge ở authService.ts:226–243 khớp script từng dòng. Đếm điểm gọi từ router: đúng **1 điểm en/ja (router.ts:105) + đúng 7 điểm zh** (:160/:166/:182/:187/:192/:197/:202), mọi điểm đều có cổng `activeLang !== <route lang>`.
- **Bổ sung DT2-053/H88 khớp toàn bộ:** grep toàn repo — validateAndSanitizeBackup chỉ có đúng **2 điểm gọi production**: ProfileScreen.ts:367 (nhập file) và authService.ts:281 (bản cloud *đọc về*); đọc nguyên văn syncCloudProgress (:268–293): payload đi ra setDoc thẳng, **không qua validator ở bất kỳ điểm nào**. Validator so rawText.length (đơn vị UTF-16) với MAX_BACKUP_BYTES = 512 × 1024 (securityGuard.ts:12, :121–123) — lệch đơn vị đo là thật; rules chặn json.size() ≤ 450.000 byte UTF-8 → dải chết byte > 450.000 ∧ ký tự ≤ 524.288 đứng vững.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (76 tiêu đề liên tục; hiệu lực 75 = 1/17/38/19; trạng thái 64/10/1 + 1 đã rút; tổng các nhóm ở đầu sổ cộng đúng 75).

## 96. Vòng giả định thứ hai mươi bảy H90–H92 (xong 08:16, 09/12/2026) — LÀN SÓNG 30 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round27.md` (script đo của H92 ở `h27-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-053, DT2-057; không sinh số mới.

- **H90 (cửa sổ đua lúc mở app) — ỦNG HỘ:** thắng được thật, không chỉ lý thuyết — startRouter chạy ngay khi module nạp, còn initAuthService bị hoãn tới sự kiện load **+400 ms** (comment trong code tự ghi "khởi động lười"), sau đó còn phải dynamic-import 3 chunk Firebase + khôi phục phiên rồi mới tới exportFullBackup chụp bản local để merge. Không mutex/hàng đợi nào serialize router với sync. Cửa sổ thực tế **≥1–2 giây** (mạng chậm: nhiều giây) — chỉ cần bấm 1 tab ngôn ngữ khác activeLang đã lưu là mốc settings bị dập trước bản chụp → đường kích hoạt dễ nhất của vector H87 → đã bổ sung vào DT2-057.
- **H91 (lastSyncAt là tín hiệu chết) — ỦNG HỘ:** lastSyncAt có đúng **1 điểm hiển thị duy nhất** (ProfileScreen.ts:126) — chuỗi tĩnh chỉ hiện giờ:phút:giây (không ngày), **không persist** (reload là null), và **0 dòng code** nào tính độ cũ/ngưỡng/cảnh báo ở bất kỳ đâu; AppShell không có chỉ báo sync. Mọi caller tự động đều vứt kết quả — mất đồng bộ nhiều ngày là vô hình tuyệt đối → đã bổ sung vào DT2-053.
- **H92 (ngòi nổ thời gian) — ỦNG HỘ, mạnh:** đo trên dữ kiện thật — thẻ đã ôn **622 byte/thẻ** (mới 557), payload nền ~3,3 KB → chạm trần rules 450.000 byte ở **~719 thẻ** ≈ 55% từ vựng main-track ZH (cả 3 ngôn ngữ chảy vào cùng store cards). Nhịp điển hình (10 phút/ngày ≈ 1 bài ≈ 6 thẻ/ngày) chạm trần sau **~4 tháng**; 2 bài/ngày ~2 tháng; học nhẹ ~8 tháng — mọi kịch bản đều xa dưới 2 năm, và payload chỉ tăng đơn điệu (không đường xoá — DT2-076) nên đây là điểm cuối chắc chắn của mọi tài khoản học kiên trì nếu rules đã deploy khớp rules repo, không phải ca biên → đã bổ sung vào DT2-053.

## 97. Kiểm chứng vòng 30 — đo lại số sóng 30 (xong 08:18, 09/12/2026)

Chi tiết đầy đủ: `verification-round30.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **H90/DT2-057 khớp toàn bộ:** main.ts — startRouter chạy đồng bộ ngay cuối module; initAuthService hoãn tới sự kiện load + setTimeout 400 ms, comment nguyên văn "Khởi động Auth + Cloud Sync lười". ensureFirebase dynamic-import đúng 3 chunk (app/auth/firestore); syncCloudProgress chụp exportFullBackup() (:275) trước getDoc/merge (:283), merge so settings.updatedAt ở :230. Grep mutex/lock/queue/inProgress trên authService + router = **0**. saveSettings dập updatedAt vô điều kiện; router gọi tại :105 + đúng 7 điểm zh. Sắc thái duy nhất: độ rộng cửa sổ "≥1–2 giây" là ước lượng cấu trúc — vòng này xác nhận cơ chế chứ không đo mili-giây máy thật.
- **H91/DT2-053 khớp toàn bộ:** lastSyncAt có đúng **1 điểm hiển thị** (ProfileScreen.ts:126, toLocaleTimeString — chỉ giờ:phút:giây); state là biến RAM trong authService, 0 localStorage → reload là null (mọi notify signed-in đặt null, chỉ sync thành công ở :289 mới gán); 0 dòng code tính độ cũ/cảnh báo; AppShell đọc getAuthState (:93) nhưng **0 lần chạm lastSyncAt**, không chỉ báo sync.
- **H92/DT2-053 khớp toàn bộ:** chạy lại script — thẻ mới **557**, đã ôn **622** byte/thẻ (min 558, max 705), payload nền **3.310 byte** → chạm trần 450.000 ở **~719 thẻ**; 6 thẻ/ngày → ~120 ngày, 12/ngày → ~60 ngày; kịch bản học nhẹ ~8 tháng là suy ra số học (719/3 ≈ 240 ngày), script không in trực tiếp.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (76 tiêu đề liên tục; hiệu lực 75 = 1/17/38/19; trạng thái 64/10/1 + 1 đã rút).

## 98. Vòng giả định thứ hai mươi tám H93–H95 (xong 08:20, 09/12/2026) — LÀN SÓNG 31 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round28.md` (script đo ở `h28-work/`). Kết quả: **H93 ỦNG HỘ (mạnh hơn phát biểu) · H94 BỊ BÁC ở con số >90% · H95 ỦNG HỘ.** Đã vào sổ: DT2-077; bổ sung DT2-053; ghi chú liên hệ ở DT2-058.

- **H93 (đua các trần) — ỦNG HỘ, mạnh hơn gốc:** đường ghi-đi không qua validator (setDoc thẳng) nên trần rules 450.000 byte là trần hiệu lực đầu tiên và duy nhất — chạm ở ~560–800 thẻ tuỳ độ đầy của thành phần phụ. Validator 512 KB bị áp đảo về toán học (ký tự ≤ byte nên doc qua được rules luôn qua validator). Clamp 5.000 thẻ bất khả thi không chỉ với người học 1 ngôn ngữ (ZH tối đa 1.650 id) mà với **mọi người học thật**: production chỉ tạo facet `vocab`, vũ trụ tối đa cả 3 ngôn ngữ + 2 track phụ = 1.650 + 1.314 + 1.360 = **4.324 thẻ < 5.000** → đã bổ sung vào DT2-053 + ghi chú ở DT2-058 (phần sống của validator là các điều kiện còn lại, đặc biệt lệch version).
- **H94 (thành phần payload) — BỊ BÁC ở ngưỡng >90%:** thẻ chiếm ~59–65% ở 200 thẻ, ~79–83% ở 500 thẻ, **~80–85% tại điểm chạm trần** (phụ bơm tối đa → 80,4%; hồ sơ nhất quán → 84,7%). Vẫn là số hạng áp đảo và duy nhất có thể đẩy qua trần — mọi thành phần phụ đều bị cap cứng, tổng tối đa ~88 KB; số hạng phụ đáng kể duy nhất là ngân hàng lỗi 3 ngôn ngữ ~45 KB khi đầy cap (80 ZH + 60 EN + 60 JA) → tỉ trọng đã đính chính trong bổ sung DT2-053.
- **H95 (đua đọc-ghi trong cùng một máy) — ỦNG HỘ, có bản đồ mất/sống theo kho:** cửa sổ đua có thật khi cloud đã có backup hợp lệ (mọi lần sync từ lần thứ hai); sync tự kích hoạt lúc đăng nhập/khôi phục phiên, không khoá chống chạy trùng. **Mất:** progress + settings (put toàn bộ từ bản chụp đầu sync), lượt ôn của thẻ đã có trong cửa sổ (merge chỉ chọn theo updatedAt giữa cloud và bản chụp), toàn bộ duoState ZH (import thay thế toàn bộ localStorage). **Sống:** thẻ mới tạo trong cửa sổ (vòng put không chạm), EN/JA (import đọc lại local hiện tại rồi union — bất đối xứng với ZH nằm ngay trong code), nhiệm vụ ngày (ngoài backup) → DT2-077 (P2, nguy cơ).

## 99. Kiểm chứng vòng 31 — đo lại số sóng 31 (xong 08:23, 09/12/2026)

Chi tiết đầy đủ: `verification-round31.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-077 khớp toàn bộ:** đọc nguyên văn luồng — syncCloudProgress (authService.ts:268–296) chụp exportFullBackup() ở :275, merge, ghi ngược từ bản chụp. Nhánh ZH importDuoCloudSnapshot (mistakeBank.ts:337–368) ghi thẳng từng khoá localStorage bằng giá trị snapshot — không đọc local hiện tại; nhánh EN/JA importMultiLangCloudSnapshot (langProgressStore.ts:225–229) gọi mergeOneLangStore(loadLangProgress(...), snap) — đọc lại local tại thời điểm áp rồi union. Bất đối xứng nằm ngay trong code đúng như sổ ghi. Sync tự kích hoạt qua onAuthStateChanged (cháy cả khi khôi phục phiên); grep lock/inProgress/mutex trên authService = **0**.
- **Bổ sung DT2-053/H93+H94 khớp toàn bộ:** đếm độc lập từ content thật — ZH main 395+333+315+272 = 1.315, bct 170, nang-cao 165 → ZH **1.650**; EN 320+306+349+339 = **1.314**; JA 340×4 = **1.360** → tổng **4.324**, cả 4.324 id đều phân biệt nên trần thẻ đúng 4.324 < 5.000. Production chỉ có đúng 3 điểm tạo thẻ (DuoLessonScreen:604, LangLessonScreen:478, StoriesScreen:443), cả 3 `facet: 'vocab'`; facet sentence/writing chỉ có trong type. Chạy lại 2 script h28-work: kịch bản A chạm trần 450.000 byte tại ~581 thẻ, thị phần thẻ **80,4%**; kịch bản B ~612 thẻ, **84,7%** — khoảng ~80–85% của sổ đứng vững.
- **Ghi chú DT2-058 khớp, 1 sắc thái vi mô:** clamp `parsed.cards.slice(0, 5000)` tồn tại thật nhưng ở securityGuard.ts:**154**, trong khi báo cáo H93 trích :169 — ghi chú trong sổ không trích số dòng nên không mục sổ nào bị ảnh hưởng.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (77 tiêu đề liên tục; hiệu lực 76 = 1/17/39/19; trạng thái 64/11/1 + 1 đã rút).

## 100. Vòng giả định thứ hai mươi chín H96–H98 (xong 08:23, 09/12/2026) — LÀN SÓNG 32 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round29.md`. Kết quả: **H96 ỦNG HỘ · H97 ỦNG HỘ MỘT PHẦN · H98 ỦNG HỘ MỘT PHẦN.** Đã vào sổ: DT2-078, DT2-079.

- **H96 (nhập file cũ mất ZH không cần đua) — ỦNG HỘ:** đường nhập file ở ProfileScreen áp backup qua applyBackupLocally **ngay lập tức — không merge, không so exportedAt với local, không hộp xác nhận**; importDuoCloudSnapshot ghi đè vô điều kiện cả 9 trường ZH bằng setItem trần, và DuoCloudSnapshot không có trường version/updatedAt cấp snapshot nên cổng chặn là bất khả thi về cấu trúc. Nhập file cũ là mất tiến độ ZH mới hơn ngay tại chỗ. Sắc thái: đường sync cloud có merge union nên "cloud cũ hơn" tự nó không mất theo cách này (mất qua DT2-077 là cơ chế khác) → DT2-078 (P2).
- **H97 (facet chết) — ỦNG HỘ MỘT PHẦN:** CardFacet = 'vocab' | 'sentence' | 'writing' nhưng toàn repo chỉ có 3 điểm gọi addCardToSrs ở production, cả 3 đều literal 'vocab' → sentence/writing là bề mặt kiểu chết, 0 điểm tạo. Nhưng vế "test xanh trên đường chết" **bị bác**: test cũng chỉ dùng vocab (4 lượt/3 file), không test nào chạm hai facet chết — khoảng trống là kiểu ↔ production, không phải test ↔ production. Ghi nhận vệ sinh code, không vào sổ.
- **H98 (ngân hàng lỗi đầy thì quên chẩn đoán) — ỦNG HỘ MỘT PHẦN:** EN/JA đúng như giả định — recordLangMistake không sắp xếp, không trường thời gian, slice(0, 60) cắt đuôi theo thứ tự chèn, mù số lần sai (từ sai 5 lần cũ bị đuổi trước từ mới sai 1 lần). ZH local thì **bị bác**: listMistakes sắp theo misses giảm dần nên đuổi mục ít-lần-sai nhất trước. Cả hai đường merge đều cắt theo thứ tự chèn Map, mù ưu tiên. Phát hiện kèm: ngưỡng chẩn đoán "3 lần sai qua 2 buổi" chưa tồn tại trong code (0 consumer tính theo ngưỡng misses) và dữ kiện không đủ để tính — ZH chỉ giữ 1 mốc updatedAt bị ghi đè, EN/JA không có mốc thời gian nào → DT2-079 (P2).

## 101. Kiểm chứng vòng 32 — đo lại số sóng 32 (xong 08:25, 09/12/2026)

Chi tiết đầy đủ: `verification-round32.md`. **Kết quả: 4/4 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-078 khớp toàn bộ:** handler nhập file (ProfileScreen.ts:358–382) validate xong gọi applyBackupLocally ngay (:369), không hộp xác nhận, không merge; grep exportedAt toàn src cho 0 điểm so với local (chỉ đóng dấu khi export + validator mang qua). DuoCloudSnapshot (mistakeBank.ts:24–34) đúng 9 trường, không version/updatedAt cấp snapshot; importDuoCloudSnapshot ghi thẳng cả 9 trường bằng setItem trần, 0 phép so sánh. Sắc thái vi mô duy nhất: H96 trích handler :358–378, thực tế chạy tới :382 — lệch 4 dòng biên, không ảnh hưởng khẳng định.
- **DT2-079 khớp toàn bộ:** EN/JA recordLangMistake — mục cũ chỉ misses += 1 tại chỗ không đổi vị trí, slice(0, 60) cắt đuôi theo thứ tự chèn; LangMistakeEntry không có trường thời gian; loadLangProgress không sắp lại. ZH listMistakes sắp misses giảm dần (hoà thì updatedAt giảm dần) nên đuổi mục ít-sai nhất trước — đúng như sổ ghi. Cả hai đường merge đều cắt theo thứ tự chèn Map. Consumer của misses ngoài hai store chỉ là huy hiệu hiển thị (3 điểm) — **0 consumer tính ngưỡng "3 lần sai qua 2 buổi"**.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (79 tiêu đề liên tục; hiệu lực 78 = 1/17/41/19; trạng thái 66/11/1 + 1 đã rút).

## 102. Vòng giả định thứ ba mươi H99–H101 (xong 08:26, 09/12/2026) — LÀN SÓNG 33 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round30.md`. Kết quả: **H99 ỦNG HỘ (2 ngoại lệ) · H100 ỦNG HỘ MỘT PHẦN · H101 ỦNG HỘ (chặt cơ chế).** Đã mở rộng DT2-078; bổ sung DT2-058, DT2-079; không sinh số mới.

- **H99 (bán kính đầy đủ của một lần nhập file) — ỦNG HỘ:** applyBackupLocally (authService.ts:255–267) put nguyên trạng **progress + settings** — ProgressRecord là lõi dùng chung cả 3 ngôn ngữ nên nhập file cũ hoàn nguyên XP/Ngọc/streak/cài đặt của *toàn tài khoản*, cộng 9 trường duoState ZH ghi đè trần. Thẻ bị put theo key **không so updatedAt** (khác mergeFullBackups có so) — thẻ trong file đè thẻ local mới hơn, nhưng thẻ chỉ-có-ở-local không bị xoá. Hai ngoại lệ: EN/JA langState được **merge** với local hiện tại nên không hoàn nguyên; 3 kho quest ngày/theta IRT/mock-best **không nằm trong định dạng backup** (LangCloudBackup chỉ 7 trường) nên không bị chạm → đã mở rộng phạm vi DT2-078.
- **H100 (cổng version khi nhập) — ỦNG HỘ MỘT PHẦN:** file cũ bị từ chối **toàn bộ, không migration** ở cả 3 kịch bản (version ≠ 2 → lỗi định dạng; v2 không dấu → lỗi "thiếu chữ ký toàn vẹn" vì đường file bắt requireSignature = true; v2 dấu thế hệ cũ → lỗi sai chữ ký — salt hiện tại tự khai "v3"). Nhưng vế "lặng lẽ" **bị bác**: lỗi hiện rõ qua thông báo tiếng Việt trên Profile. Phần lặng lẽ thật nằm ở sanitize: trường lạ bị ép mặc định (track→co-ban, goal→10, activeLang→zh) và file thiếu duoState bị **thay lặng bằng snapshot ZH của thiết bị hiện tại** (securityGuard.ts:207). Bất đối xứng: đường đọc cloud gọi validator với requireSignature = false — chỉ đường file mới bắt dấu. Chiều ngược (file mới → app cũ) chưa kết luận được từ repo → đã bổ sung vào DT2-058.
- **H101 (sắp xếp ZH trên bản lưu hay bản hiện) — ỦNG HỘ, chặt cơ chế:** sắp xếp là phép toán phía đọc, nhưng **mọi đường ghi local đều đọc-qua-listMistakes rồi ghi lại** và saveMistakes cắt 80 theo thứ tự được trao → bản lưu thực tế luôn mang thứ tự đã sắp, điểm cắt rơi vào đuôi = đuổi ít-lần-sai nhất (hoà thì cũ nhất văng trước; mục mới unshift lên đầu nên sống qua lần cắt đó). Hai ngoại lệ mù ưu tiên: nhập snapshot lạ (validator không cap/sắp duoState — cắt theo thứ tự file) và merge (đã thuộc DT2-079) → đã bổ sung vào DT2-079.

## 103. Kiểm chứng vòng 33 — đo lại số sóng 33 (xong 08:28, 09/12/2026)

Chi tiết đầy đủ: `verification-round33.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Mở rộng DT2-078/H99 khớp toàn bộ:** đọc nguyên văn applyBackupLocally (authService.ts:255–267) — put nguyên trạng progress và settings; vòng put thẻ upsert theo key, **0 phép so updatedAt** — trong khi mergeFullBackups (:203–207) có chọn bản thẻ mới hơn theo updatedAt. LangCloudBackup (authService.ts:42–50) đúng **7 trường** (version/exportedAt/progress/settings/cards/duoState/langState); grep xác nhận 3 kho quest ngày/theta IRT/mock-best chỉ sống ở langProgressStore/yubaoBrain/yubaoScore, 0 lần xuất hiện trong authService + securityGuard.
- **Bổ sung DT2-058/H100 khớp toàn bộ:** ProfileScreen.ts:367 gọi validator với `requireSignature = true`, authService.ts:281 (đường cloud) với `false` — bất đối xứng đúng nguyên văn. securityGuard.ts:207: `duoState: parsed.duoState ?? exportDuoCloudSnapshot()` — thay lặng bằng snapshot ZH của thiết bị hiện tại là thật; ép mặc định ở :148–151 (goal→10, activeLang→zh, track→co-ban, theme→light); salt ở :13 đúng `yb-lang-v3-seal-2026`; version ≠ 2 bị từ chối ở :130, không nhánh migration nào khác trong src.
- **Bổ sung DT2-079/H101 khớp toàn bộ:** listMistakes (mistakeBank.ts:63–75) sắp misses giảm dần ở phía đọc; saveMistakes (:77–83) cắt slice(0, 80) theo đúng thứ tự được trao, không tự sắp; cả recordMistake (:94 → save :130) và markMistakePracticed (:140 → save :148/:155) đều đọc-qua-listMistakes rồi ghi lại → bản lưu thực tế mang thứ tự đã sắp như sổ ghi.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:00 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (79 tiêu đề liên tục; hiệu lực 78 = 1/17/41/19; trạng thái 66/11/1 + 1 đã rút). Lưu ý phương pháp của đội kiểm: grep thô dòng "Mức độ" cho số cao hơn vì vài mục nhắc P0/P1 trong câu giải thích — đã rà tay theo mức chính từng mục, kết quả khớp.

## 104. Vòng giả định thứ ba mươi mốt H102–H104 (xong 08:32, 09/12/2026) — LÀN SÓNG 34 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round31.md` (script ở `h31-work/` — H102 dùng ts-fsrs@5.2.0 đúng pin của repo; H104 sao nguyên văn logic yubaoBrain). Kết quả: **H102 ỦNG HỘ toàn bộ · H103 ỦNG HỘ (có điều kiện kích hoạt) · H104 ỦNG HỘ MỘT PHẦN — hai con số của phát biểu gốc đều sai.** Đã bổ sung vào DT2-058, DT2-064, DT2-078; không sinh số mới.

- **H102 (nhập file làm FSRS đi lùi) — ỦNG HỘ cả vế "đường duy nhất":** toàn repo chỉ 3 điểm ghi vào store cards; đường nhập file put thẻ **không so updatedAt**, trong khi đường sync có newer-wins qua mergeFullBackups. Mô phỏng thẻ thật 2 thời điểm: file 2 tháng tuổi kéo stability **163 → 46,3** (×3,5), due 19/04/2027 → 07/11/2026 (**tới hạn ngay**); lần ôn kế tính từ trạng thái lùi (213 thay vì 250 ngày) và quỹ đạo không tự lành. Thẻ có lapse sau export: lapses 1→0, difficulty 7,34→2,10 — **rơi khỏi tập 'weak'**. Trần đo thật: stability lùi tối đa **~×216** (497,9 → 2,31), due lùi tối đa ~12 tháng → đã bổ sung vào DT2-078 (việc sửa phải gồm so updatedAt từng thẻ, không chỉ hộp xác nhận).
- **H103 (ép track đổi đường học) — ỦNG HỘ:** cú ép ở securityGuard:149 chạy ở **cả hai đường** (nhập file + đọc cloud khi sync — bản cũ đọc backup của bản mới có thể ép rồi ghi ngược lên cloud). Track quyết định thật: file giáo trình (3 file khác nhau thật — "Sinh tồn"/"Làm quen công việc"/"Sống sâu hơn"), ngân hàng từ gộp theo track, tab track trên đường học — bị ép là hoán đổi toàn cục lặng lẽ. Sắc thái: file hợp lệ 'bct'/'nang-cao' từ chính bản này thì giữ nguyên; cú ép chỉ cháy với giá trị track lạ (phiên bản khác/file hỏng) — đúng kịch bản lệch schema của DT2-058 → đã bổ sung vào DT2-058.
- **H104 (theta lạnh trên máy mới) — ỦNG HỘ MỘT PHẦN, đính chính 2 số:** band tại θ lạnh là **'optimal'**, không phải 'support' (support cần trượt 2 câu liên tiếp, thoát ngay ở câu đúng kế); band về 'challenge' chỉ sau **4 attempt đúng liên tiếp** — không phải >20. Cái lạnh thật nằm ở θ: θ trung bình cần **32 attempt** (đáp thường) / 29 (đáp nhanh) mới chạm 0,75, **46/39** mới chạm 0,90; θ **nói** cần **128/112 attempt** (~8–10 buổi) vì chỉ có 1/16 kind. Picker ở θ lạnh kẹt ở kind dễ nhất (mô hình chọn tự do: avg kẹt 0,625 không hội tụ trong 400 attempt); weakestSkill tại điểm lạnh = 'listen' do hoà 0–0–0–0. Mock-best trống làm Score mất tới 20/120 cho tới khi thi lại. Không đường khôi phục tắt: onboardingDone/placedStage khôi phục đủ nên app không đề xuất placement lại, mà placement cũng không khởi tạo theta (DT2-064) → đã bổ sung vào DT2-064.

## 105. Kiểm chứng vòng 34 — đo lại số sóng 34 (xong 08:33, 09/12/2026)

Chi tiết đầy đủ: `verification-round34.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-078/H102 khớp toàn bộ:** grep toàn src — đúng **3 điểm ghi** vào store cards (srsEngine:258 tạo mới, srsEngine:299 reviewCard, authService:261 vòng put nhập file); applyBackupLocally put thẻ với **0 phép so updatedAt** (mergeFullBackups có newer-wins). Chạy lại script h102 tái lập từng số: stability **163 → 46,32** (×3,5), due 19/04/2027 → 07/11/2026 (**tới hạn ngay**), lần ôn kế 213 thay vì 250 ngày; thẻ B lapses 1→0, difficulty 7,34→2,10, rơi khỏi tập 'weak'; trần lùi **×215,5 ≈ ×216** (497,88 vs 2,31).
- **DT2-058/H103 khớp toàn bộ:** cú ép track ở đúng securityGuard.ts:149 nguyên văn; validateAndSanitizeBackup có đúng 2 điểm gọi production (ProfileScreen:367 nhập file + authService:281 đọc cloud) → ép chạy ở cả hai đường. Ba file giáo trình khác nhau thật: 24.138 / 29.721 / 28.837 byte, Chặng 1 lần lượt "Sinh tồn" · "Làm quen công việc" · "Sống sâu hơn".
- **DT2-064/H104 khớp toàn bộ:** chạy lại script h104 — band tại θ lạnh = **'optimal'** (không phải support); về 'challenge' sau đúng **4 attempt đúng liên tiếp** ở cả 3 mô hình; θ nói chạm 0,75 sau **128** attempt (đáp thường) / 112 (đáp nhanh); θ trung bình 0,75 sau 32, 0,90 sau 46 — mọi số phụ trợ cũng tái lập.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (79 tiêu đề liên tục; hiệu lực 78 = 1/17/41/19; trạng thái 66/11/1 + 1 đã rút).

## 106. Vòng giả định thứ ba mươi hai H105–H107 (xong 08:36, 09/12/2026) — LÀN SÓNG 35 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round32.md`. Kết quả: **H105 ỦNG HỘ (2 chi tiết bị bác) · H106 ỦNG HỘ (có ngoại lệ) · H107 tỉ trọng ỦNG HỘ MỘT PHẦN, vế tự xác nhận ỦNG HỘ TOÀN BỘ.** Đã vào sổ: DT2-080; bổ sung DT2-058, DT2-078; đính chính một câu trong bổ sung H104 của DT2-064.

- **H105 (consumer của tập weak) — ỦNG HỘ ở vế chính:** census consumer của filterDueCards trong production chỉ có đúng ReviewScreen, và nó là consumer **hành vi** thật: rebuildQueue() dựng queue ôn từ tập weak (tab "Thẻ yếu") và tập due (queue mặc định) — thẻ hồi quy của H102 biến mất khỏi phiên ôn yếu, thẻ bị kéo due về quá khứ lọt ngay vào queue mặc định; dueCount/weakCount tính tươi mỗi render nên nhãn nút nhảy số cùng ngày. Hai chi tiết bị bác: queue **không sắp ưu tiên** (giữ thứ tự IndexedDB — đổi thành phần, không đổi ranking), và adaptiveLessonGenerator **không đọc tập weak** (weakestSkill của nó là theta). Kênh hành vi thứ hai của cùng hồi quy nằm ở pickCardsAtRiskOfForgetting (retrievability suy từ stability — tiêm "sắp quên" vào bài unit), không phải tập weak → đã bổ sung vào DT2-078.
- **H106 (đổi track thì tiến độ stage ra sao) — ỦNG HỘ:** khoá node ZH mang tiền tố track ngay trong định dạng (`${track}:t…:l…`, :comp, :story, :radio, rương, legendary) và phía đọc tra bằng track hiện hành, track còn chọn cả file giáo trình/thư mục stage → sau cú ép về 'co-ban', đường học hiện **0/N toàn cục, rương khoá lại, Huyền Thoại mất** dù completedNodeKeys còn nguyên trong localStorage; track quay lại đúng là khớp lại y hệt. Ngoại lệ không khoá track: Chặng 0 (`zh:f0:*`), completedLessons/XP, và EN/JA hoàn toàn không bị chạm → đã bổ sung vào DT2-058.
- **H107 (tỉ trọng + tự xác nhận của kind nói) — tỉ trọng ỦNG HỘ MỘT PHẦN, tự xác nhận ỦNG HỘ TOÀN BỘ và mạnh hơn gốc:** "1/16" là tỉ trọng của **bảng kind** (16 kind, 1 kind speak duy nhất: quick-speak, β 1,05 cao nhất), không phải attempts. Production chỉ có 2 điểm push quick-speak, **đúng 1 câu/phiên chính** và 0 ở mọi phiên phụ → attempts nói thật ≈ **1/19 (ZH) · 1/11 (EN/JA)**, ~4–9% tuỳ chế độ. Nút "Xác nhận đã thu âm luyện nói" gọi finishQuestion(true)/finishQ(true) vô điều kiện (ZH DuoLessonScreen:1775, EN/JA LangLessonScreen:1290) và cổng chấm gọi recordBrainAttempt vô điều kiện; đường ASR chỉ ghi khi ≥70%, trượt/bỏ qua = không ghi → **theta nói chỉ bao giờ nhận ok=true**, tính ở β khó nhất (+~0,21/attempt giai đoạn K 0,28), không có lực kéo xuống; trên Safari 100% attempts nói là tự xác nhận, trên Chrome nút WAV cũng bypass được ASR → DT2-080 (P2).

## 107. Kiểm chứng vòng 35 — đo lại số sóng 35 (xong 08:38, 09/12/2026)

Chi tiết đầy đủ: `verification-round35.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-080 khớp toàn bộ:** handler nút "Xác nhận đã thu âm luyện nói" — ZH tại DuoLessonScreen.ts:1775 (gọi finishQuestion(true) ở :1776), EN/JA tại LangLessonScreen.ts:1290 (gọi thẳng finishQ(true, q)); cả hai hàm finish đều gọi recordBrainAttempt vô điều kiện ở đầu hàm (:461/:381). Đường ASR: chỉ khi đạt ≥70% mới gọi finish(true) — dưới 70% chỉ hiện status + render, nút bỏ qua đi thẳng goNext(), đều không ghi attempt. Bảng β trong yubaoBrain.ts có đúng 16 kind, quick-speak β = 1,05 là cao nhất và là kind 'speak' duy nhất; Δ phụ trợ tại θ=0/K=0,28 tái tính ≈ +0,207 ≈ +0,21 như sổ ghi.
- **Bổ sung DT2-078/H105 khớp:** census filterDueCards trong production — chỉ ReviewScreen.ts dùng (định nghĩa ở srsEngine.ts:305), 0 file khác kể cả adaptiveLessonGenerator; rebuildQueue dựng queue theo filter due/weak/all, dueCount/weakCount tính tươi mỗi render tại :102–103.
- **Bổ sung DT2-058/H106 khớp:** khoá node ZH đều mang tiền tố `${track}:` (:l…, :comp, :story, :radio, :chest, legendary) ở cả phía ghi lẫn phía tra cứu; Chặng 0 dùng `zh:f0:*` (foundationProgress.ts:15,19) — không thành phần track.
- **Live vẫn không đổi:** sw.js fetch 01:37 UTC 09/12 vẫn nguyên văn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (80 tiêu đề liên tục; hiệu lực 79 = 1/17/42/19; trạng thái 67/11/1 + 1 đã rút).

## 108. Vòng giả định thứ ba mươi ba H108–H110 (xong 08:41, 09/12/2026) — LÀN SÓNG 36 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round33.md` (script ở `h33-work/`). Kết quả: **H108 ỦNG HỘ MỘT PHẦN · H109 ỦNG HỘ MỘT PHẦN · H110 ỦNG HỘ phần lõi, BÁC chi tiết rương.** Đã bổ sung vào DT2-058, DT2-078, DT2-080; không sinh số mới.

- **H108 (bão hoà theta nói) — ỦNG HỘ tốc độ, BÁC kênh kéo khó:** sao nguyên văn công thức recordBrainAttempt (β quick-speak 1,05; attempt nói #1 hưởng K = 0,28, sau đó 0,16; ZH không có speedBonus) → θ_speak ≥ 1,3 sau **13 attempt nói = 13 phiên chính**, ≥ 1,5 sau 16, ≥ 2,0 sau 26, chạm trần clamp 2,5 sau **39 buổi** (trần lý thuyết EN/JA có bonus 1,15: 12/14/22/34). Nhưng bộ chọn kind theo từng skill (pickOptimalQuestionKind) **chỉ được gọi trong test — 0 điểm gọi production**; phiên chính dùng khuôn cố định nên câu nói không bị kéo khó. Méo mó thật: band tính theo θ **trung bình** (speak bão hoà một mình cho TB tối đa 0,625 < 0,75 — không tự bật challenge, nhưng bật promoteHardProduction từ θ_speak ≈ 1,4); weakestSkill không bao giờ là speak; khi speak thành skill cao nhất, bài thích ứng AiTutor chuyển **toàn bộ** items sang dạng speak_shadow → đã bổ sung vào DT2-080.
- **H109 (ngập thẻ "sắp quên") — ỦNG HỘ MỘT PHẦN:** ngưỡng trong code là `r <= 0,88 || lapses > 0` (docstring ghi [0,50, 0,86] — lệch). Cohort 200 thẻ bằng ts-fsrs đúng pin repo, file 60 ngày tuổi: bể sắp-quên **53 → 115/200 (27% → 57%, ×2,2)**, thẻ lọt thuần do R **0 → 71**, R trung vị 0,952 → 0,873. Độ nhạy: file +180 ngày → 92%, +365 ngày → ~100% — vế "gần như toàn bộ" chỉ đúng với file ≥ ~6 tháng. Trần tiêm **1–2 câu/bài** theo band và chỉ ở bài unit **EN/JA** (ZH không có điểm gọi); với cohort này bể đã chạm trần tiêm từ trước nhập nên thứ đổi thật là thành phần bể và thứ tự urgency → đã bổ sung vào DT2-078.
- **H110 (trạng thái hiển thị sau ép track) — ỦNG HỘ phần lõi, BÁC chi tiết rương:** khoá Chặng 0 không tiền tố track → header Chặng 0 giữ nguyên "4/4 · Đã tốt nghiệp"; mọi node/rương/Huyền Thoại tra theo tiền tố track mới → 0/N toàn cục; cổng Chặng 0 vẫn mở nên node đầu tiên của chủ đề 1 lại mang dấu "current" như người mới — trạng thái tự mâu thuẫn 3 lớp nhìn thấy được. Chi tiết "rương Chặng 0 giữ trạng thái đã nhận" **bị bác**: cụm Chặng 0 không có rương nào — mọi rương đều theo chủ đề của track và **khoá lại hết**. Dữ kiện không mất; trả track về đúng là khớp lại toàn bộ → đã bổ sung vào DT2-058.

## 109. Kiểm chứng vòng 36 — đo lại số sóng 36 (xong 08:42, 09/12/2026)

Chi tiết đầy đủ: `verification-round36.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-080/H108 khớp toàn bộ:** chạy lại mô phỏng bão hoà tái lập từng số — θ_speak ≥ 1,3 sau **13** attempt nói, ≥ 1,5 sau 16, ≥ 2,0 sau 26, chạm trần clamp 2,5 sau **39** buổi (kịch bản C: 12/14/22/34; Δ attempt đầu 0,2074 ≈ +0,21). Grep pickOptimalQuestionKind toàn src: chỉ định nghĩa (yubaoBrain.ts:258) + file test → **0 điểm gọi production**.
- **DT2-078/H109 khớp, 1 sắc thái vi mô:** điều kiện code nguyên văn `r <= 0,88 || lapses > 0`; trần tiêm injectReviewCount đúng support 2 · optimal/challenge 1, điểm gọi duy nhất ở LangLessonScreen có cổng `mode === 'unit'`, DuoLessonScreen grep = 0 (ZH không tiêm). Sắc thái: sổ trích docstring [0,50, 0,86] — con số này có thật ở comment điểm gọi (LangLessonScreen.ts:131); docstring của chính hàm ghi biến thể [0,45, 0,86]. Cả hai đều lệch code 0,88 nên khẳng định "lệch tài liệu/code" đứng vững, không số nào đổi.
- **DT2-058/H110 khớp:** khoá rương duy nhất `` `${track}:t${id}:chest` `` (LearningPathScreen.ts:491) — mọi rương theo chủ đề/track, cụm Chặng 0 không sinh rương nào; khoá Chặng 0 `zh:f0:${lessonNum}` (foundationProgress.ts:15) không tiền tố track.
- **Live vẫn không đổi:** sw.js vẫn v10 (fetch 01:41 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (80 tiêu đề liên tục; hiệu lực 79 = 1/17/42/19; trạng thái 67/11/1 + 1 đã rút).

## 110. Vòng giả định thứ ba mươi bốn H111–H113 (xong 08:43, 09/12/2026) — LÀN SÓNG 37 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round34.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung + đính chính trong DT2-080; không sinh số mới.

- **H111 (census não chết) — ỦNG HỘ, kèm ghi chú cách đếm:** census 14 hàm export của yubaoBrain + adaptiveLessonGenerator: **5/14 ≈ 36%** không tới được production — resetBrainStoreForTests, pickOptimalQuestionKind (chỉ 1 điểm gọi trong test), và **cả 3 hàm của adaptiveLessonGenerator** (module có 0 importer trong toàn repo ngoài file test của chính nó). Trừ tiện ích test theo thiết kế, tỉ lệ thực chất là 4/13 ≈ 31%, sát dưới 1/3. Phần thích ứng chạy thật chỉ gồm 3 cửa: recordBrainAttempt, getAdaptiveSessionPlan, pickCardsAtRiskOfForgetting.
- **H112 (promoteHardProduction làm gì thật) — ỦNG HỘ, bán kính hẹp:** cờ đặt ở yubaoBrain.ts (:239 challenge → true; :249 optimal → avg ≥ 0,35 — θ_speak 1,4 một mình cho avg đúng 0,35 nên người mới tự xác nhận nói vẫn bật được cờ). Consumer production duy nhất: LangLessonScreen:146–160 — chỉ đổi kind của **1–2 câu ôn tiêm sắp-quên** ở bài unit EN/JA (listen-meaning → listen-target), nằm trong phiên chính nên nhìn thấy thật. ZH không bị chạm (DuoLessonScreen không import plan), câu hỏi thường và các mode phụ không đọc cờ → đã bổ sung vào DT2-080.
- **H113 (bộ sinh bài AiTutor có với tới được không) — ỦNG HỘ:** speak_shadow chỉ tồn tại bên trong module chết adaptiveLessonGenerator; AiTutorScreen có route thật nhưng là placeholder "Sắp Ra Mắt" chỉ hiển thị thống kê + kiểm tra mic, 0 lời gọi bộ sinh bài/roleplay; không nav-link nào trỏ tới màn. Hệ quả quan trọng cho H108/DT2-080: kênh speak_shadow là **mìn trong code chết**, chưa phải hành vi đang xảy ra — chỉ thành thật nếu ai nối module này vào production, nên việc sửa DT2-080 nên kèm cổng chặn nối bộ sinh bài trước khi theta nói được sửa hai chiều → đã đính chính trong bổ sung H108 của DT2-080.

## 111. Kiểm chứng vòng 37 — đo lại số sóng 37 (xong 08:44, 09/12/2026)

Chi tiết đầy đủ: `verification-round37.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-080/H112 khớp toàn bộ:** promoteHardProduction đặt tại yubaoBrain.ts:239 (challenge → true) và :249 nguyên văn `avg >= 0,35` ở nhánh optimal (đo thêm: :228 support → false). Kiểm số học: θ_speak 1,4 một mình → avg = 1,4/4 = 0,35 đúng ngưỡng, band rơi vào 'optimal' → người mới tự xác nhận nói vẫn bật được cờ. Grep toàn src: consumer production **duy nhất** là LangLessonScreen:146/:148/:156/:160, nằm trong khối tiêm thẻ sắp-quên có cổng `mode === 'unit'`, chỉ đổi kind listen-meaning → listen-target của 1–2 câu tiêm (injectReviewCount: support 2 · optimal/challenge 1). DuoLessonScreen chỉ import recordBrainAttempt (:68) — không import plan, ZH không bị chạm.
- **Bổ sung DT2-080/H113 khớp:** grep adaptiveLessonGenerator trên src + scripts + workers — ngoài file định nghĩa chỉ có đúng file test của chính nó import → **0 importer production**. speak_shadow chỉ có 2 dòng, cả hai trong module chết; AiTutorScreen chỉ gọi getAdaptiveSessionPlan để hiển thị, 0 lời gọi bộ sinh bài/roleplay.
- **Bổ sung DT2-080/H111 khớp:** census export — yubaoBrain **11 hàm** (+1 hằng không tính) + adaptiveLessonGenerator **3 hàm** = **14 hàm**; **5/14 ≈ 36%** không tới được production (resetBrainStoreForTests + pickOptimalQuestionKind chỉ test; cả 3 hàm của module chết). 3 cửa sống trực tiếp đúng là recordBrainAttempt, getAdaptiveSessionPlan, pickCardsAtRiskOfForgetting; 6 hàm còn lại sống truyền dẫn nội bộ.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:37 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (80 tiêu đề liên tục; hiệu lực 79 = 1/17/42/19; trạng thái 67/11/1 + 1 đã rút; tổng các nhóm ở đầu sổ cộng đúng 79).

## 112. Vòng giả định thứ ba mươi lăm H114–H116 (xong 08:45, 09/12/2026) — LÀN SÓNG 38 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round35.md`. Kết quả: **H114 ỦNG HỘ MỘT PHẦN · H115 ỦNG HỘ MỘT PHẦN · H116 ỦNG HỘ.** Đã bổ sung vào DT2-080; không sinh số mới.

- **H114 (bề mặt đầy đủ của plan) — ỦNG HỘ MỘT PHẦN, con số "đúng 2 hệ quả" sai:** AdaptiveSessionPlan có 7 trường. Ba trường có hệ quả hành vi thật trong production: injectReviewCount (LangLessonScreen:137) và promoteHardProduction (:146–160) như giả định, **cộng `hideHintsByDefault`** — nó không chỉ đặt cờ ẩn gợi ý cho câu tiêm (:163) mà còn là giá trị khởi tạo `showHints` cho **toàn phiên** (:251), tức chạm mặc định IPA/furigana của câu thường. weakestSkill có consumer hiển thị thuần ở AiTutorScreen:65. Ba trường **chết hoàn toàn**: band, overallTheta, labelVi (0 consumer production). Câu thường do buildLangLessonSession sinh không nhận plan → số lượng/kind/thứ tự bất biến; DuoLessonScreen (ZH) không hề gọi plan.
- **H115 (plan đông cứng giữa bài) — ỦNG HỘ MỘT PHẦN:** brainPlan đúng là tính 1 lần duy nhất (LangLessonScreen:110, const trong closure) và đông cứng cả phiên. Nhưng vế suy rộng bị bác: có kênh thích ứng giữa bài **độc lập với plan**, chạy bằng band tươi từ giá trị trả về của recordBrainAttempt ở mỗi câu (cả 2 engine): band support → tự bật lại gợi ý/pinyin giữa bài (Lang:389–391, Duo:468–470); band challenge → XP 20/câu thay vì 10/15 (Lang:392–398). Không bề mặt nào đọc lại plan giữa bài.
- **H116 (module chết có vào bundle/test) — ỦNG HỘ:** adaptiveLessonGenerator có đúng 1 importer trong toàn repo — file test của chính nó; entry graph (main.ts → router) không chạm tới → ngoài bundle theo chứng minh cấu trúc (cây repo không có dist/; grep bundle live không thực hiện được bằng công cụ fetch — giới hạn đã ghi trong báo cáo). Test của nó nằm trong suite Vitest mặc định (không config loại trừ) và deploy-pages.yml chạy `npm test` trước build ở mọi lần deploy → bao phủ ảo có thật; thêm sắc thái: chuỗi `speak_shadow` xuất hiện **0 lần** trong file test — nhánh chuyển đổi đó thậm chí không được assert.

## 113. Kiểm chứng vòng 38 — đo lại số sóng 38 (xong 08:47, 09/12/2026)

Chi tiết đầy đủ: `verification-round38.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-080/H114 khớp toàn bộ:** định nghĩa AdaptiveSessionPlan (yubaoBrain.ts:202–210) đúng **7 trường**. Census consumer của brainPlan.*: injectReviewCount (:137), promoteHardProduction (:146/:148/:156/:160), hideHintsByDefault ở **cả :163 (câu tiêm) và :251** — hạng tử nằm đúng dòng :251 trong biểu thức khởi tạo showHints toàn phiên. Grep mọi biến thể plan.band / plan.overallTheta / plan.labelVi toàn src = **NONE** → 3 trường chết đúng 0 consumer; AiTutorScreen chỉ đọc brain.weakestSkill (:65, hiển thị thuần).
- **Bổ sung DT2-080/H115 khớp, 1 sắc thái vi mô:** LangLessonScreen có đúng 1 điểm gọi plan (const brainPlan :110). Band support: Lang showHints = true :390 (khối :389–391), Duo showPinyin = true :468 — khớp khoảng trích. Band challenge: isHardBirdbrain :392, thang XP **20 thay vì 10/15** đúng nguyên văn — nhưng dòng biểu thức `pts` thực tế ở **:400**, lệch 2 dòng biên so với khoảng :392–398 của báo cáo vòng 35; sổ không trích số dòng này nên không mục nào bị ảnh hưởng.
- **Bổ sung DT2-080/H116 khớp toàn bộ:** deploy-pages.yml thứ tự steps là npm ci → qa:content → **npm test** → **npm run build** → upload — test chạy trước build ở mọi lần deploy. speak_shadow trong file test của adaptiveLessonGenerator = **0 lần** (toàn src chỉ ở module chết :26/:50); importer duy nhất của module là file test của chính nó; không có vitest.config → test nằm trong suite mặc định.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:37 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (80 tiêu đề liên tục; hiệu lực 79 = 1/17/42/19; trạng thái 67/11/1 + 1 đã rút; tổng các nhóm ở đầu sổ cộng đúng 79).

## 114. Vòng giả định thứ ba mươi sáu H117–H119 (xong 08:49, 09/12/2026) — LÀN SÓNG 39 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round36.md` (script mô phỏng XP ở `h36-work/`). Kết quả: **H117 ỦNG HỘ MỘT PHẦN · H118 BỊ BÁC · H119 ỦNG HỘ cho ZH / BỊ BÁC ở tầng hiển thị cho EN-JA.** Đã vào sổ: DT2-081; bổ sung + đính chính trong DT2-080.

- **H117 (điều kiện lật của hideHintsByDefault) — ỦNG HỘ MỘT PHẦN:** `hideHintsByDefault = true` ⟺ plan ở band challenge lúc mở phiên ⟺ `streakCorrect >= 4` mang sang **hoặc** `avg >= 0,75`. Người bão hoà nói thuần (speak trần 2,5, còn lại 0) có avg tối đa 0,625 → **không bao giờ lật bằng avg**; plan của hồ sơ này là optimal + promote = true + hideHints = false. Cửa lật duy nhất của họ là streak >= 4 mang sang (độc lập theta; câu nói tự xác nhận góp tối đa 1/4 điểm). **Hai cờ không lật cùng nhau** trong vùng optimal avg ∈ [0,35; 0,75): promote lật ở avg >= 0,35 (speak >= 1,4 — khớp H112), hideHints chỉ ở challenge. Khi lật thật: phiên EN/JA stage >= 2 mở với IPA/furigana ẩn từ đầu + câu tiêm mang hideHintsBeforeAnswer; placement và stage-1 người mới được che chắn; setting furigana không bị ghi đè → đã bổ sung vào DT2-080.
- **H118 (kênh XP band challenge) — BỊ BÁC ở dạng phát biểu:** mô phỏng sao nguyên văn (11 câu × 3 mẫu × 4 hồ sơ) — hồ sơ bão hoà nói kiếm **đúng bằng** người mới thật ở mọi mẫu (110/195/70 XP), **premium = 0%**: band challenge trong phiên chỉ vào bằng streak >= 4, trùng khoảnh khắc combo >= 4 vốn đã trả 20; cửa avg bị trần 0,625 chặn. Premium thật chỉ có ở streak mang sang (+13–18%, không riêng của nói) và avg thật >= 0,75 (theta thật) — cả hai đều nhỏ hơn kênh farm nhỏ nhất của DT2-066 một bậc độ lớn và không phải kênh độc lập → **không đủ lớn vào bảng farm**. Đính chính kèm: tầng XP 20 theo band chỉ có ở engine Lang; Duo/ZH không có tầng này (tối đa 15/câu theo combo) → sổ đã đính chính vế "cộng hưởng" trong bổ sung H115 của DT2-080.
- **H119 (bật lại gợi ý đè lựa chọn tay) — ZH ỦNG HỘ (mạnh hơn phát biểu), EN/JA BỊ BÁC ở tầng hiển thị:** điểm lật `band === 'support' → showHints/showPinyin = true` chạy ở **mọi câu chấm**, không cờ một-lần, không đọc biến ghim. Ở ZH, render không cho `userPinnedPinyin = false` quyền phủ quyết → người dùng tắt tay bị bật lại ở câu chấm support kế tiếp, tắt lại bị lật lại, và một lần lật cũng chốt bật tới hết phiên (không có gán-false tự động khi rời support). Ở EN/JA, `effHints` cho `userPinnedHints` thắng tuyệt đối khi đã ghim tay → gợi ý vẫn ẩn; vết còn lại là nhãn nút toggle đọc `showHints` nên hiện "Bật" trong khi gợi ý đang ẩn (nhãn nói dối trạng thái ở cả hai engine), và người chưa từng ghim tay (pin = null) bị chốt bật hết phiên sau một cú lật → DT2-081 (P2).

## 115. Kiểm chứng vòng 39 — đo lại số sóng 39 (xong 08:51, 09/12/2026)

Chi tiết đầy đủ: `verification-round39.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-081 khớp toàn bộ:** điểm lật ở Lang:389–390 và Duo:467–468 là `if` trần chạy mỗi câu chấm (không cờ một-lần, không đọc biến ghim); census điểm gán cho thấy ngoài khởi tạo + toggle tay chỉ có cú lật gán = true → chốt bật hết phiên. ZH: effectiveShowPy chỉ cho `userPinnedPinyin === true` quyền ép-bật, pin = false không phủ quyết được. EN/JA: effHints cho userPinnedHints thắng tuyệt đối khi đã ghim. Nhãn nút ở cả hai engine (Lang:955–956 · Duo:1308–1309) đọc biến thô showHints/showPinyin, không đọc biến hiệu lực → nhãn nói dối trạng thái đúng như sổ ghi.
- **Bổ sung DT2-080/H117 khớp:** classifyDifficultyBand nguyên văn — challenge ⟺ `streakCorrect >= 4 || avg >= 0,75`; hideHintsByDefault = true chỉ ở nhánh challenge. Theta clamp ±2,5 và avg là trung bình 4 skill → hồ sơ bão hoà nói thuần có avg tối đa đúng **0,625 < 0,75**, không bao giờ lật bằng avg.
- **Đính chính DT2-080/H118 khớp:** chạy lại h118_xp_sim.mjs tái lập từng số — hồ sơ bão hoà nói kiếm đúng bằng người mới ở cả 3 mẫu (110/195/70 XP) → **premium = 0%**; premium streak mang sang tái tính +13–18% khớp sổ; đối chiếu Duo không có tầng XP 20 theo band.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 01:37 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (81 tiêu đề liên tục; hiệu lực 80 = 1/17/43/19; trạng thái 68/11/1 + 1 đã rút).

## 116. Vòng giả định thứ ba mươi bảy H120–H122 (xong 08:52, 09/12/2026) — LÀN SÓNG 40 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round37.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã vào sổ: DT2-082; bổ sung trong DT2-080, DT2-081, DT2-065, DT2-060.

- **H120 (streakCorrect mang sang phiên) — ỦNG HỘ, sắc thái chỉ cùng thiết bị/trình duyệt:** streakCorrect của Yubao Brain persist vào localStorage (`yubao-brain-irt-v1`), ghi lại mỗi recordBrainAttempt; `updatedAt` được lưu nhưng không nơi nào so ngày — không reset theo ngày/phiên/mở app. Chỉ 2 đường reset: trả lời sai 1 câu (về 0) và hàm test. classifyDifficultyBand cho challenge khi streak ≥ 4 bất kể theta, và plan được đọc lúc mở phiên → người dùng kết thúc phiên bằng ≥4 câu đúng liên tiếp là "nạp" sẵn plan challenge (hideHintsByDefault + promoteHardProduction) cho phiên sau, kể cả nhiều ngày sau. Sắc thái: brain store không vào backup cloud nên đổi máy là mất; Safari ITP cũng xoá được → đã bổ sung vào DT2-080.
- **H121 (census nhãn nói dối trạng thái) — ỦNG HỘ, 3 bề mặt nữa ngoài toggle gợi ý:** (1) **Chip streak** (AppShell ×3 điểm) hiện `progress.streak` thô — trường này chỉ ghi khi có hoạt động học, ensureProgress không tính lại khi mở app → sau ngày nghỉ chip vẫn hiện streak cũ cho tới hoạt động học đầu tiên (hiệu lực theo computeStreak đã gãy) → DT2-082 (P3). (2) **Pill boost "XP ×2 · N giây"** đọc mốc xpBoostUntil tươi mỗi render trong khi XP thật nhân theo hệ số chụp lúc mở bài — lệch cả hai chiều → bổ sung mặt hiển thị vào DT2-065. (3) **Chip freeze** hiện số freeze + tooltip hứa giữ chuỗi trong khi 0 đường tiêu thụ và frozenDates không bao giờ được ghi → bổ sung mặt hiển thị vào DT2-060. Kiểm mà không nói dối: Tim trong bài (cùng biến với cổng), XP ngày (getTodayXp có so ngày), trạng thái sync ở Profile (sau reload chỉ *thiếu* thông tin, không khẳng định sai).
- **H122 (chốt pinyin ZH có rò sang phiên sau) — ỦNG HỘ toàn bộ:** showPinyin là biến closure phiên; cú lật support chỉ gán biến RAM. DuoLessonScreen có 0 lệnh saveSettings; trường settings gần nhất là `pinyinMode` (chế độ all/new/off) chỉ được ghi một lần ở onboarding, không call site nào vá nó sau đó, và saveSettings hợp nhất trên bản ghi đã lưu nên kể cả lưu-khi-điều-hướng cũng mang pinyinMode nguyên trạng. Phiên sau khởi tạo lại từ setting — phạm vi DT2-081 bị chặn ở một phiên, điểm sửa vẫn ở tầng render/phiên → đã bổ sung vào DT2-081.

## 117. Kiểm chứng vòng 40 — đo lại số sóng 40 (xong 08:55, 09/12/2026)

Chi tiết đầy đủ: `verification-round40.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.** Một sắc thái vi mô ở ghi chú phụ đầu sổ đã được sửa khi hợp nhất (ghi chú liệt kê P3 còn ghi 19 và thiếu DT2-082 trong khi bảng chính + thân sổ đều đúng 20 — đã đồng bộ).

- **DT2-082 khớp toàn bộ:** chip streak ở AppShell đúng 3 điểm (:166/:226/:270), đều in progress.streak thô. ensureProgress (srsEngine:66–80) chỉ tạo record + reset weeklyXp theo tuần — không tính lại streak. Trường streak chỉ ghi ở recordStudyActivity (:202). computeStreak (:170–186) đi lùi từ hôm nay, gặp ngày trống là dừng → nghỉ ≥1 ngày trọn cho 0 trong khi chip vẫn hiện số cũ.
- **Bổ sung DT2-080/H120 khớp:** khoá yubao-brain-irt-v1 chỉ chạm trong yubaoBrain.ts; saveBrainStore có đúng 1 điểm gọi (:186, cuối recordBrainAttempt). Reset streakCorrect chỉ 2 đường: câu sai → 0 (:180) và resetBrainStoreForTests — chỉ 2 file test gọi. updatedAt xuất hiện 4 chỗ trong file, không phép so ngày nào; loadBrainStore chỉ parse + clamp. (Lưu ý tránh nhầm: streakCorrect ở mistakeBank.ts là trường riêng của ngân hàng lỗi.)
- **Bổ sung DT2-081/H122 khớp:** DuoLessonScreen grep saveSettings = **0**. pinyinMode: điểm ghi từ lựa chọn người dùng duy nhất là OnboardingScreen:195; mọi patch saveSettings production khác chỉ vá theme/activeLang/track/learnerName/dailyGoalMinutes; saveSettings hợp nhất trên bản ghi đã lưu nên pinyinMode mang nguyên trạng.
- **Live vẫn không đổi:** sw.js vẫn v10 (fetch tươi 01:54 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (82 tiêu đề liên tục; hiệu lực 81 = 1/17/43/20; trạng thái 69/11/1 + 1 đã rút).

## 118. Vòng giả định thứ ba mươi tám H123–H125 (xong 08:56, 09/12/2026) — LÀN SÓNG 41 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round38.md` (script ở `h38-work/`). Kết quả: **H123 ỦNG HỘ · H124 ỦNG HỘ · H125 ỦNG HỘ MỘT PHẦN.** Đã bổ sung vào DT2-064 và DT2-080; không sinh số mới.

- **H123 (não chết lặng sau 7 ngày Safari) — ỦNG HỘ cả 3 vế:** một key localStorage duy nhất chứa cả 3 ngôn ngữ × 4 theta + streak; backup cloud đúng 7 trường, không có brain, đường khôi phục không chạm key → đăng nhập lại cứu được progress/thẻ nhưng **theta mất vĩnh viễn**; và vô hình — không màn nào hiển thị theta (grep `theta` trong screens = 0), bề mặt suy ra duy nhất là weakestSkill ở AiTutor, sau reset về 'Nghe' y như người mới, loadBrainStore nuốt lỗi lặng lẽ → đã bổ sung vào DT2-064.
- **H124 ("phiên đã nạp" như hiện tượng hợp nhất) — ỦNG HỘ, lượng hoá xong:** delta của phiên đã nạp = **3 nhóm bề mặt / 5 điểm chạm**, chỉ ở bài unit EN/JA (ZH 0 delta): gợi ý ẩn mặc định toàn phiên (stage ≥ 2) · câu tiêm đổi kind listen-meaning → listen-target + prompt/đáp án đổi + cờ ẩn gợi ý · XP 20/câu từ câu 1 — phiên 11 câu đúng hết cho **220 vs 190 XP (+15,8%)**, khớp premium H118. Số câu tiêm không đổi (1 = 1). Trạng thái nạp vỡ sau đúng 1 câu sai (XP phiên mẫu rơi còn 170) → đã bổ sung vào DT2-080.
- **H125 (bất đối xứng reset streak) — ỦNG HỘ MỘT PHẦN:** bất đối xứng là nguyên văn code (1 sai → streak 0; theta đổi ≤ ~0,32/attempt); hồ sơ xen kẽ nghiêm ngặt streak ≤ 1, 0/60 phiên challenge — nhưng 2 vế bị bác: cửa streak mở cho cả chuỗi may rủi của người học 50% ngẫu nhiên (**3/60 phiên** mở challenge ở cả 2 seed, avg không bao giờ chạm 0,75 — tối đa 0,63), và dao động band ở hồ sơ 80% chỉ thoáng qua (3–5 lần lật ở các phiên đầu, sau khi avg ≥ 0,75 thì khoá cứng challenge — 42/54 phiên challenge của hồ sơ 80% cụm mở nhờ cửa avg); dao động lâu dài thật nằm ở hồ sơ 50% ngẫu nhiên tại biên support/optimal (19–21 lần lật/60 phiên) → đã bổ sung vào DT2-080.

## 119. Kiểm chứng vòng 41 — đo lại số sóng 41 (xong 08:58, 09/12/2026)

Chi tiết đầy đủ: `verification-round41.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-064/H123 khớp toàn bộ:** LangCloudBackup đúng **7 trường** (version, exportedAt, progress, settings, cards, duoState, langState); grep `theta` toàn src chỉ trúng yubaoBrain + adaptiveLessonGenerator — không trường backup nào chứa theta; authService.ts có **0 tham chiếu** tới khoá não nên đường khôi phục không chạm key; grep `theta` trong src/screens/ = **0**; loadBrainStore bọc toàn bộ trong `catch { // ignore corrupted storage }` → lỗi là rơi về mặc định lặng lẽ.
- **Bổ sung DT2-080/H124 khớp:** kiểm độ trung thực của script trước khi chạy — classifyDifficultyBand (streak ≥ 4 hoặc avg ≥ 0,75 → challenge) và thang XP ở LangLessonScreen:392,400 khớp nguyên văn code thật. Chạy lại: phiên đã nạp **220 XP** vs thường **190 XP** (+15,8%), câu tiêm 1 = 1, sai 1 câu ở câu 3 → band rơi về optimal ngay và XP còn **170**.
- **Bổ sung DT2-080/H125 khớp:** hồ sơ 50% ngẫu nhiên — cả 2 seed đều **3/60 phiên challenge**, 0 phiên mở nhờ cửa avg; xen kẽ nghiêm ngặt streak ≤ 1, 0/60 challenge; hồ sơ 80% cụm 42/54 challenge nhờ cửa avg, lật 3 (cụm) / 5 (ngẫu nhiên); dao động biên support/optimal 21 (seed7) / 19 (seed123) lần. Sắc thái vi mô duy nhất: "avg tối đa 0,63" là cực đại *giữa hai seed* — seed7 = 0,629, seed123 = 0,593 (báo cáo vòng 38 gốc vốn ghi cả hai số, nên không số nào sai).
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (82 tiêu đề liên tục; hiệu lực 81 = 1/17/43/20; trạng thái 69/11/1 + 1 đã rút).

## 120. Vòng giả định thứ ba mươi chín H126–H128 (xong 09:03, 09/12/2026) — LÀN SÓNG 42 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round39.md` (script ở `h39-work/`). Kết quả: **H126 ỦNG HỘ · H127 ỦNG HỘ · H128 ỦNG HỘ MỘT PHẦN.** Đã bổ sung vào DT2-064 và DT2-080; không sinh số mới.

- **H126 (một lỗi JSON giết cả 3 bộ não) — ỦNG HỘ, 1 vector con yếu:** cả 3 vế đúng — 1 key JSON duy nhất cho 3 ngôn ngữ (1 lần setItem, 0 nơi khác chạm key), không checksum cho brain (cơ chế integrity duy nhất chỉ áp cho envelope backup — mà backup không chứa brain), không bản sao dự phòng. Sweep bằng chính logic loadBrainStore: cắt cụt chuỗi tại bất kỳ vị trí nào → mất cả 3 não **100%**; thay 1 ký tự bằng `"` → mất cả 3 **100%**, bằng `}`/`x` → mất cả 3 ~42% và **~50% sống nhưng số bị đổi lặng lẽ** không gì phát hiện; lớp cứu từng ngôn ngữ chỉ tác dụng khi JSON còn parse được. Vector yếu: "ghi dở" — setItem là nguyên tử nên app không tự cắt chuỗi được; vector thật là hỏng cú pháp chuỗi đã lưu + xoá key → đã bổ sung vào DT2-064.
- **H127 (người cũ bị xoá não không khác người mới) — ỦNG HỘ:** backup đúng 7 trường, onboardingDone merge OR + placedStage merge max nên khôi phục xong không onboarding/placement lại; trạng thái brain sau xoá trùng khít người mới (plan optimal, weakestSkill 'Nghe'); grep `theta` trong screens = 0, `.attempts` ngoài module brain = 0 — **0 bề mặt** cho người dùng hay chính app biết hồ sơ thích ứng đã reset → đã bổ sung vào DT2-064.
- **H128 (vòng tự hại của phiên challenge may rủi) — ỦNG HỘ MỘT PHẦN:** tự triệt tiêu chỉ đúng ở tầng XP/band — sai trong 2 câu đầu ở **~76%** phiên challenge may rủi, **~40%** phiên có 0 câu được chấm dưới band challenge (TB chỉ 1,2–2,0/11 câu). Nhưng plan đông cứng: ẩn gợi ý chỉ được bật lại tại câu TB ~4,7 (4–8% phiên không bao giờ bật lại; TB 5,2–5,7/11 câu chạy ẩn gợi ý), và câu tiêm **không triệt tiêu chút nào** — tỉ lệ đúng của câu tiêm rơi **0,744 → 0,464 (−28 điểm %)** theo chính mô hình khó của app (β hiệu dụng −1,1 → +0,10). Vế accuracy ở mô hình ngoại sinh 50% không đo được theo thiết kế; phần dư ~3 điểm % ở accuracy toàn phiên mô hình Rasch đã truy rõ là artifact pha vòng xoay kind của script, không tính bằng chứng về app → đã bổ sung vào DT2-080.

## 121. Kiểm chứng vòng 42 — đo lại số sóng 42 (xong 09:04, 09/12/2026)

Chi tiết đầy đủ: `verification-round42.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-064/H126 khớp:** chạy lại h126_corruption.mjs — cắt cụt chuỗi tại mọi vị trí → mất cả 3 não **513/513 = 100%**; thay 1 ký tự bằng `"` → **442/442 = 100%**; thay bằng `}`/`x` mất cả 3 ≈ 42,0%/42,8% và ~50% sống nhưng số bị đổi lặng lẽ — khớp sổ.
- **Bổ sung DT2-064/H127 khớp:** grep `.attempts` toàn src chỉ trúng duy nhất yubaoBrain.ts → **0 ngoài module brain** (kể cả file test). onboardingDone merge OR ở cả hai nhánh (authService.ts:234/:240); placedStage merge Math.max (langProgressStore.ts:213).
- **Bổ sung DT2-080/H128 khớp:** chạy lại h128_sim.mjs — sai trong 2 câu đầu ở phiên challenge may rủi = **76,7%** (mô hình A) / **76,3%** (mô hình B) → ~76% đúng; tỉ lệ đúng câu tiêm mô hình B: **0,744 → 0,464** nguyên văn.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (82 tiêu đề liên tục; hiệu lực 81 = 1/17/43/20; trạng thái 69/11/1 + 1 đã rút).

## 122. Vòng giả định thứ bốn mươi H129–H131 (xong 09:06, 09/12/2026) — LÀN SÓNG 43 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round40.md` (script đo ở `h40-work/`). Kết quả: **H129 ỦNG HỘ (kèm đính chính) · H130 ỦNG HỘ MỘT PHẦN · H131 ỦNG HỘ.** Đã bổ sung vào DT2-064 và DT2-080; không sinh số mới.

- **H129 (đột biến lặng bị clamp chặn tới đâu) — ỦNG HỘ, hai đính chính:** theta có clamp nhưng trần lệch = **toàn bộ độ rộng thang 5,00** và đạt được bằng đúng 1 ký tự ('-'→'1' biến −2,5 thành 12,5 → clamp 2,5; store mẫu lệch tối đa 2,98) — clamp chỉ chặn miền giá trị, không chặn thiệt hại. streakCorrect/streakMiss/attempts/correct **không có trần trên** (chỉ Math.max(0, ·)): giá trị 1 chữ số nâng tối đa lên 9 (vẫn qua ngưỡng — sweep 5.960 đột biến có 4 lượt đẩy streakCorrect qua ≥4, 6 lượt đẩy streakMiss qua ≥2, **46% đột biến lật band ít nhất 1 ngôn ngữ**); giá trị ≥3 chữ số gặp lớp đột biến 'e' thành 9×10⁹…10⁹⁹ (band challenge), 5 chữ số thành **Infinity** (tự sạch sau 1 chu kỳ ghi/nạp vì stringify cho null; giá trị hữu hạn khổng lồ thì sống qua mọi reload). "Vĩnh viễn" bị giới hạn: câu sai đầu tiên của ngôn ngữ đó xoá sạch streak (recordBrainAttempt đặt về 0), nhưng mọi phiên mở ở plan challenge cho tới lúc đó. Bất biến rẻ để sửa/phát hiện: `streakCorrect ≤ attempts` → đã bổ sung vào DT2-064.
- **H130 (census ảnh chụp đầu phiên của Duo) — vế 1 đúng, vế 2 bị bác:** Duo chỉ import recordBrainAttempt (:68), **0 điểm gọi getAdaptiveSessionPlan**, bộ dựng phiên buildScaffoldedDuoSession 0 đầu vào brain. Nhưng ZH không thuần phản ứng — census **5 snapshot đầu phiên**: queue câu hỏi dựng trọn + lọc 1 lần theo mute nói (đông cứng cả phiên), boostMult const :311, hearts = maxHearts :282, showPinyin/userPinnedPinyin khởi tạo :293–301, startedAt. Kênh giữa bài của Duo có đúng **1 hệ quả brain**: band support → bật pinyin (:467–469, cú lật của DT2-081); không tiêm, không đổi kind, không tầng XP theo band như Lang. Tương đương "plan đông cứng" ở ZH tồn tại nhưng phân tán (queue + boost + Tim) → đã bổ sung vào DT2-080.
- **H131 (chi phí ghi não) — ỦNG HỘ:** payload là bộ đếm tổng hợp thuần (3 ngôn ngữ × 9 trường vô hướng, 0 mảng/0 lịch sử); serialize đo thật **412 ký tự (mới) → 550 ký tự (attempts 6 chữ số)**, tăng trưởng chỉ theo số chữ số của bộ đếm. saveBrainStore có đúng 1 điểm gọi (cuối recordBrainAttempt), recordBrainAttempt có đúng 2 điểm gọi production (1 lần/câu chấm) → người học nặng 500 câu/ngày ≈ 275 KB ghi/ngày, chiếm dụng hằng số ~0,55 KB ≈ **0,01% quota** — chi phí không đáng kể, rủi ro của kho não nằm ở toàn vẹn/vòng đời chứ không ở đường ghi → đã bổ sung vào DT2-064.

## 123. Kiểm chứng vòng 43 — đo lại số sóng 43 (xong 09:08, 09/12/2026)

Chi tiết đầy đủ: `verification-round43.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-064/H129 khớp:** chạy lại h129_mutation_clamp.mjs tái lập từng số — sweep 5.960 đột biến (3.414 parse được), lật band ≥1 ngôn ngữ **2.741/5.960 = 45,98% ≈ 46%**; streakCorrect qua ≥4 đúng **4 lượt**, streakMiss qua ≥2 đúng **6 lượt**; lệch theta tối đa 2,98 (store mẫu) / 5,00 (store cực trị); probe hàm mũ (9×10⁹, 10⁵⁰, 10⁹⁹, Infinity) khớp toàn bộ.
- **Bổ sung DT2-064/H131 khớp:** serialize đo lại đúng **412 → 550 ký tự** (chênh +138); grep độc lập: saveBrainStore đúng **1 điểm gọi** (yubaoBrain.ts:186), recordBrainAttempt đúng **2 điểm gọi production** (Duo:461, Lang:381 — còn lại là test); key yubao-brain-irt-v1 chỉ nằm trong yubaoBrain.ts.
- **Bổ sung DT2-080/H130 khớp từng số dòng:** DuoLessonScreen chỉ import recordBrainAttempt (:68), **0 điểm gọi** getAdaptiveSessionPlan; đối số buildScaffoldedDuoSession 0 đầu vào brain; 5 snapshot đúng vị trí (queue :278 · hearts :282 · showPinyin/userPinnedPinyin :293–301 · startedAt :310 · boostMult :311); cú lật support ở :467–469.
- **Live vẫn không đổi:** sw.js vẫn v10 (fetch tươi 02:07 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (82 tiêu đề liên tục; hiệu lực 81 = 1/17/43/20; trạng thái 69/11/1 + 1 đã rút).

## 124. Vòng giả định thứ bốn mươi mốt H132–H134 (xong 09:11, 09/12/2026) — LÀN SÓNG 44 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round41.md` (script đo ở `h41-work/`). Kết quả: **H132 ỦNG HỘ (kèm đính chính) · H133 ỦNG HỘ (mạnh hơn phát biểu) · H134 BỊ BÁC ở cơ chế, ỦNG HỘ ở hiện tượng nền.** Đã vào sổ: DT2-083; bổ sung + đính chính trong DT2-064.

- **H132 (census bất biến liên trường) — ỦNG HỘ ở trọng tâm, đính chính phạm vi:** toàn bộ bất biến **liên trường** (streakCorrect ≤ attempts · correct ≤ attempts · trần streakMiss) có **0 kiểm chứng** ở load/save/consume/test; saveBrainStore serialize nguyên trạng; consumer tin số tuyệt đối; grep Number.isFinite trên đường não = 0. Đính chính: bất biến đơn trường có được ép ở load (theta clamp [−2,5; 2,5], bộ đếm sàn 0) nhưng là chuẩn hoá lặng lẽ, không phải kiểm chứng. Thêm: `correct` là trường chỉ-ghi (0 điểm đọc production), và vi phạm correct > attempts **không bao giờ tự lành** (script đo: hiệu 298 giữ nguyên sau 10 câu đúng vì recordBrainAttempt cộng cả hai trường) → đã bổ sung vào DT2-064.
- **H133 (queue đông cứng theo mute nói) — ỦNG HỘ, mạnh hơn phát biểu:** cả hai queue là `const` dựng 1 lần từ đúng 1 điểm gọi `isSpeakingMuted()` mỗi màn (Duo :278 · Lang :235); đột biến queue duy nhất là retry-push, không qua lại bộ lọc mute. Điểm trung tâm: "mute" là snooze 60 phút và nút bấm duy nhất nằm **ngay trong bài** — *"Hiện không nói được (tắt bài nói 1 giờ)"* (Duo :1235 · Lang :938) — bấm nút chỉ bỏ qua 1 câu + đặt snooze, **queue của chính phiên đang học không được lọc lại** nên mọi câu nói còn lại vẫn hiện; nhãn nút không nói điều này. `clearSpeakingMute` có **0 điểm gọi production** (không gỡ snooze sớm được). Câu tiêm Lang đông cứng cùng khuôn (plan tính 1 lần :110, splice trước khi dựng queue, kind nghe nên lọc mute không chạm) → DT2-083 (P2).
- **H134 (Infinity → null lan truyền) — BỊ BÁC ở cơ chế, ỦNG HỘ ở hiện tượng nền:** chuỗi "null → NaN → band rơi mặc định" không tồn tại — điểm rơi stringify đúng là null nhưng load nuốt bằng `?? 0`/`|| 0` thành 0; JSON.parse không sinh NaN và theta qua clamp (Infinity → 2,5) nên **NaN không có đường vào consumer** (ca nạp-thẳng NaN chỉ là giả định không tới được: khi đó band đúng là rơi 'optimal' và weakestSkill mù lặng lẽ). Cơ chế thật: **Infinity của bộ đếm** nạp nguyên trạng vì Math.max(0, ·) không trần → streakCorrect = ∞ lật band **challenge**, streakMiss = ∞ lật **support** (ngược hướng "mặc định"), giữ trong bộ nhớ tới câu đối nghịch đầu tiên và chết lặng về 0 sau reload (não "trẻ lại", K về 0,28). Vế "không lớp chặn chủ đích + hiển thị vẫn bình thường" đứng vững: lớp chặn hiện có chỉ là tác dụng phụ của thành ngữ nạp, hở hoàn toàn với Infinity/khổng lồ ở bộ đếm → đã bổ sung vào DT2-064.

## 125. Kiểm chứng vòng 44 — đo lại số sóng 44 (xong 09:13, 09/12/2026)

Chi tiết đầy đủ: `verification-round44.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **DT2-083 khớp toàn bộ:** isSpeakingMuted() có đúng 1 điểm gọi runtime mỗi màn (Duo :278, Lang :235; ngoài ra chỉ import + định nghĩa ở recorder.ts:13); cả hai queue đều là const dựng 1 lần với filter `q.kind !== 'quick-speak'` nguyên văn. clearSpeakingMute chỉ có định nghĩa ở recorder.ts:37 — **0 điểm gọi trong toàn src** (kể cả test). Nhãn nút *"Hiện không nói được (tắt bài nói 1 giờ)"* đúng nguyên văn tại Duo :1235 và Lang :938.
- **Bổ sung DT2-064/H132 khớp:** Number.isFinite trong yubaoBrain.ts chỉ có 2 hit (:284/:286) và cả hai nằm trong computeFsrsRetrievability (thẻ FSRS, không phải kho não); trên đường não và mọi consumer = 0, isNaN = 0. Trường `correct` chỉ xuất hiện ở :95 (nạp) và :179 (ghi) → 0 điểm đọc production; saveBrainStore serialize nguyên trạng, 0 kiểm chứng.
- **Bổ sung DT2-064/H134 khớp:** đọc nguyên văn loadBrainStore :94–97 — 4 bộ đếm đều `Math.max(0, Number(x ?? 0) || 0)`, chỉ sàn, không trần → Infinity nạp nguyên trạng (theta thì qua clamp). Chạy lại script h134 tái lập từng ca: streakCorrect = ∞ → band challenge, streakMiss = ∞ → band support, cả hai chết lặng về 0 sau 1 vòng ghi+nạp; theta ∞ → 2,5; null → 0.
- **Live vẫn không đổi:** sw.js vẫn v10 (HTTP 200, fetch tươi) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 126. Vòng giả định thứ bốn mươi hai H135–H137 (xong 09:14, 09/12/2026) — LÀN SÓNG 45 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round42.md`. Kết quả: **H135 ỦNG HỘ · H136 ỦNG HỘ MỘT PHẦN · H137 BỊ BÁC ở dạng phát biểu / ỦNG HỘ ở hệ quả.** Đã bổ sung vào DT2-083 và DT2-070; không sinh số mới.

- **H135 (phạm vi + hết hạn của snooze) — ỦNG HỘ mọi vế:** snooze lưu ở localStorage khoá `yubao-speaking-mute-until-v1`, giá trị là mốc epoch tuyệt đối `Date.now() + 60 phút` (recorder.ts:10, 29–35). Phạm vi **toàn cục** — khoá không có thành phần ngôn ngữ/mode, một lần bấm tắt câu nói cho cả 3 ngôn ngữ + mọi mode. Hết hạn kiểm **lười tại điểm đọc** kèm tự xoá khoá (kể cả khi giá trị hỏng), không timer; sống qua reload trong giờ. Đồng hồ máy lệch được cả hai chiều (tiến = chết sớm, lùi = kéo dài) → đây là cơ chế khoá-đồng-hồ-máy **thứ sáu** sau 5 cơ chế của DT2-070. Không bề mặt nào hiển thị trạng thái snooze → đã bổ sung vào DT2-083 và DT2-070.
- **H136 (cái giá của cú bỏ qua) — ỦNG HỘ MỘT PHẦN:** handler cả hai engine đều trần (Duo: skippedCount += 1; snooze; goNext · Lang: chỉ snooze; goNext) — **không ghi** brain attempt/XP/Tim/ngân hàng lỗi, câu bị bỏ qua **không retry-push** (không bao giờ quay lại phiên), bấm lặp lại bỏ qua được mọi câu nói, bài vẫn hoàn thành + đánh dấu node như thường. Nhưng vế "0 chi phí" **bị bác ở ZH**: skippedCount vào mẫu số accuracy (Duo:579) và làm mất bonus bài hoàn hảo +20×boost (Duo:583). Ở EN/JA thì trung tính **tuyệt đối** — Lang không có biến đếm, accuracy = đúng/attempt nên bỏ qua vô hình hoàn toàn (bỏ qua hết + 0 câu chấm → accuracy mặc định 100) → đã bổ sung vào DT2-083.
- **H137 (mute có phủ các mode phụ) — BỊ BÁC ở dạng "chỉ unit", ỦNG HỘ ở hệ quả:** toàn app chỉ 2 điểm phát sinh quick-speak (buildScaffoldedDuoSession · buildLangLessonSession) và mic chỉ tồn tại ở đúng 2 file màn bài. Điểm lọc là **nút thắt duy nhất theo màn** (Duo:278 · Lang:235) — router đưa mọi mode (unit/legendary/components/placement/mistakes/recover-heart) qua cùng điểm này. Nhưng builder của các mode phụ **không sinh kind nói nào** nên phủ là phủ trống; exam (MockTestScreen) dùng kiểu câu trắc nghiệm riêng, 0 kind nói/0 mic; Foundation/Review/Labs/Match/Radio/Stories không có đường nói. Kết luận thực tế: **không có đường lọt câu nói qua mute** ở bản hiện tại — DT2-083 vẫn là vết duy nhất của họ mute → đã bổ sung vào DT2-083.

## 127. Kiểm chứng vòng 45 — đo lại số sóng 45 (xong 09:16, 09/12/2026)

Chi tiết đầy đủ: `verification-round45.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-083/H135 khớp toàn bộ:** đọc nguyên văn recorder.ts — khoá ở :10 đúng `yubao-speaking-mute-until-v1`; snoozeSpeakingExercises :29–35 ghi `String(Date.now() + minutes * 60_000)` — mốc epoch tuyệt đối +60 phút; khoá là hằng số đơn nhất không nội suy, isSpeakingMuted() không nhận tham số → không thành phần ngôn ngữ/mode; hết hạn kiểm lười tại điểm đọc kèm tự xoá.
- **Bổ sung DT2-083/H136 khớp toàn bộ:** Duo:579 nguyên văn `totalDenominator = attemptCount + skippedCount`; :583 bonus hoàn hảo yêu cầu `skippedCount === 0` (+20×boost). Lang: grep skippedCount = **0 hit** — handler chỉ snooze; goNext, và accuracy ở :460 mặc định **100** khi 0 attempt.
- **Bổ sung DT2-083/H137 khớp toàn bộ:** điểm gán `kind: 'quick-speak'` đúng **2** (duoSessionGenerator:1136 · langCourseEngine:892); các hit còn lại chỉ là union type/filter/render/bảng β. MockTestScreen: 0 kind nói, 0 mic/recorder.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 128. Vòng giả định thứ bốn mươi ba H138–H140 (xong 09:17, 09/12/2026) — LÀN SÓNG 46 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round43.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ (H138 rộng hơn giả định).** Đã bổ sung vào DT2-066, DT2-067, DT2-083; không sinh số mới.

- **H138 (census accuracy mặc định 100) — ỦNG HỘ, rộng hơn giả định:** census đầy đủ có **4 công thức accuracy mặc định 100** khi mẫu số = 0: Lang lesson (:460), Foundation (:279), Lang Match Madness (:203), Match Madness ZH (:307); Duo (:580) và MockTest mặc định **0** là đối chứng an toàn. Bề mặt mạnh nhất: **Lang Match Madness tới được bằng đứng yên** — game đếm ngược 60 giây tự finishGame, 0 ghép/0 sai → hiện "Chính xác 100%" + credit `lessons: 1, highAcc: 1` (luật misses ≤ 2, không đọc acc) + 15 XP sàn → đủ hoàn thành quest Mastery mà không học gì. Quest Mastery **không đọc accuracy** — chỉ đọc bộ đếm highAccCount (langProgressStore:333–339); phát hiện kề bên: `markLangLegendaryDone` ghi `highAcc: 1` **vô điều kiện**. Foundation mặc định 100 nhưng 0-attempt không tới được (bắt trả lời mới qua câu) — mã phòng thủ chết → đã bổ sung vào DT2-066 (kênh farm thứ năm) và DT2-067 (cơ chế credit).
- **H139 (bỏ qua vs quest Mastery ở ZH) — ỦNG HỘ, lượng hoá xong:** phiên mẫu 11 câu/2 câu nói, phần chấm đúng hết — ZH: bỏ qua 1 → 10/11 = **91%** (giữ Mastery, mất bonus hoàn hảo), bỏ qua 2 → 9/11 = **82%** (**mất Mastery**); tối đa 1 cú bỏ qua (~10,5% tổng câu). EN/JA cùng hành vi: accuracy **100%**, giữ Mastery **và** bonus hoàn hảo 15 × boost (không guard như Duo) — bất đối xứng hai engine xác nhận cả về accuracy, credit lẫn bonus → đã bổ sung vào DT2-083.
- **H140 (trạng thái snooze vô hình khi quay lại) — ỦNG HỘ:** toàn repo chỉ 2 điểm đọc trạng thái mute (dựng queue Duo :278 · Lang :235); clearSpeakingMute 0 điểm gọi; chip Profile :244 chỉ nói về ASR khả dụng, không liên quan mute; hết hạn kiểm lười, không timer/thông báo — **0 tín hiệu cả hai chiều**, người dùng không phân biệt được "đang bị tắt" với "bài không có câu nói" → đã bổ sung vào DT2-083.

## 129. Kiểm chứng vòng 46 — đo lại số sóng 46 (xong 09:19, 09/12/2026)

Chi tiết đầy đủ: `verification-round46.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.** Một sắc thái vi mô trong bổ sung DT2-067 đã được sửa khi hợp nhất (quest Mastery đọc `highAccCount >= 1 || symbolsPracticed >= 3` — báo cáo vòng 43 vốn ghi đủ hai nhánh; trọng tâm "không đọc accuracy" đứng vững).

- **Bổ sung DT2-067/H138 khớp toàn bộ:** đọc nguyên văn cả 4 công thức mặc định 100 đúng số dòng — LangLessonScreen:460, FoundationLessonScreen:279, LangMatchMadnessScreen:203, MatchMadnessScreen:307; đối chứng an toàn Duo:580 và MockTest:284/:352/:371 đều mặc định 0. Quest Mastery (langProgressStore:333–339) đọc bộ đếm highAccCount, không đọc accuracy; markLangLegendaryDone ghi highAcc: 1 vô điều kiện tại :98.
- **Bổ sung DT2-066/H138 khớp:** Lang Match Madness — timeLeft = 60 (:41), timer tự gọi finishGame ở 0; credit tại :106 là `lessons: 1, highAcc: misses <= 2 ? 1 : 0` (0 sai → highAcc 1, không đọc acc); XP `max(15, min(90, score/8))` → đứng yên = đúng 15 XP sàn + hiển thị "Chính xác 100%".
- **Bổ sung DT2-083/H139 khớp từng số:** công thức Duo:579–580 nguyên văn `totalDenominator = attemptCount + skippedCount`; tính tay: bỏ qua 1 → 10/11 = **91%** (giữ credit, điểm credit :639 theo ngưỡng ≥ 90), bỏ qua 2 → 9/11 = **82%** (mất credit). Handler Duo tăng skippedCount (:1779–1783), Lang không có biến đếm (grep = 0); bonus hoàn hảo Duo có guard :583, Lang :462 không guard.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:07 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 130. Vòng giả định thứ bốn mươi bốn H141–H143 (xong 09:22, 09/12/2026) — LÀN SÓNG 47 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round44.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ (H142 kèm đính chính cổng).** Đã bổ sung vào DT2-067; không sinh số mới.

- **H141 (Match Madness ZH có đứng yên được không) — ỦNG HỘ, khẳng định cũ đứng vững:** ZH Match có cùng cơ chế đếm ngược 60 giây tự kết thúc → đứng yên được như Lang, cho **sàn 10 XP + 5 Ngọc + ghi ngày hoạt động/streak** qua recordStudyActivity (nuôi quest XP gián tiếp qua dailyXp). Nhưng toàn file **0 điểm gọi recordDailyQuestProgress** → lessonsDone/highAccCount không nhúc nhích; "độ chính xác 100%" ở tổng kết ZH là hiển thị thuần, không consumer. Và không có bộ đếm highAcc riêng cho ZH: chỉ **một store quest chung** `yubao-academy-daily-quests-v1` cho cả 3 ngôn ngữ (comment code ghi "CHUNG CẢ 3 TRƯỜNG") — ZH Match đơn giản là không bao giờ ghi vào.
- **H142 (hoàn thành legendary EN/JA cần gì thật) — ỦNG HỘ + đính chính cổng:** markLangLegendaryDone ghi {lessons: 1, highAcc: 1} vô điều kiện thật (langProgressStore:98; nhánh gọi Lang:487 trần, là điểm highAcc vô điều kiện duy nhất trong các nhánh Lang). Nhưng phiên chỉ ghi credit bằng đường **hết câu**; người sai hết bị **cổng Tim 3 + nạp 50 Ngọc/lần** chặn sau 3 lần sai (hết Tim = màn chặn cứng, rời phiên = mất trắng) — hoàn thành toàn-sai chỉ được nếu trả ~350–400 Ngọc mài queue, và khi đó highAcc: 1 vẫn ghi dù acc = 0%. ZH chéo ngược: hết Tim chỉ hiện banner + nút hồi Tim **miễn phí** (không spendGems) nên mài hết queue tự do, nhưng highAcc bị chặn `acc >= 90` ở Duo:639.
- **H143 (census mặc định phòng thủ chết) — ỦNG HỘ, census đóng ở 8 điểm:** 4 mặc định acc→100 (Foundation :279 · Lang lesson :460 · Lang Match :203 · ZH Match :307), 3 mặc định →0 an toàn (Duo :580 · MockTest ×3), yubaoScore an toàn theo cấu trúc, cộng pronunciationCoach:261 (scorePct 100 khi token kỳ vọng rỗng — điểm 100 duy nhất ngoài census H138, chết với nội dung thật). Hai mặc định 100 của Foundation và Lang lesson **chết hẳn** (census kind: builder unit/legendary chỉ sinh đúng 1 quick-speak/phiên, placement/recovery/mistakes 0 quick-speak → attemptCount = 0 không tới được; nút bỏ qua Chặng 0 rẽ đi đường khác, không qua renderDone). Hai mặc định của họ Match **sống bằng đứng yên** nhưng chỉ lạm phát hiển thị. Cảnh báo mìn cấu trúc: hai mặc định chết vô hại chỉ nhờ bất biến phụ — thêm mode toàn-câu-nói hay nút bỏ qua hàng loạt là chúng thành kênh highAcc miễn phí; vá rẻ là đổi mặc định thành 0 như Duo/MockTest.

## 131. Kiểm chứng vòng 47 — đo lại số sóng 47 (xong 09:24, 09/12/2026)

Chi tiết đầy đủ: `verification-round47.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-067/H141 khớp toàn bộ:** MatchMadnessScreen.ts (ZH) có đúng **0 điểm gọi** recordDailyQuestProgress; đếm ngược 60 giây tự finishGame(); đứng yên 0 cặp cho đúng **10 XP** (sàn Math.max(10, …) :148) + **5 Ngọc** (công thức mặc định max(5, round(10/4)) = 5 ở srsEngine:200, Match không truyền gemsEarned) qua recordStudyActivity, kèm ghi ngày hoạt động/streak; accuracy tổng kết (:307) là hiển thị thuần, không consumer.
- **Bổ sung DT2-067/H142 khớp:** Lang legendary — maxHearts = 3 (:103), nạp **50 Ngọc/lần** (HEART_REFILL_GEM_PRICE = 50, spendGems :630), hết Tim = màn chặn cứng thay toàn bộ body (:611); credit chỉ qua đường cạn queue (câu sai đẩy đúng 1 bản retry); markLangLegendaryDone (langProgressStore:92–99) ghi {lessons: 1, highAcc: 1} vô điều kiện, điểm gọi Lang :487. Ước lượng mài toàn-sai 350–400 Ngọc nhất quán với cơ chế (queue ~11–12 câu × tối đa 2 Tim/câu → 7–8 lần nạp). Phía ZH: spendGems trong DuoLessonScreen = **0 toàn file**, handler hồi Tim gán thẳng hearts đầy (:1496), hết Tim chỉ đặt cờ banner (:524); highAcc chặn `acc >= 90` nguyên văn tại Duo :639.
- **Bổ sung DT2-067/H143 khớp:** pronunciationCoach :260–261 nguyên văn — token kỳ vọng rỗng → scorePct: 100. Census kind: toàn src chỉ **2 điểm push** kind: 'quick-speak' (duo :1136 · lang :892), mỗi điểm 1 push đơn sau if — unit/legendary dùng chung hai builder nên đúng **1 câu nói/phiên**; mọi builder mode phụ (mistake/recovery/placement/component cả hai họ) chứa **0** điểm push quick-speak.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:07 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 132. Vòng giả định thứ bốn mươi lăm H144–H146 (xong 09:28, 09/12/2026) — LÀN SÓNG 48 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round45.md` (script đo: `h45-work/`). Kết quả: **H144 ỦNG HỘ MỘT PHẦN · H145 ỦNG HỘ (chết hẳn) · H146 ỦNG HỘ cơ chế / ĐÍNH CHÍNH số.** Đã bổ sung vào DT2-066, DT2-067 và sửa con số 350–400 trong bổ sung H142 tại DT2-067; không sinh số mới.

- **H144 (kinh tế đứng yên ở Match ZH) — ỦNG HỘ MỘT PHẦN, bác vế "tốt nhất":** Match ZH đứng yên = 10 XP + 5 Ngọc/lượt → lý thuyết **600 XP/giờ + 300 Ngọc/giờ**, thực tế ~240–275 Ngọc/giờ sau overhead chơi lại. recordStudyActivity (srsEngine.ts:188–225) **không trần ngày, không dedup** (dedup duy nhất theo completedLessonId mà Match không truyền); trần claim quest 70/ngày không chạm đường này. Nhưng "kênh Ngọc/giờ tốt nhất" **bị bác**: chơi lại bài của DT2-066 cho ~1.500–3.000 Ngọc/giờ (gấp 5–10×). Match là kênh **0 thao tác** tốt nhất — ~3 giờ đứng yên ≈ một tuần học thật (800–900 Ngọc); ngay trong họ đứng yên, bản Lang còn nhỉnh hơn (cùng 5 Ngọc/lượt + 15 XP + credit quest) → đã bổ sung vào DT2-066.
- **H145 (token kỳ vọng rỗng của pronunciationCoach) — ỦNG HỘ, nhánh chết hẳn:** census bằng tokenizer trích nguyên văn — EN 384 chuỗi đầu vào production, JA 676 lượt kiểm (đủ 3 đường chấm của pickBest), ZH 3.905 chuỗi (1.650 từ, cả 3 track), cộng quét phụ grammar/pattern → **0 ca rỗng**. Đường điền khuyết `___` không chạm được: pattern-cloze không qua mic (coach chỉ gọi cho quick-speak ở LangLessonScreen:1217), frame thật luôn còn chữ quanh chỗ trống, và phía ZH gạch dưới còn không bị tước. Giữ phân loại mìn cấu trúc: chỉ một nội dung tương lai thuần ký hiệu/dấu câu là câu nói tự qua 100% → đã bổ sung vào DT2-067.
- **H146 (giá mài legendary) — ỦNG HỘ cơ chế / ĐÍNH CHÍNH số H142:** chạy builder thật — queue legendary Lang **N = 9 đồng nhất ở cả 32 unit** → toàn-sai 18 attempt → 5 lần nạp × 50 = **250 Ngọc, không phải 350–400** (ước cũ cao hơn thật 40–60%; sổ đã sửa tại chỗ). ZH: N = 8–10 trên 84 chủ đề → 16–20 attempt sai + **5–6 lần hồi Tim miễn phí** (handler Duo:1496–1502, 0 spendGems), ~53–66 chạm tối thiểu (thực tế ~80–120 với dạng tile), ~1–3 phút/chủ đề — miễn phí tiền nhưng tốn thao tác thật; highAcc ZH vẫn bị cổng acc ≥ 90 chặn nên mài chỉ lấy credit lessons.

## 133. Kiểm chứng vòng 48 — đo lại số sóng 48 (xong 09:30, 09/12/2026)

Chi tiết đầy đủ: `verification-round48.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.** Một sắc thái vi mô trong bổ sung DT2-066 đã được sửa khi hợp nhất theo hướng mạnh hơn (xem dưới).

- **Đính chính DT2-067/H146 khớp toàn bộ:** chạy builder thật bằng script riêng (tham số chép đúng điểm gọi ở màn hình) — queue legendary Lang **N = 9 ở 32/32 unit** (EN 16 + JA 16, đúng 1 quick-speak/phiên, không đổi theo startingLevel); cơ chế retry đọc nguyên văn (sai câu gốc −1 Tim + đẩy đúng 1 bản retry, sai ở retry không đẩy) → toàn-sai 18 attempt; mô phỏng cho **5 lần nạp × 50 = 250 Ngọc**.
- **Bổ sung DT2-066/H144 khớp, kèm sắc thái mạnh hơn:** recordStudyActivity (srsEngine:188–224) cộng XP/Ngọc vô điều kiện, không trần ngày; điểm gọi Match ZH (:158) chỉ truyền xpEarned — không completedLessonId, không gemsEarned → đứng yên đúng 10 XP + 5 Ngọc/lượt. Sắc thái: diễn đạt "dedup duy nhất theo completedLessonId" còn nhẹ hơn code thật — trong thân hàm, id đó chỉ được thêm vào danh sách completedLessons, không hề cổng XP/Ngọc; **dedup thưởng ở tầng hàm là 0 tuyệt đối**. Sổ đã sửa theo hướng này.
- **Bổ sung DT2-067/H145 khớp toàn bộ:** pronunciationCoach chỉ được import bởi LangLessonScreen; caller production duy nhất tại :1217 trong handler ASR, nút ASR chỉ render trong nhánh quick-speak (:911); nhánh pattern-cloze (:805) thuần thẻ lựa chọn, quét :805–910 có 0 marker mic/ASR.
- **Live vẫn không đổi:** sw.js vẫn v10, Last-Modified 08/12 12:11 UTC — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 134. Vòng giả định thứ bốn mươi sáu H147–H149 (xong 09:34, 09/12/2026) — LÀN SÓNG 49 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round46.md` (script đo: `h46-work/`). Kết quả: **H147 BỊ BÁC · H148 ỦNG HỘ · H149 ỦNG HỘ kèm đính chính trần.** Đã bổ sung vào DT2-066; không sinh số mới.

- **H147 (census điểm gọi recordStudyActivity) — BỊ BÁC, bức tranh đúng gần như ngược hẳn:** toàn app có 18 điểm gọi recordStudyActivity production, **chỉ 1 điểm duy nhất truyền completedLessonId** (StoriesScreen ZH :238) — 17/18 không truyền, họ Match chỉ là 2 trong 17. Không điểm gọi nào truyền gemsEarned. Và sắc thái quyết định: ngay ở điểm gọi có id, dedup **không chặn thưởng** — thân hàm ở srsEngine cộng XP/Ngọc vô điều kiện, id chỉ quyết định việc ghi vào danh sách completedLessons (chỉ dùng hiển thị lộ trình). Dedup chặn thưởng tồn tại ở **0/18** điểm gọi. Báo cáo có bảng đủ 17 điểm gọi không-dedup kèm sàn XP/Ngọc từng điểm (sàn Ngọc 5–11, cao nhất Radio ZH 45 XP → 11 Ngọc).
- **H148 (một ngày đứng yên trọn) — ỦNG HỘ, lượng hoá:** 8 giờ đứng yên lý tưởng — Lang: **7.200 XP + 2.470 Ngọc** (2.400 activity + 70 claim), ZH: **4.800 XP + 2.420 Ngọc** (+20 claim). Trần chạm trước: toàn bộ tầng quest phía Lang bão hoà trong **~4 phút đầu** (Mastery xong lượt 1, Bài học lượt 2, XP lượt 4 theo goal mặc định); phía ZH chỉ quest XP chạm được (lượt 5), hai quest còn lại không bao giờ nhúc nhích. Ngoài quest, cả hai phía **không còn trần nào** (recordStudyActivity không trần ngày) — Lang thắng tuyệt đối mọi trục, chênh Ngọc nhỏ (+50/ngày) vì Ngọc activity hai phía đều 5/lượt.
- **H149 (đo lại kênh chơi lại bài) — ỦNG HỘ kèm đính chính trần:** chạy builder thật toàn khoá (công thức khớp chéo đúng số H72: placement Lang 145 XP/36 Ngọc · Duo 190/48). Kênh nhanh nhất là **chơi lại legendary Lang: 9 câu đồng nhất 16/16 unit, 315 XP → 79 Ngọc/lượt**. Sàn đo thật: ở nhịp chậm nhất được mô hình hoá (6s/câu + 20s overhead), kênh thường (placement/unit/recover-heart) cho **1.512–1.995 Ngọc/giờ** → đáy 1.500 của DT2-066 đứng vững; nhưng legendary cho **3.843 Ngọc/giờ ngay ở nhịp chậm nhất** (tới ~7.700 ở nhịp thuộc bài) → trần 3.000 của DT2-066 chỉ là sàn cho kênh thường, không phải trần của app.

## 135. Kiểm chứng vòng 49 — đo lại số sóng 49 (xong 09:36, 09/12/2026)

Chi tiết đầy đủ: `verification-round49.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-066/H147 khớp toàn bộ:** grep toàn src — đúng **18 điểm gọi** recordStudyActivity production, **chỉ 1 điểm truyền completedLessonId** (StoriesScreen:238, nguyên văn `{ xpEarned: 40, completedLessonId: reading.id }`), **0 điểm gọi truyền gemsEarned** (chỉ có khai báo + công thức mặc định ở srsEngine:190/:200). Thân hàm đọc nguyên văn: XP/Ngọc cộng vô điều kiện, id chỉ quyết định ghi vào danh sách completedLessons → dedup chặn thưởng = 0/18.
- **Bổ sung DT2-066/H149 khớp toàn bộ:** chạy lại builder thật trên 32 unit (EN 16 + JA 16) — legendary **N = 9 đồng nhất (min = max = 9)**. Công thức đọc nguyên văn tại LangLessonScreen:398 + :463; tính tay độc lập: 9 câu đúng hết = 300 điểm câu + 15 bonus = **315 XP** → Ngọc = round(315/4) = **79**. Kiểm chứng chéo: placement Lang 145/36 và Duo 190/48 cho lại đúng số H72.
- **Bổ sung DT2-066/H148 khớp:** quest tại langProgressStore:310–343 (XP target = max(30, goal), Bài học ≥ 2, Mastery = highAcc ≥ 1 hoặc symbols ≥ 3; claim 20+25+25 = 70/ngày); goal mặc định 10 phút × 5 = 50 (AppShell:96) → mỗi lượt đứng yên Lang Match (+15 dailyXp, lessons +1, highAcc +1) cho bão hoà đúng thứ tự **Mastery lượt 1 · Bài học lượt 2 · XP lượt 4** (lượt 3 dailyXp mới 45 < 50). Phụ: Match ZH có 0 điểm gọi quest, XP đứng yên 10 — nhất quán tổng ngày trong sổ.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 136. Vòng giả định thứ bốn mươi bảy H150–H152 (xong 09:37, 09/12/2026) — LÀN SÓNG 50 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round47.md`. Kết quả: **H150 ỦNG HỘ (mạnh hơn phát biểu) · H151 ỦNG HỘ MỘT PHẦN · H152 vế Score BỊ BÁC (hệ quả chéo thật nằm ở cổng Chặng 0).** Đã bổ sung vào DT2-066 và DT2-055; không sinh số mới.

- **H150 (vòng lặp chơi lại legendary Lang) — ỦNG HỘ, gấp đôi phát biểu:** chơi lại legendary Lang không cổng vào lại (router dispatch thẳng, node luôn có href), không dedup (điểm gọi không truyền completedLessonId), không suy giảm/cooldown. Mỗi lượt: queue 9 câu đúng hết = 315 XP + 79 Ngọc, và markLangLegendaryDone ghi credit {lessons: 1, highAcc: 1} **ngoài** guard includes nên quest được ghi lại mỗi lượt (highAcc vô điều kiện, kể cả acc < 90%). Điểm mới: hoàn thành legendary tự gọi activateXpBoost(15) → boost ×2 tự làm mới theo chuỗi, nên từ lượt 2 trạng thái ổn định là **630 XP + 158 Ngọc/lượt**. Chạm 50.000 Ngọc chỉ bằng kênh này: **317 lượt ≈ 6,5 giờ** ở nhịp chậm nhất H149 (74 s/lượt, ~7.686 Ngọc/giờ), **≈ 3,3 giờ** ở nhịp thuộc bài → đã bổ sung vào DT2-066.
- **H151 (điểm gọi Radio ZH) — ỦNG HỘ MỘT PHẦN:** thưởng Radio ZH (45 XP → 11 Ngọc) phát khi phiên vào trạng thái 'done', **không cần nghe một giây nào**: census dữ liệu 28/28 chủ đề có 4 track + đúng 3 lượt roleplay; đường ngắn nhất ~8 cú bấm (vào nhập vai → 3 lượt chọn đáp án bất kỳ, sai vẫn qua → hoàn thành). Nhưng **không đứng-yên-hoá được**: phát track tự nối tiếp nhưng hết track không tự hoàn thành phiên. Vào lại trả lại trọn → kênh bấm-tay ~2.000–4.000 Ngọc/giờ → đã bổ sung vào DT2-066.
- **H152 (danh sách completedLessons) — BỊ BÁC ở vế Score:** completedLessons khai báo mảng nhưng đường ghi duy nhất có guard includes → ngữ nghĩa tập hợp, không trùng; chỉ 1 điểm gọi truyền id (Stories, 40 XP). yubaoScore.ts **không đọc** danh sách này (Score lấy từ completedNodeKeys/completedSteps, mastered, legendary, mock) → DT2-073 không bị ảnh hưởng. Hệ quả chéo thật nằm chỗ khác: `completedLessons.length > 0` làm hasAnyMainCourseProgress = true → **đọc 1 truyện Stories là mở khoá toàn bộ đường chính qua cổng Chặng 0** → đã bổ sung vào DT2-055.

## 137. Kiểm chứng vòng 50 — đo lại số sóng 50 (xong 09:39, 09/12/2026)

Chi tiết đầy đủ: `verification-round50.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-066/H150 khớp toàn bộ:** LangLessonScreen:489 — nhánh legendary gọi activateXpBoost(15); markLangLegendaryDone (langProgressStore:92–99) ghi recordDailyQuestProgress({lessons: 1, highAcc: 1}) **ngoài** guard includes nên quest ghi lại mỗi lượt. Tính tay độc lập theo công thức pts: 9 câu đúng hết = 300 + 15 = **315 XP → 79 Ngọc**; trạng thái ổn định có boost chuỗi = 600 + 30 = **630 XP → 158 Ngọc/lượt**; chạm 50.000 Ngọc = **317 lượt ≈ 6,5 giờ** nhịp chậm nhất — khớp từng số.
- **Bổ sung DT2-066/H151 khớp toàn bộ:** RadioScreen:179 — thưởng recordStudyActivity({xpEarned: 45}) → 11 Ngọc phát trong nhánh render 'done', không cần nghe. Census độc lập trên 4 stage: **28/28 chủ đề** đúng 4 track + 3 lượt roleplay, 0 ngoại lệ; roleplay sai vẫn qua lượt, phát hết track không tự chuyển 'done' (không đứng-yên-hoá được).
- **Bổ sung DT2-055/H152 khớp toàn bộ:** foundationProgress:63–65 — completedZhLessonsCount > 0 → hasAnyMainCourseProgress = true → alreadyExperienced → mainPathUnlocked (:101–102); LearningPathScreen:295 truyền đúng progress.completedLessons.length. Chỉ 1 điểm gọi truyền completedLessonId (StoriesScreen:238); grep completedLessons trong yubaoScore.ts = 0 hit.
- **Live vẫn không đổi:** sw.js vẫn v10 (repo vẫn v11) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 138. Vòng giả định thứ bốn mươi tám H153–H155 (xong 09:41, 09/12/2026) — LÀN SÓNG 51 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round48.md`. Kết quả: **H153 ỦNG HỘ · H154 ỦNG HỘ kèm đính chính bán kính · H155 ỦNG HỘ MỘT PHẦN.** Đã bổ sung vào DT2-065, DT2-066 và sửa bán kính trong bổ sung H152 tại DT2-055; không sinh số mới.

- **H153 (census chuỗi boost) — ỦNG HỘ:** census điểm gọi activateXpBoost đóng ở **7 điểm production** (Duo unit-cuối :598 · Duo legendary :619 · Lang unit-cuối :474 · Lang legendary :489 · claim rương ×2 màn lộ trình · claim quest mastery ở AppShell:397); placement/components/mistakes/recover-heart **không** kích hoạt. Bất đối xứng mới: hai điểm Duo có guard `remainingSec === 0` (hoàn thành lúc boost còn sống **không gia hạn** → lỗ rò một bài sau quãng nghỉ), hai điểm Lang gọi vô điều kiện → vòng legendary Lang tự duy trì boost trọn vẹn, chi phí giữ ×2 là **âm** (kênh refresh là kênh farm cao nhất, ~74 giây/15 phút). Hệ số nhân chỉ sống trong 2 màn bài — recordStudyActivity không áp boost nên XP Match/Radio/Stories/Labs/FSRS không bao giờ ×2 → đã bổ sung vào DT2-065.
- **H154 (bán kính cổng Chặng 0 bị vòng qua Stories) — ỦNG HỘ, bán kính hẹp hơn cách nói của H152:** hasAnyMainCourseProgress có đúng **1 consumer production** (getFoundationGateState) → mainPathUnlocked chỉ được đọc ở **2 màn lộ trình**, với 4 hệ quả thuần trình bày (glyph/badge khoá node stage 1, khoá tuần tự bài Chặng 0, đổi nút header, thanh tiến độ + node current). Placement, rương, Lab, legendary (ngoài glyph hiển thị), Radio/Stories/Review/MockTest đều **không phải consumer**; router không kiểm gate ở bất kỳ route nào → "khoá" chỉ là khoá hiển thị, hash trực tiếp bỏ qua tất cả. Vector Stories→completedLessons chỉ tồn tại phía ZH (điểm gọi EN/JA không truyền tham số này) → bổ sung H152 tại DT2-055 đã sửa theo bán kính này.
- **H155 (census tương tác "chọn gì cũng qua") — ỦNG HỘ MỘT PHẦN, thêm 3 thành viên:** (1) **roleplay LangRadio** — song sinh của bản ZH: đáp sai bị đánh dấu nhưng nút qua lượt/completion/thưởng **phẳng 40 XP** bỏ qua đúng sai, rpScore chỉ hiển thị; (2) **quiz Stories cả hai engine** — điều kiện hoàn thành chỉ đếm *đã trả lời* (ZH canAdvance = qAnswered.has(...), EN/JA nút finish khoá tới allQDone), thưởng phẳng **40/35 XP** không theo điểm quiz (ngoại lệ: bước ghép cặp cuối truyện ZH phải ghép đúng); (3) **Foundation một phần** — sai không chặn, sai hết vẫn nhận 25/35 XP + credit `lessons: 1` vô điều kiện. **Labs và components bị loại bằng bằng chứng**: Labs chấm thật, XP tỉ lệ điểm trên sàn 15, viết chữ bị hanzi-writer ép đúng nét; components chạy chung engine chấm Duo (Tim + retry) → đã bổ sung vào DT2-066.

## 139. Kiểm chứng vòng 51 — đo lại số sóng 51 (xong 09:43, 09/12/2026)

Chi tiết đầy đủ: `verification-round51.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-065/H153 khớp toàn bộ:** grep toàn src — đúng **7 điểm gọi** activateXpBoost production (Duo :598/:619 · Lang :474/:489 · rương LearningPathScreen:676 + LangPathScreen:666 · quest mastery AppShell:397), 0 điểm trong test, 0 ngoài src. Đọc nguyên văn: hai điểm Duo đều có guard `getXpBoostRemainingSec() === 0`; hai điểm Lang gọi vô điều kiện (chỉ điều kiện step cuối/mode); các nhánh placement/components/mistakes/recover-heart ở cả hai màn đều 0 điểm gọi.
- **Đính chính DT2-055/H154 khớp toàn bộ:** hasAnyMainCourseProgress chỉ có đúng 1 điểm gọi production, nằm bên trong getFoundationGateState (foundationProgress.ts:101); consumer của gate state đúng 2 màn lộ trình (LearningPathScreen:295 truyền completedLessons.length — vector chỉ phía ZH; LangPathScreen:179 không truyền). Router (241 dòng): **0 hit** cho mọi thuật ngữ gate — không route nào kiểm gate.
- **Bổ sung DT2-066/H155 khớp toàn bộ:** ZH StoriesScreen — canAdvance (:259–262) chỉ đòi qAnswered.has(...) cho câu hỏi và ghép đủ cặp cho bước match (đúng ngoại lệ đã ghi); thưởng nguyên văn xpEarned: 40 tại :238. EN/JA LangStoriesScreen — nút finish khoá theo allQDone (:131/:209); thưởng nguyên văn xpEarned: 35 tại :110. Cả hai đều hằng số phẳng, không đọc điểm quiz.
- **Live vẫn không đổi:** sw.js vẫn v10 (repo vẫn v11) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề = 83 mã phân biệt liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút; ghi chú: "trùng DT2-045" ở một lần đếm nháp là giả ảnh do tiêu đề DT2-054 nhắc DT2-045).

## 140. Vòng giả định thứ bốn mươi chín H156–H158 (xong 09:45, 09/12/2026) — LÀN SÓNG 52 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round49.md`. Kết quả: **H156 ỦNG HỘ (mạnh) · H157 ỦNG HỘ · H158 ỦNG HỘ kèm đính chính phạm vi.** Đã bổ sung vào DT2-055, DT2-066, DT2-065; không sinh số mới.

- **H156 (điều hướng hash trực tiếp) — ỦNG HỘ mạnh:** router có **0 gate** ở mọi route bài học (nhánh `#/duo/*` và `#/en|ja/*` dispatch thẳng theo id trên URL, **không kiểm cả onboarding**); cả hai màn bài không có một điểm kiểm tra mở khoá nào — topic/unit stage 4 và legendary dựng phiên thật, hoàn thành ghi markDuoUnitCompleted/markDuoLegendaryCompleted/markLangLegendaryDone + recordStudyActivity + credit quest vô điều kiện (Duo renderSummary :591–640 · Lang :466–507). Id bịa rơi lặng về stage/unit 1. Ma sát duy nhất là Tim legendary — ZH hồi miễn phí, Lang chặn cứng nhưng tài khoản mới có sẵn 50 Ngọc = đúng 1 lần nạp. Foundation mọi cấp cũng vào thẳng bằng hash. "Khoá" chỉ tồn tại ở tầng hiển thị lộ trình → đã bổ sung vào DT2-055 và DT2-066.
- **H157 (vòng lặp đọc lại Stories) — ỦNG HỘ:** đọc lại cùng một truyện trả trọn **40 XP + 10 Ngọc (ZH)** / **35 XP + 9 Ngọc (EN/JA)** mỗi lượt — cờ chống ghi trùng chỉ là biến cục bộ của instance màn, dedup của recordStudyActivity không chặn thưởng (khớp H147); Stories không ghi credit quest. Tap tối thiểu: ZH ~20 tap/lượt (truyện ngắn nhất 3 đoạn + 3 quiz + ghép 4 cặp — bố cục ghép xáo bằng seed cố định theo topic nên thuộc vị trí sau 1 lượt), EN/JA chỉ ~7–9 tap/lượt (story 2–4 dòng + 1–2 câu hỏi, chọn gì cũng qua). Kinh tế: **~1.200–1.800 Ngọc/giờ (ZH) · ~1.600–2.700 Ngọc/giờ (EN/JA)** — dưới legendary Lang tự nuôi boost (~7.686), ngang Radio bấm-tay, trên Match đứng yên; kênh bấm-tay không cần trả lời đúng câu nào → đã bổ sung vào DT2-066.
- **H158 (lỗ rò guard boost phía Duo) — ỦNG HỘ, lượng hoá + đính chính phạm vi:** cửa sổ boost phía ZH sau chuỗi hoàn thành = 15′ trừ thời gian đã trôi từ lần kích hoạt đầu (guard remainingSec === 0, Duo :598/:619), phía Lang luôn neo lại trọn 15′ từ lần hoàn thành gần nhất (gọi vô điều kiện :474/:489). Mẫu 1 buổi 3 bài + nghỉ 10′ trước bài 3: phủ **ZH 1/3 (33%) vs EN/JA 2/3 (67%)**; chơi liên tục ZH mất ~1 bài/chu kỳ (~17–25% số bài sau bài đầu), EN/JA mất 0. **Đính chính phạm vi:** ở đúng mô hình 3 buổi riêng biệt nghỉ hàng giờ, **cả hai phía đều phủ 0%** — bài đầu sau quãng nghỉ mất ×2 ở cả hai engine vì snapshot + cửa sổ 15′; guard chỉ bộc lộ khi học theo cụm có nghỉ ngắn 8–15′ → đã bổ sung vào DT2-065.

## 141. Kiểm chứng vòng 52 — đo lại số sóng 52 (xong 09:47, 09/12/2026)

Chi tiết đầy đủ: `verification-round52.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-055/H156 khớp toàn bộ:** đọc nguyên văn router.ts — needsOnboarding chỉ được hỏi ở nhánh gốc, #/path và redirect cuối; hai nhánh #/duo/* và #/en|ja/* dispatch thẳng theo `Number(parts[…]) || 1`, không kiểm onboarding/gate (chỉ lưu activeLang). Grep khoá/unlock trong hai màn bài: 0 điểm kiểm tra mở khoá (hit duy nhất là mã *ghi* unlockKeys của placement ở Lang :493–497). Khối hoàn thành Duo :591–640 / Lang :466–507 ghi markCompleted/Legendary + recordStudyActivity + credit quest nằm ngoài mọi điều kiện mode, không hỏi tính hợp lệ của node. Id bịa rơi về 1 tại router và còn lớp `?? units[0]`/`?? stages[0]` trong màn; tiến độ mặc định gems: 50 (srsEngine:30).
- **Bổ sung DT2-066/H157 khớp từng số:** StoriesScreen:238 nguyên văn `xpEarned: 40, completedLessonId: reading.id`; LangStoriesScreen:110 `xpEarned: 35`. Cờ `recorded` là `let` cục bộ ở :203 (ZH) và :93 (EN/JA) → vào lại màn là trả lại. Công thức Ngọc ở srsEngine cho đúng 40→10, 35→9; completedLessonId chỉ thêm vào danh sách, không cổng thưởng. Cả hai màn Stories: 0 hit recordDailyQuestProgress.
- **Bổ sung DT2-065/H158 khớp:** Duo — guard `getXpBoostRemainingSec() === 0` ở :597/:618 ngay trên điểm gọi activateXpBoost(15) tại :598/:619. Lang — :474 chỉ điều kiện bước cuối, :489 gọi trần; LangLessonScreen thậm chí không import getXpBoostRemainingSec.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:38 UTC 09/12), repo vẫn v11 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 142. Vòng giả định thứ năm mươi H159–H161 (xong 09:50, 09/12/2026) — LÀN SÓNG 53 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round50.md`. Kết quả: **H159 ỦNG HỘ · H160 ỦNG HỘ (0 crash, 2 họ state lạ) · H161 ỦNG HỘ.** Đã bổ sung vào DT2-066, DT2-073, DT2-055; không sinh số mới.

- **H159 (giờ đầu của tài khoản mới) — ỦNG HỘ, lượng hoá cả hai đường:** đúng hết qua URL legendary Lang — lượt 1: 315 XP + 79 Ngọc; từ lượt 2 chuỗi boost tự gia hạn → 630 XP + 158 Ngọc/lượt; giờ đầu ở nhịp chậm nhất của H149 (48 lượt): **29.925 XP, số dư 50 → 7.555 Ngọc**; nhịp thuộc bài (96 lượt): 60.165 XP, số dư 15.139. Sai hết: mọi câu sai (gốc lẫn retry) đều −1 Tim và retry bị đẩy cuối queue → sai 1–3 chặn, nạp lần 1 tốn **đúng 50 Ngọc = toàn bộ số dư khởi điểm**, sai 4–6 chặn lần 2 với số dư 0 → **kẹt ở attempt 7 (câu gốc Q7), 6/18 attempt, 0 XP, số dư 50 → 0**; hoàn thành toàn-sai cần 250 Ngọc (H146) = 5× khởi điểm. Sắc thái: link hồi Tim miễn phí trên màn chặn tự trả 25 XP/6 Ngọc mỗi lượt nhưng rời phiên là mất queue — không bao giờ cứu được legendary. Phía ZH trái ngược: nạp Tim miễn phí nên sai hết vẫn mài xong legendary ZH (chỉ mất highAcc).
- **H160 (census phân tích tham số route) — ỦNG HỘ vế chính:** mọi tham số parse bằng `Number(seg) || mặc định`; Foundation kẹp cứng [1, cuối], Lang find-??-unit-1 + kẹp step, ZH Stories find-??-truyện-1 — **0 crash/0 màn trắng** (router còn có thẻ lỗi bắt exception). Hai state lạ: (1) route Duo **không kẹp topicId** — id bịa dựng phiên thật từ bể từ stage theo khoảng, in nhãn giả "Chủ đề 99999" và khi hoàn thành ghi **khoá tiến độ ma** `co-ban:t99999:l1` + unit 99999 vào bản ghi thật; (2) Radio ZH là route duy nhất không fallback — id bịa/âm cho thẻ rỗng in nguyên "Tập −7", không crash, không thưởng. Query string được parse nhưng 0 consumer trong toàn src → state lạ (1) đã bổ sung vào DT2-073.
- **H161 (hồ sơ không-onboarding) — ỦNG HỘ:** mặc định gánh toàn bộ: tên 'Bạn mới', track 'co-ban' cứng, pinyin 'all', startingLevel vắng → bị đối xử như người mới hoàn toàn, mục tiêu 50 XP/ngày, placedStage vắng → mở stage 1 cả hai phía. onboardingDone chỉ là cổng ở **router (3 chỗ: `#/`, `#/path`, redirect catch-all)** — hệ quả khi mãi false: link "Lộ trình học" ZH của AppShell (cả desktop lẫn nút 中 mobile) **mỗi lần bấm đều trả về onboarding**, trong khi link EN/JA không qua cổng nên bình thường; mọi tính năng khác chạy trọn bằng link trực tiếp, tiến độ tích lũy bình thường → đã bổ sung vào DT2-055.

## 143. Kiểm chứng vòng 53 — đo lại số sóng 53 (xong 09:52, 09/12/2026)

Chi tiết đầy đủ: `verification-round53.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-066/H159 khớp toàn bộ, tự tính lại từ công thức:** defaultProgress() tại srsEngine.ts:30 ghi nguyên văn `gems: 50`; công thức Ngọc tại :200 là max(5, round(xp/4)). Tính tay độc lập theo pts LangLessonScreen:400 (combo tăng trước khi tính điểm, cờ hard theo combo ≥ 4 trước tăng): 9 câu đúng liền = 20+20+30+30+40×5 = 300, +15 bonus acc 100 (:463) → **315 XP → 79 Ngọc** lượt 1. Nhánh legendary gọi activateXpBoost(15) vô điều kiện tại :489, boostMult chụp lúc mở phiên (:268) → từ lượt 2: **630 XP → round(157,5) = 158 Ngọc/lượt**. Hai tổng giờ đầu là hệ quả số học khớp: 48 lượt = 29.925 XP, số dư 7.555; 96 lượt = 60.165 XP, số dư 15.139.
- **Bổ sung DT2-073/H160 khớp:** DuoLessonScreen:143 lấy topicId thô, không kẹp (find tại :155–156 chỉ lấy meta, fallback stages[0]; nhãn `Chủ đề ${topicId}` in nguyên tại :182); điểm ghi tại :595 nguyên văn `` `${track}:t${topicId}:l${lessonIndex}` `` → đúng dạng co-ban:t99999:l1. resolveStageForTopic (contentLoader:166–171) bucket ≤8/≤16/≤24/còn lại khớp.
- **Bổ sung DT2-055/H161 khớp:** needsOnboarding (router:64–65) dùng ở đúng 3 điểm cổng: :68 nhánh gốc, :155 #/path, :207 redirect cuối; các điểm đọc onboardingDone khác không phải cổng. AppShell:112 link "Lộ trình học" ZH = #/path, nút 中 mobile :161 cũng #/path; EN/JA trỏ #/en/path, #/ja/path không qua cổng.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:38 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 144. Vòng giả định thứ năm mươi mốt H162–H164 (xong 09:53, 09/12/2026) — LÀN SÓNG 54 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round51.md`. Kết quả: **H162 ỦNG HỘ (vế rương bị bác ở cấp cơ chế) · H163 ỦNG HỘ · H164 ỦNG HỘ.** Đã bổ sung vào DT2-073, DT2-066, DT2-062, DT2-055; không sinh số mới.

- **H162 (bán kính khoá ma) — ỦNG HỘ, vế rương bị bác ở cấp cơ chế:** đường sinh rộng hơn H160 ghi nhận — không chỉ topicId, **lessonIndex cũng không kẹp trên** và khoá ghi lúc hoàn thành dùng lessonIndex thô (DuoLessonScreen:595) trong khi nội dung phiên bị kẹp vào bài thật → 1 topic cho vô hạn khoá phân biệt. Score: **90 khoá node ma = chạm trần thành phần bước học 60 điểm** (yubaoScore:105, mẫu số 90), **4 khoá legendary ma = trần 16 điểm** → ma thuần tối đa **76/120, nhãn HSK 3**. Rương **không mở được** bằng khoá ma: điều kiện đếm node render của đúng topic thật (LearningPathScreen:499), khoá ma không khớp node nào. Lan truyền: snapshot xuất nguyên danh sách, merge là **union thuần** (mistakeBank:416), import ghi nguyên văn, sync ghi hai chiều local↔cloud → lan mọi máy của tài khoản, **không có đường dọn** (union một chiều, xoá một nơi bị nơi khác hồi sinh).
- **H163 (phiên hồi Tim từ màn chặn Lang) — ỦNG HỘ:** phiên recover 5 câu, trong mode này Tim không giảm và màn chặn không hiện → luôn hoàn thành, trả sàn **25 XP/6 Ngọc + credit lessons: 1** mỗi lượt; vào thẳng từ link rail thường trực hoặc URL, **không cần bị chặn**, không cooldown. Vòng chặn → hồi → vào lại → chặn chạy vô hạn. Và bấm link miễn phí ở màn chặn (LangLessonScreen:624) là điều hướng hash huỷ instance — trạng thái phiên legendary chỉ sống trong closure, file có **0 lệnh lưu phiên** → phiên dở + XP tích lũy chưa ghi **mất hẳn**; tổng kết recover chỉ dẫn về lộ trình. Giữ phiên duy nhất bằng nạp 50 Ngọc tại chỗ.
- **H164 (bẫy link lộ trình theo trạng thái tài khoản) — ỦNG HỘ cả hai chiều:** onboardingDone = local || cloud ở **cả hai nhánh** merge (authService:234/:240), version lấy max; sync ghi bản merge xuống máy **và** lên cloud của tài khoản → tài khoản chưa onboarding đăng nhập trên máy người đã onboarding là **thoát bẫy vĩnh viễn** theo tài khoản. Ngược lại cổng router chỉ đọc settings ở 3 điểm, **không đọc tiến độ** → người có tiến độ thật trên máy sạch vẫn bị bẫy mỗi lần bấm link lộ trình ZH.

## 145. Kiểm chứng vòng 54 — đo lại số sóng 54 (xong 09:55, 09/12/2026)

Chi tiết đầy đủ: `verification-round54.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.** Một lệch trích dẫn dòng trong bổ sung DT2-073 đã được sửa khi hợp nhất (công thức Score ở yubaoScore:87 và cặp số ZH ở :160–161, không phải :105 — nội dung/số nguyên vẹn).

- **Bổ sung DT2-073/H162 khớp:** đọc yubaoScore.ts — công thức `stepPts = min(60, round(completedSteps/targetSteps × 60))`, nhánh ZH targetSteps = 90 và completedSteps = getDuoCompletedNodeKeys().length → 90 khoá ma = trần 60 điểm; `legPts = min(16, legendaries × 4)` → 4 khoá legendary ma = trần 16; tổng ma thuần 76/120 khớp. LearningPathScreen.ts:499 đúng dòng: `chestUnlocked = completedInUnit >= 2`, và completedInUnit chỉ đếm node done trong danh sách node dựng cho đúng topic đang render → khoá ma không mở được rương.
- **Bổ sung DT2-066/DT2-062/H163 khớp từng dòng:** LangLessonScreen.ts:409 loại trừ recover-heart khỏi trừ Tim; :612 loại trừ khỏi màn chặn; :624 nguyên văn là thẻ `<a href="#/${lang}/recover-heart">` — điều hướng hash thuần.
- **Bổ sung DT2-055/H164 khớp:** authService.ts — cả hai nhánh merge đều ghi `onboardingDone: local || cloud` tại đúng :234 và :240, version lấy max ở cả hai nhánh.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:38 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 146. Vòng giả định thứ năm mươi hai H165–H167 (xong 09:58, 09/12/2026) — LÀN SÓNG 55 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round52.md` (script đo: `h52-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-073 và DT2-066; không sinh số mới.

- **H165 (khoá legendary ma) — ỦNG HỘ, rẻ hơn H162 hình dung:** khoá legendary ghi dạng `${track}:t${topicId}` (DuoLessonScreen nhánh legendary, kèm unit id thô qua markDuoUnitCompleted). Curriculum co-ban chỉ có **28 topic (id 1–28 liên tục)** → mọi id ≥ 29 là bịa. Chạy builder thật đúng đường màn hình cho id 29/100/1000/99999: cả bốn đều dựng **phiên legendary thật 9 câu** (stageMeta rơi về stage 1, stageId 4, nhánh dự phòng effectiveCore slice(0,6) cho 1 micro-lesson/6 từ) — không chạm màn rỗng. Route `#/duo/legendary/<id>` 0 gate/0 kẹp. Score đọc getDuoLegendaryKeys().length × 4 (trần 16) với **0 đối chiếu curriculum**. Đường 4 khoá → 16 điểm: 36 lần chấm tối thiểu, **≈2,5 phút (nhịp thuộc) – 5 phút (nhịp chậm nhất H149)**, đường mù vẫn hoàn thành (Tim ZH không chặn, retry 1 lần, match-pairs không trượt); mỗi lượt đúc còn lãi 270 XP → 68 Ngọc + kích boost.
- **H166 (hồi sinh khoá ma qua union) — ỦNG HỘ (mô phỏng bằng hàm merge thật):** merge là Set union thuần (mistakeBank:416–417), sync ghi union xuống local + lên cloud. S1 xoá-local-trước → sync → ma quay lại **cả hai phía**; S2 xoá-cloud-trước → cùng kết quả; S3 xoá đồng thời hai phía → sạch, nhưng S3b một máy cũ còn ma sync sau là **tái nhiễm cloud**; S4 import file backup cũ (import thay nguyên văn) → ma trở lại local. Toàn src không có removeItem/lọc nào chạm hai list khoá → **không tồn tại thao tác dọn trong app**; dọn sạch chỉ là phép toán ngoài app đồng thời mọi máy + cloud + không máy cũ/file cũ nào chạm lại.
- **H167 (kinh tế recover hai engine) — ỦNG HỘ, recover là kênh song sinh:** builder thật ZH = 5 item (4 MCQ + 1 ghép cặp), Lang cùng khuôn; Tim miễn trừ cả hai engine, sai đẩy đúng 1 retry, ghép cặp không thể trượt. Đúng hết: **85 XP → 21 Ngọc ở cả hai engine** (~1.512 Ngọc/giờ nhịp chậm – ~3.024 nhịp thuộc). Sàn mù (9 lần chấm): **ZH 15 XP/5 Ngọc (~243–409 Ngọc/giờ) vs Lang 25 XP/6 Ngọc (~292–492 Ngọc/giờ)** — khác biệt duy nhất là sàn totalXp (Duo max(15,…) vs Lang max(25,…)) và nguồn từ (ZH ưu tiên ngân hàng lỗi). Cả hai lặp vô hạn, 0 cổng/0 dedup; credit lessons:1 mỗi lượt (ZH tại Duo :639). Con số 25 XP/6 Ngọc của H163 là sàn mù phía Lang, không phải mức đúng-hết.

## 147. Kiểm chứng vòng 55 — đo lại số sóng 55 (xong 10:00, 09/12/2026)

Chi tiết đầy đủ: `verification-round55.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-073/H165 khớp toàn bộ:** parse content/curriculum.json — 8+8+8+4 = **28 topic, id 1–28 liên tục**; contentLoader xác nhận file này là của track co-ban (mặc định). DuoLessonScreen:617 nguyên văn `` markDuoLegendaryCompleted(`${track}:t${topicId}`) ``; yubaoScore:164 lấy getDuoLegendaryKeys().length → :89 min(16, legendaries × 4), hàm get trả list thô, **0 đối chiếu curriculum**.
- **Bổ sung DT2-073/H166 khớp:** mistakeBank:416–417 đúng từng dòng, uniqStr (:374) là Set union thuần. Grep toàn src: **0 removeItem** chạm hai khoá yubao-duo-nodes-done-v1/yubao-duo-legendary-v1 (các hit removeItem đều thuộc list khác), **0 .filter** trên hai trường list; ngoài mistakeBank hai list chỉ bị đọc độ dài.
- **Bổ sung DT2-066/H167 khớp:** buildHeartRecoverySession (duoSessionGenerator:1258) — đúng **4 câu listen-meaning MCQ + 1 câu match-pairs** với dữ liệu thật; sàn totalXp DuoLessonScreen:583 Math.max(15,…) vs LangLessonScreen:463 Math.max(25,…) đúng từng ký tự.
- **Live vẫn không đổi:** sw.js vẫn v10 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 148. Vòng giả định thứ năm mươi ba H168–H170 (xong 10:03, 09/12/2026) — LÀN SÓNG 56 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round53.md` (script đo: `h53-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-073 và DT2-066; không sinh số mới.

- **H168 (tổng thời gian tới Score ma thuần 76/120) — ỦNG HỘ, trọn gói có giá thời gian:** phiên unit topic bịa đồng nhất ở mọi (topicId, lessonIndex): 10–11 câu, đường mù 17–19 lần chấm → 122–134 s/khoá nhịp chậm nhất. **90 khoá node: ~3,1–3,4 giờ (mù, chậm nhất) · ~1,5–1,7 giờ (mù, nhịp nhanh)**, sàn ~65 phút nếu đáp đúng phiên đã thuộc (nội dung kẹp cứng vào 1 micro-lesson nên thuộc sau lượt đầu). Cộng 4 khoá legendary của H165 (~2,5–10 phút): **trọn gói ≈ 1,1–3,5 giờ**, không phiên nào cần một câu trả lời đúng để ghi khoá, và đúc còn trả XP/Ngọc dương.
- **H169 (danh sách ký tự đã thuộc) — ỦNG HỘ (vector phiên/URL):** markHanziMastered chỉ có đúng 2 điểm ghi production, cả hai đều nằm sau onComplete của hanzi-writer quiz; quiz cấu hình markStrokeCorrectAfterMisses: false, không nhận nét ngược → phải vẽ đúng thứ tự/chiều toàn bộ nét. Nút bỏ qua và fallback lỗi nét đều không ghi. HanziLab mở cả 729 chữ nhưng 180 chữ = 180 lần viết thật. **Caveat:** qua file backup import thì danh sách này cũng bị ghi nguyên văn như hai danh sách khoá (H70 đã chứng minh 180/180) — nó chỉ chống được đúc bằng URL/phiên, và đó là lý do trần ma thuần dừng ở 76/120. Phía EN/JA cùng tính chất (markLangSymbolMastered chỉ từ LangLab, qua quiz đúng/viết xong).
- **H170 (census loại câu không thể trượt) — ỦNG HỘ, họ miễn-trượt có 3 + 2 thành viên:** Duo: match-pairs (sai chỉ đánh dấu, không attempt/Tim/retry), quick-speak (ASR <70% chỉ báo "nói lại", không có đường finish(false) nào; tự xác nhận = true vô điều kiện), stroke-mini (dạng thoát-không-chấm qua nút bỏ qua). Lang: match-pairs + quick-speak cùng cơ chế. 10 kind Duo + 7 kind Lang còn lại đều trượt qua phễu chấm duy nhất (radical-build là MCQ, trượt bình thường). **XP/câu không phụ thuộc kind ở cả hai engine** — kind miễn-trượt nhận XP ngang MCQ, không bao giờ reset combo, và match-pairs/quick-speak luôn tính 1 attempt + 1 correct. Census nội dung thật: tỉ trọng miễn-trượt **Duo unit 28,3% (đúng 1+1+1/phiên) · Duo legendary 22,8% · EN/JA unit ~21,3–21,4% · EN/JA legendary 22,2%**.

## 149. Kiểm chứng vòng 56 — đo lại số sóng 56 (xong 10:07, 09/12/2026)

Chi tiết đầy đủ: `verification-round56.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-073/H168 khớp toàn bộ:** chạy builder thật với 4 cặp tự chọn khác vòng 53 — (77777, 3), (29, 90), (424242, 1), (31337, 12), mỗi cặp 3 lượt: cả 12 lượt đều 10–11 câu, đúng 3 câu miễn-trượt (1+1+1), đường mù 17–19 lần chấm → suy ra đúng khoảng cũ 122–134 s/khoá và 90 khoá ≈ 3,1–3,4 giờ nhịp chậm nhất. Điểm ghi khoá dùng lessonIndex thô, nội dung kẹp về 1 micro-lesson — khớp cơ chế đúc.
- **Bổ sung DT2-073/H169 khớp toàn bộ:** markHanziMastered đúng **2 điểm gọi production** (DuoLessonScreen:491 trong nhánh ok của stroke-mini — chỉ tới qua onComplete của writer; HanziLabScreen:204 trực tiếp trong onComplete); hanziWriterHelper.ts:42/:49 — markStrokeCorrectAfterMisses: false là literal type + giá trị, kèm acceptBackwardsStrokes: false. Nút bỏ qua nét không ghi gì; điểm ghi khác duy nhất là import snapshot nguyên văn — đúng caveat đã ghi trong sổ.
- **Bổ sung DT2-066/H170 khớp:** census độc lập 112 phiên unit topic thật (28 topic × tối đa 4 lessonIndex): **112/112 phiên đúng 1 match-pairs + 1 quick-speak + 1 stroke-mini**; tỉ trọng miễn-trượt 28,0% trên mẫu này so với 28,3% của census đầy đủ 218 phiên — chênh lệch thuần phạm vi mẫu, không phải số đổi. Công thức XP đọc nguyên văn ở Duo :483–484 và Lang :400: không hạng tử kind ở cả hai engine.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 02:38 UTC 09/12), cây repo vẫn v11 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 150. Vòng giả định thứ năm mươi bốn H171–H173 (xong 10:08, 09/12/2026) — LÀN SÓNG 57 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round54.md` (script đo: `h54-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-080, DT2-073, DT2-067; không sinh số mới.

- **H171 (loại câu miễn-trượt và bộ não thích ứng) — ỦNG HỘ:** cả hai kind đều nạp vào não **độc quyền ok=true** qua phễu chấm duy nhất (match-pairs: chạm sai chỉ đánh dấu, hoàn thành mới gọi finish(true) đúng 1 lần — Duo:1527/Lang:1079; quick-speak: ASR <70% không có đường finish(false), tự xác nhận = true vô điều kiện). Match-pairs ánh xạ **skill 'read', β = −0,65** (dễ thứ hai toàn bảng). Mô phỏng đúng công thức recordBrainAttempt: θ_read tăng đơn điệu ~+0,055/câu lúc đầu, **+0,50 sau 10 phiên · +0,84 sau 20 phiên** chỉ từ kênh này (chạm +0,75 sau ~18 phiên), không cơ chế trừ lại — đây là kênh thổi θ thứ hai sau kênh nói của DT2-080, ứng viên bổ sung cho DT2-064/DT2-080.
- **H172 (nút bỏ qua của stroke-mini) — ỦNG HỘ:** handler bỏ qua nguyên văn `skippedCount += 1; goNext();` (Duo:1399) — câu bị bỏ qua cho **0 XP/0 attempt/0 ghi não/0 ghi ký tự đã thuộc**; giá duy nhất là qua skippedCount (mẫu số accuracy + mất bonus hoàn hảo). Phiên vẫn hoàn thành và markDuoNodeCompleted ghi khoá **vô điều kiện** ở renderSummary (Duo:595) → mắt xích stroke-mini của đường đúc khoá H168 đứng vững; điểm vá đúng là điều kiện ghi khoá, không phải nút bỏ qua.
- **H173 (sàn accuracy của chơi mù) — ỦNG HỘ:** Monte Carlo trên 84 phiên unit thật × 3.000 lượt (252.000 phiên/mô hình): chơi mù thuần cho **mean accuracy 25,6% · max 61% · P(≥90%) = 0/252.000**; biến thể retry đọc feedback: mean 41,2% · max 65% · vẫn 0 lượt chạm cổng. Cổng highAcc ≥90 phía ZH chặn được đường mù thật — bất đối xứng hai engine nằm ở điểm ghi credit phía Lang (H142), không ở công thức accuracy.

## 151. Kiểm chứng vòng 57 — đo lại số sóng 57 (xong 10:10, 09/12/2026)

Chi tiết đầy đủ: `verification-round57.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi.** Một lệch thống kê mô tả trong bổ sung DT2-067 đã được ghi chú đính chính khi hợp nhất (P chạm cổng vẫn 0 ở cả hai lần chạy, kết luận nguyên vẹn).

- **Bổ sung DT2-080/H171 khớp toàn bộ:** Duo:1527 và Lang:1079 đều nguyên văn finish(true) đúng 1 lần cho match-pairs (sai cặp chỉ đánh dấu, không qua phễu); cả hai phễu chấm gọi recordBrainAttempt vô điều kiện. Bảng β tại yubaoBrain.ts:34: match-pairs → skill 'read', β = −0,65. Chạy lại mô phỏng cho θ_read **0,5024 sau 10 phiên · 0,8424 sau 20 · 18 phiên tới +0,75** — khớp từng số.
- **Bổ sung DT2-073/H172 khớp toàn bộ:** handler bỏ qua tại Duo:1399–1401 nguyên văn `skippedCount += 1; goNext();`; markDuoNodeCompleted tại :595 không điều kiện về attempt/bỏ qua.
- **Bổ sung DT2-067/H173 khớp về cổng và kết luận:** Duo:639 nguyên văn `highAcc: acc >= 90 ? 1 : 0`; script Monte Carlo tồn tại và chạy được. Sắc thái duy nhất: chạy lại trên cây hiện tại cho mean 25,8%/max 70% (mù) và 41,4%/max 70% (biến thể B) so với sổ ghi 25,6%/61% và 41,2%/65% — nhưng **P(≥90) = 0/252.000 ở cả hai mô hình**, kết luận "cổng chặn đường mù" đứng vững; chỉ là thống kê mô tả lệch nhẹ, không số hiệu lực nào đổi.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 152. Vòng giả định thứ năm mươi lăm H174–H176 (xong 10:13, 09/12/2026) — LÀN SÓNG 58 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round55.md` (script đo: `h55-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-064 và DT2-066; không sinh số mới.

- **H174 (quỹ đạo band của người chơi mù) — ỦNG HỘ, quỹ đạo = "chìm về support và ở yên":** Monte Carlo 3.000 người mù × 20 phiên, sao nguyên văn công thức não. Duo mù thuần: support 100% ở phiên 1–3, từ phiên ~10 đứng yên ở **~91–94% support / ~6–9% optimal / 0% challenge** (0/3.000 người ở mọi mốc); avg θ chìm −0,26 → −0,60 rồi phẳng. θ_speak leo đơn điệu +0,21 → **+1,74** nhưng không cứu nổi avg (listen −2,01 · write −1,35 kéo xuống; θ_read âm ròng −0,71 vì MCQ read sai gốc+retry áp đảo match-pairs). Biến thể retry-đọc-feedback chỉ dời điểm dừng lên ~33% support / 67% optimal, challenge vẫn 0%. Phía Lang: phiên **abort 99,7–100%** vì cổng 5 Tim (chỉ ~7,2 attempt được chấm/phiên, hai kind miễn-trượt cuối queue gần như không bao giờ được chấm → θ_speak chỉ +0,17 sau 20 phiên; chỉ θ_listen chìm −1,93; support 59% → 84%).
- **H175 (bảng kind phía Lang) — ỦNG HỘ, một bảng chung:** QUESTION_DIFFICULTY_BETA khai báo duy nhất ở yubaoBrain.ts:32–49, cả hai màn import recordBrainAttempt từ cùng module → match-pairs = **read/−0,65** và quick-speak = **speak/1,05** ở cả hai engine, không có bảng Lang riêng. Chênh lệch thật nằm ngoài bảng: kind rơi về mặc định {read, β=0} khác tên theo engine (Lang meaning-to-target 1,0% số câu · Duo meaning-to-hanzi 0,9%) và **speedBonus chỉ tồn tại phía Lang** (Duo không truyền responseMs ở :461, Lang truyền thật ở :381 → delta lớn hơn tối đa 15% khi đúng-nhanh).
- **H176 (cấu trúc phiên unit Lang) — ỦNG HỘ, chốt tử số/mẫu số:** census toàn bộ 519 phiên unit Lang (EN 260 + JA 259, mọi unit × mọi step): phiên 9–11 câu, mean **9,08**, miễn-trượt **đúng 2/phiên ở 519/519 phiên** (1 match-pairs + 1 quick-speak) → **2/9,08 = 22,0%** (số ~21,3–21,4% của vòng 53 là chênh phạm vi mẫu số ~0,6–0,7 điểm %, cấu trúc đồng nhất; startingLevel=3 cho 22,2%). Khuôn Lang 9 kind gần cố định (listen-meaning ×2 + 7 kind ×1). Đặt cạnh Duo: 218 phiên, mean **10,61** câu, đúng 3 miễn-trượt/phiên (thêm stroke-mini) → **28,3%** — khớp census vòng 53/56.

## 153. Kiểm chứng vòng 58 — đo lại số sóng 58 (xong 10:16, 09/12/2026)

Chi tiết đầy đủ: `verification-round58.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-064/H175 khớp toàn bộ:** QUESTION_DIFFICULTY_BETA khai báo đúng 1 chỗ tại yubaoBrain.ts:32, bảng chạy :32–49 (16 mục); match-pairs = read/−0,65 (:34), quick-speak = speak/1,05 (:48). DuoLessonScreen:461 gọi recordBrainAttempt chỉ với {lang, questionKind, ok, isHardVariant} — **không responseMs** (grep toàn src: responseMs chỉ xuất hiện ở định nghĩa yubaoBrain và đúng 1 điểm gọi phía Lang). LangLessonScreen:381 truyền thật responseMs: Date.now() - qStartedAt (:385); speedBonus ×1,15 tại yubaoBrain:168 khi đúng và <4.500 ms.
- **Bổ sung DT2-066/H176 khớp toàn bộ (chạy builder độc lập, harness tự viết tại v58-work/):** 519 phiên (EN 260 + JA 259), mean **9,0790 câu/phiên** (cũ 9,08), đúng **2 câu miễn-trượt (1 match-pairs + 1 quick-speak) ở 519/519 phiên**, tổng **1.038/4.712 = 22,03%** (cũ 22,0%); biến thể startingLevel=3: mean 9,0000 · 22,22% — khớp cả số phụ. meaning-to-target = 48 câu (1,0%) khớp khẳng định liên đới H175.
- **Bổ sung DT2-064/H174 khớp cơ chế:** LangLessonScreen:103 `maxHearts = isLegendary ? 3 : 5` (unit = 5 Tim); trừ 1 Tim mỗi câu sai tại :409; khi hearts <= 0 render() tại :612 thay thân màn bằng màn chặn "Hết Tim rồi!" — queue còn lại không được chấm; done = true chỉ đặt khi hết queue (goNext :440) và renderSummary ghi hoàn thành chỉ chạy khi done → thoát qua màn chặn = abort, không ghi hoàn thành, đúng giả định mô phỏng của H174.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút). Bẫy đếm đã xử lý: dòng mức độ của DT2-013/DT2-016 nhắc chữ "P0" trong câu giải thích nhưng mức gán thật là P1 — đếm thô sẽ ra 3 P0 giả.

## 154. Vòng giả định thứ năm mươi sáu H177–H179 (xong 10:17, 09/12/2026) — LÀN SÓNG 59 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round56.md` (script đo: `h56-work/`). Kết quả: **H177 BÁC dạng mạnh (ủng hộ một phần hẹp) · H178 ỦNG HỘ có điều kiện · H179 BÁC vế "còn kind khác", ỦNG HỘ vế tỉ trọng.** Đã bổ sung vào DT2-062, DT2-080, DT2-064; không sinh số mới.

- **H177 (bản đồ cổng Tim) — BÁC dạng mạnh, ủng hộ một phần hẹp:** Tim không phải tài nguyên bền (0 kho lưu, biến cục bộ màn bài, mở phiên là đầy, router/lộ trình 0 cổng vào). Cổng cứng thật sự chỉ tồn tại ở **3 mode engine Lang** (unit/legendary/mistakes EN/JA: trừ Tim tại Lang:409 + màn chặn thay toàn thân tại :612, thoát bằng 50 Ngọc/recover/về). Phía ZH: unit/legendary/mistakes/components đều trừ Tim nhưng **không bao giờ chặn** — chỉ banner nội tuyến (Duo:524–525, :1319) và nút "Hồi ngay" nạp đầy **miễn phí không spendGems** (Duo:1496–1501, vốn là DT2-061). Placement + recover-heart miễn trừ tường minh cả hai engine. **12 màn ngoài bài học** (foundation, mock, match ×2, radio ×2, stories ×2, labs ×3, review) trả XP/Ngọc với **0 tham chiếu Tim** — hit "heart" duy nhất ở Match là tên class CSS của pill đồng hồ.
- **H178 (speedBonus phía Lang đo thật) — ỦNG HỘ có điều kiện:** chạy lại H108 nguyên văn khớp (A 13/16/26/39 · C 12/14/22/34). Chuỗi Lang với khuôn phiên thật (9,08 câu, quick-speak là câu cuối ở 519/519 phiên, othersBefore=8): đường tự xác nhận (bonus=1) cho **13/16/26/39 — bằng hệt Duo**; đường ASR-nhanh (bonus 1.15 mọi câu) cho **12/14/22/34 — đúng bộ lý thuyết H108-C**. Khuôn phiên khác nhau không đổi kết quả vì pha K chỉ phụ thuộc attempts tổng (attempt nói #1 luôn K=0,28, từ #2 K=0,16). Kết luận: bộ 12/14/22/34 là trần của đường ASR-nhanh, không phải số điển hình; bất đối xứng responseMs không tạo chênh lệch trên đường tự xác nhận.
- **H179 (census kind rơi mặc định β) — BÁC vế "còn kind khác", ỦNG HỘ vế tỉ trọng:** census kind toàn mode (8.029 câu): Duo 13 kind/3.003 câu, Lang 9 kind/5.026 câu; toàn app **18 kind phân biệt, 16/16 khoá bảng β đều được dùng**, kind rơi mặc định vẫn đúng **2** — meaning-to-hanzi (chỉ unit ZH) và meaning-to-target (chỉ unit Lang), mọi mode khác 0 kind vắng bảng. Tỉ trọng attempt thật: **0,94% (ZH) · 1,08% (EN/JA)** theo attempt kỳ vọng mô hình mù — cùng bậc số theo câu của H175, không lớn hơn.

## 155. Kiểm chứng vòng 59 — đo lại số sóng 59 (xong 10:20, 09/12/2026)

Chi tiết đầy đủ: `verification-round59.md` (harness độc lập tại `v59-work/`). **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-062/H177 khớp toàn bộ:** grep "heart" trên 12 file màn ngoài bài học — 10 file 0 hit; hai file Match mỗi file đúng 1 hit là class CSS `yw-hearts-pill` trên pill **đồng hồ đếm ngược** (⏱ timeLeft), không phải cơ chế Tim. Cổng Lang đúng từng dòng: trừ Tim tại LangLessonScreen.ts:409 (miễn trừ placement/recover-heart), màn chặn "Hết Tim rồi!" tại :612.
- **Bổ sung DT2-080/H178 khớp, mạnh hơn khẳng định gốc:** harness độc lập chạy builder thật — **519/519** phiên unit Lang có đúng 1 quick-speak và nó là câu **cuối**; mẫu 20 phiên theo yêu cầu: 20/20 ở vị trí cuối.
- **Bổ sung DT2-064/H179 khớp:** Duo 13 kind · Lang 9 kind · 4 kind chung → **18 kind phân biệt** toàn app; bảng β đúng 16 khoá và **16/16 được dùng**; kind vắng bảng đúng 2 (meaning-to-hanzi ×20 chỉ Duo · meaning-to-target ×48 chỉ Lang) — khớp từng số. Chênh vi mô duy nhất: tổng câu census lượt này 8.031 vs 8.029 của H179 (lệch 2 câu Duo do builder ngẫu nhiên) — không chạm khẳng định nào.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 156. Vòng giả định thứ năm mươi bảy H180–H182 (xong 10:25, 09/12/2026) — LÀN SÓNG 60 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round57.md` (script đo: `h57-work/` — Monte Carlo 200k lượt + census builder qua vitest). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-066 và DT2-073; không sinh số mới. Một đính chính mô hình cũ (H144) nằm trong H180.

- **H180 (trần tổng hợp không-cổng) — ỦNG HỘ:** trần xoay vòng 12 màn ≈ **1.230 Ngọc/giờ** (chu kỳ 112 Ngọc / 327 giây, mỗi màn 1 lần trả, Review = 20 thẻ). Đóng góp lớn nhất trong chu kỳ: **Review — 30/112 Ngọc (27%)**. Theo tỉ lệ đơn độc: Radio Lang ~3.000/h > Stories Lang ~2.700 > Radio ZH ~2.640 > Review ~2.160 > Match ZH ~2.000. Xoay vòng thực ra là chiến lược pha loãng — trần thật của cụm nằm ở cắm trại màn nhanh nhất. **Đính chính mô hình H144:** Match ZH có nút "Kết thúc" ngay trong HUD ván (data-mm-stop) → ván mù chỉ ~9 giây, không phải chờ 60 giây (~2.000 Ngọc/h đơn độc thay vì ~300).
- **H181 (mode mistakes phía Lang dưới cổng Tim) — ỦNG HỘ, bị cổng cắn yếu hơn unit một bậc:** phiên = mistakes.slice(0, 6), 100% MCQ listen-meaning (0 kind miễn-trượt). P(abort) mù thuần theo cỡ bank k: **0% (k≤2) · 23,7% (k=3) · 57,9% (k=4) · 80,7% (k=5) · 91,9% (k=6)** so với unit 99,7%; biến thể đọc feedback: 53,3% ở k=6, ~16 Ngọc/lượt xong (~1.120 Ngọc/h quy giờ) — nhưng kênh **tự cạn**: mỗi lần chấm đúng xoá hẳn 1 mục khỏi bank (resolveLangMistake), bank 60 chỉ đủ ~10–12 lượt là hết, nạp lại phải sai trong bài unit (nơi mù abort 99,7%).
- **H182 (mode components phía ZH) — ỦNG HỘ, đồng nhất tuyệt đối:** đúng 7 câu ở 28/28 topic = 3 radical-build + 2 listen-hanzi + 2 stroke-mini, nội dung 100% từ của chính topic. **Seed tất định theo topic** (topicId×131+17, không yếu tố thời gian) → phiên y hệt mọi lần vào: mù ~6 Ngọc/lượt (~900/h), thuộc đáp án từ lượt 2 → **65 XP → 16 Ngọc/lượt ≈ 2.900–3.800 Ngọc/h**. Credit: ghi khoá `${track}:t${topicId}:comp` vô điều kiện + lessons:1 — và khoá :comp nằm cùng danh sách mà Yubao Score đếm độ dài (28 topic = tối đa 28 khoá, ~31% mẫu số 90 của thành phần bước học).

## 157. Kiểm chứng vòng 60 — đo lại số sóng 60 (xong 10:28, 09/12/2026)

Chi tiết đầy đủ: `verification-round60.md` (harness độc lập tại `v60-work/`). **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-066/H180 khớp:** grep toàn src đúng 2 hit — MatchMadnessScreen.ts:354 nút `<button … data-mm-stop>Kết thúc</button>` trong HUD ván và :416 listener gọi finishGame(); đường dừng đi qua finishGame chung — sàn max(10, …) tại :148 → recordStudyActivity tại :158, không nhánh trả thấp hơn. (Số ~9 giây/~2.000 Ngọc-giờ vẫn là ước lượng mô hình nhịp chạm như vòng 57 đã ghi.)
- **Bổ sung DT2-066/H181 khớp từng dòng:** LangLessonScreen.ts:176 nguyên văn `lp.mistakes.slice(0, 6)`, thân map gán cứng kind listen-meaning 100%; resolveLangMistake tại langProgressStore.ts:149–153 là filter xoá hẳn, điểm gọi chấm đúng tại LangLessonScreen.ts:404; trần bank slice(0, 60) tại :145. (Bảng P(abort) là Monte Carlo của vòng 57 — vòng này kiểm tiền đề code, tất cả nguyên vẹn.)
- **Bổ sung DT2-066/DT2-073/H182 khớp toàn bộ, census độc lập:** seed tại duoSessionGenerator.ts:1453 nguyên văn `params.seed ?? (topicId * 131 + 17)`; điểm gọi production không truyền seed. Census tự chạy: **28 topic × đúng 7 câu** (lenHist {7:28}), tổng kind **radical-build 84 · listen-hanzi 56 · stroke-mini 56**; hai lần chạy cho JSON giống hệt ở 28/28 topic và gọi không-seed ≡ seed tường minh ×131+17 ở 28/28. Khoá :comp ghi vô điều kiện tại DuoLessonScreen.ts:614 vào cùng kho DUO_NODES_BASE; Score ZH đếm getDuoCompletedNodeKeys().length với targetSteps: 90 tại yubaoScore.ts:160–161.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12), repo vẫn v11 — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 158. Vòng giả định thứ năm mươi tám H183–H185 (xong 10:30, 09/12/2026) — LÀN SÓNG 61 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round58.md` (script đo: `h58-work/`). Kết quả: **3/3 ĐƯỢC ỦNG HỘ (H185 mạnh hơn phát biểu gốc).** Đã bổ sung vào DT2-073, DT2-066, DT2-068; không sinh số mới.

- **H183 (components của topic bịa) — ỦNG HỘ, đúc được khoá :comp ma:** router (router.ts:178) nhận mọi topicId nguyên, 0 đối chiếu curriculum; DuoLessonScreen rơi stageMeta về stage 1 / stageId theo hàm bậc thang (id ≥ 25 → stage 4), buildComponentSession chỉ dùng topicId làm seed. Chạy builder thật đúng luồng màn hình: cả 5 id bịa (29/100/1000/99999/123456789) đều dựng **phiên components trọn 7 câu** (3 radical-build + 2 listen-hanzi + 2 stroke-mini) từ 6 từ dự phòng stage 4 — đồng nhất topic thật. Hoàn thành ghi markDuoNodeCompleted(`${track}:t${topicId}:comp`) vô điều kiện (Duo:613–614) vào đúng list Score đếm. Vũ trụ ma thêm **họ thứ ba vô hạn** (1 khoá/id/track); trần Score không đổi (76/120) nhưng :comp là **kênh đúc rẻ nhất** (7 câu, 2 câu bỏ qua được). Lưu ý: tiền đề "builder unit có kẹp topicId" vốn đã sai từ H162 — cả hai builder chỉ kẹp nội dung.
- **H184 (đường nút "Kết thúc" của Match ZH) — ỦNG HỘ, nút stop trả đủ sàn:** nút "Kết thúc" (MatchMadnessScreen:416) và đường hết giờ (:196) gọi **cùng một finishGame()** — không nhánh riêng. earnedXp = min(80, max(10, matchedPairs*2 + …)) không chứa biến thời gian → 0 cặp vẫn **10 XP**, Ngọc mặc định **5**, và recordStudyActivity ghi activeDates/streak như ván đủ 60 giây. Mô hình ~2.000 Ngọc/giờ của H180 đứng vững. *Phát hiện phụ (đọc code):* finishGame không có chốt chống vào lại — bấm stop 2+ lần trước khi render tổng kết chạy là trả sàn 2+ lần.
- **H185 (tính lặp lại của Review) — ỦNG HỘ, mạnh hơn phát biểu gốc:** hết thẻ đến hạn vẫn ôn được qua 3 đường (tự chuyển 'all' khi mở màn · tab "Tất cả" · nút "Ôn nhanh toàn bộ"), filterDueCards('all') trả nguyên kho thẻ không đọc due, chấm thẻ chỉ reschedule nên kho không vơi. Trả ở cuối hàng đợi = reviewed × 6 XP. Điểm mạnh hơn giả định: `reviewed` là bộ đếm **tích luỹ của phiên màn hình** — chỉ nút quick-all mới reset; đi đường tab thì lượt thứ k (kho B thẻ) trả ≈ **1,5·k·B Ngọc**, tăng tuyến tính trong cùng một lần mở màn. Chu kỳ/ngày: **không giới hạn trong code**; ràng buộc thật chỉ là cỡ kho (≤8 thẻ/bài học; trần lý thuyết 4.324) và ~2–4 s/thẻ — kho 60 thẻ cho ~1.350–1.800 Ngọc/giờ ngay ở đường trung thực.

## 159. Kiểm chứng vòng 61 — đo lại số sóng 61 (xong 10:32, 09/12/2026)

Chi tiết đầy đủ: `verification-round61.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-073/H183 khớp nguyên văn:** router.ts:178 đúng từng ký tự — `topicId: Number(parts[2]) || 1`, toàn nhánh route duo không đối chiếu curriculum. DuoLessonScreen:614 ghi `${track}:t${topicId}:comp` vô điều kiện (chốt duy nhất là recordedSummary chống ghi trùng trong cùng lần tổng kết); Score đếm đúng list đó tại yubaoScore:160 (getDuoCompletedNodeKeys().length, khoá tại mistakeBank:43).
- **Bổ sung DT2-066/H184 khớp toàn thân hàm:** MatchMadnessScreen chỉ có đúng 2 điểm gọi finishGame — nút stop :416 và timer hết giờ :196. Đọc trọn finishGame (:143–163): hàm gán phase = 'summary' nhưng **không kiểm phase ở đầu** — không cờ chống vào lại; sau 2 await (ensureProgress, recordStudyActivity) mới render nên cửa sổ bấm lần 2 là có thật. Sàn :148 max(10, …) không biến thời gian.
- **Bổ sung DT2-068/H185 khớp:** srsEngine:307 `if (mode === 'all') return cards;` — không đọc due. Trong ReviewScreen, reviewed chỉ được reset tại đúng 1 chỗ: :194 trong handler nút "Ôn nhanh toàn bộ"; cả hai đường tab (đổi ngôn ngữ/đổi filter) và thân rebuildQueue đều không reset; điểm trả tại :92 là reviewed * 6.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 160. Vòng giả định thứ năm mươi chín H186–H188 (xong 10:36, 09/12/2026) — LÀN SÓNG 62 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round59.md` (script đo: `h59-work/`). Kết quả: **H186 ỦNG HỘ Ở DẠNG YẾU · H187 ỦNG HỘ · H188 ỦNG HỘ.** Đã bổ sung vào DT2-066, DT2-068, DT2-073 và đính chính ghi chú phụ của H184 trong DT2-066; không sinh số mới.

- **H186 (khai thác bấm stop nhiều lần) — ỦNG HỘ dạng yếu (điểm mới quan trọng):** finishGame đúng là không có chốt — sao nguyên văn thân hàm + hàm tiền thật cho thấy burst 20 click cùng tick vào được **20 lần**, recordStudyActivity chạy đủ 20 lần. Nhưng **tiền không nhân theo số click**: cả 20 chuỗi đọc cùng số dư trước-put và ghi đè lẫn nhau (đua lost-update trong recordStudyActivity) → burst chỉ trả **1 lần sàn** (Δ5 Ngọc/10 XP). Click *so le* 0,5–1,5 ms thì trả được **đúng 2 lần sàn** (Δ10 Ngọc/20 XP) ở mọi chế độ thử — ghi chú phụ vòng 58 "trả sàn 2+ lần" đúng theo nghĩa đen ở mức 2, nhưng mô hình "N click = N lần sàn" bị bác. Cửa sổ vào-lại ≈4 ms trên fake-indexeddb; double-click kiểu người thật (50–100 ms) chỉ trả 1 lần. Trần thực tế ≈ 2 lần sàn/ván, nhỏ hơn một bậc so với chơi lại ván mới — không đổi mô hình kinh tế Match ZH. (Lưu ý phụ: cùng cơ chế lost-update này cũng có thể nuốt XP/Ngọc hợp lệ khi hai hoạt động trả đồng thời.)
- **H187 (tăng tuyến tính của Review) — ỦNG HỘ, khớp từng đơn vị:** chạy recordStudyActivity thật 90 lượt theo logic reviewed tích luỹ, kho 10 thẻ: delta các lượt 1–6 = **15/30/45/60/75/90**, khớp tuyệt đối 1,5·k·B. Đính chính vế trần: đường trả **không có clamp nào** (`gems: cur.gems + gemsAdd` trần trụi); clamp 50.000 duy nhất nằm ở sanitize phía khôi phục (securityGuard:172, cơ chế DT2-059). Số dư vượt 50.000 ở **lượt 82** (51.095, khớp giải tích 50 + 15·k(k+1)/2), và cứ cộng tiếp không chặn (90 lượt: 61.475) — chỉ bị cắt khi tiến độ đi qua khôi phục sau này.
- **H188 (đường rẻ nhất tới trần 60 điểm) — ỦNG HỘ:** builder thật cho topic 28 + 3 id bịa đều cho phiên :comp đúng 7 câu (3 radical-build + 2 listen-hanzi + 2 stroke-mini), blindGradings = 12 → **92 s/khoá** nhịp chậm nhất · 46 s/khoá nhịp thuộc, so với khoá node 122–134 s / 61–67 s. Vì hai họ cộng chung một danh sách Score đếm, trộn chỉ làm chậm — đường rẻ nhất là 100% :comp: 90 khoá = **138 phút** chậm · 69 phút thuộc. **Trọn gói 76/120 cập nhật: ≈143–148 phút (2,4–2,5 giờ) mù-chậm · ≈72–74 phút nhịp thuộc**, tiết kiệm ~24–30% so với khoảng của H168 (188–211 / 94–105 phút).

## 161. Kiểm chứng vòng 62 — đo lại số sóng 62 (xong 10:38, 09/12/2026)

Chi tiết đầy đủ: `verification-round62.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-066/H186 khớp:** đọc thân recordStudyActivity (srsEngine.ts:188–226) — cur = await ensureProgress() (đọc tươi từ DB mỗi lần, :66–82) → dựng next với gems: cur.gems + gemsAdd → db.put ghi đè toàn bộ. Grep toàn file: 0 hit lock/mutex/semaphore, không cộng nguyên tử — tiền đề lost-update của vòng 59 đứng vững nguyên văn.
- **Bổ sung DT2-068/H187 khớp:** điểm trả ReviewScreen:92 nguyên văn `recordStudyActivity({ xpEarned: reviewed * 6 })`; đường trả không trần trên cho cả Ngọc lẫn XP. Clamp Ngọc duy nhất trong src production là securityGuard.ts:172 — `clampInt(p.gems, 0, 50_000, 50)` — đúng dòng sổ ghi, nằm trong thân sanitize backup (đường khôi phục), không đứng trong đường kiếm Ngọc.
- **Bổ sung DT2-073/H188 khớp:** test độc lập của vòng 62 (h59-work/v62_components_check.test.ts) dùng hai id bịa mới 424242/55555 (khác bộ id vòng 59) + topic thật 28 đối chứng: cả ba đều đúng **7 câu** (3 radical-build + 2 listen-hanzi + 2 stroke-mini), blindGradings = **12** → 92 s/khoá nhịp chậm, khớp chuỗi số H188.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:09 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20, P0 duy nhất là DT2-045; trạng thái 70/11/1 + 1 đã rút).

## 162. Vòng giả định thứ sáu mươi H189–H191 (xong 10:39, 09/12/2026) — LÀN SÓNG 63 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round60.md` (script đo: `h60-work/` — 7/7 test pass, hàm thật trên fake-indexeddb). Kết quả: **H189 ỦNG HỘ · H190 nửa bác nửa ủng hộ · H191 BÁC.** Đã bổ sung vào DT2-077, DT2-066, DT2-073; không sinh số mới.

- **H189 (tính phổ quát của đua lost-update) — ỦNG HỘ, đua là thuộc tính của cả tầng tiền:** census cho thấy toàn bộ điểm ghi bản ghi progress nằm trong srsEngine.ts và đều cùng mẫu `await ensureProgress()` → dựng bản mới → `await db.put` — recordStudyActivity, earnGems, spendGems, buyStreakFreeze, cả increment totalReviews của reviewCard; toàn services **không có transaction bao hay lock nào** cho các mutation này (transaction duy nhất ở authService:257 là put snapshot gộp sẵn). Họ localStorage (mistakeBank, quest claim, brain) là đồng bộ không-await nên nguyên tử trong một tab — khác hẳn một bậc. Mô phỏng: nhóm chứng tuần tự cộng đúng (200 XP/100 Ngọc); hai lượt recordStudyActivity đồng thời **mất trọn một lượt ở 5/5 lần thử** (còn 100 XP/75 Ngọc); earnGems∥earnGems mất một lần nhận (75 thay vì 100); earn25∥spend50 cho số dư **0** thay vì 25 ở mọi thứ tự tuần tự; ba đường đồng thời mất **hai trong ba** (xp=0, gems=75 thay vì 200/125). Ứng viên bổ sung cho DT2-077 — cùng cơ chế nhưng ngay trong một tab/tiến trình, không cần cloud.
- **H190 (hồi kết của Review với kho lớn) — BÁC vế "kho lớn thắng", ỦNG HỘ vế "Review vượt Radio" chỉ với kho nhỏ–vừa:** neo công thức khớp (B=10 → 15/30/45). Tổng Ngọc/giờ ≈ 9.720.000/(B·t²) — **giảm theo ~1/B** vì lượt ngắn làm bộ đếm tích luỹ leo nhanh. B=60: **41.850 / 18.900 / 10.800** Ngọc/giờ (t=2/3/4) — vượt Radio ~3.000/giờ gấp 3,6–14 lần, là trần farm cao nhất đã đo toàn kiểm toán. B=500: 4.500 / **2.250 / 750** — chỉ vượt ở nhịp 2s/thẻ, thua Radio ở nhịp thực tế vì một giờ chỉ chứa 1–2 lượt trọn và lượt dở trả 0.
- **H191 (khoá :comp và bộ đếm rương) — BÁC:** completedInUnit (LearningPathScreen:490) đếm trên mảng node đã dựng, **không lọc theo mẫu khoá nào** — node comp (done từ khoá :comp tại :455–465) nằm trong mảng trước điểm đếm, ngang hàng node story/radio. Hoàn thành components đóng góp 1/2 ngưỡng rương; đường mở rương rẻ nhất là **comp + story** hoặc **comp + radio** — nhận +25 Ngọc với **0 node bài học** hoàn thành, trong khi một node nhóm bài học phải xong toàn bộ micro-lesson mới được tính 1.

## 163. Kiểm chứng vòng 63 — đo lại số sóng 63 (xong 10:41, 09/12/2026)

Chi tiết đầy đủ: `verification-round63.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-077/H189 khớp:** grep `put('progress'` toàn src — mọi điểm ghi đều trong srsEngine.ts (earnGems, spendGems, buyStreakFreeze, recordStudyActivity, reviewCard tăng totalReviews — tất cả cùng mẫu ensureProgress() → put ghi đè, không lock/transaction bao). Grep transaction toàn services chỉ 2 hit: authService.ts:257 — applyBackupLocally put nguyên snapshot backup đã dựng sẵn vào 3 store, đúng như sổ ghi — và db.ts:94 là stub của DB fallback, không phải transaction nghiệp vụ.
- **Bổ sung DT2-073/H191 khớp nguyên văn:** LearningPathScreen.ts:490 — `completedInUnit = nodes.filter((n) => n.done).length`, đếm trên mảng node đã dựng, không lọc mẫu khoá; node comp tại :455–462 lấy `done: doneNodeSet.has(compKey)` với compKey = `${track}:t${t.id}:comp`, và các push node (:456 comp, :471, :481) đều đứng trước điểm đếm :490; chestUnlocked = completedInUnit >= 2 tại :499.
- **Bổ sung DT2-066/H190 khớp:** ReviewScreen.ts:92 nguyên văn `recordStudyActivity({ xpEarned: reviewed * 6 })`; thân recordStudyActivity (srsEngine:202) suy Ngọc gemsAdd = gemsEarned ?? max(5, round(xpAdd/4)) → delta lượt k = 1,5·k·B, khớp neo công thức H187/H190.
- **Live vẫn không đổi:** sw.js vẫn v10 (HTTP 200) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục, 83 mã phân biệt, 0 trùng; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 164. Vòng giả định thứ sáu mươi mốt H192–H194 (xong 10:44, 09/12/2026) — LÀN SÓNG 64 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round61.md` (script đo: `h61-work/`). Kết quả: **H192 ỦNG HỘ (có điều kiện nêu rõ) · H193 ỦNG HỘ (đã lượng hoá) · H194 BÁC.** Đã bổ sung vào DT2-077, DT2-073, DT2-066; không sinh số mới.

- **H192 (đua hai tab) — ỦNG HỘ (có điều kiện nêu rõ):** mô phỏng hai instance module độc lập dùng chung một IndexedDB (fake-indexeddb). Nhóm chứng tuần tự xuyên tab cộng đúng, chứng tỏ hai handle dùng chung DB thật. Biến thể handle lạnh không mất (tạo tác: độ trễ mở kết nối của tab B tuần tự hoá hai chuỗi). Biến thể **handle ấm — đúng trạng thái hai tab cùng mở app: mất trọn một lượt ở 10/10 lần thử** (cả hai tab trả về xp=100/gems=75, số dư cuối 100/75 thay vì 200/100); earnGems∥earnGems mất một lần nhận (75 thay vì 100); earn25∥spend50 cho số dư 0 thay vì 25. Census cơ chế phối hợp tab: **0 hit** cho BroadcastChannel / navigator.locks / sự kiện storage / focus / visibilitychange trên toàn src + workers + sw.js. Hệ quả vá: sửa trong srsEngine chỉ cứu đua trong-tab; đua xuyên tab cần Web Locks — hiện vắng hoàn toàn. Ứng viên bổ sung cho DT2-077.
- **H193 (kinh tế đường rương comp+story) — ỦNG HỘ, lượng hoá xong:** story done = đi hết các bước bằng click (đoạn văn qua tự do, câu hỏi **đáp sai vẫn qua**, ghép cặp vét cạn được; 0 setTimeout, không cổng thời gian) — 28 topic co-ban mỗi truyện 3–4 đoạn + 3–4 câu hỏi ≈ 18–21 click ≈ 10–20 giây. Radio còn rẻ hơn: nút vào nhập vai hiện ngay, **không cần nghe track nào**, 3 lượt roleplay/topic ở 28/28 topic, đáp sai vẫn qua → ≈ 7 click ≈ 5–10 giây. Đường rương rẻ nhất thật sự là **comp + radio**. Rương nhận **đúng một lần cho mỗi (track, topic)** (danh sách claimed nằm trong snapshot cloud, gộp union): **700 Ngọc/track co-ban, trần 2.100 Ngọc nếu đủ 3 track** (cả 3 track đều 28 topic, khoá tách theo track); thời gian ~24–48 phút/track; cộng thu phụ trên đường đi (radio 308 + comp 448) ≈ **1.456 Ngọc** cho lượt đầu qua đường comp+radio.
- **H194 (sàn nhịp thẻ ở Review) — BÁC vế "t=2 là sàn UI ép":** mỗi thẻ Review chỉ bắt buộc **2 hành động** (lật + 1 trong 4 nút chấm, hoặc Space + phím 1–4); lật là render có điều kiện tức thì, **0 setTimeout, 0 animation/transition khoá tương tác** trong ReviewScreen; audio khi lật là fire-and-forget không chặn nút chấm; cổng kỹ thuật duy nhất là cờ ratingBusy trong lúc chờ 2 lần ghi IndexedDB của reviewCard (mili-giây). Sàn code ép ≈ 0; sàn người dùng thật ~0,6–1 giây/thẻ (chuột) hoặc ~0,3–0,5 giây/thẻ (bàn phím). Số của H190 vì thế là cận dưới thận trọng — ở t=1, B=60 cho ≈164.700 Ngọc/giờ theo cùng công thức; kết luận định tính của H190 không đổi.

## 165. Kiểm chứng vòng 64 — đo lại số sóng 64 (xong 10:47, 09/12/2026)

Chi tiết đầy đủ: `verification-round64.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-077/H192 khớp:** grep độc lập toàn cây (src + workers + public/sw.js) — BroadcastChannel = 0 hit, navigator.locks/LockManager = 0, sự kiện storage (kể cả onstorage) = 0, visibilitychange = 0, sự kiện focus = 0 (hit "focus" duy nhất là một từ vựng trong danh sách keyword tại aiTutorService.ts:158, không phải cơ chế sự kiện). Không tồn tại cơ chế phối hợp tab nào.
- **Bổ sung DT2-073/H193 khớp:** parse cả 3 file curriculum — mỗi track đúng **28 topic** (4 stage × 8/8/8/4, id 1–28 phân biệt) ở cả co-ban, bct, nang-cao. Danh sách rương đã nhận nằm trong snapshot cloud thật: DuoCloudSnapshot (mistakeBank.ts:36) có trường claimedChests, export tại :332, merge union (uniqStr) tại :420. Số học phụ khớp: 28 × 25 = 700 Ngọc/track, trần 3 track = 2.100.
- **Bổ sung DT2-066/H194 khớp:** ReviewScreen.ts setTimeout = **0 hit**; cờ ratingBusy đúng vị trí — khai báo :43, guard :83, đặt :84 / xả :96 quanh đúng một await reviewCard(...); audio khi lật là fire-and-forget, điểm trả reviewed * 6 XP ở cuối hàng đợi.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:45 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20; trạng thái 70/11/1 + 1 đã rút).

## 166. Vòng giả định thứ sáu mươi hai H195–H197 (xong 10:47, 09/12/2026) — LÀN SÓNG 65 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round62.md`. Kết quả: **3/3 ĐƯỢC ỦNG HỘ (H197 phạm vi làm rõ).** Đã bổ sung vào DT2-073 và DT2-068; không sinh số mới.

- **H195 (ba track ZH) — ỦNG HỘ toàn bộ:** 3 track ZH là co-ban "Giao Tiếp Chuẩn" · bct "Công Sở BCT" · nang-cao "Nâng Cao"; parse 3 file giáo trình cho **đúng 28 topic/track** (4 stage × 8+8+8+4, id 1–28). Chỉ một màn LearningPathScreen phục vụ cả 3 track với **một đường code rương duy nhất**: completedInUnit đếm node done của topic (đếm tại :490 trước khi đẩy node rương), mở khi >= 2, khoá `${track}:t${id}:chest` tách theo track → 84 khoá, 25 Ngọc/lần qua earnGems tại handler :671, claimedChests nằm trong DuoCloudSnapshot (mistakeBank:332). Trần **700/track × 3 = 2.100 Ngọc của H193 đúng cho cả 3 track**.
- **H196 (rương phía EN/JA) — ỦNG HỘ, cơ chế tương đương nhưng thông số khác hẳn ZH:** LangPathScreen có rương theo **unit**, 25 Ngọc + boost như ZH, nhưng ngưỡng mở là **>= 1** trong đúng 3 mục {nhóm lõi xong toàn bộ · story done · radio done} (LangPathScreen:436; node lab không được đếm) — xong radio *hoặc* truyện một mình là mở. Khoá nhận là số id unit trong claimedChests: number[] của store tách theo ngôn ngữ (yubao-lang-progress-${lang}-v1), gộp union khi merge. EN 16 unit · JA 16 unit → **400 Ngọc/ngôn ngữ** (cả hai 800). Tổng trần rương một-lần toàn app: 2.100 + 400 + 400 = **2.900 Ngọc**.
- **H197 (phạm vi cờ ratingBusy ở Review) — ỦNG HỘ với phạm vi làm rõ:** ratingBusy chỉ xuất hiện ở 4 chỗ (khai báo/guard/đặt/xoá) và **chỉ chặn vào lại rateCurrent** — khoá cả 4 nút chấm lẫn phím 1–4 trong toàn cửa sổ ghi (reviewCard = 2 put IDB tại srsEngine:299/301, thẻ cuối thêm recordStudyActivity); guard đặt đồng bộ trước await nên double-click cùng tick cũng bị bắt. Cú chấm rơi vào cửa sổ **bị nuốt lặng** (không đệm/không phản hồi) nhưng chỉ nhắm vào cùng thẻ đang bay nên không mất lượt của thẻ khác; **hàng đợi không tiến khi busy** (idx += 1 chỉ ở cuối hàm). Cờ **không** chặn nghe lại (phím R/nút nghe) và **không** chặn tab bộ lọc — phát hiện phụ: bấm đổi bộ lọc giữa cửa sổ busy làm rebuildQueue dưới chân rateCurrent đang bay, khiến thẻ đầu của hàng đợi mới bị idx += 1 bỏ qua lặng (đua hẹp, hậu quả nhẹ; ghi nhận cho họ DT2-068/DT2-077, chưa tự cấp số).

## 167. Kiểm chứng vòng 65 — đo lại số sóng 65 (xong 10:49, 09/12/2026)

Chi tiết đầy đủ: `verification-round65.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-073/H195 khớp nguyên văn:** LearningPathScreen.ts:491 khoá rương đúng dạng `${track}:t${t.id}:chest`; điểm đếm completedInUnit tại :490 đứng trước khi node rương được đẩy vào mảng; điều kiện mở tại :499 là `completedInUnit >= 2 && !chestClaimed`; handler nhận tại :671 gọi earnGems(25) (sau markPathChestClaimed + activateXpBoost).
- **Bổ sung DT2-073/H196 khớp nguyên văn:** LangPathScreen.ts:436 — tổng (coreGroupDone + story + radio) >= 1, đúng 3 mục, node lab u{id}:lab có trong mảng node nhưng không nằm trong tổng. Đếm từ dữ liệu khoá học: ENGLISH_UNITS = **16 unit (id 1–16)**, JAPANESE_UNITS = **16 unit (id 1–16)** → 400 Ngọc/ngôn ngữ giữ nguyên; handler Lang cũng earnGems(25) + boost.
- **Bổ sung DT2-068/H197 khớp:** ratingBusy trong ReviewScreen đúng **4 hit** — khai báo :43, guard :83, đặt :84, xoá :96 — không hit thứ 5.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:45 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 tiêu đề liên tục; hiệu lực 82 = 1/17/44/20, P0 duy nhất là DT2-045; trạng thái 70/11/1 + 1 đã rút).

## 168. Vòng giả định thứ sáu mươi ba H198–H200 (xong 10:53, 09/12/2026) — LÀN SÓNG 66 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round63.md` (script đo: `h63-work/` — 11/11 test pass, hàm thật trên fake-indexeddb). Kết quả: **3/3 ĐƯỢC ỦNG HỘ (H198 mạnh hơn gốc).** Đã bổ sung vào DT2-068 và DT2-073; không sinh số mới.

- **H198 (đua đổi bộ lọc ở Review tái hiện) — ỦNG HỘ, mạnh hơn phát biểu:** dựng bản sao máy trạng thái trung thực của ReviewScreen chạy trên reviewCard thật (2 lần ghi IDB). Đổi tab lọc EN trong lúc chấm z1 đang bay (ratingBusy=true tại thời điểm đổi): renderLog [z1, z1, e1, e2] — e1 chỉ hiện thoáng qua rồi bị idx += 1 của hàm đang bay nhảy qua; e1.reps=0 (chưa từng chấm), z1.reps=1, totalReviews=1. Biến thể queue mới 1 thẻ: payout "ôn xong" nổ sớm (xp=6, gems 50→55) dù thẻ đó chưa từng được chấm; queue rỗng cũng nổ. ratingBusy chỉ chặn rateCurrent, không chặn tab lọc/rebuildQueue.
- **H199 (đường rương radio-đơn-độc phía Lang) — ỦNG HỘ, đã lượng hoá:** census khoá thật — EN 16 unit (unit 1 = 2 lượt roleplay, còn lại 1 lượt) = 50 click tối thiểu; JA 16 unit × 1 lượt = 48 click. Nút "Vào Nhập vai" hiện vô điều kiện (không cần nghe track nào), đáp sai vẫn qua lượt, markLangStepDone 0 tiền điều kiện, router/thư viện 0 cổng cho unit chưa học → **~2–5 phút/ngôn ngữ cho 400 Ngọc rương**, cộng phụ thu radio 160 → ≈560 Ngọc/ngôn ngữ lượt đầu.
- **H200 (đua nhận rương) — ỦNG HỘ:** cả hai handler nhận rương (ZH :671, Lang :661) đều **không kiểm đã-nhận lúc bấm** — chỉ dựa trạng thái nút lúc render. Mô phỏng đúng trình tự handler bằng hàm thật: nhận tuần tự 2 lần (mô hình tab thứ hai giữ nút render cũ) → **gems 100, trả 2 lần cho 1 rương** ở cả ZH lẫn Lang, trong khi danh sách đã-nhận vẫn dedupe đúng 1 khoá. Biến thể 2 lần đồng thời cho 75 — lần thứ hai bị đua lost-update của H189 nuốt, là lá chắn tình cờ chứ không phải cổng.

## 169. Kiểm chứng vòng 66 — đo lại số sóng 66 (xong 10:55, 09/12/2026)

Chi tiết đầy đủ: `verification-round66.md`. **Kết quả: 5/5 nhóm khẳng định KHỚP — 0 con số hiệu lực thay đổi, live không đổi, 0 mục sổ cần sửa.**

- **Bổ sung DT2-068/H198 khớp toàn bộ:** ratingBusy chỉ có 4 chỗ trong ReviewScreen (khai báo :43, guard duy nhất ở rateCurrent :83, đặt :84, xả :96). Cả hai handler tab — tab ngôn ngữ (:158–165) và tab bộ lọc (:166–173) — đều gọi rebuildQueue + render() mà **không kiểm ratingBusy**; rebuildQueue reset idx = 0 không guard; điều kiện payout ở rateCurrent (:92) đọc queue hiện hành sau await nên cơ chế nhảy thẻ + nổ payout sớm đúng như H198 mô tả.
- **Bổ sung DT2-073/H200 khớp nguyên văn:** đọc trọn hai handler — ZH (LearningPathScreen:671–681) và Lang (LangPathScreen:661–671) đều chỉ mark…Claimed → activateXpBoost → earnGems(25), **không kiểm claimed-set nào trước earnGems**. Cổng duy nhất là tầng render (nút disabled theo chestUnlocked tính lúc render) — nút render cũ ở tab thứ hai vẫn bấm được, đúng tiền đề mô phỏng trả 2 lần.
- **Bổ sung DT2-073/H199 khớp toàn bộ:** nút "Vào Nhập vai" (LangRadioScreen:188) render vô điều kiện trong mode radio, bấm là vào roleplay ngay, không điều kiện nghe track; đáp sai vẫn hiện nút qua lượt và handler next không đọc đúng/sai; markLangStepDone (:125) chỉ có chốt chống ghi trùng trong phiên, 0 tiền điều kiện điểm số.
- **Live vẫn không đổi:** sw.js vẫn v10 (crawl 03:45 UTC 09/12) — cửa sổ chặn deploy của DT2-045 giữ nguyên.
- Số đếm sổ khớp ở mọi con số (83 khối mục liên tục; hiệu lực 82 = 1/17/44/20, P0 duy nhất là DT2-045; trạng thái 70/11/1 + 1 đã rút).

## 170. Vòng giả định thứ sáu mươi bốn H201–H203 (xong 10:56, 09/12/2026) — LÀN SÓNG 67 HOÀN TẤT

Chi tiết đầy đủ: `hypothesis-round64.md` (script mô phỏng: `h64-work/` — 13/13 assert PASS). Kết quả: **3/3 ĐƯỢC ỦNG HỘ.** Đã bổ sung vào DT2-068 và DT2-073; không sinh số mới.

- **H201 (census handler kiểu-nhận-thưởng) — ỦNG HỘ:** census 7 bề mặt nhận/trả — chỉ 3 có kiểm lúc bấm. **Không kiểm:** nhận rương ZH (LearningPathScreen:671 — markPathChestClaimed trả string[] bị bỏ qua, trả tiền vô điều kiện) và rương Lang (LangPathScreen:661 — cùng khuôn, trả void); bảo vệ duy nhất là disabled lúc render → bề mặt nhận-trùng còn lại đúng là render cũ/tab thứ hai (H200) cho rương, và quest qua thiết bị thứ hai (handler check-and-set đồng bộ tại AppShell:391 qua markDailyQuestClaimed langProgressStore:344 là đúng, nhưng claimedIds không vào cloud — DT2-069). **Có kiểm:** mua freeze (dịch vụ srsEngine:151 kiểm cả trần 2 lẫn số dư, nạp tươi lúc bấm) và hồi Tim Lang (spendGems srsEngine:135 kiểm số dư tươi; handler chỉ nạp khi res.ok). Hồi Tim ZH không có khoản trả (DT2-061). Boost trộn: Duo có guard getXpBoostRemainingSec() === 0 ở cả 2 điểm, Lang không guard ở cả 2 điểm (neo lại 15′), rương piggyback vô điều kiện, quest mastery có cổng gián tiếp 1 lần/ngày. Mẫu vá chuẩn (kiểm lúc bấm) đã tồn tại sẵn trong cùng codebase.
- **H202 (census điểm gọi rebuildQueue ở Review) — ỦNG HỘ:** rebuildQueue có đúng 4 caller (grep toàn src, không caller sự kiện store): mount :60 và quick-all :195 **không** gây được (quick-all là caller duy nhất reset reviewed = 0, và không bấm được giữa lượt chấm); tab ngôn ngữ :162 và tab lọc :169 **gây được cả hai đường** — đường đua của H198 (mô phỏng lại: queue mới dài 1 và queue rỗng đều nổ payout 6 XP) và **đường không-đua mới**: chấm hết queue 3 thẻ (payout 18 XP) → bấm tab thay vì quick-all (reviewed giữ nguyên 3) → chấm hết queue 2 thẻ → payout #2 = **30 XP tích luỹ**, tổng 48 XP/13 Ngọc cho 5 thẻ (trung thực 30 XP/8 Ngọc). Gốc: payout đọc queue/idx sau-rebuild và trả tổng tích luỹ phiên màn hình.
- **H203 (roleplay radio Lang và bộ não) — ỦNG HỘ:** roleplay radio câm hoàn toàn với bộ não — census recordBrainAttempt toàn src chỉ có 2 điểm gọi (DuoLessonScreen:461, LangLessonScreen:381); handler đáp roleplay (LangRadioScreen:276–291) chỉ chạm biến closure rpScore/rpAns, đáp sai vẫn qua, 0 ghi bền. **Chuỗi radio → rương khép kín tuyệt đối:** ghi u${unit.id}:radio (LangRadioScreen:125) → markLangStepDone push vào completedSteps (langProgressStore:83) → LangPathScreen đọc đúng chuỗi đó cho node done (:428) và số hạng radio của công thức rương >= 1 (:436).
