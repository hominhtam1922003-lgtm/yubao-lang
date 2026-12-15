# Báo Cáo Đợt Sinh & Tích Hợp Audio Tiếng Trung Speechify — Lô 1 (Hoàn tất 4/4 đợt)

- **Ngày hoàn tất**: 15/12/2026
- **Cấu hình cố định**: `model: "simba-3.5"`, `voice_id: "nanxu"`, `language: "zh-CN"`, định dạng xuất `MP3 mono 24kHz 64kbps`, chuẩn âm lượng `-18.0 dBFS`
- **Bảo mật key**: đọc hoàn toàn từ biến môi trường `SPEECHIFY_API_KEYS` (song song 3 key, nhịp `1.12s/key` ≈ `2.58 req/s`); 0 key hardcode trong code/repo/git (`qa:secrets` PASS `0/442`).
- **Tích hợp thực tế**: đã áp 100% vào `public/audio/` theo 4 đợt nguyên tử và đồng bộ `public/audio/zh/slow-manifest.json` (`YL-045`), `docs/audit/zh-audio-source-map.json`, `docs/audit/yl-067-loudness-report.json`, `docs/build-profile.json`, `README.md`.

## 1. Số liệu kiểm kê & đối chiếu mẫu số (100% khớp)

| Hạng mục | Số liệu thật |
|---|---|
| Tổng mục kiểm kê toàn kho ZH | `6.892` mục (`18.827` MP3 toàn kho hiện tại: `8.984` ZH · `4.664` EN · `5.139` JA · `40` VI) |
| Tổng mục Lô 1 duy nhất sau khử trùng | **`3.796` mục** (`1.587` từ vựng + `2.209` câu ví dụ, gồm `365` chữ đơn 1 âm tiết) |
| Kiểm âm học & định dạng toàn Lô 1 | **`3.796 / 3.796` PASS** (`0` lỗi, `0` file thiếu, `denominatorExactMatch: true`) |
| Số clip phát hiện & cắt tiếng phụ sau khoảng lặng | `117` clip |
| Đệm lặng đầu / đuôi / RMS trung bình | `87.9 ms` (max `110 ms`) / `136.7 ms` (max `190 ms`) / `-18.46 dBFS` (`0` clipping) |
| Tổng file MP3 Speechify Lô 1 nạp `public/audio/` | **`4.762` file** (`3.807` normal + `955` slow gốc, `68.45 MB`) + **`563` file chậm mới** & **`37` file chậm làm mới** cho cổng `YL-045` |
| Tổng ký tự tính phí thực tế (3 key song song) | **`25.267` ký tự** (~`974.000` ký tự Free còn dư trên tổ hợp 3 key) |

## 2. Chia đợt nguyên tử trên nhánh `main`

1. **Đợt 1/4** (`0..949`, `950/950` PASS, `1.047` MP3 + `179` slow `YL-045`) — commit `9cdb2760`
2. **Đợt 2/4** (`950..1899`, `950/950` PASS, `1.227` MP3 + `136` slow `YL-045`) — commit `6644750a`
3. **Đợt 3/4** (`1900..2849`, `950/950` PASS, `1.278` MP3 + `103` slow `YL-045`) — commit `57da576e`
4. **Đợt 4/4** (`2850..3795`, `946/946` PASS, `1.210` MP3 + `182` slow `YL-045`) — commit `3bf12dae`

## 3. Kiểm phát âm đa âm tự & sửa lỗi thực nghiệm

- **Kiểm phát âm Whisper `zh`**:
  - Đợt 1/4: Whisper `base` trên `409` clip trọng điểm + Whisper `small` kiểm chéo đa âm tự → phát hiện & vá dứt điểm **`w2-055 着` (`zhe`)** (chuyển sang câu ngữ cảnh `门开着。` thay vì đọc rời `zhuó`) và **`w2-073 地` (`dì`)** (ép đồng âm `弟`).
  - Đợt 2/4 (`52/52` từ đa âm tự), Đợt 3/4 (`54/54`), Đợt 4/4 (`31/31`): 100% qua Whisper `small` (`language="zh"`, `beam_size=3`), không phát hiện lệch âm đa âm tự.
- **Tổng `11` mục đa âm tự ép đọc trong Lô 1**: `了` (`下雨了。`), `着` (`门开着。`), `得` (`跑得很快。`), `只`→`纸`, `地`→`弟`, `教`→`交`, `长`→`常`, `种`→`肿`, `行`→`形`, `干`→`赣`, `脏`→`葬`; `0` mục thiếu/mâu thuẫn pinyin.

## 4. Trạng thái đồng bộ R2 CDN

- Toàn bộ MP3 Lô 1 đã nằm an toàn trong `public/audio/` trên git (không còn rủi ro mất file local).
- Máy hiện tại chưa đăng nhập `wrangler` nên bước upload lên bucket Cloudflare R2 `yubao-audio` + nâng `SW_AUDIO_CACHE_NAME` (`v5 -> v6`) & `RELEASE_NUM` (`17 -> 18`) để cắt bản live được ghi rõ trong `HANDOFF_NEXT.md`.
