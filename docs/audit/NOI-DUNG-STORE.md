# BỘ NỘI DUNG ĐĂNG STORE (GOOGLE PLAY & APPLE APP STORE) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `23376c15`).
- **Nguyên tắc biên soạn (tuân thủ `D-01 → D-14`, Apple Guideline 2.3/4.1, Google Play Metadata Policy):**
  1. **Chỉ mô tả tính năng THẬT đang chạy trong mã nguồn:** 0 nhắc tên đối thủ thương hiệu (*không dùng "Duolingo"*), 0 hứa "AI Voice Call đã mở" (hiện đang ở trạng thái "Sắp ra mắt"), 0 hứa "chấm thanh điệu AI tự động" (chờ `YL-144`/`D-08`), 0 gán nhãn "cấp chứng chỉ HSK/CEFR/JLPT" (`D-09`/`D-10`, `YL-042`).
  2. **Không nói quá về âm thanh:** Kho âm thanh gồm **> 17.800 tệp MP3 tổng hợp bằng giọng neural chất lượng cao** được kiểm duyệt tốc độ, âm lượng và đối chiếu nhận dạng tiếng nói (không tuyên bố "100% giọng thu người bản xứ" theo `DT2-051` đã đóng).
  3. **Bám sát giới hạn ký tự của 2 kho ứng dụng:**
     - Google Play: Tên ≤ 30 ký tự · Mô tả ngắn ≤ 80 ký tự · Mô tả đầy đủ ≤ 4.000 ký tự.
     - Apple App Store: Tên ≤ 30 ký tự · Phụ đề (Subtitle) ≤ 30 ký tự · Promotional Text ≤ 170 ký tự · Keywords ≤ 100 ký tự · Mô tả đầy đủ ≤ 4.000 ký tự.

---

## 1. Thông tin định danh, Danh mục & Phân loại độ tuổi

| Trường khai báo | Giá trị đề xuất | Ghi chú kiểm chứng |
|---|---|---|
| **Tên ứng dụng (App Name — ≤ 30 ký tự)** | `Yubao Lang: Trung · Anh · Nhật` *(30 ký tự)* hoặc bản ngắn: `Yubao Lang` *(10 ký tự)* | Bản Tiếng Anh (EN): `Yubao Lang: Chinese, EN & JP` *(28 ký tự)* |
| **Phụ đề Apple (Subtitle — ≤ 30 ký tự)** | **VI:** `Học 3 ngoại ngữ cho người Việt` *(30 ký tự)*<br>**EN:** `Chinese, English & Japanese` *(27 ký tự)* | Không chứa từ khoá đối thủ hay cam kết chứng chỉ |
| **Danh mục chính (Primary Category)** | **Education** *(Giáo dục)* | Khớp cả Apple App Store & Google Play |
| **Danh mục phụ (Apple Secondary)** | **Reference** *(Tham khảo)* hoặc để trống | Tuỳ chọn |
| **Phân loại độ tuổi (Age / Content Rating)** | **Apple:** `4+` (Made for Kids / Mixed Audience phù hợp trẻ em & người lớn)<br>**Google Play:** `PEGI 3` / `Everyone` (IARC) — **Target Audience:** Cả gia đình (bao gồm trẻ em 4–12 tuổi và người lớn) | Có 4 nhóm tuổi `4-6`, `7-11`, `12+`, `adult` (`DT2-001`), cổng lọc nội dung trẻ (`DT2-004`), Cổng phụ huynh (`DT2-011`) |
| **Giá & Mô hình kiếm tiền** | **Miễn phí (Free) · 0 quảng cáo · 0 mua hàng trong ứng dụng (0 IAP)** | Khớp `D-14` & `package.json` (0 SDK ads/IAP) |

---

## 2. Bản Tiếng Việt (thị trường chính Việt Nam)

### 2.1 Mô tả ngắn (Google Play Short Description — 79/80 ký tự)
> Học Tiếng Trung, Anh, Nhật cho người Việt: ôn FSRS, viết nét Hán, an toàn trẻ.

### 2.2 Promotional Text (Apple — 162/170 ký tự)
> Vào học ngay Bài 1 không cần tạo tài khoản! Lộ trình 4 chặng Tiếng Trung · Anh · Nhật có phiên âm rõ ràng, lịch ôn khoa học FSRS và chế độ riêng an toàn cho trẻ.

### 2.3 Mô tả đầy đủ (Full Description — ~2.350 / 4.000 ký tự)

```text
Yubao Lang là ứng dụng tự học Tiếng Trung, Tiếng Anh và Tiếng Nhật được thiết kế riêng cho người học Việt Nam — từ trẻ nhỏ mới làm quen đến người lớn học giao tiếp hằng ngày. Ứng dụng hoàn toàn miễn phí, không quảng cáo và cho phép vào học ngay Bài 1 ở Chế độ Khách mà không cần đăng ký tài khoản.

VÌ SAO CHỌN YUBAO LANG?

1. BA NGÔN NGỮ TRONG MỘT LỘ TRÌNH RÕ RÀNG
• Tiếng Trung (4 chặng từ cơ bản đến trung cấp): luôn bật Pinyin cho người mới, giải thích bộ thủ, luyện viết đúng thứ tự nét trên 1.580+ chữ Hán và phân biệt biến điệu thanh điệu.
• Tiếng Anh (4 chặng): tích hợp bảng 44 âm IPA kèm âm thanh mẫu, luyện nghe hiểu và ghép câu theo tình huống đời sống.
• Tiếng Nhật (4 chặng): làm quen trọn bộ bảng chữ cái Hiragana, Katakana, Kanji kèm bật/tắt Furigana linh hoạt.

2. PHƯƠNG PHÁP ÔN TẬP KHOA HỌC, KHÔNG GÂY ÁP LỰC
• Lịch ôn lặp lại ngắt quãng FSRS: tự động nhắc ôn đúng từ sắp quên ngay trong bài học hằng ngày và phòng Ôn tập riêng.
• Thư viện hơn 17.800 đoạn âm thanh giọng đọc chuẩn tốc độ theo cấp độ (có chế độ nghe chậm rõ ràng cho câu dài).
• Phản hồi gợi mở giúp tự sửa lỗi sai thay vì lộ đáp án ngay; chấm chính tả Pinyin có kiểm dấu thanh chuẩn xác.
• Phòng Đài Radio, Truyện ngắn song ngữ và Bài kiểm tra tổng hợp nội bộ 4 kỹ năng giúp tự đánh giá tiến độ học (lưu ý: điểm số dùng để theo dõi tiến độ nội bộ trong ứng dụng, không thay thế chứng chỉ khảo thí chính thức).

3. THIẾT KẾ AN TOÀN CHO TRẺ EM & TIỆN LỢI CHO PHỤ HUYNH
• 4 chế độ độ tuổi riêng biệt:
  – Nhóm 4–6 tuổi: học bằng nghe tiếng và chạm hình kích thước lớn, không bắt gõ chữ hay viết nét, nhắc nghỉ nhẹ sau 8 phút.
  – Nhóm 7–11 tuổi: tự động ẩn nội dung công sở/người lớn, không có bảng xếp hạng đối thủ ảo, nhắc nghỉ sau 15 phút.
  – Nhóm 12+ và Người lớn: mở rộng đầy đủ lộ trình, đọc hiểu và luyện gõ câu.
• Khu vực Phụ huynh bảo vệ bằng Cổng phụ huynh: quản lý nhiều hồ sơ con tách biệt trên cùng một thiết bị, xem tổng kết tuần bằng ngôn ngữ dễ hiểu, đặt giới hạn thời gian mềm và in phiếu bài tập ôn ở nhà không màn hình.

4. TÔN TRỌNG QUYỀN RIÊNG TƯ
• Chế độ Khách lưu toàn bộ tiến độ cục bộ trên thiết bị (có mã hoá bảo vệ khóa nhạy cảm); hỗ trợ xuất/nhập tệp sao lưu JSON bất cứ lúc nào.
• Tuỳ chọn đăng nhập (Google / Email / SMS) để đồng bộ tiến độ giữa nhiều thiết bị và hỗ trợ xoá dữ liệu/tài khoản minh bạch.
• Bản thu giọng tự nghe chỉ lưu tạm trong bộ nhớ RAM và tự xoá ngay khi rời bài; tính năng nhận dạng giọng nói Web Speech mặc định TẮT với mọi hồ sơ trẻ em.
```

### 2.4 Từ khoá đề xuất — Tiếng Việt (Apple Keywords ≤ 100 ký tự)
`học tiếng trung,tiếng anh,tiếng nhật,pinyin,hán tự,viết chữ hán,kanji,kana,ipa,fsrs,trẻ em,tự học` *(98/100 ký tự)*

---

## 3. Bản Tiếng Anh (English — International Store Listing)

### 3.1 Short Description (Google Play — 78/80 chars)
> Learn Chinese, English & Japanese for Vietnamese learners. FSRS & kid-safe!

### 3.2 Promotional Text (Apple — 166/170 chars)
> Start Lesson 1 immediately in Guest Mode—no signup wall! Structured Chinese, English & Japanese paths with FSRS spaced repetition, Hanzi strokes & kid-safe profiles.

### 3.3 Full Description (English — ~2.250 / 4.000 chars)

```text
Yubao Lang is a structured language-learning app for Vietnamese learners studying Mandarin Chinese, English, and Japanese—from young beginners to adults building daily communication skills. It is completely free, ad-free, and lets you jump straight into Lesson 1 in Guest Mode without creating an account.

KEY FEATURES

1. THREE LANGUAGES, FOUR PROGRESSIVE STAGES EACH
• Mandarin Chinese: Beginner-friendly Pinyin shown by default, radical breakdowns, interactive stroke-order practice for 1,580+ characters, tone-aware Pinyin checking, and listening drills.
• English: Interactive 44-sound IPA phonics reference, listening comprehension, and everyday sentence building.
• Japanese: Complete Hiragana and Katakana practice, Kanji modules, and toggleable Furigana support.

2. EVIDENCE-BASED PRACTICE WITHOUT FRUSTRATION
• FSRS Spaced Repetition: Schedules reviews at the right moment inside both daily lessons and the dedicated Review queue.
• 17,800+ clear neural audio clips with slow-playback options for longer sentences.
• Prompt-first error feedback that helps learners self-correct instead of just showing the answer.
• Radio dialogues, bilingual short stories, and 4-skill internal progress checks to track what you have covered and verified inside the app (for self-assessment only, not an official standardized exam certificate).

3. THOUGHTFULLY BUILT FOR KIDS & PARENTS
• Four age-adapted modes:
  – Ages 4–6: Audio-first tap-and-listen lessons with extra-large touch targets, no mandatory typing or writing, and gentle 8-minute break reminders.
  – Ages 7–11: Filters out adult/workplace topics, hides social leaderboards, and suggests breaks after 15 minutes.
  – Ages 12+ & Adults: Unlocks full typing, reading, and advanced tracks.
• Parental-gated Parent Area: Manage separate child profiles on a shared device, view plain-language weekly summaries, set soft time limits, and print screen-free home review worksheets.

4. PRIVACY-FIRST BY DESIGN
• Zero ads, zero third-party analytics trackers, and zero in-app purchases.
• Local-first Guest Mode with encrypted local storage and manual JSON export/import.
• Optional cloud sync (Google, Email, or SMS) with full data & account deletion support.
• Practice voice recordings stay strictly in temporary device RAM and are auto-purged when leaving a question or screen; external Web Speech recognition is OFF by default for all child profiles and requires passing a Parental Gate.
```

### 3.4 Keywords — English (Apple Keywords ≤ 100 chars)
`learn chinese,mandarin,pinyin,hanzi,japanese,kanji,kana,english,ipa,vietnamese,fsrs,kids,language` *(97/100 chars)*

---

## 4. Ghi chú cho Kiểm duyệt viên Store (App Review Notes — Apple & Google)

```text
APP REVIEW NOTES — YUBAO LANG

1. NO LOGIN REQUIRED (GUEST MODE DEFAULT)
- Reviewers can start learning immediately without signing in: on Screen 1, select any age band (e.g., "Người lớn / Adult" or "7–11 tuổi / Ages 7–11"), pick a language (Chinese, English, or Japanese), and tap "Vào Bài 1 ngay" (Start Lesson 1).
- Optional Demo Account (if reviewer wishes to test Cloud Sync & Account Deletion):
  • Email: [CẦN USER ĐIỀN: tạo 1 tài khoản email test riêng không chứa dữ liệu cá nhân thật, vd reviewer-demo@yubao.online]
  • Password: [CẦN USER ĐIỀN: mật khẩu mạnh ≥ 8 ký tự]
  • Note: Sign-out and permanent account deletion can be tested from Profile (#/profile) and For Parents (#/for-parents).

2. MICROPHONE PERMISSION & VOICE PRIVACY (NSMicrophoneUsageDescription / RECORD_AUDIO)
- Purpose: Microphone access is used strictly when the learner explicitly taps "Record" on optional speaking-practice cards to record their own voice for instant local playback (shadowing) and optional speech-to-text feedback.
- Speaking exercises can be skipped or snoozed for 1 hour at any time with zero penalty.
- Local WAV recordings are kept ONLY in volatile browser/app RAM (max 1 active clip, auto-purged & zero-filled on question change, unmount, background/pagehide, or after 5 minutes). Zero audio bytes are uploaded to Yubao servers.
- External Web Speech recognition (Apple/Google system service) is OFF by default for all child age bands (4–6, 7–11, 12+) and cannot be enabled without passing the Parental Gate.

3. PARENTAL GATE & KIDS COMPLIANCE
- Sensitive settings (changing age band, enabling Web Speech, exporting/deleting data, accessing the Parent Area #/parents, and creating cloud accounts for child profiles) are protected behind a randomized arithmetic Parental Gate (ParentGateModal).
- For child profiles (4–6 and 7–11): adult/business tracks and social leaderboards are automatically hidden, and zero third-party ads or analytics SDKs exist in the app.

4. PRIVACY POLICY & SUPPORT
- Public Privacy Policy URL: https://yubao.online/#/privacy [chỉ nộp sau khi hoàn tất SPEC-YL-141]
- For Parents Transparency Page: https://yubao.online/#/for-parents
- Support Contact: [CẦN USER ĐIỀN: email hỗ trợ]
```

### Chuỗi xin quyền Micro gợi ý cho bản đóng gói Native (nếu bọc iOS/Android)
- **iOS `NSMicrophoneUsageDescription` (VI):** `"Yubao Lang cần quyền Micro chỉ khi bạn bấm Ghi âm để luyện đọc và nghe lại giọng phát âm của chính mình. Bản thu chỉ giữ tạm trong RAM và tự xoá ngay khi rời bài."`
- **iOS `NSMicrophoneUsageDescription` (EN):** `"Yubao Lang uses the microphone only when you tap Record to practice pronunciation and play back your own voice. Recordings stay temporarily in RAM and are automatically deleted when you leave the exercise."`
- **iOS `NSSpeechRecognitionUsageDescription` (nếu dùng native Speech):** `"Tuỳ chọn chuyển giọng nói thành chữ khi bạn chủ động bật chấm phát âm (mặc định tắt với hồ sơ trẻ em)."`
