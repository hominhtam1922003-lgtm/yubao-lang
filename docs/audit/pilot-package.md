# GÓI THÍ ĐIỂM GIỌNG 0 ĐỒNG — YUBAO LANG

Trạng thái: **sẵn sàng chạy ngay khi có tài khoản free tier.** Danh sách 200 file, mẫu SSML, đặc tả cổng kiểm, phiếu chấm A/B và kế hoạch sinh toàn bộ đã chốt trong tài liệu này — không còn quyết định nào phải nghĩ thêm lúc chạy. Điều kiện duy nhất còn thiếu: user làm tay 14 bước đăng ký ở Mục 6 (Azure free + Google Cloud) và gửi 2 key qua kênh an toàn.

Nguyên tắc xuyên suốt: ngân sách **0 đồng** (lệnh user 04:26, 09/12/2026) · giọng mẫu chốt theo kết quả cổng kiểm chứ không theo cảm tính · file nào không qua cổng kiểm thì **không** vào app, file cũ giữ nguyên.

Ba kênh thí điểm:
- **Azure F0 (chính)** — giọng `zh-CN-XiaoxiaoNeural` (nữ) / `zh-CN-YunxiNeural` (nam), free 0,5 triệu ký tự neural/tháng, có SSML ép pinyin.
- **Google Neural2 (đối chứng)** — giọng `cmn-CN-Neural2-A` (nữ) / `cmn-CN-Neural2-B` (nam), free 1 triệu ký tự/tháng. Tên giọng chính xác xác nhận lại trong project lúc setup (Mục 6, bước G7).
- **Kokoro local (mốc đo thứ ba)** — giọng `zf_xiaoxiao` (nữ) / `zm_yunxi` (nam), chạy local bằng venv có sẵn, 0 đồng vô hạn. Đã biết trước giọng Trung của Kokoro bị chính dự án chấm hạng D — đưa vào để có mốc đo và làm dự phòng pipeline, không kỳ vọng thắng A/B.

## Mục 1 — Danh sách 200 file thí điểm

Nguồn chọn: toàn bộ lấy từ kho stage-1 (HSK 1) thật của app tại `content/stage-1/` (395 từ, 505 câu ví dụ, 57 câu hội thoại, 27 mẫu câu, 9 bài đọc), trừ 5 mục TEST ngoài kho ở tầng B (đánh dấu rõ) — stage-1 là nơi giọng mẫu sai gây hại lâu nhất và là đợt sinh đầu tiên sau thí điểm, nên thí điểm bám đúng nó. Tổng lượng chữ của 200 file: **711 chữ Hán** — cả 3 kênh cộng biến thể chỉ tốn khoảng 0,6% quota tháng của Azure F0, đúng ước tính "~1%" đã chốt.

Phân tầng (đúng 200):
- **A — Phủ thanh & cặp nhầm (64):** đủ 16 mẫu thanh 2 âm tiết, đơn âm tiết đủ 4 thanh, các cặp dễ nhầm âm đầu/vần/thanh （书/水/睡， 是/四/十， 这/在， 今天/明天...), từ có khinh thanh （爸爸， 我们， 东西...).
- **B — Đa âm (18):** từ trong kho chứa chữ đa âm （好， 便， 觉， 乐， 兴， 地， 看， 没， 还， 少） + 5 mục TEST ngoài kho để kiểm khả năng ép pinyin **hai chiều** của SSML （银行 háng ↔ 不行 xíng; 快乐 lè ↔ 音乐 yuè; 还是 hái ↔ 还书 huán; 长大 zhǎng).
- **C — Biến điệu thanh 3 (20):** thanh 3+3 （你好 ở tầng A, 可以， 水果 + 9 câu) và nửa thanh 3 (8 câu).
- **D — Biến điệu 一/不 (20):** đủ 5 trường hợp: 一→yí (4), 一→yì (5), 一 giữ yī (3, gồm ca đếm số 一二三）, 不→bú (4), 不 giữ bù/khinh (4).
- **E — Câu thường đối chứng (34):** câu ví dụ sạch, không chứa ca khó nào — đo chất lượng nền của từng kênh.
- **F — Hội thoại (24):** đủ 3 vai giọng trong dữ liệu (formal/nữ/nam), có câu hỏi và câu cảm thán.
- **G — Mẫu câu & bài đọc (20):** câu mẫu pattern + câu trong bài đọc.

Quy ước mã và file đích:
- Mã thí điểm: `P001`–`P200` theo bảng dưới. Manifest máy đọc (kèm đường dẫn audio cũ của từng mục) ở `~/workspace/yubao-lang-audit/work/pilot200.json` — cổng kiểm và script sinh đều đọc manifest này, không đọc bảng Markdown.
- File sinh ra đặt tại thư mục staging `pilot/zh/`, tên: `Pxxx.azure.mp3` / `Pxxx.google.mp3` / `Pxxx.kokoro.mp3`. Biến thể: `Pxxx.azure-slow.mp3`, `Pxxx.azure-split.mp3` (và tương ứng cho Google/Kokoro ở các mục có cột Biến thể).
- Cột **Biến thể**: mục là từ/cụm ≤3 âm tiết → sinh bản **Tách** (tách âm tiết); mục là câu → sinh bản **Chậm**. Cả 3 kênh đều sinh biến thể của mình để A/B được cả biến thể.
- Cột **Thanh gốc→bề mặt**: chuỗi số thanh theo pinyin gốc của dữ liệu → chuỗi thanh bề mặt sau biến điệu （不/一/thanh 3). **Cổng kiểm thanh chấm theo thanh bề mặt**, theo đúng chốt ở nghiên cứu thanh điệu. Lưu ý dữ liệu app không nhất quán: đa số ghi thanh gốc （不要 = bù yào) nhưng vài chỗ đã ghi thanh bề mặt （不客气 = bú kè qi) — vì vậy thanh kỳ vọng do script tính từ quy tắc, không chép nguyên pinyin dữ liệu.
- Giọng theo cột Giọng: Nữ = Xiaoxiao/Neural2-A/zf_xiaoxiao; Nam = Yunxi/Neural2-B/zm_yunxi; "Nữ (cô giáo)" là các câu thoại vai formal — vẫn dùng giọng nữ chính, không đổi giọng, để A/B không nhiễu.

| Mã | Tầng | Nguồn | Câu gốc | Pinyin chuẩn | Thanh gốc→bề mặt | Giọng | Biến thể | Lý do chọn / ghi chú |
|---|---|---|---|---|---|---|---|---|
| P001 | A-phủ thanh | word:w-030 | 开心 | kāi xīn | 11→11 | Nữ | Tách | Mẫu thanh 1-1 |
| P002 | A-phủ thanh | word:w-063 | 中国 | Zhōng guó | 12→12 | Nữ | Tách | Mẫu thanh 1-2 |
| P003 | A-phủ thanh | word:w-254 | 家里 | jiā lǐ | 13→13 | Nữ | Tách | Mẫu thanh 1-3 |
| P004 | A-phủ thanh | word:w-039 | 一共 | yī gòng | 14→24 | Nữ | Tách | Mẫu thanh 1-4; 一→yí (trước thanh 4) |
| P005 | A-phủ thanh | word:w-068 | 明天 | míng tiān | 21→21 | Nữ | Tách | Mẫu thanh 2-1 |
| P006 | A-phủ thanh | word:w-050 | 红茶 | hóng chá | 22→22 | Nữ | Tách | Mẫu thanh 2-2 |
| P007 | A-phủ thanh | word:w-037 | 还有 | hái yǒu | 23→23 | Nữ | Tách | Mẫu thanh 2-3 |
| P008 | A-phủ thanh | word:w-200 | 学校 | xué xiào | 24→24 | Nữ | Tách | Mẫu thanh 2-4 |
| P009 | A-phủ thanh | word:w-003 | 老师 | lǎo shī | 31→31 | Nữ | Tách | Mẫu thanh 3-1; nửa thanh 3 (đọc thấp, không đi lên) |
| P010 | A-phủ thanh | word:w-106 | 奶茶 | nǎi chá | 32→32 | Nữ | Tách | Mẫu thanh 3-2; nửa thanh 3 (đọc thấp, không đi lên) |
| P011 | A-phủ thanh | word:w-001 | 你好 | nǐ hǎo | 33→23 | Nữ | Tách | Mẫu thanh 3-3; thanh 3+3 → thanh đầu thành 2 · Đồng thời là ca biến điệu thanh 3 kinh điển (33→23) |
| P012 | A-phủ thanh | word:w-026 | 请坐 | qǐng zuò | 34→34 | Nữ | Tách | Mẫu thanh 3-4; nửa thanh 3 (đọc thấp, không đi lên) |
| P013 | A-phủ thanh | word:w-113 | 菜单 | cài dān | 41→41 | Nữ | Tách | Mẫu thanh 4-1 |
| P014 | A-phủ thanh | word:w-040 | 四十 | sì shí | 42→42 | Nữ | Tách | Mẫu thanh 4-2 |
| P015 | A-phủ thanh | word:w-033 | 下午 | xià wǔ | 43→43 | Nữ | Tách | Mẫu thanh 4-3 |
| P016 | A-phủ thanh | word:w-006 | 再见 | zài jiàn | 44→44 | Nữ | Tách | Mẫu thanh 4-4 |
| P017 | A-phủ thanh | word:w-011 | 他 | tā | 1→1 | Nữ | Tách | Đơn âm tiết thanh 1 |
| P018 | A-phủ thanh | word:w-012 | 她 | tā | 1→1 | Nữ | Tách | Đơn âm tiết thanh 1 |
| P019 | A-phủ thanh | word:w-041 | 十 | shí | 2→2 | Nữ | Tách | Đơn âm tiết thanh 2 |
| P020 | A-phủ thanh | word:w-045 | 还 | hái | 2→2 | Nữ | Tách | Đơn âm tiết thanh 2 |
| P021 | A-phủ thanh | word:w-009 | 我 | wǒ | 3→3 | Nữ | Tách | Đơn âm tiết thanh 3 |
| P022 | A-phủ thanh | word:w-010 | 你 | nǐ | 3→3 | Nữ | Tách | Đơn âm tiết thanh 3 |
| P023 | A-phủ thanh | word:w-019 | 是 | shì | 4→4 | Nữ | Tách | Đơn âm tiết thanh 4 |
| P024 | A-phủ thanh | word:w-020 | 不 | bù | 4→4 | Nữ | Tách | Đơn âm tiết thanh 4 |
| P025 | A-cặp nhầm | word:w-212 | 书 | shū | 1→1 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P026 | A-cặp nhầm | word:w-108 | 水 | shuǐ | 3→3 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P027 | A-cặp nhầm | word:w-204 | 睡 | shuì | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P028 | A-cặp nhầm | word:w-205 | 四 | sì | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P029 | A-cặp nhầm | word:w-104 | 吃 | chī | 1→1 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P030 | A-cặp nhầm | word:w-268 | 七 | qī | 1→1 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P031 | A-cặp nhầm | word:w-057 | 这 | zhè | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P032 | A-cặp nhầm | word:w-073 | 在 | zài | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P033 | A-cặp nhầm | word:w-269 | 菜 | cài | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P034 | A-cặp nhầm | word:w-105 | 茶 | chá | 2→2 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P035 | A-cặp nhầm | word:w-094 | 三 | sān | 1→1 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P036 | A-cặp nhầm | word:w-153 | 上 | shàng | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P037 | A-cặp nhầm | word:w-186 | 本 | běn | 3→3 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P038 | A-cặp nhầm | word:w-255 | 冷 | lěng | 3→3 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P039 | A-cặp nhầm | word:w-067 | 今天 | jīn tiān | 11→11 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P040 | A-cặp nhầm | word:w-159 | 里 | lǐ | 3→3 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P041 | A-cặp nhầm | word:w-099 | 大 | dà | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P042 | A-cặp nhầm | word:w-098 | 个 | gè | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P043 | A-cặp nhầm | word:w-031 | 课 | kè | 4→4 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P044 | A-cặp nhầm | word:w-061 | 人 | rén | 2→2 | Nữ | Tách | Cặp dễ nhầm (âm đầu/vần/thanh) |
| P045 | A-khinh thanh | word:w-142 | 爸爸 | bà ba | 40→40 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P046 | A-khinh thanh | word:w-139 | 妈妈 | mā ma | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P047 | A-khinh thanh | word:w-004 | 谢谢 | xiè xie | 40→40 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P048 | A-khinh thanh | word:w-064 | 朋友 | péng you | 20→20 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P049 | A-khinh thanh | word:w-013 | 我们 | wǒ men | 30→30 | Nữ | Tách | Âm tiết khinh thanh (thanh 0); nửa thanh 3 (đọc thấp, không đi lên) |
| P050 | A-khinh thanh | word:w-002 | 你们 | nǐ men | 30→30 | Nữ | Tách | Âm tiết khinh thanh (thanh 0); nửa thanh 3 (đọc thấp, không đi lên) |
| P051 | A-khinh thanh | word:w-154 | 他们 | tā men | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P052 | A-khinh thanh | word:w-055 | 什么 | shén me | 20→20 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P053 | A-khinh thanh | word:w-170 | 怎么 | zěn me | 30→30 | Nữ | Tách | Âm tiết khinh thanh (thanh 0); nửa thanh 3 (đọc thấp, không đi lên) |
| P054 | A-khinh thanh | word:w-163 | 知道 | zhī dào | 14→14 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P055 | A-khinh thanh | word:w-083 | 喜欢 | xǐ huan | 30→30 | Nữ | Tách | Âm tiết khinh thanh (thanh 0); nửa thanh 3 (đọc thấp, không đi lên) · Thanh 3 trước khinh thanh |
| P056 | A-khinh thanh | word:w-222 | 学生 | xué sheng | 20→20 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P057 | A-khinh thanh | word:w-164 | 时候 | shí hou | 20→20 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P058 | A-khinh thanh | word:w-133 | 东西 | dōng xi | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P059 | A-khinh thanh | word:w-352 | 杯子 | bēi zi | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P060 | A-khinh thanh | word:w-326 | 桌子 | zhuō zi | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P061 | A-khinh thanh | word:w-341 | 椅子 | yǐ zi | 30→30 | Nữ | Tách | Âm tiết khinh thanh (thanh 0); nửa thanh 3 (đọc thấp, không đi lên) |
| P062 | A-khinh thanh | word:w-183 | 孩子 | hái zi | 20→20 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P063 | A-khinh thanh | word:w-214 | 先生 | xiān sheng | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P064 | A-khinh thanh | word:w-270 | 衣服 | yī fu | 10→10 | Nữ | Tách | Âm tiết khinh thanh (thanh 0) |
| P065 | B-đa âm | word:w-115 | 好吃 | hǎo chī | 31→31 | Nữ | Tách | Từ đa âm cần ép pinyin: 好 đọc hǎo/hào; nửa thanh 3 (đọc thấp, không đi lên) |
| P066 | B-đa âm | word:w-279 | 好看 | hǎo kàn | 34→34 | Nữ | Tách | Từ đa âm cần ép pinyin: 好 đọc hǎo/hào · 看 đọc kàn/kān; nửa thanh 3 (đọc thấp, không đi lên) |
| P067 | B-đa âm | word:w-120 | 便宜 | pián yi | 20→20 | Nữ | Tách | Từ đa âm cần ép pinyin: 便 đọc biàn/pián |
| P068 | B-đa âm | word:w-175 | 觉得 | jué de | 20→20 | Nữ | Tách | Từ đa âm cần ép pinyin: 觉 đọc jué/jiào · 得 đọc dé/děi/de |
| P069 | B-đa âm | word:w-250 | 睡觉 | shuì jiào | 44→44 | Nữ | Tách | Từ đa âm cần ép pinyin: 觉 đọc jué/jiào |
| P070 | B-đa âm | word:w1-c002 | 快乐 | kuài lè | 44→44 | Nữ | Tách | Từ đa âm cần ép pinyin: 乐 đọc lè/yuè |
| P071 | B-đa âm | word:w-247 | 高兴 | gāo xìng | 14→14 | Nữ | Tách | Từ đa âm cần ép pinyin: 兴 đọc xìng/xīng |
| P072 | B-đa âm | word:w1-c004 | 地铁 | dì tiě | 43→43 | Nữ | Tách | Từ đa âm cần ép pinyin: 地 đọc dì/de |
| P073 | B-đa âm | word:w-241 | 看见 | kàn jiàn | 44→44 | Nữ | Tách | Từ đa âm cần ép pinyin: 看 đọc kàn/kān |
| P074 | B-đa âm | word:w-075 | 没有 | méi yǒu | 23→23 | Nữ | Tách | Từ đa âm cần ép pinyin: 没 đọc méi/mò |
| P075 | B-đa âm | word:w-043 | 还是 | hái shi | 20→20 | Nữ | Tách | Từ đa âm cần ép pinyin: 还 đọc hái/huán |
| P076 | B-đa âm | word:w-097 | 多少 | duō shao | 10→10 | Nữ | Tách | Từ đa âm cần ép pinyin: 少 đọc shǎo/shào |
| P077 | B-đa âm | TEST:TEST | 银行 | yín háng | 22→22 | Nữ | Tách | TEST ngoài kho: 行=háng (đối cặp xíng) — kiểm SSML ép pinyin hai chiều |
| P078 | B-đa âm | TEST:TEST | 不行 | bù xíng | 42→42 | Nữ | Tách | TEST ngoài kho: 行=xíng + 不 trước thanh 2 giữ bù |
| P079 | B-đa âm | TEST:TEST | 长大 | zhǎng dà | 34→34 | Nữ | Tách | TEST ngoài kho: 长=zhǎng (đối cháng); nửa thanh 3 (đọc thấp, không đi lên) |
| P080 | B-đa âm | TEST:TEST | 音乐 | yīn yuè | 14→14 | Nữ | Tách | TEST ngoài kho: 乐=yuè (đối lè trong 快乐) |
| P081 | B-đa âm | TEST:TEST | 还书 | huán shū | 21→21 | Nữ | Tách | TEST ngoài kho: 还=huán (đối hái trong 还是) |
| P082 | B-đa âm | word:w-014 | 好 | hǎo | 3→3 | Nữ | Tách | Từ đa âm: 好 hǎo/hào |
| P083 | C-thanh 3 | word:w-048 | 可以 | kě yǐ | 33→23 | Nữ | Tách | Biến điệu thanh 3; thanh 3+3 → thanh đầu thành 2 |
| P084 | C-thanh 3 | word:w-126 | 水果 | shuǐ guǒ | 33→23 | Nữ | Tách | Biến điệu thanh 3; thanh 3+3 → thanh đầu thành 2 |
| P085 | C-thanh 3 | example:w-010#0 | 你好吗？ | nǐ hǎo ma? | 330→230 | Nữ | Tách | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P086 | C-thanh 3 | example:w-011#1 | 他很好。 | tā hěn hǎo. | 133→123 | Nữ | Tách | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 |
| P087 | C-thanh 3 | example:w-015#0 | 我很好！ | wǒ hěn hǎo! | 333→223 | Nữ | Tách | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 |
| P088 | C-thanh 3 | dialogue:t1-giao-tiep#6 | 好，请坐。 | hǎo, qǐng zuò. | 334→234 | Nữ (cô giáo) | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P089 | C-thanh 3 | example:w-001#0 | 你好！我是Yubao。 | nǐ hǎo! wǒ shì Yubao. | 3334→2234 | Nữ | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P090 | C-thanh 3 | example:w-009#0 | 我叫Yubao，你好！ | wǒ jiào Yubao, nǐ hǎo! | 3433→3423 | Nữ | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P091 | C-thanh 3 | example:w-015#1 | 我很高兴！ | wǒ hěn gāo xìng! | 3314→2314 | Nữ | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P092 | C-thanh 3 | example:w-023#1 | 请问，你好！ | qǐng wèn, nǐ hǎo! | 3433→3423 | Nữ | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P093 | C-thanh 3 | example:w-030#0 | 我很开心！ | wǒ hěn kāi xīn! | 3311→2311 | Nữ | Chậm | Câu có thanh 3+3 liền nhau; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P094 | C-thanh 3 | example:w-029#0 | 对，我是Yubao。 | duì, wǒ shì Yubao. | 434→434 | Nữ | Tách | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P095 | C-thanh 3 | example:w-049#0 | 你真好！ | nǐ zhēn hǎo! | 313→313 | Nữ | Tách | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P096 | C-thanh 3 | example:w-091#0 | 我来了！ | wǒ lái le! | 320→320 | Nữ | Tách | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P097 | C-thanh 3 | example:w-158#0 | 请坐下！ | qǐng zuò xià! | 344→344 | Nữ | Tách | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P098 | C-thanh 3 | example:w-282#0 | 雪化了。 | xuě huà le. | 340→340 | Nữ | Tách | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P099 | C-thanh 3 | dialogue:t0-nen-tang#6 | 是，我是Yubao！ | shì, wǒ shì Yubao! | 434→434 | Nam | Chậm | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P100 | C-thanh 3 | example:w-003#0 | 王老师好！ | Wáng lǎo shī hǎo! | 2313→2313 | Nữ | Chậm | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P101 | C-thanh 3 | example:w-006#0 | 老师再见！ | lǎo shī zài jiàn! | 3144→3144 | Nữ | Chậm | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) |
| P102 | C-thanh 3 | example:w-023#0 | 请进，请坐！ | qǐng jìn, qǐng zuò! | 3434→3434 | Nữ | Chậm | Câu có nửa thanh 3 (thanh 3 trước thanh 1/2/4); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P103 | D-một/không | word:w-273 | 一半 | yī bàn | 14→24 | Nữ | Tách | Biến điệu: 一→yí; 一→yí (trước thanh 4) |
| P104 | D-một/không | example:w-093#0 | 一、二、三。 | yī, èr, sān. | 141→141 | Nữ | Tách | Một giữ yī khi đếm số/đứng trong dãy số (ngoại lệ của quy tắc biến điệu) |
| P105 | D-một/không | word:w-389 | 一下儿 | yī xià r | 140→240 | Nữ | Tách | Biến điệu: 一→yí; 一→yí (trước thanh 4) |
| P106 | D-một/không | example:w-039#0 | 一共多少钱？ | yī gòng duō shǎo qián? | 14132→24132 | Nữ | Chậm | Biến điệu: 一→yí; 一→yí (trước thanh 4) · nửa thanh 3 (đọc thấp, không đi lên) |
| P107 | D-một/không | word:w-035 | 一家 | yī jiā | 11→41 | Nữ | Tách | Biến điệu: 一→yì; 一→yì (trước thanh 1/2/3) |
| P108 | D-một/không | word:w-178 | 一些 | yī xiē | 11→41 | Nữ | Tách | Biến điệu: 一→yì; 一→yì (trước thanh 1/2/3) |
| P109 | D-một/không | word:w-356 | 一点儿 | yī diǎn r | 130→430 | Nữ | Tách | Biến điệu: 一→yì; 一→yì (trước thanh 1/2/3) · nửa thanh 3 (đọc thấp, không đi lên) |
| P110 | D-một/không | word:w-390 | 有一些 | yǒu yī xiē | 311→341 | Nữ | Tách | Biến điệu: 一→yì; 一→yì (trước thanh 1/2/3) · nửa thanh 3 (đọc thấp, không đi lên) |
| P111 | D-một/không | example:w-085#0 | 我要一杯茶。 | wǒ yào yī bēi chá. | 34112→34412 | Nữ | Chậm | Biến điệu: 一→yì; 一→yì (trước thanh 1/2/3) · nửa thanh 3 (đọc thấp, không đi lên) |
| P112 | D-một/không | word:w-092 | 一 | yī | 1→1 | Nữ | Tách | Biến điệu: 一 giữ yī |
| P113 | D-một/không | word:w-185 | 不要 | bù yào | 44→24 | Nữ | Tách | Biến điệu: 不→bú; 不→bú (trước thanh 4) |
| P114 | D-một/không | word:w-300 | 不对 | bù duì | 44→24 | Nữ | Tách | Biến điệu: 不→bú; 不→bú (trước thanh 4) |
| P115 | D-một/không | word:w-344 | 不大 | bù dà | 44→24 | Nữ | Tách | Biến điệu: 不→bú; 不→bú (trước thanh 4) |
| P116 | D-một/không | example:w-020#1 | 不客气！ | bú kè qi! | 240→240 | Nữ | Tách | Biến điệu: 不→bú |
| P117 | D-một/không | example:w-029#1 | 对不起！ | duì bu qǐ! | 403→403 | Nữ | Tách | Biến điệu: 不→bù (giữ nguyên) |
| P118 | D-một/không | word:w-022 | 对不起 | duì bu qǐ | 403→403 | Nữ | Tách | Biến điệu: 不→bù (giữ nguyên) |
| P119 | D-một/không | example:w-163#0 | 我不知道。 | wǒ bù zhī dào. | 3414→3414 | Nữ | Chậm | Biến điệu: 不→bù (giữ nguyên); nửa thanh 3 (đọc thấp, không đi lên) |
| P120 | D-một/không | example:w-326#0 | 这张桌子不好。 | zhè zhāng zhuō zi bù hǎo. | 411043→411043 | Nữ | Chậm | Biến điệu: 不→bù (giữ nguyên) |
| P121 | D-một/không | word:w-005 | 不客气 | bú kè qi | 240→240 | Nữ | Tách | Biến điệu: 不→bú |
| P122 | D-một/không | word:w-303 | 是不是 | shì bù shì | 444→424 | Nữ | Tách | Biến điệu: 不→bú; 不→bú (trước thanh 4) |
| P123 | E-câu thường | example:w-054#1 | 我叫小玲。 | wǒ jiào Xiǎo Líng. | 3432→3432 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P124 | E-câu thường | example:w-087#1 | 熟能生巧。 | shú néng shēng qiǎo. | 2213→2213 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P125 | E-câu thường | example:w-346#0 | 快上车吧。 | kuài shàng chē ba. | 4410→4410 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P126 | E-câu thường | example:w-006#1 | 明天见，再见！ | míng tiān jiàn, zài jiàn! | 21444→21444 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P127 | E-câu thường | example:w-019#0 | 她是王老师。 | tā shì Wáng lǎo shī. | 14231→14231 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P128 | E-câu thường | example:w-046#0 | 谢谢你帮我！ | xiè xie nǐ bāng wǒ! | 40313→40313 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P129 | E-câu thường | example:w-062#0 | 我是越南人。 | wǒ shì Yuè nán rén. | 34422→34422 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P130 | E-câu thường | example:w-077#0 | 请听老师说。 | qǐng tīng lǎo shī shuō. | 31311→31311 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P131 | E-câu thường | example:w-365#0 | 我在吃米饭。 | wǒ zài chī mǐ fàn. | 34134→34134 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P132 | E-câu thường | example:w1-c003#0 | 我要买这个。 | wǒ yào mǎi zhè gè. | 34344→34344 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P133 | E-câu thường | example:w-017#1 | 我是学生，你呢？ | wǒ shì xué sheng, nǐ ne? | 342030→342030 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P134 | E-câu thường | example:w-055#0 | 你叫什么名字？ | nǐ jiào shén me míng zi? | 342020→342020 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P135 | E-câu thường | example:w-069#1 | 我现在在学校。 | wǒ xiàn zài zài xué xiào. | 344424→344424 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P136 | E-câu thường | example:w-096#0 | 今天几月几号？ | jīn tiān jǐ yuè jǐ hào? | 113434→113434 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P137 | E-câu thường | example:w-183#0 | 男孩子在那儿。 | nán hái zi zài nà ér. | 220442→220442 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P138 | E-câu thường | example:w-221#0 | 我家有四口人。 | wǒ jiā yǒu sì kǒu rén. | 313432→313432 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P139 | E-câu thường | example:w-310#0 | 上次我见过他。 | shàng cì wǒ jiàn guò tā. | 443441→443441 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P140 | E-câu thường | example:w-342#0 | 小朋友真可爱。 | xiǎo péng yǒu zhēn kě ài. | 323134→323134 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P141 | E-câu thường | example:w-376#0 | 书在桌子上边。 | shū zài zhuō zi shàng biān. | 141041→141041 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P142 | E-câu thường | example:w-067#0 | 你今天有时间吗？ | nǐ jīn tiān yǒu shí jiān ma? | 3113210→3113210 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P143 | E-câu thường | example:w-096#1 | 你妹妹今年几岁？ | nǐ mèi mei jīn nián jǐ suì? | 3401234→3401234 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P144 | E-câu thường | example:w-118#1 | 这个包八十块钱。 | zhè gè bāo bā shí kuài qián. | 4411242→4411242 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P145 | E-câu thường | example:w-135#0 | 小玲今年二十岁。 | Xiǎo Líng jīn nián èr shí suì. | 3212424→3212424 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P146 | E-câu thường | example:w-144#1 | 哥哥在北京工作。 | gē ge zài Běi jīng gōng zuò. | 1043114→1043114 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P147 | E-câu thường | example:w-171#0 | 我爱爸爸和妈妈。 | wǒ ài bà ba hé mā ma. | 3440210→3440210 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P148 | E-câu thường | example:w-196#0 | 今天是我的生日！ | jīn tiān shì wǒ de shēng rì! | 1143014→1143014 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P149 | E-câu thường | example:w-269#0 | 我们向菜园走去。 | wǒ men xiàng cài yuán zǒu qù. | 3044234→3044234 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P150 | E-câu thường | example:w-314#0 | 她是我的女朋友。 | tā shì wǒ de nǚ péng yǒu. | 1430323→1430323 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P151 | E-câu thường | example:w-360#0 | 星期天我去公园。 | xīng qī tiān wǒ qù gōng yuán. | 1113412→1113412 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P152 | E-câu thường | example:w-034#0 | 这家店从9点开到18点。 | zhè jiā diàn cóng 9 diǎn kāi dào 18 diǎn. | 41423143→41423143 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) |
| P153 | E-câu thường | example:w-056#1 | 请问，你叫什么名字？ | qǐng wèn, nǐ jiào shén me míng zi? | 34342020→34342020 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P154 | E-câu thường | example:w-089#0 | 她非常周到和耐心。 | tā fēi cháng zhōu dào hé nài xīn. | 11214241→11214241 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P155 | E-câu thường | example:w-130#1 | 今年是二零二六年。 | jīn nián shì èr líng èr liù nián. | 12442442→12442442 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền |
| P156 | E-câu thường | example:w-143#1 | 姐姐今年二十五岁。 | jiě jie jīn nián èr shí wǔ suì. | 30124234→30124234 | Nữ | Chậm | Câu đối chứng sạch (không ca khó) — đo chất lượng nền; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P157 | F-hội thoại | dialogue:t0-nen-tang#0 | 大家，早上好！ | dà jiā, zǎo shang hǎo! | 41303→41303 | Nữ (cô giáo) | Chậm | Hội thoại — vai Cô giáo (formal); nửa thanh 3 (đọc thấp, không đi lên) |
| P158 | F-hội thoại | dialogue:t8-giao-tiep#5 | 不客气，再见！ | bú kè qi, zài jiàn! | 24044→24044 | Nữ (cô giáo) | Chậm | Hội thoại — vai Bác bán hàng (formal) |
| P159 | F-hội thoại | dialogue:t8-giao-tiep#3 | 不远！走五分钟！ | bù yuǎn! zǒu wǔ fēn zhōng! | 433311→422311 | Nữ (cô giáo) | Chậm | Hội thoại — vai Bác bán hàng (formal); thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P160 | F-hội thoại | dialogue:t8-giao-tiep#1 | 在左边。走五分钟！ | zài zuǒ bian. zǒu wǔ fēn zhōng! | 4303311→4302311 | Nữ (cô giáo) | Chậm | Hội thoại — vai Bác bán hàng (formal); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P161 | F-hội thoại | dialogue:t0-nen-tang#1 | 早上好！ | zǎo shang hǎo! | 303→303 | Nam | Chậm | Hội thoại — vai Yubao (male); nửa thanh 3 (đọc thấp, không đi lên) |
| P162 | F-hội thoại | dialogue:t1-giao-tiep#2 | 谢谢你！ | xiè xie nǐ! | 403→403 | Nữ | Chậm | Hội thoại — vai Linh (female) |
| P163 | F-hội thoại | dialogue:t2-giao-tiep#1 | 你好！我叫Yubao。 | nǐ hǎo! wǒ jiào Yubao. | 3334→2234 | Nam | Chậm | Hội thoại — vai Yubao (male); thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P164 | F-hội thoại | dialogue:t3-giao-tiep#1 | 五月九号。 | wǔ yuè jiǔ hào. | 3434→3434 | Nữ | Chậm | Hội thoại — vai Linh (female); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P165 | F-hội thoại | dialogue:t3-giao-tiep#4 | 生日快乐！ | shēng rì kuài lè! | 1444→1444 | Nam | Chậm | Hội thoại — vai Yubao (male) |
| P166 | F-hội thoại | dialogue:t5-giao-tiep#0 | 现在几点？ | xiàn zài jǐ diǎn? | 4433→4423 | Nam | Chậm | Hội thoại — vai Yubao (male); thanh 3+3 → thanh đầu thành 2 |
| P167 | F-hội thoại | dialogue:t5-giao-tiep#5 | 好，四点见！ | hǎo, sì diǎn jiàn! | 3434→3434 | Nữ | Chậm | Hội thoại — vai Linh (female); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P168 | F-hội thoại | dialogue:t7-giao-tiep#4 | 好！三十块！ | hǎo! sān shí kuài! | 3124→3124 | Nữ | Chậm | Hội thoại — vai Chủ tiệm (female); nửa thanh 3 (đọc thấp, không đi lên) |
| P169 | F-hội thoại | dialogue:t8-giao-tiep#2 | 车站远吗？ | chē zhàn yuǎn ma? | 1430→1430 | Nam | Chậm | Hội thoại — vai Yubao (male); nửa thanh 3 (đọc thấp, không đi lên) |
| P170 | F-hội thoại | dialogue:t0-nen-tang#5 | 请问，你是Yubao吗？ | qǐng wèn, nǐ shì Yubao ma? | 34340→34340 | Nữ | Chậm | Hội thoại — vai Linh (female); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P171 | F-hội thoại | dialogue:t1-giao-tiep#0 | 早上好！你好！ | zǎo shang hǎo! nǐ hǎo! | 30333→30223 | Nữ | Chậm | Hội thoại — vai Linh (female); thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P172 | F-hội thoại | dialogue:t1-giao-tiep#1 | 早上好！请坐。 | zǎo shang hǎo! qǐng zuò. | 30334→30234 | Nam | Chậm | Hội thoại — vai Yubao (male); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P173 | F-hội thoại | dialogue:t1-giao-tiep#5 | 老师，早上好！ | lǎo shī, zǎo shang hǎo! | 31303→31303 | Nam | Chậm | Hội thoại — vai Yubao (male); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P174 | F-hội thoại | dialogue:t4-giao-tiep#2 | 你有哥哥吗？ | nǐ yǒu gē ge ma? | 33100→23100 | Nữ | Chậm | Hội thoại — vai Linh (female); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P175 | F-hội thoại | dialogue:t4-giao-tiep#3 | 我没有哥哥。 | wǒ méi yǒu gē ge. | 32310→32310 | Nam | Chậm | Hội thoại — vai Yubao (male); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P176 | F-hội thoại | dialogue:t7-giao-tiep#2 | 这个四十块。 | zhè gè sì shí kuài. | 44424→44424 | Nữ | Chậm | Hội thoại — vai Chủ tiệm (female) |
| P177 | F-hội thoại | dialogue:t0-nen-tang#4 | 我是Yubao，我很高兴！ | wǒ shì Yubao, wǒ hěn gāo xìng! | 343314→342314 | Nam | Chậm | Hội thoại — vai Yubao (male); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P178 | F-hội thoại | dialogue:t2-giao-tiep#4 | 你是中国人吗？ | nǐ shì Zhōng guó rén ma? | 341220→341220 | Nữ | Chậm | Hội thoại — vai Linh (female); nửa thanh 3 (đọc thấp, không đi lên) |
| P179 | F-hội thoại | dialogue:t3-giao-tiep#0 | 请问，几月几号？ | qǐng wèn, jǐ yuè jǐ hào? | 343434→343434 | Nam | Chậm | Hội thoại — vai Yubao (male); nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P180 | F-hội thoại | dialogue:t4-giao-tiep#0 | Yubao，你家有几个人？ | Yubao, nǐ jiā yǒu jǐ gè rén? | 313342→312342 | Nữ | Chậm | Hội thoại — vai Linh (female); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P181 | G-mẫu/đọc | pattern:p-t0-2 | 我很高兴。 | wǒ hěn gāo xìng. | 3314→2314 | Nữ | Chậm | Câu mẫu pattern; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P182 | G-mẫu/đọc | pattern:p-t0-3 | 老师，请坐！ | lǎo shī, qǐng zuò! | 3134→3134 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P183 | G-mẫu/đọc | pattern:p-t1-1 | 老师好！ | lǎo shī hǎo! | 313→313 | Nữ | Tách | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) |
| P184 | G-mẫu/đọc | pattern:p-t1-2 | 谢谢你！不客气。 | xiè xie nǐ! bú kè qi. | 403240→403240 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) |
| P185 | G-mẫu/đọc | pattern:p-t1-3 | 对不起！没关系。 | duì bu qǐ! méi guān xi. | 403210→403210 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) |
| P186 | G-mẫu/đọc | pattern:p-t2-1 | 我叫Yubao。 | wǒ jiào Yubao. | 34→34 | Nữ | Tách | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) |
| P187 | G-mẫu/đọc | pattern:p-t2-3 | 很高兴认识你！ | hěn gāo xìng rèn shi nǐ! | 314403→314403 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) |
| P188 | G-mẫu/đọc | pattern:p-t3-1 | 你今年几岁？ | nǐ jīn nián jǐ suì? | 31234→31234 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P189 | G-mẫu/đọc | pattern:p-t4-1 | 我家有四个人。 | wǒ jiā yǒu sì gè rén. | 313442→313442 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P190 | G-mẫu/đọc | pattern:p-t4-3 | 他是我的好朋友。 | tā shì wǒ de hǎo péng you. | 1430320→1430320 | Nữ | Chậm | Câu mẫu pattern; nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P191 | G-mẫu/đọc | pattern:p-t5-2 | 你明天下午有时间吗？ | nǐ míng tiān xià wǔ yǒu shí jiān ma? | 321433210→321423210 | Nữ | Chậm | Câu mẫu pattern; thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P192 | G-mẫu/đọc | pattern:p-t5-3 | 我们下午两点见！ | wǒ men xià wǔ liǎng diǎn jiàn! | 3043334→3042234 | Nữ | Chậm | Câu mẫu pattern; thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P193 | G-mẫu/đọc | reading:r-t1¶0 | 我是Yubao。 | wǒ shì | 34→34 | Nữ | Tách | Câu trong bài đọc (đoạn đơn câu); nửa thanh 3 (đọc thấp, không đi lên) |
| P194 | G-mẫu/đọc | reading:r-t1¶1 | 同学是Linh。 | tóng xué shì | 224→224 | Nữ | Tách | Câu trong bài đọc (đoạn đơn câu) |
| P195 | G-mẫu/đọc | reading:r-t1¶1 | 老师很好，Linh很好，大家很好。 | lǎo shī hěn hǎo hěn hǎo dà jiā hěn hǎo | 3133334133→3122234123 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P196 | G-mẫu/đọc | reading:r-t1¶2 | 我很好，我太高兴了。 | wǒ hěn hǎo wǒ tài gāo xìng le | 33334140→22234140 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) |
| P197 | G-mẫu/đọc | reading:r-t1¶2 | 老师再见，同学再见！ | lǎo shī zài jiàn tóng xué zài jiàn | 31442244→31442244 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); nửa thanh 3 (đọc thấp, không đi lên) |
| P198 | G-mẫu/đọc | reading:r-t2¶0 | 老师认识我，老师叫我的名字。 | lǎo shī rèn shi wǒ lǎo shī jiào wǒ de míng zi | 314033143020→314023143020 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); thanh 3+3 → thanh đầu thành 2 · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) · nửa thanh 3 (đọc thấp, không đi lên) |
| P199 | G-mẫu/đọc | reading:r-t2¶1 | Linh是我的同学。 | shì wǒ de tóng xué | 43022→43022 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); nửa thanh 3 (đọc thấp, không đi lên) |
| P200 | G-mẫu/đọc | reading:r-t2¶1 | Linh是中国人，我是越南人。 | shì Zhōng guó rén wǒ shì Yuè nán rén | 412234422→412234422 | Nữ | Chậm | Câu trong bài đọc (đoạn đơn câu); nửa thanh 3 (đọc thấp, không đi lên) |

## Mục 2 — Mẫu SSML và cách sinh theo kênh

Định dạng đầu ra thống nhất cả 3 kênh: **MP3 mono 24 kHz, 48 kbit/s** — trùng định dạng thư viện hiện tại (`AUDIO_24KHZ_48KBITRATE_MONO_MP3` của pipeline Edge cũ) để file mới thay vào không lệch chuẩn. Kokoro xuất WAV nên chuyển đổi bằng ffmpeg: `ffmpeg -i in.wav -ar 24000 -ac 1 -b:a 48k out.mp3`.

### 2.1 Azure — mẫu theo loại nội dung

Khung chung (mọi request):

```xml
<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis"
       xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-CN">
  <voice name="zh-CN-XiaoxiaoNeural"> ... </voice>
</speak>
```

Giọng nam đổi `voice name` thành `zh-CN-YunxiNeural`. Không dùng `mstts:express-as` ở thí điểm (giữ giọng trung tính, tránh thêm biến).

**(a) Từ đơn / cụm từ thường** — để chữ trần, engine tự đọc:

```xml
<voice name="zh-CN-XiaoxiaoNeural">水果</voice>
```

**(b) Từ đa âm — ép pinyin bằng `<phoneme>` (điểm Azure thắng Google):**
Thuật toán `sapi` của Azure cho zh-CN nhận pinyin viết rời từng âm tiết kèm số thanh (1–4; khinh thanh dùng 5). Bọc **toàn bộ từ**, không bọc từng chữ lẻ:

```xml
<!-- 银行 phải đọc yín háng, không phải yín xíng -->
<voice name="zh-CN-XiaoxiaoNeural"><phoneme alphabet="sapi" ph="yin 2 hang 2">银行</phoneme></voice>
<!-- 还是 phải đọc hái shi -->
<voice name="zh-CN-XiaoxiaoNeural"><phoneme alphabet="sapi" ph="hai 2 shi 5">还是</phoneme></voice>
```

Bảng ép pinyin cho toàn bộ tầng B (áp cả khi từ xuất hiện trong câu ở tầng C/D/E/F/G):

| Từ | Đọc đúng | `ph` (sapi) | Đọc sai phải tránh |
|---|---|---|---|
| 好吃 | hǎo chī | `hao 3 chi 1` | hào |
| 好看 | hǎo kàn | `hao 3 kan 4` | hào, kān |
| 便宜 | pián yi | `pian 2 yi 5` | biàn yí |
| 觉得 | jué de | `jue 2 de 5` | jiào |
| 睡觉 | shuì jiào | `shui 4 jiao 4` | jué |
| 快乐 | kuài lè | `kuai 4 le 4` | yuè |
| 高兴 | gāo xìng | `gao 1 xing 4` | xīng |
| 地铁 | dì tiě | `di 4 tie 3` | de |
| 看见 | kàn jiàn | `kan 4 jian 4` | kān |
| 没有 | méi yǒu | `mei 2 you 3` | mò |
| 还是 | hái shi | `hai 2 shi 5` | huán |
| 多少 | duō shao | `duo 1 shao 5` | shǎo (đọc nặng) |
| 银行 (TEST) | yín háng | `yin 2 hang 2` | xíng |
| 不行 (TEST) | bù xíng | `bu 4 xing 2` | háng |
| 长大 (TEST) | zhǎng dà | `zhang 3 da 4` | cháng |
| 音乐 (TEST) | yīn yuè | `yin 1 yue 4` | lè |
| 还书 (TEST) | huán shū | `huan 2 shu 1` | hái |

Hai việc thí điểm phải xác minh ngay ở lô đầu (ghi vào phiếu chấm): (1) khinh thanh bằng số `5` có được engine tôn trọng không — nếu không, bỏ số cho âm tiết khinh thanh và so kết quả; (2) `<phoneme>` có làm engine đọc cứng/đứt quãng ở từ 3 âm tiết không （中国 zhōng guó không cần ép — chỉ ép khi có nguy cơ đọc sai thật).

Về dài hạn: khi sinh toàn bộ, không chèn `<phoneme>` tay từng file — gom bảng ép pinyin này thành **một file lexicon `.pls` duy nhất** (W3C Pronunciation Lexicon) đặt ở URL công khai và khai `<lexicon uri="..."/>` trong SSML. Thí điểm dùng `<phoneme>` inline để kiểm chứng cách đọc; cách đọc nào đậu cổng kiểm mới được đóng vào lexicon.

**(c) Câu thường / câu ví dụ** — chữ trần, giữ nguyên dấu câu (engine ngắt nghỉ theo dấu câu tiếng Trung). Chỉ chèn `<phoneme>` cho từ đa âm nếu xuất hiện trong câu:

```xml
<voice name="zh-CN-XiaoxiaoNeural">我觉得今天很好。</voice>
<!-- nếu câu chứa 觉得 thuộc nhóm phải ép: -->
<voice name="zh-CN-XiaoxiaoNeural">我<phoneme alphabet="sapi" ph="jue 2 de 5">觉得</phoneme>今天很好。</voice>
```

**(d) Câu hội thoại** — một request cho một câu thoại (app phát theo câu), giọng theo cột Giọng ở Mục 1. Không chèn break giữa các câu vì file tách riêng. Câu hỏi/cảm thán giữ nguyên dấu ？/！ để engine lên/xuống giọng.

**(e) Bản chậm — tổng hợp lại ở tốc độ thấp, TUYỆT ĐỐI không kéo giãn file:**
Mục tiêu đo được: bản thường ≈160 ký tự/phút → bản chậm = 0,78× ≈ 125 ký tự/phút.

```xml
<voice name="zh-CN-XiaoxiaoNeural"><prosody rate="0.78">我明天去学校。</prosody></voice>
```

Nếu lô đầu đo ra lệch dải (Mục 3, cổng G4), chỉnh `rate` theo hệ số đo thật (rate_mới = rate_cũ × tốc_độ_đo / tốc_độ_đích) rồi sinh lại — không chấp nhận bản chậm bằng cách đổi tốc độ phát trong app.

**(f) Bản tách âm tiết** — tách bằng `<break>` giữa các chữ, chữ đa âm vẫn bọc `<phoneme>`:

```xml
<!-- 水果 tách: shuǐ | guǒ, nghỉ 250ms -->
<voice name="zh-CN-XiaoxiaoNeural">水<break time="250ms"/>果</voice>
<!-- 银行 tách + ép: yín | háng -->
<voice name="zh-CN-XiaoxiaoNeural"><phoneme alphabet="sapi" ph="yin 2">银</phoneme><break time="250ms"/><phoneme alphabet="sapi" ph="hang 2">行</phoneme></voice>
```

Nghỉ 250 ms là mốc khởi điểm; nếu nghe thấy rời rạc quá thì hạ 200 ms ở lô sau (ghi vào phiếu chấm, không tự đổi giữa chừng trong cùng một lô A/B).

### 2.2 Google Neural2 — giới hạn và cách bù

Google nhận SSML gồm `<speak> <voice> <prosody> <break> <say-as>` — đủ cho bản thường, bản chậm (`<prosody rate="78%">`) và bản tách (`<break time="250ms"/>`). Chọn giọng bằng thuộc tính trong request (ngoài SSML): `languageCode: "cmn-CN"`, `name: "cmn-CN-Neural2-A"` (nữ) / `"cmn-CN-Neural2-B"` (nam).

**Giới hạn cứng:** Google **không có custom lexicon và không ép được pinyin** cho chữ Hán — từ đa âm engine tự đoán theo ngữ cảnh, đoán sai là sai. Không có SSML nào sửa được việc này. Cách bù (đã tính vào thiết kế thí điểm):
1. **Cổng kiểm bắt lỗi:** mọi mục tầng B (và mọi từ đa âm xuất hiện trong câu) bắt buộc qua cổng thanh G2+G3 (Mục 3). Google rớt ca nào, ca đó ghi "Google không đạt — lý do lexicon" vào phiếu chấm. Đây là số liệu quyết định, không phải lỗi vận hành.
2. **Ngữ cảnh hoá (hỗ trợ mềm, không đảm bảo):** với từ đa âm đứng một mình, sinh kèm một câu ngữ cảnh rõ nghĩa ở file riêng để tham khảo cách engine đoán — nhưng **không** dùng mẹo này để "lách" cho file chính thức, vì đoán theo ngữ cảnh không ổn định giữa các lần sinh.
3. **Kết luận thiết kế đã chốt:** bất kể điểm A/B, **ZH production đi Azure** vì chỉ Azure ép được phát âm; Google là kênh chính cho JA/EN (nơi vấn đề lexicon nhẹ hơn và đã có kế hoạch cổng kiểm riêng cho JA) và là đối chứng ở thí điểm này. A/B chỉ đảo kết luận nếu Azure thua chất lượng nền rõ rệt (quy tắc ở Mục 4).

### 2.3 Kokoro local — cách sinh

Chạy trong `asrvenv` (cài thêm gói `kokoro` + `soundfile`, vẫn 0 đồng, model tải 1 lần ~330 MB): giọng `zf_xiaoxiao` (nữ) / `zm_yunxi` (nam), `speed=1.0` bản thường, `speed=0.8` bản chậm, bản tách = đưa từng chữ kèm dấu cách/nghỉ. G2P tiếng Trung của Kokoro (misaki + jieba) xử lý đa âm yếu — dự kiến rớt tầng B; đó chính là mốc đo cần ghi lại, không phải sự cố.


## Mục 3 — Đặc tả cổng kiểm cho file thí điểm (chạy local, 0 đồng)

Mọi file sinh ra — cả 3 kênh, cả biến thể — phải qua 5 cổng dưới đây trước khi được chấm A/B. Cổng chạy hoàn toàn local trên máy Gaia, không gọi API trả phí nào.

**Công cụ local sẵn có (đã kiểm thực tế):**
- `~/workspace/yubao-lang-audit/work/asrvenv/` — venv dùng cho cổng: `sherpa-onnx 2.0.3` + model ASR tại `work/models/model.int8.onnx` (bộ máy đã dùng ở đợt kiểm âm thanh 1), `pypinyin 0.55.0`, `numpy`, `PyAV`. *Ghi chú đính chính: venv `/tmp/audit` nhắc trong các tài liệu trước đã không còn (thư mục tạm bị dọn); bản đang sống là `work/asrvenv` — mọi script cổng kiểm trỏ vào đây.*
- `ffmpeg`/`ffprobe` ở `/usr/bin` — toàn vẹn, đo thời lượng, cắt im lặng, chuẩn hoá định dạng.
- Script F0 nền numpy tại `work/step6_f0.py` (đợt kiểm 1) — nâng cấp thành bộ phân loại contour cho cổng G3.
- Thiếu và được phép cài thêm vào venv (0 đồng): `kokoro`, `soundfile` (cho kênh Kokoro). Không cần thư viện nào khác.

**Đầu vào kỳ vọng (ground truth):** manifest `work/pilot200.json` — mỗi mục có sẵn: chữ gốc, pinyin gốc, chuỗi thanh gốc và **chuỗi thanh bề mặt** đã tính theo quy tắc biến điệu. Cổng không bao giờ chấm theo pinyin gốc ở các ca biến điệu.

| Cổng | Kiểm gì | Cách đo | Ngưỡng ĐẠT |
|---|---|---|---|
| **G0 — Toàn vẹn & định dạng** | File mở được, đúng chuẩn thư viện, không thừa im lặng | ffprobe giải mã trọn file; đo độ dài; đo im lặng đầu/cuối bằng `silencedetect` | Giải mã không lỗi; MP3 mono 24 kHz 48 kbit/s; thời lượng ≥0,25 s (từ) / ≥0,8 s (câu); im lặng đầu và cuối mỗi đầu ≤200 ms (vượt thì cắt bằng ffmpeg rồi đo lại — cắt xong mới chấm các cổng sau) |
| **G1 — ASR đối chiếu câu gốc** | Engine có đọc đúng chữ không (bắt lỗi kiểu đọc ra "字幕") | sherpa-onnx chép lại → bỏ dấu câu/khoảng trắng → tính CER (Levenshtein) so với chữ gốc | Từ/cụm ≤3 âm tiết: khớp **100%**. Câu: **CER ≤2%**. Ngoại lệ đã định trước: câu chứa tên Latin (Yubao/Linh) — loại token tên khỏi CER, phần tên chuyển sang nghe người thật ở Mục 4 |
| **G2 — Chuỗi thanh qua ASR+pinyin (lưới thô)** | Thanh có lệch hàng loạt không | pypinyin chuyển bản chép ASR thành chuỗi số thanh → so với chuỗi thanh **bề mặt** kỳ vọng | Toàn lô theo kênh: khớp **≥98%** số âm tiết. Từng file: lệch ở âm tiết đích của tầng B/C/D (âm tiết đa âm, âm tiết biến điệu) = **rớt ngay**, không tính vào tỉ lệ chung |
| **G3 — Contour F0 (cổng thanh thật)** | Thanh đọc ra có đúng hình không | Giải mã PCM → trích F0 (autocorrelation/YIN trên numpy, nền từ `step6_f0.py`) → cắt âm tiết theo bao năng lượng → phân loại contour từng âm tiết: 1=phẳng cao, 2=đi lên, 3=trũng/thấp, 4=đi xuống, 0=ngắn+yếu | Tầng B/C/D: **100%** âm tiết đích phân loại đúng thanh bề mặt (thanh 3 trước thanh khác chấp nhận contour thấp-phẳng = nửa thanh 3; khinh thanh chấp nhận ngắn + F0 đi theo âm tiết trước). Tầng A/E/F/G: ≥90% âm tiết mỗi file. Ca phân loại sát ngưỡng → gắn cờ **"F0-mờ"**, không tự rớt — đẩy sang nghe người thật quyết |
| **G4 — Tốc độ** | Đọc có đúng dải HSK 1 không | Đếm âm tiết ÷ thời lượng phần có tiếng (sau cắt im lặng) | Chỉ áp cho file ≥4 âm tiết. Bản thường: **2,40–2,93 âm tiết/giây** (160 ký tự/phút ±10%). Bản chậm: **1,87–2,29 âm tiết/giây** (0,78× ±10%). Bản tách: mỗi âm tiết 250–700 ms (không tính `<break>`) |

**Vì sao cần cả G2 lẫn G3:** G2 rẻ và nhanh nhưng có trần đã biết — ASR tự sửa lỗi thanh trong 41,9–64,6% trường hợp (kiểm chứng TingYin, đã xác nhận ở vòng kiểm chứng 1), và pypinyin cho thanh *từ điển của chữ được chép ra*, không phải thanh *âm thanh thật*. Nên G2 chỉ là lưới thô bắt lỗi lớn; **kết luận thanh điệu lấy từ G3 (F0) + nghe người thật**. Không cổng nào được phép bỏ qua vì "kênh này uy tín".

**Ánh xạ (thuộc G0):** tên file phải khớp manifest (`Pxxx.<kênh>[<-slow|-split>].mp3`); file thừa hoặc thiếu so với manifest = cả lô dừng, kiểm lại script sinh trước khi chấm tiếp.

**Đầu ra của cổng:** một file `pilot-gate-results.csv` mỗi dòng = 1 file audio, cột: mã, kênh, biến thể, G0–G4 (ĐẠT/RỚT/F0-mờ), CER, chuỗi thanh nghe được, tốc độ đo, ghi chú lỗi. Phiếu chấm ở Mục 4 tổng hợp từ file này — không chấm tay từ đầu.


## Mục 4 — Phiếu chấm A/B và quy tắc chốt giọng

Chấm sau khi cổng kiểm (Mục 3) chạy xong toàn bộ 200 file × 3 kênh × biến thể. Số liệu máy lấy từ `pilot-gate-results.csv`; điểm nghe do người thật chấm mù.

### 4.1 Tiêu chí và quy tắc chốt

| # | Tiêu chí | Cách tính | Kỳ vọng / ngưỡng |
|---|---|---|---|
| 1 | Tỉ lệ qua cổng lần sinh đầu | File ĐẠT cả G0–G4 ÷ tổng file, theo kênh | Kênh chính cần ≥90% ngay lần đầu (phần còn lại xử lý ở vòng sinh lại có giới hạn, Mục 5) |
| 2 | Tỉ lệ qua cổng sau tối đa 2 lần sinh lại | Như trên, sau vòng sửa có chủ đích (thêm/chỉnh `<phoneme>`, chỉnh `rate`) | Kênh chính cần **≥97%** |
| 3 | Lỗi thanh theo F0 (G3) | Tổng số âm tiết phân loại sai thanh bề mặt + bảng cặp nhầm (kỳ vọng→nghe được, vd 3→2, 2→3) | So trực tiếp giữa các kênh; riêng tầng B/C/D tính tách |
| 4 | Lỗi ép pinyin (tầng B) | Số ca đa âm đọc sai âm đích ÷ 18 | Azure kỳ vọng 0–1 (có `<phoneme>`); Google/Kokoro ghi nguyên trạng — đây là tiêu chí phân hạng chính |
| 5 | Tốc độ đạt dải | % file trong dải G4 + độ lệch trung bình khỏi 2,67 âm tiết/giây | Kênh nào lệch hệ thống (cùng dấu, >5%) thì ghi rõ hệ số `rate` cần chỉnh |
| 6 | Điểm nghe người thật | Xem 4.2 | Chênh >0,5 điểm trung bình giữa hai kênh = khác biệt có ý nghĩa |
| 7 | Vận hành | Số request lỗi/throttle, tổng thời gian sinh 200 file, ký tự bị trừ quota | Chỉ ghi nhận; chênh lệch nhỏ không đổi kết luận |

**Quy tắc chốt (đã định trước, không thương lượng lại sau khi thấy kết quả):**
- **Azure chốt kênh chính ZH** nếu: tiêu chí 2 đạt ≥97% **và** tiêu chí 4 của Azure thấp hơn Google rõ rệt (đúng kỳ vọng lexicon) **và** điểm nghe của Azure không thua Google quá 0,5.
- Nếu Azure thua điểm nghe >0,5 **hoặc** tỉ lệ qua cổng của Azure thấp hơn Google: **dừng** — không sinh toàn bộ, mang số liệu về báo user quyết lại. Không tự ý đổi kênh.
- Kokoro không tham gia chốt (đã biết hạng D cho tiếng Trung); kết quả của nó chỉ trả lời câu hỏi "dự phòng local dùng được tới đâu" — nếu Kokoro bất ngờ đạt ≥90% qua cổng ở tầng A/E (từ/câu thường), ghi nhận là phương án khẩn cấp khi hai kênh cloud cùng chết.

### 4.2 Nghe người thật (chấm mù)

- Mẫu nghe: **30 file/kênh** = toàn bộ file bị gắn cờ (RỚT hoặc F0-mờ, tối đa 15) + ngẫu nhiên đủ 30 từ file ĐẠT, trải đều các tầng. Đổi tên file thành mã mù (`M01`–`M90`) trước khi nghe, người chấm không biết kênh.
- Mỗi file chấm 3 thang 1–5: **đúng thanh** · **tự nhiên** · **rõ chữ**. Người chấm tối thiểu: user. Nếu có thêm người thứ hai (người bản ngữ hoặc người học Trung lâu năm) thì chấm độc lập rồi lấy trung bình — ghi rõ số người chấm vào phiếu.
- Các ca tranh cãi (máy ĐẠT nhưng người nghe ≤2 điểm đúng thanh, hoặc ngược lại) → nghe lại tập thể tại chỗ và ghi phán quyết cuối vào phiếu; các ca này cũng là dữ liệu hiệu chuẩn lại ngưỡng G3 cho đợt sinh toàn bộ.

### 4.3 Mẫu phiếu (điền sau khi chạy)

```
PHIẾU CHẤM A/B GIỌNG — Yubao Lang · Đợt thí điểm 200 file HSK 1
Ngày chạy: ____  Người chấm nghe: ____  Số file mỗi kênh: 200 (+ biến thể: ____)

                Azure F0        Google Neural2     Kokoro local
Qua cổng lần 1   ____%           ____%              ____%
Qua cổng sau
  ≤2 lần sửa     ____%           ____%              ____%
Lỗi thanh F0
  (tổng số)      ____            ____               ____
  cặp nhầm chính ____            ____               ____
Lỗi đa âm (B)    ____/18         ____/18            ____/18
Tốc độ trong dải ____%           ____%              ____%
Điểm nghe TB
  đúng thanh     ____/5          ____/5             ____/5
  tự nhiên       ____/5          ____/5             ____/5
  rõ chữ         ____/5          ____/5             ____/5
Request lỗi      ____            ____               ____
Thời gian sinh   ____            ____               ____

Theo tầng (tỉ lệ qua cổng cuối):  A __/__/__   B __/__/__   C __/__/__   D __/__/__   E __/__/__   F __/__/__   G __/__/__
Ca khinh thanh số 5 (Azure): tôn trọng / không tôn trọng — bằng chứng: ____
Phoneme làm cứng giọng: có / không — file: ____

KẾT LUẬN (theo quy tắc 4.1): Chốt kênh chính ZH = ____________
Hệ số rate cần chỉnh cho bản chậm: ____________
Việc kéo theo: ______________________________________________
```


## Mục 5 — Kế hoạch sinh toàn bộ sau thí điểm (theo quota tháng, 0 đồng)

Chỉ bắt đầu khi phiếu chấm (Mục 4) kết luận chốt được kênh. Số liệu khối lượng là số **đo thật từ repo** ở vòng áp dụng (không phải ước lượng): ZH 36.560 ký tự thật; EN 118.927; JA 45.352.

### 5.1 Ngân sách quota

| Ngôn ngữ | Kênh | Ký tự chữ | Biến thể | Ký tự tính quota | Hạn mức free/tháng | Kết luận |
|---|---|---|---|---|---|---|
| ZH | Azure F0 | 36.560 | thường + chậm + tách → 75.502 ký tự chữ | ×2 cho CJK ≈ **151.000** (≈227.000 nếu tính biên sinh lại ×1,5) | 500.000 | **Gọn trong tháng 1**, còn dư >50% |
| EN | Google Neural2 | 118.927 | ×2 biến thể = 237.854 | ×1 = 237.854 | 1.000.000 | Tháng 2, dùng ~24% |
| JA | Google Neural2 | 45.352 | ×2 biến thể ≈ 90.704 | ×1 ≈ 90.704 | 1.000.000 | Tháng 2, dùng ~9% |

Lịch: **Tháng 1** — thí điểm (tuần đầu, ~0,6% quota) → chốt giọng → sinh toàn bộ ZH trên Azure F0. **Tháng 2** — EN + JA trên Google. Không dồn ZH sang Google để "đi nhanh" (lý do lexicon, Mục 2.2) và không dồn EN/JA sang Azure (để dành quota Azure cho ZH sinh lại + nội dung mới).

Riêng JA: không có kênh lexicon như ZH, nên trước khi sinh phải đóng **bảng cách đọc kỳ vọng** (furigana/yomigana lấy từ dữ liệu nội dung của app) làm ground truth cho cổng kiểm — item nào cổng bắt được đọc sai mà sinh lại 2 lần vẫn sai thì vào diện cách ly (5.4) chứ không ép bằng SSML được. Đây là khác biệt đã biết và chấp nhận trong kế hoạch 0 đồng.

### 5.2 Thứ tự sinh (trong từng ngôn ngữ: theo stage tăng dần, trong stage: theo thứ tự dưới đây)

1. Từ đơn + bản tách âm tiết (nền của mọi bài học, cũng là phần module thanh điệu GĐ1 dùng).
2. Câu ví dụ của từ (bản thường + bản chậm).
3. Câu hội thoại (đúng giọng theo vai) + câu mẫu pattern.
4. Câu bài đọc (bản thường + bản chậm).
5. Nội dung ngoài stage (foundation/onboarding trong `src/`) — sau cùng vì ít người học chạm tới nhất.

Mỗi item sinh đủ biến thể của nó trong cùng một lượt (thường → chậm → tách) để cổng kiểm chấm một lần, tránh quay lại.

### 5.3 Nhịp chạy và throttle

- **Azure F0: trần 20 giao dịch/60 giây.** Runner chạy **1 request tại một thời điểm, giãn tối thiểu 3,2 giây/request** (dưới trần ~6%). Ước lượng ZH: ~6.800 file thường + biến thể ≈ 9.000 request ≈ **8 giờ chạy rải** — chia thành các phiên 1–2 giờ, không cần chạy liên tục. Lỗi 429/5xx: backoff lũy thừa 5 → 10 → 20 → 40 → 60 giây, tối đa 5 lần, vẫn lỗi thì ghi sổ và đi tiếp item khác (không kẹt cả đợt).
- **Google:** trần mềm tự đặt = ngưỡng đếm ký tự phía client trong runner (50.000 ký tự/ngày, trừ lùi 10% an toàn — *không phải quota cap của Google, vốn không có metric ký tự/ngày*); runner tự dừng trong ngày khi chạm trần mềm, hôm sau chạy tiếp. Budget alert ở Mục 6 là lớp báo động phụ.
- **Chặn cứng phía runner (bắt buộc, độc lập với nhà cung cấp):** bộ đếm ký tự tính tiền theo tháng trong sổ (5.4); Azure chạm **480.000** là runner tự dừng chờ tháng sau (chừa 20.000 đệm); Google chạm trần mềm ngày là dừng trong ngày. Không có đường nào để runner tự vượt các chặn này.

### 5.4 Sổ sinh và cách chạy tiếp qua tháng

Một file sổ duy nhất: `~/workspace/yubao-lang-audit/work/gen-ledger.jsonl` — **mỗi dòng = 1 file audio cần sinh**, trường:

```
{item_id, lang, text, variant: thuong|cham|tach, channel, voice,
 expected_tones_surface, billed_chars, status: pending|done|pass|fail|quarantine,
 attempts, gate: {G0..G4}, updated_at, month_bucket: "2026-12"}
```

Luật vận hành sổ:
- Runner chỉ xử lý dòng `pending` hoặc `fail` còn lượt thử; dòng `pass` **không bao giờ sinh lại** — chạy tiếp qua tháng chỉ là chạy tiếp từ đúng dòng đang dở, không trùng, không sót.
- Đổi tháng: `month_bucket` mới, bộ đếm quota reset theo tháng lịch của nhà cung cấp; các dòng chưa `pass` giữ nguyên trạng thái và đi tiếp.
- File sinh ra vào thư mục staging theo đợt (`prod-staging/<lang>/`), qua cổng kiểm mới được **sao đè đúng đường dẫn audio cũ** mà content đang trỏ tới (thay thế giữ nguyên đường dẫn — không sửa content JSON, không đổi tên file). File cũ của item chưa có bản thay đạt chuẩn vẫn phát bình thường trong app.
- Sau mỗi đợt sao đè: bump `CACHE_NAME` của service worker (luật cache của app) để người học không bị giữ file cũ.

### 5.5 File rớt cổng kiểm — vòng đời

1. Rớt lần 1 → sinh lại tự động với sửa có chủ đích theo loại lỗi: sai âm đa âm → thêm/chỉnh `<phoneme>` (Azure) hoặc đánh dấu "không ép được" (Google); sai tốc độ → chỉnh `rate` theo hệ số đo; CER cao → sinh lại nguyên trạng 1 lần (loại trừ lỗi ngẫu nhiên của engine).
2. Rớt lần 2 → thử lần cuối với biến thể sửa mạnh nhất (Azure: ép phoneme từng âm tiết lỗi; Google ZH: chuyển item sang Azure chạy ké quota — chỉ dành cho item ZH, ghi rõ vào sổ).
3. Rớt lần 3 → **`quarantine`**: item giữ file cũ trong app, dòng sổ ghi lý do + số liệu cổng. Danh sách cách ly được tổng hợp cuối mỗi đợt cho Gaia duyệt: hoặc chấp nhận để file cũ vĩnh viễn, hoặc đưa vào danh sách thu/sinh thủ công riêng. **Không item nào được vào app ở trạng thái chưa qua cổng** — đây là luật đã chốt sau sự cố file đọc "字幕".


## Mục 6 — Việc cần user làm tay (14 bước, ~15–20 phút, trên máy net)

Chỉ có 2 việc Gaia không tự làm được: đăng ký tài khoản (cần thẻ xác minh của user) và lấy key. Làm đúng thứ tự: **Phần A xong mới tới Phần B**. Không bước nào trừ tiền nếu làm đúng các điểm in đậm.

### Phần A — Azure free (7 bước)

1. Vào `portal.azure.com` → chọn gói **Azure free account** → đăng nhập tài khoản Microsoft (chưa có thì tạo mới bằng email thường dùng).
2. Điền thông tin cá nhân + số điện thoại xác minh qua SMS.
3. Thêm thẻ ngân hàng để **xác minh danh tính** — Azure có thể giữ một khoản tạm ~1 USD rồi tự hoàn, **không phải mua hàng**. Xong bước này tài khoản có $200 credit dùng thử 30 ngày — **kệ nó hết hạn, không bấm "Upgrade" bao giờ** (nâng cấp là đường duy nhất khiến hệ thống có thể tính tiền sau này).
4. Ở thanh tìm kiếm của portal, gõ `Speech` → chọn **Azure AI Speech** → **Create**.
5. Tạo resource với đúng 2 lựa chọn sống còn: **Pricing tier = `F0` (Free)** — chọn nhầm `S0` là mất tiền thật; **Region = `Southeast Asia`**. Tên resource đặt tuỳ ý, ví dụ `yubao-tts`.
6. Tạo xong → mở resource → mục **Keys and Endpoint** → chép lại 2 thứ: `KEY 1` và `Location/Region`.
7. Gửi 2 giá trị đó cho Gaia qua kênh an toàn (không dán vào file trong repo, không gửi kèm ảnh chụp màn hình công khai). **Xong phần A — từ đây Gaia tự chạy thí điểm Azure, user không phải mở portal nữa.**

### Phần B — Google Cloud (7 bước)

1. Vào `console.cloud.google.com` → đăng nhập Google → **New Project** → đặt tên project là:
```
yubao-tts
```
2. Vào **Billing** → **Link a billing account** → gắn thẻ ngân hàng. Bước này **bắt buộc để bật API** dù dùng free tier — chưa phát sinh phí, nhưng vì Google không chặn cứng sẵn nên 3 bước sau là khoá an toàn, làm ngay trong cùng phiên.
3. Vào **APIs & Services → Library** → tìm và **Enable** đúng API này:
```
Cloud Text-to-Speech API
```
4. **Đặt cảnh báo ngân sách (lớp biết — làm ngay trong cùng phiên):** Billing → **Budgets & alerts** → tạo budget **10.000đ/tháng**, bật alert ở 50%/90%/100%. *Đính chính kiểm chứng vòng 2: Google KHÔNG có metric ký tự/ngày — không tồn tại "quota cap ký tự/ngày" để đặt; phanh cứng thật nằm ở phía Gaia: runner đếm ký tự phía client và tự dừng ở ngưỡng an toàn dưới free tier (xem Mục 5), budget alert này chỉ là lớp báo động phụ để user biết nếu có gì bất thường.*
5. Vào **APIs & Services → Credentials → Create credentials → API key** → mở key vừa tạo → ở mục **API restrictions** chọn **Restrict key** và chỉ tick `Cloud Text-to-Speech API` (khoá key vào đúng một API, lộ key cũng không dùng sang việc khác được).
6. Kiểm giọng: mở danh sách giọng của Text-to-Speech (trang Voices trong tài liệu/console) → xác nhận thấy giọng `cmn-CN-Neural2-A` và `cmn-CN-Neural2-B`. **Nếu chỉ thấy giọng Wavenet/Standard mà không có Neural2: chụp màn hình gửi Gaia, đừng tự đổi sang loại giọng khác.**
7. Gửi API key cho Gaia qua kênh an toàn. **Xong phần B.**

### Sau khi user gửi 2 key

Gaia tự làm toàn bộ phần còn lại: cấu hình runner → sinh 200 file × 3 kênh → chạy cổng kiểm → điền phiếu chấm A/B → trình user nghe mẫu mù và chốt giọng. User chỉ quay lại ở đúng 2 điểm: nghe chấm mẫu (Mục 4.2) và duyệt kết luận chốt kênh trước khi sinh toàn bộ.

**Điều kiện còn thiếu ngoài tài khoản (ghi rõ để không bất ngờ):** không còn gì chặn thí điểm. Hai việc kỹ thuật nhỏ Gaia tự xử trong lúc chạy: cài thêm gói `kokoro` vào venv (tải model ~330 MB một lần) và xác minh thực nghiệm hai điểm SSML của Azure (khinh thanh số 5; `<phoneme>` với từ 3 âm tiết) ngay ở lô sinh đầu — cả hai đã có sẵn ô ghi kết quả trong phiếu chấm.
