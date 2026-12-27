# Tủ Sách Mộc Thư

[Truy cập thư viện tại yubao.online](https://yubao.online/)

Thư viện học 8 ngôn ngữ: tiếng Trung, Anh, Anh Úc, Nhật, Hàn, Thái, Đức và Pháp.

Kho học liệu gồm **30.459 mục học và 10.196 bài học** (theo `public/data/library-manifest.json`). Bạn có thể học theo lộ trình nền tảng đến từ ghép, luyện nghe, tra cứu và ôn tập theo tiến độ. Bài học và mục từ phụ thuộc điều kiện học; nội dung chưa xác minh được đánh dấu.

Đề tự kiểm tra từ đã học gồm 12 câu, chia thành ba nhóm: nhận diện nghĩa, gợi nhớ từ theo nghĩa và nghe – nhận diện. Đây là kết quả tham khảo, không phải đề thi quốc tế hoặc chứng nhận năng lực; không đánh giá riêng kỹ năng nói, viết hay sử dụng ngôn ngữ trong ngữ cảnh.

Trang web hiện lưu hồ sơ và tiến độ trên trình duyệt, không đồng bộ giữa các thiết bị. Có thể xuất bản sao lưu JSON để giữ dữ liệu. Tính năng học ngoại tuyến phụ thuộc vào tài nguyên đã tải.

## Dành cho nhà phát triển

Ứng dụng sử dụng `ts-fsrs` để ôn tập theo lịch và Service Worker cho PWA. Mã nguồn có triển khai API xác thực Cloudflare Worker; việc sử dụng backend cần môi trường triển khai và cấu hình phù hợp, không phải tính năng đang hoạt động trên website tĩnh hiện tại.

## Lệnh vận hành
```bash
npm install
npm run dev          # Chạy dev server tại http://localhost:5180
npm run corpus:build # Biên dịch kho dữ liệu + library-manifest.json
npm run tts:plan     # Dry-run ước tính số job & ký tự Speechify (0 request, 0 chi phí)
npm run audit:all    # Chạy cổng kiểm định bảo mật, NFC, SHA-256 & tài nguyên
npm test             # Chạy toàn bộ unit + integration + security test
npm run build        # Kiểm tra TypeScript & build production
```
