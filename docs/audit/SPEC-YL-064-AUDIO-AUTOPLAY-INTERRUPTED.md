# ĐẶC TẢ KỸ THUẬT — `YL-064`: XỬ LÝ AUTOPLAY BỊ CHẶN & `AudioContext` KẸT `suspended` / `interrupted` TRÊN iOS SAFARI

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `78a75c2a`).
- **Mã chính:** **`YL-064`** (**P1** — `AUD-04`: Autoplay bị chặn + `AudioContext` kẹt `suspended`/`interrupted` — bấm nghe lần đầu không tiếng).
- **Mã liên thông cùng tệp `audioPlayer.ts` / `recorder.ts`:** `YL-063` (P1 — gạt nút im lặng iPhone câm phần phát lại bản thu bằng Web Audio), `YL-070` (P2 — cuộc gọi/Siri cắt ngang Radio làm kẹt trạng thái đang phát), `YL-066` (P2 — file audio `stalled` treo im lặng khi mạng chập chờn), `YL-012` (sửa mic iOS).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 12.1 điểm gãy #2 về trạng thái `interrupted` đặc thù của iOS WebKit; Mục 26 đính chính `PERF-11` — chỉ dùng 1 `AudioContext` chia sẻ, không rò buffer).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-064`, `YL-063`, `YL-066`, `YL-070`, `YL-012`).
  - **Luật bất biến bắt buộc:**
    1. **Giữ tương thích ngược 100% chữ ký `audioService.play(relPath, rate, onEnd): Promise<boolean>`:** Mọi caller hiện hành vẫn nhận `boolean` bình thường; bổ sung thêm kênh kết quả chi tiết `playDetailed(...)` / `getLastPlayFailureReason()` để phân biệt rõ **`autoplay-blocked`** vs **`network-or-decode-error`** vs **`interrupted`** vs **`superseded`**.
    2. **Cấm rơi lặng sang giọng máy TTS khi bị chặn Autoplay:** Khi `audio.play()` ném `NotAllowedError` (trình duyệt chặn tự động phát do thiếu cử chỉ chạm của người dùng), **TUYỆT ĐỐI KHÔNG** rơi sang `speakChineseTts` / `speakLangText` mà hiển thị nút/chip nhẹ *"Chạm để nghe âm thanh"* để lần chạm kế tiếp phát đúng MP3 chuẩn!
    3. **Xử lý trạng thái `'interrupted'` đặc thù iOS Safari:** Mọi nơi gọi `AudioContext` (`audioPlayer.ts` và `recorder.ts`) phải coi `state === 'suspended' || state === 'interrupted'` là cần gọi `ctx.resume()` trong cử chỉ người dùng gần nhất (và mở khoá 1 lần tại `pointerdown`/`keydown` toàn cục).
    4. **Tương thích nút gạt im lặng iPhone (`YL-063`):** Phát lại bản thu giọng người học (`recorder.ts:playRecordedAudio`) phải thiết lập `navigator.audioSession.type = 'playback'` (khi iOS 17+ hỗ trợ) hoặc ưu tiên `<audio playsinline>` cho WAV Blob sạch trước khi fallback Web Audio, để người học gạt nút im lặng vẫn nghe được giọng mình như giọng mẫu MP3.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Thành phần | Vị trí đo thật trong code | Hiện trạng đo thật | Lỗi thực tế xảy ra trên iPhone/iPad |
|---|---|---|---|
| `AudioService.play()` | `src/services/audioPlayer.ts:38-69` | Dòng 59–68 bọc `await audio.play()` trong `catch { finish(); return false; }` — **nuốt sạch tên lỗi `NotAllowedError`**, không có watchdog khi `stalled`, không phân biệt bị `stop()` đè (`superseded`) với lỗi autoplay hay lỗi mạng, không lắng nghe sự kiện `pause` bất ngờ từ hệ điều hành (cuộc gọi/Siri). | 1. Khi mở câu nghe tự động trên Safari iOS, `play()` ném `NotAllowedError` → trả `false` → `RadioScreen.ts:158` tưởng MP3 hỏng nên gọi `speakChineseTts` giọng máy!<br>2. Mạng 4G chập chờn gây `stalled` → nút phát kẹt vô hạn. |
| `AudioService.playSfx()` | `src/services/audioPlayer.ts:116-120` | Chỉ kiểm `if (ctx.state === 'suspended') ctx.resume()` — **bỏ sót trạng thái `'interrupted'`** đặc thù của iOS WebKit sau khi nghe điện thoại / bật Siri / chuyển app rồi quay lại! | Toàn bộ SFX và âm thanh Web Audio im bặt sau khi thoát ra màn hình chính quay lại Safari. |
| `recorder.ts` (`playRecordedAudio` & `start`) | `src/services/recorder.ts:224-271, 357, 383` | 1. Chỉ kiểm `ctx.state === 'suspended'` (bỏ sót `'interrupted'`).<br>2. `playRecordedAudio()` (dòng 228–257) ưu tiên phát bằng **Web Audio (`ctx.createBufferSource()`)** trước `<audio>`, không đặt `navigator.audioSession.type = 'playback'`, và không gọi `audioService.stop()` trước khi phát bản thu. | Khi iPhone gạt nút im lặng (silent switch), giọng mẫu MP3 vẫn kêu nhưng bấm "Nghe lại giọng mình" lại **câm hoàn toàn** (`YL-063`). |
| `RadioScreen.ts` & `LangRadioScreen.ts` | `src/screens/RadioScreen.ts:121-162` | `playingIdx` chỉ reset khi `ended` hoặc người học bấm Dừng. Khi cuộc gọi/Siri làm OS bắn `pause` vào `<audio>`, `playingIdx` vẫn `>= 0` làm UI kẹt chữ `"Đang phát"` dù âm thanh đã tắt hẳn (`YL-070`). | Người học phải bấm Dừng rồi bấm Phát lại mới nghe tiếp được; hoặc rơi nhầm sang TTS khi bị chặn autoplay. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Helper chuẩn quản lý `AudioContext` (`src/services/audioUnlock.ts` *(mới)* hoặc xuất từ `audioPlayer.ts`)

```ts
export type AudioPlayFailureReason =
  | 'none'
  | 'autoplay-blocked'
  | 'network-or-decode'
  | 'stalled-timeout'
  | 'interrupted-by-os'
  | 'superseded'
  | 'invalid-path';

export interface AudioPlayResult {
  ok: boolean;
  reason: AudioPlayFailureReason;
  retried: boolean;
}

/**
 * Đảm bảo AudioContext sẵn sàng chạy trên cả Desktop lẫn iOS Safari:
 * - Xử lý CẢ 'suspended' VÀ 'interrupted' (trạng thái đặc thù của WebKit sau cuộc gọi/Siri/background).
 * - Khi iOS 17+ hỗ trợ `navigator.audioSession`, đặt `type = 'playback'` giúp âm thanh học tập không bị câm bởi nút gạt im lặng (YL-063).
 */
export async function ensureAudioContextRunning(ctx: AudioContext | null): Promise<boolean>;

/** Gắn bộ mở khoá cử chỉ người dùng 1 lần (pointerdown/keydown/touchstart) để đánh thức AudioContext bị treo ở lần chạm đầu tiên. */
export function installGlobalAudioUnlockHook(getCtxList: () => (AudioContext | null)[]): () => void;
```

**Logic chuẩn của `ensureAudioContextRunning(ctx)`:**
1. Nếu `!ctx` hoặc `ctx.state === 'closed'` → trả `false`.
2. Đọc `const st = ctx.state as string;` — nếu `st === 'suspended' || st === 'interrupted'`, gọi `await ctx.resume()` trong `try/catch`.
3. Kiểm tra lại `(ctx.state as string) === 'running'` để trả kết quả chính xác.
4. Gắn helper `configureIosPlaybackAudioSession()`: nếu `(navigator as any).audioSession` tồn tại và hỗ trợ gán `.type`, đặt `'playback'` bọc `try/catch` (tuyệt đối không ném lỗi trên trình duyệt không hỗ trợ).

### 2.2 Nâng cấp `AudioService` trong `src/services/audioPlayer.ts`

1. Thêm thuộc tính theo dõi:
   - `private lastFailureReason: AudioPlayFailureReason = 'none';`
   - `private osInterruptListeners = new Set<() => void>();` (để `RadioScreen`/`LangRadioScreen` đăng ký đồng bộ UI khi cuộc gọi/Siri cắt ngang — `YL-070`).
   - `getLastFailureReason(): AudioPlayFailureReason` và `onOsInterrupted(fn: () => void): () => void`.
2. **Nâng cấp `playDetailed(relPath, opts)` (và `play(relPath, rate, onEnd)` gọi qua `playDetailed` để giữ 100% tương thích ngược):**
   - **Phân biệt `NotAllowedError` (`YL-064`):** Trong `catch (err)`, nếu `(err as { name?: string })?.name === 'NotAllowedError'` → ghi `lastFailureReason = 'autoplay-blocked'`, trả `{ ok: false, reason: 'autoplay-blocked', retried: false }`, **KHÔNG retry mù** (vì retry không có cử chỉ người dùng vẫn sẽ bị chặn!).
   - **Watchdog chống treo `stalled` + retry 1 lần (`YL-066`):** Nếu không phải `autoplay-blocked` và gặp `error` hoặc `stalled` kéo dài quá `8_000 ms` (cấu hình được qua `timeoutMs` cho unit test chạy nhanh!), tự thử nạp lại tối đa **1 lần** nếu `navigator.onLine !== false`; vẫn lỗi thì giải phóng `this.current`, ghi `lastFailureReason = 'network-or-decode' | 'stalled-timeout'`, gọi `onEnd?.()`.
   - **Bắt sự kiện OS `pause` bất ngờ (`YL-070`):** Lắng nghe `audio.addEventListener('pause', ...)`: nếu `!audio.ended && !stoppedByApp && seq === this.playSeq` → ghi `lastFailureReason = 'interrupted-by-os'`, giải phóng `this.current`, bắn `osInterruptListeners` để màn Radio đổi nút sang **"Tiếp tục phát"** ngay lập tức!
   - **Đồng bộ `playSfx()`:** Dùng `ensureAudioContextRunning(ctx)` (phủ cả `'interrupted'`) và lắng nghe `ctx.onstatechange` để tự phục hồi khi quay lại tab.

### 2.3 Nâng cấp `playRecordedAudio` & `start` trong `src/services/recorder.ts` (`YL-064` + `YL-063`)

1. Đầu `playRecordedAudio(url)`:
   - Gọi `audioService.stop()` để khoá triệt để tình huống bấm song song giọng mẫu + bản thu (`YL-069`).
   - Gọi `configureIosPlaybackAudioSession()` (cho iOS 17+ vượt nút gạt im lặng).
   - **Đổi thứ tự ưu tiên an toàn cho nút gạt im lặng (`YL-063`):** Thử phát bằng `<audio playsinline>` sạch trước (kênh Media của iOS **kêu bình thường ngay cả khi gạt nút im lặng**!); chỉ fallback sang `AudioBufferSourceNode` (qua `ensureAudioContextRunning(ctx)` xử lý cả `'suspended'` và `'interrupted'`) nếu `<audio>.play()` ném lỗi giải mã MP4/blob trên WebKit cũ.
2. Tại mọi chỗ dùng `ctx` trong `recorder.ts` (`:231, :357, :383`): thay `if (ctx.state === 'suspended')` bằng `await ensureAudioContextRunning(ctx)`.

### 2.4 Cập nhật phản hồi UI trên màn hình nghe (`RadioScreen.ts`, `LangRadioScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`)

1. Tại `RadioScreen.ts:157-161` và `LangRadioScreen.ts`:
   - Khi `audioService.play(...)` trả `false`: kiểm `audioService.getLastFailureReason()`:
     - Nếu là `'autoplay-blocked'`: **KHÔNG gọi `speakChineseTts` / `speakLangText`**; đặt `playingIdx = -1` và hiển thị thanh nhắc nhẹ `data-audio-autoplay-prompt`: *"Trình duyệt tạm chặn tự phát — chạm nút Phát để nghe giọng mẫu."*
     - Đăng ký `audioService.onOsInterrupted(...)` (nhớ huỷ đăng ký trong hàm cleanup trả về!): khi cuộc gọi/Siri cắt ngang, lưu `pausedAtIdx = playingIdx`, đặt `playingIdx = -1`, hiển thị nút **"Tiếp tục từ câu đang dở"**.
2. Tại `DuoLessonScreen.ts` & `LangLessonScreen.ts`:
   - Khi tự động phát câu nghe đầu tiên bị `'autoplay-blocked'`, hiển thị gợi ý nhấp nháy nhẹ trên nút loa (`"Chạm để nghe"`) thay vì im lặng không giải thích.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Tầng phát/thu âm & màn hình nghe | `src/services/audioPlayer.ts`, `src/services/recorder.ts`, `src/screens/RadioScreen.ts`, `src/screens/LangRadioScreen.ts`, `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/main.ts` *(gắn unlock hook)*, `src/services/yl064AudioResilience.test.ts` *(mới)* | 1. Xây `ensureAudioContextRunning()` (xử lý cả `'suspended'` và `'interrupted'`), `configureIosPlaybackAudioSession()`, và global unlock hook 1 lần.<br>2. Nâng cấp `audioPlayer.ts`: `playDetailed()`, phân biệt `NotAllowedError` (`autoplay-blocked`), watchdog `stalled` + retry 1 lần (`YL-066`), phát hiện OS `pause` (`YL-070`).<br>3. Cập nhật `recorder.ts`: đổi thứ tự ưu tiên `<audio playsinline>` + `audioSession.type = 'playback'` (`YL-063`), thay toàn bộ kiểm `suspended` bằng `ensureAudioContextRunning`.<br>4. Cập nhật `RadioScreen`/`LangRadioScreen`/`Duo`/`LangLessonScreen` không rơi sang TTS khi `autoplay-blocked` và đồng bộ UI khi bị OS `pause`.<br>5. Viết bộ test `yl064AudioResilience.test.ts`. |
| **A** | Engine | *(Không đụng)* | 0 việc. |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng kiểm phát hành | `scripts/verify-regression-gate.mjs` | Đảm bảo `yl064AudioResilience.test.ts` chạy ổn định trong regression gate và `stressAndAudioEnv.test.ts` cũ vẫn xanh 100%. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Test `AudioContext` trạng thái `'interrupted'` (`yl064AudioResilience.test.ts`):**
   - Giả lập `ctx.state = 'interrupted'` → gọi `ensureAudioContextRunning(ctx)` và `audioService.playSfx('ok')` → `ctx.resume()` được gọi đúng 1 lần (trước khi sửa là 0 lần!).
2. **Test phân biệt `NotAllowedError` (Autoplay):**
   - Giả lập `HTMLAudioElement.prototype.play` reject `DOMException('...', 'NotAllowedError')` → `playDetailed()` trả `{ ok: false, reason: 'autoplay-blocked', retried: false }`, **0 lần retry**, và trên `RadioScreen` có **0 lời gọi `speakChineseTts`**, hiện `[data-audio-autoplay-prompt]`.
3. **Test watchdog `stalled` & retry 1 lần (`YL-066`):**
   - Giả lập `<audio>` lỗi mạng ở lần 1 và thành công ở lần 2 → `playDetailed()` trả `{ ok: true, retried: true }`.
   - Giả lập `<audio>` treo không bắn `ended`/`error` (với `timeoutMs: 50` trong test) → trả `{ ok: false, reason: 'stalled-timeout' }` và giải phóng sạch `current`, không treo UI.
4. **Test OS `pause` cắt ngang (`YL-070`):**
   - Khi đang phát trên `RadioScreen`, bắn sự kiện `pause` trực tiếp lên `<audio>` (không qua `audioService.stop()`) → `onOsInterrupted` kích hoạt, nút Radio chuyển sang trạng thái tạm dừng/tiếp tục thay vì kẹt `"Đang phát"`.
5. **Test thứ tự ưu tiên phát bản thu (`YL-063`):**
   - Trong `playRecordedAudio(url)`: xác nhận `audioService.stop()` được gọi trước, `audioSession.type` được đặt `'playback'` (khi mock hỗ trợ), và `<audio playsinline>` được ưu tiên gọi trước `AudioBufferSourceNode`.
6. **Xanh toàn bộ cổng:** `stressAndAudioEnv.test.ts`, `yl064AudioResilience.test.ts`, `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%. *(Nghiệm thu máy thật trên iPhone: gạt nút im lặng + nghe cuộc gọi cắt ngang khi ghép test máy thật của `YL-012`.)*

---

## 5. Mã phụ thuộc & quan hệ sổ

- **Không bị chặn bởi mã nào** — có thể làm ngay, và nên ghép cùng cụm **`YL-012`** (sửa mic iOS trong `recorder.ts`) của Tab B.
- **Khép đồng thời khi hoàn tất đặc tả này:** Đóng **`YL-064`** và giải quyết trọn vẹn 3 mã liền kề **`YL-063`**, **`YL-066`**, **`YL-070`** ngay trong cùng 1 lần chạm `audioPlayer.ts` & `recorder.ts`.
