# KHỐI ÂM THANH — DÁN CHO TAB 3 (độc lập, chạy ngay, không chờ Khối A)

Bối cảnh đã đo (chi tiết trong docs/audit/SO-LOI-DOT-2.md + BAO-CAO-TONG-HOP.md + pilot-package.md):
- Kho hiện tại 8.463 file mp3, toàn vẹn 100%. Giọng ZH là XiaoxiaoNeural nhưng qua kênh Edge TTS KHÔNG chính thức (không quyền thương mại, từng gãy vì đổi token).
- Phủ manifest: EN trúng 12,7% text, JA 23,0%; câu ví dụ EN/JA gần như 0 file → app rơi xuống giọng máy thiết bị trong khi giao diện ghi "phát âm bản xứ" (DT2-051).
- 15 file hội thoại đọc ký tự "___" thành tiếng "下划线" (DT2-013). 18,4% câu ZH đọc nhanh >4 âm tiết/giây. 66 file mồ côi + 16 mục manifest thừa (DT2-039/040).

NGUYÊN TẮC: không xoá/thay file cũ trước khi file mới qua cổng kiểm; không dùng kênh không chính thức cho bản phát hành; ngân sách 0 đồng — chỉ free tier chính thức.

VIỆC LÀM NGAY (không cần tài khoản):
1. DT2-051: sửa toàn bộ nhãn "phát âm bản xứ" thành nhãn đúng nguồn giọng theo độ phủ thật.
2. DT2-039/040: dọn 66 file mồ côi + 16 mục manifest thừa; thêm test CI đối chiếu manifest ↔ file ↔ tham chiếu (mồ côi mới = đỏ CI).
3. DT2-013: sinh lại 15 file đọc "___" (thay bằng khoảng lặng/giọng dẫn đúng kịch bản điền khuyết).
4. Dựng cổng kiểm 5 lớp cho file audio mới: đúng text gốc · đúng thanh điệu (đo F0, không tin ASR) · tốc độ ≤4 âm tiết/giây (câu ZH ≥11 âm tiết bắt buộc có bản chậm 0,75–0,8×) · không ký tự lạ bị đọc thành tiếng · đủ biến thể thường/chậm. File không qua cổng = không vào kho.

VIỆC CHỜ TÀI KHOẢN FREE TIER (user đăng ký theo checklist 14 bước trong pilot-package.md, Gaia giữ):
5. Thí điểm 200 file theo pilot-package.md: ZH trên Azure F0 (Xiaoxiao chính thức + SSML ép pinyin), chấm A/B theo phiếu đã định; đạt mới đi tiếp.
6. Sinh lại toàn bộ ZH trên Azure F0 (đủ biến thể ~75,5 nghìn ký tự tính tiền — gọn trong quota tháng); EN/JA sinh trên Google Neural2 free tier tháng kế.
7. Thay kho theo đợt, mỗi đợt qua cổng kiểm 5 lớp + đối chiếu manifest; báo Gaia nghiệm thu từng đợt.

KHÔNG thuộc khối này: mic thu giọng người học (recorder.ts) — đó là Khối B.
