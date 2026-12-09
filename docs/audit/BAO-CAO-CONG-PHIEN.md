# Báo Cáo Cổng Phát Hành Phiên — Khối K (`yubao-lang`)

- **Thời điểm chốt:** 2026-12-09 21:12 (+07:00)
- **Tuân thủ Luật Bảng Mới:** Trạng thái, rà soát cổng nặng & bàn giao Khối K ghi tại `docs/audit/trang-thai/TAB-K.md`, **không sửa trực tiếp `docs/audit/BANG-TRANG-THAI.md`**.

---

## 0. Tóm tắt Trạng thái Deploy · Live · Gương · Chế độ Chốt Lượt 12

| Kênh / Hạng mục | Trạng thái | Bằng chứng đo thực tế |
|---|---|---|
| **Tuyên bố `"CÂY CUỐI LƯỢT 12 = <hash>"`** | **CHƯA CHỐT — CHỜ TAB B HOÀN TẤT 2 ĐIỂM CHẶN CUỐI + DEPLOY XANH** | Tab A (`D5` `614f3a95`, `D6+D7` `173c7332`, `MỚI-12D` `b54b9f99`) và Tab C (`YL-017` `efc0739d`, `MỚI-12E` `f10d2bf4`, chống lẫn clip `63b6ed49`, hồ sơ F0 `二` `985ad181`) đã hạ cánh. Tab B đã xong `D1` (`ef2280d1`), `D2` (`25177d90`), `MỚI-12C` (`508eec7e`), `D8+D9` (`eb7623c7`), đang thi công `D10` (`d10DictationMeaningViUi.test.ts`), và còn đúng **2 điểm chặn CI**: (1) Bước `#17` `qa:display-toggles` Test 7 (`MỚI-12G` nút `✕` hardcode `#/path`), (2) Bước `#18` `d2FeedbackAndPeekRespectToggle.test.ts:145` (regex Pinyin bắt nhầm chữ tiếng Việt `đúng` sau `173c7332`). Ngay khi Tab B đẩy xong và CI deploy xanh, Tab K sẽ chạy trọn bộ cổng + đồng bộ gương Sync #8 + chốt dòng **`CÂY CUỐI LƯỢT 12 = <hash>`**. |
| **Deploy CI (`deploy-pages.yml`)** | **Run `#48320518420` (`eb7623c7`) đang chạy · `#1–#16` XANH 100%** | 2 run xanh liên tiếp trước đợt D là `#48313964402` (`9f91e3ed`) và `#48315608006` (`a870568b`). Sau bản vá `prereq-map.json` (`bd95e9b4`), toàn bộ Bước `#1–#16` (`prereq:check` `0s`, `qa:content/readings/audio/strokes/regression/profile/secrets/xss/assets/anonymity/fonts`) đã xanh liên tiếp 100% trên mọi push. |
| **Live chính (`https://yubao.online`)** | **AN TOÀN Ở `yubao-lang-v12:a870568`** | `verify-live-deploy` **PASS `attempt 1/4`**, `yubao-lang-audio-v4`, `swSha256 = 59066ef2...`, `51` `.ybc`, `1.590` strokes, `17.837` MP3, `words.json=404`, GCP Referrer `baobao-b23ad.firebaseapp.com` = `HTTP 200 OK`. |
| **Gương dự phòng (`https://yubao-lang-mirror.pages.dev`)** | **Sync #7 (`18a1bdf5`, `770696d`) — đang mới hơn live 1 nhịp** | `verify-mirror-parity` chuẩn **PASS `exit=0` (`0` sai lệch 9/9)**. Sẽ kéo gương về khớp live 100% (Sync #8 + `--strict-sha`) ngay sau deploy xanh bản cuối Lượt 12. |
| **Rà soát cổng nặng / dễ chập chờn (`TAB-K.md` Mục 3)** | **HOÀN TẤT 6 NHÓM + PHƯƠNG ÁN ỔN ĐỊNH** | Đã lập danh sách đo thực tế 6 nhóm (`wave1EngineGuards` `87,2s`, `audioBlockGates` `17,25s` gọi lặp `verifyAllContentReadings` 9+ lần, `newUserFirstLessonE2e` `8,91s`, `displayToggleWiringGate+listenTap` `12,8s`, `learnerSimulation300+domChaosAllScreens` `2,96s/2,84s`, `yl043ListeningCycle` `ECONNREFUSED:3000` + `verify-domain-tls` RDAP) kèm phương án ổn định vào `TAB-K.md` Mục 3. |
| **Hàng chờ vận hành/deploy trên `BANG-UU-TIEN.md`** | **`0` mã `CHƯA LÀM` độc lập của Tab K** | Đối chiếu `BANG-UU-TIEN.md` (`c73c2043`): 7/7 mã `LÀM` còn lại đều thuộc Khối C (`YL-150`/`YL-151` chờ C có dữ liệu backfill để K cắm cổng QA). |
