# YUBAO BRAIN V2 — PRECHECK REPORT (Phase 0)

- **Ngày kiểm tra:** 2026-12-15
- **Commit gốc:** `b92f092f` (nhánh `main`)
- **Ràng buộc:** 100% 0 đồng, không thêm dependency mới, không phát sinh dịch vụ cloud trả phí, giữ nguyên tương thích ngược toàn bộ dữ liệu người học hiện tại.

## 1. Runtime, Build & Công cụ thực tế
- **Node.js CI (`.github/workflows/*.yml`):** `22` (7 vị trí trên 5 workflow).
- **Node.js máy phát triển:** `26.15.0`.
- **Frontend & Bundler:** Vanilla TypeScript `5.8.3` + Vite `6.3.5` + Vitest `3.1.4` (`happy-dom`, `fake-indexeddb`).
- **Thư viện lõi hiện có (tái sử dụng 100%, 0 dep mới):**
  - `ts-fsrs@^5.1.1` (MIT) — giữ nguyên trên Node 22 CI; chưa nâng `ts-fsrs@6.0.1` (FSRS-7) vì v6 khóa `engines.node >= 24.0.0` và thay đổi toàn bộ API khởi tạo.
  - `idb@^8.0.2`, `firebase@^13.4.0`, `pinyin-pro@^3.29.5`, `hanzi-writer@^3.7.3`, `@capacitor/core@^7.6.11`.
- **Kiểm tra hạn mức cloud (Cloudflare / Firebase):** `NOT_VERIFIED` (không đọc trực tiếp tài khoản billing; do đó mọi nâng cấp Brain V2 chạy **100% cục bộ trên trình duyệt**, không tạo thêm bất kỳ request mạng nền nào).

## 2. Bản đồ đối chiếu 7 Động cơ hiện có trong Repo
1. **Memory Scheduler (FSRS):** `src/services/srsEngine.ts` (2.052 dòng) + `src/services/fsrsOptimizer.ts` (544 dòng, Adam holdout 80/20).
2. **Knowledge Model (IRT):** `src/services/yubaoBrain.ts` (918 dòng, 4 kỹ năng `listen/read/write/speak`, `theta/beta`, `BrainExclusionReason`). **Thiếu:** BKT chi tiết theo từng `skillId` nhỏ.
3. **Prerequisite Graph:** `src/services/prereqGraph.ts` + `scripts/generate-prereq-map.mjs` (`zh=218/32/33`, `en=263`, `ja=259`).
4. **Error Intelligence:** `src/services/errorClassifier.ts` (863 dòng) + `src/services/weaknessProfile.ts` (775 dòng) + `src/services/attemptLogService.ts` (811 dòng). **Thiếu:** bộ đếm nhầm lẫn theo kỹ năng có suy giảm thời gian & giới hạn dung lượng.
5. **Candidate Ranker:** `src/services/learningAdvisor.ts` (329 dòng — đang dùng `if/else` tĩnh). **Thiếu:** bộ xếp hạng xác định giải thích được theo đa trọng số.
6. **Speech Local DSP:** `src/services/toneF0Core.ts` (YIN 16kHz + VAD + 5 trạng thái không đo được) + `src/services/audioQualityAnalyzer.ts`.
7. **Event & Reward Integrity:** `src/services/securityGuard.ts`, `src/services/antiGuessingGuard.ts`, `src/services/db.ts` (`xpByDevice`, `dailyActivityCounts`). **Thiếu:** lớp `eventId` idempotency dùng chung ngăn cộng trùng XP/BKT/Attempt khi retry.

## 3. Nguy cơ Migration & Giới hạn lưu trữ
- `firestore.rules` khóa cứng kích thước tài liệu `backup_v3` `<= 524.288` ký tự (`512 KB`).
- Toàn bộ trạng thái mới (`learningEventIdempotency`, `skillBktEngine`) chỉ lưu cục bộ theo `accountScopedKey` (`DT2-075`), có trần cứng số bản ghi (`<= 250` eventId, `<= 40` kỹ năng BKT/ngôn ngữ, `< 6 KB`), **không sửa tên khóa cũ và không xóa lịch ôn FSRS cũ**.

## 4. Thay đổi tối thiểu theo Phase (Không tạo "2 bộ não song song")
- **Phase 1:** `src/services/learningEventIdempotency.ts` + nối vào `attemptLogService.ts` & `srsEngine.ts`.
- **Phase 2:** Cờ feature flag Brain V2 (`public/flags.json`, `src/config/featureFlags.ts`) + `src/services/memorySchedulerAdapter.ts` (ưu tiên `reviewCapacity` theo `dailyTimeBudgetMinutes`, tuyệt đối không tự hạ `desiredRetention`).
- **Phase 3:** `src/services/skillBktEngine.ts` (BKT thuần TS + Confusion có suy giảm theo thời gian, nối vào `attemptLogService.ts`).
- **Phase 4:** `src/services/candidateRanker.ts` (ranking xác định giải thích được, nối vào `learningAdvisor.ts` sau cờ `brainCandidateRanker`).
- **Phase 5:** Bộ kiểm thử nghiệm thu `src/services/yubaoBrainV2Gate.test.ts` phủ toàn bộ Spec §15.
