# Quy trình Rollback An Toàn — Yubao Lang (YL-122)

## 1. Bản tốt gần nhất (Last-Known-Good)
- Mỗi lần workflow `Deploy Yubao Lang to GitHub Pages` vượt qua bước kiểm tra sau deploy (`verify-live-deploy.mjs`), CI tự lưu gói `last-known-good-dist` (lưu giữ 30 ngày) và ghi rõ `commitSha` đã xác nhận vào phần tóm tắt của lượt chạy.
- Trên máy cục bộ trước khi đóng gói/triển khai thủ công, chạy:
  ```bash
  npm run ops:snapshot
  ```
  Lệnh chỉ lưu `.release-archive/last-known-good` nếu `dist/` vượt qua 100% `verifyDistHealth` (đủ `release-meta.json`, khớp SHA-256 `sw.js`/`index.html`, 0 `.json` thuần trong `dist/content/`, 100% `.ybc` đúng header `YBC1`, nét chữ hợp lệ).

## 2. Điều kiện kích hoạt Rollback bắt buộc
Kích hoạt rollback ngay khi xảy ra **bất kỳ** dấu hiệu nào dưới đây:
1. **Gãy dữ liệu nội dung:** `verifyDistHealth` hoặc `verify-live-deploy.mjs` báo `YBC_MISSING`, `YBC_INVALID_MAGIC`, `RAW_JSON_EXPOSED`, hoặc màn hình học hiện banner lỗi tải nội dung (`data-content-load-error`) trên bản live.
2. **Gãy nét chữ / audio cốt lõi:** `/strokes/%E4%B8%80.json` hoặc `/strokes/%E4%B8%93.json` trả lỗi 404/JSON hỏng (`STROKE_HTTP_ERROR` / `STROKE_INVALID_JSON`).
3. **Lệch phiên bản / SW bị giữ bản cũ:** `verify-live-deploy.mjs` hoặc `monitor-live.yml` báo `STALE_COMMIT_SHA`, `SW_CACHE_MISMATCH`, hoặc `SW_HASH_DRIFT`.
4. **Lỗi nghiêm trọng người học báo sau deploy** ảnh hưởng lưu tiến độ, đăng nhập, hoặc không vào được bài học.

## 3. Cách thực thi Rollback
### Đường 1 — Trên GitHub Actions (Production GitHub Pages, ~2–3 phút)
1. Mở tab **Actions → Rollback Yubao Lang Production (YL-122) → Run workflow**.
2. Nhập `target_ref` = commit SHA của bản tốt gần nhất (lấy từ lượt Deploy xanh trước đó) và nhập `reason`.
3. Workflow tự checkout `target_ref`, chạy lại kiểm định `qa:content` + `qa:strokes` + `verify-dist` + `qa:strokes:dist`, đẩy lên GitHub Pages, và chạy `verify-live-deploy.mjs --expected-sha <target_sha>` để xác nhận live đã quay về đúng bản sạch.

### Đường 2 — Cục bộ / tự host (`dist/`)
```bash
npm run ops:rollback
```
Bản lỗi hiện tại được chuyển sang `.release-archive/failed-build/` để truy vết; `dist/` được tráo nguyên tử về `.release-archive/last-known-good/` và tự kiểm lại bằng `verifyDistHealth`.

## 4. Xác minh sau Rollback
```bash
node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha <target_sha> --retries 3 --delay-ms 5000
```
Mở `https://yubao.online/#/status` xác nhận commit SHA và `SW Cache` khớp bản tốt vừa khôi phục.
