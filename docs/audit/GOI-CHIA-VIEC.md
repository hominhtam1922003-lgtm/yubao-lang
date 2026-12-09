# GÓI CHIA VIỆC THI CÔNG YUBAO LANG — 5 KHỐI DÁN CHO 5 TAB ANTI

Nguồn sự thật: BANG-TRANG-THAI.md (nằm trong repo, đồng bộ bằng commit). Luật chung cho mọi tab: kéo bản mới nhất trước khi làm · nhận mã thì sửa trạng thái + đẩy ngay · một mã một chủ · sửa xong kèm test tự động cho đúng mã đó · đẩy code + lật CHỜ NGHIỆM THU trong cùng lượt · Gaia kiểm lại đạt mới ĐÃ ĐÓNG · không deploy khi DT2-045 chưa đóng.

## KHỐI K — TAB KIỂM VÀO/RA (làm trước tiên)
1. DT2-045 (P0): đưa bước đổi tên 1.495 file nét về dạng <ký tự>.json vào trong cây repo/build; thêm test nạp thật file nét; chặn deploy cho tới khi test đạt.
2. DT2-054: sửa chiến lược cache /strokes/ + /audio/ (đổi tên AUDIO_CACHE cùng đợt DT2-045).
3. DT2-053: đối chiếu firestore.rules đã deploy với code (doc backup_v3); sửa lệch rules/code + sửa tầng gọi nuốt lỗi sync, map mã lỗi Firestore.
4. DT2-046 + DT2-052: bổ 48 ký tự nét track + 37 dạng bộ thủ; chốt quy ước số nét hanzi-writer-data.
Xong khối này mới mở cổng deploy.

## KHỐI A — TAB ENGINE/DỮ LIỆU (làm song song khối K)
Đợt 1 (nền, mở khoá cho mọi cụm sau):
1. Đồ thị tiên quyết + taught_set: đáp án nhiễu chỉ bốc từ đã dạy (YL-001, YL-002, YL-003); validator CI leakage = 0.
2. Ngân hàng lỗi gắn thẻ chẩn đoán từng đáp án nhiễu (YL-004 + đặc tả tab N); sai "chưa dạy" không tính lỗi người học.
Đợt 2 (tiền/tiến độ): DT2-056, DT2-057, DT2-058, DT2-059, DT2-064, DT2-066, DT2-067, DT2-068, DT2-069, DT2-070, DT2-071, DT2-073, DT2-074, DT2-075, DT2-076, DT2-077, DT2-078, DT2-079, DT2-080 — nguyên tắc: handler trả thưởng kiểm trạng thái lúc bấm; ghi tiến độ có khoá chống đua (Web Locks cho xuyên tab); store khoá theo uid; mốc thời gian server cho streak/quest/boost.

## KHỐI B — TAB MÀN HÌNH/CỬA VÀO (làm song song)
1. Cửa vào: bỏ tường đăng nhập + onboarding 7 màn; học khách ngay, vào bài đầu < 60 giây; xin tài khoản sau.
2. Mic iOS (recorder.ts): AudioWorklet đường chính + kiểm lặng sớm 300–500ms tự chuyển đường + xử lý trạng thái interrupted + level meter; nghiệm thu iPhone thật iOS 16 và 17/18, tab Safari + standalone.
3. DT2-049 (DB rơi RAM phải có cờ/banner/log + storage.persist), DT2-055, DT2-060, DT2-061, DT2-062, DT2-063, DT2-065, DT2-081, DT2-082, DT2-083.

## KHỐI C — TAB NỘI DUNG/AUDIO (vào sau khi A đợt 1 đóng)
1. Cắm đủ 5 cổng kiểm nội dung G0–G4 vào CI (cả hai họ sản xuất stage chính + track phụ, đọc đúng schema từng họ).
2. Sửa theo lớp: khung câu EN (DT2-036), khung JA (DT2-043), gloss (DT2-037), bản dịch (DT2-041), furigana (DT2-031…034), pinyin/romaji (DT2-022…027), knownPercent (DT2-035), audio mồ côi (DT2-039, DT2-040), nhãn "bản xứ" (DT2-051), meta/icon (DT2-047), font CJK (DT2-020).
3. Audio 0 đồng: chờ user làm 14 bước đăng ký free tier (D-11) → chạy thí điểm 200 file trong pilot-package.md → sinh lại ZH trên Azure F0, EN/JA trên Google Neural2 free; bỏ kênh Edge không chính thức.
4. Trẻ em: DT2-004 cổng nội dung theo tuổi + cả nhóm DT2-001…012.

## KHỐI N — TAB NGHIÊN CỨU → ĐẶC TẢ (hỗ trợ)
1. Đặc tả bot theo dõi lỗi: thẻ chẩn đoán, ngưỡng 3 lần sai/2 buổi, bảng sau buổi học tối đa 3 điểm yếu.
2. Đặc tả module thanh điệu 3 giai đoạn (luyện tai HVPT → vẽ F0 → chấm tự động sau hiệu chuẩn); cấm ASR chấm thanh.
3. Đặc tả cổng tuổi + bản tin tuần cho phụ huynh.
4. Cung cấp số liệu kiểm chứng khi A/B/C cần; không sửa code.

## THỨ TỰ MỞ VIỆC
Đợt chặn: K (DT2-045, 053, 054) + A đợt 1 + B cửa vào/mic — chạy ngay.
Đợt chính: A đợt 2 + B phần còn lại.
Đợt sau: C (phụ thuộc A đợt 1) + N đặc tả song song từ đầu.
