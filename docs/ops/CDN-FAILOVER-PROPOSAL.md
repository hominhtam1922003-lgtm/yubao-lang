# Đề xuất hạ tầng dự phòng GitHub Pages / CDN (YL-119 — đã chốt phương án Cloudflare Pages Free)

> **Cập nhật:** Gaia đã chốt phương án 1 (**Cloudflare Pages gói Free** + quy trình chuyển/chuyển ngược DNS `yubao.online` 1 bước). Quy trình vận hành đầy đủ và bằng chứng kiểm chứng xem tại [`docs/audit/RUNBOOK-FAILOVER.md`](../audit/RUNBOOK-FAILOVER.md).

## 1. Phần đã xử lý xong phía client (trong bản này)
- **Service Worker (`public/sw.js`):** tự đệm khung ứng dụng (`./`, `./index.html`) khi cài đặt; tự động rơi về `CACHE_NAME` / `STROKES_CACHE` không chỉ khi rớt mạng mà cả khi GitHub Pages/CDN trả lỗi **HTTP 500–599 hoặc 429**.
- **Cảnh báo & học tiếp offline (`src/services/cdnResilience.ts`, `src/services/contentVault.ts`, `src/components/AppShell.ts`):** khi CDN gián đoạn, ứng dụng hiện banner rõ ràng `[data-shell-cdn-outage]` giải thích lỗi và tiếp tục nạp bài đã lưu từ bộ nhớ đệm cục bộ (kể cả khi `bypassCache` thử mạng và gặp 5xx/rớt mạng), tiến độ vẫn lưu bền trên máy.

## 2. Phần hạ tầng còn thiếu (chờ Gaia / User phê duyệt & thao tác ngoài repo)
Phía client chỉ cứu được người học đã từng mở bài trước đó; người học mới truy cập lần đầu khi GitHub Pages sập hoặc chạm giới hạn băng thông (100 GB/tháng soft limit) vẫn cần **nhà cung cấp dự phòng thật**:

1. **Gương phát hành song song (0 đồng — Cloudflare Pages):**
   - Nối cùng repo tới Cloudflare Pages (build command `npm run build`, output `dist`, truyền cùng bộ secret `VITE_FIREBASE_*`).
   - Thêm bước deploy dự phòng trong `.github/workflows/deploy-pages.yml` (hoặc Cloudflare Git integration).
2. **Chuyển hướng DNS dự phòng cho `yubao.online`:**
   - Dùng Cloudflare DNS proxy (nếu miền đã trỏ qua Cloudflare) với Origin Failover / Health Check trỏ bản chính GitHub Pages và bản dự phòng Cloudflare Pages.
3. **Băng thông audio (16.496 MP3):**
   - Nếu lượng truy cập vượt ngưỡng GitHub Pages, tách riêng `public/audio/` sang Cloudflare R2 (10 GB miễn phí, 0 đồng egress) với `VITE_AUDIO_CDN_BASE`.
