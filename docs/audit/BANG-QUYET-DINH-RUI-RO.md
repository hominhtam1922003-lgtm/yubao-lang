# BẢNG QUYẾT ĐỊNH CHẤP NHẬN RỦI RO — YUBAO LANG (13 MÃ NHÓM `(b)`)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — tổng hợp từ [XU-LY-RUI-RO.md](XU-LY-RUI-RO.md) (`YL-039 → YL-141`).
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` sau commit `374328e3` & `42f05bcb`).
- **Mục đích:** Trình chủ sản phẩm (user) đọc nhanh trong **~5 phút** để chốt từng mã: **Đóng dạng Chấp nhận rủi ro** (không tốn công sửa ở giai đoạn này, mở lại khi chạm điều kiện kích hoạt) hoặc **Yêu cầu chuyển sang sửa**.
- **Luật ràng buộc:** Phù hợp đầy đủ các quyết định kiểm toán `D-01 → D-14` (kể cả lệnh ngân sách **0 đồng** `D-14` và lệnh chốt **Edge TTS** ngày 09/12/2026). Tab N không tự quyết thay user; Gaia chỉ đóng mã sau khi user xác nhận.

> **Lưu ý nhanh:** Trong 13 mã nhóm `(b)`, mã **`YL-058`** đã được user duyệt và Gaia đóng ở lượt 6 ngày 09/12/2026 (`BANG-TRANG-THAI.md` dòng 65). User chỉ cần duyệt **12 mã còn lại** (`YL-061`, `065`, `088`, `093`, `095`, `106`, `109`, `123`, `124`, `126`, `131`, `139`).

---

## Tóm tắt 1 phút — Phiếu duyệt nhanh 13 mã

| STT | Mã | Mức gốc | Rủi ro tóm tắt | Xác suất × Tác động | Lưới đỡ đã có sẵn | Duyệt của user |
|---:|---|---|---|---|---|---|
| 1 | `YL-058` | P2 | iOS/Safari mới làm gãy API cũ | Thấp × TB | Feature-detect + fallback; `YL-012` bỏ `ScriptProcessorNode` | **ĐÃ DUYỆT 09/12** *(Gaia đã đóng)* |
| 2 | `YL-061` | P2 | Lockdown Mode / MDM chặn Web Audio & mic | Rất thấp × Thấp | Giọng mẫu dùng `<audio>`; mic có `snoozeSpeakingExercises` | `[ ] Chấp nhận` · `[ ] Sửa` |
| 3 | `YL-065` | P2 | Tai nghe Bluetooth đổi route giữa câu | Thấp × Rất thấp | OS tự định tuyến; 1 chạm nghe/thu lại; `YL-012` bắt mất track | `[ ] Chấp nhận` · `[ ] Sửa` |
| 4 | `YL-088` | P2 | 1 người có nhiều tài khoản, không tự gộp | Thấp–TB × Thấp | Đã có Xuất JSON → Nhập chế độ **Gộp CRDT** (`DT2-078`) | `[ ] Chấp nhận` · `[ ] Sửa` |
| 5 | `YL-093` | P1 | Đổi SĐT / mất email — mất kênh khôi phục | Thấp × TB | Hỗ trợ 3 kênh (Google/SMS/Email) + Xuất JSON rời (`DT2-078`) | `[ ] Chấp nhận` · `[ ] Sửa` |
| 6 | `YL-095` | P2 | Nhà cung cấp khoá/xoá tài khoản Google | Rất thấp × TB | Không dùng Apple Sign-In; có Xuất/Nhập JSON độc lập Google | `[ ] Chấp nhận` · `[ ] Sửa` |
| 7 | `YL-106` | P1 | iOS Safari jetsam giết tab khi chạy F0 | Rất thấp × Thấp | Chưa chạy F0 live; `SPEC-THANH-DIEU` khoá < 2 MB/câu | `[ ] Chấp nhận` · `[ ] Sửa` |
| 8 | `YL-109` | P2 | Xử lý âm thanh làm nóng máy / tụt pin | Rất thấp × Rất thấp | Phát MP3 phần cứng (~0% CPU); YIN chỉ chạy ~20ms/câu khi bật | `[ ] Chấp nhận` · `[ ] Sửa` |
| 9 | `YL-123` | P2 | 1 người nắm quy trình phát hành (bus factor 1) | Thấp × TB | CI/CD, monitor 6h & rollback tự động hoá 100% (`YL-040/122`) | `[ ] Chấp nhận` · `[ ] Sửa` |
| 10 | `YL-124` | P1 | Dịch vụ TTS ngoài đổi điều khoản / lỗi quota | TB × Rất thấp | **17.820 MP3** đã đóng gói tĩnh 100%, runtime 0 gọi API TTS | `[ ] Chấp nhận` · `[ ] Sửa` |
| 11 | `YL-126` | P2 | Gian lận thi thử (tra đáp án / dùng AI) | TB × Rất thấp | Thi thử chỉ tự đánh giá nội bộ (`DT2-073`), không cấp bằng | `[ ] Chấp nhận` · `[ ] Sửa` |
| 12 | `YL-131` | P2 | Học lúc mệt/ồn tạo dữ liệu buổi nhiễu | TB × Thấp | Ngưỡng **≥ 3 sai qua ≥ 2 buổi** (`DT2-079`/`YL-145`); IRT tự hồi | `[ ] Chấp nhận` · `[ ] Sửa` |
| 13 | `YL-139` | P3 | Chụp màn hình báo cáo lộ thông tin cá nhân | Thấp × Rất thấp | Bản tóm tắt `ProfileScreen` 0 chứa email/SĐT/`uid`/ngày sinh | `[ ] Chấp nhận` · `[ ] Sửa` |

---

## Chi tiết từng mã (đọc nhanh 20 giây/mã)

### 1. `YL-058` · Cập nhật iOS/Safari làm gãy API cũ *(ĐÃ DUYỆT 09/12/2026)*
- **Rủi ro là gì:** Phiên bản iOS/WebKit mới có thể loại bỏ hoặc đổi hành vi Web API mà app đang gọi, gây lỗi tính năng trên iPhone/iPad.
- **Xác suất × Tác động:** Thấp × Trung bình. Điểm API lỗi thời duy nhất (`ScriptProcessorNode` trong `recorder.ts`) đã có fallback `MediaRecorder` và nằm trong phạm vi nâng cấp lên `AudioWorklet` của `YL-012`; toàn bộ API còn lại đều là chuẩn W3C sống có feature-detection.
- **Vì sao không sửa được / không đáng sửa:** Không thể viết code phòng đoán trước breaking change chưa công bố của Apple; thêm shim đầu cơ vừa phình bundle vừa dễ sinh bug mới.
- **Điều kiện mở lại mã:** Mở mã mới ngay khi Apple công bố khai tử (deprecation/removal) trong Safari Release Notes hoặc khi test beta iOS bản major phát hiện API app đang dùng bị hỏng.

---

### 2. `YL-061` · Lockdown Mode / giới hạn phụ huynh / MDM chặn Web Audio và mic
- **Rủi ro là gì:** Thiết bị bật Apple Lockdown Mode hoặc cấu hình quản lý doanh nghiệp/trường học (MDM) khoá Web Audio API hoặc micro, khiến người học không nghe được SFX hoặc không làm được bài nói.
- **Xác suất × Tác động:** Rất thấp × Thấp. Toàn bộ giọng đọc mẫu dùng `HTMLAudioElement` (`<audio>`, không lệ thuộc Web Audio) nên học nghe/đọc/viết vẫn chạy 100%; khi mic bị chặn, `recorder.ts` bắt `NotAllowedError`/`SecurityError` an toàn và có nút tạm tắt bài nói 1 giờ (`snoozeSpeakingExercises`).
- **Vì sao không sửa được / không đáng sửa:** Không thể và không được phép vượt rào chính sách bảo mật cấp hệ điều hành (Lockdown Mode / MDM) của Apple.
- **Điều kiện mở lại mã:** Khi triển khai chính thức cho trường học dùng iPad MDM hàng loạt và cần tài liệu whitelist riêng cho quản trị viên CNTT trường học.

---

### 3. `YL-065` · Tai nghe Bluetooth / AirPods đổi route giữa chừng làm ngắt/lệch tiếng
- **Rủi ro là gì:** Người học rút hoặc kết nối AirPods/tai nghe Bluetooth đúng lúc đang phát câu mẫu (2–4 giây) hoặc đang thu âm, làm tiếng bị khựng ngắn hoặc bản thu mất tín hiệu.
- **Xác suất × Tác động:** Thấp × Rất thấp. Khi phát câu ngắn, OS tự chuyển luồng âm thanh và người học chạm 1 lần để nghe lại; khi thu âm, cơ chế kiểm lặng sớm 300–500ms và `track.onended` trong `YL-012` đã bắt lỗi và mời thu lại.
- **Vì sao không sửa được / không đáng sửa:** WebKit trên iOS không cấp API điều khiển định tuyến phần cứng âm thanh (audio route); xây lớp theo dõi `devicechange` phức tạp không cải thiện được độ trễ chuyển đổi của phần cứng Bluetooth.
- **Điều kiện mở lại mã:** Khi mở các buổi nghe liên tục dài (> 5 phút không dừng) hoặc khi nhận phản ánh lặp lại từ máy iOS thật sau khi hoàn tất `YL-012`.

---

### 4. `YL-088` · Một người nhiều tài khoản trùng lặp, không gộp được
- **Rủi ro là gì:** Người học đăng nhập nhầm bằng 2 phương thức khác nhau (ví dụ Google và Email riêng) tạo ra 2 `uid` tách biệt, tiến độ bị chia đôi.
- **Xác suất × Tác động:** Thấp–Trung bình × Thấp. App đã có sẵn lối thoát an toàn qua **Xuất bản sao lưu JSON** ở tài khoản cũ → đăng nhập tài khoản chính → **Nhập bản sao lưu chế độ Gộp CRDT** (`DT2-078` ĐÃ ĐÓNG), không mất thẻ FSRS và không hồi sinh Ngọc đã tiêu.
- **Vì sao không sửa được / không đáng sửa:** Gộp tự động 2 `uid` Firebase Auth đòi hỏi Cloud Functions backend trả phí + luồng xác minh sở hữu kép phức tạp và tiềm ẩn lỗ hổng chiếm đoạt tài khoản, trái ràng buộc 0 đồng (`D-14`) ở giai đoạn hiện tại.
- **Điều kiện mở lại mã:** Khi app có > 1.000 người dùng hoạt động thường xuyên và nhận nhiều yêu cầu hỗ trợ gộp tài khoản trùng, hoặc khi triển khai backend quản trị tài khoản.

---

### 5. `YL-093` · Đổi số điện thoại / mất email — mất kênh khôi phục duy nhất
- **Rủi ro là gì:** Người học chỉ đăng nhập bằng 1 số điện thoại hoặc 1 email, sau đó bỏ số/mất quyền truy cập hộp thư đó nên không đặt lại mật khẩu hay nhận OTP để vào lại tài khoản đám mây.
- **Xác suất × Tác động:** Thấp × Trung bình. App hỗ trợ 3 phương thức (Google, SMS OTP, Email) và cho phép tải bản sao lưu JSON cục bộ độc lập tài khoản (`DT2-078` ĐÃ ĐÓNG) để khôi phục sang tài khoản mới bất cứ lúc nào.
- **Vì sao không sửa được / không đáng sửa:** Liên kết đa phương thức trên cùng 1 `uid` (`linkWithPopup`/`linkWithPhoneNumber`) yêu cầu luồng re-authentication + xử lý xung đột credential phức tạp, chưa xứng chi phí bảo trì ở giai đoạn hiện tại.
- **Điều kiện mở lại mã:** Khi xuất hiện dịch vụ trả phí/gói thuê bao gắn chặt `uid` (mất `uid` đồng nghĩa mất quyền lợi đã mua) hoặc khi phát sinh yêu cầu thực tế từ người dùng.

---

### 6. `YL-095` · Đăng nhập qua Google / Apple bị mất phía nhà cung cấp
- **Rủi ro là gì:** Tài khoản Google của người học bị khoá/xoá từ phía Google (app hiện không tích hợp Apple Sign-In), làm mất quyền đăng nhập vào bản sao lưu cloud gắn `uid` đó.
- **Xác suất × Tác động:** Rất thấp × Trung bình. Tiến độ trên máy vẫn nguyên vẹn và có nút Xuất/Nhập JSON rời (`DT2-078` ĐÃ ĐÓNG) hoàn toàn độc lập với Google.
- **Vì sao không sửa được / không đáng sửa:** Sự cố khoá tài khoản tại Google nằm hoàn toàn ngoài tầm kiểm soát kỹ thuật của Yubao Lang.
- **Điều kiện mở lại mã:** Khi tích hợp Apple Sign-In để đóng gói app lên App Store (bắt buộc theo chính sách Apple khi có đăng nhập bên thứ ba) hoặc khi mở tính năng liên kết tài khoản dự phòng cùng `YL-093`.

---

### 7. `YL-106` · Tab bị iOS Safari giết giữa buổi khi phát audio kèm phân tích F0 (jetsam)
- **Rủi ro là gì:** Trên iPhone RAM thấp, WebKit có thể thu hồi tiến trình tab (jetsam) nếu bộ nhớ đệm âm thanh/F0 phình quá cao trong buổi học.
- **Xác suất × Tác động:** Rất thấp × Thấp. Kết quả đo hiệu năng thực tế (Mục 26 `BAO-CAO-TONG-HOP.md`) khẳng định rủi ro gốc `PERF-01` bị đánh giá quá mức: app hiện chưa chạy F0 trên client; khi thi công `YL-143`, `SPEC-THANH-DIEU.md` đã khoá cứng ngân sách RAM `< 2 MB/câu` (downsample 16 kHz, trích contour mẫu offline 1 lần, huỷ `Float32Array` và `revokeObjectURL` ngay khi rời câu).
- **Vì sao không sửa được / không đáng sửa:** Không thể điều khiển cơ chế quản lý RAM hệ thống (jetsam) của iOS; phòng ngừa đúng chỗ đã nằm sẵn trong kiến trúc `SPEC-THANH-DIEU.md` và cơ chế lưu nháp phiên `YL-057`/`YL-059`.
- **Điều kiện mở lại mã:** Khi đo thực tế trên iPhone RAM 3–4 GB trong giai đoạn nghiệm thu `YL-143` xuất hiện hiện tượng Safari tự reload tab trong phiên ≥ 20 câu luyện thanh.

---

### 8. `YL-109` · Xử lý âm thanh liên tục làm máy nóng, tụt pin, bị bóp hiệu năng
- **Rủi ro là gì:** Xử lý âm thanh trên trình duyệt có thể tiêu tốn CPU, làm máy nóng và hao pin nhanh khi học lâu.
- **Xác suất × Tác động:** Rất thấp × Rất thấp. Mục 26 `BAO-CAO-TONG-HOP.md` đã xác nhận `PERF-05` quá lo xa: phát MP3 qua `<audio>` dùng bộ giải mã phần cứng gần như `0%` CPU; khi mở `YL-143`, thuật toán YIN chỉ chạy 1 lần (~20 ms) sau khi bấm Dừng trên đoạn ≤ 6 giây ở 16 kHz, không có vòng lặp DSP chạy liên tục.
- **Vì sao không sửa được / không đáng sửa:** Không có điểm nghẽn CPU thực tế để tối ưu; tối ưu sớm bằng WASM/WebWorker phức tạp khi chưa có số đo nóng máy sẽ làm tăng rủi ro lỗi tương thích WebKit vô ích.
- **Điều kiện mở lại mã:** Khi bật `YL-143` (vẽ contour F0) và đo thực tế trên iPhone cũ thấy thời gian xử lý YIN > 250 ms/câu hoặc hao pin bất thường.

---

### 9. `YL-123` · Một người duy nhất nắm quy trình phát hành — bus factor 1
- **Rủi ro là gì:** Chỉ có 1 chủ dự án nắm quyền repo, tên miền và tài khoản Firebase; nếu vắng mặt đột xuất thì không ai vận hành phát hành hay gia hạn hạ tầng.
- **Xác suất × Tác động:** Thấp × Trung bình. Toàn bộ đường ống kiểm định, build, deploy, giám sát 6 giờ/lần và rollback đã được tự động hoá 100% thành mã trong `.github/workflows/` (`YL-040`, `YL-118`, `YL-122` ĐÃ ĐÓNG; `YL-119`, `YL-120`, `YL-121` đã có giám sát tự động) kèm tài liệu `docs/ops/ROLLBACK-RUNBOOK.md`.
- **Vì sao không sửa được / không đáng sửa:** Đây là đặc thù tổ chức của dự án cá nhân ngân sách **0 đồng** (`D-14`); không thể sửa bằng code vì bản chất là bài toán nhân sự.
- **Điều kiện mở lại mã:** Khi dự án có cộng tác viên/đồng vận hành thứ 2 hoặc chuyển sang mô hình tổ chức/thương mại có cam kết SLA với người học.

---

### 10. `YL-124` · Dịch vụ TTS/API bên thứ ba đổi điều khoản / ngừng free tier / chạm quota giữa đợt sinh
- **Rủi ro là gì:** Endpoint Edge TTS (user chốt dùng ngày 09/12/2026, huỷ `D-11`) hoặc API TTS ngoài đổi token/giới hạn tần suất làm gián đoạn đợt sinh audio mới.
- **Xác suất × Tác động:** Trung bình × Rất thấp (đối với người học thật). Toàn bộ **17.820 file MP3** (`DT2-039`, `DT2-040` ĐÃ ĐÓNG) đã đóng gói tĩnh 100% trong repo — **runtime của app không gọi bất kỳ API TTS bên thứ ba nào**, nên sự cố Edge TTS không làm gãy app đang chạy.
- **Vì sao không sửa được / không đáng sửa:** Không kiểm soát được endpoint phía Microsoft Edge; `scripts/generate-lang-audio.mjs --plan` đã giữ sẵn kịch bản dự phòng sang Google Neural2 / Azure F0 khi cần mở đợt sinh nội dung lớn mới, không đáng tốn ngân sách hay bảo trì song song nhiều nhà cung cấp lúc này.
- **Điều kiện mở lại mã:** Khi cần sinh mới > 200 file audio cho tính năng/khóa học mới mà Edge TTS bị Microsoft chặn token liên tục > 48 giờ.

---

### 11. `YL-126` · Gian lận thi thử — tra đáp án ngoài, dùng máy dịch/AI làm hộ
- **Rủi ro là gì:** Người học mở từ điển, Google Dịch hoặc AI ở tab khác để tra đáp án khi làm bài thi thử (`MockTestScreen`).
- **Xác suất × Tác động:** Trung bình × Rất thấp. Bài thi thử chỉ dùng tự đánh giá năng lực nội bộ (`DT2-073` ĐÃ ĐÓNG, `YL-042` & `YL-100` bỏ nhãn chứng chỉ khảo thí), không cấp chứng chỉ chính thức và không ảnh hưởng người học khác; mặt chống sửa tay điểm lưu trữ đã khoá bằng chữ ký toàn vẹn (`DT2-072` ĐÃ ĐÓNG).
- **Vì sao không sửa được / không đáng sửa:** Cài cơ chế giám thị chống chuyển tab / webcam trên web app tự học vừa dễ bị qua mặt bằng điện thoại thứ hai vừa gây ức chế lớn cho người học thật và phụ huynh.
- **Điều kiện mở lại mã:** Chỉ khi Yubao Lang tổ chức kỳ thi có giải thưởng, xếp hạng công khai hoặc liên kết cấp chứng nhận có giá trị với trường học/đối tác.

---

### 12. `YL-131` · Học lúc mệt / ồn / mất tập trung — dữ liệu buổi nhiễu bị tính như điểm yếu thật
- **Rủi ro là gì:** Người học làm bài trong môi trường ồn hoặc lúc mệt bị sai nhiều câu liên tiếp, có nguy cơ làm nhiễu hồ sơ điểm yếu và ước lượng năng lực IRT.
- **Xác suất × Tác động:** Trung bình × Thấp. Hệ thống đã chặn nhiễu đơn buổi bằng luật cứng **≥ 3 lần sai qua ≥ 2 buổi học phân biệt** (`DT2-079` ĐÃ ĐÓNG và `SPEC-BOT-LOI.md` `YL-145`); `theta` IRT đã kẹp biên `[-2.5, +2.5]` (`DT2-064` ĐÃ ĐÓNG) và tự hồi phục nhanh ngay ở buổi tỉnh táo kế tiếp.
- **Vì sao không sửa được / không đáng sửa:** Thuật toán tự động "gạch bỏ buổi học nghi mệt/ồn" rất dễ loại nhầm các buổi người học thật sự gặp kiến thức khó; phòng thủ đa buổi hiện tại đã cân bằng tốt giữa độ nhạy và chống nhiễu.
- **Điều kiện mở lại mã:** Khi Bot GĐ2 (`YL-146`) có dữ liệu thực tế cho thấy > 15% điểm yếu được báo là dương tính giả do 1 buổi đột biến hoặc khi người dùng yêu cầu nút thủ công "Bỏ qua buổi này khỏi thống kê".

---

### 13. `YL-139` · Chụp màn hình / chia sẻ báo cáo làm lộ thông tin cá nhân
- **Rủi ro là gì:** Người học hoặc phụ huynh chụp ảnh màn hình hồ sơ/báo cáo tiến độ và đăng lên mạng xã hội, vô tình lộ thông tin cá nhân (PII) của trẻ.
- **Xác suất × Tác động:** Thấp × Rất thấp. Nội dung chia sẻ mặc định ở `ProfileScreen.ts:329` chỉ gồm tên hiển thị và tiến độ học — **0 chứa email, số điện thoại, `uid`, địa chỉ hay ngày sinh**; ứng dụng không có nút đăng trực tiếp lên mạng xã hội.
- **Vì sao không sửa được / không đáng sửa:** Trình duyệt web không có quyền và không thể chặn chức năng chụp màn hình gốc của iOS/Android/Windows; biện pháp duy nhất đúng chỗ là giữ nguyên tắc thiết kế không in PII nhạy cảm (email/SĐT/ngày sinh) lên thẻ tóm tắt tiến độ và báo cáo tuần.
- **Điều kiện mở lại mã:** Nếu sau này thiết kế lại thẻ chia sẻ ảnh (OG card / ảnh thành tích tải về) có hiển thị ảnh đại diện thật, tên trường học hoặc tuổi chi tiết của trẻ.
