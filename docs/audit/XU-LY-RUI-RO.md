# HỒ SƠ XỬ LÝ DÃY RỦI RO TÌNH HUỐNG `YL-039 → YL-141` — YUBAO LANG

- **Vai trò lập hồ sơ:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Snapshot code đối chiếu:** `main` tại commit `6b7115ce` (ngày 09/12/2026; đã gồm Khối K `526bd0f0` / `6b7115ce`, Khối C `2df4d32f`, Khối A Cụm 1–3 `da057960` / `b5c56a9d` / `1dcefdcd` / `96332466`, Gaia nghiệm thu lượt 1–4).
- **Nguồn đối chiếu:** `docs/audit/BANG-TRANG-THAI.md`, `docs/audit/SO-LOI-DOT-1.md`, `docs/audit/SO-LOI-DOT-2.md`, `docs/audit/GOI-CHIA-VIEC.md`, `docs/audit/KHOI-AM-THANH.md`, `docs/audit/dt2-039-pilot-whisper-results.json`, và mã nguồn/tài sản hiện hành trong `src/`, `public/`, `content/`, `scripts/`, `.github/workflows/`.
- **Quy ước 4 nhóm phân loại:**
  - **(a) ĐÃ PHỦ:** đã có bằng chứng thật trong code/CI/dữ liệu phủ đủ yêu cầu — đề xuất Gaia kiểm và đóng.
  - **(b) CHẤP NHẬN RỦI RO:** nêu rõ xác suất × tác động và lý do không đáng sửa ở giai đoạn này để Gaia/user duyệt đóng dạng chấp nhận.
  - **(c) PHẢI SỬA:** đặc tả sẵn sàng giao việc (hiện trạng đo thật, phạm vi sửa tới file/hàm, tiêu chí nghiệm thu đo được, tab chủ đề xuất `A/B/C/K`).
  - **(d) HẾT Ý NGHĨA:** tiền đề không còn đúng (ví dụ lệnh user chốt dùng Edge TTS ngày 09/12/2026, huỷ D-11), nêu rõ tiền đề đã chết.

> **Lưu ý đánh số sổ:** Trong `SO-LOI-DOT-1.md` và `BANG-TRANG-THAI.md` không có mã `YL-051` (từ `YL-050` nhảy thẳng sang bảng Atlas `YL-052…YL-141`). Tổng số mã cần xử lý trong dãy `YL-039 → YL-141` là **102 mã**, chia thành 5 đợt (~20 mã/đợt).

## Tiến độ tổng hợp theo đợt

| Đợt | Phạm vi mã | Số mã | (a) ĐÃ PHỦ | (b) CHẤP NHẬN | (c) PHẢI SỬA | (d) HẾT Ý NGHĨA | Trạng thái |
|---|---|---:|---:|---:|---:|---:|---|
| Đợt 1 | `YL-039 → YL-059` *(không có YL-051)* | 20 | 3 | 1 | 15 | 1 | Hoàn tất, chờ Gaia duyệt |
| Đợt 2 | `YL-060 → YL-079` | 20 | 10 | 2 | 7 | 1 | Hoàn tất, chờ Gaia duyệt |
| Đợt 3 | `YL-080 → YL-099` | 20 | 10 | 3 | 7 | 0 | Hoàn tất, chờ Gaia duyệt |
| Đợt 4 | `YL-100 → YL-120` | 21 | 7 | 2 | 8 | 4 | Hoàn tất, chờ Gaia duyệt |
| Đợt 5 | `YL-121 → YL-141` | 21 | 9 | 5 | 7 | 0 | Hoàn tất, chờ Gaia duyệt |
| **Tổng cộng** | **`YL-039 → YL-141`** | **102** | **39** | **13** | **44** | **6** | **102/102 hoàn tất, chờ Gaia duyệt** |

---

# ĐỢT 1 — `YL-039 → YL-059` (20 mã)

## Bảng tóm tắt nhanh Đợt 1

| Mã | Nhóm | Tab chủ đề xuất | Liên thông / trùng sổ | Đề xuất cho Gaia |
|---|---|---|---|---|
| `YL-039` | **(c) PHẢI SỬA** | **B** | Phủ 1 phần bởi `DT2-053/057/058`; ghép `DT2-019`, `YL-053` | Giao B xử lý cho nhóm Guest trên tab Safari |
| `YL-040` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `526bd0f0`, `DT2-054` | Nghiệm thu `526bd0f0` và đóng `YL-040` |
| `YL-041` | **(c) PHẢI SỬA** | **A** *(phối hợp B)* | Gắn chặt `YL-011`, `DT2-060` | Chốt bỏ bán freeze theo `YL-011`, giao A+B chuyển nhịp tuần + free repair |
| `YL-042` | **(c) PHẢI SỬA** | **B** *(phối hợp A)* | Phủ 1 phần bởi `DT2-073/074` (`1dcefdcd`) | Giao B tách UI 3 lớp & gỡ badge `"Đạt Chứng nhận"` giả ở Profile |
| `YL-043` | **(c) PHẢI SỬA** | **B** | Mở rộng dài hạn ở `YL-154`; MP3 EN/JA đã phủ `DT2-039` | Giao B khoá transcript trước bước nghe mù + flow nghe 4 bước tối thiểu |
| `YL-044` | **(a) ĐÃ PHỦ** | *(đã xử lý bởi C)* | `DT2-040` (ĐÃ ĐÓNG), `DT2-039` (`2df4d32f`) | Nghe kiểm 2 file MP3 mới khi nghiệm thu `DT2-039` rồi đóng `YL-044` |
| `YL-045` | **(c) PHẢI SỬA** | **C** *(đang C · ĐANG LÀM)* | Cổng G4/G5 đã có ở `audio-qa-gate.mjs` | Khớp Tab C đang làm: sinh lại 246 câu ZH quá nhanh + `audioSlow` câu ≥ 11 ât bằng Edge |
| `YL-046` | **(c) PHẢI SỬA** | **C** | Cổng F0 G2/G3 đã có ở `audio-qa-gate.mjs`; nối `YL-142` | Giao C sinh lại `好` + lọc danh sách mẫu dạy từ 84 file thanh 3 |
| `YL-047` | **(a) ĐÃ PHỦ** | *(đã xử lý bởi C)* | Quy tắc ASR phủ tại `audio-qa-gate.mjs`; 19 file chuyển `DT2-016` | Đóng `YL-047` (tránh trùng `DT2-016`) |
| `YL-048` | **(c) PHẢI SỬA** | **C** | 292 vị trí ZH chứa token Latin; G1 mới chỉ cảnh báo | Giao C chốt quy ước tên riêng & sinh lại MP3 ZH liên quan |
| `YL-049` | **(d) HẾT Ý NGHĨA** | *(đang C · CHỜ NGHIỆM THU)* | Huỷ D-11 chốt Edge TTS (09/12); cổng 5 lớp xong ở `0a952e4a` | Nghiệm thu cổng 5 lớp và đóng `YL-049`; rủi ro Edge theo dõi ở `YL-124` |
| `YL-050` | **(c) PHẢI SỬA** | **A** *(đang A · ĐANG LÀM)* | `DT2-079` mới sửa thứ tự ưu tiên; re-optimize ở `YL-155` | Khớp Tab A đang làm: hợp nhất `recapWords`/`mistakeBank` vào FSRS + đặt retention tường minh |
| `YL-052` | **(c) PHẢI SỬA** | **B** | Liên thông `DT2-049`, `YL-012` | Giao B thêm phát hiện WebView Zalo/FB/Messenger + banner mở trình duyệt ngoài |
| `YL-053` | **(c) PHẢI SỬA** | **B** | Phủ user đăng nhập (`DT2-053/057`); ghép `YL-039` | Giao B cảnh báo kho tách biệt Safari/PWA cho Guest trong luồng cài Home Screen |
| `YL-054` | **(c) PHẢI SỬA** | **B** | Ghép `YL-012`, `DT2-083` (vế Notification chưa dùng) | Giao B hướng dẫn mở quyền Mic theo OS (iOS/Android/Desktop) + `permissions.query` |
| `YL-055` | **(c) PHẢI SỬA** | **B** | Phủ 1 phần `DT2-056`; ghép trực tiếp `DT2-049` | Giao B nối cờ RAM fallback từ `db.ts`, gắn banner vào `LangShell.ts`, thêm heuristic Private iOS 17+ |
| `YL-056` | **(c) PHẢI SỬA** | **B** *(phối hợp K)* | Phủ 1 phần `DT2-054` (trần 600 audio); trùng `DT2-019` | Giao B (`storage.persist/estimate` đi cùng `DT2-019`/`DT2-049`) + K (trần `STROKES_CACHE`) |
| `YL-057` | **(c) PHẢI SỬA** | **B** | `ReviewScreen` đã phủ theo thẻ (`DT2-068`); gộp `YL-059` | Giao B lưu checkpoint bài học/thi thử đang làm dở sau mỗi câu & `pagehide` |
| `YL-058` | **(b) CHẤP NHẬN RỦI RO** | — | Điểm deprecated duy nhất (`ScriptProcessorNode`) đã thuộc `YL-012` | Duyệt đóng dạng chấp nhận rủi ro (giữ feature-detect & test iOS major) |
| `YL-059` | **(c) PHẢI SỬA** | **B** | Gộp thi công 1 module với `YL-057` | Giao B dùng `localStorage` (`safeScopedSetItem`, TTL 2h) cho checkpoint phiên học |

---

## Chi tiết từng mã Đợt 1

### YL-039 · Safari ITP xoá dữ liệu học local sau 7 ngày (nhóm người dùng tab Safari)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - Nhóm **đã đăng nhập** đã được bảo vệ bởi đồng bộ Firestore `backup_v3` + CRDT merge (`DT2-053`, `DT2-057`, `DT2-058`, `DT2-077` ĐÃ ĐÓNG trong `src/services/authService.ts`, `firestore.rules`).
  - Nhóm **Khách (Guest) mở bằng tab Safari** vẫn hoàn toàn không có lớp phòng thủ:
    1. Toàn bộ `src/` có **0 lời gọi** `navigator.storage.persist()` / `navigator.storage.estimate()` (trùng vế với `DT2-019`).
    2. Toàn bộ `src/` có **0 điểm kiểm tra** `display-mode: standalone` / `navigator.standalone` / `beforeinstallprompt`; chưa có hướng dẫn "Thêm vào Màn hình chính (Home Screen)" để hưởng cơ chế miễn trừ ITP 7 ngày của WebKit.
    3. Không có lời nhắc đăng nhập/sao lưu sớm dành riêng cho người dùng Khách đang học trên Safari tab.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — làm gom cùng `DT2-019`, `DT2-049`, `YL-053`).
  - **Phạm vi sửa chính xác:**
    - Tạo helper mới `src/services/platformEnv.ts`: hàm `isIosSafariTab()` (phát hiện iOS Safari không ở chế độ standalone), `isStandalonePwa()`, `requestPersistentStorage()` (gọi `navigator.storage?.persist?.()` một lần lúc khởi động và trả kết quả kèm `estimate()`).
    - `src/main.ts`: gọi `requestPersistentStorage()` bất đồng bộ không chặn render sau khi mount router.
    - `src/components/AppShell.ts` và `src/components/LangShell.ts`: hiển thị thẻ/banner nhẹ (có nút ẩn trong 7 ngày qua `safeStorageSetItem`) chỉ khi `isIosSafariTab() && !isSignedIn && hasAnyProgress`: hướng dẫn 2 bước cài Home Screen (nút Chia sẻ → Thêm vào MH chính) kèm nút tắt sang Đăng nhập / Xuất sao lưu (`#/profile`).
  - **Tiêu chí nghiệm thu đo được:**
    - Test đơn vị giả lập UA iPhone Safari (`standalone = false`, guest, `xp > 0`): banner hướng dẫn cài Home Screen + đăng nhập xuất hiện trên cả `AppShell` và `LangShell`.
    - Test giả lập `standalone = true` hoặc đã đăng nhập: banner không xuất hiện.
    - Test kiểm tra `navigator.storage.persist()` được gọi đúng 1 lần khi khởi động mà không ném lỗi trên trình duyệt không hỗ trợ.

---

### YL-040 · Deploy nhầm bản cũ + service worker giữ bản cũ + không giám sát
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang trạng thái `K | CHỜ NGHIỆM THU`)*
- **Hiện trạng đo trong code (09/12/2026):**
  - Commit `526bd0f0` (Khối K) + `DT2-054` (ĐÃ ĐÓNG) đã triển khai đủ toàn bộ yêu cầu của `YL-040`:
    1. Đóng dấu `release-meta.json` lúc build (`vite.config.ts`: `commitSha`, `shortSha`, `releaseNum`, `swCacheName`, `strokesCacheName`, `audioCacheName`, `contentVaultVer`, `swSha256`, `indexSha256`, số lượng `.ybc`/strokes/audio).
    2. `public/sw.js:42-50`: ép `/release-meta.json`, `/release-manifest.json`, `/sw.js` luôn `fetch(req, { cache: 'no-store' })`; `/strokes/` dùng network-first (`no-cache`); `AUDIO_CACHE` bump lên `yubao-lang-audio-v3` có trần 600 mục (`DT2-054`).
    3. Post-deploy gate tự động trong `.github/workflows/deploy-pages.yml:61-65` chạy `scripts/verify-live-deploy.mjs --url "${LIVE_URL}" --expected-sha "${EXPECTED_SHA}" --retries 12 --delay-ms 10000`.
    4. Giám sát định kỳ mỗi 6 giờ tại `.github/workflows/monitor-live.yml` (`cron: "0 */6 * * *"`).
    5. Trang trạng thái `#/status` (`src/screens/StatusScreen.ts`, `src/router.ts`, `src/services/releaseMonitor.ts`) phát hiện `stale-client` và có nút `forceRefreshAppRelease()`; phủ test tại `src/services/releaseOpsGates.test.ts` (308 dòng).
- **Đề xuất cho Gaia:** Nghiệm thu commit `526bd0f0` (chạy `npm test` gồm `releaseOpsGates.test.ts` + xác nhận run mới nhất của `deploy-pages.yml` và `monitor-live.yml` xanh) rồi đóng `YL-040`.

---

### YL-041 · Streak cứng: gãy streak làm người học bỏ hẳn
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - `src/services/srsEngine.ts:30-31, 339-366, 452-468`: vẫn giữ nguyên `computeStreak(activeDates, frozenDates)` dạng chuỗi liên tiếp tuyệt đối (lỡ 1 ngày không có freeze là về 0), vẫn bán Streak Freeze bằng `STREAK_FREEZE_GEM_PRICE = 150` Ngọc trong `buyStreakFreezeWithGems()`.
  - `src/components/AppShell.ts:231, 330-331, 409`: vẫn hiển thị nút mua Bảo vệ chuỗi 150 Ngọc.
  - Lưu ý liên thông: `DT2-060` (freeze mua được nhưng không có đường tiêu thụ) và `YL-011` (gỡ cơ chế phạt trừ tim/bán freeze bằng gem) đều đang `CHƯA LÀM`. Nếu chốt đúng tinh thần `YL-011` + `YL-041` thì **không xây cơ chế bán freeze bằng gem** mà thay hẳn bằng nhịp tuần tự chọn + sửa chuỗi miễn phí.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **A** (engine) phối hợp **B** (UI). *(Khuyến nghị Gaia chốt quyết định đồng bộ với `YL-011` và `DT2-060` trước khi giao để tránh xung đột với sink Ngọc ở `DT2-071`.)*
  - **Phạm vi sửa chính xác:**
    - `src/services/db.ts` (`SettingsRecord`, `ProgressRecord`): thêm `weeklyGoalDays?: 3 | 4 | 5 | 6 | 7` (mặc định `4`) và `freeRepairUsedWeekKey?: string`.
    - `src/services/srsEngine.ts`:
      - Thêm `computeWeeklyRhythm(activeDates, weekKey, goalDays)` trả `{ doneDays, goalDays, weeksCompleted }`.
      - Cập nhật `computeStreak` / thêm `applyFreeStreakRepair()` cho phép tự động hoặc bấm 1 chạm bù tối đa 1 ngày lỡ gần nhất mỗi tuần **miễn phí** (0 Ngọc) khi hoàn thành 1 bài học.
      - Ngừng luồng trừ 150 Ngọc ở `buyStreakFreezeWithGems()` (hoặc đánh dấu deprecated nếu giữ tương thích schema ledger cũ `freezesLedger`).
    - `src/components/AppShell.ts`, `src/components/LangShell.ts`, `src/screens/ProfileScreen.ts`: bỏ nút mua freeze 150 Ngọc; hiển thị chip nhịp tuần (`X/4 ngày tuần này`) + nút/trạng thái sửa chuỗi miễn phí và đẩy hàng đợi ôn FSRS đến hạn làm lời nhắc mở app chính.
  - **Tiêu chí nghiệm thu đo được:**
    - Test tự động: người học có `activeDates` lỡ đúng 1 ngày rồi học lại trong tuần không bị đưa chuỗi/nhịp tuần về 0 khi kích hoạt free repair.
    - Test: 0 giao dịch trừ Ngọc gắn với streak trong toàn bộ luồng UI (`grep buyStreakFreezeWithGems` ở `src/components` và `src/screens` = 0).

---

### YL-042 · Điểm tiến bộ gộp 1 số + gán nhãn chứng chỉ giả
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - Commit `1dcefdcd` (`DT2-073` & `DT2-074`, `A | CHỜ NGHIỆM THU`) đã sửa đúng mẫu số khóa học thật (`YUBAO_SCORE_DENOMINATORS`), lọc sạch khóa rác/khóa ma, đổi `certLabel` sang `"Tiến độ nội bộ · Chặng N (Mục tiêu ...)"` và cập nhật văn bản copy tại `src/screens/ProfileScreen.ts:298`.
  - **Tuy nhiên vẫn còn 3 tồn đọng trực tiếp vi phạm tiêu chí `YL-042`:**
    1. `src/services/yubaoScore.ts:154-229`: vẫn chỉ xuất ra **1 số gộp `0–120`** (`stepPts + symPts + legPts + mockPts`), chưa tách thành 3 lớp độc lập (*đã học qua* / *đã kiểm chứng* / *can-do đã mở khoá*).
    2. `src/screens/ProfileScreen.ts:157, 164, 170, 176`: vẫn giữ nút `"Sao chép Chứng nhận"` và in badge **`"✓ Đạt Chứng nhận HSK/CEFR/JLPT (X%)"`** khi `mockBestPct >= 70`.
    3. `src/services/yubaoScore.ts:200-217` + `src/components/AppShell.ts:271` + `src/screens/ProfileScreen.ts:161, 167, 173`: trường `levelBand` vẫn in `"Chặng N · HSK N"` / `"Chặng N · B2"` / `"Chặng N · N3"` ngay cả khi `mockBestPct === 0` (người học chưa từng làm bài kiểm chứng nào).
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (UI tách 3 lớp & gỡ nhãn chứng chỉ giả) phối hợp **A** (mở rộng kiểu trả về ở `yubaoScore.ts`).
  - **Phạm vi sửa chính xác:**
    - `src/services/yubaoScore.ts` (`YubaoScoreSummary`, `calculateYubaoScoreFromMetrics`, `getYubaoScore`): bổ sung cấu trúc 3 lớp rõ ràng:
      - `coverage`: `{ completedSteps, targetSteps, symbolsMastered, targetSymbols, coveragePct }` (đã học qua).
      - `verified`: `{ hasVerifiedMock: boolean, mockBestPct: number, verifiedStageLabel: string | null }` (`verifiedStageLabel = null` nếu `mockBestPct === 0`).
      - `canDo`: `{ unlockedCount: number, totalCount: number, currentStageGoal: string }` (mục tiêu can-do theo chặng đã hoàn tất).
      - Sửa `levelBand` khi `mockBestPct === 0`: chỉ hiển thị `"Chặng N · Đang học"` (không ghép `"HSK N"` / `"B2"` / `"N3"`).
    - `src/screens/ProfileScreen.ts:157-177`: đổi nút `"Sao chép Chứng nhận"` → `"Sao chép Tóm tắt Tiến độ"`; xoá hoàn toàn 3 badge `"✓ Đạt Chứng nhận HSK/CEFR/JLPT"`; render riêng 3 chỉ số *Đã học qua* · *Đã kiểm chứng (Thi thử)* · *Mục tiêu Can-do* thay vì 1 con số gộp `score/120`.
    - `src/components/AppShell.ts:268-285` và `src/components/LangShell.ts`: hiển thị tách riêng thanh tiến độ hoàn thành khóa (`coveragePct%`) và trạng thái kiểm chứng (`Chưa thi thử` / `Thi thử cao nhất X%`), không ghép nhãn chứng chỉ khi chưa thi thử.
  - **Tiêu chí nghiệm thu đo được:**
    - Test đơn vị + DOM: tài khoản có `completedSteps > 0`, `mockBestPct = 0` → `verified.hasVerifiedMock === false`, `verified.verifiedStageLabel === null`, DOM Profile & Shell chứa **0 chuỗi** khớp `/Đạt Chứng nhận|HSK [1-4]|CEFR|JLPT/i` ở dạng nhãn đã đạt.
    - DOM Profile hiển thị rõ 3 khối độc lập (Đã học qua / Đã kiểm chứng / Can-do).

---

### YL-043 · Vòng nghe chưa chuẩn hoá: Radio hiện transcript ngay + phát bằng Web Speech TTS
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - **Đã cải thiện so với báo cáo gốc:**
    - `src/screens/RadioScreen.ts:123` và `src/screens/LangRadioScreen.ts:92` đều đã mặc định `let showTranscript = false;` (không tự mở transcript lúc vào màn hình).
    - Dữ liệu ZH Radio hiện tại đạt **272/272** `listeningTracks` có cả `audio` và `audioSlow` MP3, và **213/213** `roleplay` có `npcAudio` MP3 (0 track thiếu file).
    - EN/JA đã đạt 100% phủ MP3 sau `DT2-039` (`2df4d32f`, `CHỜ NGHIỆM THU`), nên `LangRadioScreen` dùng MP3 đóng gói thay vì rơi xuống giọng máy thiết bị.
  - **Phần còn thiếu trong code hiện tại:**
    1. `RadioScreen.ts:250` và `LangRadioScreen.ts:174`: nút `"Hiện bản chép lời"` bấm mở được ngay từ giây đầu khi chưa nghe lượt nào (chưa khoá transcript tới sau lượt nghe mù đầu tiên).
    2. `RadioScreen.ts:150, 159, 310, 313, 326, 329`: vẫn gọi fallback `speakChineseTts` khi `audioService.play` thất bại thay vì báo lỗi tải MP3 trung thực + nút thử lại.
    3. `src/screens/DuoLessonScreen.ts` và `src/screens/LangLessonScreen.ts`: các câu nghe trong phiên chính chưa có component vòng nghe chuẩn 4 bước (nghe mù → trả lời/dictation → mở transcript muộn có highlight chỗ sai → nghe lại 1,0×). *(Phần nâng cao gồm retention check + shadowing overlay tách riêng tại `YL-154`.)*
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào).
  - **Phạm vi sửa chính xác:**
    - `src/screens/RadioScreen.ts` & `src/screens/LangRadioScreen.ts`:
      - Thêm state `hasCompletedBlindListen = false`; chỉ mở khoá nút `"Hiện bản chép lời"` sau khi người học đã phát xong ít nhất 1 lượt nghe (hoặc bấm nút xác nhận "Mở gợi ý sớm" có ghi nhận rõ là đang xem trước transcript).
      - Trong `RadioScreen.ts`: bỏ đường tự động rơi sang `speakChineseTts` ở bài có MP3; nếu tải MP3 lỗi (offline chưa cache), hiển thị cảnh báo mất âm thanh kèm nút "Thử phát lại" (chỉ cho phép bật TTS dự phòng khi user chủ động bấm).
    - Tạo component dùng chung `src/components/ListeningCycleView.ts` cho câu hỏi nghe trong `DuoLessonScreen.ts` và `LangLessonScreen.ts`: quản lý đủ 4 trạng thái tuần tự `blind-listen → respond → delayed-transcript-diff → replay-1x`, đảm bảo DOM không chứa transcript ở bước 1 và bước 2.
  - **Tiêu chí nghiệm thu đo được:**
    - Test DOM trên `RadioScreen` & `LangRadioScreen`: trước khi nghe xong lượt mù, phần tử transcript không tồn tại trong DOM và nút mở bản chép lời ở trạng thái khoá.
    - Test DOM trên `DuoLessonScreen` & `LangLessonScreen`: câu nghe đi đủ 4 bước tuần tự, không lộ đáp án/transcript trong DOM ở bước 1–2; bước 3 hiển thị diff giữa câu trả lời của người học và câu chuẩn.
    - Test: 0 lời gọi tự động `speakChineseTts` trong luồng Radio ZH khi MP3 tồn tại hợp lệ.

---

### YL-044 · 2 file EN bị cắt cụt ở "o'clock" — audio đọc ra "backslash", tra cứu không bao giờ trúng
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Hiện trạng đo trong code & kho file (09/12/2026):**
  - Hai file hỏng cũ `public/audio/en/587d3a6421b9.mp3` và `public/audio/en/41cb3ed1351e.mp3` **đã bị xoá sạch** (kiểm đĩa: không tồn tại).
  - Quét toàn bộ `public/audio/en/manifest.json` và `public/audio/ja/manifest.json`: **0 key chứa ký tự `\`**.
  - Bộ trích xuất tuple có xử lý chuỗi thoát (`parseCourseWordTuples` + `unescapeJsString`, `scripts/generate-lang-audio.mjs:43-136`) đã trích chuẩn cả 2 câu và sinh lại thành 2 file MP3 hợp lệ trong đợt `DT2-039` (`2df4d32f`):
    - `"I wake up at seven o'clock."` → `public/audio/en/7369c5422dd3.mp3` (15.696 bytes, `manifest.json:596`).
    - `"I checked my schedule, and three o'clock works well for me."` → `public/audio/en/6348ab7d232f.mp3` (24.624 bytes, `manifest.json:2366`).
  - Cổng CI chặn tái diễn đã cắm vào `scripts/verify-audio-integrity.mjs` (`invalidManifestKeysCount === 0`) và `scripts/audio-qa-gate.mjs:177-179` (`CONTAINS_BACKSLASH_ESCAPE`), chạy tự động trong `src/services/audioBlockGates.test.ts:130, 249` (`DT2-040` ĐÃ ĐÓNG).
- **Đề xuất cho Gaia:** Khi nghiệm thu `DT2-039` (`2df4d32f`), kiểm nghe nhanh 2 file `public/audio/en/7369c5422dd3.mp3` và `6348ab7d232f.mp3` đọc đúng `"o'clock"`, sau đó đóng `YL-044` kèm ghi chú "đã phủ bởi `DT2-040` + `DT2-039`".

---

### YL-045 · 246 câu ZH đọc quá nhanh cho cấp độ (gồm 37 câu HSK 1)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - Cổng kiểm tốc độ G4 (`runGate4SpeakingRate`, trần cứng ≤ 4,0 âm tiết/giây sau cắt lặng) và cổng biến thể G5 (`runGate5Variants`, bắt buộc có bản chậm 0,75–0,8× cho câu ZH ≥ 11 âm tiết) đã được xây dựng trong `scripts/audio-qa-gate.mjs` và có test đơn vị trong `src/services/audioBlockGates.test.ts:240`.
  - **Tuy nhiên kho audio ZH thực tế chưa được xử lý:** 246 câu ZH vượt 4,0 ât/giây (trong đó 37 câu HSK 1) vẫn là file MP3 cũ trong `public/audio/`; toàn bộ câu ZH ≥ 11 âm tiết trong `words.json` và `lessons.json` chưa có đủ `audioSlow`; cổng G4 chưa chạy kiểm toán trên tồn kho MP3 thật của ZH (và EN/JA theo phát hiện H12).
  - Do user đã chốt dùng **Edge TTS** ngày 09/12/2026 (huỷ D-11), việc sinh lại bằng tham số tốc độ SSML/rate của Edge TTS không còn bị chặn chờ tài khoản ngoài.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **C** (Nội dung/audio).
  - **Phạm vi sửa chính xác:**
    - `scripts/audio-qa-gate.mjs`: bổ sung CLI batch mode (kết hợp cắt khoảng lặng bằng `ffmpeg`/Python hoặc VAD PCM) để quét toàn bộ kho ZH (`content/**/words.json`, `lessons.json`) ra danh sách chính xác các file vượt trần tốc độ cấp độ (HSK 1: ≤ 3,1 ât/s; HSK 2–4: ≤ 4,0 ât/s) và mọi câu ZH ≥ 11 âm tiết thiếu `audioSlow`.
    - `scripts/generate-lang-audio.mjs`: hỗ trợ truyền `rate` theo cấp độ/độ dài cho Edge TTS (`-15%` đến `-25%` cho câu dài/HSK 1; `-25%` cho biến thể `slow-*`), sinh vào thư mục tạm → chạy qua `evaluateAudioCandidate` (G0/G1/G4/G5) → chỉ promote khi PASS (`promoteAudioIfPassed`), cập nhật `audioSlow` vào JSON tương ứng và bump `SW_AUDIO_CACHE_NAME` trong `src/config/releaseVersion.ts` + `public/sw.js` (nếu ghi đè tên file cũ) hoặc đặt hash tên mới.
    - `src/services/audioBlockGates.test.ts`: thêm kiểm tra manifest/JSON bảo đảm 100% câu ZH ≥ 11 âm tiết có trường `audioSlow` trỏ tới file tồn tại hợp lệ.
  - **Tiêu chí nghiệm thu đo được:**
    - Báo cáo đo lại sau cắt lặng trên toàn bộ 246 câu đã sinh lại: **0 câu vượt 4,0 ât/giây** (và 37 câu HSK 1 nằm trong dải ≤ 3,1 ât/giây).
    - **100% câu ZH ≥ 11 âm tiết** có file `audioSlow` tồn tại, tốc độ chậm hơn bản thường từ 0,72× đến 0,85×.
    - `npm run qa:audio` và `npm test` xanh sạch.

---

### YL-046 · Thanh 3 của giọng mẫu: có võng nhưng phần lớn nông — 1 file nhòe hẳn thành thanh 2
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - `content/stage-1/words.json`: mục `好` (`id: "w-014"`, `pinyin: "hǎo"`) vẫn đang trỏ tới file cũ `audio/teacher-a461f81f363c.mp3` (chưa được sinh lại).
  - `scripts/audio-qa-gate.mjs` đã có bộ trích xuất F0 YIN và phân loại thanh điệu (`extractF0Track`, `classifySyllableToneContour`, `runGate23ToneF0`), đã test nhận diện ca thanh 3 nhòe sang thanh 2 tại `src/services/audioBlockGates.test.ts:293-305`, nhưng **chưa chạy quét thật trên toàn bộ 84 file từ đơn thanh 3** và chưa có tệp metadata/danh sách lọc mẫu dạy cho module thanh điệu (`YL-142`).
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **C** (Nội dung/audio).
  - **Phạm vi sửa chính xác:**
    - Sinh lại file từ đơn `好` (`audio/teacher-a461f81f363c.mp3` hoặc đổi sang hash mới trong `content/stage-1/words.json` để tránh cache cũ), thử biến thể tốc độ chậm/nhấn trên Edge TTS (hoặc thay bằng 1 mẫu thu/TTS đạt chuẩn F0) và kiểm đo F0 trực tiếp qua `classifySyllableToneContour`: bắt buộc có điểm võng (dip) rõ ≥ 1 semitone, `predictedTone === 3`.
    - Chạy script đo F0 hàng loạt trên **84 file từ đơn thanh 3** hiện có (rà rõ lại `往` và `渴` như vòng 4 yêu cầu), xuất bảng kết quả vào `docs/audit/zh-tone3-f0-catalog.json` (gồm `dipSemitones`, `verdict: 'deep' | 'shallow' | 'reject'`).
    - Lưu cờ loại trừ (`toneModelEligible: false` hoặc danh sách denylist) để bài luyện nghe/nhận diện thanh (`DuoLessonScreen` / `YL-142`) không chọn các file `reject` làm mẫu dạy thanh 3.
  - **Tiêu chí nghiệm thu đo được:**
    - File `好` sau sinh lại đạt `classifySyllableToneContour().predictedTone === 3` với độ sâu võng ≥ 1,0 semitone (ghi kèm số đo F0 thật trong hồ sơ).
    - 84/84 file từ đơn thanh 3 có kết quả F0 trong `docs/audit/zh-tone3-f0-catalog.json`; các file `reject` bị loại khỏi tập mẫu dạy thanh trong test tự động.

---

### YL-047 · File ZH từ đơn từng "ASR không kết luận được" — hoá ra mù ở phép đo (bể 291 file)
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Hiện trạng đo trong code (09/12/2026):**
  - Nguyên nhân gốc của vùng mù 291 file (`language="auto"` + không cắt khoảng lặng) đã được khoá cứng trong cổng kiểm `scripts/audio-qa-gate.mjs` (`runGate1TextAndAsr` buộc `language === 'zh'` và `silenceTrimmed === true`) và kiểm tự động tại `src/services/audioBlockGates.test.ts:250-257` (vi phạm trả `FAIL` với `ASR_LANGUAGE_NOT_LOCKED` / `ASR_SILENCE_NOT_TRIMMED`).
  - Phần việc duy nhất còn mở của `YL-047` (nghe người thật 19 file = 15 file nghi đọc sai + 4 file chưa kết luận) **đã được tách nguyên vẹn sang mã chuyên biệt `DT2-016`** trong Sổ đợt 2 (`DT2-016 · 15 file từ đơn ZH nghi đọc sai + 4 file chưa kết luận — chờ nghe người thật`, hiện `CHƯA LÀM`).
- **Đề xuất cho Gaia:** Đóng `YL-047` để khử trùng lặp sổ, kèm ghi chú: "Cổng ASR khoá `language='zh'` + cắt lặng đã phủ tại `scripts/audio-qa-gate.mjs` và `audioBlockGates.test.ts:250-257`; 19 file chờ nghe người theo dõi tập trung tại `DT2-016`."

---

### YL-048 · Tên riêng Latin trong câu ZH bị đọc như âm tiết Hán
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code & dữ liệu (09/12/2026):**
  - Quét trực tiếp toàn bộ tệp JSON tiếng Trung trong `content/` (không tính `en/`, `ja/`): phát hiện **292 trường `hanzi` / `audioText` / `npcHanzi`** chứa token Latin ≥ 2 ký tự (chủ yếu `Yubao`, `Linh`, ví dụ `content/stage-1/lessons.json`: `"我是Yubao，很高兴！"` → `audio/teacher-875ffc9af4fc.mp3`, `"请问，你是Yubao吗？"` → `audio/female-afec710fcf30.mp3`).
  - `scripts/audio-qa-gate.mjs:190-198` mới chỉ trả **warning** `LATIN_TOKENS_IN_ZH:...` (không fail gate).
  - `scripts/generate-lang-audio.mjs` chưa có bất kỳ bảng quy đổi tên riêng hoặc SSML chuyển ngôn ngữ nào cho câu ZH chứa chữ Latin.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **C** (Nội dung/audio).
  - **Phạm vi sửa chính xác:**
    - Chốt quy ước tên nhân vật trong dữ liệu hội thoại/ví dụ ZH (đề xuất đơn giản, tự nhiên nhất với người học và 100% ổn định trên Edge TTS `zh-CN-XiaoxiaoNeural`: đổi tên hiển thị/đọc trong `audioText` sang tên Hán tương đương có pinyin rõ ràng, ví dụ `Yubao` → `玉宝 (Yùbǎo)`, `Linh` → `小玲 (Xiǎolíng)`, hoặc tách trường `audioText` dùng SSML `<lang xml:lang="en-US">` với danh sách ngoại lệ cố định cho thuật ngữ quốc tế như `WiFi`/`APP`/`HSK`).
    - Cập nhật `scripts/generate-lang-audio.mjs`: khi sinh câu ZH có `audioText`, ưu tiên đọc từ `audioText` (giống cơ chế đã làm cho `DT2-013`).
    - Sinh lại toàn bộ các file MP3 ZH bị ảnh hưởng trong nhóm 292 vị trí trên (chạy qua `audio-qa-gate.mjs` G0/G1/G4) và kiểm ASR/nghe xác nhận không còn đọc `Yubao` thành `包/报` hay `Linh` thành `另`.
    - Nâng `LATIN_TOKENS_IN_ZH` trong `scripts/audio-qa-gate.mjs:195` từ `warnings` lên `errors` đối với mọi token nằm ngoài `latinExceptions` đã khai báo.
  - **Tiêu chí nghiệm thu đo được:**
    - Quét `content/` (ZH): **0 trường** `audioText`/`hanzi` gắn audio còn chứa token Latin ngoài danh sách ngoại lệ đã khai báo.
    - Kiểm mẫu ≥ 10 file sau sinh lại bằng ASR khoá `zh` / nghe người: 100% phát âm tự nhiên, không còn biến âm Hán sai (`包/报/另`).
    - `npm run qa:audio` và `npm test` xanh.

---

### YL-049 · Pipeline sinh audio qua kênh Edge không chính thức, không cổng ASR-ngược trong CI
- **Phân loại:** **(d) HẾT Ý NGHĨA** *(về tiền đề cấm Edge / đổi sang kênh Azure–Google; vế cổng kiểm 5 lớp đã được Khối C làm xong và đang `CHỜ NGHIỆM THU`)*
- **Hiện trạng đo trong code + quyết định ngày 09/12/2026:**
  - **Tiền đề đã chết:** Toàn bộ phương án "đóng băng Edge TTS, chuyển sang đăng ký tài khoản free tier Azure F0 (ZH) + Google Neural2 (EN/JA) theo D-11" **đã bị user huỷ vào ngày 09/12/2026** (ghi nhận trên `BANG-TRANG-THAI.md` dòng `DT2-039`: `*(sinh full bằng Edge theo lệnh user 09/12; huỷ D-11)*`, thực thi tại commit `2df4d32f` sinh đủ 4.054 file EN + 4.055 file JA bằng Edge TTS, và `scripts/generate-lang-audio.mjs:720-727` mở chạy qua cờ `--allow-emergency-edge`).
  - **Vế còn lại (cổng kiểm chất lượng 5 lớp + ASR-ngược):** Đã được Khối C triển khai tại commit `0a952e4a` (`scripts/audio-qa-gate.mjs` 1.045 dòng, `src/services/audioBlockGates.test.ts`, `scripts/verify-dt2-013-whisper.py`, `scripts/verify-dt2-039-pilot-whisper.py` chạy Whisper pilot 60 mẫu EN/JA trong `docs/audit/dt2-039-pilot-whisper-results.json`), hiện dòng `YL-049` trên bảng đang ở trạng thái `C | CHỜ NGHIỆM THU`.
- **Đề xuất cho Gaia:** Nghiệm thu vế cổng kiểm 5 lớp trong `scripts/audio-qa-gate.mjs` + `audioBlockGates.test.ts`, sau đó **đóng `YL-049`** với ghi chú rõ: tiền đề bỏ Edge TTS đã hết hiệu lực theo quyết định 09/12/2026 của user; rủi ro gián đoạn kỹ thuật của dịch vụ Edge TTS (đổi token/chặn quota trong tương lai) được theo dõi tại **`YL-124`**.

---

### YL-050 · FSRS chưa phải lịch ôn duy nhất — 3 cơ chế ôn song song không qua FSRS
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - `src/services/srsEngine.ts:70`: `const scheduler = fsrs(generatorParameters({ enable_fuzz: true, maximum_interval: 365 }));` — vẫn **chưa khai báo tường minh `request_retention`** từ 1 hằng số duy nhất (đang ngầm dùng default thư viện, chưa tách 0,90 lõi / 0,85 phụ).
  - `src/screens/DuoLessonScreen.ts:189-254`: chỉ lấy từ ôn từ mảng tĩnh `recapWords` (`lesson.recapWordIds`), **0 lời gọi `getDueCards()`** — thẻ FSRS đến hạn chỉ hiện ở `ReviewScreen.ts`, không xuất hiện trong phiên học chính.
  - `src/services/mistakeBank.ts:213-232`: `markMistakePracticed` vẫn giữ nguyên luật xoá độc lập (`streakCorrect >= 2` → `list.splice(idx, 1)`), tách rời khỏi FSRS (commit `1dcefdcd` / `DT2-079` mới sửa thứ tự ưu tiên cắt trần và ngưỡng 3 lần/2 buổi, chưa nối với FSRS).
  - `src/screens/MatchMadnessScreen.ts`: chọn từ theo stage/topic độc lập, không ưu tiên từ đến hạn FSRS.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **A** (Engine/dữ liệu — phần re-optimize tham số giữ ở `YL-155`).
  - **Phạm vi sửa chính xác:**
    - `src/services/srsEngine.ts`:
      - Khai báo hằng số duy nhất `export const FSRS_RETENTION_CORE = 0.9;` và `export const FSRS_RETENTION_SECONDARY = 0.85;`, truyền tường minh `request_retention: FSRS_RETENTION_CORE` vào `generatorParameters(...)` (và helper `getSchedulerForCard(card)` nếu thẻ thuộc nhóm phụ).
      - Xuất hàm `getPrioritizedDueWords(limit: number, opts?: { stage?: number; tag?: string })` trả tối đa `limit` từ đang đến hạn theo `trustedClock`.
    - `src/screens/DuoLessonScreen.ts` & `src/services/duoSessionGenerator.ts`:
      - Khi khởi tạo phiên học chính (không phải placement), nạp tối đa `N = 2` thẻ FSRS đến hạn (ưu tiên thẻ gắn tag `mistake`) ghép vào đầu danh sách `recapWords` (nếu kho có thẻ đến hạn) và gọi `reviewCard()` cập nhật trạng thái FSRS khi người học trả lời xong các câu recap này.
    - `src/services/mistakeBank.ts`:
      - Khi `recordMistake` được gọi cho 1 từ đã có thẻ FSRS, đồng bộ gắn tag `'mistake'` lên thẻ FSRS tương ứng và chấm `Rating.Again` (tránh ghi đè 2 lần trong cùng câu); bỏ luật xoá cứng độc lập `streakCorrect >= 2` cho thẻ đã có trên FSRS (chỉ gỡ tag `'mistake'` khi thẻ FSRS lên trạng thái `Review` với `stability >= 3` ngày hoặc đạt 2 lần ôn cách phiên đúng).
  - **Tiêu chí nghiệm thu đo được:**
    - `grep -n "request_retention" src/services/srsEngine.ts` xác nhận đúng 1 nguồn hằng số cấu hình tường minh.
    - Test tự động: tạo 2 thẻ FSRS quá hạn → gọi bộ sinh phiên Duo → 2 thẻ này xuất hiện trong hàng đợi câu hỏi của phiên chính (không chỉ riêng ở `ReviewScreen`).
    - Test tự động: trả lời sai 1 từ trong phiên Duo → thẻ FSRS tương ứng có tag `'mistake'` và trạng thái due được cập nhật nhất quán.

---

### YL-052 · Mở link từ Zalo/Facebook/Messenger — webview chặn mic và storage
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - Quét toàn bộ `src/` cho `FBAN|FBAV|Zalo|Line/|MicroMessenger|Instagram|WebView`: **0 logic phát hiện In-App Browser** (chỉ có 3 comment nhắc tên Zalo/WebView trong `db.ts:116`, `recorder.ts:62`, `langSpeech.ts`).
  - Khi người dùng Việt Nam bấm link chia sẻ từ Zalo/Facebook/Messenger: app không hiện banner hướng dẫn "Mở bằng Safari / Chrome", nên nếu WebView chặn IndexedDB (`db.ts:182` rơi RAM im lặng — `DT2-049`) hoặc chặn mic (`recorder.ts:58` báo sai "bấm biểu tượng ổ khóa trên thanh địa chỉ" vốn không tồn tại trên WebView), người học mất tiến độ hoặc kẹt bài nói mà không hiểu nguyên nhân.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào).
  - **Phạm vi sửa chính xác:**
    - `src/services/platformEnv.ts`: thêm `detectInAppBrowser(ua?: string): { isInApp: boolean; appName: 'Zalo' | 'Facebook' | 'Messenger' | 'Instagram' | 'TikTok' | 'Line' | 'WebView' | null }` kiểm các mẫu UA phổ biến (`Zalo`, `FBAN`, `FBAV`, `FB_IAB`, `Instagram`, `musical_ly`, `BytedanceWebview`, `Line/`, `MicroMessenger`, `; wv)`).
    - `src/components/AppShell.ts`, `src/components/LangShell.ts`, `src/screens/OnboardingScreen.ts`: khi `isInApp === true`, render thanh cảnh báo nổi đầu trang giải thích trình duyệt trong ứng dụng (`appName`) hạn chế micro và lưu tiến độ, kèm nút **"Sao chép đường dẫn để mở bằng Safari / Chrome"** + hướng dẫn biểu tượng `⋯` / `⋮` → "Mở bằng trình duyệt".
    - `src/services/recorder.ts` (`getRecorderErrorMessage`): khi `detectInAppBrowser().isInApp` và lỗi là `'permission-denied'` hoặc `'unsupported'`, trả thông báo chuyên biệt hướng dẫn mở bằng Safari/Chrome thay vì câu "biểu tượng ổ khóa".
  - **Tiêu chí nghiệm thu đo được:**
    - Test đơn vị `detectInAppBrowser`: nhận diện chính xác chuỗi UA thật của Zalo iOS/Android, Facebook (`FBAN`/`FBAV`), Messenger, TikTok, Instagram; trả `false` cho Safari chuẩn và Chrome chuẩn.
    - Test DOM: render `AppShell` và `LangShell` với UA Zalo → banner mở trình duyệt ngoài + nút sao chép URL xuất hiện.
    - Test `getRecorderErrorMessage('permission-denied')` trong ngữ cảnh UA Zalo → thông báo hướng dẫn mở Safari/Chrome (không chứa "ổ khóa").

---

### YL-053 · Tab Safari và PWA Home Screen dùng hai kho dữ liệu riêng — tiến độ "biến mất" khi đổi cách mở
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - `public/manifest.webmanifest:5` khai báo `"display": "standalone"`, nên trên iOS khi cài ra Màn hình chính, WebKit cấp một container IndexedDB/localStorage tách biệt hoàn toàn với tab Safari.
  - Người dùng **đã đăng nhập** được đồng bộ xuyên container qua `authService.ts` (`backup_v3`, `DT2-053/057` ĐÃ ĐÓNG).
  - Người dùng **Khách (Guest)** chưa có cảnh báo nào: 0 dòng code kiểm tra `standalone`, không nhắc đăng nhập/xuất file sao lưu trước khi cài Home Screen, và khi mở PWA lần đầu thấy tiến độ trống không có gợi ý "Vừa cài từ Safari? Đăng nhập hoặc nhập file sao lưu để lấy lại tiến độ".
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — ghép trực tiếp vào đợt thi công `YL-039`).
  - **Phạm vi sửa chính xác:**
    - `src/components/AppShell.ts` & `src/components/LangShell.ts`:
      - Trong hướng dẫn cài Home Screen (từ `YL-039`), bổ sung dòng lưu ý rõ: *"Trên iPhone/iPad, bản ngoài Màn hình chính dùng kho riêng với tab Safari — hãy đăng nhập (hoặc tải file sao lưu ở Hồ sơ) trước khi cài để giữ trọn tiến độ."*
      - Khi `isStandalonePwa() && !isSignedIn && progress.xp === 0`: hiện thẻ gợi ý gọn *"Mở từ Màn hình chính lần đầu? Nếu bạn đã học trên Safari trước đó, hãy Đăng nhập hoặc Nhập file sao lưu để đồng bộ."* kèm nút mở `AuthModal` và link `#/profile`.
  - **Tiêu chí nghiệm thu đo được:**
    - Test DOM giả lập `standalone = true`, guest, `xp === 0`: thẻ hướng dẫn khôi phục tiến độ từ Safari xuất hiện trên cả `AppShell` và `LangShell`.
    - Test DOM giả lập `standalone = true`, đã đăng nhập hoặc `xp > 0`: thẻ không hiện làm phiền.

---

### YL-054 · Quyền mic/thông báo bị từ chối vĩnh viễn — app không xin lại được
- **Phân loại:** **(c) PHẢI SỬA** *(chỉ áp dụng cho quyền **Micro**; app hiện **không sử dụng Notification API / Web Push** — quét `src/` có 0 match cho `Notification`/`PushManager`)*
- **Hiện trạng đo trong code (09/12/2026):**
  - `src/services/recorder.ts:43-51, 72-84`: đã phân loại `NotAllowedError`/`PermissionDeniedError`/`SecurityError` → `'permission-denied'` và đã có cơ chế tạm tắt bài nói 60 phút (`snoozeSpeakingExercises`).
  - **Tồn đọng thật trong code:**
    1. `src/services/recorder.ts:58`: chỉ trả 1 câu hướng dẫn cứng cho máy tính để bàn (`"Bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Micro rồi thử lại."`), hoàn toàn sai trên iOS Safari (`aA` / `Cài đặt trang web → Micro` hoặc `Cài đặt iOS → Safari → Micro`) và Android Chrome (`⋮ → Cài đặt trang web → Micro`).
    2. Chưa gọi `navigator.permissions?.query?.({ name: 'microphone' })` (khi có hỗ trợ) để nhận diện trạng thái `'denied'` ngay trước khi người học bấm thu âm nhiều lần vô ích.
    3. Liên thông `DT2-083` (`B | CHƯA LÀM`): nút "Tắt bài nói 1 giờ" cần lọc ngay các câu nói còn lại trong phiên đang học để người học không bị kẹt.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — ghép cùng `YL-012` và `DT2-083`).
  - **Phạm vi sửa chính xác:**
    - `src/services/recorder.ts`:
      - Thêm `queryMicrophonePermissionState(): Promise<'granted' | 'denied' | 'prompt' | 'unknown'>` bọc `try/catch` quanh `navigator.permissions.query({ name: 'microphone' as PermissionName })`.
      - Cập nhật `getRecorderErrorMessage(kind, ua?)` phân nhánh rõ hướng dẫn khôi phục quyền Micro cho 4 ngữ cảnh: (1) In-App WebView (`YL-052`), (2) iOS/iPadOS Safari (`nút aA trên thanh địa chỉ → Cài đặt trang web → Micro → Cho phép`), (3) Android Chrome (`biểu tượng cài đặt cạnh thanh địa chỉ → Quyền → Micro`), (4) Desktop.
    - `src/screens/DuoLessonScreen.ts` & `src/screens/LangLessonScreen.ts`: tại thẻ lỗi quyền Micro của bài nói, hiển thị hướng dẫn theo hệ điều hành + nút `"Bỏ qua bài nói 1 giờ"` (nối trực tiếp fix lọc queue của `DT2-083`).
  - **Tiêu chí nghiệm thu đo được:**
    - Test đơn vị `getRecorderErrorMessage('permission-denied', ua)`: trả hướng dẫn đúng cho iOS Safari, Android Chrome, Desktop, và Zalo WebView.
    - Test đơn vị `queryMicrophonePermissionState()`: trả `'denied'` khi mock `permissions.query` trả `state: 'denied'`, và trả `'unknown'` an toàn khi trình duyệt không hỗ trợ Permissions API (Safari cũ).

---

### YL-055 · Duyệt riêng tư: học xong đóng tab là mất hết
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - Đã được phủ một phần bởi `DT2-056` (ĐÃ ĐÓNG): `src/services/storageGuard.ts:153-180` phát hiện lỗi ghi `localStorage` + verify read-back, đệm vào RAM, và `src/components/AppShell.ts:261-266` hiển thị banner đỏ `data-shell-storage-warning`.
  - **Còn 3 lỗ hổng thật trong code hiện tại:**
    1. `src/components/LangShell.ts` (màn hình EN & JA) **chưa render banner `storageDiag.degraded`** (0 match trong file).
    2. `src/services/db.ts:173-183` rơi sang `createMemoryFallbackDb()` khi `openDB` thất bại **không hề thông báo sang `storageGuard`** (trùng trực tiếp `DT2-049`, `B | CHƯA LÀM`).
    3. Trên Safari iOS 17+ Private Browsing, trình duyệt cấp bộ nhớ tạm *cho phép ghi thành công trong phiên* (không ném lỗi `setItem` hay `openDB`) rồi xoá sạch lúc đóng tab — cần thêm kiểm tra quota nhỏ bất thường qua `navigator.storage.estimate()` (khi khả dụng) để cảnh báo sớm.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — gộp thi công trực tiếp cùng `DT2-049`).
  - **Phạm vi sửa chính xác:**
    - `src/services/db.ts`: khi rơi vào `createMemoryFallbackDb()` (cả nhánh `indexedDB === undefined` lẫn `.catch(err)`), gọi `recordIdbWriteFailure('openDB', 'db:openFallbackRam', err)` và xuất cờ `isUsingMemoryFallbackDb(): boolean`.
    - `src/services/storageGuard.ts`: bổ sung cờ `suspectedPrivateMode: boolean` vào `StorageDiagnostics`, kèm hàm `probeStorageEphemerality()` kiểm tra `navigator.storage.estimate()` (nếu `quota > 0 && quota < 120 * 1024 * 1024` trên Safari/WebKit thì đánh dấu nghi ngờ chế độ duyệt riêng tư/bộ nhớ tạm).
    - `src/components/LangShell.ts`: gắn cùng khối cảnh báo `data-shell-storage-warning` như `AppShell.ts:261-266` (và hiển thị cả khi `storageDiag.degraded || storageDiag.suspectedPrivateMode || isUsingMemoryFallbackDb()`), kèm nút Đăng nhập / Xuất sao lưu.
  - **Tiêu chí nghiệm thu đo được:**
    - Test mô phỏng `openDB` reject (`DT2-049`): `isUsingMemoryFallbackDb() === true`, `getStorageDiagnostics().degraded === true`, banner cảnh báo xuất hiện trên cả `AppShell` (ZH) và `LangShell` (EN/JA).
    - Test mô phỏng `navigator.storage.estimate()` trả `quota = 50MB` trên UA Safari: banner cảnh báo chế độ duyệt riêng tư xuất hiện.

---

### YL-056 · Máy đầy bộ nhớ — iOS evict toàn bộ dữ liệu web
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - **Đã phủ một phần:**
    - `public/sw.js:5, 7-17, 79-80` (`DT2-054`, ĐÃ ĐÓNG) đã đặt trần `MAX_AUDIO_CACHE_ENTRIES = 600` và cắt gọn (`trimCache`) cache audio.
    - `src/services/authService.ts` (`DT2-053/057/058`, ĐÃ ĐÓNG) cho phép khôi phục toàn bộ tiến độ từ đám mây đối với tài khoản đã đăng nhập.
  - **Phần còn hở (trùng 1-1 với `DT2-019`, `CHƯA LÀM`):**
    1. `public/sw.js:54-67` (`STROKES_CACHE`) và `90-105` (`CACHE_NAME`) chưa có trần `trimCache`, có thể phình hàng nghìn file nét theo thời gian.
    2. Toàn bộ `src/` có **0 lời gọi `navigator.storage.persist()`** và **0 lời gọi `navigator.storage.estimate()`** để xin quyền lưu bền và theo dõi ngưỡng gần đầy bộ nhớ (≥ 80% quota) nhằm chủ động dọn `AUDIO_CACHE`/`STROKES_CACHE` trước khi iOS evict luôn IndexedDB tiến độ.
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (gộp `DT2-019` + `DT2-049` + `YL-039` cho `storage.persist()` / `estimate()` + chủ động dọn cache) phối hợp **K** (thêm trần `STROKES_CACHE` trong `public/sw.js`).
  - **Phạm vi sửa chính xác:**
    - `public/sw.js`: khai báo `const MAX_STROKES_CACHE_ENTRIES = 300;`, gọi `trimCache(STROKES_CACHE, MAX_STROKES_CACHE_ENTRIES)` sau mỗi `c.put(req, copy)` tại dòng 61; thêm message handler `'YUBAO_PURGE_MEDIA_CACHES'` để client yêu cầu xả sạch `AUDIO_CACHE` + `STROKES_CACHE` khi bộ nhớ sắp đầy mà **tuyệt đối không chạm IndexedDB**.
    - `src/services/storageGuard.ts` & `src/main.ts`: gọi `navigator.storage?.persist?.()` lúc khởi động; định kỳ kiểm `navigator.storage?.estimate?.()`, nếu `usage / quota >= 0.8` thì tự động xoá `AUDIO_CACHE`/`STROKES_CACHE` qua `caches.delete(...)` để giải phóng dung lượng bảo vệ IndexedDB tiến độ.
  - **Tiêu chí nghiệm thu đo được:**
    - Test SW (`releaseOpsGates.test.ts` hoặc `blockKReleaseGates.test.ts`): xác nhận `public/sw.js` có trần cho cả `AUDIO_CACHE` (≤ 600) và `STROKES_CACHE` (≤ 300).
    - Test đơn vị `storageGuard`: giả lập `estimate()` trả `usage/quota = 0.85` → hàm tự động gọi xoá cache media, không xoá bất kỳ khóa nào của IndexedDB/localStorage tiến độ.

---

### YL-057 · Tab bị kill khi chuyển app/khoá màn hình giữa buổi học
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code (09/12/2026):**
  - `src/screens/ReviewScreen.ts:96`: mỗi thẻ FSRS ôn xong đã được lưu ngay (`reviewCardAndAward`, sửa tại `DT2-068` commit `1dcefdcd`, `CHỜ NGHIỆM THU`) → **buổi ôn FSRS đã miễn nhiễm với tab kill giữa chừng**.
  - Tuy nhiên, toàn bộ `src/` có **0 listener** `visibilitychange` / `pagehide` / `beforeunload` và **0 cơ chế lưu nháp phiên học**. Trong `src/screens/DuoLessonScreen.ts:707, 777`, `src/screens/LangLessonScreen.ts:609, 662`, và `src/screens/MockTestScreen.ts:306`, toàn bộ tiến độ câu đã trả lời (`idx`, `correct`, `wrong`, `answers`) nằm trong RAM cục bộ và chỉ ghi khi xong câu cuối. Khi người học đổi sang app khác/khoá màn hình trên iOS Safari bị jetsam giết tab, toàn bộ bài đang làm dở mất sạch (đặc biệt nặng ở `MockTestScreen`).
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — triển khai chung 1 module với `YL-059`).
  - **Phạm vi sửa chính xác:**
    - Tạo mới `src/services/sessionDraft.ts`:
      - API: `saveSessionDraft(routeKey, payload)`, `loadSessionDraft(routeKey, maxAgeMs = 2 * 60 * 60_000)`, `clearSessionDraft(routeKey)`.
      - Lưu vào **`localStorage` có phân vùng theo `uid`** thông qua `safeScopedSetItem` / `safeScopedGetItem` / `safeScopedRemoveItem` (bắt buộc dùng `localStorage` thay `sessionStorage` để phủ luôn cả `YL-059` khi Safari crash/sập nguồn!).
      - Lưu gọn: `routeKey`, `seed` / danh sách ID câu hỏi, `currentIdx`, `correctCount`, `wrongIds`, `answers`, `savedAt` (kích thước < 8 KB/phiên, giữ duy nhất 1 draft gần nhất).
    - `src/screens/DuoLessonScreen.ts`, `src/screens/LangLessonScreen.ts`, `src/screens/MockTestScreen.ts`:
      - Sau mỗi câu trả lời xong + trên sự kiện `pagehide` và `visibilitychange` (`document.visibilityState === 'hidden'`), gọi `saveSessionDraft(...)` (nhớ gỡ listener trong hàm cleanup trả về của screen!).
      - Khi mở lại cùng `routeKey` còn draft hợp lệ (< 2 giờ, `currentIdx > 0`), hiện lựa chọn nhanh `"Tiếp tục từ câu X/N"` hoặc `"Làm lại từ đầu"`.
      - Khi hoàn thành phiên, gọi `clearSessionDraft(routeKey)`.
  - **Tiêu chí nghiệm thu đo được:**
    - Test tự động: mô phỏng trả lời 3/10 câu trong `DuoLessonScreen`, `LangLessonScreen`, `MockTestScreen` → kích hoạt `pagehide`/unmount (mô phỏng tab bị kill) → mount lại cùng route → khôi phục đúng `idx = 3` và số câu đúng/sai trước đó; hoàn thành bài xong thì draft bị xoá sạch.
    - Test đổi tài khoản (`setActiveAccountScope`): draft của tài khoản A không rò sang tài khoản B.

---

### YL-058 · Cập nhật iOS/Safari làm gãy API cũ
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code (09/12/2026):**
  - Rà soát toàn bộ Web API đang dùng trong `src/`:
    - Điểm API deprecated duy nhất đang dùng làm đường chính là `ctx.createScriptProcessor(4096, 1, 1)` (`ScriptProcessorNode`) trong `src/services/recorder.ts:287, 392, 399` — và ngay tại `recorder.ts:416-449` đã có fallback xuống `MediaRecorder`, đồng thời việc nâng cấp đường chính sang `AudioWorklet` **đã nằm trọn trong phạm vi mã `YL-012`** (Khối B, `GOI-CHIA-VIEC.md:20`).
    - Tất cả các Web API còn lại đều là chuẩn W3C sống và đều đã có feature-detection + fallback: `IndexedDB` (`db.ts:173-182`), `navigator.locks` (`storageGuard.ts:208-239`), `AudioContext || webkitAudioContext` (`audioPlayer.ts:106`, `recorder.ts:121`), `SpeechRecognition || webkitSpeechRecognition`, `HTMLAudioElement` với `playsinline`, `Fetch API`, `Cache API`, `Canvas/SVG`.
- **Lý do chấp nhận rủi ro (Xác suất × Tác động):**
  - **Xác suất:** Thấp (các API chuẩn Web cơ bản có tính tương thích ngược rất cao trên WebKit; ngoại lệ duy nhất đã bị cảnh báo là `ScriptProcessorNode` thì đã được quy hoạch thay bằng `AudioWorklet` ở `YL-012`).
  - **Tác động:** Trung bình nếu xảy ra cục bộ ở 1 tính năng, và đã có lưới an toàn fallback (`MediaRecorder`, RAM storage, in-tab lock).
  - **Vì sao không đáng sửa riêng ở giai đoạn này:** Không thể viết code phòng đoán trước các breaking change chưa công bố của các bản iOS tương lai; chi phí dựng thêm lớp polyfill/shim đầu cơ vừa phình bundle vừa dễ sinh bug mới. Chỉ cần hoàn tất `YL-012` (bỏ `ScriptProcessorNode`), duy trì nguyên tắc feature-detection và test máy thật khi Apple ra mắt iOS bản major.

---

### YL-059 · Hết pin/sập nguồn/Safari crash giữa buổi học
- **Phân loại:** **(c) PHẢI SỬA** *(gộp thi công 100% vào module `sessionDraft.ts` của `YL-057`)*
- **Hiện trạng đo trong code (09/12/2026):**
  - Về vế **mất bài học/bài thi đang làm dở**: đồng nhất cơ chế với `YL-057` — tiến độ bài đang làm trong `DuoLessonScreen`, `LangLessonScreen`, `MockTestScreen` chỉ giữ trên RAM tới câu cuối; riêng `ReviewScreen` đã lưu từng thẻ (`DT2-068`). Nếu chỉ lưu vào `sessionStorage` thì Safari crash/sập nguồn vẫn mất sạch.
  - Về vế **hỏng dữ liệu nền khi mất điện giữa lúc ghi**: IndexedDB đảm bảo tính nguyên tử cấp transaction; trường hợp hiếm gặp hỏng DB trên WebKit khi mở lại đã được phủ bởi Cloud Sync `backup_v3` (`DT2-053/057/058`) cho user đăng nhập và bởi cơ chế cảnh báo rơi RAM của `DT2-049` (`YL-055`).
- **Đặc tả sẵn sàng giao việc:**
  - **Tab chủ đề xuất:** **B** (Màn hình/cửa vào — thi công gộp chung với `YL-057`).
  - **Phạm vi sửa chính xác:** Dùng chung đặc tả `src/services/sessionDraft.ts` của `YL-057`, với **2 ràng buộc bắt buộc để chịu được crash/sập nguồn**:
    1. Ghi checkpoint ngay sau mỗi lần người học nộp đáp án một câu (không chờ sự kiện `pagehide`/`beforeunload`, vì sập nguồn/Safari crash không bắn sự kiện đóng trang!).
    2. Lưu bền xuống `localStorage` qua `safeScopedSetItem` (không dùng `sessionStorage`), kèm `JSON.parse` bọc `try/catch` tự bỏ qua nếu draft bị cắt cụt (không làm crash màn hình khi mở lại).
  - **Tiêu chí nghiệm thu đo được:**
    - Test tự động: sau mỗi câu trả lời trong `DuoLessonScreen`/`LangLessonScreen`/`MockTestScreen`, `localStorage` đã chứa bản ghi draft mới nhất **mà không cần** bắn `pagehide`/`visibilitychange`.
    - Test tự động: ghi chuỗi JSON cắt cụt/hỏng vào key draft trong `localStorage` → màn hình mở bình thường từ câu 1, 0 exception, draft hỏng bị dọn sạch.

---

# ĐỢT 2 — `YL-060 → YL-079` (20 mã)

- **Snapshot đối chiếu Đợt 2:** `main` tại commit `70f3d162` (09/12/2026; đã gồm Gaia nghiệm thu lượt 5 `5b97ac38`, Tab C `d76dd372`, Tab A `e683e7d9`, Tab B `fa73f598`, Khối K `dfc18a95` / `70f3d162`).

## Bảng tóm tắt nhanh Đợt 2

| Mã | Nhóm | Tab chủ đề xuất | Liên thông / bằng chứng phủ | Đề xuất cho Gaia |
|---|---|---|---|---|
| `YL-060` | **(a) ĐÃ PHỦ** | — | `public/_headers` (`X-Frame-Options: DENY`, `frame-ancestors 'none'`); `DT2-056` ĐÃ ĐÓNG | Đóng `YL-060` (vế RAM IDB nối `DT2-049`/`YL-055`) |
| `YL-061` | **(b) CHẤP NHẬN RỦI RO** | — | Giọng đọc dùng `HTMLAudioElement`; mic bị chặn có `snoozeSpeakingExercises` | Trình user duyệt đóng dạng chấp nhận rủi ro |
| `YL-062` | **(d) HẾT Ý NGHĨA** | — | 0 dòng code dùng `Notification` / `PushManager` trong toàn `src/` | Đóng dạng hết ý nghĩa (app không có Web Push) |
| `YL-063` | **(c) PHẢI SỬA** | **B** | Giọng mẫu dùng `HTMLAudioElement`; chỉ `recorder.ts:224` phát lại bản thu qua Web Audio bị câm | Giao B ghép cùng `YL-012` trong `recorder.ts` |
| `YL-064` | **(c) PHẢI SỬA** | **B** | `audioPlayer.ts:118` & `recorder.ts:231/357` chưa xử lý `interrupted` + lỗi autoplay | Giao B ghép cùng `YL-012` |
| `YL-065` | **(b) CHẤP NHẬN RỦI RO** | — | OS tự chuyển route phát; mất mic khi đổi tai nghe che bởi `YL-012` | Trình user duyệt đóng dạng chấp nhận rủi ro |
| `YL-066` | **(c) PHẢI SỬA** | **B** | `sw.js` đã lọc HTTP 200 (`DT2-054`), nhưng `audioPlayer.ts:play()` thiếu timeout/retry khi `stalled` | Giao B thêm timeout 8s + retry 1 lần ở `audioPlayer.ts` |
| `YL-067` | **(a) ĐÃ PHỦ** | *(đang C · CHỜ NGHIỆM THU)* | Commit `d76dd372`: chuẩn hoá toàn kho + cổng G6 (`npm run qa:loudness`) | Nghiệm thu `d76dd372` và đóng `YL-067` |
| `YL-068` | **(a) ĐÃ PHỦ** | — | `DT2-054` & `YL-040` **ĐÃ ĐÓNG**, `YL-118` CHỜ NGHIỆM THU (`AUDIO_CACHE v3` + `activate` cleanup) | Đóng `YL-068` |
| `YL-069` | **(a) ĐÃ PHỦ** | — | `audioPlayer.ts:29-68` (`playSeq` + `this.stop()`) & `langSpeech.ts:329` (`stopLangSpeech()`) | Đóng `YL-069` *(nhắc B thêm `audioService.stop()` trong `playRecordedAudio`)* |
| `YL-070` | **(c) PHẢI SỬA** | **B** | Chưa xử lý `interrupted` & `pause` bất ngờ từ OS trên `RadioScreen`/`LangRadioScreen` | Giao B xử lý `interrupted` + listener `pause` |
| `YL-071` | **(c) PHẢI SỬA** | **B** | `recorder.ts` chưa có live level meter + early silence 300–500ms + cảnh báo ồn nền | Giao B gộp chung cụm `YL-012` |
| `YL-072` | **(a) ĐÃ PHỦ** | — | `DT2-039` & `DT2-040` **ĐÃ ĐÓNG** (17.820 MP3, 0 brokenRefs) + CI `npm run qa:audio` | Đóng `YL-072` |
| `YL-073` | **(c) PHẢI SỬA** | **C** *(đang C · ĐANG LÀM)* | `generate-lang-audio.mjs` chưa có từ điển ép đọc ngữ cảnh đa âm ZH / kanji JA | Khớp Tab C đang làm |
| `YL-074` | **(a) ĐÃ PHỦ** | — | `DT2-053/057/058/078` **ĐÃ ĐÓNG** (cloud `backup_v3` + xuất/nhập JSON); nhắc Guest ở `YL-156` | Đóng `YL-074` (nối nhắc Guest sang `YL-156`) |
| `YL-075` | **(a) ĐÃ PHỦ** | — | `DT2-053/057/058/075/078` **ĐÃ ĐÓNG** (đồng bộ đa máy Google/OTP/Email + JSON backup) | Đóng `YL-075` (retry queue ở `YL-156`) |
| `YL-076` | **(a) ĐÃ PHỦ** | — | `DT2-050/058/059/064` **ĐÃ ĐÓNG** + `try/catch` & sanitize ở mọi store + `domChaosAllScreens.test.ts` | Đóng `YL-076` (vế mở IDB lỗi nối `DT2-049`) |
| `YL-077` | **(a) ĐÃ PHỦ** | — | `DT2-057`, `DT2-076`, `DT2-077` **ĐÃ ĐÓNG** (CRDT G/PN-Counter + field LWW + Web Locks) | Đóng `YL-077` |
| `YL-078` | **(c) PHẢI SỬA** | **B** *(phối hợp A)* | `ReviewScreen` đã phủ (`DT2-068` ĐÃ ĐÓNG); `Duo`/`Lang`/`MockTest` còn giữ tiến độ trên RAM | Gộp `sessionDraft.ts` (`YL-057/059`) + `cloudSyncQueue.ts` (`YL-156`) |
| `YL-079` | **(a) ĐÃ PHỦ** | — | `DT2-070` & `DT2-069` **ĐÃ ĐÓNG** (`trustedClock.ts` neo server + monotonic clock) | Đóng `YL-079` |

---

## Chi tiết từng mã Đợt 2

### YL-060 · Chặn cookie/storage bên thứ ba, nhúng iframe vỡ luồng học
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:**
  - `public/_headers:2, 8` đặt cứng `X-Frame-Options: DENY` và CSP `frame-ancestors 'none'` — cấm tuyệt đối nhúng Yubao Lang trong iframe bên thứ ba từ tầng HTTP.
  - Khi trình duyệt chặn cookie/storage (`Block All Cookies`): `DT2-056` (**ĐÃ ĐÓNG**, `src/services/storageGuard.ts:153-180`) đã giữ đệm RAM + verify read-back + hiển thị cảnh báo ở `AppShell.ts:261`; phần còn sót cho `db.ts` rơi RAM và `LangShell.ts` đã được đóng gói cụ thể ở `DT2-049` và `YL-055`.
- **Đề xuất cho Gaia:** Đóng `YL-060` (ghi rõ đã phủ bởi `public/_headers` + `DT2-056`; vế IDB RAM theo dõi ở `DT2-049`/`YL-055`).

### YL-061 · Lockdown Mode/giới hạn phụ huynh/MDM chặn Web Audio và mic
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** `src/services/audioPlayer.ts:38-69` phát toàn bộ giọng đọc mẫu bằng `HTMLAudioElement` (`new Audio`, không lệ thuộc Web Audio); `AudioContext` chỉ dùng cho 5 âm SFX phụ trợ và được bọc `try/catch`. Khi mic bị chính sách OS/MDM chặn, `src/services/recorder.ts:72-84, 346-349` bắt `NotAllowedError`/`SecurityError` an toàn và có lối thoát `snoozeSpeakingExercises` (60 phút) không chặn bài học.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất rất thấp (tỷ lệ máy bật Lockdown Mode / MDM khoá audio rất nhỏ ở nhóm người học phổ thông); tác động đã hạ cấp mềm (nghe/đọc/viết chạy 100% bình thường, không trắng trang); không có và không được tìm cách vượt chính sách MDM/Lockdown của Apple.

### YL-062 · Thông báo nhắc ôn không bao giờ tới dù đã cấp quyền
- **Phân loại:** **(d) HẾT Ý NGHĨA**
- **Tiền đề đã chết:** Quét toàn bộ `src/` cho `Notification` / `PushManager` / `serviceWorker.ready`: **0 dòng code**. Ứng dụng hiện **không triển khai tính năng Web Push hay xin quyền thông báo nhắc ôn**, nên tiền đề "đã cấp quyền thông báo nhưng nhắc ôn không tới" không tồn tại.

### YL-063 · Gạt im lặng (silent switch) làm mất tiếng phần phát bằng Web Audio
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Giọng mẫu MP3 (`audioPlayer.ts:45`) dùng `HTMLAudioElement` (hoạt động bình thường theo kênh Media) và SFX dùng `AudioContext` (im lặng khi gạt nút im lặng là hợp lý). Tuy nhiên `src/services/recorder.ts:224-257` (`playRecordedAudio`) ưu tiên phát lại bản thu giọng người học bằng **Web Audio (`ctx.createBufferSource()`)** trước `<audio>`, khiến trên iPhone gạt im lặng người học nghe được giọng mẫu nhưng bấm "Nghe lại giọng mình" lại câm!
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (ghép cùng `YL-012` trong `src/services/recorder.ts`).
  - **Hướng sửa:** Trong `playRecordedAudio()` (`recorder.ts:224-271`), thiết lập `(navigator as any).audioSession.type = 'playback'` (khi WebKit iOS 17+ hỗ trợ) hoặc ưu tiên phát WAV Blob bằng `<audio playsinline>` sạch trước, chỉ fallback sang `AudioBufferSourceNode` nếu `<audio>.play()` báo lỗi; thêm gợi ý nhỏ khi iOS bật silent switch.
  - **Nghiệm thu:** Test đơn vị kiểm thứ tự ưu tiên `<audio playsinline>` / `audioSession.type = 'playback'` + test máy thật iPhone gạt nút im lặng vẫn nghe lại được bản thu giọng mình.

### YL-064 · Autoplay bị chặn + AudioContext kẹt suspended/interrupted — bấm nghe lần đầu không tiếng
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `src/services/audioPlayer.ts:118` và `src/services/recorder.ts:231, 357, 383` chỉ kiểm `ctx.state === 'suspended'`, **chưa xử lý trạng thái `'interrupted'`** đặc thù của iOS Safari. Tại `audioPlayer.ts:59-67`, khi `audio.play()` ném `NotAllowedError` do chính sách autoplay, hàm nuốt lỗi trả `false` khiến các màn hình nhầm là lỗi tải file MP3 và nhảy sang TTS/im lặng.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/services/audioPlayer.ts`, `src/services/recorder.ts`, ghép cùng `YL-012`).
  - **Hướng sửa:** Bổ sung helper `ensureAudioContextRunning(ctx)` xử lý cả `'suspended'` lẫn `'interrupted'`; trong `audioPlayer.play()` phân biệt `err.name === 'NotAllowedError'` để không rơi sang TTS giả mà hiển thị trạng thái "Chạm để phát âm thanh".
  - **Nghiệm thu:** Test giả lập `ctx.state = 'interrupted'` xác nhận `ctx.resume()` được gọi; test giả lập `audio.play()` reject `NotAllowedError` trả mã/trạng thái phân biệt autoplay.

### YL-065 · Tai nghe Bluetooth/AirPods đổi route giữa chừng làm ngắt/lệch tiếng
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** `audioPlayer.ts`, `langSpeech.ts`, `recorder.ts` không gắn listener `devicechange`. Khi đổi route Bluetooth lúc đang phát câu ngắn 2–4 giây, hệ điều hành tự định tuyến lại và người học chạm nút phát lại tức thì; lúc đang thu âm, sự cố mất track sẽ được kiểm lặng sớm 300–500ms + `track.onended` trong `YL-012` phát hiện.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất thấp giữa 1 câu 3 giây × tác động nhẹ (1 chạm nghe/thu lại); trên WebKit iOS không có API điều khiển audio routing cấp thấp nên không đáng dựng lớp xử lý phức tạp ngoài lưới bảo vệ đã có của `YL-012`.

### YL-066 · File audio tải dở/mạng chập chờn phát rè, cụt, im lặng
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `public/sw.js:79` (`DT2-054`) đã chặn cache phản hồi không phải `HTTP 200`, nhưng `src/services/audioPlayer.ts:38-69` **chưa có timeout/stalled watchdog và chưa có retry** khi mạng di động rớt giữa lúc tải MP3 → sự kiện `ended`/`error` có thể không bắn, làm UI kẹt im lặng.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/services/audioPlayer.ts`).
  - **Hướng sửa:** Thêm watchdog 8.000ms (kết hợp lắng nghe `stalled`/`abort`) trong `audioPlayer.play()`; nếu quá hạn hoặc lỗi mạng lần 1, tự thử nạp lại tối đa 1 lần (cache-bust nhẹ hoặc kiểm `navigator.onLine`); quá 2 lần thì giải phóng `this.current`, gọi `onEnd` và trả `false` kèm callback báo mạng chậm.
  - **Nghiệm thu:** Test giả lập `<audio>` treo không bắn `ended`/`error` → watchdog giải phóng sạch sau timeout, không kẹt nút phát; lỗi mạng lần 1 tự retry thành công ở lần 2.

### YL-067 · Âm lượng không chuẩn hoá giữa các file — câu to câu nhỏ
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `C | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `d76dd372` (Tab C) đã chuẩn hoá âm lượng toàn kho audio (`scripts/normalize-audio-loudness.py`, báo cáo `docs/audit/yl-067-loudness-report.json`, cổng G6 trong `scripts/audio-qa-gate.mjs` + script `npm run qa:loudness`).
- **Đề xuất cho Gaia:** Nghiệm thu commit `d76dd372` (`npm run qa:loudness` + `npm run qa:audio`) rồi đóng `YL-067`.

### YL-068 · Cache audio cũ sống mãi sau khi đã thay file đã sửa
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-054` (**ĐÃ ĐÓNG**) + `YL-040` (**ĐÃ ĐÓNG**) + `YL-118` (`K | CHỜ NGHIỆM THU`, `2f0dffd0`): `public/sw.js:3, 23-34` phiên bản hóa `AUDIO_CACHE = 'yubao-lang-audio-v3'` kèm xoá sạch cache cũ trong `activate` và trần 600 mục; `releaseMonitor.ts:68-70` đối chiếu `audioCacheName` với `/release-meta.json` (`no-store`) và `forceRefreshAppRelease()` xả cache khi lệch phiên bản; bảo vệ bởi `audioBlockGates.test.ts:235-237` và `blockKReleaseGates.test.ts`.
- **Đề xuất cho Gaia:** Đóng `YL-068`.

### YL-069 · Bấm nhanh/bấm trùng: hai file phát chồng nhau
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `src/services/audioPlayer.ts:29-68` chặn chồng âm tuyệt đối bằng `this.stop()` + bộ đếm `this.playSeq` kiểm lại ngay sau `await audio.play()`; `src/services/langSpeech.ts:329-344, 424-433` huỷ `speakDelayTimer`/`speechWatchdog`/`speechSynthesis.cancel()` trước mọi lượt mới; có test trong `stressAndAudioEnv.test.ts`. *(Ghi chú nhỏ: khi Tab B làm `YL-012` ở `recorder.ts:226`, thêm 1 dòng `audioService.stop()` vào `playRecordedAudio` để khoá luôn trường hợp bấm song song mẫu + bản thu.)*
- **Đề xuất cho Gaia:** Đóng `YL-069`.

### YL-070 · Nghe điện thoại/Siri/thông báo cắt ngang rồi không phát tiếp
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `audioPlayer.ts` và `recorder.ts` không xử lý `AudioContext.state === 'interrupted'`; trong `src/screens/RadioScreen.ts:121-162` và `LangRadioScreen.ts`, khi OS gửi sự kiện `pause` cắt ngang (cuộc gọi/Siri), biến `playingIdx` vẫn giữ `>= 0` làm UI kẹt chữ `"Dừng phát"` dù âm thanh đã tắt hẳn.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/services/audioPlayer.ts`, `src/screens/RadioScreen.ts`, `src/screens/LangRadioScreen.ts`).
  - **Hướng sửa:** Thêm `onInterrupted` / listener `pause` bất ngờ trên `HTMLAudioElement` trong `audioPlayer.ts` (khi `!ended && seq === playSeq`) để đồng bộ trạng thái UI Radio về "Đã tạm dừng — bấm để tiếp tục", đồng thời gọi `ctx.resume()` khi `AudioContext` thoát `'interrupted'`.
  - **Nghiệm thu:** Test giả lập sự kiện `pause` từ OS khi đang phát Radio → nút đổi sang "Tiếp tục phát", bấm 1 lần phát tiếp đúng lượt bị cắt ngang.

### YL-071 · Bản ghi người học câm/rè do mic sai nguồn, AGC Safari, ồn nền
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `src/services/recorder.ts:86-100, 366-372` chỉ kiểm `isSilentPcmBuffer` *sau khi đã bấm Dừng* (lúc mất cả lượt thu), chưa có live level meter hiển thị tín hiệu mic trong lúc nói, chưa có kiểm lặng sớm 300–500ms, và chưa ước lượng SNR để cảnh báo ồn nền/mic rè.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (gộp thẳng vào đợt thi công `YL-012` trong `src/services/recorder.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`).
  - **Hướng sửa:** Bổ sung `AnalyserNode` live level meter trong phiên thu + kiểm lặng sớm 300–500ms tự chuyển đường thu + kiểm ngưỡng SNR đơn giản báo *"Nền đang hơi ồn hoặc mic nhỏ — thử lại gần máy hơn"* thay vì đổ lỗi người dùng hay chấm sai.
  - **Nghiệm thu:** Bộ test `recorder` giả lập luồng toàn 0 sau 400ms tự chuyển fallback; giả lập PCM ồn nền phẳng báo cảnh báo thân thiện.

### YL-072 · File audio 404/thiếu trong gói nội dung (câu có chữ không tiếng)
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-039` (**ĐÃ ĐÓNG**, `2df4d32f`, phủ 100% EN/JA/ZH — 17.820 MP3 xác nhận ở `70f3d162`) + `DT2-040` / `YL-037` (**ĐÃ ĐÓNG**) + cổng CI cứng `npm run qa:audio` (`scripts/verify-audio-integrity.mjs` chạy trong `.github/workflows/deploy-pages.yml:33` và `src/services/audioBlockGates.test.ts:127`) khẳng định `brokenRefsCount === 0` và `invalidMp3sCount === 0`.
- **Đề xuất cho Gaia:** Đóng `YL-072`.

### YL-073 · TTS đọc sai cách đọc đa âm ZH / kanji JA theo ngữ cảnh ở các file chưa đối chiếu
- **Phân loại:** **(c) PHẢI SỬA** *(đang `C | ĐANG LÀM`)*
- **Hiện trạng đo trong code:** `scripts/generate-lang-audio.mjs` chưa có từ điển ép cách đọc ngữ cảnh cho từ đa âm ZH (như nhóm lỗi đã xác nhận ở `DT2-024`) và kanji đa âm JA (`DT2-031`) khi gọi Edge TTS; các file phát sinh mới chưa tra qua bảng ép đọc này.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (Tab C đã nhận `ĐANG LÀM`).
  - **Hướng sửa:** Tạo bảng từ điển ép cách đọc ngữ cảnh `scripts/data/tts-reading-overrides.json` (ZH đa âm + JA kanji theo từ/cụm), nối vào `scripts/generate-lang-audio.mjs` (áp SSML/kana/pinyin override trước khi gọi TTS), sinh lại toàn bộ file dính lỗi, cắm kiểm tra từ điển này vào `audio-qa-gate.mjs` / `qa:audio`, và đối chiếu mẫu bằng Whisper.
  - **Nghiệm thu:** 100% ca đa âm trong từ điển có file MP3 sinh lại qua `npm run qa:audio` (0 mồ côi, 0 gãy) và xác nhận Whisper khớp âm đọc đúng ngữ cảnh.

### YL-074 · Người học tự xoá dữ liệu trình duyệt — mất toàn bộ tiến độ
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Tài khoản đăng nhập đã được bảo vệ toàn diện bởi `backup_v3` + CRDT merge (`DT2-053`, `DT2-057`, `DT2-058` **ĐÃ ĐÓNG**); người dùng không đăng nhập đã có Xuất/Nhập file sao lưu JSON an toàn (`DT2-078` **ĐÃ ĐÓNG** trong `ProfileScreen.ts` / `authService.ts`). Phần lời nhắc mềm bật đồng bộ sau Bài 1 cho khách được gom xử lý tại `YL-156` (`SPEC-VONG-HOC.md`) và `YL-039`.
- **Đề xuất cho Gaia:** Đóng `YL-074` (dẫn chiếu `DT2-053/057/058/078` + `YL-156` để tránh trùng sổ).

### YL-075 · Đổi máy/mất máy/hỏng máy — tiến độ không đi theo người học
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Đồng bộ đa thiết bị theo tài khoản (Google / SMS OTP / Email) trên Firestore `backup_v3` + CRDT merge + phân vùng `uid` + xuất/nhập file JSON đã **ĐÃ ĐÓNG** qua `DT2-053`, `DT2-057`, `DT2-058`, `DT2-075`, `DT2-078`. Phần hàng đợi retry khi rớt mạng & kiểm định 0 sai lệch FSRS theo dõi tập trung tại `YL-156` (`SPEC-VONG-HOC.md`).
- **Đề xuất cho Gaia:** Đóng `YL-075`.

### YL-076 · Dữ liệu hỏng một phần — một bản ghi lỗi làm app treo/trắng trang
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Toàn bộ tầng đọc dữ liệu đã cô lập & bọc `try/catch` + sanitize từng trường (`mistakeBank.ts`, `langProgressStore.ts`, `yubaoBrain.ts` tách riêng 3 khóa `zh/en/ja` ở `DT2-064` **ĐÃ ĐÓNG**, `yubaoScore.ts` tự reset bản hỏng, `securityGuard.ts` `validateAndSanitizeBackup` ở `DT2-058`/`DT2-059` **ĐÃ ĐÓNG**, `contentVault.ts` ở `DT2-050` **ĐÃ ĐÓNG**), được kiểm tự động trong `domChaosAllScreens.test.ts` và `webAppSecAttacks.test.ts`. *(Phần hiển thị cảnh báo khi `openDB` rơi sang RAM theo dõi tại `DT2-049`.)*
- **Đề xuất cho Gaia:** Đóng `YL-076`.

### YL-077 · Xung đột đồng bộ 2 máy — last-write-wins ghi đè mất buổi học
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Đã giải quyết hoàn toàn tại **`DT2-057` (ĐÃ ĐÓNG)**, **`DT2-076` (ĐÃ ĐÓNG)** và **`DT2-077` (ĐÃ ĐÓNG)**: `src/services/authService.ts` (`mergeFullBackups`: G-Counter `xpByDevice`/`dailyXpByDevice`/`weeklyXpByDevice`, PN-Counter `gemsLedger`/`freezesLedger`, field-level LWW `fieldUpdatedAt` cho `settings`, union tập bài học + tombstone) + Web Locks `CLOUD_SYNC_LOCK` trong `storageGuard.ts` + bộ test `wave2Cluster1DataIntegrity.test.ts`.
- **Đề xuất cho Gaia:** Đóng `YL-077`.

### YL-078 · Mất mạng/app đóng giữa buổi — kết quả phiên không được lưu
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Buổi ôn FSRS (`ReviewScreen.ts:96`) đã lưu tức thì theo từng thẻ (`DT2-068` **ĐÃ ĐÓNG**) và toàn bộ dữ liệu lưu cục bộ không cần mạng. Tuy nhiên bài học chính (`DuoLessonScreen.ts`, `LangLessonScreen.ts`) và bài thi thử (`MockTestScreen.ts`) vẫn giữ tiến độ câu trên RAM tới câu cuối (trùng phạm vi `YL-057`/`YL-059`), và đồng bộ cloud khi rớt mạng chưa có retry queue (`YL-156`).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (gộp vào `sessionDraft.ts` của `YL-057`/`YL-059`, phối hợp **A** cho `cloudSyncQueue.ts` của `YL-156`).
  - **Hướng sửa:** Lưu checkpoint phiên vào `localStorage` (`safeScopedSetItem`) ngay sau mỗi câu trả lời + tự xả đồng bộ cloud khi `online` trở lại.
  - **Nghiệm thu:** Test đóng/mở lại giữa bài khôi phục đúng câu đang làm; test hoàn thành bài lúc `navigator.onLine = false` lưu trọn cục bộ và tự sync khi online lại.

### YL-079 · Đồng hồ máy sai/chỉnh giờ — lịch FSRS lệch, ôn dồn cục hoặc biến mất nhiều ngày
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Đã giải quyết hoàn toàn bởi **`DT2-070` (ĐÃ ĐÓNG)** và **`DT2-069` (ĐÃ ĐÓNG)** (`src/services/trustedClock.ts`: neo server Firestore `serverUpdatedAt`, tiến theo `performance.now()`, vạch cao nhất lưu bền; áp cho FSRS due, streak, XP ngày/tuần, boost, quest, snooze bài nói — Gaia đã probe độc lập ±3 ngày đạt tại lượt 4).
- **Đề xuất cho Gaia:** Đóng `YL-079`.

---

# ĐỢT 3 — `YL-080 → YL-099` (20 mã)

- **Snapshot đối chiếu Đợt 3:** `main` tại commit `130ece37` (09/12/2026).

## Bảng tóm tắt nhanh Đợt 3

| Mã | Nhóm | Tab chủ đề xuất | Liên thông / bằng chứng phủ | Đề xuất cho Gaia |
|---|---|---|---|---|
| `YL-080` | **(a) ĐÃ PHỦ** | — | `DT2-070` **ĐÃ ĐÓNG** (`trustedClock.ts:19, 98-121`: khoá `tzOffsetMinutes` + lịch UTC thuần) | Đóng `YL-080` |
| `YL-081` | **(a) ĐÃ PHỦ** | — | `DT2-072/058/059/078` **ĐÃ ĐÓNG** (checksum, sanitize, `importBackupSafely` so mốc & merge CRDT) | Đóng `YL-081` |
| `YL-082` | **(c) PHẢI SỬA** | **A** | `db.ts` sắp nâng v2; chưa có bộ fixture regression test migration v1→v2 & backup v1/v2/v3 | Giao A thêm suite test migration schema |
| `YL-083` | **(a) ĐÃ PHỦ** | — | `DT2-077` **ĐÃ ĐÓNG** (`storageGuard.ts:199-246`: Web Locks `navigator.locks.request` + in-tab queue) | Đóng `YL-083` |
| `YL-084` | **(c) PHẢI SỬA** | **B** | Phủ 1 phần `DT2-056` ĐÃ ĐÓNG (`localStorage`) + `DT2-054`; còn `DT2-049` (IDB) & `DT2-019` (`estimate`) | Giao B gộp cùng `DT2-049`/`DT2-019`/`YL-056` |
| `YL-085` | **(a) ĐÃ PHỦ** | — | `authService.ts:1168` (`sendPasswordReset`) + `AuthModal.ts` (Quên mật khẩu) + Google/OTP/JSON | Đóng `YL-085` |
| `YL-086` | **(a) ĐÃ PHỦ** | — | `YL-010` (`2754d9c3`, CHỜ NGHIỆM THU) bỏ tường đăng nhập; `authService.ts` dùng `signInWithPopup` | Nghiệm thu `YL-010` rồi đóng `YL-086` |
| `YL-087` | **(a) ĐÃ PHỦ** | — | `DT2-057/075` **ĐÃ ĐÓNG** (`authService.ts`: tự động merge CRDT khách lên mây khi đăng nhập) | Đóng `YL-087` |
| `YL-088` | **(b) CHẤP NHẬN RỦI RO** | — | Có đường gộp an toàn qua Xuất JSON → Nhập chế độ Gộp CRDT (`DT2-078` ĐÃ ĐÓNG) | Trình user duyệt chấp nhận rủi ro |
| `YL-089` | **(a) ĐÃ PHỦ** | — | `DT2-006` (`2636b645`, `B \| CHỜ NGHIỆM THU`: nhiều hồ sơ con tách biệt) + `DT2-075` **ĐÃ ĐÓNG** | Nghiệm thu `DT2-006` rồi đóng `YL-089` |
| `YL-090` | **(c) PHẢI SỬA** | **B** | `ProfileScreen.ts` thiếu hộp xác nhận đăng xuất & thiếu gọi `syncCloudProgress()` trước khi dọn IDB | Giao B thêm xác nhận + sync trước khi đăng xuất |
| `YL-091` | **(c) PHẢI SỬA** | **B** | `AuthModal.ts` chưa kiểm độ dài/độ mạnh mật khẩu ≥ 8 ký tự (chữ+số) & chưa nhắc máy chung | Giao B thêm validation mật khẩu ở `AuthModal.ts` |
| `YL-092` | **(a) ĐÃ PHỦ** | — | Toàn bộ buổi học & `MockTestScreen.ts` chạy và lưu 100% cục bộ, không phụ thuộc token Auth | Đóng `YL-092` |
| `YL-093` | **(b) CHẤP NHẬN RỦI RO** | — | Hỗ trợ 3 kênh (Google/OTP/Email) + Xuất JSON cục bộ (`DT2-078`); chưa có `linkWithCredential` | Trình user duyệt chấp nhận rủi ro ở giai đoạn này |
| `YL-094` | **(a) ĐÃ PHỦ** | — | `DT2-001/006/011` (`57ee513e`/`2636b645`/`bbb997a5`, `B \| CHỜ NGHIỆM THU`) cho sửa band tuổi/track/hồ sơ | Nghiệm thu cụm `DT2-001/006/011` rồi đóng `YL-094` |
| `YL-095` | **(b) CHẤP NHẬN RỦI RO** | — | Không dùng Apple Sign-In; sự cố khoá Google là ngoại sinh, đã có Xuất/Nhập JSON (`DT2-078`) | Trình user duyệt chấp nhận rủi ro |
| `YL-096` | **(c) PHẢI SỬA** | **A** *(phối hợp B)* | `DT2-011`/`DT2-076` xoá dữ liệu + tombstone, nhưng `authService.ts` **chưa gọi `deleteUser()`** Firebase Auth | Giao A thêm `deleteAccountCompletely()` nối `ForParentsScreen` |
| `YL-097` | **(c) PHẢI SỬA** | **C** | Còn cụm lỗi dữ liệu thật đang mở `DT2-017/024/030/031/037/041` | Giao C xử lý theo từng mã DT2 + cắm cổng `qa:content` |
| `YL-098` | **(a) ĐÃ PHỦ** | — | `duoSessionGenerator.ts` (17 `shuffleWithSeed`) & `langCourseEngine.ts` (7) dùng seed động `Date.now()/Math.random()` | Đóng `YL-098` |
| `YL-099` | **(c) PHẢI SỬA** | **C** *(phối hợp A)* | Phủ 1 phần `YL-125` (`e683e7d9`); còn khung câu lặp `DT2-036/043`, kênh rò nhiễu `YL-027`, free production `YL-153` | Giao C xử lý `DT2-036/043` + A xử lý `YL-027`/`YL-153` |

---

## Chi tiết từng mã Đợt 3

### YL-080 · Đổi múi giờ/du lịch — ngày học và hạn ôn nhảy cóc
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-070` (**ĐÃ ĐÓNG**, `src/services/trustedClock.ts:19, 33, 98-121`) neo cố định múi giờ ban đầu `tzOffsetMinutes`, tính ngày (`formatEpochAsIsoDate`, `shiftIsoDate`, `isoDateToWeekKey`) theo lịch UTC thuần miễn nhiễm DST và đổi múi giờ, giữ vạch cao nhất `maxSeenIsoDate` chống nhảy ngược ngày; hạn ôn FSRS tính theo mốc epoch ms UTC tuyệt đối.
- **Đề xuất cho Gaia:** Đóng `YL-080`.

### YL-081 · File sao lưu mất/bị sửa/nhập nhầm bản cũ ghi đè bản mới
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-072` (**ĐÃ ĐÓNG**: kiểm toàn vẹn checksum envelope trong `securityGuard.ts`), `DT2-058`/`DT2-059` (**ĐÃ ĐÓNG**: `validateAndSanitizeBackup`), và `DT2-078` (**ĐÃ ĐÓNG**: `authService.ts:importBackupSafely` so mốc thời gian bản nhập với local, cảnh báo rõ khi file cũ hơn, hỗ trợ chế độ Gộp CRDT thay vì ghi đè tức thì).
- **Đề xuất cho Gaia:** Đóng `YL-081`.

### YL-082 · Nâng cấp app đổi schema — migration gãy, dữ liệu cũ không đọc được
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `db.ts` đang ở `version: 1` (chưa có nhánh `oldVersion < 2` khi triển khai `attemptLog`/`weaknessProfile`/`fsrsReviewLog` từ `SPEC-BOT-LOI` & `SPEC-VONG-HOC`), và toàn bộ test suite hiện **chưa có bộ fixture migration** nạp snapshot schema cũ (`v1`/`v2`/`v3` + IDB v1 → v2) để tự động kiểm chứng tương thích ngược 100% trước khi phát hành.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **A** (`src/services/db.ts`, `src/services/securityGuard.ts`, `src/services/schemaMigration.test.ts` *(mới)*).
  - **Hướng sửa:** Tạo bộ fixture JSON của `backup_v1`, `backup_v2`, `backup_v3` và DB IndexedDB v1; viết `schemaMigration.test.ts` kiểm tra mọi bản cũ mở/nhập/nâng cấp không lỗi, không mất thẻ FSRS/XP/cài đặt.
  - **Nghiệm thu:** `schemaMigration.test.ts` xanh trong `npm test` (phủ tối thiểu 3 thế hệ schema backup + 1 ca upgrade IDB `oldVersion = 1 → 2`).

### YL-083 · Hai tab/hai cửa sổ mở cùng lúc ghi đè, tranh chấp nhau
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-077` (**ĐÃ ĐÓNG**): `src/services/storageGuard.ts:199-246` cài đặt `withExclusiveLock` kết hợp hàng đợi tuần tự trong tab và **Web Locks API (`navigator.locks.request`)** cho `PROGRESS_MUTATION_LOCK` và `CLOUD_SYNC_LOCK`, được phủ test trong `wave2Cluster1DataIntegrity.test.ts`.
- **Đề xuất cho Gaia:** Đóng `YL-083`.

### YL-084 · Quota localStorage/IndexedDB đầy vì dữ liệu phình — ghi mới thất bại im lặng
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã phủ vế `localStorage` qua `DT2-056` (**ĐÃ ĐÓNG**, `storageGuard.ts:153-180` verify read-back + bộ đếm lỗi + banner `AppShell.ts:261`) và trần cache audio 600 mục (`DT2-054` **ĐÃ ĐÓNG**), trần 80 lỗi (`mistakeBank.ts`), trần 300 `itemBetaMap` (`yubaoBrain.ts`). Tuy nhiên vế mở IndexedDB gặp `QuotaExceededError` rơi RAM im lặng (`DT2-049`), banner `LangShell.ts` (`YL-055`), và theo dõi `navigator.storage.estimate()` để xả cache media bảo vệ tiến độ (`DT2-019`/`YL-056`) vẫn đang `CHƯA LÀM`.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (gộp thẳng vào cụm `DT2-049` + `DT2-019` + `YL-056`).
  - **Hướng sửa:** Nối lỗi `openDB` sang `storageGuard`, gắn banner `data-shell-storage-warning` cho `LangShell.ts`, và gọi `estimate()` tự xả cache media khi dùng ≥ 80% quota.
  - **Nghiệm thu:** Giả lập `QuotaExceededError` ở cả `localStorage` và `IndexedDB` → 0 lần thất bại im lặng, banner cảnh báo xuất hiện trên mọi ngôn ngữ.

### YL-085 · Quên mật khẩu, không khôi phục được — mất tài khoản + tiến độ
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `src/services/authService.ts:1168` (`sendPasswordReset`) đã triển khai đầy đủ qua Firebase Auth và được nối UI `"Quên mật khẩu"` trong `src/components/AuthModal.ts`; ngoài ra hỗ trợ Google, SĐT SMS OTP và Xuất/Nhập JSON (`DT2-078`).
- **Đề xuất cho Gaia:** Đóng `YL-085`.

### YL-086 · Đăng nhập kẹt vòng lặp — thành công nhưng bị đá về màn hình đăng nhập
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `YL-010` (`2754d9c3`, `B | CHỜ NGHIỆM THU`) đã bỏ hoàn toàn tường đăng nhập chắn cửa vào — app mặc định chạy Guest Mode nên router không bao giờ đẩy người học ngược về màn đăng nhập; `src/services/authService.ts` dùng `signInWithPopup` (không dùng `signInWithRedirect`, loại trừ lỗi redirect loop của Safari ITP).
- **Đề xuất cho Gaia:** Nghiệm thu `YL-010` rồi đóng `YL-086`.

### YL-087 · Học khách lâu ngày rồi đăng ký — dữ liệu khách bị mất/gán nhầm
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `DT2-057` (**ĐÃ ĐÓNG**) & `DT2-075` (**ĐÃ ĐÓNG**) trong `src/services/authService.ts` (`getLocalOwnerUid` + `mergeFullBackups`): khi khách đăng nhập/đăng ký, hệ thống tự động gộp CRDT toàn bộ tiến độ khách với cloud của `uid` mới (0 mất dữ liệu) đồng thời chặn trộn nếu trước đó máy thuộc `uid` khác; đã kiểm thử trong `authService.test.ts` và `wave2Cluster1DataIntegrity.test.ts`.
- **Đề xuất cho Gaia:** Đóng `YL-087`.

### YL-088 · Một người nhiều tài khoản trùng lặp, không gộp được
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Đã có lối thoát an toàn qua **Xuất bản sao lưu JSON** ở tài khoản cũ → đăng nhập tài khoản mới → **Nhập bản sao lưu chế độ Gộp CRDT** (`DT2-078` **ĐÃ ĐÓNG** trong `authService.ts:importBackupSafely`) không mất dữ liệu và không hồi sinh tiền tệ.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất thấp–trung bình × tác động thấp vì đã có đường gộp thủ công qua file sao lưu CRDT; xây luồng gộp 2 `uid` Firebase tự động phía backend phức tạp và tiềm ẩn rủi ro chiếm tài khoản, không đáng làm ở giai đoạn này.

### YL-089 · Dùng chung tài khoản (anh em/bạn bè/phụ huynh) — hồ sơ lỗi và FSRS nhiễu chéo
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `DT2-006` `B | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `2636b645` (`DT2-006`, `src/services/parentProfileStore.ts`, `src/screens/ParentAreaScreen.ts`, `src/services/dt2006ParentArea.test.ts`) đã triển khai Khu vực phụ huynh với **nhiều hồ sơ con cô lập hoàn toàn** (FSRS, tiến độ, cài đặt riêng) + `DT2-075` (**ĐÃ ĐÓNG**) cô lập kho theo `uid`.
- **Đề xuất cho Gaia:** Nghiệm thu `DT2-006` rồi đóng `YL-089`.

### YL-090 · Đăng xuất nhầm/người khác đăng xuất hộ — tưởng mất hoặc mất thật dữ liệu khách
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `src/services/authService.ts:1183` (`signOutAccount`) giữ nguyên kho localStorage gắn `::u:${uid}` nhưng xoá sạch IndexedDB về Guest; trong khi `src/screens/ProfileScreen.ts` **không có hộp thoại xác nhận trước khi đăng xuất** (`hasSignOutConfirm: false`) và `signOutAccount` không gọi `syncCloudProgress()` trước khi `clearAllDbStores()` (nếu vừa học offline rồi bấm nhầm Đăng xuất, dữ liệu chưa kịp đẩy lên mây trong IndexedDB sẽ bị dọn!).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/screens/ProfileScreen.ts`, phối hợp **A** ở `src/services/authService.ts:signOutAccount`).
  - **Hướng sửa:** Thêm hộp xác nhận rõ ràng khi bấm Đăng xuất trên `ProfileScreen.ts`; trong `signOutAccount()`, thử `await syncCloudProgress()` (timeout 4s) trước khi `clearAllDbStores()` — nếu còn dữ liệu chưa đồng bộ được do mất mạng, cảnh báo người dùng xác nhận lần 2 hoặc gợi ý tải file sao lưu JSON trước.
  - **Nghiệm thu:** Test DOM bấm nút Đăng xuất phải hiện hộp xác nhận; test `signOutAccount` gọi sync trước khi xoá IDB và giữ nguyên dữ liệu nếu người dùng huỷ khi mất mạng.

### YL-091 · Tài khoản bị người khác đăng nhập (mật khẩu yếu/dùng chung/lộ qua máy chung)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `src/components/AuthModal.ts` chưa kiểm tra độ mạnh/độ dài tối thiểu mật khẩu phía client (`minPwdLenMatch: []`, để mặc Firebase chấp nhận mật khẩu yếu 6 ký tự như `123456`), và chưa có nhắc đăng xuất khi dùng máy công cộng.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/components/AuthModal.ts`).
  - **Hướng sửa:** Khi đăng ký bằng Email, bắt buộc mật khẩu `>= 8` ký tự gồm ít nhất 1 chữ cái + 1 chữ số và chặn danh sách top mật khẩu yếu (`12345678`, `password`, `qwerty123`...); hiển thị dòng lưu ý nhỏ khuyến nghị dùng Google/OTP hoặc đăng xuất sau khi học trên máy dùng chung.
  - **Nghiệm thu:** Test đơn vị validator mật khẩu chặn mật khẩu `< 8` ký tự / toàn số / nằm trong danh sách yếu và chấp nhận mật khẩu đạt chuẩn.

### YL-092 · Phiên đăng nhập hết hạn giữa buổi thi thử/bài dài
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Toàn bộ luồng học, ôn tập và thi thử (`src/screens/MockTestScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`) lưu kết quả **100% cục bộ vào IndexedDB/localStorage**, hoàn toàn không kiểm tra hay yêu cầu token Firebase Auth đang sống; đồng bộ đám mây chạy nền tách biệt sau khi đã lưu cục bộ.
- **Đề xuất cho Gaia:** Đóng `YL-092`.

### YL-093 · Đổi số điện thoại/mất email — mất kênh khôi phục duy nhất
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** App hỗ trợ 3 kênh đăng nhập (Google, SĐT OTP, Email) + Xuất/Nhập bản sao lưu JSON độc lập (`DT2-078` **ĐÃ ĐÓNG**); chưa triển khai liên kết đa phương thức trên cùng 1 `uid` (`linkWithPopup`/`linkWithPhoneNumber` = `false`).
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất thấp × tác động trung bình (cứu được bằng file sao lưu JSON); luồng liên kết đa định danh Firebase đòi hỏi UX re-auth phức tạp, chưa ưu tiên ở giai đoạn hiện tại.

### YL-094 · Trẻ tự đăng ký sai thông tin (tuổi/email/cấp độ), không sửa được
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang cụm `DT2-001/006/011` `B | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** `DT2-001` (`57ee513e`), `DT2-006` (`2636b645`), `DT2-011` (`bbb997a5`): `ProfileScreen.ts` & `ParentAreaScreen.ts` cho phép phụ huynh (qua cổng xác minh người lớn) sửa nhóm tuổi (`ageBand`), đổi cấp độ/track và quản lý hồ sơ con bất cứ lúc nào.
- **Đề xuất cho Gaia:** Nghiệm thu cụm `DT2-001/006/011` rồi đóng `YL-094`.

### YL-095 · Đăng nhập qua Google/Apple bị mất phía nhà cung cấp
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** App không tích hợp Apple Sign-In (`hasAppleAuth: false`), chỉ dùng Google/SĐT/Email và có sẵn nút Xuất/Nhập bản sao lưu JSON độc lập (`DT2-078` **ĐÃ ĐÓNG**).
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Sự cố khoá/xoá tài khoản Google nằm ngoài tầm kiểm soát của app, xác suất rất thấp × đã có đường sao lưu JSON rời độc lập với Google.

### YL-096 · Xoá tài khoản nhầm/phụ huynh yêu cầu xoá — xoá cứng không hoàn tác hoặc xoá sót nơi
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `ForParentsScreen.ts:131-139` (`DT2-011`) đã gắn Cổng phụ huynh (chống trẻ bấm nhầm!) gọi `resetAllProgressAndCloud()` (`DT2-076` **ĐÃ ĐÓNG** — xoá cục bộ + cloud `backup_v3` + đặt tombstone chống hồi sinh). **Tuy nhiên `src/services/authService.ts` CHƯA gọi `deleteUser()` của Firebase Auth (`hasDeleteUser: false`)**, nên khi phụ huynh yêu cầu xoá tài khoản, dữ liệu học bị xoá nhưng bản ghi định danh Email/SĐT trên Firebase Auth vẫn còn sót!
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **A** (`src/services/authService.ts`) phối hợp **B** (`src/screens/ForParentsScreen.ts`, `src/screens/ProfileScreen.ts`).
  - **Hướng sửa:** Thêm `deleteAccountCompletely()` trong `authService.ts`: (1) chạy `resetAllProgressAndCloud()`, (2) gọi `deleteUser(auth.currentUser)` (nếu Firebase trả `auth/requires-recent-login`, hướng dẫn rõ đăng nhập lại để hoàn tất xoá tài khoản, không im lặng bỏ qua!), (3) dọn sạch toàn bộ khóa scoped `::u:${uid}` trên `localStorage`. Nối vào màn `ForParentsScreen.ts` (sau Cổng phụ huynh) và `ProfileScreen.ts` (kèm nhắc xuất JSON trước nếu muốn giữ kỷ niệm).
  - **Nghiệm thu:** Test mock `deleteUser` xác nhận cả 3 lớp (localStorage scoped, IndexedDB, Firestore + Firebase Auth `deleteUser`) đều được xoá sạch; ca `requires-recent-login` trả thông báo rõ ràng.

### YL-097 · Chính đáp án đúng trong dữ liệu sai chính tả/ngữ pháp (các ca ngoài YL-022..026)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Các ca sai thực tế đã được kiểm chứng toàn lượng ở Đợt 2 và đang mở trên bảng chờ Tab C sửa: `DT2-017` (4 IPA EN sai), `DT2-024` (12 pinyin ZH sai), `DT2-030` (23 phồn thể lẫn), `DT2-031` (10 cách đọc câu JA sai), `DT2-037` (19 nhóm gloss), `DT2-041` (4 lỗi dịch VI ZH).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (thi công theo đúng 6 mã `DT2-017/024/030/031/037/041` đã khoanh vùng chi tiết trong `SO-LOI-DOT-2.md` và cắm cổng kiểm chống tái phát vào `scripts/content-qa-gates.mjs`).
  - **Nghiệm thu:** Khi 6 mã `DT2-017/024/030/031/037/041` đóng đạt và cổng kiểm chạy trong `npm run qa:content` trả 0 lỗi, đóng luôn `YL-097`.

### YL-098 · Rò rỉ đáp án theo vị trí + học thuộc vị trí đáp án
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Toàn bộ phương án trắc nghiệm được xáo trộn bằng `shuffleWithSeed` (`src/services/duoSessionGenerator.ts` 17 điểm, `src/services/langCourseEngine.ts` 7 điểm), với seed sinh động theo phiên (`Date.now()` / `Math.random()` trong cả `DuoLessonScreen.ts` và `LangLessonScreen.ts`) nên đáp án đúng không bao giờ cố định theo vị trí A/B/C/D.
- **Đề xuất cho Gaia:** Chạy kiểm nhanh phân bố vị trí A/B/C/D qua 100 seed mô phỏng (mỗi vị trí ~20–30%) rồi đóng `YL-098`.

### YL-099 · Học tủ theo pattern của bộ sinh bài (gaming the generator)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã phủ phần chống bấm bừa đoán mò bằng `YL-125` (`e683e7d9`, `A | CHỜ NGHIỆM THU`) và lọc nhiễu hợp lý bằng `YL-001/002/004` (**ĐÃ ĐÓNG**). Tuy nhiên vẫn còn 3 điểm mở tạo khuôn mẫu học tủ: (1) kho ví dụ EN bị 8 khung chiếm 62% (`DT2-036`) và JA bị 1 khung chiếm 49,9% (`DT2-043`), (2) 3 kênh rò độ dễ đoán của đáp án nhiễu (`YL-027` chưa làm), và (3) chưa có bài tự tạo câu `YL-153`.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (`DT2-036`, `DT2-043`) phối hợp **A** (`YL-027` cân bằng độ dài/POS đáp án nhiễu + `YL-153` free production đã đặc tả ở `SPEC-VONG-HOC.md`).
  - **Nghiệm thu:** Đóng khi `DT2-036`, `DT2-043`, `YL-027`, và `YL-125` đạt nghiệm thu.

---

# ĐỢT 4 — `YL-100 → YL-120` (21 mã)

- **Snapshot đối chiếu Đợt 4:** `main` tại commit `1b20fabd` (09/12/2026; đã gồm Gaia lượt 6 `1f3e1a61`, Khối A `e683e7d9`, Khối K `3e73de13` / `2f0dffd0` / `6f36d057` / `dfc18a95`, Mục 26 `BAO-CAO-TONG-HOP.md` đo hiệu năng thật).

## Bảng tóm tắt nhanh Đợt 4

| Mã | Nhóm | Tab chủ đề xuất | Liên thông / bằng chứng phủ | Đề xuất cho Gaia |
|---|---|---|---|---|
| `YL-100` | **(c) PHẢI SỬA** | **B** *(phối hợp C)* | `DT2-073` đã đổi nhãn Score; `MockTestScreen.ts` & `ProfileScreen.ts` còn gắn nhãn chứng chỉ | Giao B gỡ nhãn chứng chỉ giả + thêm disclaimer nội bộ |
| `YL-101` | **(c) PHẢI SỬA** | **C** | Rò rỉ câu ví dụ `YL-015/017/018` + `DT2-044` tạo nhảy vọt độ khó S1→S4 | Giao C gộp qua cụm `YL-015/017/018` & `DT2-044` |
| `YL-102` | **(a) ĐÃ PHỦ** | *(đang A · CHỜ NGHIỆM THU)* | Commit `e683e7d9` (Tab A: delayed retention check) + mở rộng 14 ngày ở `YL-154(b)` | Nghiệm thu `e683e7d9` rồi đóng `YL-102` |
| `YL-103` | **(c) PHẢI SỬA** | **C** | `GrammarSpotlight` thiếu 19 chuyên đề cốt lõi & điều kiện cấm/phạm vi áp dụng | Gộp thi công vào `YL-152` (`SPEC-BACKFILL.md`) |
| `YL-104` | **(c) PHẢI SỬA** | **C** | Đã đo thật: `DT2-036` (EN 62% khung lặp), `DT2-043` (JA 49,9% 1 khung), `DT2-038/041`, `YL-019` | Giao C xử lý qua cụm `DT2-036/043/038/041` |
| `YL-105` | **(c) PHẢI SỬA** | **C** *(phối hợp A)* | `YL-024`, `YL-026`, `DT2-037`, `DT2-042` + `YL-151` (`usageNoteVi` mới 17%) | Gộp qua `YL-024/026`, `DT2-037/042`, `YL-151` |
| `YL-106` | **(b) CHẤP NHẬN RỦI RO** | — | Mục 26 đánh giá `PERF-01` quá lo xa; `SPEC-THANH-DIEU` đã chặn rò RAM (< 2 MB/câu) | Trình user duyệt đóng dạng chấp nhận rủi ro |
| `YL-107` | **(d) HẾT Ý NGHĨA** | — | Mục 26 bác `PERF-02`: 0 prefetch, 0 precache audio, 1 bài chỉ tải ~67–218 KB | Đóng dạng hết ý nghĩa |
| `YL-108` | **(a) ĐÃ PHỦ** | — | Lưu 100% local + `DT2-068` **ĐÃ ĐÓNG** + `YL-119` (`6f36d057`, SW fallback & outage banner) | Nghiệm thu `YL-119` rồi đóng `YL-108` *(đóng app nối `YL-057/078`)* |
| `YL-109` | **(b) CHẤP NHẬN RỦI RO** | — | Mục 26 bác `PERF-05` quá lo xa: phát MP3 phần cứng (~0% CPU); YIN chạy ~20ms/câu khi bật | Trình user duyệt đóng dạng chấp nhận rủi ro |
| `YL-110` | **(c) PHẢI SỬA** | **B** | `app.css` thiếu `@media (max-width: 480px)` kiểm soát chữ Hán/Kana + Pinyin trên iPhone SE | Giao B bổ sung responsive CSS cho màn nhỏ 375px |
| `YL-111` | **(c) PHẢI SỬA** | **C** | Đã đo thật ở Mục 26: thiếu 35 glyph ZH + 39 glyph JA — trùng 1–1 với `DT2-020` | Gộp 1–1 với `DT2-020` |
| `YL-112` | **(d) HẾT Ý NGHĨA** | — | Mục 26 bác `PERF-08`: 100% font tự host `@fontsource`, 0 Google Fonts, CSP `font-src 'self'` | Đóng dạng hết ý nghĩa |
| `YL-113` | **(c) PHẢI SỬA** | **B** | `app.css` chưa có `@media (prefers-reduced-motion: reduce)` & `confetti` chưa tôn trọng cờ này | Giao B thêm `prefers-reduced-motion` (nối `YL-130`) |
| `YL-114` | **(d) HẾT Ý NGHĨA** | — | Mục 26 bác `PERF-10`: SW không precache audio/strokes; first paint chỉ 0,12–0,20 MB | Đóng dạng hết ý nghĩa *(cache tăng dần ở `DT2-019`)* |
| `YL-115` | **(a) ĐÃ PHỦ** | — | Mục 26 bác `PERF-11`: dùng 1 `AudioContext` chia sẻ + `OscillatorNode` (0 rò buffer); `interrupted` ở `YL-064` | Đóng `YL-115` |
| `YL-116` | **(d) HẾT Ý NGHĨA** | — | Mục 26 bác `PERF-12`: 100% kho là MP3 24kHz/48kbps (phủ rộng nhất) + WAV 16-bit cho bản thu | Đóng dạng hết ý nghĩa |
| `YL-117` | **(a) ĐÃ PHỦ** | *(đã K · ĐÃ ĐÓNG)* | `3e73de13` (`verify-regression-gate.mjs`) — đã **ĐÃ ĐÓNG** bởi Gaia tại `1f3e1a61` | Đã đóng *(nhắc dọn conflict marker dòng 138–152 trên bảng)* |
| `YL-118` | **(a) ĐÃ PHỦ** | *(đã K · ĐÃ ĐÓNG)* | `2f0dffd0` (atomic `release-manifest.json`) — đã **ĐÃ ĐÓNG** bởi Gaia tại `1f3e1a61` | Đã đóng |
| `YL-119` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `6f36d057` (SW 5xx/offline fallback, outage banner, `docs/ops/CDN-FAILOVER-PROPOSAL.md`) | Nghiệm thu `6f36d057` & trình user chốt failover rồi đóng `YL-119` |
| `YL-120` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `dfc18a95` (giám sát hết hạn tên miền < 60 ngày trong `monitor-live.yml` 6h/lần) | Nghiệm thu `dfc18a95` + nhắc bật auto-renew rồi đóng `YL-120` |

---

## Chi tiết từng mã Đợt 4

### YL-100 · Bài thi thử lệch chuẩn kỳ thi thật (HSK/JLPT/CEFR)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `src/screens/MockTestScreen.ts` (504 dòng) lấy câu trực tiếp từ kho bài học của app (phủ HSK ~54% ở `YL-031`, EN/JA không khoá CEFR/JLPT ở `YL-032`), chưa tách vật liệu chưa luyện; `ProfileScreen.ts:164, 170, 176` vẫn hiển thị badge `"✓ Đạt Chứng nhận HSK/CEFR/JLPT"`.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`MockTestScreen.ts`, `ProfileScreen.ts`, ghép `YL-042`) phối hợp **C** (theo chốt `D-09`/`D-10` ở `YL-031`/`YL-032`).
  - **Hướng sửa:** Gắn nhãn trung thực trên `MockTestScreen.ts`: *"Bài kiểm tra năng lực nội bộ theo chương trình Yubao (không thay thế kỳ thi khảo thí chuẩn hoá HSK/JLPT/CEFR)"*; gỡ badge chứng chỉ giả trên `ProfileScreen.ts`; ưu tiên rút câu từ tập từ đã học nhưng đổi câu ngữ cảnh chưa gặp trực tiếp.
  - **Nghiệm thu:** DOM `MockTestScreen` & `ProfileScreen` có 0 tuyên bố đạt chứng chỉ khảo thí HSK/JLPT/CEFR; ghi rõ phạm vi kiểm tra nội bộ.

### YL-101 · Độ khó nhảy vọt giữa các stage — vách dựng đứng trong lộ trình
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `YL-001`/`YL-002` đã khoá rò rỉ đáp án nhiễu, nhưng câu ví dụ ZH vẫn rò 30,4% từ stage sau (`YL-015`/`YL-017`), câu EN chứa 43–51% token ngoài từ điển (`YL-018`), và 27 từ ZH còn sentinel tần suất 1.000.000 (`DT2-044`), gây bậc nhảy độ khó thật giữa S1 → S2 → S3.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (gộp cùng cụm `YL-015`/`YL-017`/`YL-018`/`DT2-044`).
  - **Hướng sửa:** Đưa hư từ cơ bản về Stage 1, sửa sạch câu ví dụ vượt trình theo ratchet `YL-021` về 0, và thêm metric kiểm độ dài câu trung vị tăng mượt S1→S4 vào `qa:content`.
  - **Nghiệm thu:** `npm run qa:content:strict` đạt 0 câu rò rỉ stage sau; độ dài câu trung vị tăng đơn điệu S1 ≤ S2 ≤ S3 ≤ S4.

### YL-102 · Không có kiểm tra trì hoãn — tưởng đã thuộc vì mới ôn xong
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `A | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `e683e7d9` (Khối A) đã triển khai delayed retention check trong cùng cụm `YL-013/033/034/041/102/125` (mở rộng lịch 14 ngày + tách hiển thị trên Profile đã đặc tả tiếp ở `YL-154(b)` trong `SPEC-VONG-HOC.md`).
- **Đề xuất cho Gaia:** Nghiệm thu commit `e683e7d9` rồi đóng `YL-102`.

### YL-103 · Dạy ngữ pháp sai phạm vi áp dụng — đúng mẫu câu, sai điều kiện dùng
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã đo toàn kho ở `SPEC-BACKFILL.md` (`YL-152`): ZH mới có 29/117 bài gắn `grammarSpotlight`, nhiều mục là khung từ vựng đội lốt và thiếu hẳn 12 chuyên đề xương sống ZH + 4 EN + 3 JA kèm điều kiện áp dụng/trường hợp cấm.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (gộp hoàn toàn vào đặc tả `YL-152` trong `docs/audit/SPEC-BACKFILL.md`).
  - **Nghiệm thu:** Đạt đủ tiêu chí `YL-152` (100% topic có spotlight ≤ 120 từ kèm `vsVietnameseVi` + `commonMistakeVi` nêu rõ điều kiện cấm; đủ 19 chuyên đề bổ sung).

### YL-104 · Câu mẫu/collocation không tự nhiên do dịch máy, ghép từ theo từ điển
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đợt 2 đã đo định lượng trực tiếp: `DT2-036` (EN bị 8 khung khuôn mẫu chiếm 62% token), `DT2-043` (JA bị 1 khung duy nhất chiếm 49,9%), `DT2-038` (7 câu khuôn viết thường tên ngày), `DT2-041` (4 lỗi dịch VI ZH), `YL-019` (JA tiêm từ N3).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (thi công tập trung qua `DT2-036`, `DT2-043`, `DT2-038`, `DT2-041`, `YL-019` + cắm cổng đo độ đa dạng khung câu vào `qa:content`).
  - **Nghiệm thu:** Không có khung câu đơn lẻ nào chiếm > 15% kho ví dụ EN/JA; 0 lỗi dịch ở `DT2-041`.

### YL-105 · Không dạy phân biệt từ gần nghĩa — người học dùng lẫn từ đồng/trường nghĩa
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã xác nhận lỗi thật ở `YL-024` (`脚`/`腿`), `YL-026` (ZH 41% nguy cơ sense-overlap), `DT2-037` (19 nhóm headword gloss mâu thuẫn), `DT2-042` (16 cặp EN trùng khái niệm), và `YL-151` (`usageNoteVi` mới phủ 17% kho lõi ZH).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (sửa gloss/phân biệt nghĩa ở `YL-024`, `DT2-037`, `DT2-042`, `YL-151`) phối hợp **A** (lọc sense-overlap khi chọn nhiễu ở `YL-026`).
  - **Nghiệm thu:** Đạt đồng thời tiêu chí của `YL-024`, `YL-026`, `DT2-037`, `DT2-042` và `YL-151` (≥ 95% `usageNoteVi`).

### YL-106 · Tab bị iOS Safari giết giữa buổi khi phát audio kèm phân tích F0 (jetsam)
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Mục 26 `BAO-CAO-TONG-HOP.md` đánh giá `PERF-01` **quá lo xa**: app hiện chưa chạy F0 trên client; khi mở `YL-143`, đặc tả `SPEC-THANH-DIEU.md` đã khoá mức RAM < 2 MB/câu (downsample 16 kHz, trích contour mẫu offline 1 lần, huỷ `Float32Array` + `revokeObjectURL` ngay khi chuyển câu) và nếu iOS vẫn jetsam bất thường thì `sessionDraft.ts` (`YL-057`/`YL-059`) khôi phục đúng câu đang học.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất rất thấp × tác động nhẹ sau khi có giải phóng bộ nhớ theo câu và lưu nháp phiên.

### YL-107 · Tải kho audio lớn làm nghẽn mạng 3G/4G, tốn cước người học
- **Phân loại:** **(d) HẾT Ý NGHĨA**
- **Tiền đề đã chết:** Đo hiệu năng thật (Mục 26 `BAO-CAO-TONG-HOP.md`, `performance-measurement.md`) đã bác hoàn toàn `PERF-02`: hàm `preload()` là dead code (0 nơi gọi), Service Worker không precache kho audio, và 1 bài học thật chỉ tải **~200–218 KB (ZH)** hoặc **~67–68 KB (EN/JA)** theo yêu cầu từng câu.

### YL-108 · Mạng rớt giữa buổi làm phiên dở dang, đáp án/điểm không được ghi
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Mọi đáp án & điểm của app được ghi 100% cục bộ không cần mạng (`DT2-068` **ĐÃ ĐÓNG** cho lưu từng thẻ FSRS); khi mạng rớt giữa lúc tải tài sản, `YL-119` (`6f36d057`, `K | CHỜ NGHIỆM THU`) đã triển khai SW cache fallback + UI outage banner. *(Mặt đóng app/kill tab giữa buổi đã gom xử lý tại `YL-057`/`YL-059`/`YL-078`.)*
- **Đề xuất cho Gaia:** Nghiệm thu `YL-119` rồi đóng `YL-108`.

### YL-109 · Xử lý âm thanh liên tục làm máy nóng, tụt pin, bị bóp hiệu năng
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Mục 26 `BAO-CAO-TONG-HOP.md` đánh giá `PERF-05` **quá lo xa**: phát MP3 dùng giải mã phần cứng `<audio>` gần như 0% CPU; khi bật `YL-143`, YIN chỉ chạy 1 lần (~20ms) sau khi dừng thu trên đoạn ≤ 6s ở 16 kHz, không có vòng lặp DSP chạy liên tục.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất rất thấp × tác động rất thấp, không cần tối ưu thêm trước khi đo trên máy thật ở `YL-143`.

### YL-110 · Màn hình nhỏ: chữ Hán/kana và phiên âm chen chúc, khó đọc, bấm nhầm
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Kiểm `src/styles/app.css`: **chưa có breakpoint `@media (max-width: 480px)`** chuyên kiểm soát bố cục màn hình nhỏ (`hasMediaSmall: false`); riêng band 4–6 đã có vùng chạm ≥ 76px ở `DT2-002`, nhưng người lớn/12+ trên điện thoại 375px vẫn có nguy cơ chen chúc dòng Pinyin/Kana trong các câu dài.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/styles/app.css`).
  - **Hướng sửa:** Thêm khối `@media (max-width: 480px)` bảo đảm mọi nút chọn đáp án có `min-height: 44px`, chữ Hán/Kana tối thiểu `18px`, Pinyin/Furigana tối thiểu `12.5px` với `line-height >= 1.45` và `gap >= 8px`, chống tràn ngang (`overflow-x: hidden`).
  - **Nghiệm thu:** Test CSS/DOM kiểm sự tồn tại của quy tắc responsive `max-width: 480px` + kiểm tra trực quan viewport `375×667` trên `DuoLessonScreen`, `LangLessonScreen`, `RadioScreen` không vỡ/chồng chữ.

### YL-111 · Font thiếu glyph: chữ Hán hiếm/kanji hiện ô vuông hoặc glyph ngôn ngữ khác
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Mục 26 `BAO-CAO-TONG-HOP.md` đã đo thật: thiếu 35/1.453 ký tự ZH (bộ thủ) + 39/1.232 ký tự JA (shinjitai thật) và thiếu font Nhật — **trùng 1–1 với `DT2-020` (`C | CHƯA LÀM`)**.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **C** (gộp 1–1 vào `DT2-020`: subset font CJK SC + bổ sung font JP subset phủ 100% ký tự của corpus + gắn `lang="zh-Hans"` / `lang="ja"` đúng ngữ cảnh).
  - **Nghiệm thu:** Quét bảng `cmap` của font đóng gói so với toàn bộ ký tự CJK/Kana trong `content/` và `src/data/`: **0 ký tự thiếu glyph**.

### YL-112 · Không tải được Google Fonts (mạng chặn/chậm/offline) làm vỡ giao diện
- **Phân loại:** **(d) HẾT Ý NGHĨA**
- **Tiền đề đã chết:** Kiểm trực tiếp `src/main.ts:1-12`, `index.html`, `public/_headers:8` và Mục 26 (`PERF-08`): ứng dụng **tự host 100% font qua `@fontsource`**, có **0 thẻ tải Google Fonts**, và CSP `font-src 'self' data:` chủ động chặn font bên ngoài.

### YL-113 · CPU yếu: animation/chuyển cảnh giật, mất tập trung
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Kiểm `src/styles/app.css`: **chưa có `@media (prefers-reduced-motion: reduce)`** (`hasPrefersReducedMotion: false`) và `canvas-confetti` vẫn chạy không kiểm cờ hệ điều hành.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/styles/app.css` + helper `safeConfetti()`, làm gọn cùng `YL-130`).
  - **Hướng sửa:** Thêm `@media (prefers-reduced-motion: reduce)` vô hiệu hoá animation/transition dài trong `app.css`; bọc `confetti()` kiểm `!window.matchMedia('(prefers-reduced-motion: reduce)').matches`.
  - **Nghiệm thu:** Test CSS kiểm có block `prefers-reduced-motion`; test helper `safeConfetti` không gọi `confetti` khi `prefers-reduced-motion: reduce` đang bật.

### YL-114 · Dung lượng cài PWA + precache lần đầu quá lớn — bỏ cài/cài thất bại
- **Phân loại:** **(d) HẾT Ý NGHĨA**
- **Tiền đề đã chết:** Đo hiệu năng thật Mục 26 (`PERF-10`) và kiểm `public/sw.js`: Service Worker **không precache audio hay strokes**; first paint chỉ 0,12–0,20 MB (cài PWA rất nhẹ). *(Nguy cơ cache phình dần trong quá trình học đã tách riêng sang `DT2-019` / `YL-056`.)*

### YL-115 · AudioContext treo theo chính sách autoplay + rò rỉ buffer sau nhiều câu
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** `src/services/audioPlayer.ts:9, 104-185` và đính chính `PERF-11` Mục 26: chỉ dùng 1 `AudioContext` chia sẻ cho 5 tiếng SFX bằng `OscillatorNode` (tự huỷ sau 75–260ms, **0 giữ AudioBuffer**, không rò rỉ bộ nhớ sau nhiều câu). Vế xử lý `interrupted` + lỗi autoplay ở `<audio>` đã khoanh gọn tại `YL-064`.
- **Đề xuất cho Gaia:** Đóng `YL-115`.

### YL-116 · Codec/phần cứng giải mã không đồng nhất: máy cũ không phát được định dạng đã chọn
- **Phân loại:** **(d) HẾT Ý NGHĨA**
- **Tiền đề đã chết:** Đính chính `PERF-12` Mục 26 và `scripts/audio-qa-gate.mjs:351-358`: 100% kho audio là **MP3 mono 24 kHz / 48 kbps** (định dạng có độ phủ phần cứng rộng nhất trên mọi thiết bị) và bản thu dùng **WAV 16-bit PCM** (`recorder.ts:144`).

### YL-117 · Sửa lỗi này sinh lỗi kia — không có test giữ lỗi (regression)
- **Phân loại:** **(a) ĐÃ PHỦ** *(đã **ĐÃ ĐÓNG** bởi Gaia tại `1f3e1a61`)*
- **Bằng chứng thật trong code:** Commit `3e73de13` (Khối K: `scripts/verify-regression-gate.mjs`, `npm run qa:regression` cắm CI `deploy-pages.yml`). *(Lưu ý: `BANG-TRANG-THAI.md` dòng 138–152 đang sót dấu conflict merge từ lượt kéo trước — nhờ Gaia dọn giữ bản `ĐÃ ĐÓNG`.)*

### YL-118 · Nội dung đẩy từng phần làm app nửa cũ nửa mới (audio mới chạy trên code cũ)
- **Phân loại:** **(a) ĐÃ PHỦ** *(đã **ĐÃ ĐÓNG** bởi Gaia tại `1f3e1a61`)*
- **Bằng chứng thật trong code:** Commit `2f0dffd0` (Khối K: `release-manifest.json` nguyên tử, SW no-stale-cache, version-locked `contentVault`).

### YL-119 · GitHub Pages/CDN sập hoặc chạm giới hạn — không có nhà dự phòng
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `K | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `6f36d057` (Khối K) đã triển khai SW offline/5xx cache fallback, UI outage banner, test resilience và văn bản đề xuất nhà dự phòng `docs/ops/CDN-FAILOVER-PROPOSAL.md`.
- **Đề xuất cho Gaia:** Nghiệm thu `6f36d057` và trình user chọn phương án failover trong `CDN-FAILOVER-PROPOSAL.md` rồi đóng `YL-119`.

### YL-120 · Tên miền `yubao.online` hết hạn 30/11/2027 — mất miền là mất toàn bộ người học
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `K | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `dfc18a95` (Khối K) đã tích hợp giám sát hạn tên miền (< 60 ngày báo đỏ) định kỳ 6 giờ/lần trong `.github/workflows/monitor-live.yml`.
- **Đề xuất cho Gaia:** Nghiệm thu `dfc18a95` (kèm nhắc user bật auto-renew tại nhà đăng ký miền) rồi đóng `YL-120`.

---

# ĐỢT 5 — `YL-121 → YL-141` (21 mã)

- **Snapshot đối chiếu Đợt 5:** `main` tại commit `a60369a2` (09/12/2026; đã gồm Khối K `dfc18a95` / `6b7115ce` / `d884367b` / `a87fd476` / `3328f4ab`, Khối A `e683e7d9`, Tab B `24ed9342` / `00d183f0` / `fa73f598` / `25feae98` / `2636b645` / `bbb997a5`).

## Bảng tóm tắt nhanh Đợt 5

| Mã | Nhóm | Tab chủ đề xuất | Liên thông / bằng chứng phủ | Đề xuất cho Gaia |
|---|---|---|---|---|
| `YL-121` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `dfc18a95` (giám sát hạn chứng chỉ HTTPS/TLS < 60 ngày mỗi 6h trong `monitor-live.yml`) | Nghiệm thu `dfc18a95` rồi đóng `YL-121` |
| `YL-122` | **(a) ĐÃ PHỦ** | *(đã K · ĐÃ ĐÓNG)* | `6b7115ce` (`release-rollback.mjs`, `rollback-pages.yml`, `ROLLBACK-RUNBOOK.md`) — đã **ĐÃ ĐÓNG** | Đã đóng tại `1f3e1a61` |
| `YL-123` | **(b) CHẤP NHẬN RỦI RO** | — | CI/CD & rollback đã tự động hoá 100%; bus factor = 1 là đặc thù dự án cá nhân 0 đồng | Trình user duyệt chấp nhận rủi ro |
| `YL-124` | **(b) CHẤP NHẬN RỦI RO** | — | 17.820 MP3 đóng gói tĩnh 100% trong repo (`70f3d162`), runtime không gọi API TTS ngoài | Trình user duyệt chấp nhận rủi ro |
| `YL-125` | **(a) ĐÃ PHỦ** | *(đang A · CHỜ NGHIỆM THU)* | `e683e7d9` (Khối A: chống bấm bừa đoán mò `anti-guessing`) | Nghiệm thu `e683e7d9` rồi đóng `YL-125` |
| `YL-126` | **(b) CHẤP NHẬN RỦI RO** | — | Thi thử là tự đánh giá nội bộ (`DT2-073` ĐÃ ĐÓNG), không cấp chứng chỉ khảo thí thật | Trình user duyệt chấp nhận rủi ro |
| `YL-127` | **(c) PHẢI SỬA** | **B** | Phủ 1 phần `DT2-006/011/073`; còn badge chứng chỉ ở `ProfileScreen.ts` & tách 3 lớp báo cáo | Giao B gộp cùng `YL-042` trên `ParentAreaScreen`/`ProfileScreen` |
| `YL-128` | **(a) ĐÃ PHỦ** | — | `DT2-003` (giới hạn phiên mềm) + `DT2-005` (bỏ BXH giả) + `DT2-001` + `YL-041` + 0 Web Push | Nghiệm thu `DT2-003/005` & `YL-041` rồi đóng `YL-128` *(gỡ Tim ở `YL-011`)* |
| `YL-129` | **(a) ĐÃ PHỦ** | *(đang DT2-004 · CHỜ NGHIỆM THU)* | `24ed9342` (`DT2-004`, `ageContentGate.ts` chặn nội dung người lớn theo band tuổi) | Nghiệm thu `DT2-004` rồi đóng đồng thời `YL-129` |
| `YL-130` | **(c) PHẢI SỬA** | **B** | `app.css` thiếu `:focus-visible`, thiếu tuỳ chọn cỡ chữ lớn & chế độ hỗ trợ nghe kém | Giao B thêm `:focus-visible`, cỡ chữ lớn & chế độ không âm thanh |
| `YL-131` | **(b) CHẤP NHẬN RỦI RO** | — | Hồ sơ lỗi miễn nhiễm nhiễu đơn buổi (`DT2-079`/`YL-145`: ≥ 2 buổi); IRT tự phục hồi | Trình user duyệt chấp nhận rủi ro |
| `YL-132` | **(c) PHẢI SỬA** | **A** *(phối hợp B)* | Phủ chống lộ đáp án ở `YL-005` **ĐÃ ĐÓNG**; còn phần tự tạo câu `YL-153` + vòng nghe `YL-154` | Giao A+B thi công theo `SPEC-VONG-HOC.md` (`YL-153`/`YL-154`) |
| `YL-133` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `db.ts` bọc **Web Crypto AES-256-GCM** (`extractable: false` tại `yubao-keystore-v1`) cho IndexedDB `settings`/`progress` + `storageGuard.ts` bọc đồng bộ `ybsec1:` cho `localStorage` nhạy cảm (0 khoá plaintext cạnh dữ liệu) + di trú 0 mất dữ liệu | Nghiệm thu bản nối thật vào `db.ts` + test đọc thô rồi đóng `YL-133` |
| `YL-134` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `a87fd476` (chuyển Firebase config sang env lúc build + CI secret scanner) | Nghiệm thu `a87fd476` + nhắc user rotate key cũ trên Console rồi đóng `YL-134` |
| `YL-135` | **(c) PHẢI SỬA** | **B** | Phủ lớn bởi `DT2-007` (`fa73f598`) & `DT2-011`; còn chốt văn bản vòng đời `D-13` + auto-revoke PCM | Giao B hoàn tất trên `ForParentsScreen.ts` & `recorder.ts` (`YL-012`) |
| `YL-136` | **(a) ĐÃ PHỦ** | *(đang K · CHỜ NGHIỆM THU)* | `3328f4ab` (cổng sanitize XSS thống nhất + CI static XSS gate + attack payload tests) | Nghiệm thu `3328f4ab` rồi đóng `YL-136` |
| `YL-137` | **(c) PHẢI SỬA** | **K** *(phối hợp A)* | Hiện chưa có tầng tổng hợp ẩn danh; khoá cứng ngưỡng `≥ 10 người` khi xây `YL-146` (`SPEC-BOT-LOI`) | Gộp ràng buộc cứng vào `YL-146` |
| `YL-138` | **(a) ĐÃ PHỦ** | — | 100% font tự host, 0 analytics/ads bên thứ ba, CSP chặt, Web Speech trẻ tắt mặc định (`DT2-007`) | Nghiệm thu `DT2-007` rồi đóng `YL-138` |
| `YL-139` | **(b) CHẤP NHẬN RỦI RO** | — | Văn bản chia sẻ `ProfileScreen.ts:298` không chứa email/SĐT/`uid`/ngày sinh; không chặn được OS screenshot | Trình user duyệt chấp nhận rủi ro |
| `YL-140` | **(c) PHẢI SỬA** | **B** *(phối hợp A)* | Kỹ thuật trẻ em gần đủ (`DT2-001/004/005/006/007/011`); còn `#/privacy` công khai + `deleteUser` (`YL-096`) + `DT2-012` | Giao B dựng `#/privacy`, A làm `YL-096`; trình user duyệt phạm vi thị trường |
| `YL-141` | **(c) PHẢI SỬA** | **B** *(phối hợp A)* | Thị trường VN bắt buộc NĐ 13/2023/NĐ-CP: cần `#/privacy` tiếng Việt đủ mục + checkbox đồng ý không tick sẵn + `YL-096` | Giao B dựng `#/privacy` & checkbox ở `AuthModal.ts`; A làm `YL-096` |

---

## Chi tiết từng mã Đợt 5

### YL-121 · Chứng chỉ HTTPS hết hạn/gia hạn thất bại trên miền tuỳ chỉnh
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `K | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `dfc18a95` (Khối K) đã tích hợp kiểm tra hạn chứng chỉ HTTPS/TLS (< 60 ngày cảnh báo đỏ) định kỳ 6 giờ/lần trong `.github/workflows/monitor-live.yml` và `scripts/verify-live-deploy.mjs`.
- **Đề xuất cho Gaia:** Nghiệm thu `dfc18a95` rồi đóng `YL-121`.

### YL-122 · Không có đường lui khi bản mới gãy dữ liệu — rollback mù
- **Phân loại:** **(a) ĐÃ PHỦ** *(đã **ĐÃ ĐÓNG** bởi Gaia tại `1f3e1a61`)*
- **Bằng chứng thật trong code:** Commit `6b7115ce` (Khối K: `scripts/release-rollback.mjs`, `.github/workflows/rollback-pages.yml`, `docs/ops/ROLLBACK-RUNBOOK.md`, last-known-good snapshot).

### YL-123 · Một người duy nhất nắm quy trình phát hành — bus factor 1
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Toàn bộ quy trình kiểm định, build, deploy, giám sát 6h và rollback đã được tự động hoá bằng mã nguồn trong `.github/workflows/` (`deploy-pages.yml`, `monitor-live.yml`, `rollback-pages.yml`) kèm `docs/ops/ROLLBACK-RUNBOOK.md` và `docs/ops/CDN-FAILOVER-PROPOSAL.md`.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Dự án cá nhân ngân sách 0 đồng tất yếu có bus factor = 1 ở tầng nhân sự; rủi ro thao tác đã được giảm thiểu tối đa nhờ CI/CD tự động hoá hoàn toàn.

### YL-124 · Dịch vụ TTS/API bên thứ ba đổi điều khoản/ngừng free tier/chạm quota giữa đợt sinh
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Toàn bộ **17.820 file MP3** (`70f3d162`) đã được sinh xong và đóng gói tĩnh 100% trong repo (`public/audio/`), runtime ứng dụng **không gọi bất kỳ API TTS bên thứ ba nào**. Kênh Edge TTS (chốt ngày 09/12/2026) chỉ dùng ngoại tuyến khi bổ sung nội dung mới và `generate-lang-audio.mjs --plan` đã giữ sẵn kế hoạch dự phòng Google Neural2 / Azure F0.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất trung bình với Edge TTS ở đợt sinh mới × tác động cực thấp tới người dùng thật vì kho audio đã đóng gói tĩnh 100%.

### YL-125 · Bấm bừa đoán mò qua bài (gaming) khiến IRT tưởng người học đã giỏi
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `A | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `e683e7d9` (Khối A) đã triển khai cơ chế chống bấm bừa đoán mò (`anti-guessing`) bảo vệ cập nhật IRT trong cùng cụm `YL-013/033/034/041/102/125`.
- **Đề xuất cho Gaia:** Nghiệm thu `e683e7d9` rồi đóng `YL-125`.

### YL-126 · Gian lận thi thử — tra đáp án ngoài, dùng máy dịch/AI làm hộ
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Bài thi thử chỉ phục vụ tự đánh giá tiến độ nội bộ (`DT2-073` **ĐÃ ĐÓNG**, không cấp chứng chỉ khảo thí chính thức); mặt chống sửa tay điểm số đã được phủ bởi `DT2-072` (**ĐÃ ĐÓNG**).
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất trung bình × tác động rất thấp (tự tra đáp án chỉ thiệt người học, không làm sai lệch quyền lợi cộng đồng); cơ chế giám thị/khoá tab không phù hợp với ứng dụng tự học và gây khó chịu.

### YL-127 · Phụ huynh hiểu nhầm báo cáo tiến bộ của con
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã có bước tiến lớn ở `DT2-006` (`2636b645`, `ParentAreaScreen.ts`), `DT2-011` (**ĐÃ ĐÓNG**, `ForParentsScreen.ts`) và `DT2-073` (**ĐÃ ĐÓNG**, đổi `certLabel`). Tuy nhiên `ProfileScreen.ts:164, 170, 176` vẫn còn badge `"✓ Đạt Chứng nhận HSK/CEFR/JLPT"` và báo cáo phụ huynh cần tách bạch 3 lớp (*Đã học qua / Đã kiểm chứng / Can-do*) bằng lời giải thích đời thường.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/screens/ParentAreaScreen.ts`, `src/screens/ProfileScreen.ts` — gộp trực tiếp vào `YL-042`).
  - **Nghiệm thu:** Báo cáo phụ huynh hiển thị rõ 3 lớp độc lập kèm dòng chú thích *"Hoàn thành bài học là khối lượng đã luyện, không phải chứng chỉ thi HSK/JLPT/CEFR"*; 0 badge chứng chỉ giả.

### YL-128 · Học quá sức vì cơ chế thúc ép (thông báo, streak, bảng xếp hạng, mục tiêu ngày)
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** (1) 0 Web Push/Notification (`YL-062`); (2) `DT2-005` (`00d183f0`, `B | CHỜ NGHIỆM THU`) xoá sạch bảng xếp hạng giả + `DT2-001` ẩn hoàn toàn bảng xếp hạng với trẻ em; (3) `DT2-003` (`25feae98`, `B | CHỜ NGHIỆM THU`) áp giới hạn phiên mềm + màn nghỉ dịu dàng theo band tuổi (8/15/25/30 phút, 0 phạt); (4) `YL-041` (`e683e7d9`, `A | CHỜ NGHIỆM THU`) bổ sung streak cushion. *(Phần gỡ phạt Tim cho người lớn theo dõi gọn tại `YL-011`.)*
- **Đề xuất cho Gaia:** Nghiệm thu `DT2-003`, `DT2-005`, `YL-041` rồi đóng `YL-128`.

### YL-129 · Nội dung không phù hợp độ tuổi lẫn vào kho học của trẻ em
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `DT2-004` `B | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `24ed9342` (`DT2-004`: `src/services/ageContentGate.ts` + `src/services/dt2004AgeContentGate.test.ts`) kết hợp `DT2-001` (`57ee513e`) đã dựng cổng nội dung theo nhóm tuổi chặn chủ đề người lớn (hẹn hò/rượu/BCT) khỏi hồ sơ trẻ em.
- **Đề xuất cho Gaia:** Nghiệm thu `DT2-004` (`24ed9342`) rồi đóng đồng thời `YL-129`.

### YL-130 · Người học lớn tuổi/khuyết tật tiếp cận kém (chữ nhỏ, tương phản thấp, không hỗ trợ nghe kém)
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Kiểm `src/styles/app.css`: **chưa có `:focus-visible`** cho điều hướng bàn phím (`hasFocusVisible: false`), chưa có `@media (prefers-reduced-motion: reduce)` (`YL-113`), chưa có tuỳ chọn phóng to cỡ chữ (`fontScale: 'normal' | 'large'`) và chưa có chế độ "Hỗ trợ nghe kém / Không âm thanh" bỏ qua bài nghe thuần.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/styles/app.css`, `src/screens/ProfileScreen.ts`, `DuoLessonScreen.ts`, `LangLessonScreen.ts`).
  - **Hướng sửa:** Thêm quy tắc `:focus-visible` viền rõ ≥ 2px trên mọi phần tử tương tác trong `app.css`; thêm 2 công tắc trợ năng trong Cài đặt (`Cỡ chữ lớn` áp class `.ac-font-large` tăng 15% cỡ chữ toàn trang; `Chế độ không âm thanh / Hỗ trợ nghe kém` bỏ qua câu nghe thuần không có chữ trong hàng đợi bài học).
  - **Nghiệm thu:** Test CSS có `:focus-visible` + `.ac-font-large`; test bộ sinh phiên khi bật chế độ không âm thanh trả 0 câu nghe thuần mù chữ.

### YL-131 · Học lúc mệt/ồn/mất tập trung — dữ liệu buổi nhiễu bị tính như điểm yếu thật
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** `DT2-079` (**ĐÃ ĐÓNG**) và `SPEC-BOT-LOI.md` (`YL-145`) đã yêu cầu ngưỡng **≥ 3 lần sai qua ≥ 2 buổi phân biệt (cách nhau ≥ 30 phút/khác ngày)** nên 1 buổi mệt/ồn **không bao giờ** bị kết tội thành điểm yếu thật; `theta` IRT có biên kẹp `[-2.5, +2.5]` (`DT2-064` **ĐÃ ĐÓNG**) và tự phục hồi nhanh ở buổi tỉnh táo sau.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất trung bình × tác động thấp sau lớp bảo vệ đa buổi `DT2-079`/`YL-145`; tự động loại bỏ "buổi nhiễu" quá sớm dễ lọc nhầm lúc người học gặp bài thật sự khó.

### YL-132 · Lệ thuộc gợi ý và đáp án mẫu — thuộc trong app, không dùng được ngoài đời
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Đã đóng vế chống lộ đáp án ở `YL-005` (**ĐÃ ĐÓNG**, `1f3e1a61`/`b4abeaad`: prompt-first + retry sau xem đáp án không tính qua). Phần lõi xây năng lực dùng ngoài đời là bài tự tạo câu (`YL-153`) + vòng nghe 4 bước mù chữ (`YL-154(a)`) + kiểm tra trì hoãn (`YL-102`/`YL-154(b)`).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **A** (`YL-153`) + **B** (`YL-154`), đã đặc tả chi tiết đầy đủ tại `docs/audit/SPEC-VONG-HOC.md`.
  - **Nghiệm thu:** Đóng khi `YL-153` và `YL-154(a)(b)` đạt nghiệm thu.

### YL-133 · Dữ liệu học lưu chưa mã hoá trong trình duyệt (localStorage/IndexedDB)
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `K | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:**
  - **IndexedDB (`src/services/db.ts` + `src/services/localDataCrypto.ts`):** đường đọc/ghi thật của các store nhạy cảm (`settings`, `progress`, kể cả qua `db.transaction`) được bọc trong suốt bằng **Web Crypto API AES-256-GCM** (`yb-aesgcm-v1:`) dùng `CryptoKey` **không thể xuất khoá (`extractable: false`)** lưu tách riêng ở IndexedDB keystore `yubao-keystore-v1`; bản ghi plaintext cũ tự nâng cấp sang AES-256-GCM khi đọc mà không mất dữ liệu.
  - **`localStorage` (`src/services/storageGuard.ts` + `src/services/localDataCrypto.ts`):** các khoá nhạy cảm (`yubao-family-*`, `yubao-brain-*`, `yubao-mistake-*`, `yubao-local-owner-uid`, `yubao_cloud_sync_meta_*`...) được bọc phong bì xác thực đồng bộ `ybsec1:` (nonce 64-bit + mã dòng ARX + MAC 64-bit) với khoá dẫn xuất trong RAM — **không lưu khoá plaintext cạnh dữ liệu trong `localStorage`**, kèm di trú tự động không mất dữ liệu cũ.
  - **Giới hạn trung thực:** bảo vệ trước đọc trực tiếp plaintext `localStorage`/IndexedDB trên máy dùng chung hoặc bản sao cục bộ; nếu kẻ tấn công chạy được JS tuỳ ý trên cùng origin thì vẫn gọi được API ứng dụng (được phòng thủ riêng ở tầng XSS `YL-136` + CSP).
  - **Kiểm chứng:** `src/services/securityWave3Gates.test.ts` kiểm tra đọc thô trực tiếp bản ghi IndexedDB (`readRawIdbRecord`) không lộ plaintext, kiểm `extractable === false` + `exportKey` bị từ chối + 0 khoá plaintext trong `localStorage`, và kiểm di trú dữ liệu cũ không mất trường nào.
- **Đề xuất cho Gaia:** Nghiệm thu bản nối thật vào `db.ts` + test đọc thô rồi đóng `YL-133`.

### YL-134 · Firebase web API key hardcode trong repo công khai, còn trong lịch sử git
- **Phân loại:** **(a) ĐÃ PHỦ** *(vế code & CI đã đóng ở Lượt 7 `a87fd476`)*
- **Bằng chứng thật trong code:** Commit `a87fd476` (Khối K) đã chuyển toàn bộ cấu hình Firebase sang biến môi trường lúc build (`VITE_FIREBASE_*`) + cắm CI secret scanner (`npm run qa:secrets`) + Zero-Key guard chặn tái phát.
- **Cập nhật cấu hình Google Cloud Console (09/12/2026 — Gaia đã thực hiện):**
  - **Application restrictions (HTTP Referrers — nay có 4 referrer):** `https://yubao.online/*`, `https://www.yubao.online/*`, **`https://baobao-b23ad.firebaseapp.com/*`**, và **`https://yubao-lang-mirror.pages.dev/*`**. *(Lý do mở từ 2 lên 4 referrer tối 09/12: trước đó khoá 2 referrer làm trang trung gian `baobao-b23ad.firebaseapp.com/__/auth/handler` của luồng đăng nhập Google trả `HTTP 403 PERMISSION_DENIED` — xem `SO-UAT.md` `UAT-BUG-003` / đối chiếu ghi nhận Gaia `UAT-BUG-004`, đồng thời gương Cloudflare Pages `yubao-lang-mirror.pages.dev` cũng cần gọi xác thực khi failover.)*
  - **API restrictions:** **giữ nguyên giới hạn đúng 3 API** (không mở rộng thêm API ngoài phạm vi Firebase Auth/Firestore đã chốt).
- **Ghi chú vận hành:** Giữ nguyên cấu hình 4 referrer + giới hạn 3 API nêu trên; nếu thay đổi miền chính hoặc gương trong tương lai, chỉ cập nhật đúng danh sách HTTP Referrer theo SOP `CHECKLIST-PHAT-HANH.md`.

### YL-135 · Bản thu giọng người học (gồm giọng trẻ em) không có chính sách vòng đời
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** `DT2-007` (`fa73f598`, `B | CHỜ NGHIỆM THU`) đã thêm modal công bố quyền riêng tư Web Speech + tắt mặc định cho trẻ em (`isVoiceCloudAllowedForSettings`); `DT2-011` (**ĐÃ ĐÓNG**) đã nêu luồng Web Speech trên `ForParentsScreen.ts:68`. Tuy nhiên chưa chốt công khai chính sách vòng đời bản thu cục bộ (`D-13`: lưu 0 giây trên server, chỉ giữ trong RAM của câu hiện tại, tự huỷ ngay khi chuyển câu/unmount) và cần test bảo đảm `recorder.ts` xoá sạch `recordedBufferCache` + `URL.revokeObjectURL` ở mọi lối thoát màn hình.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/services/recorder.ts`, `src/screens/ForParentsScreen.ts`, ghép `YL-012` / `DT2-007`).
  - **Hướng sửa:** Thêm hàm `purgeAllRecordedBuffers()` gọi trong cleanup unmount của mọi màn có thu âm; bổ sung mục "Vòng đời bản thu giọng nói (D-13)" rõ ràng trên `ForParentsScreen.ts` (và `#/privacy`).
  - **Nghiệm thu:** Test xác nhận `recordedBufferCache.size === 0` và `URL.revokeObjectURL` được gọi sau khi chuyển câu/unmount; 0 request mạng chứa audio/PCM.

### YL-136 · XSS qua nội dung hiển thị — tên người dùng/nội dung tự do đánh cắp phiên
- **Phân loại:** **(a) ĐÃ PHỦ** *(đang `K | CHỜ NGHIỆM THU`)*
- **Bằng chứng thật trong code:** Commit `3328f4ab` (Khối K) đã xây cổng sanitize XSS thống nhất, cắm CI static XSS gate và bộ test payload tấn công XSS.
- **Đề xuất cho Gaia:** Nghiệm thu `3328f4ab` rồi đóng `YL-136`.

### YL-137 · Dữ liệu tổng hợp "ẩn danh" bị tái định danh khi mẫu nhỏ
- **Phân loại:** **(c) PHẢI SỬA** *(ràng buộc thiết kế gộp bắt buộc vào `YL-146`)*
- **Hiện trạng đo trong code:** Ứng dụng hiện **chưa thu thập hay truyền dữ liệu tổng hợp ẩn danh tập thể** — tính năng này chỉ mở ở Bot GĐ2 (`YL-146`), nơi `SPEC-BOT-LOI.md` Mục 3.3 đã đặt cổng cứng **k-anonymity ≥ 10 người học phân biệt/mục & ≥ 30 lượt**, opt-in riêng mặc định tắt, khoá cứng tắt cho trẻ em, và cấm gửi đáp án gõ tự do.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **K** (script báo cáo & kiểm định `YL-146`) phối hợp **A** (`SPEC-BOT-LOI.md`).
  - **Nghiệm thu:** Test `generate-content-anomaly-report.mjs` (thuộc `YL-146`) loại bỏ 100% mục có `< 10` người học phân biệt trước khi xuất báo cáo.

### YL-138 · Bên thứ ba nhúng (font, analytics, CDN) thu thập dữ liệu trẻ em ngoài ý muốn
- **Phân loại:** **(a) ĐÃ PHỦ**
- **Bằng chứng thật trong code:** Kiểm trực tiếp `index.html`, `src/main.ts`, `public/_headers`: tự host 100% font (`@fontsource`), **0 script analytics/quảng cáo/tracking pixel**, CSP chặt trong `public/_headers` (`font-src 'self' data:`, `object-src 'none'`), và Web Speech bên ngoài đã khoá tắt mặc định cho trẻ em tại `DT2-007` (`fa73f598`, `B | CHỜ NGHIỆM THU`).
- **Đề xuất cho Gaia:** Nghiệm thu `DT2-007` rồi đóng `YL-138`.

### YL-139 · Chụp màn hình/chia sẻ báo cáo làm lộ thông tin cá nhân
- **Phân loại:** **(b) CHẤP NHẬN RỦI RO**
- **Hiện trạng đo trong code:** Văn bản sao chép ở `src/screens/ProfileScreen.ts:298` chỉ chứa tên hiển thị (`learnerName`) và tiến độ học — **0 chứa email, số điện thoại, `uid`, địa chỉ hay ngày sinh**; app không có nút đăng công khai ảnh chụp màn hình lên mạng xã hội.
- **Lý do trình user duyệt chấp nhận (Xác suất × Tác động):** Xác suất thấp × tác động rất thấp; web app không thể chặn chức năng chụp màn hình của hệ điều hành, chỉ cần duy trì nguyên tắc không in email/SĐT/tuổi vào thẻ tóm tắt tiến độ.

### YL-140 · Rủi ro pháp lý dữ liệu trẻ em — COPPA và quy định tương đương ở thị trường phát hành
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Phần lớn yêu cầu kỹ thuật đã được triển khai qua cụm `DT2-001` (band tuổi), `DT2-004` (lọc nội dung), `DT2-005` (bỏ BXH giả), `DT2-006` (khu phụ huynh), `DT2-007` (công bố & tắt mặc định Web Speech trẻ), `DT2-011` (**ĐÃ ĐÓNG**: Parent Gate + trang Dành cho phụ huynh + xuất/xoá dữ liệu). Còn thiếu: (1) trang **Chính sách bảo mật công khai `#/privacy`** có địa chỉ liên hệ phụ huynh, (2) xoá hẳn tài khoản Firebase Auth `deleteUser()` (`YL-096`), và (3) bộ lọc an toàn trẻ em trước khi mở AI live (`DT2-012`).
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (dựng route `#/privacy` công khai gắn từ `AuthModal.ts` & `ForParentsScreen.ts`, phối hợp **A** ở `YL-096` và **A/C** ở `DT2-012`).
  - **Nghiệm thu:** Route `#/privacy` truy cập được không cần đăng nhập, nêu đủ quyền phụ huynh & kênh liên hệ; `YL-096` và `DT2-012` hoàn tất trước khi phát hành cho nhóm trẻ em ở thị trường áp COPPA.

### YL-141 · Rủi ro pháp lý Việt Nam — Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân
- **Phân loại:** **(c) PHẢI SỬA**
- **Hiện trạng đo trong code:** Với thị trường mục tiêu chính là Việt Nam, Nghị định 13/2023/NĐ-CP (đặc biệt Điều 11 đồng ý minh bạch không tick sẵn, Điều 20 dữ liệu trẻ em từ đủ 7 tuổi trở lên, Điều 25 chuyển dữ liệu ra nước ngoài qua Firebase/Google/Cloudflare, quyền truy cập/xuất/xoá) đòi hỏi hoàn thiện 3 hạng mục kỹ thuật trên nền `DT2-001/006/007/011`:
  1. Trang **`#/privacy` (Chính sách Bảo vệ Dữ liệu Cá nhân bằng tiếng Việt)** trình bày đủ: loại dữ liệu thu thập, mục đích xử lý, bên xử lý/chuyển dữ liệu ra nước ngoài (Firebase/Google/Cloudflare), thời gian lưu giữ, quyền xuất/xoá/rút lại đồng ý, và đầu mối liên hệ của chủ dự án.
  2. **Hộp kiểm đồng ý rõ ràng (mặc định KHÔNG tick sẵn)** kèm liên kết tới `#/privacy` ngay trong biểu mẫu đăng ký/đăng nhập của `src/components/AuthModal.ts` (và ghi nhận thời điểm đồng ý `privacyConsentAt` trong `SettingsRecord`).
  3. Hoàn thiện xoá toàn bộ tài khoản (kể cả Firebase Auth `deleteUser()`) tại `YL-096`.
- **Đặc tả ngắn:**
  - **Tab chủ đề xuất:** **B** (`src/screens/PrivacyScreen.ts` *(mới)*, `src/router.ts`, `src/components/AuthModal.ts`, phối hợp **A** ở `YL-096`). *(Hồ sơ thủ tục hành chính DPIA/chuyển dữ liệu ra nước ngoài thuộc trách nhiệm pháp lý của chủ sản phẩm trước khi mở rộng thương mại.)*
  - **Nghiệm thu:** Test DOM `AuthModal`: nút đăng ký bị khoá khi chưa tự tay tick hộp đồng ý chính sách bảo mật (mặc định `checked === false`); route `#/privacy` mở được ở chế độ Khách và có đủ 6 mục bắt buộc của NĐ 13/2023/NĐ-CP.
