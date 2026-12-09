# ĐẶC TẢ KỸ THUẬT — `YL-141`: TUÂN THỦ KỸ THUẬT NGHỊ ĐỊNH 13/2023/NĐ-CP VỀ BẢO VỆ DỮ LIỆU CÁ NHÂN

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `b09f94aa`, sau `DT2-001/002/003/011` ĐÃ ĐÓNG, `DT2-004/005/006/007` CHỜ NGHIỆM THU và `YL-133/134/136` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-141`** (**P1** — `SEC-12`: Rủi ro pháp lý Việt Nam — Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân).
- **Mã liên thông / hưởng lợi đồng thời:** `YL-140` (COPPA dữ liệu trẻ em — dùng chung cổng công khai `#/privacy`), `YL-135` (`D-13` vòng đời bản thu giọng nói trẻ em), `YL-096` (xoá tài khoản Firebase Auth `deleteUser()` + localStorage scoped).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-141`, `YL-140`, `YL-135`, `YL-096`, `D-02`, `D-05`, `D-13`).
  - Các điều khoản cốt lõi của **Nghị định 13/2023/NĐ-CP** tác động trực tiếp tới phần mềm:
    - **Điều 11 (Sự đồng ý của chủ thể dữ liệu):** Sự đồng ý phải được thể hiện rõ ràng, cụ thể, có thể kiểm chứng/in lại được; **im lặng hoặc không phản hồi KHÔNG được coi là đồng ý** (**cấm checkbox tick sẵn!**); phải đồng ý riêng theo từng mục đích (đăng nhập đồng bộ ≠ gửi giọng Web Speech ≠ thống kê ẩn danh `D-02`).
    - **Điều 12 & 13 (Rút lại sự đồng ý & Thông báo xử lý dữ liệu):** Thông báo một lần trước khi xử lý dữ liệu cá nhân; có cơ chế rút lại sự đồng ý dễ dàng như lúc đồng ý.
    - **Điều 16 (Xoá dữ liệu):** Có đường thực thi xoá dữ liệu và tài khoản triệt để trong vòng 72 giờ (app thực thi tức thì qua `YL-096`).
    - **Điều 20 (Dữ liệu cá nhân của trẻ em):** Yêu cầu sự đồng ý của cha/mẹ hoặc người giám hộ, và đối với trẻ **từ đủ 7 tuổi trở lên** cần minh bạch giải thích dễ hiểu cho cả cha/mẹ và trẻ; bảo vệ lợi ích tốt nhất của trẻ.
    - **Điều 25 (Chuyển dữ liệu cá nhân ra nước ngoài):** Công bố rõ dữ liệu tài khoản/sao lưu đi qua hạ tầng Firebase/Google (Hoa Kỳ/quốc tế) và giọng nói Web Speech (nếu tự bật) đi qua Apple/Google.

> **Ranh giới kỹ thuật vs thủ tục hành chính:** Đặc tả này phủ **100% lớp kỹ thuật & minh bạch trong phần mềm** để app sẵn sàng tuân thủ NĐ 13/2023/NĐ-CP. Phần **thủ tục pháp lý hành chính ngoài code** (lập & nộp Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân DPIA / Hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài gửi Cục An ninh mạng và phòng, chống tội phạm sử dụng công nghệ cao — A05, Bộ Công an trong 60 ngày kể từ khi xử lý chính thức, cùng địa chỉ liên hệ pháp nhân/cá nhân thật) là trách nhiệm của chủ sản phẩm (user) trước khi phát hành quy mô rộng.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống vi phạm NĐ 13/2023/NĐ-CP |
|---|---|---|---|
| Trang Chính sách bảo mật công khai | `src/router.ts:122-146` & quét `privacy` toàn `src/` | **Chưa có route `#/privacy`** và **chưa có `src/screens/PrivacyScreen.ts`** (mới có `#/for-parents` của `DT2-011` chỉ tập trung vào phụ huynh, chưa đủ 6 mục bắt buộc của Điều 13 & Điều 25 NĐ 13 và không có liên kết từ màn đăng nhập/Onboarding). | Không đáp ứng Điều 13 (thông báo trước khi thu thập) và Điều 25 (công bố chuyển dữ liệu ra nước ngoài). |
| Hộp kiểm đồng ý khi đăng ký/đăng nhập | `src/components/AuthModal.ts:105-173` | Cả 3 tab (`Google`, `Số ĐT SMS`, `Email`) **không có checkbox đồng ý chính sách bảo mật** và **không có liên kết tới `#/privacy`**. Bấm nút Google/SMS/Email gửi thẳng dữ liệu cá nhân (email/SĐT) lên Firebase mà chưa từng lấy sự đồng ý tường minh! | Vi phạm trực tiếp **Điều 11 NĐ 13/2023/NĐ-CP** (chưa lấy đồng ý tường minh không tick sẵn, không lưu bằng chứng đồng ý). |
| Lưu bằng chứng đồng ý & rút lại đồng ý | `src/services/db.ts:79-115` (`SettingsRecord`) | `SettingsRecord` chưa có trường `privacyConsentAt` (ISO timestamp theo `trustedClock`) và `privacyPolicyVersion` (ví dụ `'2026-12-v1'`); chưa có nút rút lại đồng ý cho các mục đích phụ (đồng bộ đám mây / gửi giọng Web Speech / thống kê ẩn danh). | Chưa chứng minh được "chủ thể dữ liệu đã đồng ý ở phiên bản nào, lúc nào" theo Điều 11 Khoản 5. |
| Vòng đời bản thu giọng nói (`YL-135` / `D-13`) | `src/services/recorder.ts:116, 191, 472` & `ForParentsScreen.ts:68` | `ForParentsScreen.ts:68` đã mô tả sơ bộ luồng Web Speech Apple/Google, nhưng `recorder.ts` chưa có hàm `purgeAllRecordedBuffers()` gọi ở mọi cleanup unmount của `DuoLessonScreen`/`LangLessonScreen` để đảm bảo **0 byte PCM/Blob còn sót trong RAM** khi chuyển bài/rời màn hình. | Còn hở kỹ thuật vòng đời dữ liệu sinh trắc học giọng nói (`YL-135` / `D-13`). |
| Xoá tài khoản toàn phần (`YL-096`) | `src/services/authService.ts` | Chưa gọi `deleteUser()` của Firebase Auth (đã đặc tả đầy đủ tại [SPEC-YL-096-XOA-TAI-KHOAN.md](SPEC-YL-096-XOA-TAI-KHOAN.md)). | Chưa hoàn tất quyền xoá dữ liệu theo Điều 16 NĐ 13. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Hằng số phiên bản chính sách & bằng chứng đồng ý (`src/services/privacyConsent.ts` + `src/services/db.ts`)

1. Thêm 2 trường tùy chọn (tương thích ngược 100%) vào `SettingsRecord` (`src/services/db.ts`), `TRACKED_SETTINGS_FIELDS` (`srsEngine.ts`), `securityGuard.ts` (validate) và `authService.ts` (LWW merge):
   ```ts
   export const CURRENT_PRIVACY_POLICY_VERSION = '2026-12-v1';

   // Trong SettingsRecord:
   privacyPolicyVersion?: string; // vd '2026-12-v1'
   privacyConsentAt?: string;     // ISO UTC từ getTrustedNowIso()
   ```
2. Tạo helper `src/services/privacyConsent.ts`:
   ```ts
   export interface PrivacyConsentRecord {
     accepted: boolean;
     policyVersion: string;
     consentedAt: string; // từ getTrustedNowIso()
     channel: 'google' | 'phone' | 'email';
   }

   /** Ghi nhận bằng chứng đồng ý trước khi gọi Firebase Auth (lưu cả localStorage thiết bị và SettingsRecord). */
   export async function recordPrivacyConsent(channel: 'google' | 'phone' | 'email'): Promise<PrivacyConsentRecord>;

   /** Kiểm tra đã đồng ý đúng phiên bản chính sách hiện hành chưa. */
   export function hasRecordedPrivacyConsent(settings?: Partial<SettingsRecord> | null): boolean;
   ```
3. **Bất biến chống tick sẵn (Điều 11 NĐ 13):** Trạng thái khởi tạo của checkbox đồng ý trong `AuthModal.ts` **LUÔN là `let consentChecked = false;`** (tuyệt đối không lưu `true` tự động cho phiên mở modal đăng ký mới khi chưa có `privacyConsentAt` hợp lệ).

### 2.2 Trang Chính sách Bảo vệ Dữ liệu Cá nhân công khai (`src/screens/PrivacyScreen.ts` + route `#/privacy`)

1. **Định tuyến công khai (`src/router.ts`):**
   - Thêm nhánh `else if (parts[0] === 'privacy')` ngay cạnh `for-parents` (`src/router.ts:134`).
   - Truy cập trực tiếp ở chế độ Khách **không cần đăng nhập** và **không bị đẩy sang Onboarding** (kể cả khi `needsOnboarding === true`, tương thích với việc bấm link `#/privacy` từ `AuthModal` hay `OnboardingScreen`).
2. **Đủ 6 mục bắt buộc theo Điều 13, Điều 20, Điều 25 NĐ 13/2023/NĐ-CP & COPPA (`YL-140`) bằng tiếng Việt rõ ràng:**
   - **Mục 1 (`data-privacy-sec="controller"`):** Đơn vị/Chủ dự án kiểm soát dữ liệu & đầu mối tiếp nhận yêu cầu bảo vệ dữ liệu cá nhân (đọc từ hằng số cấu hình tập trung `PRIVACY_CONTACT_EMAIL` / trang liên hệ để user điền 1 chỗ duy nhất trước khi mở rộng thương mại).
   - **Mục 2 (`data-privacy-sec="collected-data"`):** Bảng liệt kê từng loại dữ liệu:
     - Chế độ Khách (mặc định): 100% lưu cục bộ trên trình duyệt (`IndexedDB` / `localStorage`, mã hoá `ybsec1` AES-256-GCM cho khóa nhạy cảm — `YL-133`), **0 gửi về máy chủ**.
     - Khi tự nguyện đăng nhập: Email / SĐT / ID Google + bản sao lưu tiến độ học (`backup_v3`).
     - Không thu thập: vị trí GPS, danh bạ, quảng cáo, analytics/tracker bên thứ ba (`YL-138`).
   - **Mục 3 (`data-privacy-sec="voice-lifecycle"` — chốt công khai `D-13` / `YL-135`):**
     - Bản thu giọng tự nghe WAV / phân tích F0 (`YL-143`): **lưu 0 giây trên máy chủ Yubao**, chỉ nằm tạm trong bộ nhớ RAM của câu đang luyện và tự động huỷ (`URL.revokeObjectURL` + xoá `recordedBufferCache`) ngay khi chuyển câu hoặc rời bài học.
     - Chấm nói Web Speech API (tuỳ chọn riêng, **mặc định TẮT cho hồ sơ trẻ em** `DT2-007`): nếu tự bật qua Cổng phụ huynh, trình duyệt gửi đoạn thoại tới máy chủ Apple (Safari/iOS) hoặc Google (Chrome) để nhận dạng chữ.
   - **Mục 4 (`data-privacy-sec="cross-border"` — Điều 25):** Công bố rõ việc chuyển dữ liệu ra nước ngoài khi người dùng chủ động bật đồng bộ tài khoản (Google Firebase Authentication & Cloud Firestore — hạ tầng Google Cloud) hoặc truy cập tài nguyên tĩnh (GitHub Pages / Cloudflare nếu bật failover).
   - **Mục 5 (`data-privacy-sec="children"` — Điều 20 NĐ 13 & COPPA `YL-140`):** Chế độ nhóm tuổi (`4–6`, `7–11`, `12+`), Cổng phụ huynh (`DT2-011`), tắt mặc định Web Speech & thống kê ẩn danh (`D-02`), ẩn bảng xếp hạng & nội dung người lớn (`DT2-004`/`DT2-005`), nhắc rõ trẻ từ đủ 7 tuổi trở lên cùng cha/mẹ đọc mục tóm tắt dễ hiểu.
   - **Mục 6 (`data-privacy-sec="rights"` — Điều 9, 12, 16):** Các quyền truy cập, xuất JSON, chỉnh sửa, rút lại sự đồng ý (tắt Web Speech, đăng xuất ngừng đồng bộ, tắt telemetry opt-in `YL-146`) và xoá vĩnh viễn tài khoản/dữ liệu — gắn nút dẫn thẳng tới `#/for-parents` và `#/profile`.
3. **Hiển thị phiên bản & ngày cập nhật:** `Phiên bản chính sách: 2026-12-v1`.

### 2.3 Cổng đồng ý không tick sẵn trong `src/components/AuthModal.ts`

- Đặt khối hộp kiểm đồng ý **dùng chung cho cả 3 tab (`google`, `phone`, `email`)** ngay phía trên nút hành động chính:
  ```html
  <label data-auth-consent-wrap>
    <input type="checkbox" data-auth-consent-checkbox />
    <span>Tôi đã đọc và đồng ý với <a href="#/privacy" target="_blank" rel="noopener noreferrer" data-auth-privacy-link>Chính sách Bảo vệ Dữ liệu Cá nhân</a> (bao gồm việc lưu bản sao lưu tiến độ trên máy chủ Google Firebase ngoài Việt Nam). Nếu người học dưới 16 tuổi, thao tác này do cha/mẹ hoặc người giám hộ thực hiện.</span>
  </label>
  ```
- **Hành vi cưỡng chế cứng:**
  1. Mặc định khi mở modal: `consentChecked = false` (checkbox **KHÔNG** có thuộc tính `checked`).
  2. Toàn bộ 3 nút gửi dữ liệu (`[data-auth-google]`, `[data-send-sms]`, `[data-em-submit]`) ở trạng thái **`disabled`** khi `!consentChecked` (riêng luồng "Quên mật khẩu" `[data-em-reset]` cho phép dùng với tài khoản đã tồn tại, hoặc hiện gợi ý rõ ràng).
  3. Ngay cả khi test gọi handler click bằng script mà `!consentChecked`, handler phải chặn cứng và báo lỗi `"Vui lòng đọc và tích chọn đồng ý Chính sách Bảo vệ Dữ liệu Cá nhân trước khi tiếp tục."`, **0 lần gọi** `signInWithGoogle` / `sendPhoneSmsOtp` / `signUpWithEmail` / `signInWithEmail`.
  4. Khi người dùng tích chọn và đăng nhập/đăng ký thành công, gọi `recordPrivacyConsent(tab)` để lưu `privacyPolicyVersion` và `privacyConsentAt` (theo `trustedClock`).
- **Liên kết công khai tới `#/privacy`:** Gắn đường dẫn gọn `"Chính sách bảo mật"` ở cuối `OnboardingScreen.ts`, `ForParentsScreen.ts`, `ProfileScreen.ts` và `AuthModal.ts`.

### 2.4 Khoá kỹ thuật vòng đời RAM bản thu giọng nói (`YL-135` / `D-13`) trong `src/services/recorder.ts`

- Thêm hàm xuất công khai trong `src/services/recorder.ts`:
  ```ts
  /** Huỷ tức thì 100% Blob URL và AudioBuffer bản thu giọng trong RAM (chốt kỹ thuật D-13 / YL-135). */
  export function purgeAllRecordedBuffers(): number;
  export function getRecordedBufferCacheSizeForTests(): number;
  ```
- Gọi `purgeAllRecordedBuffers()` trong:
  1. Hàm cleanup unmount của `DuoLessonScreen.ts` và `LangLessonScreen.ts` (mọi lối thoát màn hình).
  2. Mỗi khi chuyển sang câu hỏi mới có tạo bản thu mới (đảm bảo tối đa chỉ giữ bản thu của câu hiện tại, 0 tích luỹ qua nhiều câu).
  3. Trong `signOutAccount()` và `deleteAccountCompletely()` (`YL-096`).

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ UI & cổng công khai)* | Màn hình, modal & recorder cleanup | `src/screens/PrivacyScreen.ts` *(mới)*, `src/router.ts`, `src/components/AuthModal.ts`, `src/screens/ForParentsScreen.ts`, `src/screens/OnboardingScreen.ts`, `src/screens/ProfileScreen.ts`, `src/services/recorder.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/services/yl141PrivacyDecree13.test.ts` *(mới)* | 1. Dựng `PrivacyScreen.ts` đủ 6 mục bắt buộc của NĐ 13/2023/NĐ-CP + COPPA + `D-13`, nối route `#/privacy` công khai trong `router.ts`.<br>2. Thêm checkbox đồng ý mặc định `checked === false` trong `AuthModal.ts` khoá cứng 3 nút Google/SMS/Email khi chưa tích chọn + link `#/privacy`.<br>3. Gắn liên kết `#/privacy` vào `OnboardingScreen`, `ForParentsScreen`, `ProfileScreen`.<br>4. Thêm `purgeAllRecordedBuffers()` vào `recorder.ts` và nối vào cleanup unmount của `DuoLessonScreen`/`LangLessonScreen` (`YL-135`). |
| **A** *(Phối hợp schema)* | Lưu trữ & đồng bộ bằng chứng đồng ý | `src/services/privacyConsent.ts` *(mới)*, `src/services/db.ts`, `src/services/srsEngine.ts`, `src/services/securityGuard.ts`, `src/services/authService.ts` | 1. Thêm `privacyPolicyVersion` & `privacyConsentAt` (tùy chọn, tương thích ngược) vào `SettingsRecord`, `TRACKED_SETTINGS_FIELDS`, validation của `securityGuard.ts` và LWW merge của `authService.ts`.<br>2. Xuất `recordPrivacyConsent()` dùng `getTrustedNowIso()`.<br>3. Thực thi `YL-096` (`deleteAccountCompletely`) để hoàn chỉnh quyền xoá Điều 16. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Đưa `yl141PrivacyDecree13.test.ts` vào regression gate; kiểm tra không còn đường đăng nhập nào bỏ qua consent checkbox. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Trang `#/privacy` công khai 100% (`yl141PrivacyDecree13.test.ts`):**
   - Điều hướng tới `#/privacy` khi `onboardingDone === false` và `auth.kind === 'guest'` → render trực tiếp `PrivacyScreen` (0 redirect về Onboarding, 0 yêu cầu đăng nhập).
   - DOM chứa đủ **6/6 khối bắt buộc**: `[data-privacy-sec="controller"]`, `collected-data`, `voice-lifecycle`, `cross-border`, `children`, `rights`, cùng chuỗi phiên bản `2026-12-v1` và nhắc rõ Google Firebase / Apple / Google.
2. **Hộp kiểm đồng ý NĐ 13 (Điều 11) không tick sẵn:**
   - Mở `AuthModal` trên cả 3 tab (`google`, `phone`, `email`): `[data-auth-consent-checkbox].checked === false` mặc định 100%.
   - Khi chưa tick: nút `[data-auth-google]`, `[data-send-sms]`, `[data-em-submit]` đều `disabled === true`; ép gọi sự kiện không kích hoạt Firebase Auth (0 lời gọi).
   - Sau khi tick checkbox: nút mở khoá (`disabled === false`), gửi thành công sẽ ghi `privacyPolicyVersion === '2026-12-v1'` và `privacyConsentAt` hợp lệ (ISO UTC).
3. **Vòng đời bản thu giọng `YL-135` / `D-13`:**
   - Tạo 2 bản thu mô phỏng trong `recorder.ts` → gọi `purgeAllRecordedBuffers()` → `getRecordedBufferCacheSizeForTests() === 0` và `URL.revokeObjectURL` được gọi đủ 2 lần.
   - Cleanup unmount của `DuoLessonScreen` / `LangLessonScreen` tự động gọi `purgeAllRecordedBuffers()`.
4. **Liên kết đầy đủ & không vỡ test cũ:**
   - Tồn tại link `href="#/privacy"` trong DOM của `AuthModal`, `ForParentsScreen`, `ProfileScreen`, `OnboardingScreen`.
   - `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & lưu ý bàn giao cho chủ sản phẩm

- **Phụ thuộc kỹ thuật để đóng trọn cụm pháp lý:**
  - Hoàn tất **`YL-096`** (`SPEC-YL-096-XOA-TAI-KHOAN.md`) để khép quyền xoá Điều 16.
  - Hoàn tất **`DT2-012`** (lọc an toàn trẻ em) trước khi bật lại AI live cho hồ sơ trẻ (`YL-140`).
  - Duyệt **`DT2-007`** (đang `B | CHỜ NGHIỆM THU`) cho công bố & khoá tắt mặc định Web Speech trẻ em.
- **Việc ngoài code cần chủ sản phẩm (user) chốt trước khi công bố rộng rãi tại Việt Nam:**
  1. Điền địa chỉ email/đầu mối liên hệ thực tế vào hằng số `PRIVACY_CONTACT_EMAIL` của `PrivacyScreen.ts`.
  2. Lập và lưu/nộp Hồ sơ đánh giá tác động xử lý dữ liệu cá nhân (DPIA) và Hồ sơ đánh giá tác động chuyển dữ liệu ra nước ngoài (khi sử dụng Google Firebase cho người dùng tại Việt Nam) theo đúng thời hạn 60 ngày của Nghị định 13/2023/NĐ-CP.
