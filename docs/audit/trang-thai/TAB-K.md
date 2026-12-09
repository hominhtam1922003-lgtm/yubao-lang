# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim và cập nhật trạng thái tại file này; **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

---

## 1. Các mã & hạng mục Khối K đã hoàn tất

| Mã / Hạng mục | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| `YL-038` | **ĐÃ ĐÓNG (Lượt 11 `f33e52b4`)** | `34c3259b` — cắm `buildAudioSourceMap` (`17.837/17.837` MP3, `0` unmapped) vào `qa:audio` CI + `yl038AudioSourceMapGate.test.ts` |
| `YL-048` *(P0 nâng SW audio cache `v3→v4` sau khi Lượt 11 đóng)* | **HOÀN TẤT — CHỜ DEPLOY** | *(commit đợt này)* — nâng đồng bộ `SW_AUDIO_CACHE_NAME` & `AUDIO_CACHE` từ `yubao-lang-audio-v3` → **`yubao-lang-audio-v4`** (`src/config/releaseVersion.ts:12`, `public/sw.js:3`, `securityWave3Gates.test.ts:481`, `audioBlockGates.test.ts:300-302`) để xả sạch cache MP3 cũ của `YL-048`/`YL-073`/`DT2-016` trên máy học viên; `7/7` bộ test (`59/59`) + `tsc=0` PASS |
| `YL-111` *(vế CI Tab K)* | **HOÀN TẤT** | `8478e872` — cắm cứng `npm run qa:fonts` & `npm run qa:fonts:dist` vào `.github/workflows/deploy-pages.yml` + `CHECKLIST-PHAT-HANH.md` (`463,17 KB`, `0` missing glyph) |
| `YL-117` *(nâng parser bắt trọn Lượt 11)* | **PASS `176/176` (`100%`, `0` missing)** | *(commit đợt này)* — vá regex `parseClosedCodesFromBoard()` trong `scripts/verify-regression-gate.mjs` để bắt cả các dòng `ĐÃ ĐÓNG *(Lượt 11: ...)*` (trước đây bỏ sót 10 dòng có chú thích sau `ĐÃ ĐÓNG`, chỉ loại trừ `chấp nhận rủi ro`); toàn bộ **9/9 mã Lượt 11** (`YL-023/038/048/073/100/142/145`, `DT2-027/042`) + `DT2-023` đều đã đăng ký test chạy thật trên `107` file (`176/176` = `100%`) |
| `SPEC-DONG-GOI-STORE` *(Bước 1 K & Bộ kiểm chứng hậu phát hành Store)* | **HOÀN TẤT BƯỚC 1 K** | `ccbacfbc` — `scripts/verify-twa-readiness.mjs` (`npm run qa:twa` PASS `100%`, `qa:twa:live`), `.gitignore` khóa 5 mẫu keystore, `public/.nojekyll`, `public/sw.js:219` offline navigate fallback, `src/services/twaStoreVerifyKit.test.ts` (3/3 PASS), `docs/audit/BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` |
| **Mở khoá CI Deploy (tách 3 file quét nặng)** | **HOÀN TẤT — CHỜ TAB B VÁ `ProfileScreen.ts:110`** | `8ec09f29` — tách 3 file quét nặng (`wave1EngineGuards`, `deepSessionAudit`, `audioBlockGates`) sang bước nối tiếp riêng (`maxForks=1`) + nâng trần `180s`/`90s`; Run `#48308183853` (`647bb583`) PASS bước `#1–#14` và chỉ đỏ bước `#15` (`1/443` test) do đúng 1 dòng `src/screens/ProfileScreen.ts:110` (`loadStageWords(stage).catch(() => [])` vi phạm cổng `DT2-050` trong `blockKReleaseGates.test.ts:353`) — đã bàn giao Tab B |
