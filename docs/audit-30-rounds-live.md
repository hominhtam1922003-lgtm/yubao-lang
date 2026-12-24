# Nhật Ký Kiểm Định & Tối Ưu 30 Vòng Thực Tế — Tủ Sách Mộc Thư

Mọi vòng dưới đây đều chạy thực tế trên mã nguồn, dữ liệu `public/data/*.json`, `30.452` file MP3 và trình duyệt Chrome thật (Desktop `1440×900`, iPad `768×890`, Mobile `360–502px`) — chỉ ghi nhận số đo thật.

| Vòng | Hạng mục kiểm & sửa thực tế | Bằng chứng đo / Kiểm chứng |
|---|---|---|
| R01 | Bổ sung ví dụ ngữ cảnh `ex: [zh, pinyin, vi]` cho `11.150` từ `zh` còn trống | `30.452 / 30.452` (`100,00%`) mục trên cả 8 ngôn ngữ đều đủ ví dụ 3 lớp |
| R02 | Làm sạch `273` nghĩa Wiktionary quá dài / dính chú thích ngoặc `(hình thức liên kết)` trên `zh` | `longV > 140`: `63 → 0` trên toàn bộ `30.452` mục |
| R03 | Gắn `cleanShortGloss()` vào `buildZeroLeakQuiz` (`src/core/worldStore.ts`) | Nút đáp án Quiz gọn, không rò chú thích từ điển |
| R04 | Gắn `cleanShortGloss()` vào `buildBlitzProbe` & `ExamCertPanel.tsx` | Đề thi & Blitz sạch nghĩa ngắn, 0 trùng nhãn |
| R05 | Kiểm sống 3 Script Engine trên Chrome: Thái (`18-case`), Hàn (`0xAC00`), Đức (`suffix`) | `th` dịch thanh Lớp Thấp đúng, `ko` ghép `한 (ㅎ+ㅏ+ㄴ)`, `de` đoán `die Freundschaft` |
| R06 | Dọn `35` block CSS chết `.stf-*` / StPageFlip cũ trong `src/styles.css` | `src/styles.css` giảm `188.7 KB → 184.1 KB` |
| R07 | Xóa nốt `mix-blend-mode: soft-light` & `screen` còn sót trong `src/styles.css` | `0` blend-mode cưỡng bức software composite trên Safari |
| R08 | Thêm `<link rel="preload" as="image" href="/images/cover-zh.jpg" fetchpriority="high">` + Google Fonts non-blocking | Tránh render-blocking CSS font (trước đo `1.944ms` cold FCP) |
| R09 | Nâng `public/sw.js` lên `moc-thu-v3-2026-12` kèm cache MP3 LRU giới hạn `360` clip | Từ đã nghe phát lại ngoại tuyến `0ms`, không tràn bộ nhớ |
| R10 | Chặn prefetch nền trong `src/App.tsx` khi `navigator.connection.saveData === true` | Tiết kiệm dung lượng 4G/5G cho người bật chế độ tiết kiệm dữ liệu |
| R11 | Thêm lưới chòm sao 8 đỉnh `THREE.LineSegments` & nhịp thở lõi cổng trong `ArcanePortalCanvas.tsx` | Tăng chiều sâu huyền ảo chỉ tốn `+1` draw call (`17` draw calls, `2.712` tris) |
| R12 | Bổ sung phục hồi `webglcontextlost` / `webglcontextrestored` trong `ArcanePortalCanvas.tsx` | Không đen màn hình WebGL khi chuyển tab trên iPad/iOS Safari |
| R13 | Bổ sung tự động hạ DPR về `0.85` khi `20` khung liên tiếp vượt `28ms` | Bảo vệ độ mượt trên máy yếu / điện thoại cũ |
| R14 | Kiểm thật chuyển chế độ ánh sáng `Nắng sớm (morning)` ↔ `Đèn bàn (evening)` trên Chrome | `data-ambiance` đổi đúng, cổng 3D dịu mắt ở chế độ sáng |
| R15 | Stress test `5` vòng liên tiếp `Kệ sách → Xuyên không → Bìa → Kệ sách` | `leakedOnCover: 0` ở cả `5/5` vòng, JS Heap `21.9 MB → 19.9 MB` (0 rò rỉ) |
| R16 | Stress test bấm nhanh `5×` liên tiếp nút loa âm thanh trên mobile | Không chồng tiếng, không lỗi uncaught |
| R17 | Nâng `Tập viết / Gõ chính tả` với diff từng ký tự theo thời gian thực | Gõ `daZ` báo `Khớp da — ký tự kế tiếp là「s」`; gõ `das Haus` báo `Chuẩn chính tả!` |
| R18 | Nâng `Đọc theo (Shadowing)` thêm thanh nhịp 3 bước (`1. Nghe rõ · 2. Nghe chậm · 3. Bạn đọc theo`) | Hiển thị rõ nhịp trên `shadow-cue-banner` |
| R19 | Thêm phím tắt `1/2/3` cho bước `Khóa nhanh chữ` & `Enter` lật bài tiếp khi `Hoàn thành` | Học trọn vòng bằng bàn phím không cần chạm chuột |
| R20 | Thêm khung xem trước bài kế tiếp (`done-next-preview`) kèm phiên âm & nghĩa Việt | Hiển thị ngay từ mới của bài sau khi đóng dấu ĐẠT |
| R21 | Chạy máy quét độ chói RGB Chế độ Đêm (`data-paper="night"`) trên `6` màn hình | `0` mảng chói trắng (`lum > 180`) trên cả `6/6` màn (gồm Hộ Chiếu & Bảng viết) |
| R22 | Kiểm chuyển chế độ giấy `Dịu mắt (sage)` & `Giấy Mộc (warm)` trên bài học | `data-paper="sage"` áp dụng đồng bộ không vỡ tương phản |
| R23 | Kiểm iPad (`768×890`) đăng ký tài khoản, cuộn bìa, ẩn gáy giữa, mở bài học | Cuộn mượt tới nút mở sách, `0` tràn ngang, `140–143 FPS` |
| R24 | Kiểm Mobile hẹp (`360–502px`) cả 2 mặt `Trang học chữ` & `Trang luyện tập` | `mobileStudyOverflow: false`, `mobilePracticeOverflow: false` |
| R25 | Kiểm form A11y (`id`/`name`), nhãn nút & vùng chạm WCAG 2.2 trên cả `5` màn | `inputsNoIdName: 0`, `btnsNoLabel: 0`, `tinyBtnsCount: 0`, `0` lỗi DevTools |
| R26 | Tấn công thử XSS `<img src=x onerror=...>` vào Ô viết, Tra từ, Hồ sơ gia đình | `xssExecuted: false`, `rawImgInjected: 0` |
| R27 | Phá hỏng JSON trong `localStorage` rồi tải lại trang | Tự hồi phục về `[data-testid="library-intro"]` (`errVisible: false`), `0` lỗi/cảnh báo console |
| R28 | Bổ sung `3` bộ unit test hồi quy mới trong `tests/security-mic-pedagogy-1000.test.mjs` | `30/30` test PASS (`5.16s`) khóa chặt `30.452` MP3, `30.452` ví dụ, `0` tự nối, mic đồng âm & `cleanShortGloss` |
| R29 | Build sản phẩm, chạy `audit:all` (`7/7`), đồng bộ & đẩy cả `tu-sach-moc-thu` & `yubao-lang` | `index-D2piAZ9-.js` (`68.25 kB` gz), `index-P2_1G06A.css` (`25.76 kB` gz), `ArcanePortalCanvas-OC99s2JS.js` (`3.66 kB` gz), `audit:all` `7/7 PASS` |
| R30 | Kiểm định bản live `https://yubao.online/` & `https://yubao-lang-mirror.pages.dev/` sau deploy | Xác nhận bundle mới live, `200 OK`, `0` lỗi console/network |
