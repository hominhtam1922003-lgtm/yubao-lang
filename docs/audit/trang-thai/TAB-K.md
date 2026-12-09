# Sổ Trạng Thái Riêng — TAB K (Cổng Phát Hành / An Ninh / CI)

> **Tuân thủ Luật Bảng Mới:** Tab K chỉ ghi claim và cập nhật trạng thái tại file này; **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`** (Gaia tổng hợp khi nghiệm thu).

---

## 1. Các mã Khối K đã hoàn tất & chờ/đã chốt

| Mã | Trạng thái phía Tab K | Commit / Bằng chứng |
|---|---|---|
| `YL-038` | **ĐÃ ĐÓNG (Lượt 11 `f33e52b4`)** | `34c3259b` — cắm `buildAudioSourceMap` (`17.837/17.837` MP3, `0` unmapped) vào `qa:audio` CI + `yl038AudioSourceMapGate.test.ts` |
| `YL-111` *(vế CI Tab K)* | **XONG VẾ K** | `8478e872` — cắm cứng `npm run qa:fonts` & `npm run qa:fonts:dist` vào `.github/workflows/deploy-pages.yml` + `CHECKLIST-PHAT-HANH.md` (`463,17 KB`, `0` missing glyph) |
| `YL-117` *(bảo trì liên tục)* | **XANH 100% (`166/166` / `189 ĐÃ ĐÓNG`)** | `831c39e4` — `wave10ContentRegressionGates.test.ts` khóa `DT2-018/023/027/037`, `YL-023`; `qa:regression` PASS `100%` |
| `YL-048` *(vế bump SW cache `v3→v4`)* | **SẴN SÀNG LÀM NGAY SAU KHI TAB C CHỐT `audioBlockGates.test.ts`** | `YL-048` vừa ĐÃ ĐÓNG ở Lượt 11; cần đổi đồng bộ `releaseVersion.ts:11`, `public/sw.js:3`, `securityWave3Gates.test.ts:481` và `audioBlockGates.test.ts:296-298` (đang tránh đụng file Tab C khi cây còn nhánh khác) |
| `SPEC-DONG-GOI-STORE` *(Bước 1 & Bộ kiểm chứng hậu phát hành Store)* | **XONG BƯỚC 1 K + BỘ KIỂM CHỨNG** | `scripts/verify-twa-readiness.mjs` (`npm run qa:twa` PASS `100%`, `qa:twa:live`), `.gitignore` khóa 5 mẫu keystore, `public/.nojekyll`, `public/sw.js:219` offline navigate fallback, `src/services/twaStoreVerifyKit.test.ts` (3/3 PASS), `docs/audit/BO-KIEM-CHUNG-SAU-PHAT-HANH-STORE.md` |
| **Mở khoá CI Deploy (tách nhóm test quét nặng)** | **HOÀN TẤT — CHỜ PUSH** | Tách 3 file quét vét cạn (`wave1EngineGuards.test.ts`, `deepSessionAudit.test.ts`, `audioBlockGates.test.ts`) thành bước CI chạy nối tiếp riêng (`--pool=forks --poolOptions.forks.maxForks=1`) trong `deploy-pages.yml`, nâng trần riêng `180s` cho `YL-001/002/004` & `90s` cho `deepSessionAudit` (`Round 2A/2B`), sửa copy icon động trong `wave4BlockKGates.test.ts` (`3/3 PASS`). **Bàn giao rõ Tab B:** sửa 1 dòng `ProfileScreen.ts:110` (`loadStageWords(stage).catch(() => [])` vi phạm `DT2-050`) để `blockKReleaseGates.test.ts` xanh 100%. |
