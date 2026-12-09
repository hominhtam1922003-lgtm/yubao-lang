# ĐẶC TẢ KỸ THUẬT — `YL-054`: XỬ LÝ QUYỀN MICRO BỊ TỪ CHỐI VĨNH VIỄN & HƯỚNG DẪN KHÔI PHỤC THEO HỆ ĐIỀU HÀNH

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `d6f9ab8d`, sau `YL-052` `8da402bc` và `DT2-083` `07f4f9db` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-054`** (**P2** — `PLAT-05`: Quyền micro bị từ chối vĩnh viễn — trình duyệt không bật lại hộp thoại xin quyền, người học kẹt ở bài nói).
- **Lưu ý phạm vi:** Tiêu đề sổ gốc ghi "Quyền mic/thông báo", nhưng quét toàn `src/` xác nhận **0 dòng code dùng Notification API / Web Push (`YL-062` hết ý nghĩa)** — do đó đặc tả `YL-054` tập trung **100% vào quyền Micro**.
- **Mã liên thông:** `YL-052` (đã thêm nhánh In-App WebView trong `recorder.ts:55-58`), `DT2-083` (đã lọc ngay hàng đợi câu nói của phiên khi bấm "Tắt bài nói 1 giờ"), `YL-012` (sửa mic iOS), `DT2-009` (thông báo lỗi không đổ lỗi người dùng).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 12.1, Mục 13 Atlas `PLAT-05`).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-054`).
  - **Luật bất biến bắt buộc:**
    1. **Cấm thông báo lỗi sai thiết bị:** Không được hiện hướng dẫn *"bấm biểu tượng ổ khóa trên thanh địa chỉ"* trên iPhone/iPad Safari (vốn dùng nút `aA` / `Cài đặt trang web` hoặc `Cài đặt iOS → Safari → Micro`) hay Android Chrome (dùng biểu tượng cài đặt cạnh thanh URL → `Quyền → Micro`).
    2. **Không bao giờ làm người học kẹt bài:** Ngay trên thẻ báo lỗi quyền Micro ở `DuoLessonScreen` và `LangLessonScreen`, luôn có lối thoát tức thì 1 chạm: **"Bỏ qua bài nói 1 giờ (tiếp tục học phần nghe/đọc)"** nối trực tiếp vào cơ chế lọc queue đã sửa ở `DT2-083`.
    3. **Feature-detect an toàn cho `Permissions API`:** Safari cũ hoặc một số WebView không hỗ trợ `navigator.permissions.query({ name: 'microphone' })` (hoặc ném `TypeError`) → hàm truy vấn bắt buộc bọc `try/catch`, trả `'unknown'`, không bao giờ crash!

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-054` |
|---|---|---|---|
| Thông báo lỗi `permission-denied` | `src/services/recorder.ts:54-64` | Đã có nhánh In-App WebView (`YL-052`, dòng 55–58), nhưng nhánh `case 'permission-denied'` (dòng 62–63) **vẫn trả duy nhất 1 câu Desktop cứng**: *"Bạn đang chặn quyền Micro. Bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Micro rồi thử lại."* — hoàn toàn sai trên iOS Safari và Android Chrome! | Phân nhánh theo 4 ngữ cảnh: (1) In-App WebView, (2) iOS/iPadOS Safari (kể cả phân biệt PWA Home Screen vs tab Safari), (3) Android Chrome/Edge, (4) Desktop. |
| Truy vấn trạng thái quyền trước khi thu | Quét toàn `src/` cho `permissions.query` | **0 dòng code** gọi `navigator.permissions.query({ name: 'microphone' })` — người học không biết trước quyền Micro đang ở trạng thái `'denied'` cho tới khi bấm thu âm bị lỗi lặp đi lặp lại. | Bổ sung `queryMicrophonePermissionState()` trong `recorder.ts` + hiển thị chip trạng thái quyền Micro tại `ProfileScreen.ts` và kiểm sớm trên thẻ câu nói. |
| Thẻ lỗi quyền Micro trong bài học | `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts` | Khi `recorder.start()` thất bại vì `'permission-denied'`, mới chỉ in 1 dòng chữ lỗi đơn — chưa hiển thị từng bước mở lại quyền theo đúng OS + nút `"Thử lại sau khi bật"` + nút `"Tắt bài nói 1 giờ"` đặt cạnh nhau. | Chuẩn hoá thẻ hướng dẫn khôi phục quyền Micro dùng chung `renderMicPermissionRecoveryHtml()`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Truy vấn trạng thái quyền & hướng dẫn phân nhánh OS (`src/services/recorder.ts`)

```ts
export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

export interface MicRecoveryGuide {
  osLabel: 'in-app-webview' | 'ios-safari' | 'ios-pwa' | 'android-chrome' | 'desktop';
  headlineVi: string;
  stepsVi: string[];
  canRetryDirectly: boolean;
}

/**
 * Kiểm tra trạng thái quyền Micro không làm bật hộp thoại xin quyền.
 * An toàn 100% trên Safari cũ / Node / Happy-DOM (trả 'unknown' nếu API không hỗ trợ).
 */
export async function queryMicrophonePermissionState(opts?: {
  permissionsApi?: { query?: (desc: { name: string }) => Promise<{ state?: string }> } | null;
}): Promise<MicPermissionState>;

/** Trả về hướng dẫn khôi phục quyền Micro theo đúng thiết bị đang dùng (không bao giờ đổ lỗi người dùng). */
export function getMicPermissionRecoveryGuide(opts?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  isStandalonePwa?: boolean;
}): MicRecoveryGuide;
```

**Bảng 5 nhánh hướng dẫn chính xác theo thiết bị:**
1. **`in-app-webview` (Zalo/FB/Messenger/TikTok):** Kế thừa `detectInAppBrowser(ua)` từ `YL-052` — hướng dẫn mở bằng Safari/Chrome.
2. **`ios-pwa` (iPhone/iPad mở từ Màn hình chính):** *"Bản ngoài Màn hình chính cần bật quyền trong Cài đặt hệ thống"* → (1) Mở **Cài đặt iPhone/iPad** → chọn **Safari** (hoặc tên ứng dụng web) → **Micro** → chọn **Cho phép**; (2) Quay lại Yubao Lang và chạm **Thử lại**.
3. **`ios-safari` (tab Safari trên iPhone/iPad):** (1) Chạm biểu tượng **`aA`** (hoặc biểu tượng cài đặt bên trái thanh địa chỉ); (2) Chọn **Cài đặt trang web (Website Settings)** → **Micro** → **Cho phép**; (3) Tải lại trang hoặc chạm **Thử lại**.
4. **`android-chrome`:** (1) Chạm biểu tượng **cài đặt / ổ khóa** bên trái thanh địa chỉ; (2) Chọn **Quyền (Permissions)** → bật **Micro**; (3) Chạm **Thử lại**.
5. **`desktop`:** (1) Nhấp biểu tượng **cài đặt / ổ khóa** cạnh thanh địa chỉ trình duyệt; (2) Chuyển **Micro** sang **Cho phép**; (3) Nhấn **Thử lại**.

- Cập nhật `getRecorderErrorMessage(kind, userAgent?)` để với `kind === 'permission-denied'` tự sinh chuỗi rõ ràng từ `getMicPermissionRecoveryGuide({ userAgent })` (tương thích ngược chữ ký gọi cũ `getRecorderErrorMessage(lastError)` không cần truyền đối số thứ 2!).

### 2.2 Thẻ khôi phục trên màn hình bài học & chip chẩn đoán trên `ProfileScreen.ts`

1. **Trong `DuoLessonScreen.ts` & `LangLessonScreen.ts` (nhánh câu `quick-speak`):**
   - Trước khi vẽ nút ghi âm, gọi bất đồng bộ `queryMicrophonePermissionState()` (không chặn render): nếu kết quả là `'denied'`, hiển thị ngay thẻ hướng dẫn nhẹ `[data-mic-permission-guide]` đúng theo OS kèm 2 nút:
     - `[data-mic-retry]`: **"Tôi đã bật Micro — Thử lại"**
     - `[data-skip-speak-snooze]`: **"Bỏ qua bài nói 1 giờ"** (gọi `snoozeSpeakingExercises(60)` + lọc ngay hàng đợi theo `DT2-083`).
   - Khi người học bấm ghi âm và nhận `lastError === 'permission-denied'`, lập tức hiển thị cùng thẻ `[data-mic-permission-guide]`.
2. **Trong `ProfileScreen.ts:256-265` (khối Kiểm tra Môi trường):**
   - Thêm chip trạng thái quyền Micro (`Quyền Micro: Đã cấp / Đang bị chặn / Sẽ hỏi khi học`); khi `'denied'`, in kèm 2 bước mở lại quyền theo OS.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Recorder & UI hướng dẫn quyền | `src/services/recorder.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/ProfileScreen.ts`, `src/services/yl054MicPermission.test.ts` *(mới)* | 1. Cài `queryMicrophonePermissionState()` và `getMicPermissionRecoveryGuide()` (5 nhánh OS) trong `recorder.ts`; cập nhật `getRecorderErrorMessage('permission-denied', ua?)`.<br>2. Hiển thị thẻ `[data-mic-permission-guide]` với nút thử lại & nút tắt bài nói 1 giờ (nối `DT2-083`) trên `DuoLessonScreen` & `LangLessonScreen`.<br>3. Bổ sung chip trạng thái quyền Micro trên `ProfileScreen.ts`.<br>4. Viết bộ test tự động `yl054MicPermission.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl054MicPermission.test.ts` vào regression gate sau khi đóng `YL-054`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Đủ 5 nhánh hướng dẫn OS (`yl054MicPermission.test.ts`):**
   - `iPhone Safari tab`: `osLabel === 'ios-safari'`, thông báo chứa `aA` / `Cài đặt trang web`, **KHÔNG chứa** `"ổ khóa"`.
   - `iPhone PWA standalone`: `osLabel === 'ios-pwa'`, hướng dẫn `Cài đặt` hệ thống.
   - `Android Chrome`: `osLabel === 'android-chrome'`, hướng dẫn `Quyền` → `Micro`.
   - `Desktop Chrome`: `osLabel === 'desktop'`.
   - `Zalo WebView`: `osLabel === 'in-app-webview'`, giữ tương thích 100% test `YL-052`.
2. **Test `queryMicrophonePermissionState()` đủ 4 trạng thái:** Mock trả `'granted'` / `'denied'` / `'prompt'` → trả đúng từng trạng thái; mock `permissions` là `undefined` hoặc `query()` ném `TypeError` → trả `'unknown'` an toàn (**0 exception**).
3. **Test DOM luồng thoát không kẹt bài:** Giả lập `queryMicrophonePermissionState` trả `'denied'` trên `DuoLessonScreen` / `LangLessonScreen` → `[data-mic-permission-guide]` hiển thị kèm nút `[data-skip-speak-snooze]`; bấm bỏ qua thì phiên tiếp tục học câu tiếp theo bình thường.
4. **Xanh toàn bộ cổng:** `yl052InAppWebView`, `yl054MicPermission`, `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `YL-052` (CHỜ NGHIỆM THU — `detectInAppBrowser`), `DT2-083` (CHỜ NGHIỆM THU — lọc queue khi snooze).
- **Ghép thi công gọn:** Làm cùng đợt với **`YL-071`** và **`YL-012`** trong `src/services/recorder.ts`.
