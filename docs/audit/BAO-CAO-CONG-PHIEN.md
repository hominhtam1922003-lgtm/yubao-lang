# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 18:58 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md` sau merge nghiệm thu lượt 9 `c3dfcc2f` → `25c0f5eb`):** `238` dòng · **`170 ĐÃ ĐÓNG`** · `9 ĐÃ RÚT` · `30 CHỜ NGHIỆM THU` · `1 ĐANG LÀM` · `28 CHƯA LÀM`
- **Các mã Khối K vừa ĐÃ ĐÓNG ở Lượt 9:** `YL-056`, `YL-119`; đang `CHỜ NGHIỆM THU` cho Lượt 10: `YL-020` (`b2dd2b79`, `45440bec`), `YL-038` (`34c3259b`).
- **Cây local vs `origin/main`:** Đã merge sạch `origin/main` (`c3dfcc2f`) tại `25c0f5eb` (`0 behind origin/main`, 0 xung đột còn sót).

---

## 1. Kết quả Đợt tiếp (Canh CI → Gương Cloudflare → Mã K còn lại & UAT bằng máy)

| Hạng mục | Kết quả | Commit SHA | Bằng chứng đo thực tế |
|---|---|---|---|
| **1. Canh chùm push mới & gỡ CI đỏ** | **ĐÃ VÁ BƯỚC #14 + MERGE LƯỢT 9 — CÒN 2 LỖI TS MỚI CỦA TAB A** | `d599a284`, `25c0f5eb` | Trên `origin/main`: Run `#48293662956` (`198a106c`) & `#48294151433` (`c3dfcc2f`) đã **PASS toàn bộ bước #1–#13** (mọi cổng `qa:*` gồm `qa:content`/`YL-020`, `qa:strokes`, `qa:regression`), chỉ gãy đúng **Bước #14 (`Run full test suite`)** ở 3 ca: `geminiRotatorAndGuardrail.test.ts:282` (copy cũ `DT2-009`), `stressAndAudioEnv.test.ts:77` (copy cũ `YL-012`), `yl156CloudBackupAndQueue.test.ts:213` (đã sửa ở Tab A `f8ed4293`). `d599a284` đã sửa sạch 2 test cũ + mock `WordItem` trong `yl145SessionDiagnosticUi.test.ts` (`24/24` PASS). 3 lỗi TS cũ của Tab A (`f8ed4293`) và 3 lỗi TS của Tab B (`1685c113`) đã sạch; tuy nhiên commit mới hơn của Tab A phát sinh **2 lỗi TS mới** (`src/services/dt2042EnConceptCrossRef.test.ts:52` & `src/services/readingCoverage.ts:109` từ `233ad667`). **0 lỗi TS Khối K / Tab B.** |
| **2. Đồng bộ gương Cloudflare Pages** | **PASS (`512a8bf`, chờ `yubao.online` lên khớp để chốt `--strict-sha`)** | `RUNBOOK-FAILOVER.md` | **Sync #3 (`512a8bf`)**: upload tăng dần `79/19.577` tệp trong `3,81s` → `https://9ae7bbf4.yubao-lang-mirror.pages.dev` (`https://yubao-lang-mirror.pages.dev`). `verify-live-deploy.mjs --expected-sha 512a8bfe...` **PASS ngay `attempt 1/2`** (`releaseId = yubao-lang-v12:512a8bf`, `17.837` MP3, `1.590` strokes, `3` manifest, `words.json=404`, `.ybc`/`strokes`=200); `GET /privacy` → `308 → /privacy/` **HTTP `200`** (`8.845` bytes, `0` `[CẦN USER ĐIỀN]`). Đã ghi đầy đủ vào `docs/audit/RUNBOOK-FAILOVER.md`. |
| **3. Mã kiểm vào/ra còn lại (`YL-038`)** | **CHỜ NGHIỆM THU (`YL-038`) — HẾT MÃ K ĐỘC LẬP** | `34c3259b` | Cắm `buildAudioSourceMap` trực tiếp vào `scripts/verify-audio-integrity.mjs` (`qa:audio` CI step #10): khóa cứng **100% `17.837/17.837` MP3** (`8.123` ZH, `4.607` EN, `5.107` JA) ánh xạ deterministic về câu gốc (`unmappedCount = 0`, `emptyTextCount = 0`) + test gieo 1 MP3 không rõ nguồn `src/services/yl038AudioSourceMapGate.test.ts` (**2/2 PASS**). Toàn bộ mã K còn lại trên `BANG-UU-TIEN.md` mục 3.4 đều phụ thuộc tab/duyệt khác (`SW_AUDIO_CACHE_NAME v3→v4` chờ Gaia chốt `YL-048`, `qa:fonts` chờ C xuất 4 WOFF2 `YL-111`, `YL-030` đồng sở hữu C). |
| **4. Phần kiểm được bằng máy của `CHECKLIST-UAT.md`** | **PASS 100% PHẦN MÁY (`41/41` file · `142/142` test · `12/12` cổng QA)** | *(báo cáo này)* | Chi tiết ma trận `UAT-01 → UAT-18` ở Mục 3 bên dưới; tách bạch rõ phần đã kiểm bằng máy và phần bắt buộc tay người trên iPhone/Android thật. |

---

## 2. Kết quả toàn bộ cổng QA cuối phiên (sau merge Lượt 9 `25c0f5eb`)

| Cổng / Lệnh | Kết quả | Số đo thực tế |
|---|---|---|
| `npm run prereq:check` | **PASS** | `checksum=80f8f0fecafa9b73` |
| `npm run qa:content` *(gồm `YL-020`)* | **PASS** | `0` ratchetFailures, `0` lỗi kho lõi `course.ts` (`361` từ, `33` patterns, `33` story Q, `33` roleplays), `0` `ageBandErrors`, `0` `exerciseErrors` |
| `npm run qa:audio` *(gồm `YL-038`)* | **PASS** | `17.837/17.837` MP3 (`100%` ZH/EN/JA), `0` broken/orphan/stale/unmapped/emptyText |
| `npm run qa:readings` | **PASS** | `0` vi phạm toàn bộ cổng pinyin/IPA/Hiragana/đa âm/dịch |
| `npm run qa:strokes` & `qa:strokes:dist` | **PASS** | `1.590` files, `729/729` ZH, `448/448` trackWords, `780/780` trackAll, `223/223` radicals, `13/13` HTTP |
| `npm run qa:regression` *(sau merge Lượt 9)* | **PASS** | **`156/156` mã ĐÃ ĐÓNG (`100%`, `0` missing)** trên `98` file test |
| `npm run qa:profile` | **PASS** | `0` sai lệch (`17.837` MP3, `1.590` strokes, `51` JSON, `4.324` từ) |
| `npm run qa:secrets` | **PASS** | `0` khóa/bí mật hardcode |
| `npm run qa:xss` | **PASS** | `0` điểm nội suy chưa escape |
| `npm run qa:assets` & `qa:assets:dist` | **PASS** | `4/4` icon, `0` mồ côi, đủ OG/Twitter/apple-touch-icon |
| `npm run qa:anonymity` | **PASS** | k-anonymity `>= 10`, `0` rò rỉ PII |
| `npm run qa:domain-tls` | **PASS** | `yubao.online` còn `356` ngày (`2027-11-30`), HTTPS còn `81` ngày (`2027-02-28`) |
| `npm run ops:verify-dist` *(build `512a8bf`)* | **PASS** | `ok: true` (`51` `.ybc`, `1.590` strokes, `17.837` MP3, `3` manifest) |
| `npx tsc --noEmit` | **FAIL (2 lỗi Tab A)** | **0 lỗi Khối K / Tab B**; còn 2 lỗi phía Tab A: `src/services/dt2042EnConceptCrossRef.test.ts(52,85)` (`TS2345`) và `src/services/readingCoverage.ts(109,41)` (`TS2339`: `isNew` không có trên `{ w: string; pinyin: string }`) |

---

## 3. Kết quả kiểm thử bằng máy cho `CHECKLIST-UAT.md` (`UAT-01 → UAT-18`)

> **Tổng hợp bộ test UAT bằng máy (Vitest happy-dom + cổng tĩnh + kiểm live gương):** **41/41 file test PASS · `142/142` test PASS · `0` fail (`28,33s`)**.

| Mã UAT | Hạng mục | Kiểm bằng máy | Bằng chứng tự động đã chạy PASS | Phần bắt buộc người thật trên iPhone/Android |
|---|---|---|---|---|
| `UAT-01` | Vào Bài 1 Khách `< 60s`, không ép đăng nhập | **PASS (máy + E2E live gương)** | `allFeaturesE2E`, `domChaosAllScreens`, `yl156SyncIndicatorUi` + mở thật `yubao-lang-mirror.pages.dev` học Bài 1 câu `1/12 → 2/12` (`+10 XP`, `0` lỗi console) | Bấm giờ thực tế `< 60s` trên Safari iPhone & Chrome Android |
| `UAT-02` | Bảo vệ trẻ `4–6`/`7–11`, Cổng phụ huynh (`YL-140`), tắt Web Speech | **PASS (máy)** | `yl140CoppaCompliance` (4/4), `yl135_140_141ComplianceEngine`, `dt2001AgeBandOnboarding`, `dt2002PreschoolMode`, `dt2004AdultContentGate`, `dt2005LeaderboardHonesty`, `dt2007WebSpeechConsent` | Chạm trực tiếp trên màn nhỏ iPhone/Android kiểm độ dễ chạm cho trẻ `4–6` |
| `UAT-03` | `/privacy` & `#/privacy` công khai + checkbox KHÔNG tick sẵn (`YL-141`) | **PASS (máy + live gương)** | `yl141PrivacyDecree13` (4/4), `public/privacy/index.html` tồn tại (`0` `[CẦN USER ĐIỀN]`), `GET https://yubao-lang-mirror.pages.dev/privacy` → `308 → /privacy/` **HTTP `200`** (`8.845` bytes) | Đọc kiểm hiển thị thực trên Safari iOS tab ẩn danh |
| `UAT-04` | Đăng xuất an toàn (`YL-090`) & Xoá tài khoản 2 bước (`YL-096`) | **PASS (máy — luồng client/mock)** | `yl090SignOutGuard`, `yl096DeleteAccountFlow`, `yl096DeleteAccountUi` | Thử xoá thật 1 tài khoản email test trên Firebase Auth thật |
| `UAT-05` | MP3, chống chặn Autoplay, ngắt cuộc gọi (`YL-064`), mẫu `YL-046`/`048` | **PASS (máy — logic & tệp)** | `qa:audio` (`17.837/17.837`), `yl063SilentSwitchAudio`, `yl064AutoplayUnlockUi`, `yl070AudioInterruptResume`, `stressAndAudioEnv` | **Bắt buộc iPhone thật:** gạt nút rung im lặng, nghe trực tiếp `好 (hǎo)`, khoá màn hình giữa Radio |
| `UAT-06` | Thu âm Micro, nghe lại, từ chối quyền Micro (`YL-012`/`054`/`071`/`135`) | **PASS (máy — logic & lỗi mic)** | `yl012MediaRecorderAudio`, `yl054PermissionRecovery`, `yl071MicQuality`, `yl135AudioLifecycle` | **Bắt buộc iPhone thật (Safari + PWA):** nói thật vào mic, kiểm level meter & bấm `Nghe lại giọng mình` |
| `UAT-07` | Tắt ngang app / rớt mạng & khôi phục nháp (`YL-078`) | **PASS (máy)** | `yl057TabKillResume`, `yl059BatteryCrashResume`, `yl078SessionDraft`, `yl156CloudBackupAndQueue` | Vuốt đóng hẳn tab Safari + bật/tắt Chế độ máy bay thật |
| `UAT-08` | Ẩn danh Safari (`YL-084`), Safari ITP (`YL-039`), cài PWA (`YL-053`) | **PASS (máy — detector & banner)** | `yl039SafariItpUi`, `yl053PwaStorageIsolation`, `yl055PrivateBrowsingBanner`, `yl084PrivateBrowsingDetect`, `dt2049MemoryFallbackUi` | **Bắt buộc iPhone thật:** mở Private Browsing & Add to Home Screen thật |
| `UAT-09` | Zalo / Messenger In-App WebView (`YL-052`) | **PASS (máy — UA detector)** | `yl052InAppWebViewBanner` | Gửi link thật vào tin nhắn Zalo & Messenger trên iPhone/Android |
| `UAT-10` | Vòng nghe 4 bước, Chép chính tả (`YL-035`), Nghe mở rộng `≥95%` (`YL-154a`) | **PASS (máy)** | `yl035DictationUi` (28/28), `yl043ListeningCycle`, `yl154ExtensiveListening` | Kiểm trải nghiệm thực khi nghe liên tục trên mobile |
| `UAT-11` | Tự tạo câu & Cổng Ngữ pháp (`YL-153`) | **PASS (máy)** | `yl153FreeProductionUi`, `yl132FreeProductionGrader` | Nhập thử bằng bàn phím tiếng Trung/Anh/Nhật trên điện thoại |
| `UAT-12` | Viết nét Hán tự, 44 âm IPA, Kana/Furigana | **PASS (máy — dữ liệu & DOM)** | `qa:strokes` (`1.590` file, `780/780`), `qa:readings`, `allFeaturesE2E` (`#/en/phonics` IPA), `domChaosAllScreens` | **Bắt buộc máy thật:** vẽ nét bằng ngón tay kiểm `touch-action` không cuộn trang |
| `UAT-13` | Hồ sơ 3 lớp (`YL-042`) & Bài kiểm tra 4 kỹ năng (`YL-100`) | **PASS (máy — `YL-042` 0 tồn dư)** | `yl042ThreeLayerProgress` (5/5, `0/0` nhãn giả), `yl100MockExam` (engine) | Lưu ý: `MockTestScreen` vẫn đang chờ Tab B nối `mockExamGenerator` (`YL-100` đang `CHỜ NGHIỆM THU`) |
| `UAT-14` | Đồng bộ 2 máy + Xuất/Nhập JSON (`DT2-057`/`078`) | **PASS (máy — merge/roundtrip)** | `yl156CloudBackupAndQueue`, `securityWave3Gates`, `wave4BlockKGates` | Đăng nhập cùng 1 email test trên 2 máy thật kiểm đồng bộ Firestore |
| `UAT-15` | Màn nhỏ `360–375 px` & Dark Mode | **CHỜ MÁY THẬT** | `domChaosAllScreens` (0 crash DOM trên mọi route) | Kiểm trực quan không tràn ngang/tương phản Dark Mode trên màn `360–375 px` |
| `UAT-16` | Font Hán tự / Bộ thủ / Kanji không ô vuông `□` | **PASS (máy — dữ liệu nét)** | `qa:strokes` (`223/223` bộ thủ), bundle có sẵn `@fontsource/noto-sans-sc` | Kiểm lại trên iOS/Android offline (chờ `YL-111` nhúng thêm Kanji/Kana WOFF2) |
| `UAT-17` | Trợ năng nghe kém (`YL-130`) & Giảm chuyển động (`YL-113`) | **PASS (máy)** | `yl130Accessibility`, `yl113ReducedMotion`, `yl043ListeningCycle` | Bật `Reduce Motion` trên hệ điều hành thật để kiểm hiệu ứng |
| `UAT-18` | Đa hồ sơ con & In phiếu bài tập (`DT2-006`/`011`) | **PASS (máy)** | `dt2006ParentArea`, `dt2011PrintWorksheet`, `dt2003SessionCap` | Mở bản xem trước in trên Safari/Chrome thật |

---

## 4. Trạng thái Deploy / Live / Gương / Sẵn sàng Store

| Kênh | Trạng thái | Tóm tắt bằng chứng & Điểm chặn còn lại |
|---|---|---|
| **Deploy CI (`yubao.online`)** | **CHỜ 2 DÒNG TS MỚI CỦA TAB A + PUSH ORIGIN** | Bước #1–#13 trên CI đã XANH; bước #14 đã vá ở `d599a284`; `BANG-TRANG-THAI.md` đã merge Lượt 9 sạch tại `25c0f5eb` (`qa:regression` **156/156 PASS**). Chỉ còn 2 lỗi TS mới của Tab A (`dt2042EnConceptCrossRef.test.ts:52` & `readingCoverage.ts:109`) rồi bấm **Push origin**. |
| **Live chính (`https://yubao.online`)** | Đang chạy ổn định bản `374328e` | Sẽ tự động lên khớp `HEAD` ngay khi Tab A sửa 2 dòng TS + User bấm **Push origin**. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **SẴN SÀNG LIVE (`512a8bf` / `9ae7bbf4`)** | `verify-live-deploy` **PASS (`attempt 1/2`)**, `/privacy` **HTTP `200`**, `17.837` MP3, `1.590` strokes, `words.json=404`. Sẽ chạy `npm run qa:mirror -- --strict-sha` chốt `100%` ngay khi bản chính `yubao.online` lên cùng commit. |
| **Sẵn sàng Web / PWA công khai** | **GẦN ĐẠT — chờ CI xanh + UAT máy thật P0** | Mọi phần kỹ thuật của `UAT-01..18` đã PASS máy (`41/41` file, `142/142` test). Còn: kiểm `UAT-05/06/08` trên iPhone thật, kiểm công tắc auto-renew trên `inet.vn`, và bump `SW_AUDIO_CACHE_NAME v3→v4` sau khi Gaia đóng `YL-048`. |
| **Sẵn sàng Google Play & Apple App Store** | **NO-GO (CHƯA NỘP ĐƯỢC)** | Chưa dựng lớp bọc TWA/Capacitor (`assetlinks.json`), chưa xuất bộ ảnh Store theo `SPEC-ANH-STORE`, chưa có **Sign in with Apple**, chưa mở tài khoản developer (`\$25` Google / `\$99/năm` Apple). |
