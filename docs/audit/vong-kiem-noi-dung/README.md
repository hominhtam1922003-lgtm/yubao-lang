# NGUYÊN LIỆU VÒNG KIỂM NỘI DUNG — TOÀN BỘ TỪ VỰNG 3 NGÔN NGỮ (ZH · EN · JA)

- **Nguồn trích xuất:** 100% từ dữ kiện hiện có trong `content/` qua script tái lập `scripts/export-trilingual-vocab-inventory.mjs`.
- **Nguyên tắc:** Chỉ xuất nguyên liệu trung thực (từ, cách đọc, nghĩa tiếng Việt hiện tại, toàn bộ câu ví dụ + bản dịch VI) để Gaia rà & đối chiếu nghĩa/ngữ cảnh theo mẫu — **chưa tự kết luận**.
- **Tổng số mục từ xuất:** **4,324 mục** (ZH: **1,650** · EN: **1,314** · JA: **1,360**).

## Danh mục tệp đọc-rà

| Tệp | Phạm vi | Số mục từ | Định dạng |
|---|---|---:|---|
| [tu-vung-zh.md](tu-vung-zh.md) | Tiếng Trung (Chặng chính 1–4 + `bct` 1–4 + `nang-cao` 1–4) | **1650** | Bảng Markdown đọc-rà trực tiếp |
| [tu-vung-en.md](tu-vung-en.md) | Tiếng Anh (Chặng 1–4) | **1314** | Bảng Markdown đọc-rà trực tiếp |
| [tu-vung-ja.md](tu-vung-ja.md) | Tiếng Nhật (Chặng 1–4) | **1360** | Bảng Markdown đọc-rà trực tiếp |
| [tu-vung-3-ngon-ngu.tsv](tu-vung-3-ngon-ngu.tsv) | Gộp toàn bộ 3 ngôn ngữ (14 cột UTF-8 TSV) | **4324** | Bảng TSV cho lọc / bốc mẫu ngẫu nhiên |

## Thống kê chi tiết theo ngôn ngữ × chặng

| Ngôn ngữ | Nhóm / Chặng | Số mục từ | Tệp nguồn |
|---|---|---:|---|
| ZH | Chính — Chặng 1 | 452 | `content/stage-1/words.json` |
| ZH | Chính — Chặng 2 | 324 | `content/stage-2/words.json` |
| ZH | Chính — Chặng 3 | 269 | `content/stage-3/words.json` |
| ZH | Chính — Chặng 4 | 270 | `content/stage-4/words.json` |
| ZH | BCT — Chặng 1 | 70 | `content/tracks/bct/stage-1/words.json` |
| ZH | BCT — Chặng 2 | 40 | `content/tracks/bct/stage-2/words.json` |
| ZH | BCT — Chặng 3 | 40 | `content/tracks/bct/stage-3/words.json` |
| ZH | BCT — Chặng 4 | 20 | `content/tracks/bct/stage-4/words.json` |
| ZH | Nâng cao — Chặng 1 | 65 | `content/tracks/nang-cao/stage-1/words.json` |
| ZH | Nâng cao — Chặng 2 | 40 | `content/tracks/nang-cao/stage-2/words.json` |
| ZH | Nâng cao — Chặng 3 | 40 | `content/tracks/nang-cao/stage-3/words.json` |
| ZH | Nâng cao — Chặng 4 | 20 | `content/tracks/nang-cao/stage-4/words.json` |
| EN | Tiếng Anh — Chặng 1 | 320 | `content/en/stage-1/words.json` |
| EN | Tiếng Anh — Chặng 2 | 306 | `content/en/stage-2/words.json` |
| EN | Tiếng Anh — Chặng 3 | 349 | `content/en/stage-3/words.json` |
| EN | Tiếng Anh — Chặng 4 | 339 | `content/en/stage-4/words.json` |
| JA | Tiếng Nhật — Chặng 1 | 340 | `content/ja/stage-1/words.json` |
| JA | Tiếng Nhật — Chặng 2 | 340 | `content/ja/stage-2/words.json` |
| JA | Tiếng Nhật — Chặng 3 | 340 | `content/ja/stage-3/words.json` |
| JA | Tiếng Nhật — Chặng 4 | 340 | `content/ja/stage-4/words.json` |

## Lệnh tái lập
```bash
node scripts/export-trilingual-vocab-inventory.mjs
```
