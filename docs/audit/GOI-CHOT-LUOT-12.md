# [BẢN CHỐT] GÓI CHỐT NGHIỆM THU LƯỢT 12 (BẢN THỰC THI CUỐI CHO GAIA) — YUBAO LANG

> **TRẠNG THÁI TÀI LIỆU: `BẢN CHỐT (ĐÃ CẬP NHẬT 2 LỖI ĐĂNG NHẬP P0 LÊN ĐẦU — ĐÓNG BĂNG TRƯỚC PUSH)`** — Bản thực thi cuối để Gaia rà tuần tự từ **ƯU TIÊN #0 → Bước 1 → Bước 6** cho Lượt 12.
> - **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự lật `ĐÃ ĐÓNG`, không sửa `BANG-TRANG-THAI.md`**).
> - **Mốc đối chiếu cuối trước đóng băng:** `09/12/2026 ~21:56` — **BỔ SUNG KHẨN LÊN ĐẦU:** 2 lỗi đăng nhập User vừa bắt thật trên live `a870568` (`21:52–21:54 09/12`: `UAT-BUG-003` Google quay về không vào tài khoản + `UAT-BUG-005` SMS gửi mã thất bại & thông báo lỗi sai bản chất). Về kỹ thuật cây code: tích hợp 5 tab xanh (**Tab A** `c6eb987e`/`a9fad8a8` `530/530` + Lớp 2 `25.029` câu `0` lỗi; **Tab B** `b24e094f` `58/58` · `189/189` PASS; **Tab C** `964c977d` `10/10` CLI · `33/33` Vitest · `15/15` Whisper PASS; **Tab K** `6ca67c33` `RUN #48325296452` xanh `a0a16c7d` + Gương Sync #8).
> - **Tài liệu đối chiếu kèm:** [SO-UAT.md](SO-UAT.md) · [TONG-HOP-KHAI-BAO-LUOT-12.md](TONG-HOP-KHAI-BAO-LUOT-12.md) · [MAU-KIEM-NOI-DUNG.md](MAU-KIEM-NOI-DUNG.md) · [HO-SO-MO-MA-LUOT-12.md](HO-SO-MO-MA-LUOT-12.md) · [TAB-A/B/C/K/N.md](trang-thai/TAB-N.md).

---

## ƯU TIÊN #0 — CỔNG CHẶN SỐ 1 ĐẦU DANH SÁCH: 2 LỖI ĐĂNG NHẬP THẬT TRÊN LIVE (`21:52–21:54 09/12`)

> [!CAUTION]
> **ĐẶT ĐẦU DANH SÁCH ƯU TIÊN LƯỢT 12 (HARD BLOCKER):** Không đóng Lượt 12 chừng nào **2 lỗi đăng nhập User vừa bắt thật trên live `a870568` (`21:52–21:54 09/12`)** chưa được xử lý triệt để. **Tiêu chí khép bắt buộc:** **User đăng nhập được thật bằng cả Google lẫn SMS trên live (`https://yubao.online`)**.

| Mã UAT | Lỗi User bắt thật trên live `a870568` (`21:52–21:54 09/12`) | Tab chủ | Trạng thái | Tiêu chí khép bắt buộc (1 dòng) | Gaia kiểm |
|---|---|---|---|---|---|
| **`UAT-BUG-003`** *(P0 #1)* | **Đăng nhập Google quay về trang app nhưng KHÔNG vào được tài khoản** | **B + A + K + Gaia** | `[LỖI THẬT TRÊN LIVE — CHẶN LƯỢT 12]` | **User đăng nhập được thật bằng cả Google lẫn SMS trên live** (`https://yubao.online`: chọn Google → quay về vào đúng tài khoản & giữ phiên khi tải lại). | `[ ]` |
| **`UAT-BUG-005`** *(P0 #2)* | **Đăng nhập SMS gửi mã thất bại + thông báo lỗi sai bản chất** | **B + A + K + Gaia** | `[MỚI BẮT TRÊN LIVE — CHẶN LƯỢT 12]` | **User đăng nhập được thật bằng cả Google lẫn SMS trên live** (`https://yubao.online`: gửi & nhận mã SMS OTP thật, vào đúng tài khoản; nhánh lỗi thật báo đúng bản chất). | `[ ]` |

---

## LỘ TRÌNH THỰC THI CỦA GAIA (ƯU TIÊN #0 → BƯỚC 1..6)

| Thứ tự | Bước kiểm | Quy mô | Tóm tắt tình trạng lúc đóng băng |
|---:|---|---|---|
| **#0** | **2 lỗi đăng nhập thật trên live (`UAT-BUG-003` Google + `UAT-BUG-005` SMS)** | **2 cổng chặn P0** | **`[CHƯA ĐẠT — ƯU TIÊN SỐ 1]`** User vừa bắt thật `21:52–21:54 09/12` trên live `a870568`; bắt buộc User đăng nhập được thật bằng cả Google lẫn SMS trên live. |
| **1** | **Điều kiện tiên quyết Deploy (`P0-1 → P0-4`)** | 4 cổng cứng | **ĐÃ THÔNG XANH TẠI `a0a16c7d` (`RUN #48325296452` + Live PASS + Gương Sync #8 PASS)** + đã vá `cancel-in-progress: false` & flake `D8` (`6ca67c33`); chờ chốt 1 run xanh cuối cho `<CÂY_CUỐI>` sau lệnh `"đẩy"`. |
| **2** | **13 mã giữ chờ từ Lượt 11 (`f33e52b4`)** | 13 mã | **12/13 mã ĐỦ ĐIỀU KIỆN KHÉP** *(gồm cả `YL-105` sau khi Tab C hoàn tất `YL-151` `0fb8a547`!)*; chỉ còn **`YL-143`** đạt 100% code chờ UAT iPhone thật. |
| **3** | **Rút 3 mã diện hoãn V2** | 3 mã | **3/3 mã sẵn sàng chốt** `ĐÃ RÚT (HOÃN V2)` (`DT2-012`, `YL-144`, `YL-147`). |
| **4** | **Mã mới Lượt 12 (`MỚI-12A → MỚI-12H`)** | 8 mã | **7/8 mã đã vá xong trọn vẹn trên cây** *(gồm trọn `MỚI-12B` UI `be199e8f` + dịch vụ `01c4caac`/`96a753e9`!)*; chỉ còn mặt UI **`MỚI-12D`** (`ProfileScreen.ts`) chờ Gaia chốt PA1 vs PA2. |
| **5** | **5 mục UAT máy thật (`UAT-BUG-001 → 005`)** | 5 mục | **2 mục đăng nhập (`003`, `005`) đang LỖI THẬT (Ưu tiên #0)**; 3 mục còn lại (`001`, `002`, `004`) đã lên live `a0a16c7d` chờ User xác nhận lại. |
| **6** | **Đợt kiểm lại D (`D1 → D12`)** | 12 mục | **11/12 mục ĐÃ VÁ & LÊN LIVE `a0a16c7d`** (`D1, D2, D4–D12`, cụm Đợt D `40/40` PASS `b24e094f`); chỉ **`D3` chờ tệp nguồn `RECHECK-LIVE-2026-12-09.md`**. |

---

## BƯỚC 1 — ĐIỀU KIỆN DEPLOY (`P0-1 → P0-4` — HARD GATE, CHƯA ĐẠT CHƯA CHỐT LƯỢT 12)

| Mã | Điều kiện | Tab chủ | Commit / Nguồn | Tiêu chí đạt (1 dòng) | Gaia kiểm |
|---|---|---|---|---|---|
| **`P0-1`** | Cây đóng băng cuối Push sạch lên `origin/main` | User + **K** | `origin/main >= 920c7f2b` + đóng băng N | `git rev-list --left-right --count HEAD...origin/main` trả `0 0`, working tree sạch, chốt duy nhất 1 `<CÂY_CUỐI>` (sau hiệu lệnh `"đẩy"`, không đẩy chồng). | `[ ]` |
| **`P0-2`** | CI `deploy-pages.yml` XANH trên `<CÂY_CUỐI>` | **K** | `TAB-K.md` (`6ca67c33`) | `a0a16c7d` đã PASS `RUN #48325296452` (25/25) + vá `cancel-in-progress: false` & D8 flake (`6ca67c33`); Run CI trên chính `<CÂY_CUỐI>` trả `build: success` + `deploy: success`. | `[ ]` |
| **`P0-3`** | Live `https://yubao.online` khớp `<CÂY_CUỐI>` | **K** | `scripts/verify-live-deploy.mjs` | Live hiện đã PASS 100% `a0a16c7d`; chạy `verify-live-deploy --url https://yubao.online --expected-sha <CÂY_CUỐI>` trả PASS (`exit=0`, `0` issues, `audio-v4`, `words.json=404`). | `[ ]` |
| **`P0-4`** | Gương `yubao-lang-mirror.pages.dev` khớp Live (`Sync #8`) | **K** | `BAO-CAO-CONG-PHIEN.md` (`6ca67c33`) | Gương Sync #8 đã PASS `0` sai lệch 9/9 trường (`85/19.596` tệp); đồng bộ lại nếu `<CÂY_CUỐI>` đổi dist và giữ `verify-mirror-parity` PASS `exit=0`. | `[ ]` |

---

## BƯỚC 2 — 13 MÃ GIỮ CHỜ TỪ LƯỢT 11 (`f33e52b4`)

| # | Mã | Trạng thái | Tab chủ | Commit / Nguồn | Tiêu chí đạt để ĐÓNG (1 dòng) | Gaia kiểm |
|---:|---|---|---|---|---|---|
| 1 | **`YL-011`** | `[ĐỦ ĐK KHÉP]` | **A + B** | `a028abc3`, `b734b328`, `966b8073` | `0` `[data-buy-freeze]`/`buyStreakFreezeWithGems()` trên `AppShell.ts`, `streakDisplayService.ts:87` hết câu rủ mua Ngọc, `yl011NoPenaltyUi` (`4/4`) + `wave2Cluster2Economy` (`5/5`) PASS. | `[ ]` |
| 2 | **`YL-016`** | `[ĐỦ ĐK KHÉP]` | **A + C** | `cc45c57c`, `ea1f929f`, `f636929a` | `contentLoader.ts:282` nối thật `hydrateReadingWithRealKnownPercent()`, 32/32 bài đọc `maxDrift=0`, 70 MP3 mới Whisper `35/35` PASS (`minSim=0,9063`), `yl016_readingStageLeak` `32/32` PASS. | `[ ]` |
| 3 | **`YL-042`** | `[ĐỦ ĐK KHÉP]` | **A + B + C** | `2735f1c2`, `316357c5`, `da9ccd69` | `0` nhãn chứng chỉ giả HSK/CEFR/JLPT/N5–N4 trên toàn `src/screens/`, `src/components/`, `src/data/`, `index.html`, `/privacy`; `yl042ThreeLayerProgress` (`5/5`) + `yl042_courseDataCertLabels` (`72/72`) PASS. | `[ ]` |
| 4 | **`YL-105`** | `[ĐỦ ĐK KHÉP CÙNG YL-151]` | **A + C** | `f19ce9ea`, `ec639c0e`, `f636929a`, **`0fb8a547`** | Engine đạt 100% (`WordItem.hanViet`, `0` `as any`, Probe 1 + `yl105NearSynonymEngine` `4/4` PASS) & dữ liệu `usageNoteVi` 1.650 từ ZH đã hoàn tất tại `YL-151` (`0fb8a547`, Gate #28 PASS). | `[ ]` |
| 5 | **`YL-111`** *(+`DT2-020`)* | `[ĐỦ ĐK KHÉP]` | **C + K** | `377826d1`, `8478e872` | 4 WOFF2 `463,17 KB <= 550 KB` (`2.253` ZH + `1.345` JA, `0` thiếu glyph), `0` `noto-sans-sc` trong `dist/assets/`, `qa:fonts` & `qa:fonts:dist` XANH. | `[ ]` |
| 6 | **`YL-127`** | `[ĐỦ ĐK KHÉP]` | **B** *(data C)* | `316357c5`, `da9ccd69` | Đóng đồng bộ cùng `YL-042`: `0` nhãn chứng chỉ giả trên `ParentAreaScreen`, `ForParentsScreen`, `OnboardingScreen`, `LangLabScreen` & dữ kiện khoá học; `yl042ThreeLayerProgress` (`5/5`) PASS. | `[ ]` |
| 7 | **`YL-143`** | `[ĐẠT CODE · CHỜ UAT iPhone]` | **A + B + C** | `e9603549`, `541b92a5`, `6d739b97` | Vế code A+B+C đạt 100% (YIN 16 kHz 0 ASR, `1.591/1.591` manifest F0, `yl143ToneContourOverlayUi` `5/5` PASS trên live `a870568`); đóng cuối khi User xác nhận thu F0 trên iPhone thật (`UAT-07`). | `[ ]` |
| 8 | **`YL-146`** | `[ĐỦ LÕI · LƯU Ý MỚI-12D]` | **A + B** | `787f0e49`, `920db2fb`, `b71f187a` | Nối đủ production `weaknessProfile` + nén 90 ngày + trần `48 KB` + `qa:anonymity` & Probe 2 PASS; Gaia quyết đóng lõi `YL-146` tách `MỚI-12D` hay giữ chờ UI `MỚI-12D`. | `[ ]` |
| 9 | **`YL-154`** | `[ĐỦ ĐK KHÉP]` | **A + B + C** | `888799f5`, `321f3f54`, `2f294fb7` | Đủ cả 4 vế (a) nghe 4 bước + 28/28 `dictation`, (b) Retention 14 ngày, (c) `ShadowingWaveformOverlay` + 12 manifest `peaks` (`8.161/8.161`, `0` lỗi), (d) drill âm cuối EN/độ dài JA; cụm `yl154*` (`10/10`) PASS. | `[ ]` |
| 10 | **`YL-155`** | `[ĐỦ ĐK KHÉP]` | **A + B** | `2a1ca562`, `404f027a`, `5ff0dfcc`, `17c2bc4d` | Tự nạp `customFsrsWeights` lúc khởi động, tự tối ưu ở `reviewCard()`, đính chính `12/19` trọng số, tách ngôn ngữ EN/JA & nối thẻ telemetry `ProfileScreen`; Probe 3 + `yl155*` (`6/6`) PASS. | `[ ]` |
| 11 | **`YL-156`** | `[ĐỦ ĐK KHÉP]` | **A + B** | `6e301e58`, `219b846a`, `f636929a`, `17c2bc4d` | `installCloudSyncQueueHooks()` (`main.ts:54`), 5/5 đường ghi nối bus, `0` ghi cloud lách `auditCloudBackupPrivacy()`, `[data-cloud-sync-indicator]` đủ trên `AppShell` & `LangShell`; Probe 4 + `yl156*` (`8/8`) PASS. | `[ ]` |
| 12 | **`DT2-016`** | `[ĐỦ ĐK KHÉP]` | **C + K** | `8408bca0`, `985ad181`, **`11ec98ab`** | Âm cuối `二 w-093` (`teacher-4089c1e626c9.mp3`, MD5 `EE6A54C2...75A9`, `-18,85 dBFS`) F0 lõi `-6 dB` rơi đơn điệu thanh 4 (`Q1→Q3 = -5,19 st`, `linearDrop = -6,73 st`), Whisper `'2'`/`'二，'`, `dt2-016-er-f0-final-dossier.json` & `audio-v4` PASS. | `[ ]` |
| 13 | **`DT2-021`** | `[ĐỦ ĐK KHÉP]` | **A + B** | `87f3609e`, `0579936a`, `f636929a` | `DuoLessonScreen.ts:265` gọi `loadTopicScopedStageBundle()`, Topic 1 `54.492 B` (`13,52 kB` gzip, giảm `89,4%` so với `514.445 B` Stage 1, `0` fetch nguyên khối); Probe 6 + `dt2021` (`2/2`) PASS. | `[ ]` |

---

## BƯỚC 3 — RÚT 3 MÃ DIỆN HOÃN V2 (`ĐÃ RÚT (HOÃN V2)`)

| # | Mã | Tab chủ | Nguồn khoá | Tiêu chí đạt để chốt `ĐÃ RÚT (HOÃN V2)` (1 dòng) | Gaia kiểm |
|---:|---|---|---|---|---|
| 1 | **`DT2-012`** | **A + B** | `ageBandPolicy.ts` · `yl135_140_141ComplianceEngine.test.ts` | Khoá cứng `allowLiveAiConversation = false` cho mọi band tuổi (`3/3` PASS) theo `D-14` (0 đồng) & `YL-140`; chỉ mở lại khi có ngân sách + bộ lọc an toàn 2 chiều + cổng phụ huynh. | `[ ]` |
| 2 | **`YL-144`** | **A + B** | `src/config/featureFlags.ts:14` · `yl144FeatureFlagGate.test.ts` | Khoá cứng `ENABLE_AUTO_F0_TONE_GRADING = false as const` (`2/2` PASS) theo `D-08`; chỉ mở lại khi đạt UAT mic iPhone + `>= 300` mẫu người Việt chấm tay `κ >= 0,80` + vượt 4 ngưỡng holdout. | `[ ]` |
| 3 | **`YL-147`** | **A** | `yl144FeatureFlagGate.test.ts` · `yl146BotGd2Engine.test.ts` | `0` nhánh đẩy kết luận thanh F0 vào `attemptLog`/`weaknessProfile` khi `YL-144 = false`; chỉ mở lại sau khi `YL-144` vượt cổng `D-08` và ổn định. | `[ ]` |

---

## BƯỚC 4 — MÃ MỚI MỞ LƯỢT 12 (`MỚI-12A → MỚI-12H`)

| Mã mới | Vấn đề | Tab chủ | Commit / Trạng thái | Tiêu chí đạt để ĐÓNG (1 dòng) | Gaia kiểm |
|---|---|---|---|---|---|
| **`MỚI-12A`** | 3 token `ɒ` trong `adaptiveLessonGenerator.ts` + phủ GenAm | **A** *(+ K)* | `22807059`, `105a3b93`, **`f87a4645`**, `ddf4f65a` `[ĐỦ ĐK ĐÓNG NGAY]` | `0` `ɒ` trong `src/services/`, đúng `1` whitelist `englishIpaData.ts:38`, tổng kiểm **`0 / 1.629`** chuỗi IPA Anh ngoài GenAm toàn repo; `dt2018AdaptiveIpaGuard` (`4/4`) PASS. | `[ ]` |
| **`MỚI-12B`** | ~52 chuỗi văn hành chính / thuật ngữ kỹ thuật ngoài `DT2-009` | **B** *(trọn UI + dịch vụ)* + **K** | **`be199e8f` + `01c4caac` + `aaad1c1f`** `[ĐỦ ĐK KHÉP TRỌN 5/5 TỆP]` | `0` chuỗi hành chính/kỹ thuật trên đủ 5 tệp (`ProfileScreen` 12, `SignOutConfirmModal` 4, `ParentGateModal` 2, `authService` 39, `securityGuard` 10), giữ nguyên logic/`code`; `moi12bFriendlyUiCopy` (`5/5`) + `blockKReleaseGates` (`6/6`) + `webAppSecAttacks` (`4/4`) PASS. | `[ ]` |
| **`MỚI-12C`** | `translate-to-target` chết nút Phiên âm/IPA + `pattern-cloze` thiếu phiên âm đề | **B** + **A** + **K** | `4a603a71`, `508eec7e`, `903fa02f` `[ĐÃ LÊN LIVE a0a16c7d]` | `resolveLangSentencePhonetic()` phủ 100% 17 khung EN + 16 khung JA (`0` `ɒ`, giữ ô trống) & `[data-tile-phonetic]` bật/tắt tức thì; `listenTapAndAllKindsPhoneticToggle` (`3/3`) + `displayToggleWiringGate` Tests 1–4 PASS. | `[ ]` |
| **`MỚI-12D`** | Công tắc `"thống kê ẩn danh"` giả ở `ProfileScreen.ts` | **A** *(xong)* + **B** *(chờ PA)* | **Engine A:** `b54b9f99`, `9b741abd` · **UI B:** `[CHƯA LÊN CÂY]` | Engine A đã đạt (`recheckMoi12dTelemetryConsumer` `4/4` PASS, `0` PII/`0` gửi mạng); UI B gỡ `TELEMETRY_OPTIN_KEY` theo phương án Gaia chốt (**PA2 ẩn V1** hoặc PA1 nối `saveSettings` nhãn cục bộ) khớp `HO-SO-STORE.md`. | `[ ]` |
| **`MỚI-12E`** | ~108 từ ZH lệch thẻ↔ví dụ + `音乐`/`变为` + 144 cặp chưa căn + nhánh `bct`/`nang-cao` | **C** | `f10d2bf4`, `570c23cd`, **`931c774c`** `[ĐỦ ĐK ĐÓNG NGAY]` | `0` `yīn lè`, `0` `变为 biàn wèi`, sửa `207` trường + `38` ca tay + quét nhánh `bct`/`nang-cao` (`8.119` cặp, vá 2 ca `931c774c`); Gate #26 phủ `hanziPrompt/pinyinPrompt` đạt **`unaligned = 0`, `errors = 0`**. | `[ ]` |
| **`MỚI-12F`** *(= `D2`)* | Pinyin/IPA/Romaji tự bật lại ở `.feedback-bar` & tap-to-peek | **B** + **K** | `25177d90`, `c78f3715`, `15979cec` `[ĐÃ LÊN LIVE a0a16c7d]` | Bỏ `feedback ? true`, bảo vệ dấu tiếng Việt, chặn race `renderSummary()`; `d2FeedbackAndPeekRespectToggle` (`2/2` PASS `3/3` lượt) + `displayToggleWiringGate` Test 5 PASS. | `[ ]` |
| **`MỚI-12G`** *(= `D12`)* | Nút `✕` hardcode `#/path` + EN/JA mặc định Chặng 4 | **B** + **K** | **`709b84e0`** `[ĐÃ LÊN LIVE a0a16c7d]` | Nối `getFocusBackHref()` (`router.ts` → `AppShell.ts`) về đúng màn trước & tách `LangPathScreen` khỏi `startingLevel` ZH; `d11d12NavAndDefaultStageUi` (`3/3`) + Test 7 PASS. | `[ ]` |
| **`MỚI-12H`** | Lẫn tiếng 6 clip nghi ngờ + tiếng rò khi chuyển route | **C** + **B** | `7558e567`, `63b6ed49`, **`4e2ffd29`** `[ĐÃ LÊN LIVE a0a16c7d]` | Đĩa C: `0/6` bleed, cổng 4 tầng `qa:audio` `17.837/17.837` MP3 & Whisper `90/90` PASS (`audioBlockGates` `24/24`); Runtime B: `stopAllRouteAudio()` trong `router.ts`, `moi12hRouterAudioStop` (`2/2`) PASS. | `[ ]` |

---

## BƯỚC 5 — 5 MỤC UAT MÁY THẬT (`SO-UAT.md` · `CHECKLIST-UAT-MAY-THAT.md`)

| Mã UAT | Hiện tượng | Tab chủ | Commit / Trạng thái | Tiêu chí đạt để ĐÓNG (1 dòng) | Gaia kiểm |
|---|---|---|---|---|---|
| **`UAT-BUG-003`** *(ƯU TIÊN #0)* | Đăng nhập Google quay về nhưng không vào tài khoản (`21:52–21:54`) | **B + A + K + Gaia** | `[LỖI THẬT TRÊN LIVE a870568 — CHẶN LƯỢT 12]` | **User đăng nhập được thật bằng cả Google lẫn SMS trên live** (`https://yubao.online`, vào đúng tài khoản & giữ phiên sau tải lại). | `[ ]` |
| **`UAT-BUG-005`** *(ƯU TIÊN #0)* | Đăng nhập SMS gửi mã thất bại + báo lỗi sai bản chất (`21:52–21:54`) | **B + A + K + Gaia** | `[MỚI BẮT TRÊN LIVE a870568 — CHẶN LƯỢT 12]` | **User đăng nhập được thật bằng cả Google lẫn SMS trên live** (`https://yubao.online`, gửi/nhận OTP vào đúng tài khoản; lỗi thật báo đúng bản chất). | `[ ]` |
| **`UAT-BUG-001`** | Nút gạt Pinyin trong bài nghe vô hiệu | **B** | `2638d6e1`, `58a744a1` `[ĐÃ LIVE a0a16c7d · CHỜ USER]` | `uatPinyinToggleInstant` (`4/4`) PASS + User gạt Pinyin ngay trong bài nghe trên điện thoại (`Mục 2A`) thấy ẩn/hiện tức thì. | `[ ]` |
| **`UAT-BUG-002`** | Pinyin `谁` lệch `shéi`/`shuí` (+ 49 đa âm) | **C** | `fad81a03`, `a870568b` `[ĐÃ LIVE a0a16c7d · CHỜ USER]` | `0` `shuí` / `15` `shéi`, 58 ca đa âm + Whisper `15/15` + `dt2024_zhPolyphoneSentence` PASS + User mở thẻ `谁` trên điện thoại (`Mục 2C`) chỉ thấy `shéi`. | `[ ]` |
| **`UAT-BUG-004`** | `listen-tap` nút `Phiên âm`/`IPA` vô hiệu (3 ngôn ngữ) | **B** + **A** + **K** | `4a603a71`, `508eec7e`, `903fa02f` `[ĐÃ LIVE a0a16c7d · CHỜ USER]` | `qa:display-toggles` (`14/14`) + `listenTapAndAllKindsPhoneticToggle` (`3/3`) PASS, đã lên live `a0a16c7d`, User xác nhận trên điện thoại (`Mục 2B/3B/4B`). | `[ ]` |

---

## BƯỚC 6 — ĐỢT KIỂM LẠI D (`D1 → D12` · ĐỐI CHIẾU LIVE `TAB-B.md` MỤC 2 & MỤC 4)

> *Lưu ý minh bạch:* Hai tệp gốc `RECHECK-LIVE-2026-12-09.md` và `RECHECK-2026-12-09.md` hiện **`chưa lên cây`**. Trọn bộ **25/25 suite DOM/UI Tab B (`81/81` test PASS, `tsc=0`)** đã xác minh trên HEAD `01c4caac` (`aaad1c1f`), và toàn bộ 11/12 mục D (`D1, D2, D4–D12`) đã lên live `a0a16c7d` (`RUN #48325296452`).

| Mục | Nội dung kiểm lại | Tab chủ | Commit / Trạng thái | Tiêu chí đạt để ĐÓNG (1 dòng) | Gaia kiểm |
|---|---|---|---|---|---|
| **`D1`** | Sập lộ trình Trung lỗi IndexedDB + nút `"Về Lộ trình học"` chết | **B** *(cổng K)* | `ef2280d1` `[ĐÃ LIVE a0a16c7d]` | `router.ts` tự `resetDbHandle()` + 3 nút thoát màn lỗi sống kể cả cùng hash `#/path`; `d1RouterErrorRecovery` (`3/3`) + Test 6 PASS + kiểm live mục D1. | `[ ]` |
| **`D2`** | Pinyin/IPA/Romaji tự bật lại ở `.feedback-bar` & peek *(`= MỚI-12F`)* | **B** + **K** | `25177d90`, `c78f3715`, `15979cec` `[ĐÃ LIVE a0a16c7d]` | Đóng đồng bộ cùng `MỚI-12F`: `d2FeedbackAndPeekRespectToggle` (`2/2`) + Test 5 PASS + kiểm live mục D2. | `[ ]` |
| **`D3`** | *(Tệp nguồn `RECHECK-LIVE-2026-12-09.md` **`chưa lên cây`**)* | *Theo tệp gốc Gaia* | `[CHƯA LÊN CÂY — CHỜ TỆP NGUỒN]` | Gaia đối chiếu trực tiếp tên mục `D3` trên tệp gốc `RECHECK-LIVE-2026-12-09.md` (xác nhận có trùng `UAT-BUG-003` hay mở việc riêng). | `[ ]` |
| **`D4`** | Nút micro bài Đọc to im lặng khi bị chặn / không hỗ trợ | **B** | **`79bee85d`** + `aaad1c1f` `[ĐÃ LIVE a0a16c7d]` | `DuoLessonScreen` & `LangLessonScreen` báo tiếng Việt rõ ràng ở cả 3 trạng thái `unsupported` / `denied` / `granted` (`0` nhánh im lặng); `d4SpeakMicStatesUi` (`3/3` ZH+EN) PASS + kiểm live mục D4. | `[ ]` |
| **`D5`** | Bộ đếm tiến độ Tiếng Trung kẹt `0` | **A** | `614f3a95` `[ĐÃ LIVE a0a16c7d]` | Lưu muối `yubao-device-id-v1` + hồi phục `'dev-fallback'`, `yubaoScore.ts` nhận `zh:f0:1..4`/`l1..l18` (`coveragePct >= 1%`), truyền `completedLessonId`; `recheckD5ZhProgressCounters` (`3/3`) PASS. | `[ ]` |
| **`D6`** | Lego lộ đáp án `(ghép từ ...)` & nhảy tổng câu | **A** | `173c7332` `[ĐÃ LIVE a0a16c7d]` | Gỡ 6 chuỗi `(ghép từ ...)` ở `duoSessionGenerator.ts:1261-1308` & cố định `plannedTotal` qua `formatSessionProgressLabel()`; `recheckD6D7SessionIntegrity` (`3/3`) PASS. | `[ ]` |
| **`D7`** | Số liệu accuracy tổng kết mâu thuẫn | **A** | `173c7332` `[ĐÃ LIVE a0a16c7d]` | Thống nhất `computeUnifiedSessionMetrics()` đảm bảo `firstTryAccuracyPct <= accuracyPct` trên cả 3 màn; `recheckD6D7SessionIntegrity` (`3/3`) + `wave3` (`12/12`) PASS. | `[ ]` |
| **`D8`** | Nút `"Giải thích lỗi sâu"` chết / treo `"Đang phân tích…"` | **B** + **K** *(vá flake `6ca67c33`)* | `eb7623c7`, **`6ca67c33`** `[ĐÃ LIVE a0a16c7d]` | Bọc `try/catch/finally` + fallback tiếng Việt cục bộ hoạt động cả offline, tôn trọng công tắc Pinyin/IPA; `d8d9ExplainAndVocabTapUi` (`5/5` lượt `2/2` PASS `6ca67c33`) + kiểm live mục D8. | `[ ]` |
| **`D9`** | Chạm thẻ từ vựng ở màn làm quen & Sổ tay không phản hồi | **B** | `eb7623c7` `[ĐÃ LIVE a0a16c7d]` | Chạm thẻ trên cả 4 màn bật ngay `is-selected`, `aria-pressed="true"` & dòng `"🔊 Đang nghe: ..."` kèm âm thanh; `d8d9ExplainAndVocabTapUi` Test 2 PASS + kiểm live mục D9. | `[ ]` |
| **`D10`** | Dòng `Nghĩa:` chép chính tả lặp Hán tự | **B** | `03c6f497` `[ĐÃ LIVE a0a16c7d]` | `resolveDictationMeaningAndPinyin()` + khiên chặn Hán tự cho 28/28 bài Stage 1–4 chỉ hiện nghĩa tiếng Việt thật; `d10DictationMeaningViUi` (`2/2`) + `yl035DictationUi` (`2/2`) PASS. | `[ ]` |
| **`D11`** | Nhãn thanh điều hướng `"Xếp hạng"` lệch nội dung trang | **B** | **`709b84e0`** `[ĐÃ LIVE a0a16c7d]` | Đổi nhãn `#/leaderboard` trên cả 3 lộ trình sang `"Tiến độ tuần"` (mobile `"Tiến độ"`) khớp trang đích; `d11d12NavAndDefaultStageUi` Test 1 + `dt2005NoFakeLeaderboard` (`2/2`) PASS. | `[ ]` |
| **`D12`** | Nút `✕` về sai trang & EN/JA mặc định Chặng 4 *(`= MỚI-12G`)* | **B** + **K** | **`709b84e0`** `[ĐÃ LIVE a0a16c7d]` | Đóng đồng bộ cùng `MỚI-12G`: `d11d12NavAndDefaultStageUi` Tests 2–3 + `displayToggleWiringGate` (`7/7`) PASS + kiểm live mục D12. | `[ ]` |

---

## PHỤ LỤC GỌN — 7 MÃ NỘI DUNG TAB C, TÍCH HỢP 5 TAB, GỌN SỔ & BỘ LỆNH TỔNG

### A. 7 mã nội dung Tab C & mẫu kiểm giá trị EN/JA sẵn sàng kiểm kèm Lượt 12
| Mã | Tab chủ | Commit / Nguồn | Tiêu chí đạt để ĐÓNG (1 dòng) | Gaia kiểm |
|---|---|---|---|---|
| **`DT2-020`** | **C + K** | `377826d1`, `8478e872` | Đóng gộp cùng `YL-111` (4 WOFF2 `463,17 KB`, `0` thiếu glyph, `qa:fonts` + `qa:fonts:dist` XANH). | `[ ]` |
| **`DT2-025`** | **C** | `f44bf28f` | Chuẩn hoá 565 vị trí biến điệu `一`/`不` âm gốc; `dt2025_yiBuCitation` (`17.705/17.705`, `0` lỗi) PASS. | `[ ]` |
| **`DT2-026`** | **C** | `d862ed16` | Chuẩn hoá 509 vị trí thanh trung tính 25 luật; `dt2026_neutralTone` (`17.705/17.705`, `0` lỗi) PASS. | `[ ]` |
| **`YL-030`** | **C** | `e61da982`, `28da12c8`, **`11ec98ab`** | Phủ `1.314/1.314` IPA EN (`0` lỗi) + kiểm giá trị mẫu phân tầng **100 EN + 100 JA** (`en-ja-100-reading-value-audit.json`): **`0/100`** lệch trọng âm/IPA EN & **`0/100`** lỗi đọc/romaji/furigana JA. | `[ ]` |
| **`YL-017`** | **C** *(K `bd95e9b4`)* | `efc0739d`, `bd95e9b4` | Hạ stage 75 hư từ ZH (`57→S1`, `18→S2`), rò rỉ giảm `205 → 11` (`-94,6%`), đồng bộ DAG `7732f399`, `yl017_functionWordsStage` (`75/75`) + `prereq:check` PASS. | `[ ]` |
| **`YL-150`** | **C** | **`3b52c115`** | Backfill Hán-Việt + cờ giả bạn bè cho **`1.650/1.650`** từ ZH (`33` level 2 + `32` level 1, bảng `unihan-hanviet-map.json` `35,25 KB`), Gate #27 `yl150_zhHanViet` (`0` lỗi) + `audioBlockGates` `25/25` PASS (`yl-150-hanviet-backfill-report.json`). | `[ ]` |
| **`YL-151`** | **C** | **`0fb8a547`** | Backfill `partOfSpeech` (12 nhãn chuẩn), `literalVi` & `usageNoteVi` (`0` thuật ngữ `DT2-008`, `0` mẫu lặp) cho **`1.091`** từ thiếu → **`1.650/1.650` (100%)**, Gate #28 `yl151_zhMetadata` (`qa:readings` `28/28` + `audioBlockGates` `26/26` + `yl099` `3/3` PASS; `yl-151-metadata-backfill-report.json`). | `[ ]` |

*(Bằng chứng tích hợp & chuẩn bị Vòng kiểm nội dung hậu Lượt 12: kiểm tích hợp 5 tab **`129/129` tệp · `529/529` ca PASS** `ddf4f65a`; kiểm cơ học ngân hàng đáp án 3 ngôn ngữ **`23.821` câu · `52→0` lỗi** `52b1dbf1`; xuất `3.090` bài tập `4065954c`; xuất `4.324` từ `0edb77d1`; bảng gộp 4 trụ cột Audio Tab C `c580cfd5`.)*

### B. Chốt gọn sổ kèm Lượt 12 ([DANH-SACH-QUYET-DINH.md](DANH-SACH-QUYET-DINH.md))
- **`Q8` (8 mã đã phủ / trùng ô dù):** đề xuất đóng/rút 1 lượt (`YL-097`, `YL-108`, `YL-129`, `YL-138`; `YL-019`, `YL-101`, `YL-103`, `YL-104`).
- **`Q9(B)` (2 mã hoãn V2):** đề xuất lật `ĐÃ RÚT (HOÃN V2)` cho `YL-031` (`D-09`) và `YL-032` (`D-10`).

### C. Bộ lệnh chạy kiểm 1 lượt cho Gaia
`npx tsc --noEmit` · `npm run prereq:check` · `qa:content` · `qa:readings` · `qa:audio` · `qa:strokes` · `qa:regression` · `qa:profile` · `qa:secrets` · `qa:xss` · `qa:assets` · `qa:anonymity` · `qa:fonts` · `qa:display-toggles` (`14/14`) · `qa:engine-probe` (`25/25`) · `qa:twa` · `qa:domain-tls` · `npm test` · `npm run build` · **`verify-live-deploy` (`P0-3`) & `verify-mirror-parity` (`P0-4`)**.
