# GÓI PHẠM VI NGHIỆM THU LƯỢT 12 (BẢN CẬP NHẬT ĐỦ BẰNG CHỨNG) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự phán quyết đóng mã, không sửa `BANG-TRANG-THAI.md`**).
- **Ảnh chụp đối chiếu:** `09/12/2026 ~20:30` (cây local `HEAD = c1a33b90`, đối chiếu đủ 5 sổ `docs/audit/trang-thai/TAB-{A,B,C,K,N}.md`, cộng các commit vừa hạ cánh `6d739b97` `YL-143` nối manifest F0, `55452cd1` gia cố Email/SMS, `105a3b93` test gieo lỗi `MỚI-12A`, `3c1f3aeb` thẻ bằng chứng Lượt 12 của Tab A).
- **Tình trạng hạ tầng & deploy hiện hành:**
  - **Live chính `https://yubao.online`:** đang chạy ổn định ở **`2638d6e`** (`yubao-lang-audio-v4`, `/privacy/` HTTP `200`, đủ khóa Firebase, nút gạt Pinyin `UAT-BUG-001` đã lên live).
  - **Gương Cloudflare `https://yubao-lang-mirror.pages.dev`:** Sync #5 `v4` PASS (`7465793f`).
  - **CI Bước 16 — ĐÃ ĐƯỢC TAB K MỞ KHOÁ XONG tại `0d01700f`!** (Đồng bộ `content/prereq-map.json` `7aae380b8d5a30fd` + cắm `npm run prereq:check` lên đầu `deploy-pages.yml`). Chỉ còn `UAT-BUG-004` (`listen-tap` nút Phiên âm vô hiệu) giao Tab B sửa + Tab K dựng cổng, và User thêm 2 HTTP Referrer trên Google Cloud Console (`0d01700f`) → bấm Push là thực thi ngay [TRINH-TU-NGHIEM-THU-LUOT-12.md](TRINH-TU-NGHIEM-THU-LUOT-12.md).
- **Quy ước đánh dấu:**
  - **`[SẴN SÀNG KIỂM]`** — Đã có đủ commit, test tự động & bằng chứng đo trên đĩa cho Gaia kiểm và đóng ngay ở Lượt 12.
  - **`[ĐẠT VẾ CODE — CÒN MỤC PHỤ]`** — Đạt trọn vế chính; chỉ còn mục phụ tách bạch hoặc chờ User xác nhận trên máy thật sau nhịp Push kế.
  - **`[CÒN THIẾU]`** — Vẫn còn việc code/nội dung chưa xong, ghi rõ đang thiếu gì và ai làm.

---

## Tóm tắt nhanh toàn bộ phạm vi Lượt 12

| Khối | Quy mô | `[SẴN SÀNG KIỂM]` | `[ĐẠT VẾ CODE — CÒN MỤC PHỤ]` | `[CÒN THIẾU]` |
|---|---|---|---|---|
| **Khối 1 — 13 mã giữ chờ Lượt 11 (`f33e52b4`)** | 13 mã | **11 mã** (`YL-011`, `YL-016`, `YL-042`, `YL-111`+`DT2-020`, `YL-127`, `YL-146`, **`YL-154`** `2f294fb7`, `YL-155`, `YL-156`, `DT2-016`, `DT2-021`) | **2 mã** (`YL-143` xong 100% code `6d739b97`, chỉ còn UAT iPhone thật; `YL-105` chờ nội dung `YL-151`) | **0 mã thiếu về code!** |
| **Khối 2 — 3 mã áp quyết định `RÚT / HOÃN V2`** | 3 mã | **3/3 mã** (`DT2-012`, `YL-144`, `YL-147`) | 0 | 0 |
| **Khối 3 — 2 mã mới chờ mở Lượt 12** | 2 mã | **1 mã mở & đóng ngay** (`MỚI-12A` `22807059` + Probe 8) | 0 | **1 mã chờ Gaia mở** (`MỚI-12B`: ~52 văn hành chính, giao A+B+K) |
| **Khối 4 — 4 mục UAT máy thật (`SO-UAT.md`)** | 4 mục | **3/4 mục ĐÃ CÓ COMMIT VÁ** (`UAT-BUG-001` `2638d6e1`+`58a744a1`, `UAT-BUG-002` `fad81a03`, `UAT-BUG-003` `42a845c7`+`55452cd1` + cần thêm 2 GCP Referrer `0d01700f`) | Chờ Push bản mới & User kiểm lại 3 ngôn ngữ theo `CHECKLIST-UAT-MAY-THAT.md` | **1 mục mới (`UAT-BUG-004`):** `listen-tap` nút Phiên âm/IPA vô hiệu (giao Tab B sửa + Tab K dựng cổng) |
| **Phụ lục — 4 mã nội dung Tab C mới xong** | 4 mã | **4/4 mã** (`DT2-020` gộp `YL-111`, `DT2-025`, `DT2-026`, `YL-030`) | 0 | 0 |

---

## Điểm nhấn bằng chứng tổng hợp vừa hạ cánh cho Lượt 12 (4 Tab thi công)

- **Tab A (Nối production + Probe độc lập `8/8` + Kiểm toán `0-caller` toàn repo):** `b71f187a` (`YL-146` nối `upsertWeaknessProfilesFromSession` vào `buildSessionDiagnosticSummary`), `219b846a` (`YL-156` cắm cứng cổng `auditCloudBackupPrivacy` `D-02` ngay trong `syncCloudProgress`), `b1f67a5a` (`DT2-042` nối `deduplicateEnWordsByConcept`), `f636929a` + `321f3f54` (**Probe runtime độc lập `8/8` PASS** cho `YL-105/146/155/156/016/154/143`, `DT2-021` & `MỚI-12A`, `tsc=0`), `eae092d8` (kiểm toán 0-caller toàn 76 file / 673 exports trong `TAB-A.md`).
- **Tab B (Nút gạt Pinyin + Đăng nhập Google Redirect di động):** `2638d6e1` + `58a744a1` (nút gạt Pinyin tức thì trên bài nghe thuần & mọi nút gạt UI/audio trên Duo/Lang/Radio), `42a845c7` (**chuyển đăng nhập Google di động/PWA sang `signInWithRedirect`**, xử lý `getRedirectResult` & gia cố `authDomain` tại `authService.ts:1367,1434,1460,1571`).
- **Tab C (Chuẩn hoá `谁` + 58 ca đa âm ngữ cảnh + `YL-016` + `DT2-016`):** `fad81a03` (thống nhất `9/9` `谁` `shuí → shéi` + sửa **49 ca đa âm ngữ cảnh = tổng 58 ca** trên `都/得/地/便宜/行/调/处/落/着` + mở rộng cổng cứng `dt2024_zhPolyphoneSentence` lên **44 luật**, `17.097/17.097` trường = `0` lỗi, `audioBlockGates.test.ts` 19/19 PASS), `ea1f929f` (`YL-016` sạch 18/32 bài đọc + 70 MP3), `8408bca0` (`DT2-016` `二 w-093`).
- **Tab K (Cổng CI xanh + `SW v4` + Gương Sync #5 + Ma trận Lượt 12):** `7465793f` + `e4ed1f8b` + `8ec09f29` + `ccbacfbc` (Deploy Run `#48309333168` PASS `2638d6e1`, live `audioCacheName = v4`, live login sạch lỗi thiếu khóa Firebase, Mirror Sync #5 `v4` PASS, `qa:regression` `176/176` = `100%`, đủ ma trận lệnh cổng trong `TAB-K.md` Mục 2).

---

## KHỐI 1 — 13 MÃ GIỮ CHỜ TỪ LƯỢT 11 (`f33e52b4`) & BẰNG CHỨNG CẦN THẤY ĐỂ ĐÓNG

| # | Mã | Trạng thái Lượt 12 | Commit bằng chứng | Bằng chứng cụ thể Gaia cần thấy để ĐÓNG *(và điểm còn thiếu nếu có)* |
|---:|---|---|---|---|
| **1** | **`YL-011`** (`A+B`) | **`[SẴN SÀNG KIỂM]`** | `a028abc3` | `0` `data-buy-freeze`/`buyStreakFreezeWithGems` ở `AppShell.ts`; `streakDisplayService.ts:87` hết rủ mua; `yl011NoPenaltyUi` (`4/4`), `wave2Cluster2Economy` (`5/5`), `dt2055To083TabBBatch3` (`6/6`) PASS. |
| **2** | **`YL-016`** (`A+C`) | **`[SẴN SÀNG KIỂM]`** | `cc45c57c`, `ea1f929f`, `f636929a` | `contentLoader.ts:282` gọi `hydrateReadingWithRealKnownPercent()` + Probe 5 PASS; `ea1f929f` sạch 18/32 bài đọc ZH rò rỉ, nướng `knownPercent` `maxDrift=0`, sinh lại 70 MP3 (`35/35` Whisper PASS) + cổng `yl016_readingStageLeak` PASS. |
| **3** | **`YL-042`** (`A+B+C`) | **`[SẴN SÀNG KIỂM]`** | `2735f1c2`, `316357c5`, `da9ccd69` | Quét tĩnh độc lập toàn `src/screens/`, `src/components/`, `src/data/` = `0` nhãn dải chứng chỉ giả; `yl042ThreeLayerProgress` (`5/5`) + `yl042_courseDataCertLabels` (`72/72`, `0` lỗi) PASS. |
| **4** | **`YL-105`** (`A`, data `C`) | **`[ĐẠT VẾ CODE — CÒN MỤC PHỤ]`** | `f19ce9ea`, `f636929a` | `WordItem.hanViet?: string` (`curriculum.ts:28`), `attemptLogService.ts:563,709` nối `buildNearSynonymContrastDrill`, `yl105NearSynonymEngine` (`4/4`) + Probe 1 PASS. **Còn mục phụ:** nội dung `usageNoteVi` 1.091 từ ZH thuộc `YL-151` (Tab C). |
| **5** | **`YL-111`** *(+`DT2-020`)* | **`[SẴN SÀNG KIỂM]`** | `377826d1`, `8478e872` | 4 WOFF2 `463,17 KB ≤ 550 KB` (`2.253` ZH + `1.345` JA, `0` thiếu), `0` `noto-sans-sc` trong `dist/assets/`, `qa:fonts` & `qa:fonts:dist` đã chạy xanh trên CI Run `#48309333168`. Đóng đồng thời `DT2-020`. |
| **6** | **`YL-127`** (`B`) | **`[SẴN SÀNG KIỂM]`** | `316357c5`, `da9ccd69` | Đóng đồng bộ cùng `YL-042` (`0` tồn dư nhãn dải toàn UI/data + `yl042ThreeLayerProgress` `5/5` PASS). |
| **7** | **`YL-143`** (`A+B+C`) | **`[ĐẠT VẾ CODE — CHỜ UAT iPHONE THẬT]`** | `541b92a5`, `8408bca0`, `6d739b97`, `f636929a` | **ĐÃ XONG 100% PHẦN CODE A+B+C:** Tab C xong 4 manifest `public/audio/zh/f0-contours-s{1..4}.json` (`1.591/1.591`); **Tab B vừa nối thật ở `6d739b97`** (`loadReferenceF0ContourForAudio` trong `SentenceToneBreakdown.ts` truyền `referenceContour` vào `ToneContourOverlay`, gắn `data-overlay-ref-source="manifest"`, `yl143ToneContourOverlayUi` `5/5` PASS + `yl142ToneBreakdownUi` `5/5` PASS + Probe 8 PASS). **Chỉ còn duy nhất:** User xác nhận UAT iPhone thật (`UAT-07` theo `SPEC-THANH-DIEU` §6.2). |
| **8** | **`YL-146`** (`A+B`) | **`[SẴN SÀNG KIỂM]`** | `787f0e49`, `b71f187a`, `f636929a` | Nối đủ production: `mergeWeaknessProfileSnapshots` (`authService.ts:447,778`), `upsertWeaknessProfilesFromSession` (`b71f187a`), `hydrateFlaggedContentItemIds` → `setFlaggedContentItemIds`, `maybeRunDailyAttemptLogCompaction`, trần cứng `48 KB` UTF-8 (`weaknessProfile.ts:48`); `yl146*` (`6/6` + `2/2`) + Probe 2 PASS. |
| **9** | **`YL-154`** (`A+B+C`) | **`[SẴN SÀNG KIỂM]`** | `888799f5`, `404f027a`, `3d08b49b`, `163157d9`, `f636929a`, `321f3f54`, **`2f294fb7`** | **ĐÃ XONG 100% CẢ A + B + C:** UI (a/b/c/d) + `backup_v3` + gỡ silent catch `ProfileScreen.ts` (`3d08b49b`, `blockKReleaseGates` PASS) + đính chính `CURATED` (`163157d9`) + Probe 7 PASS (`10/10` test `yl154*`) + **Tab C vừa xong `2f294fb7`**: `scripts/extract-waveform-peaks.mjs` + 12 manifest peaks 64 cột (**`8.161/8.161` ZH/EN/JA** + hard schema gate PASS)! |
| **10** | **`YL-155`** (`A`) | **`[SẴN SÀNG KIỂM]`** | `2a1ca562`, `404f027a`, `f636929a` | Tự nạp `customFsrsWeights` lúc khởi động (`srsEngine.ts:347,451`), tự chạy từ `reviewCard()` (`:1158,1275`), đồng bộ `backup_v3` (`authService.ts:801-816`), đính chính `12/19` trọng số (`fsrsOptimizer.ts:43`); `yl155FsrsOptimizer` (`4/4`) + Probe 3 PASS. |
| **11** | **`YL-156`** (`A+B`) | **`[SẴN SÀNG KIỂM]`** | `6e301e58`, `219b846a`, `f636929a` | 5 đường lưu tiến độ phát `onProgressMutated` → `scheduleAutoCloudSync`/`markCloudSyncDirty` (`cloudSyncQueue.ts:165-166`) + cắm cứng `auditCloudBackupPrivacy` (`D-02`) trước khi ghi cloud (`219b846a`); `yl156*` (`4/4` + `4/4`) + Probe 4 PASS. |
| **12** | **`DT2-016`** (`C`) | **`[SẴN SÀNG KIỂM]`** | `8408bca0`, `e4ed1f8b` | File `二 w-093` (`teacher-4089c1e626c9.mp3`) đổi MD5 `96E9AFBF → EE6A54C22FBE0224165A197611C775A9`, Whisper `zh` `'2'`/`'二'`, `-18,85 dBFS`, F0 lõi (13 khung `≥ -12 dB`) rơi đơn điệu `Q1→Q3 = -5,46 st` / `coreDelta = -5,72 st`, `qa:audio` PASS, `SW v4` đã lên live. |
| **13** | **`DT2-021`** (`A+B`) | **`[SẴN SÀNG KIỂM]`** | `87f3609e`, `0579936a`, `f636929a` | `DuoLessonScreen.ts:65,265` gọi `loadTopicScopedStageBundle()`, `dt2021StageChunkLoader` (`2/2`) + Probe 6 PASS (`0` fetch `stage-1` nguyên khối ở Bài 1). |

---

## KHỐI 2 — 3 MÃ ÁP QUYẾT ĐỊNH `RÚT / HOÃN V2` CỦA GAIA — **`[SẴN SÀNG KIỂM 3/3]`**

| Mã | Tên ngắn | Căn cứ khoá hiện hành | Bằng chứng xác minh trước khi ghi `ĐÃ RÚT (HOÃN V2)` | Điều kiện mở lại V2 |
|---|---|---|---|---|
| **`YL-144`** | Thanh điệu GĐ3 — chấm tự động F0 | Cổng hiệu chuẩn **`D-08`**, cờ chấm F0 khoá cứng **`false`**. | `src/config/featureFlags.ts:14` (`ENABLE_AUTO_F0_TONE_GRADING = false as const`), `evaluateD08CalibrationGate()` (`:36-74`), `yl144FeatureFlagGate.test.ts` (`2/2` PASS). | Đủ đồng thời: UAT mic iPhone (`YL-012`), `≥ 300` bản thu người Việt chấm tay `κ ≥ 0,80`, holdout speaker-disjoint 60/40 đạt 4 ngưỡng `D08_CALIBRATION_THRESHOLDS`, và Gaia ký duyệt. |
| **`YL-147`** | Bot GĐ3 — đón sự kiện F0 vào hồ sơ lỗi | Phụ thuộc cứng `YL-144` & `D-08`. | `0` nhánh tự động đẩy kết luận thanh F0 vào `attemptLog`/`weaknessProfile` khi cờ là `false`. | Chỉ mở lại **sau khi `YL-144` vượt cổng `D-08`** và bật ổn định. |
| **`DT2-012`** | AI live cho hồ sơ trẻ với bộ lọc riêng | Ngân sách 0 đồng (`D-14`) + bảo vệ trẻ em `YL-140`. | `src/services/ageBandPolicy.ts` khoá cứng `allowLiveAiConversation = false` cho mọi band tuổi + `yl135_140_141ComplianceEngine.test.ts` PASS. | Chỉ mở lại khi có ngân sách ngoài `D-14`, bộ lọc an toàn trẻ em 2 chiều đạt COPPA/NĐ 13, và cổng phụ huynh riêng. |

---

## KHỐI 3 — 2 MÃ MỚI CHỜ MỞ Ở LƯỢT 12 ([HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md))

| Mã đề xuất | Trạng thái | Phạm vi & Tab chủ | Bằng chứng cần thấy để ĐÓNG |
|---|---|---|---|
| **`MỚI-12A`** *(mở rộng `DT2-018`)* | **`[SẴN SÀNG KIỂM — MỞ & ĐÓNG NGAY]`** (`22807059`, `105a3b93`, `3c1f3aeb`, `f636929a`) | 3 token `ɒ` ở `adaptiveLessonGenerator.ts:77,81` (+ dòng `82`) & cổng quét `ɒ` có test gieo lỗi phủ toàn `src/services/*.ts` (**Tab A**). | Quét `ɒ` toàn `src/` (trừ `*.test.ts`) = **đúng `1` vị trí duy nhất** `englishIpaData.ts:38`, `0` ở `src/services/`; `dt2018AdaptiveIpaGuard.test.ts` (có test gieo lỗi `105a3b93`) + `qa:readings` PASS. |
| **`MỚI-12B`** *(mở rộng `DT2-009`)* | **`[CÒN THIẾU — CHỜ GAIA MỞ MÃ]`** | ~52 vị trí văn hành chính / lộ nội bộ trên 5 file (`authService.ts`, `securityGuard.ts`, `ProfileScreen.ts`, `SignOutConfirmModal.ts`, `ParentGateModal.ts`) (**Tab A + B**, phối hợp **K** 3 assertion `securityGuard`). | Quét tĩnh 5 file = `0` chuỗi hành chính/lộ kỹ thuật; giữ nguyên `code` máy; mở rộng `dt2009FriendlyErrors.test.ts` + toàn bộ `npm test` PASS. |

---

## KHỐI 4 — 3 MỤC UAT MÁY THẬT ([SO-UAT.md](SO-UAT.md))

| Mã UAT | Trạng thái | Commit bằng chứng | Bằng chứng cần thấy để ĐÓNG (`ĐÃ KHÉP`) |
|---|---|---|---|
| **`UAT-BUG-001`** *(Nút gạt Pinyin trong bài nghe)* | **`[SẴN SÀNG KIỂM — ĐÃ LÊN LIVE 2638d6e]`** | `2638d6e1`, `58a744a1` *(Tab B)* | (1) `uatPinyinToggleInstant.test.ts` & `yl014PinyinDefaultAndMemory.test.ts` PASS; (2) **User bấm gạt Pinyin trực tiếp trong bài nghe trên điện thoại thật** tại `https://yubao.online` thấy ẩn/hiện tức thì (theo [CHECKLIST-UAT-MAY-THAT.md](CHECKLIST-UAT-MAY-THAT.md) Mục 1). |
| **`UAT-BUG-002`** *(Thẻ từ `谁` `shéi`/`shuí` + 58 ca đa âm)* | **`[SẴN SÀNG KIỂM — CHỜ PUSH LÊN LIVE]`** | `fad81a03` *(Tab C)* | (1) Quét `content/` = **`0` `shuí` / `15` `shéi`** + sạch 58 ca đa âm ngữ cảnh (`都/得/地/便宜/行/调/处/落/着`); (2) cổng 44 luật `dt2024_zhPolyphoneSentence` (`17.097/17.097` = `0` lỗi) & `audioBlockGates.test.ts` (`19/19`) PASS; (3) Sau Push, **User mở thẻ từ `谁` trên điện thoại** chỉ thấy `shéi` (Mục 2). |
| **`UAT-BUG-003`** *(Đăng nhập Google trên máy thật)* | **`[CHỜ DEPLOY BẢN MỚI ĐỂ KIỂM LẠI TRÊN MÁY THẬT]`** | `42a845c7`, `55452cd1` *(Tab B)* + `0d01700f` *(Tab K)* | (1) Firebase Console **ĐÚNG HẾT** (`yubao.online` trong Authorized domains, Google `Enabled`), hết lỗi thiếu khóa trên live `2638d6e`; (2) Tab B đã vá sang `signInWithRedirect` + `getRedirectResult` (`42a845c7`) & gia cố Email/SMS (`55452cd1`); (3) **Tab K (`0d01700f`) mở khoá xong CI Bước 16 & phát hiện thêm Browser API key trên Google Cloud Console chặn `Referer: https://baobao-b23ad.firebaseapp.com/*` (`HTTP 403`)** → User thêm 2 Referrer (`baobao-b23ad.firebaseapp.com/*`, `yubao-lang-mirror.pages.dev/*`) + Push để kiểm lại Mục `1A`. |
| **`UAT-BUG-004`** *(`listen-tap` nút Phiên âm/IPA vô hiệu)* | **`[CÒN THIẾU — ĐÃ GIAO TAB B SỬA + TAB K DỰNG CỔNG]`** | — | Đã xác nhận từ code (`LangLessonScreen.ts:1602–1645, 1717–1718` không dùng `effHints` trong `isListenTap`/`wbPool`/`wbChosen`). Cần commit sửa của **Tab B** + cổng kiểm tự động mọi nút gạt trên mọi dạng bài của 3 ngôn ngữ ZH/EN/JA của **Tab K** + User kiểm lại Mục `2B`/`3B`/`4B`. |

---

## Phụ lục Lượt 12 — 4 mã nội dung Tab C mới xong (`[SẴN SÀNG KIỂM 4/4]`) & Đề xuất gọn sổ

- **4 mã nội dung Tab C sẵn sàng kiểm chung Lượt 12:** `DT2-020` (gộp `YL-111`), `DT2-025` (`f44bf28f`, 565 `一`/`不`), `DT2-026` (`d862ed16`, 509 thanh trung tính), `YL-030` (`e61da982`, 1.314/1.314 IPA EN).
- **Cổng tổng Gaia chạy 1 lượt:** xem `docs/audit/trang-thai/TAB-K.md` Mục 2C (`16` lệnh QA + `npm test` + `npm run build`).
- **Đề xuất chốt gọn sổ (`DANH-SACH-QUYET-DINH.md`):** `Q8` (đóng gộp 8 mã đã phủ/trùng) & `Q9(B)` (hoãn V2 `YL-031`, `YL-032`).
