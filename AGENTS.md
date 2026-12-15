# YUBAO LANG — LUẬT CỨNG REPO (AGENTS.md)

## 1. LUẬT CỨNG: KHÔNG ĐỂ THÀNH PHẨM NẰM LOCAL — PHẢI XONG & ĐẨY THẲNG LÊN REMOTE

> **Bối cảnh hạ tầng**: Máy phát triển chạy chế độ reset ổ `C:` sau khi tắt/đổi phiên. Mọi file chưa lên GitHub hoặc Cloudflare R2 sẽ **mất sạch 100%** (sự cố thực tế 15/12/2026: mất `4.762` file MP3 Speechify ZH Lô 1 trong `staging/` vì bị `.gitignore` bỏ qua và chưa đẩy lên R2).

1. **Cấm tuyệt đối để thành phẩm ở trạng thái local-only khi kết thúc phiên**:
   - Mọi file đã tạo hoặc chỉnh sửa (code, content, script, báo cáo, audio, ảnh, asset tốn quota API như Speechify / TTS / AI) **BẮT BUỘC** phải hoàn tất xử lý và đẩy thẳng lên lưu trữ bền vững từ xa **ngay trong cùng phiên làm việc**.
   - **Không được** lưu thành phẩm vào thư mục bị `.gitignore` (như `staging/`) rồi hẹn "để phiên sau duyệt/đẩy".

2. **Đích đẩy bắt buộc theo từng loại tài nguyên**:
   - **Code, content, config, script, docs**: kiểm định (`npm run qa:secrets` + kiểm thử liên quan) → `git commit` → **`git push origin main`** ngay trong phiên.
   - **Audio MP3 / binary nặng (VD: Speechify Lô 1, Lô 2...)**:
     - Làm xong & đạt kiểm định tự động → **đẩy thẳng lên Cloudflare R2 bucket `yubao-audio`** ngay trong phiên (hoặc prefix tạm trên R2 như `staging/<batch-name>/` kèm `manifest.json` nếu cần duyệt tai trước khi cắt sang production).
     - Đồng bộ cập nhật cache version (`src/config/releaseVersion.ts`, `public/sw.js`) và push code nếu đã thay bản live.
   - **Bảo mật (Luật cứng YL-134 & `qa:secrets`)**: Tuyệt đối không ghi plaintext API key (`SPEECHIFY_API_KEY`, Gemini key, R2 token...) vào repo, file hoặc git history.

3. **Tiêu chuẩn hoàn thành (Definition of Done — bắt buộc kiểm trước khi báo xong)**:
   - Một đầu việc **CHƯA ĐƯỢC COI LÀ XONG** nếu còn bất kỳ file thành phẩm nào chỉ tồn tại trên ổ `C:`.
   - Trước khi báo hoàn thành hoặc kết thúc phiên, bắt buộc xác minh:
     1. `git status -sb` sạch và **không còn commit `ahead` chưa push lên `origin`**. Nếu môi trường không tự push được do quyền/auth, phải báo ngay lập tức và yêu cầu push trước khi đóng phiên.
     2. Toàn bộ audio/binary mới sinh (không nằm trong git) đã có trên **Cloudflare R2 (`yubao-audio`)** với số lượng file khớp 100% manifest.
