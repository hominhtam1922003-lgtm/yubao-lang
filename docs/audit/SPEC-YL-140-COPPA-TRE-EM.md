# ĐẶC TẢ KỸ THUẬT — `YL-140`: TUÂN THỦ BẢO VỆ DỮ LIỆU TRẺ EM QUỐC TẾ (COPPA & CHUẨN TƯƠNG ĐƯƠNG)

- **Người lập:** Tab N (Nghiên cứu / Đặc tả) — **không sửa code**.
- **Ngày lập / Snapshot đối chiếu:** 09/12/2026 (`main` tại commit `05c67759`, sau `DT2-001/002/003/011` ĐÃ ĐÓNG, `DT2-004/005/006/007` CHỜ NGHIỆM THU, và `YL-096` `4081c26d` CHỜ NGHIỆM THU).
- **Mã chính:** **`YL-140`** (**P1** — `SEC-11`: Rủi ro pháp lý dữ liệu trẻ em — COPPA đối với trẻ `< 13` tuổi tại Hoa Kỳ và quy định tương đương như GDPR-K/UK AADC khi phân phối quốc tế hoặc lên App Store/Play Store Kids).
- **Mã liên thông / phối hợp:** `YL-141` ([SPEC-YL-141-NGHI-DINH-13.md](SPEC-YL-141-NGHI-DINH-13.md) — dùng chung `#/privacy` công khai), `YL-135` ([SPEC-YL-135-VONG-DOI-GIONG-NOI.md](SPEC-YL-135-VONG-DOI-GIONG-NOI.md) — vòng đời giọng trẻ `D-13`), `YL-096` (xoá tài khoản triệt để), `DT2-012` (bộ lọc an toàn trẻ em bắt buộc trước khi bật lại AI live).
- **Tài liệu nguồn & luật đã chốt (`D-01 → D-14`):**
  - `docs/audit/BAO-CAO-TONG-HOP.md` (Mục 19 nghiên cứu trẻ em + phụ huynh; 12 mục `KP-01…KP-12`).
  - `docs/audit/SO-LOI-DOT-1.md` (`YL-140`, `D-02`, `D-13`).
  - **Luật bất biến COPPA / Kids-Safe bắt buộc:**
    1. **Cổng tuổi trung lập & tối giản dữ liệu (Neutral Age Gate & Data Minimization):** Không bao giờ thu thập ngày sinh chính xác, giới tính, địa chỉ, ảnh chân dung hay số điện thoại của trẻ em (`ageBand` chỉ lưu 4 khoảng thô `4-6`, `7-11`, `12+`, `adult` — đã chốt ở `DT2-001`).
    2. **Phạm vi áp dụng `< 13` tuổi:** Mọi hồ sơ thuộc nhóm **`4-6`** và **`7-11`** (và mặc định an toàn cho hồ sơ cũ chưa chọn tuổi) được coi là **`isCoppaProtectedChild = true`** — chịu mức bảo vệ nghiêm ngặt nhất (cấm tạo tài khoản không qua Cổng phụ huynh, cấm telemetry/thống kê ẩn danh `D-02`, cấm Web Speech mặc định `DT2-007`, cấm mở liên kết ngoài không qua Cổng phụ huynh, cấm quảng cáo/tracker/chat mở).
    3. **Khóa cứng AI Live (`DT2-012`):** Mọi chế độ AI đối thoại mở (LLM/Voice Call trực tiếp) phải bị **vô hiệu hoá cứng** ở tầng dịch vụ cho hồ sơ `isCoppaProtectedChild === true` cho tới khi có bộ lọc an toàn trẻ em độc lập qua kiểm định `DT2-012`.
    4. **Minh bạch song ngữ cho thị trường quốc tế:** Trang `#/privacy` (`YL-141`) có thêm mục tóm tắt **COPPA / Children's Privacy Notice (English + Tiếng Việt)** để đáp ứng yêu cầu kiểm duyệt App Store / Google Play Families khi phát hành ngoài Việt Nam.

---

## 1. Hiện trạng đo thật trong code (09/12/2026)

| Hạng mục COPPA / Kids-Safe | Trạng thái đo thật trong code | Khoảng trống còn thiếu cho `YL-140` |
|---|---|---|
| Cổng khai báo nhóm tuổi (`DT2-001` ĐÃ ĐÓNG) | `OnboardingScreen.ts` & `ageBandPolicy.ts` lưu 4 khoảng tuổi (`4-6`, `7-11`, `12+`, `adult`), 0 thu thập ngày sinh thật. | Chưa có helper thống nhất `isCoppaProtectedBand(settings)` và chính sách chặn tạo tài khoản đám mây trực tiếp bởi trẻ em mà không qua Cổng phụ huynh! |
| Cổng phụ huynh cho cài đặt nhạy cảm (`DT2-011` ĐÃ ĐÓNG) | `ParentGateModal.ts` đã chặn đổi band, bật Web Speech, xuất/xoá dữ liệu trên `ProfileScreen` & `ForParentsScreen`. | **Lỗ hổng thật:** Nút `"Đăng nhập / Tạo tài khoản"` trong `AppShell.ts:267` và `ProfileScreen.ts:149-151` mở thẳng `AuthModal.ts` **KHÔNG qua `ParentGateModal`** ngay cả khi `ageBand` đang là **`4-6` hoặc `7-11`** → trẻ 8 tuổi có thể tự bấm đăng nhập Google/Email/SMS gửi PII lên Firebase mà không có cha/mẹ! |
| Chặn tracker, quảng cáo, BXH giả, nội dung người lớn (`DT2-004/005`, `YL-138`) | 0 analytics/ads bên thứ ba, CSP chặt, `ageContentGate.ts` chặn nội dung người lớn, `LeaderboardScreen` ẩn đối thủ giả. | Chưa có cổng kiểm tĩnh/tự động kiểm soát **liên kết ngoài (`target="_blank"`, `https://`)** và kiểm soát cờ `telemetryOptIn` (`D-02` / `YL-146`) luôn bị khoá cứng `false` với hồ sơ trẻ. |
| Quyền phụ huynh xem/xuất/xoá dữ liệu (`DT2-006/011`, `YL-096`) | `ForParentsScreen` có xuất JSON + xoá dữ liệu; `YL-096` (`4081c26d`) đã thêm `deleteAccountCompletely()`. | Cần nối nút `deleteAccountCompletely()` vào `ForParentsScreen` (`SPEC-YL-096`) + trang `#/privacy` công khai có mục **Children's Privacy / COPPA Notice** kèm kênh liên hệ phụ huynh. |
| Bộ lọc an toàn AI live (`DT2-012`) | Hiện `src/services/` có **0 file AI live** (AI Tutor đang ở chế độ chờ), nhưng chưa có cờ chính sách chặn cứng ở tầng `ageBandPolicy.ts`. | Thêm cờ cứng `allowLiveAiChat: false` cho mọi band trẻ trong `ageBandPolicy.ts` để khoá chặn bất kỳ PR nào sau này bật lại AI live mà chưa qua `DT2-012`. |

---

## 2. Thiết kế dữ liệu & luồng

### 2.1 Tầng chính sách thống nhất `src/services/childComplianceGuard.ts` (hoặc mở rộng `ageBandPolicy.ts`)

```ts
export interface ChildCompliancePolicy {
  /** True với band '4-6', '7-11', hoặc hồ sơ chưa khai tuổi (an toàn mặc định < 13 tuổi theo COPPA). */
  isCoppaProtected: boolean;
  /** True với mọi nhóm dưới 18 ('4-6', '7-11', '12+'). */
  isMinor: boolean;
  /** Yêu cầu vượt ParentGateModal trước khi mở AuthModal (đăng nhập/đăng ký gửi email/SĐT lên Firebase). */
  requireParentGateForAuth: boolean;
  /** Yêu cầu vượt ParentGateModal trước khi mở bất kỳ link https:// ra ngoài domain app. */
  requireParentGateForExternalLinks: boolean;
  /** Cấm cứng gửi thống kê ẩn danh tập thể (D-02 / YL-146). */
  allowAnonymousTelemetry: false | boolean;
  /** Cấm cứng bật AI chat/call tự do cho tới khi hoàn tất bộ lọc an toàn trẻ em DT2-012. */
  allowLiveAiConversation: boolean;
  /** Mặc định tắt Web Speech gửi Apple/Google (DT2-007). */
  defaultVoiceCloudAllowed: boolean;
}

export function resolveChildCompliancePolicy(settings?: Partial<SettingsRecord> | null): ChildCompliancePolicy;
```

**Bảng ma trận quy tắc cứng:**

| Quyền / Cổng bảo vệ | `4-6` | `7-11` | `12+` | `adult` |
|---|---|---|---|---|
| `isCoppaProtected` | `true` | `true` | `false` | `false` |
| `requireParentGateForAuth` | **`true`** | **`true`** | `false` | `false` |
| `requireParentGateForExternalLinks` | **`true`** | **`true`** | `false` | `false` |
| `allowAnonymousTelemetry` (`D-02`) | **`false` (khoá cứng)** | **`false` (khoá cứng)** | `false` *(chỉ opt-in)* | `false` *(chỉ opt-in)* |
| `allowLiveAiConversation` (`DT2-012`) | **`false` (khoá cứng)** | **`false` (khoá cứng)** | **`false` (khoá cứng)** | `false` *(chưa mở)* |
| `defaultVoiceCloudAllowed` (`DT2-007`) | `false` | `false` | `false` | `true` |

### 2.2 Cổng phụ huynh trước tạo tài khoản cho hồ sơ trẻ (`AppShell.ts`, `ProfileScreen.ts`, `AuthModal.ts`)

1. Xây hàm bọc thống nhất `openAuthModalWithComplianceGate(settings, opts)`:
   - Đọc `resolveChildCompliancePolicy(settings)`.
   - Nếu `policy.requireParentGateForAuth === true` (`4-6` hoặc `7-11`):
     - Mở `openParentGateModal({ actionLabelVi: 'đăng nhập hoặc tạo tài khoản đồng bộ cho hồ sơ trẻ em', requireFresh: true, onPass: () => openAuthModal({ ...opts, isParentalAccountSetup: true }) })`.
     - Trong `AuthModal.ts` khi `isParentalAccountSetup === true`: hiển thị thanh chú thích rõ: *"Dành cho phụ huynh: tài khoản này lưu tiến độ học của con dưới quyền quản lý của cha/mẹ. Không nhập thông tin liên hệ cá nhân của trẻ."*
   - Nếu `policy.requireParentGateForAuth === false` (`12+` hoặc `adult`): mở thẳng `openAuthModal(opts)` như bình thường.
2. Thay toàn bộ điểm mở `openAuthModal(...)` trên `AppShell.ts` và `ProfileScreen.ts` gọi qua `openAuthModalWithComplianceGate(settings, ...)`.

### 2.3 Bổ sung mục **COPPA / Children's Privacy Notice** trên `PrivacyScreen.ts` (`#/privacy`)

- Bên cạnh 6 mục tiếng Việt của `SPEC-YL-141`, bổ sung khối gọn `[data-privacy-sec="coppa-summary"]` (song ngữ Tiếng Việt + English) nêu rõ 5 cam kết bắt buộc của COPPA (16 CFR Part 312):
  1. Không thu thập dữ liệu định danh trực tiếp từ trẻ `< 13` tuổi (không ngày sinh, không quảng cáo hành vi, không mạng xã hội, không chat mở).
  2. Tài khoản đồng bộ do cha/mẹ tạo và quản lý sau Cổng phụ huynh; chế độ Khách hoạt động 100% cục bộ không cần tài khoản.
  3. Bản thu giọng nói chỉ tồn tại trong RAM cục bộ (`0s` trên server Yubao — `D-13`/`YL-135`); Web Speech bên ngoài tắt mặc định cho trẻ (`DT2-007`).
  4. Quyền của cha/mẹ kiểm tra, xuất JSON, rút đồng ý và xoá vĩnh viễn toàn bộ dữ liệu + tài khoản (`YL-096`) bất cứ lúc nào.
  5. Địa chỉ liên hệ phụ huynh (cùng biến `PRIVACY_CONTACT_EMAIL`).

### 2.4 Cổng kiểm tĩnh Kids-Safe / COPPA trong bộ test

- Trong `src/services/yl140CoppaCompliance.test.ts`:
  - Quét toàn bộ `index.html`, `src/main.ts`, `src/screens/`, `src/components/`:
    1. **0** script analytics/ad SDK bên ngoài (`googletagmanager`, `google-analytics`, `fbevents`, `clarity`, `mixpanel`, `amplitude`, `sentry`…).
    2. **0** thẻ `<a>` trỏ ra `https://` bên ngoài `yubao.online` không đi qua `ParentGateModal` trên các màn hình học của trẻ (`DuoLessonScreen`, `LangLessonScreen`, `LearningPathScreen`, `LangPathScreen`, `RadioScreen`, `StoriesScreen`).
    3. Mọi lời gọi mở `AuthModal` từ màn hình trẻ đều đi qua `openAuthModalWithComplianceGate`.

---

## 3. Bước thi công chia theo Tab chủ (`A / B / C / K`)

| Tab | Vai trò | Phạm vi file chính xác | Công việc cụ thể |
|---|---|---|---|
| **B** *(Chủ)* | Cổng phụ huynh cho Auth & trang Privacy COPPA | `src/services/childComplianceGuard.ts` *(mới)*, `src/components/AuthModal.ts`, `src/components/AppShell.ts`, `src/screens/ProfileScreen.ts`, `src/screens/PrivacyScreen.ts` *(phối hợp `YL-141`)*, `src/services/yl140CoppaCompliance.test.ts` *(mới)* | 1. Xây `resolveChildCompliancePolicy()` & `openAuthModalWithComplianceGate()`.<br>2. Chuyển các nút mở `AuthModal` trong `AppShell.ts` & `ProfileScreen.ts` qua cổng phụ huynh khi hồ sơ thuộc `4-6`/`7-11`.<br>3. Bổ sung mục `[data-privacy-sec="coppa-summary"]` song ngữ trên `PrivacyScreen.ts`.<br>4. Viết bộ test `yl140CoppaCompliance.test.ts` (gồm cả quét tĩnh không tracker/không link ngoài trong màn học trẻ). |
| **A** *(Phối hợp nhỏ)* | Khóa cứng cờ chính sách | `src/services/ageBandPolicy.ts` | Đảm bảo cờ `allowAnonymousTelemetry` và `allowLiveAiConversation` luôn trả `false` cho `4-6` & `7-11` (kết nối thẳng với `SPEC-BOT-LOI` `YL-146` và `DT2-012`). |
| **C** | Nội dung/audio | *(Không đụng)* | 0 việc. |
| **K** | Cổng CI | `scripts/verify-regression-gate.mjs` | Đưa `yl140CoppaCompliance.test.ts` vào regression gate và giữ chặt CSP trong `public/_headers`. |

---

## 4. Tiêu chí nghiệm thu định lượng (Gaia kiểm)

1. **Ma trận chính sách 4 nhóm tuổi (`yl140CoppaCompliance.test.ts`):**
   - `4-6` và `7-11`: `isCoppaProtected === true`, `requireParentGateForAuth === true`, `allowAnonymousTelemetry === false`, `allowLiveAiConversation === false`, `defaultVoiceCloudAllowed === false`.
   - `adult`: `isCoppaProtected === false`, `requireParentGateForAuth === false`.
2. **Test DOM chặn trẻ tự tạo tài khoản:** Render `AppShell` và `ProfileScreen` với `ageBand = '7-11'` → bấm nút `"Đăng nhập / Tạo tài khoản"` → **`ParentGateModal` mở ra trước**, **`AuthModal` KHÔNG mở** (0 phần tử `[data-auth-google]` trong DOM cho tới khi vượt phép toán người lớn!).
3. **Test `#/privacy` COPPA:** Route `#/privacy` có đủ khối `[data-privacy-sec="coppa-summary"]` nêu quyền phụ huynh, kênh liên hệ, không cần đăng nhập.
4. **Test tĩnh chống tracker & link ngoài:** 0 script analytics/quảng cáo trong `index.html` & `src/`; 0 link ngoài trần trong các màn hình học của trẻ.
5. **Xanh toàn bộ cổng:** `dt2001AgeBand`, `dt2011ParentGate`, `yl140CoppaCompliance`, `tsc --noEmit`, `npm test`, `npm run build` đều PASS 100%.

---

## 5. Mã phụ thuộc & lưu ý phát hành thị trường ngoài VN

- **Đã có nền:** `DT2-001/002/003/011` (ĐÃ ĐÓNG), `DT2-004/005/006/007` (CHỜ NGHIỆM THU), `YL-096` (CHỜ NGHIỆM THU).
- **Cần hoàn tất kèm:** `YL-141` (`PrivacyScreen.ts`), `YL-135` (vá `AiTutorScreen.ts` & vòng đời RAM giọng nói), và **`DT2-012`** (nếu và chỉ nếu tương lai bật lại AI live).
- **Quyết định thị trường cho chủ sản phẩm:** Nếu giai đoạn đầu chỉ phát hành web phục vụ thị trường Việt Nam, chỉ cần triển khai kỹ thuật theo đặc tả này (chi phí 0 đồng, tương thích hoàn toàn với `YL-141`); chỉ khi phát hành ứng dụng lên US App Store Kids / Google Play Families mới cần thêm kiểm toán pháp lý Verifiable Parental Consent (VPC) theo hướng dẫn FTC nếu có thu thập thêm email phụ huynh.
