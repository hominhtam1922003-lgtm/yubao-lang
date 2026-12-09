# ĐẶC TẢ KỸ THUẬT — `YL-096`: XOÁ TÀI KHOẢN TRIỆT ĐỂ (KHÔNG SÓT NƠI) & CHỐNG XOÁ NHẦM

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `1efb17f9`, sau `DT2-011`, `DT2-075`, `DT2-076` ĐÃ ĐÓNG).
- **Mã chính:** **`YL-096`** (**P1** — `ACC-12 = SEC-09`: Xoá tài khoản nhầm / phụ huynh yêu cầu xoá — xoá cứng không hoàn tác hoặc xoá sót nơi).
- **Mã liên thông / phụ thuộc ngược:** Tiền đề kỹ thuật bắt buộc cho **`YL-141`** (Quyền xoá dữ liệu theo Nghị định 13/2023/NĐ-CP) và **`YL-140`** (Quyền phụ huynh xoá dữ liệu trẻ em theo COPPA).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-096`, `YL-140`, `YL-141`, `D-02`, `D-13`).
  - `firestore.rules:9-27` (đã cho phép chủ `uid` chạy `allow delete` trên `users/{uid}/yubao_lang/backup_v3`).
  - **Luật bất biến bắt buộc:**
    1. **Tách bạch 2 hành động khác bản chất:** (a) *"Xoá tiến độ học (giữ tài khoản đăng nhập)"* dùng `resetAllProgressAndCloud()` (`DT2-076`) và (b) *"Xoá vĩnh viễn tài khoản & toàn bộ dữ liệu"* dùng `deleteAccountCompletely()` (`YL-096`).
    2. **Thứ tự xoá bắt buộc (không được đảo):** Xoá tài liệu Firestore `backup_v3` **TRƯỚC** khi gọi `deleteUser(auth.currentUser)`. Nếu đảo ngược, token Auth bị thu hồi trước khiến Firestore từ chối `permission-denied` và để sót bản ghi trên đám mây!
    3. **Cấm im lặng bỏ qua `auth/requires-recent-login`:** Firebase Auth yêu cầu phiên đăng nhập gần đây để chạy `deleteUser()`. Nếu nhận mã lỗi này, hệ thống **phải báo rõ trạng thái dở dang** và mở đường xác thực lại (re-auth) để hoàn tất xoá `auth.currentUser`, tuyệt đối không báo "Đã xoá tài khoản thành công" khi tài khoản Auth vẫn còn sống.
    4. **Cô lập tuyệt đối theo `uid` (`DT2-075`):** Quét sạch 100% khóa `localStorage` gắn `::u:${uid}` của tài khoản đang xoá, nhưng **KHÔNG ĐƯỢC đụng** vào khóa của tài khoản khác (`::u:${otherUid}`) hay cấu hình thiết bị dùng chung (`yubao-device-id-v1`, đồng hồ tin cậy).

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-096` |
|---|---|---|---|
| Xoá tiến độ + Tombstone | `src/services/authService.ts:782-842` (`resetAllProgressAndCloud`) | Đã xoá cục bộ (`clearAllLocalLearningDataUnlocked`), gọi `deleteDoc(ref)` rồi ghi lại tài liệu `backup_v3` sạch có `resetTombstoneAt` (`DT2-076` ĐÃ ĐÓNG). | 1. **0 lời gọi `deleteUser()`** của `firebase/auth` trong toàn `src/` → bản ghi định danh Email/SĐT/Google trên Firebase Auth **vẫn tồn tại vĩnh viễn** sau khi phụ huynh bấm "Xoá toàn bộ dữ liệu".<br>2. Vẫn để lại 1 document Firestore `backup_v3` chứa `settings` (như `learnerName`) làm tombstone vì tài khoản chưa bị huỷ. |
| Dọn khóa `localStorage` gắn `uid` | `src/services/authService.ts:760-766` & `src/services/storageGuard.ts:345-364` | `clearAllLocalLearningDataUnlocked()` xoá các store chính, nhưng chưa quét tổng `localStorage` cho mọi khóa có hậu tố `::u:${uid}` (ví dụ `yubao-cloud-sync-meta-v1::u:${uid}` và khóa mở rộng tương lai). | Thêm hàm `purgeAllScopedKeysForUid(uid)` trong `storageGuard.ts` quét sạch cả `localStorage` lẫn `ramBuffer` cho đúng hậu tố `::u:${uid}`. |
| Luật bảo mật Firestore | `firestore.rules:24-26` | **ĐÃ SẴN:** `allow delete: if request.auth != null && request.auth.uid == uid && docId == 'backup_v3';` — không cần sửa `firestore.rules`. | Chỉ cần gọi `deleteDoc` đúng thứ tự trước `deleteUser()`. |
| Cổng chống xoá nhầm trên UI | `src/screens/ForParentsScreen.ts:131-144` & `src/screens/ProfileScreen.ts:315` | `ForParentsScreen` đã có `openParentGateModal({ requireFresh: true })` cho nút "Xoá toàn bộ dữ liệu của con", nhưng **chưa có nút riêng "Xoá vĩnh viễn tài khoản"** (khi đã đăng nhập), chưa có bước gợi ý tải JSON trước khi xoá, và chưa có bước xác nhận gõ chữ chống bấm nhầm. | Bổ sung hộp thoại xác nhận 2 tầng (Cổng phụ huynh tươi + tuỳ chọn tải JSON trước + gõ xác nhận `"XOA"`) trên cả `ForParentsScreen.ts` và `ProfileScreen.ts`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Dọn sạch toàn bộ khóa `uid` trong `src/services/storageGuard.ts`

```ts
/**
 * Xoá triệt để mọi khóa localStorage và ramBuffer thuộc đúng `uid` (hậu tố `::u:${uid}`),
 * KHÔNG chạm vào khóa của `otherUid`, khóa Guest không hậu tố, hay khóa thiết bị chung.
 * Trả về danh sách tên khóa đã xoá phục vụ kiểm toán/test.
 */
export function purgeAllScopedKeysForUid(uid: string): string[];
```

- Điều kiện khớp chính xác: `key.endsWith(\`::u:${uid}\`)` (và xoá thêm khóa metadata sync riêng của `uid` nếu có tiền tố cố định).
- Xoá đồng thời trong `localStorage` (bọc `try/catch`) và trong `ramBuffer` / `dirtyRamKeys`.

### 2.2 Hàm `deleteAccountCompletely()` trong `src/services/authService.ts`

```ts
export type DeleteAccountResult =
  | {
      ok: true;
      deletedUid: string;
      cloudDocDeleted: true;
      authUserDeleted: true;
      purgedLocalKeysCount: number;
    }
  | {
      ok: false;
      code:
        | 'not-signed-in'
        | 'requires-recent-login'
        | 'cloud-delete-failed'
        | 'auth-delete-failed'
        | 'offline';
      error: string;
      /** True nếu dữ liệu học cục bộ & đám mây đã được dọn/tombstone trước khi gặp requires-recent-login. */
      dataAlreadyCleared: boolean;
    };

export async function deleteAccountCompletely(opts?: {
  /** Cho phép test tiêm mock deleteUser mà không cần Firebase thật. */
  testDeleteAuthUser?: (uid: string) => Promise<void>;
}): Promise<DeleteAccountResult>;
```

**Luồng thực thi 6 bước nguyên tử (trong `withExclusiveLock(CLOUD_SYNC_LOCK, ...)`):**
1. **Kiểm tra trạng thái:** Nếu `state.kind !== 'signed-in'` → trả `{ ok: false, code: 'not-signed-in', error: 'Bạn đang ở chế độ Khách (không có tài khoản đám mây). Dùng mục Xoá toàn bộ tiến độ cục bộ.', dataAlreadyCleared: false }`.
2. **Kiểm tra kết nối mạng (khi không dùng `testCloudTransport`):** Nếu `navigator.onLine === false` → trả `{ ok: false, code: 'offline', error: 'Cần có kết nối mạng để xoá dữ liệu và tài khoản trên đám mây.', dataAlreadyCleared: false }`. *(Không xoá cục bộ trước khi chắc chắn kết nối được cloud để tránh mất đường thử lại.)*
3. **Bước 1 — Xoá cứng bản sao lưu trên Firestore (`deleteDoc`) TRƯỚC:**
   - Gọi `deleteDoc(doc(db, 'users', uid, 'yubao_lang', CLOUD_BACKUP_DOC_ID))`.
   - Nếu thất bại (trừ lỗi not-found) → dừng ngay và trả `code: 'cloud-delete-failed'`, **chưa gọi `deleteUser()`** để người dùng còn quyền thử lại!
4. **Bước 2 — Xoá định danh tài khoản trên Firebase Auth (`deleteUser`):**
   - Gọi `const { deleteUser } = await import('firebase/auth'); await deleteUser(auth.currentUser);` (hoặc `opts.testDeleteAuthUser(uid)` trong test).
   - **Nếu Firebase ném `auth/requires-recent-login`:**
     - **KHÔNG** báo thành công giả!
     - Ghi tombstone sạch không chứa tên thật (`learnerName: ''`) lên `backup_v3` (hoặc giữ nguyên trạng thái đã `deleteDoc` sạch) để bảo vệ dữ liệu không hồi sinh từ máy khác, và trả về `{ ok: false, code: 'requires-recent-login', error: 'Vì lý do bảo mật, bạn cần đăng nhập lại một lần nữa để xác nhận xoá vĩnh viễn tài khoản.', dataAlreadyCleared: true }`.
     - UI nhận mã `requires-recent-login` lập tức hiển thị nút **"Đăng nhập lại để hoàn tất xoá tài khoản"** (mở `openAuthModal` với callback tự động gọi lại `deleteAccountCompletely()` sau khi xác thực lại!).
5. **Bước 3 — Dọn sạch toàn bộ dữ liệu cục bộ của đúng `uid` đó:**
   - Trong `withExclusiveLock(PROGRESS_MUTATION_LOCK, ...)`:
     - Chạy `clearAllLocalLearningDataUnlocked()` (IndexedDB + Duo/Lang stores + Brain + MockBest).
     - Chạy `purgeAllScopedKeysForUid(uid)` quét sạch 100% khóa `::u:${uid}` còn lại.
     - Xoá `setLocalOwnerUid(null)`, `setActiveAccountScope(null)`, `invalidateBrainCache()`, `purgeAllRecordedBuffers()` *(nối `YL-135`)*.
6. **Bước 4 — Chuyển trạng thái về Guest sạch:**
   - Gọi `notify({ kind: 'guest' })` và trả `{ ok: true, deletedUid: uid, cloudDocDeleted: true, authUserDeleted: true, purgedLocalKeysCount }`.

### 2.3 Hộp thoại chống xoá nhầm 2 tầng (`src/components/DeleteAccountModal.ts`)

Được gọi từ 2 điểm:
- `ForParentsScreen.ts` (Phần 3: bên cạnh nút "Xoá toàn bộ dữ liệu của con", khi `isSignedIn === true` hiển thị thêm nút **"Xoá vĩnh viễn tài khoản & toàn bộ dữ liệu"**).
- `ProfileScreen.ts` (khu vực tài khoản/cài đặt cuối trang, chỉ hiện khi `isSignedIn === true`).

**Trình tự chống xoá nhầm bắt buộc:**
1. **Cổng phụ huynh tươi:** `openParentGateModal({ actionLabelVi: 'xoá vĩnh viễn tài khoản và toàn bộ dữ liệu', requireFresh: true })` (chặn 100% trẻ em bấm nhầm).
2. **Bước 1 trong Modal — Gợi ý sao lưu:** Nút 1 chạm `"Tải bản sao lưu JSON về máy trước (khuyên dùng)"` + liệt kê rõ những gì sẽ bị xoá vĩnh viễn không thể khôi phục (tài khoản đăng nhập Email/SĐT/Google khỏi hệ thống, bản sao lưu Firestore, toàn bộ tiến độ cục bộ của tài khoản này).
3. **Bước 2 trong Modal — Khóa gõ xác nhận:** Input `[data-del-confirm-input]` yêu cầu gõ đúng **`XOA`** (không phân biệt hoa/thường/dấu: `XOA` hoặc `XOÁ`) mới mở khoá nút đỏ `[data-del-confirm-submit]` `"Xoá vĩnh viễn tài khoản"`.
4. **Xử lý `requires-recent-login`:** Nếu `deleteAccountCompletely()` trả `code === 'requires-recent-login'`, modal giữ mở, báo rõ lý do và hiển thị nút `[data-del-reauth]` mở `openAuthModal` để xác thực lại rồi bấm hoàn tất xoá.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Chủ engine)* | Auth & lưu trữ | `src/services/storageGuard.ts`, `src/services/authService.ts`, `src/services/yl096DeleteAccount.test.ts` *(mới)* | 1. Thêm `purgeAllScopedKeysForUid(uid)` vào `storageGuard.ts`.<br>2. Xây `deleteAccountCompletely()` trong `authService.ts` theo đúng thứ tự 6 bước (`deleteDoc` → `deleteUser` → dọn toàn bộ local + scoped keys → chuyển Guest), xử lý đầy đủ `requires-recent-login`, `offline`, `cloud-delete-failed`.<br>3. Viết test đơn vị đầy đủ cho mọi nhánh lỗi và cô lập đa tài khoản. |
| **B** *(Phối hợp UI)* | Modal xác nhận & màn hình | `src/components/DeleteAccountModal.ts` *(mới)*, `src/screens/ForParentsScreen.ts`, `src/screens/ProfileScreen.ts`, `src/services/yl096DeleteAccountUi.test.ts` *(mới)* | 1. Xây `DeleteAccountModal.ts` (gợi ý tải JSON + ô gõ `XOA` + luồng `requires-recent-login`).<br>2. Nối vào `ForParentsScreen.ts` và `ProfileScreen.ts` sau `openParentGateModal({ requireFresh: true })`.<br>3. Viết test DOM kiểm chống xoá nhầm & nút bị khoá khi chưa gõ `XOA`. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Kiểm soát `yl096DeleteAccount.test.ts` trong regression gate sau khi đóng `YL-096`; xác nhận không cần nới rộng `firestore.rules`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Thứ tự gọi chuẩn xác (probe ghi thứ tự call):** Trong `yl096DeleteAccount.test.ts`, mock ghi mảng sự kiện `callOrder`: xác nhận **`['deleteDoc', 'deleteUser', 'clearLocal']`** đúng thứ tự 100% (tuyệt đối không gọi `deleteUser` trước `deleteDoc`).
2. **Không xoá sót 3 tầng:** Sau khi `deleteAccountCompletely()` thành công cho `uid = 'user-A'` trên máy đang có sẵn dữ liệu của cả `user-A` và `user-B`:
   - `Object.keys(localStorage).filter(k => k.includes('::u:user-A')).length === 0`.
   - IndexedDB `cards/progress/settings` đều trống sạch; `getAuthState().kind === 'guest'`.
   - Toàn bộ khóa `::u:user-B` của tài khoản B trên cùng máy còn **nguyên vẹn 100%**.
3. **Xử lý đúng 3 ca lỗi:**
   - `testDeleteAuthUser` ném `{ code: 'auth/requires-recent-login' }` → trả `{ ok: false, code: 'requires-recent-login', dataAlreadyCleared: true }` (không bao giờ trả `ok: true`!).
   - `deleteDoc` lỗi mạng → dừng sớm trả `code: 'cloud-delete-failed'`, **0 lần gọi `deleteUser`**.
   - Gọi ở chế độ Khách → trả `code: 'not-signed-in'`, không ném exception.
4. **Chống xoá nhầm trên UI:**
   - Bấm nút "Xoá vĩnh viễn tài khoản" khi chưa qua `ParentGateModal` → modal xoá không mở.
   - Trong `DeleteAccountModal`: khi ô `[data-del-confirm-input]` rỗng hoặc gõ `"abc"` → nút `[data-del-confirm-submit]` ở trạng thái `disabled === true`; gõ `"XOA"` → `disabled === false`.
5. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-011` (Parent Gate ĐÃ ĐÓNG), `DT2-075` (khóa `::u:${uid}` ĐÃ ĐÓNG), `DT2-076` (`resetAllProgressAndCloud` ĐÃ ĐÓNG), `firestore.rules` (đã có `allow delete`).
- **Mở khoá cho:** **`YL-141`** (Nghị định 13/2023/NĐ-CP) và **`YL-140`** (COPPA) — cả hai mã pháp lý đều cần cơ chế xoá tài khoản trọn gói `YL-096` hoàn tất để khép trọn quyền xoá dữ liệu.
