# GÓI FILE SẠCH VÒNG 3 CHO GAIA NGHE LẠI — `DT2-016` & `YL-073`

- **Ngày lập:** 09/12/2026
- **Mục đích:** Cung cấp danh sách file sạch, MD5 trước/sau trên đĩa, số đo Whisper `zh` + F0 + loudness G6 để Gaia nghiệm thu nhanh vòng 3 cho `DT2-016` (2 file vừa sinh lại thật) và `YL-073` (3 ca `NEAR` vừa sinh lại).

## 1. `DT2-016` — File cuối cùng cần Gaia nghe lại (đã đạt 8/9 sau lượt 11; chỉ còn riêng `二`)

| ID | Chữ | File trên đĩa | Bytes | MD5 cũ (vòng 3 phẳng lõi) | MD5 mới (trên đĩa) | Whisper `zh` (raw / prompted) | F0 lõi âm tiết / Loudness |
|---|---|---|---:|---|---|---|---|
| `w-093` | **二** (`èr`) | `public/audio/teacher-4089c1e626c9.mp3` | 4.076 | `96E9AFBF6D905EC467C753906A127117` | **`EE6A54C22FBE0224165A197611C775A9`** | **`'2'` / `'二'`** | `zh-TW-HsiaoChenNeural -12% '二。'`, Thanh 4 (`pred=4`), **F0 lõi `-6 dB` (15 khung `0,10→0,24s`) rơi đơn điệu `258,1→188,2 Hz`: `Q1→Q3 = -5,19 st`, `delta = -5,47 st`, `linearDrop = -6,73 st`** (lõi `-12 dB` 17 khung: `Q1→Q3 = -5,20 st`, `linearDrop = -6,93 st`; đối chuẩn 4 giọng `zh-CN` đều trượt Whisper `'R'`/`'啊'` hoặc phẳng/đi lên nên giữ bản `8408bca0`, hồ sơ đầy đủ tại `docs/audit/dt2-016-er-f0-final-dossier.json`), `0,414s`, `-18,85 dBFS` |
| `w-286` | **女士** (`nǚ shì`) *(ĐÃ ĐẠT lượt 11)* | `public/audio/teacher-90c8dc7eaf1e.mp3` | 7.148 | `C8214BC2D313FED76B29087D87A7F528` | **`E9A0BF882CF0A6E3E7E911BFA42FFA9F`** | **`'女士'` / `'女士'`** | `XiaoyiNeural -15% '女士。'`, `0,794s`, `-18,84 dBFS` |

*(7/9 file còn lại của `DT2-016` đã được Gaia xác nhận ĐẠT ở lượt 9, giữ nguyên MD5 trên đĩa: `灯笼` `80EB060E...`, `很` `A73EA922...`, `忙` `144B6815...`, `女` `B1F184E1...`, `变化` `A7DB1AA9...`, `空儿` `19EBC68B...`, `着` `0C06019A...`.)*

## 2. `YL-073` — 3 ca cuối đã sinh lại ở đợt khẩn (commit `0e4f57fc`, 45/45 PASS)

| ID | Chữ | File trên đĩa | Bytes | MD5 cũ | MD5 mới (trên đĩa) | Văn bản đọc thực tế | Whisper `zh` | F0 / Loudness |
|---|---|---|---:|---|---|---|---|---|
| `w4-097` | **脏** (`zàng`) | `public/audio/teacher-a9c93465bc15.mp3` | 4.844 | `B8D2D2DE4633768088A6058006EF3A63` | **`B3D000251F19E05C4C4B2888A78F4DA9`** | `'葬！'` (`Xiaoxiao -10%`) | prompted `'藏'` (`zàng`) | Thanh 4 (`pred=4`), rơi **`-7,55 st`** (`+7,37 → -0,18 st`), `-18,85 dBFS` |
| `w-091` | **了** (`le`) | `public/audio/teacher-26f636b0f609.mp3` | 9.068 | `9D1234A5D3AE2DF0D1C2AEB8D7492A70` | **`22B53B2FB0E34EAEAC1C38E3E920A943`** | **Câu ngữ cảnh `'下雨了。'`** | **`'下雨了'` / `'下雨了'`** | `1,039s`, `-18,84 dBFS` |
| `w2-060` | **得** (`de`) | `public/audio/teacher-671db82e30ee.mp3` | 9.836 | `5DDE90A16AE037791A269E8B0BB0D236` | **`1F2E6C5EDE05FA14B6E89DAC6E8FE019`** | **Câu ngữ cảnh `'跑得很快。'`** | **`'跑得很快。'` / `'跑得很快。'`** | `1,139s`, `-18,86 dBFS` |
