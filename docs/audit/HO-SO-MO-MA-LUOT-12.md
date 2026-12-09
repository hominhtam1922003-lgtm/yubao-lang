# HỒ SƠ ĐỀ XUẤT MỞ 8 MÃ MỚI CHO LƯỢT 12 (2 MÃ LƯỢT 11 + CÁC MÃ ĐỢT KIỂM LẠI 09/12) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự thêm dòng vào `BANG-TRANG-THAI.md`**).
- **Ngày lập / Đối chiếu mã nguồn:** 09/12/2026 (bản gốc 2 mã `e61da982`; bổ sung `MỚI-12C/12D/12E` tại `fb77a536`; cập nhật bằng chứng mới nhất `MỚI-12F/12G/12H` & bản vá `4a603a71`/`903fa02f` lúc `~20:58`, `HEAD = 384c5e6a`).
- **Mục đích:** Cung cấp đầy đủ phạm vi cụ thể (`file:dòng`), hiện trạng đo trực tiếp trên đĩa, tiêu chí nghiệm thu đo được, lưu ý tránh gãy test hiện có, và đề xuất tab chủ để **Gaia mở chính thức trên `BANG-TRANG-THAI.md` ở Lượt 12**.

> [!WARNING]
> **THIẾU 2 TỆP NGUỒN TRÊN CÂY REPO (`RECHECK-LIVE-2026-12-09.md` mục `D1–D12` và `RECHECK-2026-12-09.md`):**
> Tab N đã kiểm tra toàn bộ `docs/audit/`, `origin/main` (`770696d7`), và ổ đĩa local lúc `20:56` nhưng **cả hai tệp `RECHECK-LIVE-2026-12-09.md` lẫn `RECHECK-2026-12-09.md` đều không tồn tại trong repo**. Theo luật chống bịa số liệu của Tab N, dưới đây chỉ lập hồ sơ cho các mục **đã được xác minh trực tiếp trên mã nguồn / sổ các tab (`TAB-K.md`, `TAB-B.md`, `TAB-A.md`, `clip-bleed-6-suspects-audit.json`)** và giữ nguyên phần bảng ánh xạ `D1–D12` ở trạng thái **`CHỜ NẠP 2 TỆP NGUỒN`** — ngay khi User/Gaia chép 2 tệp vào `docs/audit/` (hoặc dán nguyên văn vào chat), Tab N sẽ đối chiếu kín 100% `D1→D12` và gắn đúng nhãn `D*` + phân công tab chủ không sót mục nào.

### Tóm tắt 8 hồ sơ đề xuất mở mã Lượt 12 (đã có bằng chứng xác minh trực tiếp trên repo)

| Mã đề xuất | Nguồn phát hiện | Vấn đề cốt lõi | Tab chủ đề xuất | Trạng thái hiện tại |
|---|---|---|---|---|
| **`MỚI-12A`** | Ghi nhận Lượt 11 | 3 token IPA Anh-Anh `ɒ` lọt trong `adaptiveLessonGenerator.ts` | **Tab A** *(+ K)* | **ĐÃ VÁ (`22807059` + `105a3b93`) — mở & đóng ngay** |
| **`MỚI-12B`** | Ghi nhận Lượt 11 | ~52 vị trí văn hành chính / lộ thuật ngữ kỹ thuật ngoài phạm vi `DT2-009` trên 5 file | **Tab A + Tab B** *(+ K)* | Chờ Gaia mở mã (P2) |
| **`MỚI-12C`** | **`RECHECK-2026-12-09.md`** | `translate-to-target` chết nút Phiên âm/IPA + `pattern-cloze` chỉ đạt một nửa *(liên thông `UAT-BUG-004` `listen-tap`)* | **Tab B** *(+ **Tab A** `903fa02f` + cổng **Tab K**)* | **ĐÃ VÁ (`4a603a71` + `903fa02f`, `3/3` PASS) — mở & đóng sau Push** |
| **`MỚI-12D`** | **`RECHECK-2026-12-09.md`** | Công tắc *"thống kê ẩn danh"* ở `ProfileScreen.ts` là **công tắc giả** — mặt công tắc UI ghi khoá mồ côi (**Tab B**) & phía thiếu consumer (**Tab A**) | **Tab B (mặt công tắc) + Tab A (thành phần tiêu thụ)** | Chờ Gaia mở mã & chốt PA1/PA2 (P1) |
| **`MỚI-12E`** | **`RECHECK-2026-12-09.md`** | ~108 từ tiếng Trung lệch cách đọc thẻ↔ví dụ + **2 lỗi pinyin cứng** (`音乐 "yīn lè"`, `变为 wéi/wèi`) | **Tab C** | Chờ Gaia mở mã (P1) |
| **`MỚI-12F`** | **Đợt kiểm lại live (`TAB-K.md` Lớp `(a)`)** | Nút gạt Phiên âm/IPA/Pinyin bị **tự bật lại trong khung phản hồi `.feedback-bar`** sau khi trả lời dù người học đang chủ động gạt `Tắt` | **Tab B** *(cổng **Tab K** Test 5 đang bắt đỏ CI)* | **ĐANG BẮT ĐỎ CI (`qa:display-toggles`) — P0/P1** |
| **`MỚI-12G`** | **Đợt kiểm lại live (`TAB-K.md` Lớp `(c)`)** | Nút quay lại **`✕`** trong bài học hardcode `backHref: '#/path'` thay vì quay về đúng màn vừa đứng (`#/review`, `#/profile`, ...) | **Tab B** *(cổng **Tab K** Test 7 đang bắt đỏ CI)* | **ĐANG BẮT ĐỎ CI (`qa:display-toggles`) — P0/P1** |
| **`MỚI-12H`** | **Đợt kiểm lại live (`clip-bleed-6-suspects-audit.json`)** | Tiếng lẫn giữa các màn hình khi chuyển route trên live (`router.ts` chưa gọi dừng audio/WebSpeech toàn cục khi chuyển trang; **vế file đĩa Tab C đã xác minh sạch `6/6` clip & `0` bleed trên `17.837` MP3**) | **Tab B** *(vế đĩa **Tab C** đã xác minh sạch)* | Chờ Gaia mở mã / gắn đúng mã `D*` (P1) |

---

## HỒ SƠ 1 (`MỚI-12A`) — 3 token IPA kiểu Anh-Anh `ɒ` lọt trong `adaptiveLessonGenerator.ts` (ngoài vùng quét `DT2-018`)

### 1.1 Nguồn phát hiện & Bản chất vấn đề
- Khi đóng `DT2-018` ở Lượt 10, cổng `verify-content-readings.mjs` và test hồi quy `wave10ContentRegressionGates.test.ts` chỉ quét `content/en/stage-*/words.json` và `src/data/lang/englishCourse.ts` (còn đúng 1 ký hiệu `ɒ` có chủ đích giải thích UK/US tại `englishIpaData.ts:38`).
- Quét toàn bộ `src/**/*.ts` cho thấy vẫn còn **đúng 3 token `ɒ` không có chủ đích** nằm trong trường `reading` hiển thị cho người học tại `src/services/adaptiveLessonGenerator.ts`:
  1. **`src/services/adaptiveLessonGenerator.ts:77`** (`en.optimal[0]`, `target: 'Could I have an iced coffee, please?'`):
     - Hiện tại: `reading: '/kʊd aɪ hæv ən aɪst ˈkɒfi/'` → chứa **1 token `ɒ`** (`ˈkɒfi`) kiểu RP Anh-Anh *(và ghi nhận phụ: đang thiếu phiên âm từ cuối `please` → `/pliːz/`)*.
     - Chuẩn General American thống nhất với toàn kho EN (`DT2-018` / `YL-030`): **`'/kʊd aɪ hæv ən aɪst ˈkɔːfi, pliːz/'`** *(hoặc `ˈkɑːfi` khớp CMUdict của app)*.
  2. **`src/services/adaptiveLessonGenerator.ts:81`** (`en.challenge[0]`, `target: 'Let us align on the project timeline'`):
     - Hiện tại: `reading: '/lɛt ʌs əˈlaɪn ɒn ðə ˈprɒdʒɛkt ˈtaɪmlaɪn/'` → chứa **2 token `ɒ`** (`ɒn` và `ˈprɒdʒɛkt`).
     - Chuẩn General American thống nhất: **`'/lɛt ʌs əˈlaɪn ɑːn ðə ˈprɑːdʒɛkt ˈtaɪmlaɪn/'`** *(hoặc `ɔːn` cho `on` khớp CMUdict của app)*.
- *(Ghi nhận phụ không bắt buộc mở rộng phạm vi, nên rà tiện tay cùng file: dòng `82` `reading: '/frʌm maɪ pəˈspɛktɪv/'` đang cụt 3 từ sau `'this scales better'` và dùng `pə-` kiểu non-rhotic thay vì `pər-`.)*

### 1.2 Phạm vi cụ thể
- **Tệp dữ liệu/code sửa:**
  1. `src/services/adaptiveLessonGenerator.ts` (dòng `77`, `81`; tiện tay kiểm tra dòng `82` cho đầy đủ câu `reading`).
  2. `scripts/verify-content-readings.mjs` (hoặc cổng kiểm IPA EN đang có) + `src/services/wave10ContentRegressionGates.test.ts`: **mở rộng phạm vi quét ký hiệu `ɒ` phủ toàn bộ `src/services/*.ts` và `src/data/**/*.ts`** (trừ duy nhất whitelist có tường minh lý do sư phạm tại `src/data/lang/englishIpaData.ts:38`).

### 1.3 Tiêu chí đạt đo được (Gaia kiểm)
1. **Quét tĩnh toàn bộ `src/` (trừ `*.test.ts`):** số lần xuất hiện ký tự `ɒ` = **đúng `1` vị trí duy nhất** là `src/data/lang/englishIpaData.ts:38` (bảng đối chiếu IPA giải thích sự khác nhau Anh-Anh / Anh-Mỹ); tại `src/services/adaptiveLessonGenerator.ts` = **`0` token `ɒ`**.
2. **Kiểm khớp phiên âm mẫu:** dòng `77` & `81` trong `adaptiveLessonGenerator.ts` dùng đúng âm General American (`/kɔːfi/` hoặc `/kɑːfi/`, `/ɑːn/` hoặc `/ɔːn/`, `/ˈprɑːdʒɛkt/`), khớp hệ ký hiệu toàn kho `YL-030`.
3. **Cổng giữ lỗi chống tái phát (`YL-117`):** có test gieo lỗi chứng minh nếu xuất hiện ký tự `ɒ` mới trong bất kỳ file `src/services/*.ts` nào ngoài whitelist thì test/QA trả **FAIL (`exit 1`)**.
4. **Cổng chung:** `npm run qa:readings`, `npm test`, `npm run build` đều PASS.

### 1.4 Đề xuất Tab chủ & Mức độ
- **Tab chủ đề xuất:** **Tab A** *(vì `adaptiveLessonGenerator.ts` là engine thuộc Khối A; phối hợp **Tab K** nếu cần cập nhật whitelist trong `wave10ContentRegressionGates.test.ts`)*.
- **Công sức:** **Nhỏ** (~15–20 phút). **Mức độ đề xuất:** **P2** (nhất quán chuẩn IPA toàn app, không chặn ra mắt).

---

## HỒ SƠ 2 (`MỚI-12B`) — ~52 vị trí văn hành chính / thuật ngữ kỹ thuật lộ người dùng ngoài phạm vi `DT2-009`

### 2.1 Nguồn phát hiện & Kiểm đếm trực tiếp trên 5 tệp (`HEAD = e61da982`)
- `DT2-009` (ĐÃ ĐÓNG ở Lượt 10) mới xử lý thông báo lỗi của `recorder.ts`, `speechScore.ts`, và `aiGuardrail.ts`, với danh sách cấm tĩnh 5 cụm (`dt2009FriendlyErrors.test.ts:20-26`).
- Ghi nhận Lượt 11 cho thấy ngoài vùng `DT2-009`, còn **~52 vị trí chuỗi hiển thị cho người dùng** vẫn dùng văn hành chính (`"Vui lòng..."`, `"không hợp lệ"`, `"bị từ chối"`, `"điều kiện trạng thái chưa sẵn sàng"`), câu quy lỗi nhẹ (`"Bạn thao tác hơi nhanh"`), hoặc **lộ thuật ngữ kỹ thuật nội bộ** (`Firestore Rules`, `Firebase Console → Authentication → Sign-in method`, `gói Blaze`, `Authorized domains`, `reCAPTCHA`, `524.288 ký tự / KB UTF-8`, `ngưỡng kẹp biên`, `mã kiểm tra toàn vẹn`, `kiểm định cấu trúc`) tập trung ở đúng **5 tệp**:

| STT | Tệp nguồn | Số vị trí ghi nhận | Dòng đo thực tế trên đĩa & Mẫu lỗi tiêu biểu |
|---:|---|---:|---|
| **1** | `src/services/authService.ts` | **~33** | **`mapFirebaseError()` (`L265–L327`):** `L270` (`Firestore Rules từ chối truy cập · Vui lòng...`), `L272/276/282/285/290/293/295/297/310/312/323` (văn `"Vui lòng..."`, `"Bạn thao tác hơi nhanh"`, `"điều kiện trạng thái đám mây chưa sẵn sàng"`), `L299/301/304/308/312` (lộ thẳng `Firebase Console`, `gói Blaze`, `Authorized domains`, `reCAPTCHA`, `cấu hình Firebase`), `L326` (nối thẳng `(${rawCode})` kỹ thuật ra UI).<br>**Đường đồng bộ/đăng nhập/xoá tài khoản:** `L333` (`Chưa cấu hình khóa Firebase`), `L378` & `L1167` (`524.288 ký tự / KB UTF-8`), `L903` (`không hợp lệ`), `L1124/1129` (`ngưỡng kẹp biên`), `L1305` (`Số điện thoại không hợp lệ`), `L1340/1396/1457/1486` (`Vui lòng...`, `không còn hiệu lực`). |
| **2** | `src/services/securityGuard.ts` | **6** *(+1 dòng `L778`)* | `L421` (`vượt quá giới hạn 512 KB (524.288 ký tự)`), `L436` & `L449` (`Định dạng file sao lưu Yubao Lang không hợp lệ`), `L443` (`Vui lòng cập nhật ứng dụng...`), `L462` (`mã kiểm tra toàn vẹn không khớp`), `L471` (`thiếu mã kiểm tra toàn vẹn nên bị từ chối`), `L475` (`kiểm định cấu trúc & kẹp biên dữ liệu`), `L778` (`vượt trần hợp lệ và đã kẹp biên`). |
| **3** | `src/screens/ProfileScreen.ts` | **~8** | `L253` (`⚠ Lỗi đồng bộ đám mây:`), `L583`, `L666`, `L689` (`Không đồng bộ được.`), `L834` (`File sao lưu vượt quá giới hạn 512 KB (524.288 ký tự) và bị từ chối.`), `L845` (`File sao lưu không hợp lệ hoặc bị hỏng dữ liệu.`), `L849` (`File sao lưu không hợp lệ.`), cùng các chuỗi `syncNotice` hành chính trong màn hình Hồ sơ. |
| **4** | `src/components/SignOutConfirmModal.ts` | **~3** | `L65` (`Chưa thể hoàn tất đăng xuất lúc này — vui lòng thử lại.`), `L87` (`Không kết nối được máy chủ đồng bộ đám mây.`), `L93` / `L124` (lỗi đồng bộ khi đăng xuất thiếu hướng dẫn hành động dịu nhẹ 3 phần). |
| **5** | `src/components/ParentGateModal.ts` | **2** | `L106` (`Để ..., vui lòng giải phép toán nhỏ dưới đây nhằm đảm bảo trẻ không bấm nhầm...`), `L156` (`Kết quả chưa đúng. Vui lòng thử lại với phép toán mới nhé.`). |

### 2.2 Phạm vi cụ thể & Lưu ý tránh làm gãy 4 bài test hiện có
- **Phạm vi viết lại:** toàn bộ ~52 chuỗi thông báo người dùng trên đúng **5 tệp** nêu trên theo chuẩn **mẫu 3 phần thân thiện của `DT2-009`**:
  1. **Chuyện gì đang xảy ra** *(tiếng Việt đời thường, 0 thuật ngữ `Firestore Rules` / `Firebase Console` / `Blaze` / `reCAPTCHA` / `UTF-8` / `kẹp biên` / `524.288 ký tự` — nếu cần chẩn đoán cho dev, chỉ ghi vào `console.warn`, KHÔNG hiện ra màn hình người học)*.
  2. **Trấn an dữ liệu / không đổ lỗi người dùng** *(bỏ `"Bạn thao tác hơi nhanh"`, `"bị từ chối"`, `"không hợp lệ"`, `"Vui lòng..."` cứng nhắc — chuyển sang giọng gần gũi `"Mình thử lại..."` / `"Bạn kiểm tra..."`, khẳng định tiến độ trên máy vẫn an toàn khi mất mạng/đồng bộ lỗi)*.
  3. **1 bước tiếp theo rõ ràng** *(bấm nút gì, đợi bao lâu, hoặc chuyển sang Google/Email / tải file sao lưu)*.
- **Giữ nguyên 100% mã lỗi máy (`code` như `'invalid-format'`, `'cloud-backup-clamped'`, `'permission-denied'`):** chỉ đổi câu hiển thị tiếng Việt (`error` / `warning` / HTML text), tuyệt đối không đổi contract `ok`/`code`/`integrityStatus`.
- **CẢNH BÁO 4 BÀI TEST ĐANG KHỚP CHUỖI CŨ (phải đồng bộ cùng lúc hoặc tách trường hiển thị `userMessageVi` để không làm đỏ CI):**
  1. `src/services/blockKReleaseGates.test.ts:416` (`expect(importUnsigned.error).toContain('thiếu mã kiểm tra toàn vẹn')`)
  2. `src/services/blockKReleaseGates.test.ts:422` (`expect(cloudUnsigned.warning).toContain('chưa có mã kiểm tra toàn vẹn')`)
  3. `src/services/webAppSecAttacks.test.ts:151` (`expect(forgedRes.error).toContain('mã kiểm tra toàn vẹn không khớp')`)
  4. `src/screens/domChaosAllScreens.test.ts:261` (`expect(document.body.textContent).toContain('Số điện thoại không hợp lệ')`)
  *(Khuyến nghị kỹ thuật để tránh đụng bài test bảo mật của Khối K: với `securityGuard.ts`, có thể giữ nguyên lý do kỹ thuật trong trường `reason` hoặc cập nhật 3 assertion sang kiểm `code` / cụm chữ thân thiện mới sau khi thống nhất với Tab K.)*

### 2.3 Tiêu chí đạt đo được (Gaia kiểm)
1. **Quét tĩnh 5 tệp mục tiêu (`authService.ts`, `securityGuard.ts`, `ProfileScreen.ts`, `SignOutConfirmModal.ts`, `ParentGateModal.ts` — trừ comment và `console.*`):**
   - `0` chuỗi hiển thị cho người dùng chứa cụm hành chính/quy lỗi: `"Vui lòng"` / `"vui lòng"`, `"Bạn thao tác hơi nhanh"`, `"bị từ chối"`, `"điều kiện trạng thái"`, `"không hợp lệ"` *(trừ comment/test)*.
   - `0` chuỗi hiển thị cho người dùng lộ tên nội bộ hạ tầng: `"Firestore Rules"`, `"Firebase Console"`, `"gói Blaze"`, `"Authorized domains"`, `"reCAPTCHA"`, `"524.288 ký tự"`, `"UTF-8"`, `"kẹp biên"`, `"mã kiểm tra toàn vẹn"`.
2. **Kiểm hành vi `mapFirebaseError` & `securityGuard`:** mọi mã lỗi chính (mất mạng, hết phiên, SMS lỗi, file sao lưu lỗi/quá lớn) trả chuỗi `> 20` ký tự, giọng thân thiện và có hướng dẫn bước tiếp theo cụ thể; không kèm `(${rawCode})` kỹ thuật thô cho người học cuối.
3. **Cổng giữ lỗi tự động:** mở rộng `src/services/dt2009FriendlyErrors.test.ts` (hoặc tạo test riêng cho mã mới) quét cứng 5 tệp trên — gieo lại `"Firestore Rules"` hoặc `"Vui lòng thử lại"` thì test **FAIL (`exit 1`)**.
4. **Cổng chung:** `npm test` (gồm cả `blockKReleaseGates`, `webAppSecAttacks`, `domChaosAllScreens`), `npm run qa:regression`, `npm run build` đều PASS 100%.

### 2.4 Đề xuất Tab chủ & Mức độ
- **Tab chủ đề xuất:** **Tab A + Tab B** *(chia rạch ròi ranh giới file: **Tab A** sửa `src/services/authService.ts` & `src/services/securityGuard.ts`; **Tab B** sửa `src/screens/ProfileScreen.ts`, `src/components/SignOutConfirmModal.ts`, `src/components/ParentGateModal.ts` và mở rộng test DOM; **Tab K** phối hợp đồng bộ 3 assertion chuỗi trong `blockKReleaseGates.test.ts` / `webAppSecAttacks.test.ts` nếu đổi văn `securityGuard.ts`)*.
- **Công sức:** **Vừa** (~1–2 giờ cho cả 2 tab). **Mức độ đề xuất:** **P2** (nâng chất lượng trải nghiệm & văn phong thân thiện trẻ em/phụ huynh, không chặn ra mắt kỹ thuật).

---

## HỒ SƠ 3 (`MỚI-12C`) — `translate-to-target` chết nút Phiên âm/IPA + `pattern-cloze` chỉ đạt một nửa (`RECHECK-2026-12-09.md`)

### 3.1 Nguồn phát hiện & Bằng chứng đo trực tiếp trên `HEAD = a870568b`
- Trong đợt kiểm lại độc lập `RECHECK-2026-12-09.md`, Gaia phát hiện ngoài `listen-tap` (`UAT-BUG-004`), vẫn còn **2 dạng bài khác trong `src/screens/LangLessonScreen.ts`** bị chết hoặc chỉ hoạt động một nửa đối với nút gạt hiển thị **`[data-ls-hints]`** (`IPA: Bật/Tắt` ở Tiếng Anh · `Phiên âm: Bật/Tắt` ở Tiếng Nhật):
  1. **`translate-to-target` chết hoàn toàn nút Phiên âm/IPA (`HEAD:src/screens/LangLessonScreen.ts:1602–1645, 1717–1718`):**
     - Nút gạt `[data-ls-hints]` vẫn được render trên thanh đầu bài học (`HEAD:LangLessonScreen.ts:1717–1718`) và cho phép người học bấm đổi trạng thái `showHints` / `effHints`.
     - Tuy nhiên, khi `q.kind === 'translate-to-target'` (`:1602–1604`, `isListenTap = false`, `toVi = false`), phần thân rơi vào nhánh `else` ở **`:1625–1628`** (chỉ render câu gốc tiếng Việt `q.sentenceVi` + nút `"Nghe gợi ý"`, **`0` dòng đọc `effHints`**), và phần khung ghép thẻ mục tiêu `wbChosen` (**`:1639`**) + kho thẻ `wbPool` (**`:1643`**) chỉ render `${escapeHtml(t.text)}` — **không đọc `effHints` ở bất kỳ vị trí nào**.
     - Hệ quả: người học bấm gạt Bật/Tắt IPA/Phiên âm → nút đổi nhãn nhưng **0 pixel thay đổi trên DOM**.
  2. **`pattern-cloze` chỉ đạt một nửa (`HEAD:src/screens/LangLessonScreen.ts:1550–1568`):**
     - **Nửa ĐẠT (các nút phương án chọn `q.options`, `:1557–1566`):** dòng **`:1562`** có `${effHints && o.sub ? \`<span>${escapeHtml(o.sub)}</span>\` : ''}` — chỉ hiện phiên âm cho nút đáp án nếu `o.sub` có dữ liệu (còn nếu `o.sub` rỗng thì nút đáp án cũng không hiện).
     - **Nửa CHẾT (khung câu mẫu chứa ô trống `q.targetText`, `:1552–1555`):** dòng **`:1553`** chỉ render `${escapeHtml(q.targetText ?? '')}` và dòng **`:1554`** chỉ render `Nghĩa: ${escapeHtml(q.sentenceVi ?? '')}` — **hoàn toàn không đọc `effHints` và không render phiên âm/reading (`clozePromptPh` / `q.reading`) của câu mẫu chứa chỗ trống**! Khi bấm gạt Phiên âm/IPA, toàn bộ câu mẫu phía trên bất động.
- **Cập nhật bằng chứng bản vá đã hạ cánh (`20:55`):**
  - **Tab A (`903fa02f`):** bổ sung `bankTilePhonetics?: Record<string, string>` + `buildZhBankTilePhonetics()` & `buildLangBankTilePhonetics()` cho toàn bộ câu `listen-tap`/`word-bank`/`translate-to-target` trên cả 3 ngôn ngữ ZH/EN/JA.
  - **Tab B (`4a603a71`):** tạo `src/utils/langPhoneticLookup.ts`, nối phiên âm cho từng thẻ `[data-lwb-add]`/`[data-lwb-rm]` (`LangLessonScreen.ts`) & `[data-wb-pick]`/`[data-wb-remove]` (`DuoLessonScreen.ts`), vá trọn `translate-to-target`, `pattern-cloze` (cả câu mẫu lẫn phương án) và `listen-tap` (`UAT-BUG-004`); test DOM thật `listenTapAndAllKindsPhoneticToggle.test.ts` (**3/3 PASS**) + `displayToggleWiringGate.test.ts` Tests 1–4 (**4/4 PASS**) → **sẵn sàng mở & đóng ngay sau khi Push lên live**.

### 3.2 Phạm vi cụ thể
- **Tệp UI & tiện ích (Tab B):**
  1. `src/screens/LangLessonScreen.ts`:
     - Nhánh `pattern-cloze`: bổ sung hiển thị phiên âm câu mẫu (`[data-sentence-phonetic]`) ăn theo `effHints` VÀ đảm bảo mọi phương án chọn có phiên âm (`[data-tile-phonetic]`) ăn theo `effHints` (fallback tra từ điển bài học nếu `o.sub` trống).
     - Nhánh `translate-to-target` (và đồng bộ cùng `listen-tap` `UAT-BUG-004`): hiển thị phiên âm (`[data-tile-phonetic]`) trên mọi thẻ mục tiêu trong `wbPool` và `wbChosen` ăn theo `effHints`; ẩn hoàn toàn khi `effHints === false`.
     - Đảm bảo **mọi `q.kind`** hiển thị nút `[data-ls-hints]` đều có phản hồi DOM thật khi bật/tắt (hoặc nếu một dạng bài chủ đích không có phiên âm ở chế độ gõ tự do thì không hiển thị nút thừa vô hiệu).
  2. `src/screens/DuoLessonScreen.ts` (rà chéo đối xứng cho Tiếng Trung trên toàn bộ `q.kind` hiển thị nút Pinyin `[data-pinyin-toggle]`).
  3. Test DOM tự động bao phủ toàn bộ ma trận `q.kind × 3 ngôn ngữ` (phối hợp **Tab K** gắn thành cổng cứng trong `npm test`).

### 3.3 Tiêu chí đạt đo được (Gaia kiểm)
1. **`translate-to-target` (EN & JA):** khi `effHints = true`, **100%** thẻ mục tiêu trong `wbPool`/`wbChosen` có thể tra phiên âm đều render `[data-tile-phonetic]`; bấm `[data-ls-hints]` sang Tắt → số phần tử `[data-tile-phonetic]` giảm về **`0` ngay tức thì**; bấm lại sang Bật → khôi phục `100%`.
2. **`pattern-cloze` (EN & JA):** khi `effHints = true`, **CẢ HAI phần** đều hiển thị phiên âm — (a) câu mẫu chứa chỗ trống (`[data-sentence-phonetic]`) **VÀ** (b) toàn bộ nút phương án chọn (`[data-tile-phonetic]`); bấm Tắt → cả hai phần về **`0` ngay tức thì**.
3. **Bao phủ ma trận `q.kind × 3 ngôn ngữ` & thử răng (`YL-117`):** test DOM tự động chạy thật trên **mọi `q.kind`** của `LangLessonScreen` (EN/JA) và `DuoLessonScreen` (ZH) xác nhận `0` dạng bài chết nút Phiên âm/IPA/Pinyin (kèm ca gieo lỗi nếu 1 `kind` bỏ sót `effHints`/`showPinyin` thì test **FAIL `exit 1`**).
4. **Cổng chung:** `npx tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

### 3.4 Đề xuất Tab chủ & Mức độ
- **Tab chủ đề xuất:** **Tab B** *(phối hợp **Tab K** nâng cổng kiểm tự động toàn ma trận nút gạt 3 ngôn ngữ)*.
- **Công sức:** **Nhỏ–Vừa** (~30–60 phút; gom làm chung 1 nhịp với `UAT-BUG-004` `listen-tap`). **Mức độ đề xuất:** **P1** (lỗi nhìn thấy trực tiếp trên màn hình bài học của người học).

---

## HỒ SƠ 4 (`MỚI-12D`) — Công tắc *"thống kê ẩn danh"* ở `ProfileScreen.ts` là công tắc giả (2 phía: UI Tab B + thiếu consumer Tab A) (`RECHECK-2026-12-09.md`)

### 4.1 Nguồn phát hiện & Bằng chứng đo trực tiếp trên `HEAD = a870568b`
Kiểm tra trực tiếp mã nguồn khẳng định công tắc *"Đóng góp thống kê ẩn danh"* bị đứt gãy hoàn toàn ở **CẢ HAI PHÍA (UI của Tab B và Engine của Tab A)**:

1. **Phía 1 — Mặt công tắc UI (Tab B, `src/screens/ProfileScreen.ts:162–167, 540–556, 808–821`):**
   - `ProfileScreen.ts:162` tự định nghĩa một khoá `localStorage` cục bộ riêng là `const TELEMETRY_OPTIN_KEY = 'yubao-anonymous-telemetry-optin-v1';`.
   - `ProfileScreen.ts:163–167` đọc công tắc qua `safeScopedGetItem(TELEMETRY_OPTIN_KEY) === '1'` (lọc bằng `resolveAnonymousContentTelemetryOptIn`).
   - `ProfileScreen.ts:808–821` khi người lớn bấm `[data-pr-toggle-telemetry]`, handler **chỉ gọi `safeScopedSetItem(TELEMETRY_OPTIN_KEY, next ? '1' : '0', 'profile:telemetry-toggle')`** và hiển thị thông báo khẳng định `"Đã bật đóng góp thống kê ẩn danh phát hiện câu hỏi hỏng (0 thông tin cá nhân, 0 đáp án gõ tự do)."` — **KHÔNG HỀ gọi `saveSettings({ anonymousContentTelemetryOptIn: next })`!**
   - Quét toàn bộ `src/**/*.ts`: chuỗi `TELEMETRY_OPTIN_KEY` / `'yubao-anonymous-telemetry-optin-v1'` chỉ xuất hiện ở **đúng 4 dòng trong `ProfileScreen.ts`** (`:162, :166, :810, :816`) — **`0` tệp khác đọc khoá này**. Ngay cả trường `settings.anonymousContentTelemetryOptIn` trong `db.ts:129` / `srsEngine.ts:380,427–443` / `authService.ts:591,823–826` / `securityGuard.ts:539–541` cũng **không bao giờ nhận được giá trị từ nút bấm trên `ProfileScreen`**!
2. **Phía 2 — Thiếu thành phần tiêu thụ / consumer (Tab A, `src/services/weaknessProfile.ts:495, 526, 630` & toàn `src/services/`):**
   - Dù Tab A đã xây `resolveAnonymousContentTelemetryOptIn()` (`weaknessProfile.ts:495`), `buildAnonymousTelemetryBatch()` (`weaknessProfile.ts:526`), `detectContentAnomalies()` (`weaknessProfile.ts:630`) và đồng bộ trường `settings.anonymousContentTelemetryOptIn` vào `backup_v3` (`authService.ts:591,823–826`), nhưng quét toàn bộ `src/` và `scripts/` cho thấy:
     - **`buildAnonymousTelemetryBatch()` có `0` lời gọi production** (chỉ gọi trong unit test `src/services/yl146BotGd2Engine.test.ts:297, 299`).
     - **`detectContentAnomalies()` có `0` lời gọi production** (chỉ gọi trong unit test `src/services/yl146BotGd2Engine.test.ts:212`).
     - Không có bất kỳ bộ gom, hàng đợi hay điểm gửi thống kê ẩn danh nào đọc `settings.anonymousContentTelemetryOptIn` lúc app chạy.
   - Hệ quả kép: công tắc trên `ProfileScreen` hứa hẹn một hành vi **hoàn toàn không tồn tại ở runtime** (dễ bị đánh lỗi trung thực giao diện / sai khớp khai báo quyền riêng tư Store theo `D-02` và `HO-SO-STORE.md`).

### 4.2 Phạm vi cụ thể (chia rõ 2 phía Tab B & Tab A — 2 phương án để Gaia chốt khi mở mã)
- **Phương án 1 — Nối thật trọn vòng (chỉ chọn nếu muốn giữ công tắc ở V1):**
  - **Phía Tab B (`src/screens/ProfileScreen.ts`):** xoá bỏ hoàn toàn khoá mồ côi `TELEMETRY_OPTIN_KEY` (`'yubao-anonymous-telemetry-optin-v1'`); đọc trực tiếp từ `resolveAnonymousContentTelemetryOptIn(settings, settings.anonymousContentTelemetryOptIn)` và khi bấm `[data-pr-toggle-telemetry]` phải gọi `await saveSettings({ anonymousContentTelemetryOptIn: next })` (giữ nguyên khoá cứng `false` cho mọi hồ sơ trẻ em / chưa khai tuổi theo `D-02` & `YL-140`). Cập nhật câu mô tả UI trung thực 100% với nơi lưu/tiêu thụ thật.
  - **Phía Tab A (`src/services/weaknessProfile.ts`, `src/services/attemptLogService.ts`, `src/services/authService.ts`):** nối **thành phần tiêu thụ production thật** đọc `settings.anonymousContentTelemetryOptIn` (ví dụ: sau buổi học hoặc trong `maybeRunDailyAttemptLogCompaction()` gọi `buildAnonymousTelemetryBatch()`, lưu/cập nhật vào bản tổng hợp cục bộ ẩn danh / hàng đợi xuất báo cáo bất thường nội dung tuân thủ `k ≥ 10`, `0` PII, không gửi mạng trái `D-14`/`HO-SO-STORE.md`; nếu có gửi về server/Firestore tổng hợp phải cập nhật đồng bộ `HO-SO-STORE.md` & `BIEU-MAU-DATA-SAFETY-PRIVACY.md` trước khi nộp Store!).
- **Phương án 2 — Gỡ/ẩn công tắc giả ở V1 (Khuyến nghị mạnh của Tab N để giữ tuyệt đối `D-14` 0 đồng & sạch khai báo Data Safety Store):**
  - **Phía Tab B (`src/screens/ProfileScreen.ts`):** gỡ/ẩn hẳn khối công tắc `[data-pr-toggle-telemetry]` & khoá mồ côi `TELEMETRY_OPTIN_KEY` ở V1, thay bằng 1 dòng minh bạch tĩnh: *"Mọi thống kê luyện tập chỉ lưu cục bộ trên máy (hoặc đồng bộ riêng vào tài khoản của bạn); ứng dụng không thu thập thống kê người dùng về máy chủ."*
  - **Phía Tab A (`src/services/weaknessProfile.ts`, `srsEngine.ts`, `authService.ts`):** giữ nguyên lõi `buildAnonymousTelemetryBatch` / `detectContentAnomalies` ở trạng thái khoá tắt chờ V2 (tương tự cơ chế khoá cờ `YL-144` / `D-08`), đánh dấu rõ trạng thái chưa mở pipeline thu thập cộng đồng ở V1 và cập nhật test `yl146TelemetryToggleUi.test.ts` tương ứng.

### 4.3 Tiêu chí đạt đo được (Gaia kiểm)
1. **Dứt điểm khoá mồ côi (`0` tồn dư):** quét toàn `src/` có **`0` dòng** chứa `TELEMETRY_OPTIN_KEY` / `'yubao-anonymous-telemetry-optin-v1'`.
2. **Đạt đúng theo phương án Gaia chốt:**
   - *Nếu chọn Phương án 1 (nối thật):* có probe runtime end-to-end chứng minh bấm `[data-pr-toggle-telemetry]` trên `ProfileScreen` (hồ sơ `adult`) → `settings.anonymousContentTelemetryOptIn === true` (vào `backup_v3`) → consumer production của Tab A đọc cờ đó và thực thi thật `buildAnonymousTelemetryBatch()` (trả batch sạch `0` PII); bấm Tắt hoặc chuyển `ageBand = '7-11'` → `settings.anonymousContentTelemetryOptIn === false` và consumer trả `null` / bỏ qua.
   - *Nếu chọn Phương án 2 (ẩn V1):* `0` nút `[data-pr-toggle-telemetry]` trên DOM `ProfileScreen`, `0` lời hứa giả về đóng góp thống kê ẩn danh, và mọi cờ opt-in luôn bị khoá `false`.
3. **Đồng bộ hồ sơ Store:** đối chiếu `HO-SO-STORE.md` & `BIEU-MAU-DATA-SAFETY-PRIVACY.md` khớp `100%` hành vi thực tế của bản build.
4. **Cổng chung:** `npm run qa:anonymity`, `npm test`, `npm run build` PASS 100%.

### 4.4 Đề xuất Tab chủ & Mức độ
- **Tab chủ đề xuất:** **Tab B** *(phía mặt công tắc UI `ProfileScreen.ts`)* **+ Tab A** *(phía thành phần tiêu thụ engine `weaknessProfile.ts` / `attemptLogService.ts` / `authService.ts`)*.
- **Công sức:** **Nhỏ** (~30 phút nếu chọn Phương án 2 ẩn V1) hoặc **Vừa** (~1,5–2 giờ nếu chọn Phương án 1 nối consumer thật). **Mức độ đề xuất:** **P1** (tránh công tắc giả trên màn hình Cài đặt/Hồ sơ trước ngày ra mắt & nộp Store).

---

## HỒ SƠ 5 (`MỚI-12E`) — ~108 từ tiếng Trung lệch cách đọc thẻ↔ví dụ + 2 lỗi pinyin cứng (`音乐 "yīn lè"`, `变为 wéi/wèi`) (`RECHECK-2026-12-09.md`)

### 5.1 Nguồn phát hiện & Bằng chứng đo trực tiếp trên corpus `content/stage-{1..4}/words.json`
Kiểm tra trực tiếp toàn bộ **1.315 từ tiếng Trung** trên `content/stage-{1..4}/words.json` xác nhận đầy đủ cả 2 lỗi cứng lẫn nhóm ~108 từ lệch thẻ↔ví dụ mà Gaia nêu trong `RECHECK-2026-12-09.md`:

1. **2 lỗi pinyin cứng (đã xác minh chính xác tới từng tệp & số dòng):**
   - **Lỗi cứng #1 — `音乐` bị ghi sai thành `"yīn lè"` (3 vị trí trong `content/stage-1/words.json`):**
     - `content/stage-1/words.json:2344` (`w-089 和`), dòng **`7008`** (`w-292 弟弟`), và dòng **`8307`** (`w-353 弟`): câu ví dụ `"弟弟对英语和音乐很有兴趣。"` đang ghi **`"dì di duì yīng yǔ hé yīn lè hěn yǒu xìng qù."`**!
     - Sai cứng cả phụ âm đầu lẫn thanh điệu: `乐` trong `音乐` (âm nhạc) bắt buộc đọc **`yīn yuè`**, không bao giờ đọc `lè` *(trái ngược trực tiếp với chính thẻ `w3-022 音乐` ở `content/stage-3/words.json` ghi `"pinyin": "yīn yuè"` kèm mẹo nhớ `"音乐 (âm nhạc) đọc yuè!"`)*.
   - **Lỗi cứng #2 — `变为` lệch `biàn wéi` ↔ `biàn wèi` ngay trên cùng 1 thẻ (`content/stage-4/words.json`):**
     - `content/stage-4/words.json:3495–3506` (`w4-165 变为`): dòng **`:3497`** thẻ từ ghi `"pinyin": "biàn wéi"` (đúng: `为` trong `变为` = "biến thành, trở thành" đọc thanh 2 `wéi`), nhưng ngay ở dòng **`:3506`** câu ví dụ `"水沸腾后变为蒸汽。"` của chính thẻ đó lại ghi **`"shuǐ fèi téng hòu biàn wèi zhēng qì."`** (sai cứng sang thanh 4 `wèi`).
2. **~108 từ tiếng Trung lệch cách đọc giữa thẻ từ (`word.pinyin`) và câu ví dụ (`examples[].pinyin`):**
   - Đo chéo toàn bộ 1.315 từ với mọi `examples[].pinyin` trên `content/stage-{1..4}/words.json`: ghi nhận **`109` từ có lệch** *(khớp sát con số `108` của Gaia; tính riêng lệch giữa thẻ với `examples[]` của chính thẻ đó đã là **`50` từ**: S1 `18`, S2 `14`, S3 `7`, S4 `11`; tính riêng nhóm từ đa âm tiết `>= 2` chữ có **`64` từ lệch**)*.
   - Phân loại 2 nguyên nhân gốc:
     - **Nhóm A — Lệch quy ước thanh trung tính (`DT2-026`) giữa thẻ và câu ví dụ (chiếm đa số — lỗi nhất quán cần sửa triệt để):** thẻ từ đã chuyển thanh nhẹ theo `DT2-026` nhưng câu ví dụ vẫn giữ nguyên thanh đầy đủ (hoặc ngược lại), ví dụ tiêu biểu: `还是` (`hái shi` vs `hái shì`), `学生` (`xué sheng` vs `xué shēng`), `中学生` (`zhōng xué shēng` vs `zhōng xué sheng`), `早上` (`zǎo shang`/`zǎo shàng`), `晚上` (`wǎn shang`/`wǎn shàng`), `名字` (`míng zi`/`míng zì`), `多少` (`duō shao`/`duō shǎo`), `东西` (`dōng xi`/`dōng xī`), `妈妈/爸爸/姐姐/哥哥/妹妹/爷爷/奶奶`, `地上/路上/里边/外边/那边/后边/上边/东边/南边/下边/前边`, `记住` (`jì zhu`/`jì zhù`), `起来/回来/下来/回去`, `后面/丈夫/大部分/一部分/舒服/夜里/清楚/刚刚/别人`...
     - **Nhóm B — Từ 1 chữ đa âm hợp lệ theo ngữ cảnh** (ví dụ `地`: thẻ `dì` nhưng ví dụ `不停地` đọc `de`; `种`: thẻ `zhǒng` nhưng ví dụ `接种` đọc `zhòng`; `子`: thẻ `zǐ` nhưng ví dụ `兔子` đọc `zi`): không phải lỗi pinyin câu ví dụ, nhưng cần tách rõ bằng whitelist đa âm 1 chữ có ngữ cảnh (hoặc ưu tiên bổ sung câu ví dụ khớp cách đọc của chính thẻ từ để người mới học không bối rối).

### 5.2 Phạm vi cụ thể
- **Tệp dữ liệu sửa (Tab C):**
  1. `content/stage-1/words.json` (`:2344`, `:7008`, `:8307` sửa `yīn lè → yīn yuè`), `content/stage-4/words.json` (`:3506` sửa `biàn wèi → biàn wéi`), và toàn bộ nhóm từ lệch thanh trung tính/đa âm trên `content/stage-{1..4}/words.json` (rà kèm `lessons.json`, `readings.json`, `content/tracks/**` để không còn bản sao cũ).
  2. Kiểm mẫu âm thanh (Whisper `zh`) cho 2 câu chứa lỗi cứng (`弟弟对英语和音乐很有兴趣。` & `水沸腾后变为蒸汽。`): nếu Edge TTS đọc sai `lè`/`wèi` thì sinh lại MP3 theo `YL-073` và chạy `npm run qa:audio`; nếu TTS đã đọc đúng `yuè`/`wéi` thì ghi bằng chứng xác nhận vào báo cáo.
  3. **Đồng bộ DAG (`prereq:generate`):** chạy lại `npm run prereq:generate` & commit kèm `content/prereq-map.json` (tránh lặp lỗi lệch checksum CI Bước 16).
  4. **Dựng cổng kiểm tự động (`scripts/verify-content-readings.mjs` + `audioBlockGates.test.ts`):**
     - Bổ sung ngay 2 luật cứng vào `dt2024_zhPolyphoneSentence`: `音乐 → yīn yuè` (chặn `yīn lè`) và `变为 → biàn wéi` (chặn `biàn wèi`).
     - Thêm cổng mới **`zhCardExampleReadingConsistency`** đối chiếu 1–1 giữa `word.pinyin` và `examples[].pinyin` cho toàn bộ từ đa âm tiết `>= 2` chữ trên `stage-1..4/words.json` (tách riêng whitelist tường minh có lý do cho trường hợp đa âm theo ngữ cảnh như `东西` hướng Đông-Tây vs đồ vật, và từ 1 chữ đa âm hợp lệ).

### 5.3 Tiêu chí đạt đo được (Gaia kiểm)
1. **Sạch 100% 2 lỗi cứng:** quét toàn `content/` & `src/` trả **`0`** lần `yīn lè` (3 dòng `stage-1/words.json:2344,7008,8307` đều là `yīn yuè`) và **`0`** lần `变为` đi với `biàn wèi` (`stage-4/words.json:3506` là `biàn wéi`), kèm xác minh audio 2 câu này đọc đúng `yuè`/`wéi`.
2. **Thống nhất thẻ↔ví dụ trên toàn bộ 1.315 từ ZH:** **`0` từ `>= 2` chữ** lệch quy ước thanh trung tính / pinyin giữa `word.pinyin` và `examples[].pinyin` ngoài whitelist đa âm ngữ cảnh có chứng từ tường minh; báo cáo kiểm đếm chứng minh giảm sạch toàn bộ nhóm ~108 từ lệch từ `RECHECK-2026-12-09.md`.
3. **Cổng giữ lỗi có răng (`YL-117`):** `scripts/verify-content-readings.mjs` + test gieo lỗi chứng minh gieo lại `yīn lè`, `biàn wèi`, hoặc 1 từ 2 chữ lệch thanh nhẹ thẻ↔ví dụ (như `还是 hái shi` vs `hái shì`) thì cổng trả **FAIL (`exit 1`)**.
4. **Cổng chung:** `npm run prereq:check`, `npm run qa:readings`, `npm run qa:audio`, `npm test`, `npm run build` đều PASS 100%.

### 5.4 Đề xuất Tab chủ & Mức độ
- **Tab chủ đề xuất:** **Tab C** *(Âm thanh / Nội dung)*.
- **Công sức:** **Vừa** (~1–1,5 giờ cho chuẩn hoá tự động theo luật `DT2-026` + rà tay các ca đa âm + cắm cổng & `prereq:generate`). **Mức độ đề xuất:** **P1** (lỗi phiên âm hiển thị trực tiếp trên thẻ/ví dụ tiếng Trung dạy người học).

---

## HỒ SƠ 6 (`MỚI-12F`) — Nút gạt Phiên âm/IPA/Pinyin tự bật lại trong khung phản hồi `.feedback-bar` dù người học đã gạt `Tắt` *(Đợt kiểm lại live — Lớp `(a)` trong `TAB-K.md`)*

### 6.1 Nguồn phát hiện & Bằng chứng đo trực tiếp trên cây hiện tại
- Tab K đã dựng Test 5 trong `src/services/displayToggleWiringGate.test.ts` (thuộc cổng chặn deploy `npm run qa:display-toggles`) và **bắt đỏ đúng lỗi thật** (`expected 1 to be +0`):
  - **`src/screens/DuoLessonScreen.ts:1720, 1807`:** dùng biểu thức `effectiveShowPy = feedback ? true : ...`, ép Pinyin tự bật hiện lại ngay sau khi người học bấm kiểm tra đáp án (`.feedback-bar`) dù công tắc Pinyin đang ở trạng thái `Tắt`.
  - **`src/screens/LangLessonScreen.ts:1466, 1543`:** dùng biểu thức `effHints = feedback ? true : ...`, ép IPA/Romaji tự bật hiện lại sau khi trả lời dù người học đã chủ động gạt `Tắt`.

### 6.2 Phạm vi & Tiêu chí đạt đo được
- **Phạm vi sửa (Tab B):** `src/screens/DuoLessonScreen.ts` (`:1720, :1807` + chuỗi `feedback.msg`), `src/screens/LangLessonScreen.ts` (`:1466, :1543` + chuỗi `feedback.msg`) — tôn trọng tuyệt đối trạng thái nút gạt `Tắt` do người học chủ động chọn (không tự bật lại phiên âm trong thẻ hay `.feedback-bar` khi đang `Tắt`).
- **Tiêu chí đạt:** Test 5 (`displayToggleWiringGate.test.ts`) PASS (`0` phần tử phiên âm xuất hiện khi công tắc đang `Tắt` kể cả sau khi trả lời); `npm run qa:display-toggles` đạt đủ **14/14 PASS**; `npm test` & `npm run build` PASS.
- **Tab chủ đề xuất:** **Tab B** *(cổng chặn CI thuộc **Tab K** đã dựng sẵn)*. **Mức độ:** **P0/P1** *(đang chặn cổng `qa:display-toggles` trên CI!)*.

---

## HỒ SƠ 7 (`MỚI-12G`) — Nút quay lại `✕` trong bài học hardcode `#/path` thay vì về đúng mục vừa đứng *(Đợt kiểm lại live — Lớp `(c)` trong `TAB-K.md`)*

### 7.1 Nguồn phát hiện & Bằng chứng đo trực tiếp trên cây hiện tại
- Tab K đã dựng Test 7 trong `src/services/displayToggleWiringGate.test.ts` (`npm run qa:display-toggles`) và **bắt đỏ đúng lỗi thật** (`expected '#/path' to be '#/review'`):
  - **`src/screens/DuoLessonScreen.ts:423, 1520`**, **`src/screens/LangLessonScreen.ts:398, 1320`**, **`src/components/AppShell.ts:759`**: đang hardcode `backHref: '#/path'` nên khi người học đi vào bài từ **`#/review`**, **`#/profile`**, hoặc tab ngôn ngữ khác rồi bấm `✕`, app đẩy bật về `#/path` thay vì trả về đúng trang vừa đứng.
- *(Ghi nhận đối xứng: Lớp `(b)` — nút khôi phục `"Về Lộ trình học"` `[data-router-recover-home]` trên màn hình lỗi `src/router.ts:318–351` — đã được Tab K xác minh **PASS (`89ms`)** ở Test 6 cho cả lỗi tải nội dung `#/duo/unit/2/1` lẫn lỗi cùng hash `#/path`.)*

### 7.2 Phạm vi & Tiêu chí đạt đo được
- **Phạm vi sửa (Tab B):** lưu `previousRouteHash` (có lọc không trỏ về chính bài học/trang lỗi) trong `src/router.ts`, truyền động vào `backHref` của `renderFocusShell` (`src/components/AppShell.ts:759`), `DuoLessonScreen.ts:423, 1520`, và `LangLessonScreen.ts:398, 1320` (fallback `#/path` hoặc lộ trình ngôn ngữ hiện tại khi mở trực tiếp bằng deep-link).
- **Tiêu chí đạt:** Test 7 (`displayToggleWiringGate.test.ts`) PASS (vào bài từ `#/review` / `#/profile` bấm `✕` quay về đúng `#/review` / `#/profile`); `npm run qa:display-toggles` **14/14 PASS**; `npm test` & `npm run build` PASS.
- **Tab chủ đề xuất:** **Tab B** *(cổng chặn CI thuộc **Tab K** đã dựng sẵn)*. **Mức độ:** **P0/P1** *(đang chặn cổng `qa:display-toggles` trên CI!)*.

---

## HỒ SƠ 8 (`MỚI-12H`) — Tiếng lẫn giữa các màn hình lúc chuyển route (`stop-on-navigate`) *(Đợt kiểm lại live — đối chiếu `clip-bleed-6-suspects-audit.json`)*

### 8.1 Nguồn phát hiện & Bằng chứng đo trực tiếp
- **Vế file audio trên đĩa — Tab C ĐÃ XÁC MINH SẠCH 100% (`docs/audit/clip-bleed-6-suspects-audit.json` & `clip-multiburst-bleed-scan.json`):**
  - Quét toàn bộ **6/6 clip nghi ngờ** (`JA-0.1` nguyên âm `あ/い/う/...`, `EN hello`, preview UK, Radio...): **`0`** cross-language bleed, **`0`** YouTube outro, **`0`** lặp `'Hi'`, **`0`** câu Radio thừa, **`0`** collision dùng chung file trên toàn **`17.837`** MP3 (`fullWarehouseCollisionCheck = 0`, `fullWarehouseDurationAnomalies = 0`), **`0`** multi-burst bleed trên **`5.183`** clip ngắn (`clip-multiburst-bleed-scan.json`). Tab C cũng đã cắt `~1,5s` khoảng lặng đuôi Edge-TTS thừa trên nguyên âm JA 0.1 & EN `hello`.
- **Vế runtime chuyển màn hình — xác minh trực tiếp tại `src/router.ts:105–120`:**
  - Khi người học đổi route (`navigate()` trong `src/router.ts:105–120`), router mới chỉ chạy `currentCleanup()` và xoá `.feedback-bar, .yw-guidebook-modal` (**`:118`**), **hoàn toàn không gọi hàm dừng audio/WebSpeech toàn cục** (`stopSpeak()` / `stopLangSpeak()` / `window.speechSynthesis?.cancel()` / dừng mọi `HTMLAudioElement` đang phát). Do đó nếu màn hình trước còn âm thanh đang phát hoặc hẹn giờ phát khi người học chuyển nhanh sang màn hình khác (ví dụ từ ZH sang preview UK, hoặc EN sang JA `あ`), tiếng cũ sẽ lọt sang màn mới.

### 8.2 Phạm vi & Tiêu chí đạt đo được
- **Phạm vi sửa (Tab B):** bổ sung lời gọi dừng sạch mọi nguồn phát âm thanh (`stopAudio` / `stopLangSpeak` / `speechSynthesis.cancel()` + tăng token huỷ mọi timer tự phát của màn cũ) ngay đầu chu kỳ điều hướng tại `src/router.ts:108–120` và cleanup của các màn nghe/Radio/Lab.
- **Tiêu chí đạt:** Test DOM/router chứng minh chuyển route giữa 2 màn hình bất kỳ (ZH → EN, EN → JA, Radio → Path) lập tức gọi `pause()` / `speechSynthesis.cancel()` và **0** âm thanh từ màn cũ phát trễ sau khi route mới đã mount; `npm test` & `npm run build` PASS.
- **Tab chủ đề xuất:** **Tab B** *(vế đĩa **Tab C** đã xác minh sạch `ALL_6_SUSPECT_CLIPS_CLEAN_ON_DISK_ZERO_CLIP_BLEED`)*. **Mức độ:** **P1**.

---

## BẢNG ÁNH XẠ `RECHECK-LIVE-2026-12-09.md` (`D1–D12`) — **`CHỜ NẠP TỆP NGUỒN (KHÔNG BỊA)`**

- **Tình trạng hiện tại (`09/12/2026 20:56`):** Tệp `RECHECK-LIVE-2026-12-09.md` (chứa danh mục `D1–D12` và cột phân công tab chủ gốc của Gaia) và `RECHECK-2026-12-09.md` **chưa được đưa vào `docs/audit/` (cũng không có trên `origin/main` `770696d7`)**.
- **Yêu cầu mở khoá bảng ánh xạ `D1–D12`:** User hoặc Gaia đặt 2 tệp trên vào `docs/audit/` (hoặc dán nội dung vào chat) → Tab N sẽ đối chiếu ngay lập tức **đủ 12/12 mục `D1–D12`** vào các mã sẵn có (`UAT-BUG-003`, `MỚI-12C..12H`, …) và lập hồ sơ mở mã bổ sung cho bất kỳ mục `D*` nào còn chưa có hồ sơ, bảo đảm 0 sót mục trước khi Gaia mở mã ở Lượt 12.
