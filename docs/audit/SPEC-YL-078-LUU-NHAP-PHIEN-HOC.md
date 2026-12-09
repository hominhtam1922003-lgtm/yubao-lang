# ĐẶC TẢ KỸ THUẬT — `YL-078`: LƯU NHÁP PHIÊN HỌC BỀN BỈ CHỐNG MẤT BÀI KHI RỚT MẠNG / KILL TAB / SẬP NGUỒN

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `d268872e`, sau `DT2-068`, `DT2-070`, `DT2-075`, `DT2-056` ĐÃ ĐÓNG và `YL-119`, `YL-133` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-078`** (**P1** — `DATA-07`: Mất mạng / app đóng giữa buổi — kết quả phiên không được lưu).
- **Mã gộp thi công chung 1 module:** **`YL-057`** (P2 — tab bị iOS kill khi chuyển app/khoá màn hình giữa buổi học), **`YL-059`** (P2 — hết pin/sập nguồn/Safari crash giữa buổi học); nối phần đồng bộ cloud khi online trở lại với **`YL-156`** (`SPEC-VONG-HOC.md`).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 13 Atlas `DATA-07`, `PLAT-08`, `PLAT-10`).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-078`, `YL-057`, `YL-059`, `D-02`).
  - **Luật bất biến bắt buộc:**
    1. **Bắt buộc lưu xuống `localStorage` phân vùng theo `uid` (`safeScopedSetItem`), CẤM dùng `sessionStorage`:** `sessionStorage` bị xoá sạch khi Safari crash/sập nguồn (`YL-059`), còn `localStorage` không gắn `uid` sẽ rò nháp sang tài khoản khác trên máy dùng chung (`DT2-075`).
    2. **Ghi checkpoint ngay sau MỖI câu trả lời xong (không chỉ chờ `pagehide`/`beforeunload`):** Sập nguồn hoặc iOS jetsam giết tiến trình tab thường **không bắn `beforeunload`** — lưu ngay sau mỗi câu là bảo đảm duy nhất để tối đa chỉ mất 0–1 câu đang dở.
    3. **An toàn với bài thi thử tính giờ (`MockTestScreen`):** Khôi phục nháp phải khôi phục luôn **đồng hồ còn lại `secLeft`** (không reset lại `8:00` để tránh lợi dụng đóng tab kéo dài giờ thi).
    4. **Không ghi đúp XP / không làm vỡ dữ liệu cũ:** Hoàn thành phiên hoặc người học bấm `"Làm lại từ đầu"` phải gọi `clearSessionDraft()` ngay; draft cắt cụt/hỏng JSON tự bỏ qua không gây trắng trang; dùng đồng hồ tin cậy `getTrustedNowMs()` (`DT2-070`) cho hạn TTL 2 giờ.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Khoảng trống cần xây cho `YL-078` / `057` / `059` |
|---|---|---|---|
| Buổi ôn FSRS (`ReviewScreen.ts`) | `src/screens/ReviewScreen.ts:96` (`DT2-068` ĐÃ ĐÓNG) | Đã lưu điểm và trạng thái từng thẻ ngay khi chấm (`reviewCardAndAward`) → **đã miễn nhiễm** với đóng app/rớt mạng giữa buổi. | Không cần sửa `ReviewScreen.ts`. |
| Phiên học chính ZH/EN/JA | `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts` | Toàn bộ biến trạng thái phiên (`idx`, `correct`, `attemptCount`, `skippedCount`, `combo`, `hearts`, thống kê 3 loại `YL-005`) nằm hoàn toàn trong RAM cục bộ, chỉ ghi kết quả khi xong câu cuối. **0 listener `visibilitychange`/`pagehide`** trong toàn `src/`. | Xây `sessionDraft.ts`, ghi nháp ngay sau mỗi câu đã chấm + `pagehide` / `visibilitychange(hidden)`, hiện thanh `"Tiếp tục từ câu X/N"` khi mở lại đúng bài trong vòng 2 giờ. |
| Phòng Thi thử 16 câu / 8 phút | `src/screens/MockTestScreen.ts:293-339` | `questions`, `answers` (`Map<string, string>`), `qIdx`, `secLeft` chỉ giữ trên RAM tới lúc `finishExam()`. Chuyển sang Zalo/khoá màn hình iPhone 2 phút bị Safari reload là mất sạch 12/16 câu đã làm! | Lưu nháp nhẹ gồm danh sách câu (hoặc `stage` + `questions` thu gọn), `answers`, `qIdx`, `secLeft`; khôi phục đúng đồng hồ còn lại. |
| Đồng bộ đám mây sau khi học lúc mất mạng | `src/services/authService.ts` | Hoàn thành bài lúc `navigator.onLine === false` đã lưu trọn cục bộ, nhưng khi mạng có lại chưa có listener `window.addEventListener('online', ...)` tự xả đồng bộ nền cho bản ghi `pendingSync`. | Gắn cờ `hasPendingOfflineSync` (theo `uid`) trong `authService.ts` + listener `online` (debounce 2s) tự gọi `syncCloudProgress()` một lần khi mạng hồi phục. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Module dùng chung `src/services/sessionDraft.ts`

- **Khóa lưu trữ duy nhất (chỉ giữ 1 nháp mới nhất/tài khoản để không phình `localStorage` — `YL-084`):**
  - `export const SESSION_DRAFT_KEY = 'yubao-session-draft-v1';` (đọc/ghi qua `safeScopedGetItem` / `safeScopedSetItem` / `safeScopedRemoveItem`, tự động cô lập theo `uid` `DT2-075` và nằm trong danh sách khóa nhạy cảm `ybsec1` `YL-133` nếu cần).
  - Hạn sống mặc định: `export const SESSION_DRAFT_TTL_MS = 2 * 60 * 60_000;` (2 giờ theo `getTrustedNowMs()`).
  - Trần kích thước cứng: `MAX_DRAFT_CHARS = 24_000` (~24 KB; nếu serialize vượt trần thì từ chối ghi thay vì làm đầy quota).

```ts
export type SessionDraftKind = 'duo' | 'lang' | 'mock-test';

export interface LessonSessionDraft {
  schemaVersion: 1;
  kind: 'duo' | 'lang';
  /** Khóa định danh tuyến chính xác, vd: 'zh:unit:t1:l2', 'en:unit:u3:s4', 'ja:legendary:u1'. */
  routeKey: string;
  lang: ActiveLanguage;
  savedAtMs: number;
  /** Tổng số câu ban đầu và chỉ số câu hiện tại (1-based hoặc 0-based thống nhất). */
  totalQuestions: number;
  currentIdx: number;
  /** Danh sách ID câu hỏi theo đúng thứ tự hàng đợi để khớp lại 100% khi khôi phục. */
  questionIds: string[];
  stats: {
    attemptCount: number;
    correctCount: number;
    firstTryCorrectCount: number;
    afterHintCorrectCount: number;
    seenAnswerRetryCount: number;
    skippedCount: number;
    combo: number;
    maxCombo: number;
    hearts: number;
    xpRunning?: number;
  };
}

export interface MockTestSessionDraft {
  schemaVersion: 1;
  kind: 'mock-test';
  /** Vd: 'mock:zh:st1', 'mock:en:st2'. */
  routeKey: string;
  lang: ActiveLanguage;
  stage: 1 | 2 | 3 | 4;
  savedAtMs: number;
  qIdx: number;
  secLeft: number;
  /** Lưu cặp [questionId, chosenValue] đã trả lời + ảnh chụp câu hỏi gọn để khôi phục chính xác 16 câu. */
  answers: [string, string][];
  questionSnapshot: {
    id: string;
    section: 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';
    promptVi: string;
    stimulus?: string;
    subStimulus?: string;
    speakText?: string;
    audioPath?: string;
    options: { label: string; value: string }[];
    answer: string;
    explainVi: string;
  }[];
}

export type SessionDraftPayload = LessonSessionDraft | MockTestSessionDraft;

export function saveSessionDraft(draft: SessionDraftPayload): boolean;
export function loadValidSessionDraft(routeKey: string, ttlMs?: number): SessionDraftPayload | null;
export function clearSessionDraft(routeKey?: string): void;
```

**Bất biến an toàn khi nạp (`loadValidSessionDraft`):**
1. Đọc từ `safeScopedGetItem(SESSION_DRAFT_KEY)` → `JSON.parse` bọc `try/catch`; nếu JSON hỏng/cắt cụt hoặc sai `schemaVersion` → gọi `clearSessionDraft()` và trả `null` (**0 exception**).
2. Kiểm tra `draft.routeKey === routeKey`.
3. Kiểm tra hạn TTL theo đồng hồ tin cậy: `const age = getTrustedNowMs() - draft.savedAtMs;` nếu `age < 0 || age > ttlMs` → xoá nháp hết hạn và trả `null`.
4. Kiểm tra `currentIdx > 0` (hoặc `answers.length > 0` với `mock-test` và `secLeft > 0`) — chưa làm câu nào thì không cần hiện banner khôi phục.

### 2.2 Tích hợp vào 3 màn hình học & thi (`DuoLessonScreen`, `LangLessonScreen`, `MockTestScreen`)

1. **Thời điểm lưu nháp (kép — chịu cả tab kill lẫn sập nguồn):**
   - **Ngay sau mỗi câu được chấm** (trong nhánh chuyển câu / ghi nhận đáp án của cả 3 màn hình) gọi `saveSessionDraft(...)`.
   - **Trên sự kiện vòng đời tab:** Đăng ký `window.addEventListener('pagehide', onHide)` và `document.addEventListener('visibilitychange', onVis)` (khi `document.visibilityState === 'hidden'`), gọi `saveSessionDraft(...)` nếu phiên đang dở dang (`phase === 'exam'` hoặc `idx > 0 && idx < questions.length`). **Bắt buộc gỡ bỏ cả 2 listener trong hàm cleanup trả về của screen** để không rò listener khi chuyển route!
2. **Trải nghiệm khôi phục khi mở lại (`data-session-draft-banner`):**
   - Khi mở lại đúng `routeKey` còn nháp hợp lệ, hiện thẻ chọn gọn rõ ràng ngay đầu màn hình:
     - *"Phát hiện bài học đang làm dở (câu ${X}/${N})"* (với `MockTestScreen`: thêm *"còn ${mm:ss}"*).
     - Nút chính `[data-draft-resume]`: **"Tiếp tục làm tiếp →"** (nạp đúng `currentIdx`/`stats`/`answers`/`secLeft`; với `Duo`/`Lang` tái khớp mảng `questions` theo `questionIds` để giữ nguyên câu đã qua và câu còn lại!).
     - Nút phụ `[data-draft-restart]`: **"Làm lại từ đầu"** (gọi `clearSessionDraft(routeKey)` và bắt đầu từ câu 1).
3. **Dọn nháp sạch sẽ:**
   - Khi hoàn thành phiên (`renderDone()` / `finishExam()`), gọi ngay `clearSessionDraft(routeKey)` để không bao giờ mời làm lại bài đã nộp!
   - Khi chạy `clearAllLocalLearningDataUnlocked()` / `signOutAccount()` (`authService.ts`), xoá sạch nháp của scope đó.

### 2.3 Xả đồng bộ đám mây tự động khi mạng có lại (`src/services/authService.ts`)

- Trong `triggerBackgroundSync()` / `syncCloudProgress()`:
  - Nếu gặp lỗi mạng hoặc `navigator.onLine === false` khi đang `signed-in`, đánh dấu cờ bền `yubao-pending-cloud-sync-v1` (theo `uid`) bằng `safeScopedSetItem(..., '1')`.
  - Khi khởi tạo `initAuth()` (1 lần duy nhất): đăng ký `window.addEventListener('online', ...)` — nếu đang `signed-in` và có cờ `pending`, đợi debounce `1500 ms` rồi gọi `syncCloudProgress()`; khi `ok === true` thì xoá cờ `pending`.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Module lưu nháp & 3 màn hình | `src/services/sessionDraft.ts` *(mới)*, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/MockTestScreen.ts`, `src/services/yl078SessionDraft.test.ts` *(mới)* | 1. Xây `sessionDraft.ts` (`saveSessionDraft`, `loadValidSessionDraft`, `clearSessionDraft`, TTL 2h bằng `trustedClock`, cô lập `uid`, chịu JSON cắt cụt).<br>2. Tích hợp lưu sau từng câu + `pagehide`/`visibilitychange` (có cleanup gỡ listener) + thẻ khôi phục `[data-session-draft-banner]` vào `DuoLessonScreen`, `LangLessonScreen`, `MockTestScreen` (bảo toàn `secLeft`).<br>3. Viết test tự động `yl078SessionDraft.test.ts`. |
| **A** *(Phối hợp nhỏ)* | Xả sync offline & dọn khi reset | `src/services/authService.ts`, `src/services/localDataCrypto.ts` | 1. Gọi `clearSessionDraft()` trong `clearAllLocalLearningDataUnlocked()`.<br>2. Thêm cờ `pending` khi sync offline + listener `online` tự gọi `syncCloudProgress()` một lần khi có mạng lại.<br>3. *(Tuỳ chọn)* Đưa `SESSION_DRAFT_KEY` vào danh sách khóa nhạy cảm của `localDataCrypto.ts` (`YL-133`). |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Đưa `yl078SessionDraft.test.ts` vào regression gate sau khi đóng `YL-078` / `YL-057` / `YL-059`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Khôi phục sau crash/sập nguồn (KHÔNG cần `pagehide`):** Trong `yl078SessionDraft.test.ts`, trả lời xong 3 câu trong `DuoLessonScreen`, `LangLessonScreen` và `MockTestScreen` → kiểm tra trực tiếp `localStorage` **ngay trước khi bắn `pagehide`**: đã có bản nháp hợp lệ chứa đúng `currentIdx = 3` (hoặc `answers.length === 3` + `secLeft < 480`).
2. **Khôi phục trọn vẹn khi mở lại:** Unmount màn hình (mô phỏng tab bị kill `YL-057`) → mount lại đúng route → `[data-session-draft-banner]` xuất hiện → bấm `[data-draft-resume]` đưa người học về đúng câu 4, giữ nguyên điểm đúng/sai và `secLeft` (không reset về `8:00`); hoàn thành bài xong thì `loadValidSessionDraft(routeKey) === null`.
3. **Chịu lỗi JSON hỏng & hết hạn TTL 2 giờ:**
   - Ghi chuỗi cắt cụt `'{"schemaVersion":1,"kind":"duo"'` vào `SESSION_DRAFT_KEY` → mở bài bình thường từ câu 1, **0 exception**, key hỏng bị dọn sạch.
   - Dịch `trustedClock` tiến `+2 giờ 1 phút` → `loadValidSessionDraft()` trả `null` và tự xoá nháp cũ.
4. **Cô lập tài khoản (`DT2-075`):** Lưu nháp khi `setActiveAccountScope('user-A')` → chuyển sang `setActiveAccountScope('user-B')` hoặc `null` (Guest) → `loadValidSessionDraft()` trả `null` (0 rò rỉ nháp chéo tài khoản).
5. **Tự đồng bộ khi mạng hồi phục:** Giả lập đăng nhập + hoàn thành bài lúc `offline` → cờ pending được đặt → bắn sự kiện `window.dispatchEvent(new Event('online'))` → `syncCloudProgress()` được gọi tự động và cờ pending được xoá khi sync thành công.
6. **Xanh toàn bộ cổng:** `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Đã có nền:** `DT2-056`, `DT2-068`, `DT2-070`, `DT2-075` (ĐÃ ĐÓNG), `YL-119` (SW offline fallback đang CHỜ NGHIỆM THU).
- **Khép đồng thời khi hoàn tất đặc tả này:** Đóng trọn bộ cụm 3 mã **`YL-078`**, **`YL-057`** và **`YL-059`** bằng duy nhất 1 module `src/services/sessionDraft.ts` + listener `online` sync.
