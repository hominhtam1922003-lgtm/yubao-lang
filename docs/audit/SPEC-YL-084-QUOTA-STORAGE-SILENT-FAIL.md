# ĐẶC TẢ KỸ THUẬT — `YL-084`: CHẶN THẤT BẠI IM LẶNG KHI ĐẦY QUOTA / RƠI RAM INDEXEDDB / DUYỆT RIÊNG TƯ

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `b4d52842`, sau `DT2-054`, `DT2-056`, `DT2-079` ĐÃ ĐÓNG và `DT2-019` `42f05bcb`, `YL-056` `4d4de3fe` đang CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-084`** (**P1** — `DATA-14`: Quota `localStorage`/IndexedDB đầy vì dữ liệu phình — ghi mới thất bại im lặng).
- **Mã gộp khép đồng thời:** **`DT2-049`** (P1 — IndexedDB mở lỗi rơi lặng lẽ sang DB trong RAM), **`YL-055`** (P2 — Duyệt riêng tư: học xong đóng tab là mất hết).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 13 Atlas `DATA-14`, `PLAT-06`; Mục 26 đo thực tế `DT2-019`).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-084`, `YL-055`, `D-05` nén sự kiện thô sau 90 ngày chống phình IndexedDB).
  - **Luật bất biến bắt buộc:**
    1. **Không viết trùng cơ chế đã xây ở `DT2-019` & `YL-056`:** `cacheBudgetManager.ts` (`42f05bcb`) đã có trần LRU cho audio/strokes + `requestPersistentStorage` + `sampleStorageEstimate`; `storageGuard.ts:417` (`4d4de3fe`) đã có `checkQuotaAndPurgeMediaCaches` xả cache media khi `>= 80%`. `YL-084` **tái sử dụng 100%** các hàm đó và chỉ bịt đúng **4 lỗ hổng còn hở** trong code hiện tại!
    2. **Ưu tiên bảo vệ dữ liệu học sinh sống còn trên tài nguyên tái tải được:** Khi bất kỳ lệnh ghi tiến độ (`safeDbPut` hoặc `safeStorageSetItem`) gặp `QuotaExceededError`, hệ thống phải lập tức **xả cache media tĩnh (`AUDIO_CACHE` + `STROKES_CACHE`) rồi thử ghi lại 1 lần** — **TUYỆT ĐỐI không bao giờ xoá IndexedDB tiến độ hay `localStorage` thẻ FSRS/sao lưu**.
    3. **Không bao giờ rơi sang RAM im lặng:** Mọi nhánh `createMemoryFallbackDb()` trong `db.ts` và chế độ Duyệt riêng tư tạm thời trên Safari 17+ phải nổi banner cảnh báo rõ ràng trên cả 3 ngôn ngữ (`AppShell.ts`, nơi `LangShell.ts` gọi chung) kèm nút Đăng nhập / Tải JSON.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-084` / `DT2-049` / `YL-055` |
|---|---|---|---|
| Ghi `localStorage` | `src/services/storageGuard.ts:153-180` (`DT2-056` ĐÃ ĐÓNG) | Đã có verify read-back, đệm RAM trong phiên, đếm lỗi và cảnh báo. | Khi gặp `QuotaExceededError`, chưa tự dọn các khóa phụ tái tạo được (như `SESSION_DRAFT_KEY` cũ) hoặc nhắc user giải phóng bộ nhớ. |
| Xả cache media khi áp lực quota | `src/services/cacheBudgetManager.ts` (`DT2-019`) & `src/services/storageGuard.ts:417` (`YL-056`) | Đã có LRU cho audio/strokes và `checkQuotaAndPurgeMediaCaches({ threshold: 0.8 })`. | Chỉ chạy lúc khởi động/chủ động gọi — **chưa nối vào nhánh `catch (err)` khi `safeDbPut` gặp `QuotaExceededError` giữa lúc người học đang học!** |
| Mở IndexedDB rơi sang RAM (`DT2-049`) | `src/services/db.ts:184-199` | Nhánh `typeof indexedDB === 'undefined'` và `.catch(() => createMemoryFallbackDb())` **vẫn nuốt lỗi 100% im lặng**, không gọi `recordIdbWriteFailure()` và không có cờ `isUsingMemoryFallbackDb()`. | Nối trực tiếp sang `storageGuard` + xuất cờ `isUsingMemoryFallbackDb()` + phát cảnh báo `AppShell.ts`. |
| Ghi IndexedDB gặp `QuotaExceededError` | `src/services/srsEngine.ts:183-196` (`safeDbPut`) | Đã bọc `try/catch` gọi `recordIdbWriteFailure(store, context, err)` — nhưng chưa nhận diện `QuotaExceededError` để tự xả cache media + thử ghi lại 1 lần! | Nâng `safeDbPut` tự giải cứu 1 lần khi gặp `QuotaExceededError`. |
| Duyệt riêng tư Safari iOS 17+ (`YL-055`) | Quét toàn `src/` cho `suspectedPrivateMode` | **0 dòng code** — trên Safari 17+ Private Browsing, `localStorage` và `IndexedDB` cho ghi thành công trong phiên (0 exception) nhưng quota bị ép rất nhỏ (< ~100 MB) rồi xoá sạch khi đóng tab! | Bổ sung `probeStorageEphemerality()` dựa trên `sampleStorageEstimate()` / `estimate()` để cảnh báo sớm chế độ duyệt riêng tư. |
| Cảnh báo & nút dọn cache trên UI | `src/components/AppShell.ts:300-306` & `src/screens/ProfileScreen.ts:256-265` | Banner `data-shell-storage-warning` chỉ hiện khi `storageDiag.degraded`, chưa hiện khi `isUsingMemoryFallbackDb()` / `suspectedPrivateMode` và chưa có nút 1 chạm giải phóng bộ nhớ đệm hoặc tải file JSON; `ProfileScreen` chưa hiện thanh dung lượng `usageMb / quotaMb` và nút dọn cache. | Bổ sung nút giải cứu trực tiếp trên banner `AppShell.ts` và mục quản lý dung lượng bộ nhớ đệm trên `ProfileScreen.ts`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Bịt lỗ hổng rơi RAM im lặng trong `src/services/db.ts` (`DT2-049`)

```ts
export type DbBackendMode = 'indexeddb' | 'memory-fallback';

let activeDbBackend: DbBackendMode = 'indexeddb';
let memoryFallbackReason: string | null = null;

export function getDbBackendMode(): DbBackendMode;
export function isUsingMemoryFallbackDb(): boolean;
export function getMemoryFallbackReason(): string | null;
```

- Trong `getDb()` (`src/services/db.ts:184-199`):
  - Nhánh `typeof indexedDB === 'undefined'`: đặt `activeDbBackend = 'memory-fallback'`, `memoryFallbackReason = 'indexeddb-unavailable'`, gọi `recordIdbWriteFailure('openDB', 'db:indexeddbUnavailable', new Error('IndexedDB is unavailable'))`.
  - Nhánh `.catch((err) => { ... })`: đặt `activeDbBackend = 'memory-fallback'`, `memoryFallbackReason = err instanceof Error ? err.message : String(err)`, gọi `recordIdbWriteFailure('openDB', 'db:openFallbackRam', err)`.
  - Trong `resetDbHandle()`: đặt lại `activeDbBackend = 'indexeddb'`, `memoryFallbackReason = null` (an toàn cho unit test!).

### 2.2 Phát hiện `QuotaExceededError` & chế độ duyệt riêng tư tạm thời (`src/services/storageGuard.ts`)

1. Thêm helper nhận diện lỗi đầy quota chuẩn đa trình duyệt (Chrome, Safari, Firefox):
   ```ts
   export function isQuotaExceededError(err: unknown): boolean {
     if (!err || typeof err !== 'object') return false;
     const e = err as { name?: string; code?: number; message?: string };
     return (
       e.name === 'QuotaExceededError' ||
       e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
       e.code === 22 ||
       e.code === 1014 ||
       /quota|storage full|disk full/i.test(String(e.message ?? ''))
     );
   }
   ```
2. Mở rộng `StorageDiagnostics` thêm 2 trường tương thích ngược:
   ```ts
   suspectedPrivateMode: boolean;
   quotaPressureHigh: boolean; // true khi usageRatio >= 0.8
   ```
3. Thêm hàm `probeStorageEphemerality(opts?)` (gọi 1 lần nền lúc khởi động, tái sử dụng dữ liệu `navigator.storage.estimate()`):
   - Heuristic an toàn tránh dương tính giả trên Desktop/Android: chỉ bật `suspectedPrivateMode = true` khi **đồng thời** `(isWebKitOrSafari(ua) && quotaBytes > 0 && quotaBytes < 120 * 1024 * 1024)` (Safari/iOS thường cấp ≥ vài trăm MB đến vài GB ở chế độ thường, nhưng kẹp chặt dưới ~100 MB ở Private Browsing).
   - Khi `usageRatio >= 0.8`, đặt `quotaPressureHigh = true` và kích hoạt `checkQuotaAndPurgeMediaCaches({ threshold: 0.8 })` (đã có từ `YL-056`) rồi cập nhật lại `quotaPressureHigh` sau khi xả.

### 2.3 Tự động giải cứu 1 lần trong `safeDbPut` (`src/services/srsEngine.ts:183-196`)

```ts
async function safeDbPut<Store extends 'cards' | 'progress' | 'settings'>(
  db: Awaited<ReturnType<typeof getDb>>,
  store: Store,
  value: ...,
  context: string,
): Promise<boolean> {
  try {
    await db.put(store, value as never);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      // Tự động xả toàn bộ cache media tái tải được (audio/strokes) rồi thử ghi lại đúng 1 lần!
      await checkQuotaAndPurgeMediaCaches({ threshold: 0 }).catch(() => {});
      try {
        await db.put(store, value as never);
        return true;
      } catch (retryErr) {
        recordIdbWriteFailure(store, `${context}:afterMediaPurge`, retryErr);
        return false;
      }
    }
    recordIdbWriteFailure(store, context, err);
    return false;
  }
}
```
- **Chặn vòng lặp vô hạn:** Chỉ thử lại tối đa **đúng 1 lần** sau khi xả cache media; nếu vẫn đầy thật (máy cạn sạch dung lượng ổ cứng), gọi `recordIdbWriteFailure(...)` để banner đỏ nổi lên ngay lập tức và hướng dẫn user đăng nhập / tải file JSON.

### 2.4 Bổ sung UI cảnh báo & nút dọn bộ nhớ đệm (`AppShell.ts` & `ProfileScreen.ts`)

1. **`src/components/AppShell.ts:300-306`** *(tự động phủ luôn cả EN/JA qua `LangShell.ts`)*:
   - Hiển thị `data-shell-storage-warning` khi `storageDiag.degraded || storageDiag.suspectedPrivateMode || storageDiag.quotaPressureHigh || isUsingMemoryFallbackDb()`.
   - Phân biệt 3 thông điệp rõ nguyên nhân (không đổ lỗi người dùng):
     - Rơi RAM / chặn ghi (`degraded || isUsingMemoryFallbackDb`): *"Bộ nhớ trình duyệt đang bị chặn hoặc rơi sang RAM tạm — tiến độ sẽ mất khi đóng trang."*
     - Nghi duyệt riêng tư (`suspectedPrivateMode`): *"Bạn có thể đang dùng chế độ Duyệt riêng tư — tiến độ Khách sẽ tự xoá khi đóng tab."*
     - Đầy bộ nhớ (`quotaPressureHigh`): *"Bộ nhớ trình duyệt sắp đầy — hãy giải phóng bộ nhớ đệm âm thanh/nét chữ (không mất tiến độ)."*
   - Gắn 2 nút hành động trực tiếp: `[data-shell-purge-cache]` (**"Dọn đệm âm thanh"** gọi `checkQuotaAndPurgeMediaCaches({ threshold: 0 })`) và `[data-open-auth]` / link `#/profile` (**"Đăng nhập / Xuất JSON"**).
2. **`src/screens/ProfileScreen.ts`:**
   - Trong khối "Kiểm tra Môi trường", hiển thị thêm chỉ số gọn: `Bộ nhớ trình duyệt: ${usageMb} MB / ${quotaMb} MB (${Math.round(usageRatio * 100)}%)` (nếu trình duyệt hỗ trợ `estimate()`) kèm nút `[data-pr-purge-media-cache]` **"Giải phóng đệm âm thanh & nét chữ (giữ nguyên tiến độ)"** có thông báo kết quả rõ ràng.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **A** *(Phối hợp engine)* | Tầng DB & cứu hộ quota | `src/services/db.ts`, `src/services/storageGuard.ts`, `src/services/srsEngine.ts`, `src/services/yl084QuotaStorage.test.ts` *(mới)* | 1. Nối `createMemoryFallbackDb()` trong `db.ts` sang `recordIdbWriteFailure()` + xuất `isUsingMemoryFallbackDb()` (`DT2-049`).<br>2. Thêm `isQuotaExceededError()`, `suspectedPrivateMode`, `quotaPressureHigh`, `probeStorageEphemerality()` vào `storageGuard.ts`.<br>3. Nâng cấp `safeDbPut()` trong `srsEngine.ts`: khi gặp `QuotaExceededError`, gọi `checkQuotaAndPurgeMediaCaches({ threshold: 0 })` và thử ghi lại đúng 1 lần.<br>4. Viết bộ test engine trong `yl084QuotaStorage.test.ts`. |
| **B** *(Chủ UI)* | Banner 3 ngôn ngữ & Profile | `src/components/AppShell.ts`, `src/screens/ProfileScreen.ts`, `src/main.ts` *(gọi `probeStorageEphemerality` nền)*, `src/services/yl084QuotaUi.test.ts` *(mới)* | 1. Mở rộng `data-shell-storage-warning` trong `AppShell.ts` cho 3 nhánh (rơi RAM `DT2-049`, duyệt riêng tư `YL-055`, đầy quota `YL-084`) kèm nút dọn cache media & đăng nhập/xuất JSON.<br>2. Thêm dòng hiển thị dung lượng + nút `[data-pr-purge-media-cache]` trong `ProfileScreen.ts`.<br>3. Viết test DOM kiểm tra hiển thị trên cả ZH/EN/JA. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Đảm bảo `yl084QuotaStorage.test.ts` và `wave4BlockKGates.test.ts` (`YL-056`) cùng xanh trong regression gate. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Test `DT2-049` (rơi RAM không còn im lặng):** Trong `yl084QuotaStorage.test.ts`, mô phỏng `openDB` reject lỗi bảo mật → `isUsingMemoryFallbackDb() === true`, `getStorageDiagnostics().degraded === true`, `idbWriteFailureCount >= 1`, và banner `[data-shell-storage-warning]` xuất hiện trên cả `#/path` (ZH) lẫn `#/en/path` (EN) và `#/ja/path` (JA).
2. **Test cứu hộ `QuotaExceededError` trong `safeDbPut`:**
   - Giả lập `db.put` ném `DOMException('Quota exceeded', 'QuotaExceededError')` ở lần 1 và thành công ở lần 2 → xác nhận `checkQuotaAndPurgeMediaCaches({ threshold: 0 })` được gọi đúng 1 lần, `safeDbPut` trả `true`, và tiến độ được ghi thành công (0 mất dữ liệu).
   - Giả lập `db.put` ném `QuotaExceededError` ở cả 2 lần → dừng ngay sau 1 lần retry (0 vòng lặp vô hạn), trả `false`, `idbWriteFailureCount` tăng lên `1` và banner cảnh báo nổi lên.
3. **Test nhận diện Safari 17+ Private Mode (`YL-055`):**
   - Giả lập Safari UA + `estimate()` trả `{ usage: 2_000_000, quota: 50_000_000 }` (< 120 MiB) → `suspectedPrivateMode === true`, banner cảnh báo duyệt riêng tư xuất hiện.
   - Giả lập Safari UA + `estimate()` trả `{ usage: 5_000_000, quota: 1_000_000_000 }` (1 GB) hoặc Chrome Desktop → `suspectedPrivateMode === false` (0 dương tính giả).
4. **Test nút dọn cache trên `ProfileScreen`:** Bấm `[data-pr-purge-media-cache]` → chỉ xoá `SW_AUDIO_CACHE_NAME` & `SW_STROKES_CACHE_NAME`, **0 chạm** vào khóa tiến độ `localStorage` hay `IndexedDB`.
5. **Xanh toàn bộ cổng:** `wave5StorageAndWorksheet.test.ts` (`DT2-019`), `wave4BlockKGates.test.ts` (`YL-056`), `yl084QuotaStorage.test.ts`, `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-054`, `DT2-056` (ĐÃ ĐÓNG), `DT2-019` (`42f05bcb` CHỜ NGHIỆM THU), `YL-056` (`4d4de3fe` CHỜ NGHIỆM THU).
- **Khép đồng thời khi hoàn tất đặc tả này:** Đóng trọn bộ 3 mã **`YL-084`**, **`DT2-049`** và **`YL-055`**.
