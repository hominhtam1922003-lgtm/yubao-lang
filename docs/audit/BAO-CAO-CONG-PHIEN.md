# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 20:02 (+07:00)
- **Trạng thái bảng (`BANG-TRANG-THAI.md` sau merge Lượt 11 `f33e52b4` → `cc45c57c`):** `238` dòng · **`189 ĐÃ ĐÓNG`** · **`11 ĐÃ RÚT`** · `16 CHỜ NGHIỆM THU` · `0 ĐANG LÀM` · `22 CHƯA LÀM`
- **Luật Bảng Mới (đã áp dụng):** đã ghi lên đầu `docs/audit/BANG-UU-TIEN.md` và khởi tạo sổ riêng `docs/audit/trang-thai/TAB-K.md` (KHÔNG tab nào sửa trực tiếp `BANG-TRANG-THAI.md`; chỉ Gaia tổng hợp).

---

## 0. Tóm tắt Trạng thái Phát hành & Sổ Trực Cuốn Chiếu

| Kênh / Lượt | Trạng thái | Số đo thực tế | Điểm chặn cuối / Hành động |
|---|---|---|---|
| **Mở khoá CI Deploy (`deploy-pages.yml`)** | **ĐÃ TÁCH BƯỚC QUÉT NẶNG — 0 TIMEOUT TRÊN `107` FILE · CÒN ĐÚNG 1 DÒNG `ProfileScreen.ts:110` (TAB B)** | Chạy local đúng thứ tự 2 bước CI mới:<br>• **Bước 15b (nối tiếp `maxForks=1`):** **`3/3` file · `26/26` test PASS** (`114,4s`: `wave1EngineGuards` 7/7 [ZH `38,1s`, EN `27,7s`, JA `31,7s`], `audioBlockGates` 17/17 [`8,4s`], `deepSessionAudit` 2/2 [`1,45s`]).<br>• **Bước 15a (song song còn lại):** **`103/104` file · `416/417` test PASS** (`89,8s`, **`0` timeout**).<br>• **Tổng hợp:** **`442/443` test PASS (`99,8%`)**, đã sửa xong `wave4BlockKGates.test.ts:61` (`3/3 PASS`). | **Điểm đỏ duy nhất còn lại (`1/443`):** `blockKReleaseGates.test.ts:353` (`DT2-050`) bắt đúng dòng `src/screens/ProfileScreen.ts:110` (`await loadStageWords(stage).catch(() => [])`) nuốt lỗi im lặng. **Bàn giao Tab B** đổi đúng dòng `110` sang `loadWithVaultFallback(...)` rồi bấm **Push origin** → CI Deploy XANH 100%! |
| **Live chính (`https://yubao.online`)** | **Ổn định bản cũ (chờ CI xanh)** | `yubao-lang-v12:374328e` (`17.820` MP3, `1.588` strokes, `/privacy`=`404`) | Lên khớp `HEAD` ngay khi Tab B vá `ProfileScreen.ts:110` + Push origin (Run `#48306602896` tại `3c5707c8` đỏ trước khi có bản tách bước CI & vá `wave4BlockKGates`/`ProfileScreen`). |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **LIVE & PASS (`89f8149` / `76af2644`)** | `17.837` MP3, `1.590` strokes, `words.json=404`, `/privacy=200` | Đồng bộ lại & chốt `qa:mirror --strict-sha` 100% ngay khi `yubao.online` deploy xanh. |
| **Cổng Regression (`YL-117`)** | **PASS `166/166` (`100%`, `0` missing)** | Quét `107` file test trên bảng Lượt 11 (`189 ĐÃ ĐÓNG`, `11 ĐÃ RÚT`) | `0` mã `ĐÃ ĐÓNG` thiếu test giữ lỗi. |

---

## 1. Phương án Mở khoá Deploy (Cách đã chọn & Số test được nâng/tách)

- **Cách đã chọn (rủi ro thấp nhất — giữ 100% phủ test, 0 skip):** **Tách 3 file quét vét cạn nặng thành bước CI nối tiếp riêng (`--pool=forks --poolOptions.forks.maxForks=1`) + nâng trần timeout riêng theo từng test nặng** (giữ nguyên `npm test` cục bộ chạy đủ `107/107` file).
  - **Lý do:** Trên runner GitHub Actions 2 vCPU, 3 file quét vét cạn (`wave1EngineGuards`, `deepSessionAudit`, `audioBlockGates` — quét `17.837` MP3, `7.067` câu sinh tự động, `4` chặng × `20` seed) tranh chấp CPU/I/O với `104` file happy-dom khác dẫn đến vượt `60s`. Tách chạy nối tiếp loại bỏ hoàn toàn tranh chấp mà không bỏ bất kỳ assertion nào.
- **Số test/file đã tách & nâng trần:**
  - **3 file tách sang bước nối tiếp CI (`26` test):** `src/services/wave1EngineGuards.test.ts` (7), `src/services/deepSessionAudit.test.ts` (2), `src/services/audioBlockGates.test.ts` (17).
  - **4 test quét vét cạn được nâng trần riêng có lý do trong code:** `wave1EngineGuards.test.ts` ZH (`120s → 180s`), EN (`120s → 180s`), JA (`120s → 180s`) và `deepSessionAudit.test.ts` `Round 2A (ZH)` + `Round 2B (EN/JA)` (`default → 90s`).

---

## 2. Rà Sức khoẻ Hạ tầng Định kỳ (Đo trực tiếp 19:45 +07:00)

| Thành phần hạ tầng | Trạng thái | Hạn / Số đo thực tế | Cảnh báo / Lưu ý |
|---|---|---|---|
| **Tên miền `yubao.online` (`YL-120`)** | **AN TOÀN** | Hết hạn **`2027-11-30`** (**còn `355,97` ngày**), `client transfer prohibited`, nhà đăng ký **iNET (`inet.vn`)** | User xác nhận tay công tắc Auto-Renew trên `inet.vn` trước `01/10/2027`. |
| **Chứng chỉ HTTPS TLS (`YL-121`)** | **AN TOÀN** | `issuerCN = YR1`, hết hạn **`2027-02-28`** (**còn `81,01` ngày**) | Tự gia hạn GitHub Pages; giám sát mỗi 6h qua `monitor-live.yml`. |
| **Token Cloudflare Pages (`YL-119`)** | **AN TOÀN** | `status = active`, **`expires_on = null`** (không hạn cắt); quyền `Pages Edit` + `Zone Read` (`403` DNS — đúng đặc quyền tối thiểu) | Khuyến nghị gắn `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` vào GitHub Secrets. |
| **6 Secret Firebase GitHub (`YL-134`)** | **ĐỦ 6/6 TRONG WORKFLOW** | `deploy-pages.yml:55–60` nối đủ 6 biến `VITE_FIREBASE_*`; `qa:secrets` **PASS (`0` bí mật trên `291` file)** | Không có khóa rò trong mã nguồn. |
| **Firestore Rules chỉ-Lang (`DT2-053`)** | **NGUYÊN VẸN 100%** | `firestore.rules` (34 dòng): chỉ cho chính chủ `uid` trên `backup_v3` `<= 524.288` ký tự (`keys().hasOnly(['json','updatedAt'])`) + default-deny toàn phần | Nguyên vẹn, không mở rộng phạm vi ngoài Lang. |

---

## 3. Bộ Kiểm Chứng Sau Phát Hành Store (`SPEC-DONG-GOI-STORE.md`) & Hàng chờ K

- **Đã hoàn tất 100% Bước 1 Khối K + Bộ kiểm chứng hậu phát hành Store:**
  - `scripts/verify-twa-readiness.mjs` (`npm run qa:twa` **PASS 100%**, `npm run qa:twa:live` kiểm manifest/icons/privacy/assetlinks 2 đầu + `--check-dal`).
  - Khóa 5 mẫu keystore trong `.gitignore`, tạo `public/.nojekyll`, gia cố fallback offline navigate tại `public/sw.js:219`, thêm `src/services/twaStoreVerifyKit.test.ts` (**3/3 PASS**) và `docs/audit/BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md`.
- **Hàng chờ còn lại của K:** `YL-048` vừa đóng Lượt 11 → nâng `SW_AUDIO_CACHE_NAME v3→v4` (`releaseVersion.ts:11`, `sw.js:3`, `securityWave3Gates.test.ts:481`, `audioBlockGates.test.ts:296-298`) thực hiện ở lượt ngay kế tiếp.
