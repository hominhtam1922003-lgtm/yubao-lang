# ĐẶC TẢ KỸ THUẬT — `YL-052`: PHÁT HIỆN & DẪN LỐI THOÁT IN-APP WEBVIEW (ZALO / FACEBOOK / MESSENGER / TIKTOK)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `dbce2978`, sau `YL-010` CHỜ NGHIỆM THU và `DT2-056` ĐÃ ĐÓNG).
- **Mã chính:** **`YL-052`** (**P1** — `PLAT-03`: Mở link từ Zalo/Facebook/Messenger — WebView chặn micro và storage).
- **Mã liên thông / phối hợp:** `YL-039` (dùng chung `src/services/platformEnv.ts`), `YL-012` / `YL-054` (lỗi micro iOS & thông báo quyền theo OS), `DT2-049` / `YL-055` (IndexedDB rơi RAM im lặng trong WebView), `DT2-009` (thông báo lỗi không đổ lỗi người dùng).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 13 Atlas `PLAT-03`, Mục 15 Kiểm chứng vòng 2 về `WKWebView` quyền micro do app chủ quyết định).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-052`, `YL-054`, `D-14`).
  - **Luật bất biến bắt buộc:**
    1. **Không khoá cứng người dùng ngoài cửa (`YL-010`):** Người học mở link từ Zalo/Facebook vẫn có thể xem trước hoặc học phần nghe/đọc ngay, nhưng phải thấy **banner dẫn đường rõ ràng sang Safari/Chrome** trước khi đổ công sức học nhiều bài rồi mất sạch tiến độ lúc đóng Zalo/FB.
    2. **Cấm thông báo lỗi sai ngữ cảnh (`DT2-009`):** Trong In-App WebView không tồn tại "biểu tượng ổ khóa trên thanh địa chỉ" — khi micro hoặc lưu trữ bị WebView chặn, thông báo phải chỉ đúng bệnh và chỉ đúng biểu tượng `⋯` / `⋮` → "Mở bằng Safari / Chrome".
    3. **An toàn cho Android & iOS:** Tuyệt đối **không** tự động redirect bằng custom scheme không kiểm soát gây kẹt vòng lặp (chỉ kích hoạt `intent://` trên Android khi người học **chủ động bấm nút**, kèm fallback sao chép URL; trên iOS chỉ hướng dẫn mở Safari + nút 1 chạm Sao chép đường dẫn).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Rủi ro thực tế tại thị trường Việt Nam |
|---|---|---|---|
| Phát hiện In-App Browser | Quét toàn `src/` cho `Zalo\|FBAN\|FBAV\|FB_IAB\|Instagram\|BytedanceWebview\|Line/\|MicroMessenger\|; wv)` | **0 dòng logic phát hiện** (chỉ có 3 dòng comment nhắc chữ `Zalo` ở `db.ts`, `recorder.ts:62`, `langSpeech.ts`). | ~60–80% lượt chia sẻ link giữa phụ huynh/bạn bè Việt Nam đi qua Zalo, Facebook hoặc Messenger — tất cả đều mở trong `WKWebView` / Android WebView! |
| Chặn Google Sign-In & Micro trong WebView | `src/components/AuthModal.ts:230-248` & `src/services/recorder.ts:57-58` | 1. Google chủ động **chặn OAuth `signInWithPopup`** trong mọi embedded WebView (`403 disallowed_useragent`) nhưng `AuthModal.ts` không cảnh báo trước.<br>2. `recorder.ts:58` báo cứng *"Bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Micro"* — thanh địa chỉ và ổ khóa **không tồn tại** trong Zalo/FB WebView. | Người dùng tưởng app hỏng đăng nhập Google và hỏng micro rồi rời bỏ ngay buổi đầu. |
| IndexedDB rơi sang RAM | `src/services/db.ts:186-196` | `openDB(...).catch(() => createMemoryFallbackDb())` nuốt lỗi im lặng (0 gọi `recordIdbWriteFailure`), không hiện cảnh báo cho người dùng (`DT2-049`). | WebView đóng gói tạm xoá toàn bộ dữ liệu khi người dùng vuốt đóng cửa sổ trong Zalo/FB. |
| Màn đón người mới & Vỏ app | `src/screens/OnboardingScreen.ts` & `src/components/AppShell.ts` (`LangShell.ts` gọi chung `AppShell.ts`) | Chưa có thanh cảnh báo In-App Browser ở đầu `OnboardingScreen` và `AppShell`. | Người học học xong Bài 1–3 trong Zalo mới phát hiện không lưu được tiến độ và không đăng nhập Google được. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Bộ nhận diện In-App Browser chuẩn (`src/services/platformEnv.ts`)

Đặt chung tệp `src/services/platformEnv.ts` cùng `YL-039`:

```ts
export type InAppHostName =
  | 'Zalo'
  | 'Facebook'
  | 'Messenger'
  | 'Instagram'
  | 'TikTok'
  | 'Line'
  | 'WeChat'
  | 'WebView';

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: InAppHostName | null;
  os: 'ios' | 'android' | 'other';
  /** Gợi ý trình duyệt chuẩn cần mở: 'Safari' (iOS) hoặc 'Chrome' (Android/khác). */
  recommendedBrowser: 'Safari' | 'Chrome';
  /** Hướng dẫn thao tác đúng biểu tượng menu của từng ứng dụng chủ. */
  openStepsVi: string;
}

export function detectInAppBrowser(userAgent?: string): InAppBrowserInfo;
```

**Bảng mẫu nhận diện UA chuẩn (kiểm theo thứ tự ưu tiên từ cụ thể đến tổng quát):**
1. **Zalo:** `/Zalo/i` → `appName: 'Zalo'` (`openStepsVi`: *"Chạm biểu tượng ⋯ ở góc trên phải → chọn Mở bằng Safari / Trình duyệt"*).
2. **Messenger:** `/Messenger|Orca-Android|FBAN\/Messenger/i` → `appName: 'Messenger'`.
3. **Facebook:** `/FBAN|FBAV|FB_IAB|FBIOS|FBSV/i` → `appName: 'Facebook'` (`openStepsVi`: *"Chạm biểu tượng ⋯ ở góc phải → chọn Mở trong trình duyệt bên ngoài"*).
4. **Instagram:** `/Instagram/i` → `appName: 'Instagram'`.
5. **TikTok:** `/BytedanceWebview|musical_ly|TikTok/i` → `appName: 'TikTok'`.
6. **Line:** `/\bLine\//i` → `appName: 'Line'`.
7. **WeChat:** `/MicroMessenger/i` → `appName: 'WeChat'`.
8. **Android WebView chung:** `/;\s*wv\)/i` (và không phải Chrome chuẩn) → `appName: 'WebView'`.
9. **Chống dương tính giả tuyệt đối:** Safari chuẩn trên iPhone/iPad (`Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1`), Chrome iOS (`CriOS`), Chrome Android chuẩn (`Chrome/... Mobile Safari/...` không có `; wv)`), Samsung Internet, Firefox, Edge Desktop **phải trả `isInApp: false, appName: null`**.

### 2.2 Component banner & hành động thoát WebView (`src/components/InAppBrowserBanner.ts`)

1. **Vị trí gắn:**
   - Đầu `OnboardingScreen.ts` (trước thẻ chọn nhóm tuổi, không chặn bấm "Vào Bài 1 ngay").
   - Đầu `AppShell.ts` (tự động phủ luôn cả `LangShell.ts` cho EN & JA; ưu tiên hiển thị **thay thế** thẻ `YL-039` để không hiện 2 banner chồng nhau khi đang ở Zalo/FB trên iOS).
2. **Nội dung banner (`data-inapp-webview-banner`):**
   - Tiêu đề: *"Bạn đang mở Yubao Lang bên trong ${appName}"*
   - Nội dung 2 dòng rõ ràng: *"Trình duyệt bên trong ${appName} thường chặn Micro, chặn đăng nhập Google và dễ mất bài học khi đóng cửa sổ. Hãy mở bằng **${recommendedBrowser}** để học ổn định."*
   - Dòng hướng dẫn cụ thể theo `openStepsVi`.
   - **2 nút hành động:**
     1. Trên **Android** (`os === 'android'`): nút chính `data-inapp-open-android` thử mở `intent://${host}${path}${hash}#Intent;scheme=https;package=com.android.chrome;end` (chỉ khi người dùng chủ động bấm) + fallback sao chép link.
     2. Trên **mọi OS**: nút `data-inapp-copy-url` **"Sao chép đường dẫn"** (dùng `navigator.clipboard.writeText(href)` với fallback `textarea` + `execCommand('copy')` vì nhiều WebView cũ chặn Clipboard API!) kèm phản hồi `"✓ Đã sao chép — hãy dán vào ${recommendedBrowser}"`.
     3. Nút phụ `data-inapp-dismiss`: *"Tạm ẩn trong phiên này"* (lưu trong RAM phiên hiện tại — mở lại link lần sau trong Zalo vẫn nhắc lại).

### 2.3 Chặn thông báo sai ở `recorder.ts` & `AuthModal.ts`

1. **`src/services/recorder.ts` (`getRecorderErrorMessage(kind, userAgent?)`):**
   - Khi `detectInAppBrowser(userAgent).isInApp === true` và `kind` là `'permission-denied'` hoặc `'unsupported'`:
     - Trả về: `"Trình duyệt bên trong ${appName} không cấp quyền Micro. ${openStepsVi} để bật Micro bằng ${recommendedBrowser}."`
     - **Tuyệt đối không** trả chuỗi `"biểu tượng ổ khóa trên thanh địa chỉ"`.
   - Bổ sung nhánh không phải WebView theo OS (phủ luôn một phần `YL-054`): iOS Safari hướng dẫn `aA / Cài đặt trang web → Micro`; Android Chrome hướng dẫn `Cài đặt trang web → Quyền → Micro`; Desktop giữ hướng dẫn thanh địa chỉ.
2. **`src/components/AuthModal.ts`:**
   - Khi `detectInAppBrowser().isInApp === true` và người dùng mở tab `google`: hiển thị hộp cảnh báo nhẹ `data-auth-webview-warn` ngay trên nút `"Tiếp tục với Google"`: *"Google thường chặn đăng nhập bên trong ${appName}. Hãy mở bằng ${recommendedBrowser}, hoặc dùng tab **Email / Số ĐT (SMS)** ngay bên cạnh."*
3. **Phối hợp chẩn đoán lưu trữ `DT2-049` (`src/services/db.ts`):**
   - Trong `getDb()` (`db.ts:186-196`), khi rơi sang `createMemoryFallbackDb()`, gọi `recordIdbWriteFailure('openDB', 'db:fallbackRam', err)` để banner `data-shell-storage-warning` lập tức kích hoạt trong WebView chặn IndexedDB.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Màn hình, môi trường & recorder | `src/services/platformEnv.ts` *(dùng chung `YL-039`)*, `src/components/InAppBrowserBanner.ts` *(mới)*, `src/components/AppShell.ts`, `src/screens/OnboardingScreen.ts`, `src/components/AuthModal.ts`, `src/services/recorder.ts`, `src/services/yl052InAppWebView.test.ts` *(mới)* | 1. Cài đặt `detectInAppBrowser(ua)` phủ đủ 8 host (Zalo, Facebook, Messenger, Instagram, TikTok, Line, WeChat, Android `wv`).<br>2. Xây component `renderInAppBrowserBanner()` với nút copy URL có fallback `textarea`, nút mở Chrome intent trên Android, và nút ẩn tạm phiên.<br>3. Gắn vào `OnboardingScreen.ts`, `AppShell.ts`, cảnh báo tab Google của `AuthModal.ts`, và phân nhánh thông báo trong `recorder.ts:getRecorderErrorMessage`.<br>4. Viết bộ test tự động `yl052InAppWebView.test.ts`. |
| **A** *(Phối hợp nhỏ / ghép `DT2-049`)* | Tầng lưu trữ | `src/services/db.ts` | Khi `getDb()` rơi vào `createMemoryFallbackDb()`, gọi `recordIdbWriteFailure('openDB', 'db:fallbackRam', err)` (2 dòng code, giải quyết đồng thời gốc của `DT2-049`). |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Đảm bảo `yl052InAppWebView.test.ts` nằm trong regression gate sau khi đóng `YL-052`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Ma trận nhận diện UA (`yl052InAppWebView.test.ts`) đạt 100% (14/14 chuỗi UA thật):**
   - **8 chuỗi dương tính** (`Zalo iOS`, `Zalo Android`, `Facebook FBAN iOS`, `Facebook FBAV Android`, `Messenger`, `Instagram`, `TikTok BytedanceWebview`, `Android ; wv)`): tất cả trả `isInApp === true` với đúng `appName` và `recommendedBrowser` (`Safari` trên iOS, `Chrome` trên Android).
   - **6 chuỗi âm tính** (`iPhone Safari 17`, `iPadOS Safari`, `Chrome iOS CriOS`, `Chrome Android`, `Chrome Desktop`, `Firefox Desktop`): tất cả trả `isInApp === false, appName === null`.
2. **Test DOM hiển thị banner & copy fallback:**
   - Render `AppShell` (route ZH `#/path` và EN `#/en/path`) & `OnboardingScreen` với UA Zalo iOS → `[data-inapp-webview-banner]` xuất hiện, chứa tên `"Zalo"`, hướng dẫn `"Safari"` và nút `[data-inapp-copy-url]`.
   - Giả lập `navigator.clipboard` bị `undefined` (WebView cũ) → bấm `[data-inapp-copy-url]` không ném lỗi và vẫn chạy fallback an toàn.
   - Render `AppShell` với UA Zalo iOS + `xp > 0` → chỉ hiển thị `[data-inapp-webview-banner]`, **không** hiện chồng `[data-shell-ios-itp-card]` của `YL-039`.
3. **Test thông báo lỗi micro & AuthModal:**
   - `getRecorderErrorMessage('permission-denied', ZALO_IOS_UA)` chứa `"Zalo"` và `"Safari"`, **KHÔNG chứa** `"ổ khóa"`.
   - Mở `AuthModal` trên tab `google` với UA Facebook → `[data-auth-webview-warn]` xuất hiện và gợi ý dùng Safari/Chrome hoặc Email/SMS.
4. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & thứ tự triển khai

- **Không bị chặn bởi mã nào** — có thể triển khai ngay lập tức.
- **Gợi ý ghép 1 đợt với Tab B:** Làm chung tệp `src/services/platformEnv.ts` với **`YL-039`** và **`YL-053`**, đồng thời nối thông báo quyền micro theo OS của **`YL-054`** khi đụng `recorder.ts` để giảm số lần chạm file dùng chung.
