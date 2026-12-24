# HANDOFF_NEXT.md — Trạng thái bàn giao Tủ Sách Mộc Thư

## Đã hoàn thành & Kiểm chứng xanh
- **Kho dữ liệu 8 ngôn ngữ**: `17.866` đơn vị / `5.966` trang bài học / `0,00%` rò chữ, có `public/data/library-manifest.json` kèm SHA-256.
- **Học tập & Đánh giá**: FSRS-5 DSR đầy đủ, Phòng Sửa Lỗi không lộ đáp án, Thi thử & Chứng nhận nội bộ 8 ngôn ngữ, Hồ sơ gia đình đa người dùng, chống cày XP trong ngày, lọc độ dài đáp án nhiễu chống lộ đáp án.
- **Mic & Audio**: Sửa lỗi chấm dương tính giả bằng Levenshtein chuẩn hóa + ngưỡng tỉ lệ độ dài + phát lại giọng đọc chỉ trong RAM; tách hoàn toàn khỏi bucket R2 ngoài; sẵn sàng pipeline Speechify 8 ngôn ngữ (`23.163` job / `180.763` ký tự tổng toàn bộ 8 cuốn).
- **Bảo mật & PWA**: Worker chống timing-oracle, chống CSRF Origin, CSP bỏ `unsafe-inline` script, đồng bộ 8 ngôn ngữ `/api/progress`, `/api/entitlements`, `/api/auth/change-password`, `DELETE /api/auth/account`, PWA `manifest.webmanifest` + `sw.js`.

## Hạng mục BLOCKED cần chủ sản phẩm quyết định / cấp hạ tầng
1. **Git Remote & Đẩy code bền vững**: Thư mục hiện chưa gắn GitHub remote (`NO_GIT_REPO`) — cần khởi tạo/gắn remote theo tài khoản chủ sản phẩm để tránh mất dữ liệu khi reset ổ C.
2. **Speechify Bulk Audio Synthesis (`180.763` ký tự)**:
   - 10 key từng dán trong chat đã bị lộ trong lịch sử hội thoại (`K02` trả `401 Unauthorized`, 9 key còn lại `200 OK`, rate limit `20/s`, quota API không trả header nên ghi `UNKNOWN`).
   - Tổng toàn bộ 8 ngôn ngữ chỉ tốn **180.763 ký tự** (vừa gọn trong 1 key hợp lệ duy nhất, KHÔNG cần xoay 10 tài khoản).
   - Cần chủ sản phẩm thu hồi key đã dán chat, tạo 1 key mới đặt vào biến môi trường `SPEECHIFY_API_KEY`, và tạo bucket **Cloudflare R2 riêng cho Mộc Thư** (`VITE_AUDIO_BASE_URL` + `AUDIO_CDN_ORIGIN`).
3. **Cloudflare KV & Production Deploy**: Cần gắn binding `USERS_KV` thật trong `wrangler.jsonc` và đặt secrets `SESSION_SECRET`, `PASSWORD_PEPPER`.
4. **Native Store (Android APK / iOS IPA / Windows EXE)**: Chưa có tài khoản Developer Apple/Google Play, chứng chỉ ký số và máy thật iPad/Android yếu để nghiệm thu.
