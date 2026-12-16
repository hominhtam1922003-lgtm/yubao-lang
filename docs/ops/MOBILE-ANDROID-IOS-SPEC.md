# Kiến Trúc Android + iOS & Quy Chuẩn Vượt Kiểm Định Apple App Store (Yubao Lang)

Tài liệu này tổng hợp thiết kế thực tế cho 2 tính năng cốt lõi (**Tra từ ngoài app** và **Phòng nghe Karaoke tắt màn hình**) trên cả **Android (Capacitor 7)** và **iOS (Capacitor 7 + Xcode)** cùng checklist vượt kiểm định Apple App Store Review (2026).

---

## 1. So sánh cơ chế hệ điều hành Android vs iOS

| Tính năng | Android (Capacitor 7 — **ĐÃ CODE SẴN TRONG REPO**) | iOS (Capacitor 7 + Xcode — **BẮT BUỘC LÀM TRÊN macOS**) |
|---|---|---|
| **Tra từ bôi đen ngoài app** | `ACTION_PROCESS_TEXT` ([ProcessTextActivity.java](../../android/app/src/main/java/online/yubao/lang/ProcessTextActivity.java)): bấm bôi đen ở Weibo/Chrome/Zalo → hiện mục `"Yubao"` cạnh Dịch/ChatGPT → thẻ nổi giải mã offline `zh-dictionary.ybc`. Không cần quyền Accessibility/Overlay. | iOS **không có** API chèn trực tiếp vào menu bôi đen của app khác. Cách chính thống duy nhất Apple duyệt: **Action Extension / Share Extension** (`NSExtensionActivationSupportsText = true`) — người học bôi đen → **Chia sẻ (Share)** → **Tra nhanh Yubao**. Trong nội bộ Yubao thì đã có `QuickLookupSheet.ts` + `installGlobalSelectionLookup()`. |
| **Lưu từ từ popup vào FSRS** | Ghi vào `SharedPreferences` (`yubao_quick_lookup_prefs`) → [YubaoQuickLookupPlugin.java](../../android/app/src/main/java/online/yubao/lang/YubaoQuickLookupPlugin.java) xả vào IndexedDB FSRS qua `nativeQuickLookup.ts`. | Ghi JSON vào **App Group** (`group.online.yubao.lang` via `UserDefaults(suiteName:)`) → plugin Swift `YubaoQuickLookupPlugin.swift` xả vào `nativeQuickLookup.ts` cùng contract `drainPendingSaves()` (0 sửa code Web!). |
| **Phát nền tắt màn hình** | [YubaoMediaService.java](../../android/app/src/main/java/online/yubao/lang/YubaoMediaService.java) (`foregroundServiceType="mediaPlayback"`) + `MediaSession` trong `audioPlayer.ts`. | Bật `UIBackgroundModes: ["audio"]` + cấu hình `AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)` + điều khiển màn hình khóa qua `MPNowPlayingInfoCenter` & `MPRemoteCommandCenter` (hoặc WebView `<audio>` + Media Session trên iOS 15.4+). |

---

## 2. Sáu cổng kiểm định Apple App Store Review dễ rớt nhất & Cách Yubao vượt qua 100%

### Cổng 1 — Guideline 4.2 (Minimum Functionality · Chống "WebView bọc web")
- **Vì sao hay bị từ chối:** App Capacitor chỉ bọc một trang web online, tắt mạng là trắng màn hình hoặc không có tính năng tận dụng iOS.
- **Cách Yubao vượt qua:**
  1. Đóng gói **100% lõi học offline** (`content/**/*.ybc`, `zh-dictionary.ybc`, `strokes/*.json`) ngay trong bundle iOS (`dist-app`), học bài + tra từ + tập viết nét + ôn FSRS chạy mượt khi bật Chế độ máy bay.
  2. Tích hợp **tính năng gốc iOS thật sự**: Action Extension tra từ từ Safari/ứng dụng khác, phát bài khóa khóa màn hình (`AVAudioSession` + `MPNowPlayingInfoCenter`), Haptic Feedback (`UIImpactFeedbackGenerator`), chấm phát âm mic gốc.
  3. **Ghi chú bắt buộc trong App Review Notes:** Liệt kê rõ các tính năng offline & native để reviewer test ngay trong 60 giây đầu.

### Cổng 2 — Guideline 2.5.4 (Multitasking & Background Audio)
- **Vì sao hay bị từ chối:** Khai báo `UIBackgroundModes = audio` trong `Info.plist` nhưng reviewer khóa màn hình không nghe thấy âm thanh thật hoặc thấy app phát âm thanh rỗng để giữ sống nền.
- **Cách Yubao vượt qua:**
  1. Chỉ kích hoạt `AVAudioSession.Category.playback` (mode `.spokenAudio`) **khi người học chủ động bấm Phát trong Phòng Nghe Karaoke** (`KaraokeListeningRoom.ts` → `notifyNativeBackgroundMediaStart()`).
  2. Khi người học bấm Dừng / đóng Phòng Nghe / hết hẹn giờ ngủ → gọi `setActive(false, options: .notifyOthersOnDeactivation)` trả lại quyền âm thanh cho Spotify/Podcast của máy.
  3. Trong **App Review Notes**, ghi rõ đường dẫn kiểm thử: *"Open Nghe & Đọc -> Hội thoại & Truyện -> Tap 'Phát tất cả' -> Lock the iPhone screen -> Spoken language lessons continue playing with Lock Screen controls (Play/Pause/Next/Previous)."*

### Cổng 3 — Guideline 4.8 (Sign in with Apple — BẮT BUỘC NẾU CÓ GOOGLE LOGIN)
- **Cạm bẫy chí mạng:** Yubao đang có nút **Đăng nhập bằng Google** (`authService.ts`). Apple **từ chối tự động 100%** mọi app iOS có bên thứ 3 đăng nhập (Google/Facebook) mà **không có Sign in with Apple** tương đương!
- **Bắt buộc làm khi build bản iOS:**
  - Bật **Sign in with Apple** trong Firebase Auth Console + Xcode Capabilities (`Sign in with Apple`).
  - Dùng `@capacitor-community/apple-sign-in` (hoặc plugin Swift `ASAuthorizationAppleIDProvider`) hiển thị nút **Tiếp tục với Apple** ngang hàng với nút Google trên iOS (`isCapacitorIosRuntime()`).
  - Duy trì chế độ **Học không cần đăng nhập (Guest mode)** — Apple chấm điểm rất cao (Guideline 5.1.1(v)).

### Cổng 4 — Guideline 5.1.1(v) (Account Deletion) & Quyền riêng tư (`PrivacyInfo.xcprivacy`)
- **Đã có sẵn trong Yubao:** `DeleteAccountModal.ts` cho phép người dùng tự xóa tài khoản ngay trong app (`Profile -> Gia đình & Hệ thống`). Cần đảm bảo khi build iOS, xóa tài khoản Sign in with Apple có gọi revoke token Apple theo quy định mới.
- **Bắt buộc thêm `PrivacyInfo.xcprivacy` vào Target chính + Target Action Extension:**
  - `NSPrivacyTracking`: `false` (Yubao không quảng cáo, không theo dõi chéo app — không cần popup ATT!).
  - `NSPrivacyAccessedAPITypes`: khai báo lý do chuẩn `CA92.1` cho `NSPrivacyAccessedAPICategoryUserDefaults` (lưu hàng đợi từ đã lưu qua App Group) và `C617.1` cho `FileTimestamp` (nếu Capacitor đọc cache).
  - Khai báo `NSMicrophoneUsageDescription` bằng tiếng Việt rõ ràng: *"Yubao Lang cần micro để thu âm và chấm phát âm, thanh điệu ngay trên thiết bị khi bạn bấm nút Micro trong bài học."*

### Cổng 5 — Guideline 1.3 (Kids Category & Nội dung theo nhóm tuổi)
- Yubao có chế độ 4–6 / 7–11 / 12+ (`ageBandPolicy.ts`) + cổng phụ huynh (`ParentGateModal.ts`).
- **Lưu ý khi nộp App Store:** **KHÔNG chọn Kids Category** (vì Kids Category cấm gần như mọi link ngoài, AI chat mở và Google login); để phân loại **4+** chuẩn giáo dục kèm mô tả rõ cơ chế `ParentGateModal` + lọc nội dung theo độ tuổi (`ageContentGate.ts`).

### Cổng 6 — Guideline 3.1.1 (Thanh toán / Miễn phí) & Bản quyền HSK
- Yubao miễn phí 100%, không thu phí ngoài app (không có link mua gói Pro bên ngoài) → **0 rủi ro rớt Guideline 3.1.1**.
- Toàn bộ giao diện tra từ (`dictionaryLookupService.ts`, `DictionaryScreen.ts`, `ProcessTextActivity.java`) đã đổi nhãn cấp độ sang **`Chặng 1–4` / `Bậc 1–6`**, không dùng thương hiệu/logo HSK độc quyền làm tên app hay biểu tượng chính.

---

## 3. Bộ khung Swift chuẩn cho iOS Action Extension & Audio Session (sẵn sàng chép vào `ios/` trên macOS)

Khi khởi tạo project iOS trên máy Mac (`npx cap add ios`):
1. Bật **App Groups** (`group.online.yubao.lang`) cho cả target `App` và target `YubaoLookupExtension` (Action Extension).
2. Thêm `UIBackgroundModes -> audio` vào `ios/App/App/Info.plist`.
3. Tạo `YubaoQuickLookupPlugin.swift` cài cùng 4 method (`drainPendingSaves`, `consumeInitialLookup`, `startMediaService`, `stopMediaService`) đọc từ `UserDefaults(suiteName: "group.online.yubao.lang")` và kích hoạt `AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio)`.
4. Trong `YubaoLookupExtension`, đọc `NSExtensionContext` (`UTType.plainText`), giải mã bản copy `zh-dictionary.ybc` (cùng thuật toán XOR `YBC1` 20 dòng), hiển thị thẻ nổi SwiftUI (Từ / Pinyin / Hán–Việt / Chip từ / Nghe / Lưu vào `UserDefaults(suiteName: "group.online.yubao.lang")` / Mở app qua URL scheme `yubao://dictionary?q=...`).

> **Nhờ dùng chung 1 contract `Capacitor.Plugins.YubaoQuickLookup` trong `src/services/nativeQuickLookup.ts`**, toàn bộ tầng Web/TypeScript đã sẵn sàng 100% cho cả Android lẫn iOS mà không cần sửa lại logic đồng bộ FSRS.
