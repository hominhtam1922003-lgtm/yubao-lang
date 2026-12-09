# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:47 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, bàn giao & ma trận cổng Lượt 12 của Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Cổng Nối Dây 3 Ngôn Ngữ

| Kênh | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Deploy CI (`deploy-pages.yml`)** | **RUN `#48313964402` (`9f91e3ed`) XANH 100% · ĐÃ TÁCH CẤU TRÚC 3 BƯỚC QUÉT NẶNG** | **Run #1 XANH:** `#48313964402` (`9f91e3ed`, chứa bản vá `prereq-map.json` `0d01700f`) đạt **`build: completed/success` + `deploy: completed/success`** (`#5 prereq:check` = `0,0s`, `#16 parallel` = `46,0s`, `#17 sequential` = `47,0s`). **Tối ưu cấu trúc bước 16/17 (không giảm độ phủ):** tách 3 bộ quét nặng thành **3 bước nối tiếp cô lập heap riêng** (`--pool=forks --poolOptions.forks.maxForks=1`, `timeout-minutes: 5`/bước): `wave1EngineGuards.test.ts` (~`87,2s` local), `deepSessionAudit.test.ts` (`2,83s` local, `2.357` ZH + `4.710` EN/JA câu, `bugs=0`), `audioBlockGates.test.ts` (`~13s` local); đồng thời cắm `qa:readings` + `qa:display-toggles` lên đầu pipeline. *(Run `#48315608006` tại `a870568b` đang chạy tới Bước `#16`; sau Push commit mới của Tab K sẽ khóa chuỗi xanh liên tiếp với cấu trúc mới.)* |
| **Live chính (`https://yubao.online`)** | **LIVE KHỚP `9f91e3ed` — PASS `attempt 1/3` (+ GCP Referrer `HTTP 200`!)** | `node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha 9f91e3ed...` **PASS ngay `attempt 1/3`**: `releaseId = yubao-lang-v12:9f91e3e`, `audioCacheName = yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `words.ybc=200`. Đồng thời xác minh live **`Referer: https://baobao-b23ad.firebaseapp.com/` đã đổi từ `403` → `HTTP 200 OK`** trên `identitytoolkit/v3/relyingparty/getProjectConfig` (cùng bản `42a845c7` `signInWithRedirect` đã lên live ở `9f91e3e`!). |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **SYNC #6 (`596b2f25`, `v4`) — `qa:mirror` PASS 100% (`0` sai lệch)** | Upload tăng dần `62/19.595` tệp trong `2,38s` → `https://596b2f25.yubao-lang-mirror.pages.dev`. **`verify-mirror-parity` chuẩn = PASS `exit=0` (`0` sai lệch 9/9 trường**, `swSha256 = 59066ef2...`, `audioCacheName = yubao-lang-audio-v4`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, `sampleAudioMp3Status = 200` `11.756 B`). Riêng **`--strict-sha`** ghi nhận đúng 3 trường lệch dự kiến khi build cục bộ (`commitSha` `b3457a8` vs `9f91e3e` do commit song song tại local; `indexSha256`/`bundleDigest` do 6 secret `VITE_FIREBASE_*` chỉ có trên CI; gắn 2 secret `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` vào GitHub Secrets sẽ chốt `--strict-sha` 100% tự động). Đã ghi sổ vào `docs/audit/RUNBOOK-FAILOVER.md`. |
| **Cổng Nối Dây Hiển Thị 3 Ngôn Ngữ (`qa:display-toggles`)** | **PASS `2/2` FILE · `8/8` TEST (`9,23s`) — ĐÃ CẮM CHẶN DEPLOY CI** | [displayToggleWiringGate.test.ts](file:///c:/Users/Administrator/Documents/GitHub/yubao-lang/src/services/displayToggleWiringGate.test.ts) + `uatPinyinToggleInstant.test.ts` chạy qua `npm run qa:display-toggles` ngay trong `.github/workflows/deploy-pages.yml`: kiểm DOM thật bằng **dữ kiện thật cả 3 ngôn ngữ** (**ZH** Pinyin `>= 4` dạng bài gồm Nghe thuần `listen-hanzi` & khóa `tone-quiz`, **EN** IPA `/.../` `>= 3` dạng bài gồm `mistakes`, **JA** Romaji/Furigana `>= 3` dạng bài gồm `mistakes`) + kiểm tĩnh toàn bộ `11` nhánh ZH / `7` nhánh EN+JA + **ca gieo lỗi thử răng** (rút `effectiveShowPy`/`effHints` → cổng báo ĐỎ chặn deploy ngay). |
| **Cổng Regression (`YL-117`)** | **PASS `176/176` (`100%`, `115` file test)** | `npm run qa:regression` PASS `0` thiếu mã sau khi thêm các file test mới. |

---

## 1. Chi tiết xử lý 3 việc Đợt mới

1. **Ưu tiên số 1 — Dứt điểm cấu trúc CI Bước 16/17:**
   - Chọn phương án **ít rủi ro nhất và giữ nguyên 100% độ phủ kiểm thử**: không cắt bớt seed quét, không nới timeout toàn cục; tách bước quét nặng gộp 3 file thành **3 bước nối tiếp cô lập tiến trình/heap riêng** (`wave1EngineGuards.test.ts`, `deepSessionAudit.test.ts`, `audioBlockGates.test.ts`), mỗi bước chạy `--pool=forks --poolOptions.forks.maxForks=1` kèm trần bước rõ `timeout-minutes: 5`, và đưa `npm run qa:readings` lên đầu pipeline.
   - Đã đạt Run #1 xanh (`#48313964402` `9f91e3ed`); Run `#48315608006` (`a870568b`) đang chạy; sau khi User bấm **Push origin** commit đợt này, CI sẽ khóa mốc **2+ run liên tiếp xanh toàn tuyến** với cấu trúc tách bước mới.
2. **Xác nhận live + đồng bộ gương Sync #6 + kiểm parity:**
   - Live `https://yubao.online` khớp `9f91e3ed` (`verify-live-deploy` PASS `1/3`, `yubao-lang-audio-v4`), Google Cloud API Key Referrer cho `baobao-b23ad.firebaseapp.com` đã về `HTTP 200 OK`.
   - Mirror `https://yubao-lang-mirror.pages.dev` đã đồng bộ Sync #6 (`596b2f25`, `qa:mirror` PASS 100%, ghi nhật ký vào `docs/audit/RUNBOOK-FAILOVER.md`).
3. **Cổng nối dây hiển thị 3 ngôn ngữ (`qa:display-toggles`):**
   - Tạo `src/services/displayToggleWiringGate.test.ts` + script `qa:display-toggles` (`package.json`) + bước chặn deploy trong `.github/workflows/deploy-pages.yml`; xác minh `8/8` test PASS (`9,23s`) phủ đủ ZH Pinyin / EN IPA / JA Romaji-Furigana bằng dữ kiện thật + ca gieo lỗi thử răng.
