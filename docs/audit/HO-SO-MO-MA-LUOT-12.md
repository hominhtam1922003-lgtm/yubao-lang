# HỒ SƠ ĐỀ XUẤT MỞ 2 MÃ MỚI TỪ GHI NHẬN LƯỢT 11 (CHO LƯỢT 12) — YUBAO LANG

- **Người lập:** Tab N (Nghiên cứu / Đặc tả — **không sửa code, không tự thêm dòng vào `BANG-TRANG-THAI.md`**).
- **Ngày lập / Đối chiếu mã nguồn:** 09/12/2026 (`HEAD = e61da982`).
- **Mục đích:** Cung cấp đầy đủ phạm vi cụ thể (`file:dòng`), hiện trạng đo trực tiếp trên đĩa, tiêu chí nghiệm thu đo được, lưu ý tránh gãy test hiện có, và đề xuất tab chủ để **Gaia mở 2 mã chính thức trên `BANG-TRANG-THAI.md` ở Lượt 12**.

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
