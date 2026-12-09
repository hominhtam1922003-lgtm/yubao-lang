# BỘ NỘI DUNG ĐĂNG STORE BẢN CUỐI (GOOGLE PLAY & APPLE APP STORE) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code**).
- **Trạng thái:** **BẢN CUỐI SẴN SÀNG SAO CHÉP LÊN CONSOLE** *(chỉ còn điền 3 ô `[CẦN USER ĐIỀN]` ở Mục 4 trước ngày bấm nộp)*.
- **Ảnh chụp đối chiếu:** `main` tại commit `5991c1de` (09/12/2026), đồng bộ 1–1 với:
  - Hướng đóng gói 3 chặng (Web/PWA \$0 → Android TWA → Capacitor iOS): [DE-XUAT-DONG-GOI-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/DE-XUAT-DONG-GOI-STORE.md)
  - Bản điền Data Safety & App Privacy: [BIEU-MAU-DATA-SAFETY-PRIVACY.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/BIEU-MAU-DATA-SAFETY-PRIVACY.md)
  - Đặc tả bộ ảnh Store (Icon `1024×1024`, Feature Graphic `1024×500`, 6 Screenshots): [SPEC-ANH-STORE.md](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/docs/audit/SPEC-ANH-STORE.md)
- **Nguyên tắc kiểm duyệt bắt buộc (`D-01 → D-14`, Apple Guideline 2.3/4.1/4.8/5.1.1, Google Play Metadata Policy):**
  1. **100% tính năng THẬT đang chạy trên cây:** 0 nhãn hiệu đối thủ (*đã xoá `"Duolingo"` khỏi `index.html` & `manifest.webmanifest` ở `29561788`*), 0 hứa `"AI Voice Call"` hay `"chấm thanh điệu AI tự động"` (`D-07`/`D-08`), 0 cam kết cấp/tương đương chứng chỉ `HSK / CEFR / JLPT` (`D-09`/`D-10`, `YL-042`).
  2. **Trung thực về âm thanh (`DT2-051`):** kho > **17.800 đoạn âm thanh giọng đọc neural** đã kiểm duyệt tốc độ, âm lượng và chép kiểm Whisper (không tuyên bố *"100% giọng thu người bản xứ"*).
  3. **Khớp giới hạn ký tự từng kho ứng dụng:**
     - Google Play: Tên ≤ 30 · Mô tả ngắn ≤ 80 · Mô tả đầy đủ ≤ 4.000 ký tự.
     - Apple App Store: Tên ≤ 30 · Subtitle ≤ 30 · Promotional Text ≤ 170 · Keywords ≤ 100 · Mô tả đầy đủ ≤ 4.000 ký tự.

---

## 1. Thông tin định danh, Danh mục & Phân loại độ tuổi

| Trường khai báo | Giá trị bản cuối | Kiểm đếm & Căn cứ |
|---|---|---|
| **Tên ứng dụng (App Name — ≤ 30 ký tự)** | **VI:** `Yubao Lang: Trung · Anh · Nhật` *(30/30 ký tự)* — hoặc bản gọn `Yubao Lang` *(10 ký tự)*<br>**EN:** `Yubao Lang: Chinese, EN & JP` *(28/30 ký tự)* | Không chứa nhãn hiệu đối thủ, không nhồi từ khoá rác |
| **Phụ đề Apple (Subtitle — ≤ 30 ký tự)** | **VI:** `Học 3 ngoại ngữ cho người Việt` *(30/30 ký tự)*<br>**EN:** `Chinese, English & Japanese` *(27/30 ký tự)* | Rõ đối tượng & 3 ngôn ngữ thật |
| **Danh mục chính (Primary Category)** | **Education** *(Giáo dục)* | Khớp cả Google Play & Apple App Store |
| **Danh mục phụ (Apple Secondary)** | **Reference** *(Tham khảo)* hoặc để trống | Tuỳ chọn |
| **Phân loại độ tuổi (Age / Content Rating)** | **Apple:** `4+` (phù hợp trẻ em & người lớn)<br>**Google Play:** `PEGI 3` / `Everyone` (IARC). *(Lựa chọn có/không bật **Families Policy** cho trẻ `< 13` theo Phiếu chốt Mục 6 của `DE-XUAT-DONG-GOI-STORE.md`.)* | Đủ 4 nhóm tuổi `4-6`, `7-11`, `12+`, `adult` (`DT2-001`), cổng nội dung 4.324 mục (`DT2-004`), Cổng phụ huynh (`DT2-011`, `YL-140`) |
| **Giá & Mô hình kiếm tiền** | **Miễn phí (Free) · 0 quảng cáo · 0 mua hàng trong ứng dụng (0 IAP)** | Khớp `D-14` & `package.json` |
| **URL Chính sách riêng tư (Privacy Policy URL)** | **`https://yubao.online/privacy`** *(trang HTML tĩnh `public/privacy/index.html` vừa tạo ở `29561788`, song song `#/privacy` trong app)* | Bot kiểm duyệt đọc thẳng HTML tĩnh không cần chạy JS |
| **URL Xoá tài khoản / Tuỳ chọn riêng tư** | **`https://yubao.online/privacy`** & trong app **`#/for-parents`** / **`#/profile`** | Đã có `DeleteAccountModal.ts` (`64b9578d`) + `deleteAccountCompletely()` (`4081c26d`) |

---

## 2. Bản Tiếng Việt (thị trường chính Việt Nam)

### 2.1 Mô tả ngắn (Google Play Short Description — 79/80 ký tự)
> Học Tiếng Trung, Anh, Nhật cho người Việt: ôn FSRS, viết nét Hán, an toàn trẻ.

*(Đã đồng bộ 1–1 với `public/manifest.webmanifest:4` sau commit `29561788`.)*

### 2.2 Promotional Text (Apple — 162/170 ký tự)
> Vào học ngay Bài 1 không cần tạo tài khoản! Lộ trình 4 chặng Tiếng Trung · Anh · Nhật có phiên âm rõ ràng, lịch ôn khoa học FSRS và chế độ riêng an toàn cho trẻ.

### 2.3 Mô tả đầy đủ (Full Description — ~2.580 / 4.000 ký tự)

```text
Yubao Lang là ứng dụng tự học Tiếng Trung, Tiếng Anh và Tiếng Nhật được thiết kế riêng cho người học Việt Nam — từ trẻ nhỏ mới làm quen đến người lớn học giao tiếp hằng ngày. Ứng dụng hoàn toàn miễn phí, không quảng cáo và cho phép vào học ngay Bài 1 ở Chế độ Khách mà không cần đăng ký tài khoản.

VÌ SAO CHỌN YUBAO LANG?

1. BA NGÔN NGỮ TRONG MỘT LỘ TRÌNH 4 CHẶNG RÕ RÀNG
• Tiếng Trung: luôn bật Pinyin cho người mới, giải thích bộ thủ, luyện viết đúng thứ tự nét trên 1.590 chữ Hán và luyện nghe phân biệt thanh điệu.
• Tiếng Anh: tích hợp bảng 44 âm IPA kèm âm thanh mẫu, luyện nghe hiểu, ghép câu và tình huống giao tiếp đời sống.
• Tiếng Nhật: làm quen trọn bộ bảng chữ cái Hiragana, Katakana, Kanji kèm bật/tắt Furigana linh hoạt.

2. PHƯƠNG PHÁP LUYỆN TẬP KHOA HỌC, ĐO TIẾN ĐỘ TRUNG THỰC
• Lịch ôn lặp lại ngắt quãng FSRS: tự động nhắc ôn đúng từ sắp quên ngay trong bài học hằng ngày và phòng Ôn tập riêng.
• Vòng nghe chuẩn 4 bước & 28 bài chép chính tả: nghe mù trước, chép lại (hoặc chạm thẻ cho trẻ 4–11 tuổi), đối chiếu từng chữ và nghe lại tốc độ chuẩn 1,0×.
• Thư viện hơn 17.800 đoạn âm thanh giọng đọc neural rõ ràng (có chế độ nghe chậm 0,75×), cùng Đài Radio & Truyện ngắn tự động gợi ý các bài đạt ≥ 95% từ bạn đã học.
• Bài tập Tự tạo câu (Free Production): luyện đặt câu của riêng mình theo từ vựng và cấu trúc ngữ pháp vừa học thay vì học vẹt.
• Theo dõi Tiến độ 3 lớp minh bạch (Đã học qua · Đã kiểm chứng · Làm được gì) cùng Bài kiểm tra 4 kỹ năng nội bộ (lưu ý: kết quả dùng để tự đánh giá trong chương trình Yubao Lang, không thay thế chứng chỉ khảo thí chính thức).

3. THIẾT KẾ AN TOÀN CHO TRẺ EM & TIỆN LỢI CHO PHỤ HUYNH
• 4 chế độ độ tuổi riêng biệt:
  – Nhóm 4–6 tuổi: học bằng nghe tiếng và chạm hình kích thước lớn, không bắt gõ chữ hay viết nét, nhắc nghỉ nhẹ sau 8 phút.
  – Nhóm 7–11 tuổi: tự động ẩn nội dung công sở/người lớn, không có bảng xếp hạng đối thủ ảo, nhắc nghỉ sau 15 phút.
  – Nhóm 12+ và Người lớn: mở rộng đầy đủ lộ trình, đọc hiểu và luyện gõ câu.
• Khu vực Phụ huynh bảo vệ bằng Cổng phụ huynh: quản lý nhiều hồ sơ con tách biệt trên cùng thiết bị, xem tổng kết tuần dễ hiểu, đặt giới hạn thời gian mềm và in phiếu bài tập ôn ở nhà không màn hình.

4. TÔN TRỌNG QUYỀN RIÊNG TƯ
• Chế độ Khách lưu toàn bộ tiến độ cục bộ trên thiết bị (có mã hoá bảo vệ khóa nhạy cảm); hỗ trợ xuất/nhập tệp sao lưu JSON bất cứ lúc nào.
• Tuỳ chọn đăng nhập đồng bộ đa thiết bị kèm đồng ý tường minh, Cổng phụ huynh trước khi tạo tài khoản cho trẻ em và nút Xoá vĩnh viễn tài khoản ngay trong ứng dụng.
• Bản thu giọng tự nghe chỉ lưu tạm trong bộ nhớ RAM và tự xoá ngay khi rời bài (0 giây trên máy chủ); tính năng nhận dạng giọng nói Web Speech mặc định TẮT với mọi hồ sơ trẻ em.
```

### 2.4 Từ khoá Tiếng Việt (Apple Keywords — 98/100 ký tự)
`học tiếng trung,tiếng anh,tiếng nhật,pinyin,hán tự,viết chữ hán,kanji,kana,ipa,fsrs,trẻ em,tự học`

---

## 3. Bản Tiếng Anh (English — International Store Listing)

### 3.1 Short Description (Google Play — 78/80 chars)
> Learn Chinese, English & Japanese for Vietnamese learners. FSRS & kid-safe!

### 3.2 Promotional Text (Apple — 166/170 chars)
> Start Lesson 1 immediately in Guest Mode—no signup wall! Structured Chinese, English & Japanese paths with FSRS spaced repetition, Hanzi strokes & kid-safe profiles.

### 3.3 Full Description (English — ~2.450 / 4.000 chars)

```text
Yubao Lang is a structured language-learning app built for Vietnamese learners studying Mandarin Chinese, English, and Japanese—from young beginners to adults practicing daily communication. It is completely free, ad-free, and lets you start Lesson 1 immediately in Guest Mode with no account required.

KEY FEATURES

1. THREE LANGUAGES, FOUR PROGRESSIVE STAGES EACH
• Mandarin Chinese: Beginner-friendly Pinyin shown by default, radical breakdowns, interactive stroke-order practice for 1,590 characters, and tone-aware listening & Pinyin drills.
• English: Interactive 44-sound IPA phonics reference, listening comprehension, and everyday sentence practice.
• Japanese: Complete Hiragana and Katakana practice, Kanji modules, and toggleable Furigana support.

2. EVIDENCE-BASED PRACTICE & HONEST PROGRESS TRACKING
• FSRS Spaced Repetition: Schedules reviews right before you forget inside daily lessons and the Review queue.
• 4-Step Listening Cycle & 28 Dictation Drills: Blind listening first, response/dictation (with tap tiles for ages 4–11), word-by-word diff, and 1.0× replay.
• 17,800+ clear neural audio clips with 0.75× slow playback, plus Radio dialogues and bilingual short stories sorted by vocabulary coverage (highlighting stories with ≥ 95% familiar words).
• Free Sentence Production: Practice writing your own sentences using newly learned words and grammar patterns.
• Transparent 3-Layer Progress Tracking (Covered · Verified · Can-Do) and 4-skill internal checks (for self-assessment inside Yubao Lang only—not an official standardized exam certificate).

3. THOUGHTFULLY BUILT FOR KIDS & PARENTS
• Four age-adapted modes:
  – Ages 4–6: Audio-first tap-and-listen lessons with large touch targets, no mandatory typing or writing, and gentle 8-minute break reminders.
  – Ages 7–11: Filters out adult/workplace topics, hides social leaderboards, and suggests breaks after 15 minutes.
  – Ages 12+ & Adults: Unlocks full typing, reading, and advanced tracks.
• Parental-gated Parent Area: Manage separate child profiles on a shared device, view plain-language weekly summaries, set soft time limits, and print screen-free home review worksheets.

4. PRIVACY-FIRST BY DESIGN
• Zero ads, zero third-party analytics trackers, and zero in-app purchases.
• Local-first Guest Mode with encrypted local storage and manual JSON backup export/import.
• Optional cloud sync with explicit un-ticked privacy consent, Parental Gate before child account setup, and full in-app permanent account & data deletion.
• Practice voice recordings stay strictly in temporary device RAM (0 seconds on our servers) and are auto-purged when leaving a question or screen; external Web Speech recognition is OFF by default for all child profiles.
```

### 3.4 Keywords — English (Apple Keywords — 97/100 chars)
`learn chinese,mandarin,pinyin,hanzi,japanese,kanji,kana,english,ipa,vietnamese,fsrs,kids,language`

---

## 4. Ghi chú cho Kiểm duyệt viên Store (App Review Notes — Apple & Google)

```text
APP REVIEW NOTES — YUBAO LANG

1. NO LOGIN REQUIRED (GUEST MODE DEFAULT)
- Reviewers can explore and complete lessons immediately without signing in: on Screen 1, pick any age band (e.g., "Người lớn / Adult" or "7–11 tuổi / Ages 7–11"), pick a language (Chinese, English, or Japanese), and tap "Vào Bài 1 ngay" (Start Lesson 1).
- Optional Demo Account (for testing Cloud Sync, Sign-Out & Account Deletion):
  • Email: [CẦN USER ĐIỀN: tài khoản test riêng không bật 2FA, vd reviewer-demo@yubao.online]
  • Password: [CẦN USER ĐIỀN: mật khẩu mạnh ≥ 8 ký tự]
  • Note: Explicit un-ticked privacy consent is required before login. Sign-out and 2-step permanent account deletion (DeleteAccountModal) are available in Profile (#/profile) and For Parents (#/for-parents).

2. MICROPHONE PERMISSION & VOICE PRIVACY (NSMicrophoneUsageDescription / RECORD_AUDIO)
- Purpose: Microphone access is requested ONLY when the learner explicitly taps "Record" on optional speaking cards for local playback (shadowing) or optional speech-to-text feedback.
- Speaking cards can be skipped or snoozed for 1 hour with zero penalty.
- Local WAV recordings stay strictly in volatile device RAM (max 1 active clip, zero-filled & URL-revoked on question change, unmount, pagehide, or after 5 minutes). Zero audio bytes are uploaded to Yubao servers.
- External Web Speech recognition (Apple/Google system service) is OFF by default for all child age bands (4–6, 7–11, 12+) and requires passing the Parental Gate.

3. PARENTAL GATE & KIDS COMPLIANCE (COPPA / DECREE 13)
- Sensitive settings (changing age band, enabling Web Speech, exporting/deleting data, Parent Area #/parents, and creating cloud accounts for 4–6 / 7–11 profiles) require passing a randomized arithmetic Parental Gate (ParentGateModal).
- Child profiles (4–6 and 7–11) automatically filter adult/workplace content, hide leaderboards, and contain zero third-party ads or analytics SDKs.

4. PRIVACY POLICY & SUPPORT
- Public Static Privacy Policy URL: https://yubao.online/privacy
- In-app Privacy Policy Route: https://yubao.online/#/privacy
- For Parents Transparency Page: https://yubao.online/#/for-parents
- Support & Privacy Contact: [CẦN USER ĐIỀN: xác nhận privacy@yubao.online hoạt động thật hoặc thay bằng email hỗ trợ thật]
```

---

## 5. Ghi chú kỹ thuật khớp theo phương án đóng gói (`DE-XUAT-DONG-GOI-STORE.md`)

### 5.1 Kênh Google Play — Android TWA (Phương án PA-1 khuyến nghị)
- **Đóng gói:** Bubblewrap / PWABuilder trỏ về `https://yubao.online/` + chứng thực `https://yubao.online/.well-known/assetlinks.json` (khớp SHA-256 Play App Signing) để ẩn thanh URL Chrome.
- **Lưu ý cho kiểm duyệt viên Play:** Ghi thêm 1 dòng vào Review Notes rằng toàn bộ hơn 17.800 đoạn âm thanh và 1.590 chữ viết nét tải động từ CDN `https://yubao.online` có bộ nhớ đệm cục bộ (Service Worker), và đăng nhập Google chạy qua Chrome Custom Tab bảo mật.
- **Tài sản bắt buộc nộp kèm (`SPEC-ANH-STORE.md`):** `play-icon-512.png` (`512×512`), `feature-graphic-vi-1024x500.png` (`1024×500`), bộ 6 screenshots `1080×1920` (VI + EN).

### 5.2 Kênh Apple App Store — Capacitor iOS (Phương án PA-2 chặng sau)
- **Chuỗi xin quyền bắt buộc trong `Info.plist`:**
  - `NSMicrophoneUsageDescription` **(VI):** `"Yubao Lang cần quyền Micro chỉ khi bạn bấm Ghi âm để luyện đọc và nghe lại giọng phát âm của chính mình. Bản thu chỉ giữ tạm trong RAM và tự xoá ngay khi rời bài."`
  - `NSMicrophoneUsageDescription` **(EN):** `"Yubao Lang uses the microphone only when you tap Record to practice pronunciation and play back your own voice. Recordings stay temporarily in RAM and are automatically deleted when you leave the exercise."`
  - `NSSpeechRecognitionUsageDescription` **(VI):** `"Tuỳ chọn chuyển giọng nói thành chữ khi bạn chủ động bật chấm phát âm (mặc định tắt với hồ sơ trẻ em)."`
  - `NSSpeechRecognitionUsageDescription` **(EN):** `"Optional speech-to-text feedback only when you explicitly enable speech scoring (disabled by default for child profiles)."`
- **Tuân thủ Apple Guideline 4.8:** Nếu giữ nút *Tiếp tục với Google* trên bản iOS thì phải thêm nút *Sign in with Apple* ngang hàng; nếu chọn phương án tối giản cho bản iOS đầu tiên, ẩn nút Google Sign-In trong vỏ iOS (chỉ giữ Chế độ Khách + Email) và cập nhật lại dòng phương thức đăng nhập ở Mục 2.3 & 3.3 trước khi nộp.
- **Tài sản bắt buộc nộp kèm (`SPEC-ANH-STORE.md`):** `appstore-icon-1024.png` (`1024×1024` RGB không alpha), bộ 6 screenshots iPhone `6.9"` (`1320×2868` RGB không alpha) + iPad `13"` (`2064×2752` nếu hỗ trợ iPad).
