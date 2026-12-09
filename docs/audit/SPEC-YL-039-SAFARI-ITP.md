# ĐẶC TẢ KỸ THUẬT — `YL-039`: BẢO VỆ NGƯỜI HỌC TAB SAFARI KHỎI CƠ CHẾ XOÁ DỮ LIỆU ITP 7 NGÀY

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `1274d8a9`, sau `DT2-019` `42f05bcb` và `DT2-053/057/058/070/078` ĐÃ ĐÓNG).
- **Mã chính:** **`YL-039`** (**P0** — Rủi ro số 1 toàn bộ Failure Mode Atlas `PLAT-02 = DATA-02 = PERF-03`).
- **Mã liên thông / phối hợp:** `YL-053` (P1 — kho dữ liệu tách biệt giữa tab Safari và PWA Home Screen), `DT2-019` (`A | CHỜ NGHIỆM THU` — đã có `cacheBudgetManager.ts`), `YL-156` (`SPEC-VONG-HOC.md` — đồng bộ đám mây bền vững).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 13 Top 1 Atlas, Mục 15 Kiểm chứng vòng 2 về 3 sắc thái đúng của WebKit ITP).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-039`, `YL-053`, `D-02`, `D-14`).
  - **Luật bất biến bắt buộc:**
    1. **Đúng cơ chế WebKit ITP đã kiểm chứng vòng 2:** Đồng hồ 7 ngày của Safari chỉ đếm vào những ngày có mở Safari mà không tương tác với `yubao.online`; **PWA cài ra Màn hình chính (`display: standalone`) được WebKit miễn trừ theo thiết kế**; nhóm rủi ro thật là **người học Khách (Guest) dùng tab Safari thường** (chưa cài Home Screen, chưa đăng nhập).
    2. **Không dựng lại tường đăng nhập (`YL-010`, `D-02`):** Lời nhắc cài Home Screen / đăng nhập / xuất JSON chỉ hiện dạng thẻ mềm, bỏ qua được, **CHỈ xuất hiện sau khi người học đã có tiến độ thật** (`xp > 0` hoặc `completedLessons.length > 0`), không bao giờ chắn màn hình trước Bài 1.
    3. **Ngân sách 0 đồng (`D-14`):** 100% logic chạy phía client + tận dụng đồng bộ Firestore miễn phí đã có (`authService.ts`) và `cacheBudgetManager.ts` (`DT2-019`).
    4. **Đồng hồ tin cậy (`DT2-070`):** Mọi mốc 7 ngày nhắc lại / ẩn banner phải dùng `getTrustedNowMs()` từ `src/services/trustedClock.ts`, không dùng `Date.now()` trần.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí trong code hiện hành | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-039` |
|---|---|---|---|
| Đồng bộ đám mây (tài khoản đăng nhập) | `src/services/authService.ts` (`DT2-053/057/058/078` ĐÃ ĐÓNG) | Đã bảo vệ trọn vẹn nhóm **đã đăng nhập** (Firestore `backup_v3` + CRDT merge + Xuất/Nhập JSON an toàn). | Nhóm **Khách (Guest)** trên tab Safari vẫn không có bản sao ngoài máy và không biết nguy cơ bị Safari dọn kho sau 7 ngày nghỉ. |
| Quyền lưu bền & ước lượng dung lượng | `src/services/cacheBudgetManager.ts:264-415` & `src/main.ts:27` (`DT2-019`, `42f05bcb`) | **ĐÃ CÓ** `requestPersistentStorage('first-interaction' \| 'post-login')`, `sampleStorageEstimate()`, và `getStoragePersistenceDiagnostics()`. *(Lưu ý: `YL-039` KHÔNG viết trùng lại hàm gọi `navigator.storage.persist()`!)* | Chưa đọc `getStoragePersistenceDiagnostics().persisted` để kết hợp hiển thị cảnh báo rủi ro trên Safari tab khi trình duyệt không cấp lưu bền. |
| Phát hiện iOS Safari tab vs Standalone PWA | Quét toàn `src/` cho `standalone`, `matchMedia('(display-mode: standalone)')`, `isIosSafari` | **0 dòng code** phát hiện iOS/iPadOS Safari tab và **0 dòng code** phát hiện chế độ `standalone` PWA (`public/manifest.webmanifest:5` đã khai `"display": "standalone"`). | Xây module chuẩn `src/services/platformEnv.ts` (dùng chung với `YL-052`). |
| Vỏ ứng dụng 3 ngôn ngữ | `src/components/AppShell.ts:262-306` & `src/components/LangShell.ts:1-17` | `LangShell.ts` chỉ là wrapper 17 dòng gọi thẳng `renderAppShell(...)`, nên **một điểm cắm duy nhất trong `AppShell.ts` sẽ phủ 100% cả 3 ngôn ngữ ZH/EN/JA**. Hiện `AppShell.ts:264` chỉ có thẻ chung `"Tạo hồ sơ để lưu tiến độ!"`, chưa có cảnh báo/hướng dẫn 2 bước cài Home Screen cho iOS Safari tab. | Gắn thẻ bảo vệ Safari ITP (`data-shell-ios-itp-card`) cho Guest iOS Safari tab + thẻ khôi phục lần đầu mở PWA (`data-shell-pwa-first-open`, liên thông `YL-053`) ngay trong `AppShell.ts`. |
| Phản hồi trên `ProfileScreen.ts` | `src/screens/ProfileScreen.ts:256-265` | Khối "Kiểm tra Môi trường" chỉ hiển thị 4 chip (HTTPS, Micro WAV, ASR, TTS), **chưa hiển thị trạng thái lưu bền trình duyệt** (Tab Safari có nguy cơ ITP 7 ngày vs PWA Home Screen / Persistent Storage). | Thêm 1 chip trạng thái lưu trữ cục bộ + hướng dẫn cài Home Screen ngay tại `ProfileScreen.ts`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Module nhận diện môi trường `src/services/platformEnv.ts` (dùng chung cho `YL-039`, `YL-052`, `YL-053`)

```ts
export interface PlatformEnvSnapshot {
  isIos: boolean;
  /** True với iOS/iPadOS Safari chuẩn (LOẠI TRỪ Chrome iOS CriOS, Firefox FxiOS, Edge EdgiOS và In-App WebView Zalo/FB). */
  isIosSafari: boolean;
  /** True khi chạy ở chế độ cài Màn hình chính (`display-mode: standalone` hoặc `navigator.standalone === true`). */
  isStandalonePwa: boolean;
  /** Đúng nhóm rủi ro thật của YL-039: iOS/iPadOS mở bằng tab trình duyệt WebKit, chưa cài Home Screen. */
  isIosSafariTab: boolean;
  /** Hỗ trợ trình duyệt cho `navigator.storage.persist`. */
  supportsPersistApi: boolean;
}

export function detectPlatformEnv(opts?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  navigatorStandalone?: boolean;
  displayModeStandalone?: boolean;
}): PlatformEnvSnapshot;
```

**Quy tắc nhận diện bắt buộc (tránh dương tính/âm tính giả trên iPadOS 13+):**
1. `isIos`: khớp `/iPhone|iPad|iPod/i.test(ua)` **HOẶC** (`platform === 'MacIntel'` **VÀ** `maxTouchPoints > 1` — bắt chuẩn iPadOS 13+ giả dạng desktop Safari!).
2. `isStandalonePwa`: `Boolean(navigatorStandalone)` **HOẶC** `matchMedia('(display-mode: standalone)').matches`.
3. `isIosSafari`: `isIos` **VÀ** `/Safari/i.test(ua)` **VÀ** không thuộc In-App WebView (`!detectInAppBrowser(ua).isInApp` từ `YL-052`) **VÀ** không khớp `/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)`. *(Lưu ý kỹ thuật: trên iOS, mọi trình duyệt kể cả `CriOS`/`FxiOS` đều dùng engine WebKit nên vẫn chịu ITP 7 ngày khi chạy dạng tab; vì vậy `isIosSafariTab` nên tách rõ: `isIosWebKitTab = isIos && !isStandalonePwa && !isInApp` để bảo vệ cả người dùng Chrome iOS, còn hướng dẫn nút Chia sẻ `□↑` ghi rõ "Mở bằng Safari → nút Chia sẻ → Thêm vào MH chính" nếu đang ở CriOS!)*
4. **Cấm ném lỗi:** Mọi đọc `window.matchMedia`, `navigator` phải bọc `try/catch` để an toàn 100% trong môi trường test Node/Happy-DOM.

### 2.2 Quản lý trạng thái nhắc cài Home Screen & mốc 7 ngày (`src/services/safariItpGuard.ts`)

```ts
export type ItpProtectionTier =
  | 'cloud-protected'      // Đã đăng nhập -> đồng bộ cloud bảo vệ
  | 'pwa-standalone'       // Đã cài Home Screen -> WebKit miễn trừ ITP
  | 'persisted-granted'    // Trình duyệt xác nhận storage.persisted() === true
  | 'at-risk-safari-tab'   // Guest trên tab WebKit iOS -> CẦN BẢO VỆ
  | 'non-ios-guest';       // Desktop/Android Guest -> không chịu WebKit ITP 7 ngày

export interface ItpGuardBannerDecision {
  tier: ItpProtectionTier;
  /** Hiện thẻ bảo vệ ITP (chỉ true khi tier === 'at-risk-safari-tab' && hasProgress && chưa bị dismiss trong 7 ngày). */
  showItpWarningCard: boolean;
  /** Mức khẩn cấp cao hơn khi đã có >= 3 ngày học hoặc >= 100 XP mà vẫn chưa bảo vệ. */
  urgency: 'gentle' | 'elevated';
  /** Hiện thẻ hướng dẫn khôi phục khi vừa cài Home Screen mở lần đầu thấy xp === 0 (YL-053). */
  showPwaFirstOpenRecoveryCard: boolean;
  /** Số ngày còn lại trước khi nhắc lại nếu user đã bấm "Để sau". */
  dismissCooldownDaysRemaining: number;
}
```

**Hằng số & khóa lưu trữ:**
- Khóa lưu mốc bỏ qua: `const ITP_DISMISS_UNTIL_KEY = 'yubao-ios-itp-dismiss-until-v1';` (đọc/ghi qua `safeStorageGetItem` / `safeStorageSetItem` — **không** scope theo uid vì chỉ dùng cho Guest).
- Thời hạn ẩn sau khi bấm "Để sau (7 ngày)": `const ITP_DISMISS_TTL_MS = 7 * 24 * 60 * 60_000;` tính bằng `getTrustedNowMs() + ITP_DISMISS_TTL_MS` (kẹp biên `clampFutureDeadlineMs` theo `DT2-070`).
- Điều kiện kích hoạt `showItpWarningCard`:
  1. `tier === 'at-risk-safari-tab'`
  2. `hasMeaningfulProgress` (`progress.xp > 0 || progress.completedLessons.length > 0 || progress.activeDates.length > 0`) — **0 hiện ở màn hình Onboarding hay trước khi xong Bài 1** (`YL-010`).
  3. `getTrustedNowMs() >= dismissUntilMs`.
- Điều kiện `urgency === 'elevated'`: `progress.activeDates.length >= 3 || progress.xp >= 150` (nhấn mạnh rõ số ngày học đang có nguy cơ mất).
- Điều kiện `showPwaFirstOpenRecoveryCard` (phủ luôn giao điểm `YL-053`): `env.isStandalonePwa && !isSignedIn && progress.xp === 0 && progress.completedLessons.length === 0 && !pwaWelcomeDismissed`.

### 2.3 Trải nghiệm giao diện trong `AppShell.ts` & `ProfileScreen.ts`

1. **Thẻ bảo vệ ITP trong `AppShell.ts` (`data-shell-ios-itp-card`):**
   - Đặt trong thanh bên `.ac-rail` (và hiển thị dạng thanh gọn trên mobile ngay trên `main[data-shell-body]` khi `urgency === 'elevated'`).
   - **Nội dung ngắn gọn, không thuật ngữ kỹ thuật ("ITP", "WebKit"):**
     - Tiêu đề: *"Giữ an toàn tiến độ trên iPhone/iPad"*
     - Giải thích 2 dòng: *"Safari có thể tự dọn dữ liệu trang web nếu bạn nghỉ học trên 7 ngày. Hãy chọn 1 trong 2 cách miễn phí để không mất bài:"*
     - **3 hành động rõ ràng:**
       1. Nút chính (`data-itp-open-auth`): **"Đăng nhập lưu đám mây"** (mở `openAuthModal()`).
       2. Nút hướng dẫn (`data-itp-show-a2hs`): **"Thêm vào Màn hình chính"** → bung khối 2 bước trực quan:
          - Bước 1: Chạm nút **Chia sẻ** (`□↑`) ở thanh dưới Safari *(nếu `CriOS`: nhắc mở link bằng Safari trước)*.
          - Bước 2: Chọn **"Thêm vào MH chính" (Add to Home Screen)**.
          - **Cảnh báo kho tách biệt (`YL-053`):** *"Lưu ý: bản ngoài Màn hình chính dùng kho riêng với tab Safari — hãy đăng nhập hoặc [Tải file sao lưu JSON](#/profile) trước khi cài để mang theo toàn bộ bài đã học."*
       3. Nút phụ (`data-itp-dismiss`): **"Nhắc lại sau 7 ngày"**.
2. **Thẻ lần đầu mở PWA (`data-shell-pwa-first-open`, giao điểm `YL-053`):**
   - Nội dung: *"Vừa cài Yubao ra Màn hình chính? Nếu trước đó bạn đã học trên tab Safari, hãy **Đăng nhập** hoặc **Nhập file sao lưu JSON** để mang toàn bộ tiến độ sang đây."* + nút Đăng nhập, link `#/profile`, nút "Tôi mới bắt đầu học".
3. **Chip trạng thái lưu trữ tại `ProfileScreen.ts`:**
   - Trong khung "Kiểm tra Môi trường", bổ sung chip `Lưu bền tiến độ`:
     - Đã đăng nhập: `☁ Đã sao lưu đám mây`
     - Standalone PWA: `✓ Đã cài Màn hình chính (an toàn)`
     - `persisted === true`: `✓ Lưu bền trình duyệt`
     - Guest trên tab iOS Safari: `⚠ Tab Safari (dễ mất sau 7 ngày nghỉ)` + nút mở hướng dẫn 2 bước.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Màn hình & môi trường | `src/services/platformEnv.ts` *(mới)*, `src/services/safariItpGuard.ts` *(mới)*, `src/components/AppShell.ts`, `src/screens/ProfileScreen.ts`, `src/services/yl039SafariItp.test.ts` *(mới)* | 1. Xây `detectPlatformEnv()` nhận diện iPhone/iPadOS (kể cả `MacIntel + maxTouchPoints > 1`) và `standalone` PWA.<br>2. Xây `evaluateSafariItpGuard()` đọc `getStoragePersistenceDiagnostics()` từ `cacheBudgetManager.ts` (KHÔNG gọi trùng `storage.persist()`), tính tier bảo vệ và cooldown 7 ngày qua `trustedClock`.<br>3. Gắn `data-shell-ios-itp-card` & `data-shell-pwa-first-open` vào `AppShell.ts` (tự động phủ cả `LangShell.ts` cho EN/JA).<br>4. Gắn chip trạng thái lưu bền vào `ProfileScreen.ts`.<br>5. Viết bộ test tự động `yl039SafariItp.test.ts`. |
| **A** *(Phối hợp nhỏ)* | Engine lưu trữ | `src/services/cacheBudgetManager.ts` *(chỉ kiểm tra export)* | Đảm bảo `getStoragePersistenceDiagnostics()` export sẵn và không thay đổi chữ ký (`DT2-019` đã có sẵn tại `42f05bcb`, gần như **0 dòng sửa** phía A). |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Sau khi Gaia đóng `YL-039`, cổng `qa:regression` tự động kiểm `yl039SafariItp.test.ts` có mặt trong suite xanh. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Nhận diện chính xác 100% ma trận 6 thiết bị** trong `yl039SafariItp.test.ts`:
   - iPhone Safari tab (`standalone=false`) → `isIosSafariTab === true`, `tier === 'at-risk-safari-tab'`.
   - iPadOS 17 (`MacIntel`, `maxTouchPoints=5`, `standalone=false`) → `isIosSafariTab === true`.
   - iPhone PWA Home Screen (`standalone=true`) → `isStandalonePwa === true`, `tier === 'pwa-standalone'`, **0 hiển thị** `data-shell-ios-itp-card`.
   - iPhone đã đăng nhập (`auth.kind === 'signed-in'`) → `tier === 'cloud-protected'`, **0 hiển thị** `data-shell-ios-itp-card`.
   - Desktop Chrome / Android Chrome Guest → `tier === 'non-ios-guest'`, **0 hiển thị** `data-shell-ios-itp-card`.
   - Zalo/Facebook In-App WebView trên iOS → nhường cho banner WebView của `YL-052`, không đè 2 banner chồng nhau.
2. **Chống làm phiền trước Bài 1:** Guest iOS Safari tab với `xp === 0 && completedLessons.length === 0` → `showItpWarningCard === false` (0 hiển thị). Khi `xp >= 10` → `showItpWarningCard === true` trên cả route ZH (`#/path`), EN (`#/en/path`), JA (`#/ja/path`).
3. **Cooldown 7 ngày dùng `trustedClock`:** Bấm `[data-itp-dismiss]` → thẻ ẩn ngay; dịch đồng hồ tin cậy +6 ngày vẫn ẩn; dịch +7 ngày + 1 phút → thẻ hiện lại đúng hạn.
4. **Cảnh báo kho tách biệt `YL-053`:**
   - Trong khối hướng dẫn "Thêm vào Màn hình chính", DOM chứa rõ lưu ý kho tách biệt và đường dẫn đăng nhập/xuất JSON.
   - Giả lập `standalone = true`, Guest, `xp === 0` → `data-shell-pwa-first-open` xuất hiện; khi `xp > 0` hoặc đã đăng nhập → biến mất.
5. **Không trùng gọi API lưu trữ:** `grep -rn "storage\.persist" src/` xác nhận duy nhất `src/services/cacheBudgetManager.ts` gọi `navigator.storage.persist()` (không có bản sao thứ 2).
6. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & thứ tự triển khai

- **Đã hoàn tất làm nền:** `DT2-053/057/058/078` (cloud sync + JSON backup — ĐÃ ĐÓNG), `DT2-070` (`trustedClock` — ĐÃ ĐÓNG), `DT2-019` (`cacheBudgetManager.ts` — đang `A | CHỜ NGHIỆM THU`).
- **Gợi ý ghép thi công 1 đợt với Tab B:** Làm cùng `YL-052` (dùng chung `src/services/platformEnv.ts`) và `YL-053` (đã tích hợp sẵn luồng `data-shell-pwa-first-open` ở trên) để 1 lần chạm `AppShell.ts` giải quyết trọn bộ 3 mã P0/P1 cửa vào di động.
