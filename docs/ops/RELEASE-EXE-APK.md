# Hướng dẫn Phát hành Windows EXE & Android APK (Yubao Lang — 0 đồng)

Tài liệu này hướng dẫn từng bước thiết lập chữ ký một lần và gắn tag `vX.Y.Z` để GitHub Actions tự động biên dịch `Yubao-Lang-Setup.exe` (Tauri 2) và `Yubao-Lang.apk` (Capacitor Android), đính kèm `SHA256SUMS.txt` lên GitHub Releases.

---

## 1. Tạo Android Keystore cố định (chỉ làm 1 lần duy nhất)

> **Quan trọng:** Tuyệt đối không commit file `.keystore` hoặc mật khẩu vào git. Cùng một `package = online.yubao.lang` + cùng một keystore mới cho phép cài đè APK bản mới mà **giữ nguyên toàn bộ dữ liệu học**.

1. Chạy lệnh tạo keystore (cần Java `keytool`):
   ```bash
   keytool -genkey -v -keystore yubao-release.keystore -alias yubao -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Xuất chuỗi Base64 để đưa vào GitHub Secrets:
   - Trên Windows PowerShell:
     ```powershell
     [Convert]::ToBase64String([IO.File]::ReadAllBytes("yubao-release.keystore")) | Set-Clipboard
     ```
   - Hoặc macOS/Linux:
     ```bash
     base64 -w 0 yubao-release.keystore
     ```
3. Lấy mã **SHA-256 fingerprint** của keystore để gắn vào **Firebase Console → Project Settings → Your Android app (`online.yubao.lang`)**:
   ```bash
   keytool -list -v -keystore yubao-release.keystore -alias yubao
   ```
   Copy dòng `SHA256: ...`, dán vào Firebase Console, rồi tạo/kiểm tra **OAuth 2.0 Web Client ID** (cho `VITE_GOOGLE_WEB_CLIENT_ID` để Android Credential Manager xác thực với Firebase).

---

## 2. Khai báo GitHub Repository Secrets

Vào GitHub Repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Bắt buộc cho | Ghi chú |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | APK | Chuỗi Base64 của `yubao-release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | APK | Mật khẩu keystore |
| `ANDROID_KEY_ALIAS` | APK | Tên alias (ví dụ `yubao`) |
| `ANDROID_KEY_PASSWORD` | APK | Mật khẩu khóa |
| `VITE_GOOGLE_WEB_CLIENT_ID` | APK (Google Credential Manager) | Web Client ID từ Firebase / Google Cloud (`...apps.googleusercontent.com`) |
| `VITE_FIREBASE_*`, `VITE_TURNSTILE_*` | EXE + APK | Đã có sẵn từ workflow `deploy-pages.yml` |
| `TAURI_SIGNING_PRIVATE_KEY` | Auto-updater EXE *(tuỳ chọn)* | Sinh bằng `npx tauri signer generate -w tauri-signing.key` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Auto-updater EXE *(tuỳ chọn)* | Mật khẩu key Tauri |
| `TAURI_SIGNING_PUBLIC_KEY` | Auto-updater EXE *(tuỳ chọn)* | Public key tương ứng để nhúng `latest.json` |

---

## 3. Quy trình phát hành bản mới (`vX.Y.Z`)

1. Đồng bộ số phiên bản semver (nếu nâng từ `1.0.0` lên `1.0.1`):
   ```bash
   node scripts/sync-native-version.mjs --version 1.0.1 --write-pkg
   ```
   (`versionCode` Android tự tăng đơn điệu: `1.0.0 → 10000`, `1.0.1 → 10001`, `1.1.0 → 10100`).
2. Commit thay đổi và đẩy lên `main` qua **GitHub Desktop → Push origin**.
3. Tạo tag & push tag:
   ```bash
   git tag v1.0.0
   ```
   Bấm Push tag trong GitHub Desktop — workflow `.github/workflows/release-native.yml` tự động chạy 3 job (`build-windows-exe`, `build-android-apk`, `publish-release`).
4. Sau khi xong, link tải trực tiếp luôn cố định tại:
   - Windows EXE: `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/Yubao-Lang-Setup.exe`
   - Android APK: `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/Yubao-Lang.apk`
   - Checksum: `https://github.com/hominhtam1922003-lgtm/yubao-lang/releases/latest/download/SHA256SUMS.txt`

---

## 4. Checklist nghiệm thu máy thật (Windows + Android)

1. **Cài sạch & Cài đè:** Cài `v1.0.0` → học 1 bài có XP/Ngọc/chuỗi → cài đè `v1.0.1` cùng keystore/appId → xác nhận còn nguyên XP/hồ sơ/thẻ FSRS.
2. **Windows SmartScreen:** Mở `Yubao-Lang-Setup.exe` → thấy cảnh báo xanh → bấm *More info → Run anyway* → cài đặt thành công.
3. **Đăng nhập:** Google (Windows mở trình duyệt ngoài + `yubao://auth/callback`; Android mở Credential Manager), Email + mật khẩu / OTP trong app.
4. **Mic chấm phát âm:** Nút micro xin quyền đúng lúc bấm (không xin lúc mở app); nói thử từ mẫu → chấm đúng & phát lại bản thu.
5. **Mở bài Offline:** Tắt Wi-Fi/4G → mở app → vào học bài đã tải/lõi `.ybc` + chữ nét Hán không crash.
6. **Tự cập nhật (Windows):** Chạy bản cũ có release mới → không cắt ngang giữa bài, chỉ hiện banner sau khi thoát bài học.
7. **Sáng/Tối & 3 nhóm tuổi:** Kiểm đủ giao diện Sáng/Tối và chế độ `4–6`, `7–11`, `12+`.
