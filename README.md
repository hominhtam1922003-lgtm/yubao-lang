# Yubao Lang — Ứng dụng học Đa Ngôn Ngữ (Hoa · Anh · Nhật) cho người Việt

Ứng dụng web/PWA thuần học ngôn ngữ (không kèm game RPG), thiết kế theo phong cách **Tactile Joy** gọn sáng chuẩn Duolingo / HelloChinese:

- **3 Ngôn ngữ trên cùng một nền tảng:**
<!-- BUILD-PROFILE-START (auto-synced by scripts/verify-build-profile.mjs, YL-036) -->
  - **Tiếng Trung (HSK 1–4 + BCT/Nâng cao):** 1.650 từ vựng (1.315 chính + 335 chuyên sâu), 1.590 dữ liệu nét viết HanziWriter offline, Pinyin & Thanh điệu Lab, Giản thể / Phồn thể.
  - **Kho âm thanh offline toàn hệ thống:** 24.069 file MP3 (Hoa: 14.226 · Anh: 4.664 · Nhật: 5.139 — tự đối chiếu sai lệch 0 trong CI qua `npm run qa:profile`).
  - **Tiếng Anh (CEFR A1–B2):** 1.327 từ vựng (lazy-load theo từng Cấp độ), 44 âm IPA + 8 Thì cốt lõi + 20 Động từ bất quy tắc, giọng đọc US/UK, Smart Mistake Coach Việt→Anh.
  - **Tiếng Nhật (JLPT N5–N3):** 1.360 từ N5–N3 (lazy-load theo từng Cấp độ), 46 Hiragana + 46 Katakana + Biến âm + **100 chữ Kanji kèm Hán–Việt**, Bảng chia thể Godan/Ichidan, bật/tắt Furigana.
<!-- BUILD-PROFILE-END -->
- **Trải nghiệm chuẩn Duolingo & vượt trội cho người Việt:**
  - Onboarding 7 bước (chọn ngôn ngữ, lý do, trình độ 5 mức, mục tiêu 5/10/15/20 phút, dự báo 3 tháng, Học từ đầu vs Kiểm tra xếp cấp).
  - **Học ngay với chế độ Khách (Guest Mode)** lưu bền trên IndexedDB/localStorage, nhắc tạo tài khoản nhẹ nhàng sau bài học.
  - **Đăng nhập đa phương thức (Firebase Auth + Firestore Sync 2 chiều):** Google Sign-In, Số điện thoại Việt Nam `+84` (SMS OTP + reCAPTCHA), và Email/Mật khẩu.
  - Lộ trình từng Chủ đề gom gọn thành **3 nút vòng tiến độ SVG** (`Từ vựng cốt lõi` · `Giao tiếp ứng dụng` · `Mở rộng CEFR/JLPT`, mỗi bài 5–6 từ), kèm Truyện tương tác (Tap-to-Peek), Radio & Nhập vai, Ghép cặp 60 giây (Match Madness), Ôn tập FSRS (`ts-fsrs`) và 7 Giải đấu tuần (Đồng → Kim Cương).

## Chạy cục bộ (Local Development)

Yêu cầu: Node.js 20+.

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.

## Kiểm thử & Đóng gói (Test & Production Build)

```bash
npx tsc --noEmit
npm test
npm run build
npm run preview
```

Thư mục đóng gói đầu ra nằm ở `dist/` (tự động niêm phong toàn bộ `content/**/*.json` sang nhị phân `.ybc`, kiểm định 0 API key Gemini trong bundle JS, và sao chép `public/audio/`, `public/strokes/`).

## Triển khai Cloudflare Worker trung gian (0 Key trên App / File)

Toàn bộ API key Gemini nằm **100% trên Cloudflare Encrypted Secrets**, tuyệt đối không lưu trong app hay bất kỳ file nào:

1. Chỉnh `ALLOWED_ORIGIN` trong [`workers/wrangler.toml`](workers/wrangler.toml) thành domain production của bạn.
2. Nạp danh sách key trực tiếp lên Cloudflare Secret (dán cách nhau bởi dấu phẩy hoặc xuống dòng):
   ```bash
   npm run worker:secret
   ```
3. Deploy Worker và gán URL trả về vào biến môi trường `VITE_GEMINI_PROXY_URL` khi build frontend:
   ```bash
   npm run worker:deploy
   ```

## Cấu hình Firebase Auth (Google · SĐT SMS `+84` · Email) & Firestore

Cấu hình Firebase nằm trong [`src/services/firebaseConfig.ts`](src/services/firebaseConfig.ts). Để bật đầy đủ đăng nhập trực tuyến:

1. Mở [Firebase Console](https://console.firebase.google.com/) → chọn project → **Authentication → Sign-in method**:
   - Bật **Google**
   - Bật **Phone** (cho xác minh SMS OTP `+84`; có thể thêm số test trong *Phone numbers for testing* để thử nghiệm miễn phí)
   - Bật **Email/Password**
2. Thêm domain triển khai (ví dụ `localhost`, `*.pages.dev`, `*.vercel.app`) vào **Authentication → Settings → Authorized domains**.
3. Triển khai bộ quy tắc bảo mật từ [`firestore.rules`](firestore.rules) trong **Firestore Database → Rules** để mỗi tài khoản chỉ đọc/ghi dữ liệu của chính mình tại `users/{uid}/yubao_lang/{doc}`.

## Triển khai (Deploy)

Ứng dụng là SPA tĩnh (hash routing `#/`), triển khai trực tiếp `dist/` lên:
- **Cloudflare Pages:** Build command `npm run build`, Output directory `dist`.
- **Vercel / Netlify:** Build command `npm run build`, Output directory `dist`.
- **GitHub Pages:** chạy `VITE_BASE=/ten-repo/ npm run build` và đẩy `dist/`.
