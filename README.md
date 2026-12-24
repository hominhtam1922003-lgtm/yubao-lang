# Tủ Sách Mộc Thư (`world-tree-lang`)

Bộ **8 cuốn sách học ngôn ngữ tương tác chính thức** theo triết lý **bao đóng cấu thành 1 → 2 → 3 → 4+ chữ (0,00% rò chữ chưa học)**:
Tiếng Trung (`zh`), Tiếng Anh (`en`), Tiếng Anh Úc (`en-AU`), Tiếng Nhật (`ja`), Tiếng Hàn (`ko`), Tiếng Thái (`th`), Tiếng Đức (`de`) và Tiếng Pháp (`fr`).

## Thông số kiểm chứng thật (`public/data/library-manifest.json`)
- **8 ngôn ngữ chính thức** · **30.452 đơn vị đóng kín** · **10.150 trang bài học** · **0,00% rò thành phần chưa dạy**.
- **Thuật toán học tập**: FSRS-5 DSR đầy đủ (`ts-fsrs` lưu `stability`, `difficulty`, `reps`, `lapses`, `R(t)`), Ma trận Nhầm lẫn (*Confusion Matrix*), Phòng Sửa Lỗi không lộ đáp án, Cảnh báo gốc chữ suy giảm (*Prerequisite Decay Interleaver*), và Thi thử 4 kỹ năng kèm Chứng nhận nội bộ.
- **Công cụ hệ chữ tương tác**: Máy tính 5 thanh điệu Thái 18 trường hợp, Xưởng ghép khối Hangul Unicode `0xAC00`, Bộ đoán giống từ Đức `der/die/das`, và Atlas phát âm 92 Kana / bảng chữ cho cả 8 ngôn ngữ.
- **Bảo mật & Offline**: Cloudflare Worker PBKDF2-SHA256 (100.000 vòng + timing-safe login) + HttpOnly HMAC cookie + CSRF Origin guard + CSP nghiêm ngặt + PWA Service Worker offline-first + Hồ sơ gia đình đa người dùng.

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
