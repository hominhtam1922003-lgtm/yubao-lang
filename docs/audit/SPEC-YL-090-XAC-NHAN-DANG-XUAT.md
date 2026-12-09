# ĐẶC TẢ KỸ THUẬT — `YL-090`: ĐỒNG BỘ AN TOÀN TRƯỚC KHI ĐĂNG XUẤT & HỘP XÁC NHẬN CHỐNG ĐĂNG XUẤT NHẦM

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `53625ec9`, sau `DT2-057`, `DT2-075`, `DT2-011` ĐÃ ĐÓNG và `YL-096` `4081c26d` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-090`** (**P2** — `ACC-06`: Đăng xuất nhầm / người khác đăng xuất hộ — tưởng mất toàn bộ tiến độ hoặc mất thật dữ liệu vừa học offline chưa kịp đồng bộ lên đám mây).
- **Mã liên thông:** `DT2-075` (cô lập kho theo `uid` ĐÃ ĐÓNG), `DT2-011` (Cổng phụ huynh ĐÃ ĐÓNG), `YL-096` (xoá tài khoản hoàn chỉnh — tách biệt rõ với đăng xuất), `YL-078` (cờ `pendingOfflineSync`).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-090`, `D-02`).
  - **Luật bất biến bắt buộc:**
    1. **Cấm xoá IndexedDB trước khi đồng bộ đám mây thành công (trừ khi người dùng xác nhận tường minh bước 2):** Hiện tại `signOutAccount()` gọi `signOut(auth)` rồi lập tức `clearAllDbStores()` — nếu người học vừa học xong 3 bài lúc mất mạng rồi bấm Đăng xuất, toàn bộ bài mới trong IndexedDB bị **xoá vĩnh viễn**!
    2. **Giữ nguyên tính cô lập đa tài khoản (`DT2-075`):** Khi thực sự đăng xuất xong, IndexedDB chung vẫn phải được dọn sạch và chuyển về Guest (không để người sau nhìn thấy tiến độ tài khoản trước), còn khóa `localStorage` gắn `::u:${uid}` vẫn giữ nguyên để đăng nhập lại không mất gì.
    3. **An toàn tâm lý — giải thích rõ "KHÔNG mất bài":** Cả trước khi xác nhận đăng xuất lẫn sau khi chuyển về chế độ Khách, giao diện phải nói rõ: *"Tiến độ tài khoản đã được lưu an toàn trên đám mây — màn hình sẽ chuyển về chế độ Khách trống tạm thời, bạn chỉ cần đăng nhập lại để lấy lại đầy đủ bài đã học."*

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Rủi ro thực tế đo được |
|---|---|---|---|
| Luồng `signOutAccount()` | `src/services/authService.ts` (`signOutAccount`) | Gọi thẳng `await signOut(fbRuntime.auth)` rồi chạy `await clearAllDbStores()` — **KHÔNG gọi `syncCloudProgress()` trước** và **KHÔNG có cơ chế huỷ đăng xuất** khi đồng bộ thất bại do mất mạng! | Học offline xong 2–3 bài rồi bấm Đăng xuất → mất trắng toàn bộ bài chưa đồng bộ trong IndexedDB! |
| Nút `[data-pr-logout]` trên `ProfileScreen` | `src/screens/ProfileScreen.ts:391-400` | Đã bọc qua `openParentGateModal({ actionLabelVi: 'đăng xuất tài khoản...' })` (ngăn trẻ bấm nhầm), **nhưng chưa có hộp xác nhận nêu rõ trạng thái đồng bộ đám mây** (nhất là với người lớn khi vượt nhanh cổng) và không có lựa chọn `"Tải file JSON trước"` khi đang mất mạng. | Người dùng đăng xuất xong thấy XP nhảy về `0` (chế độ Khách) liền hoảng loạn tưởng mất hết tiến độ! |
| Thông báo sau khi đăng xuất | `src/screens/ProfileScreen.ts:396` | Chỉ in đúng 1 câu cụt: `'Đã đăng xuất về chế độ Khách.'` — không giải thích vì sao XP/bài học biến mất trên màn hình hiện tại và không có nút 1 chạm `"Đăng nhập lại ngay"`. | Gây hiểu nhầm nặng là mất dữ liệu vĩnh viễn. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Nâng cấp `signOutAccountSafely()` trong `src/services/authService.ts` (giữ tương thích ngược `signOutAccount`)

```ts
export interface SignOutResult {
  ok: boolean;
  /** True nếu bị dừng lại an toàn vì không đồng bộ được dữ liệu mới lên đám mây và `forceWithoutSync` chưa bật. */
  blockedByUnsyncedData?: boolean;
  syncError?: string;
  signedOutEmailOrName?: string;
}

/**
 * Đăng xuất an toàn có kiểm tra đồng bộ trước (YL-090):
 * 1) Khi đang `signed-in` và `!opts?.forceWithoutSync`: thử `syncCloudProgress()` với timeout mềm 4.000ms TRƯỚC khi gọi `signOut(auth)` và TRƯỚC khi `clearAllDbStores()`.
 * 2) Nếu đồng bộ thất bại (mất mạng / lỗi Firestore) và có thay đổi chưa đồng bộ: DỪNG LẠI, giữ nguyên phiên đăng nhập & dữ liệu IndexedDB, trả `{ ok: false, blockedByUnsyncedData: true, syncError }` để UI hỏi xác nhận lần 2 hoặc mời xuất JSON!
 * 3) Khi đồng bộ thành công (hoặc user chủ động bấm "Vẫn đăng xuất" với `forceWithoutSync: true`): gọi `signOut(auth)` → dọn IndexedDB (`clearAllDbStores`) → dọn RAM bản thu (`purgeAllRecordedBuffers`) → chuyển về Guest sạch (giữ nguyên tính cô lập `DT2-075`).
 */
export async function signOutAccountSafely(opts?: {
  forceWithoutSync?: boolean;
  syncTimeoutMs?: number;
}): Promise<SignOutResult>;
```

- **Giữ tương thích ngược 100% với các test cũ gọi `await signOutAccount()`:**
  - `export async function signOutAccount(): Promise<void>` gọi nội bộ `await signOutAccountSafely({ forceWithoutSync: true })` (để các test cô lập đa tài khoản `DT2-075` đang không cấu hình cloud mock không bị chặn), còn **UI production (`ProfileScreen.ts`) gọi `signOutAccountSafely({ forceWithoutSync: false })`**!
- **Timeout chống treo UI:** Nếu mạng yếu treo Firestore quá `4.000 ms`, `Promise.race` dừng chờ đồng bộ và trả `blockedByUnsyncedData: true` (kèm thông báo *"Mạng chậm chưa kịp đồng bộ lên đám mây"*), không bao giờ khoá cứng nút bấm!

### 2.2 Hộp thoại xác nhận đăng xuất 2 chế độ (`src/screens/ProfileScreen.ts`)

1. Khi người dùng bấm `[data-pr-logout]`:
   - Nếu hồ sơ thuộc nhóm trẻ (`isChildAgeBand(settings)`): đi qua `openParentGateModal` trước (giữ nguyên bảo vệ `DT2-011`).
   - Mở hộp thoại xác nhận gọn `[data-signout-confirm-modal]`:
     - Giải thích rõ 2 ý:
       1. *"Hệ thống sẽ tự động đồng bộ bài học mới nhất lên tài khoản đám mây trước khi đăng xuất."*
       2. *"Sau khi đăng xuất, máy sẽ chuyển về chế độ Khách (không hiện tiến độ của tài khoản cũ để bảo vệ riêng tư). Đăng nhập lại bất cứ lúc nào để tiếp tục học nguyên vẹn!"*
     - 2 nút: `[data-so-confirm]` (**"Đồng bộ & Đăng xuất"**) và `[data-so-cancel]` (**"Hủy, giữ đăng nhập"**).
2. **Nhánh mất mạng / đồng bộ lỗi (`res.blockedByUnsyncedData === true`):**
   - Hộp thoại **giữ mở** (KHÔNG xoá dữ liệu!) và hiện cảnh báo vàng `[data-so-unsynced-warn]`:
     - *"Chưa thể đồng bộ tiến độ mới nhất lên đám mây lúc này (${res.syncError}). Nếu đăng xuất ngay, các bài bạn vừa học khi mất mạng trên máy này có thể chưa được lưu trên mây."*
     - 3 lựa chọn rõ ràng:
       1. `[data-so-export-json]`: **"Tải file sao lưu JSON trước"** (an toàn tuyệt đối!)
       2. `[data-so-retry]`: **"Thử đồng bộ lại"**
       3. `[data-so-force]`: **"Tôi hiểu rủi ro — Vẫn đăng xuất"** (gọi `signOutAccountSafely({ forceWithoutSync: true })`).
3. **Thông báo trấn an sau khi đăng xuất thành công:**
   - `syncNotice = 'Đã đồng bộ và đăng xuất an toàn về chế độ Khách. Toàn bộ tiến độ tài khoản của bạn vẫn được giữ nguyên trên đám mây — bấm Đăng nhập bất cứ lúc nào để quay lại!'`

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Phối hợp engine)* | Đồng bộ an toàn trước khi xoá IDB | `src/services/authService.ts`, `src/services/yl090SafeSignOut.test.ts` *(mới)* | 1. Xây `signOutAccountSafely({ forceWithoutSync, syncTimeoutMs })`: thử `syncCloudProgress()` trước `signOut(auth)` và trước `clearAllDbStores()`; nếu lỗi mạng và `!forceWithoutSync` thì **giữ nguyên phiên + giữ nguyên IDB** và trả `blockedByUnsyncedData: true`.<br>2. Giữ `signOutAccount()` tương thích ngược test `DT2-075`.<br>3. Viết test đơn vị kiểm đủ 3 kịch bản (sync OK → đăng xuất sạch; sync lỗi → giữ nguyên IDB; force → dọn sạch cô lập). |
| **B** *(Chủ UI)* | Hộp xác nhận & trấn an tâm lý | `src/screens/ProfileScreen.ts`, `src/services/yl090SafeSignOutUi.test.ts` *(mới)* | 1. Nối hộp xác nhận `[data-signout-confirm-modal]` vào `[data-pr-logout]` trên `ProfileScreen.ts` (giữ `ParentGateModal` cho hồ sơ trẻ).<br>2. Xử lý nhánh `blockedByUnsyncedData` (cho tải JSON / thử lại / vẫn đăng xuất) và cập nhật thông báo trấn an sau khi đăng xuất.<br>3. Viết test DOM cho luồng huỷ, luồng sync OK và luồng mất mạng. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl090SafeSignOut.test.ts` vào regression gate và giữ xanh 100% test `DT2-075`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Thứ tự chuẩn khi có mạng (`yl090SafeSignOut.test.ts`):** Mock `syncCloudProgress` thành công → `signOutAccountSafely()` gọi theo đúng thứ tự `['syncCloudProgress', 'clearAllDbStores', 'guest']`, trả `{ ok: true }`, `getAuthState().kind === 'guest'`.
2. **Bảo vệ 100% dữ liệu offline khi mất mạng:** Ghi 1 bài học mới vào IndexedDB (`xp = 250`) → mock `syncCloudProgress` thất bại (`{ ok: false, error: 'Mất mạng' }`) → gọi `signOutAccountSafely({ forceWithoutSync: false })` → trả `{ ok: false, blockedByUnsyncedData: true }`, **`getAuthState().kind` vẫn là `'signed-in'`** và **IndexedDB vẫn giữ nguyên `xp === 250` (0 mất dữ liệu!)**.
3. **Nhánh cưỡng chế có ý thức:** Gọi `signOutAccountSafely({ forceWithoutSync: true })` → dọn sạch IndexedDB, chuyển về `'guest'`, giữ nguyên khóa `::u:${uid}` (`DT2-075`).
4. **Test DOM `ProfileScreen`:** Bấm `[data-pr-logout]` → không đăng xuất ngay mà mở `[data-signout-confirm-modal]`; bấm `[data-so-cancel]` giữ nguyên phiên; khi gặp lỗi sync hiển thị `[data-so-unsynced-warn]` kèm nút `[data-so-export-json]`.
5. **Xanh toàn bộ cổng:** `wave2Cluster3Remaining` (`DT2-075`), `authService.test.ts`, `yl090SafeSignOut`, `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-057`, `DT2-075`, `DT2-011` (ĐÃ ĐÓNG), `YL-096` (CHỜ NGHIỆM THU).
- **Không bị chặn bởi mã nào** — có thể triển khai ngay.
