# BỘ MẪU NGẪU NHIÊN PHÂN TẦNG — VÒNG KIỂM NỘI DUNG HẬU LƯỢT 12 (YUBAO LANG)

- **Người rút mẫu:** Tab N (Nghiên cứu / Đặc tả — **chỉ rút mẫu cố định seed, không sửa code, không tự chấm đúng/sai**).
- **Căn cứ đặc tả:** [DAC-TA-KIEM-NOI-DUNG.md](DAC-TA-KIEM-NOI-DUNG.md) (`4fe52adf`).
- **Mốc dữ liệu gốc:** `09/12/2026 ~21:52` trên kho thực tế (`4.324` từ từ `docs/audit/vong-kiem-noi-dung/tu-vung-3-ngon-ngu.tsv`, `7.523` câu ví dụ, `3.090` bài tập xuất từ `scripts/export-exercise-bank.mjs --seed 20261209`, toàn bộ `readings.json` ZH & `englishCourse.ts`/`japaneseCourse.ts`).
- **Thuật toán rút mẫu chống thiên vị:** **Mulberry32 (32-bit PRNG)** kết hợp **Fisher–Yates shuffle** trên danh sách đầu vào đã sắp thứ tự từ điển cố định (`lang|stage|track|id` hoặc `exportId`), đảm bảo **100% tái lập độc lập**, không chọn tay.

## TỔNG QUAN HẠT GIỐNG (SEED) & CỠ MẪU THEO ĐẶC TẢ

| Mảng kiểm (theo `DAC-TA-KIEM-NOI-DUNG.md`) | Hạt giống (`seed`) | Tổng cỡ mẫu | Tiếng Trung (ZH) | Tiếng Anh (EN) | Tiếng Nhật (JA) | Phân tầng |
|---|---|---:|---:|---:|---:|---|
| **Mảng (b) — Nghĩa tiếng Việt từ vựng** | `2026120901` | **360 từ** | 120 | 120 | 120 | 30 từ/chặng × 4 chặng (ZH giữ tỷ lệ `chinh`/`bct`/`nang-cao`) |
| **Mảng (c1) — Ngữ cảnh câu ví dụ** | `2026120902` | **240 câu** | 80 | 80 | 80 | 20 câu/chặng × 4 chặng (không lặp từ trong cùng mẫu; ZH giữ tỷ lệ track) |
| **Mảng (c2) — Bài đọc / Hội thoại** | `2026120902` | **24 bài** | 8 | 8 | 8 | 2 bài/chặng × 4 chặng |
| **Mảng (a) — Đáp án bài tập** | `2026120903` *(trên nguồn xuất `20261209`)* | **120 câu** | 40 | 40 | 40 | Chặng 0: 2 · Chặng 1: 10 · Chặng 2: 10 · Chặng 3: 9 · Chặng 4: 9 (xoay đều đa dạng `kind`) |
| **TỔNG CỘNG DANH SÁCH MẪU** | — | **744 mục** | **248** | **248** | **248** | Đúng 100% quy chuẩn cỡ mẫu trong `DAC-TA-KIEM-NOI-DUNG.md` |

> *Ghi chú phạm vi:* Toàn bộ bảng dưới đây để sẵn ô `Gaia chấm: [ ]` để vòng kiểm nội dung bắt đầu là chấm thẳng theo từng mã mục, không cần bước chọn mẫu lại.

---

## PHẦN 1 — MẢNG (b): MẪU KIỂM NGHĨA TIẾNG VIỆT (`N = 360` TỪ · `seed = 2026120901`)

### 1.1 Tiếng Trung (ZH — 120 từ: 30/chặng, gồm lõi + `bct`/`nang-cao`)

| # | Mã mục | Chặng / Nhánh | Từ | Cách đọc | Nghĩa hiện tại (`meaningVi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `zh:chinh:w-033` | stage-1 · chinh | 下午 | xià wǔ | buổi chiều | `[ ]` |
| 2 | `zh:chinh:w3-070` | stage-1 · chinh | 而且 | ér qiě | hơn nữa, mặt khác | `[ ]` |
| 3 | `zh:chinh:w2-072` | stage-1 · chinh | 可能 | kě néng | có thể, khả năng | `[ ]` |
| 4 | `zh:chinh:w-065` | stage-1 · chinh | 同学 | tóng xué | bạn học | `[ ]` |
| 5 | `zh:chinh:w-073` | stage-1 · chinh | 在 | zài | ở, đang | `[ ]` |
| 6 | `zh:chinh:w-039` | stage-1 · chinh | 一共 | yī gòng | tổng cộng | `[ ]` |
| 7 | `zh:chinh:w-231` | stage-1 · chinh | 它们 | tā men | chúng, nó (vật, động vật) | `[ ]` |
| 8 | `zh:chinh:w-372` | stage-1 · chinh | 星期日 | Xīng qī rì | Chủ nhật (văn viết / trang trọng hơn 星期天) | `[ ]` |
| 9 | `zh:chinh:w-380` | stage-1 · chinh | 下边 | xià bian | phía dưới, bên dưới | `[ ]` |
| 10 | `zh:chinh:w-166` | stage-1 · chinh | 工作 | gōng zuò | làm việc, công việc | `[ ]` |
| 11 | `zh:chinh:w-204` | stage-1 · chinh | 睡 | shuì | ngủ | `[ ]` |
| 12 | `zh:chinh:w-022` | stage-1 · chinh | 对不起 | duì bù qǐ | xin lỗi | `[ ]` |
| 13 | `zh:chinh:w-330` | stage-1 · chinh | 小学 | xiǎo xué | trường tiểu học, tiểu học | `[ ]` |
| 14 | `zh:chinh:w-310` | stage-1 · chinh | 上次 | shàng cì | lần trước | `[ ]` |
| 15 | `zh:chinh:w-202` | stage-1 · chinh | 们 | men | hậu tố chỉ số nhiều (dùng cho người) | `[ ]` |
| 16 | `zh:chinh:w-254` | stage-1 · chinh | 家里 | jiā lǐ | trong nhà, ở nhà | `[ ]` |
| 17 | `zh:chinh:w-094` | stage-1 · chinh | 三 | sān | ba | `[ ]` |
| 18 | `zh:chinh:w-210` | stage-1 · chinh | 昨天 | zuó tiān | hôm qua | `[ ]` |
| 19 | `zh:chinh:w-350` | stage-1 · chinh | 下雨 | xià yǔ | mưa, trời mưa | `[ ]` |
| 20 | `zh:chinh:w1-c005` | stage-1 · chinh | 远 | yuǎn | xa | `[ ]` |
| 21 | `zh:chinh:w-237` | stage-1 · chinh | 医生 | yī shēng | bác sĩ | `[ ]` |
| 22 | `zh:chinh:w-227` | stage-1 · chinh | 哪里 | nǎ lǐ | đâu, ở đâu, đâu có | `[ ]` |
| 23 | `zh:chinh:w-190` | stage-1 · chinh | 那些 | nà xiē | những cái đó, kia | `[ ]` |
| 24 | `zh:bct:w-bc-t5-2` | stage-1 · bct | 改期 | gǎi qī | đổi ngày, dời lịch sang ngày khác | `[ ]` |
| 25 | `zh:bct:w-bc-t0-30` | stage-1 · bct | 洽谈 | qià tán | trao đổi thương mại, đàm phán tiếp xúc | `[ ]` |
| 26 | `zh:bct:w-bc-t0-23` | stage-1 · bct | 海关 | hǎi guān | hải quan | `[ ]` |
| 27 | `zh:bct:w-bc-t6-3` | stage-1 · bct | 主题 | zhǔ tí | chủ đề; tiêu đề (email) | `[ ]` |
| 28 | `zh:nang-cao:w-nc-t8-5` | stage-1 · nang-cao | 能力 | néng lì | năng lực, khả năng | `[ ]` |
| 29 | `zh:nang-cao:w-nc-t4-5` | stage-1 · nang-cao | 售后 | shòu hòu | hậu mãi, sau bán hàng | `[ ]` |
| 30 | `zh:nang-cao:w-nc-t1-2` | stage-1 · nang-cao | 从事 | cóng shì | làm nghề, công tác trong lĩnh vực | `[ ]` |
| 31 | `zh:chinh:w2-127` | stage-2 · chinh | 意思 | yì si | ý nghĩa, ý định, thú vị | `[ ]` |
| 32 | `zh:chinh:w2-019` | stage-2 · chinh | 楼 | lóu | tầng, tòa nhà | `[ ]` |
| 33 | `zh:chinh:w2-215` | stage-2 · chinh | 青少年 | qīng shào nián | thanh thiếu niên | `[ ]` |
| 34 | `zh:chinh:w2-c013` | stage-2 · chinh | 忙 | máng | bận rộn | `[ ]` |
| 35 | `zh:chinh:w2-272` | stage-2 · chinh | 那会儿 | nà huìr | lúc đó, khi ấy | `[ ]` |
| 36 | `zh:chinh:w2-c017` | stage-2 · chinh | 头疼 | tóu téng | đau đầu | `[ ]` |
| 37 | `zh:chinh:w2-043` | stage-2 · chinh | 风 | fēng | gió | `[ ]` |
| 38 | `zh:chinh:w2-c020` | stage-2 · chinh | 休息 | xiū xi | nghỉ ngơi | `[ ]` |
| 39 | `zh:chinh:w2-210` | stage-2 · chinh | 姓 | xìng | họ, mang họ | `[ ]` |
| 40 | `zh:chinh:w2-162` | stage-2 · chinh | 帮忙 | bāng máng | giúp đỡ, giúp | `[ ]` |
| 41 | `zh:chinh:w2-112` | stage-2 · chinh | 快乐 | kuài lè | vui vẻ, hạnh phúc | `[ ]` |
| 42 | `zh:chinh:w2-116` | stage-2 · chinh | 那样 | nà yàng | như thế, như vậy | `[ ]` |
| 43 | `zh:chinh:w2-228` | stage-2 · chinh | 门票 | mén piào | vé cửa, vé vào cổng | `[ ]` |
| 44 | `zh:chinh:w2-237` | stage-2 · chinh | 音乐会 | yīn yuè huì | buổi hòa nhạc | `[ ]` |
| 45 | `zh:chinh:w3-222` | stage-2 · chinh | 遍 | biàn | lượt, khắp, lần | `[ ]` |
| 46 | `zh:chinh:w2-149` | stage-2 · chinh | 交给 | jiāo gěi | giao cho, nộp cho | `[ ]` |
| 47 | `zh:chinh:w2-294` | stage-2 · chinh | 画儿 | huàr | bức tranh, bức họa | `[ ]` |
| 48 | `zh:chinh:w3-157` | stage-2 · chinh | 马上 | mǎ shàng | ngay lập tức, lập tức | `[ ]` |
| 49 | `zh:chinh:w2-295` | stage-2 · chinh | 公交车 | gōng jiāo chē | xe buýt | `[ ]` |
| 50 | `zh:chinh:w2-281` | stage-2 · chinh | 问路 | wèn lù | hỏi đường | `[ ]` |
| 51 | `zh:chinh:w2-212` | stage-2 · chinh | 大门 | dà mén | cửa lớn, ban nhạc The Doors | `[ ]` |
| 52 | `zh:chinh:w2-201` | stage-2 · chinh | 小时候 | xiǎo shí hou | hồi nhỏ, lúc nhỏ | `[ ]` |
| 53 | `zh:chinh:w2-051` | stage-2 · chinh | 空调 | kōng tiáo | điều hòa, máy lạnh | `[ ]` |
| 54 | `zh:chinh:w2-031` | stage-2 · chinh | 考试 | kǎo shì | thi cử, bài kiểm tra | `[ ]` |
| 55 | `zh:bct:w-bc-t15-1` | stage-2 · bct | 推广 | tuī guǎng | quảng bá, đẩy mạnh tiêu thụ | `[ ]` |
| 56 | `zh:bct:w-bc-t10-4` | stage-2 · bct | 到期 | dào qī | đến hạn | `[ ]` |
| 57 | `zh:bct:w-bc-t9-5` | stage-2 · bct | 协议 | xié yì | thỏa thuận, hiệp định | `[ ]` |
| 58 | `zh:nang-cao:w-nc-t11-1` | stage-2 · nang-cao | 训练 | xùn liàn | huấn luyện, tập luyện | `[ ]` |
| 59 | `zh:nang-cao:w-nc-t16-3` | stage-2 · nang-cao | 搬运 | bān yùn | khuân vác, vận chuyển | `[ ]` |
| 60 | `zh:nang-cao:w-nc-t12-1` | stage-2 · nang-cao | 导游 | dǎo yóu | hướng dẫn viên du lịch | `[ ]` |
| 61 | `zh:chinh:w3-005` | stage-3 · chinh | 担心 | dān xīn | lo lắng, bận tâm | `[ ]` |
| 62 | `zh:chinh:w3-271` | stage-3 · chinh | 爬 | pá | leo, bò | `[ ]` |
| 63 | `zh:chinh:w3-204` | stage-3 · chinh | 收到 | shōu dào | nhận được | `[ ]` |
| 64 | `zh:chinh:w3-142` | stage-3 · chinh | 刚刚 | gāng gang | vừa mới | `[ ]` |
| 65 | `zh:chinh:w3-c015` | stage-3 · chinh | 酒店 | jiǔ diàn | khách sạn | `[ ]` |
| 66 | `zh:chinh:w3-274` | stage-3 · chinh | 以下 | yǐ xià | dưới đây, sau đây, trở xuống | `[ ]` |
| 67 | `zh:chinh:w3-211` | stage-3 · chinh | 腿 | tuǐ | cẳng chân, đùi | `[ ]` |
| 68 | `zh:chinh:w3-024` | stage-3 · chinh | 故事 | gù shi | câu chuyện, cốt truyện | `[ ]` |
| 69 | `zh:chinh:w3-259` | stage-3 · chinh | 经理 | jīng lǐ | giám đốc, quản lý | `[ ]` |
| 70 | `zh:chinh:w3-218` | stage-3 · chinh | 毛 | máo | lông, hào (tiền tệ) | `[ ]` |
| 71 | `zh:chinh:w3-034` | stage-3 · chinh | 打算 | dǎ suàn | dự định, tính toán | `[ ]` |
| 72 | `zh:chinh:w3-214` | stage-3 · chinh | 鞋 | xié | giày | `[ ]` |
| 73 | `zh:chinh:w3-273` | stage-3 · chinh | 糖 | táng | đường, kẹo | `[ ]` |
| 74 | `zh:chinh:w3-170` | stage-3 · chinh | 健康 | jiàn kāng | sức khỏe, khỏe mạnh | `[ ]` |
| 75 | `zh:chinh:w3-220` | stage-3 · chinh | 养 | yǎng | nuôi, dưỡng | `[ ]` |
| 76 | `zh:chinh:w3-128` | stage-3 · chinh | 子 | zǐ | con, hạt | `[ ]` |
| 77 | `zh:chinh:w3-278` | stage-3 · chinh | 生气 | shēng qì | giận dỗi, tức giận | `[ ]` |
| 78 | `zh:chinh:w3-c011` | stage-3 · chinh | 跑步 | pǎo bù | chạy bộ | `[ ]` |
| 79 | `zh:chinh:w3-c022` | stage-3 · chinh | 自信 | zì xìn | tự tin | `[ ]` |
| 80 | `zh:chinh:w3-015` | stage-3 · chinh | 努力 | nǔ lì | nỗ lực, cố gắng | `[ ]` |
| 81 | `zh:chinh:w3-179` | stage-3 · chinh | 附近 | fù jìn | gần đây, lân cận | `[ ]` |
| 82 | `zh:chinh:w3-122` | stage-3 · chinh | 游戏 | yóu xì | trò chơi, game | `[ ]` |
| 83 | `zh:chinh:w3-032` | stage-3 · chinh | 变化 | biàn huà | thay đổi, biến hóa | `[ ]` |
| 84 | `zh:chinh:w3-190` | stage-3 · chinh | 遇到 | yù dào | gặp gỡ, bắt gặp | `[ ]` |
| 85 | `zh:bct:w-bc-t17-4` | stage-3 · bct | 记录 | jì lù | ghi chép, bản ghi | `[ ]` |
| 86 | `zh:bct:w-bc-t22-4` | stage-3 · bct | 意向 | yì xiàng | ý định, ý hướng (mua hàng) | `[ ]` |
| 87 | `zh:bct:w-bc-t20-2` | stage-3 · bct | 新人 | xīn rén | người mới, nhân viên mới | `[ ]` |
| 88 | `zh:nang-cao:w-nc-t23-4` | stage-3 · nang-cao | 矛盾 | máo dùn | mâu thuẫn | `[ ]` |
| 89 | `zh:nang-cao:w-nc-t17-1` | stage-3 · nang-cao | 看法 | kàn fǎ | quan điểm, cách nhìn | `[ ]` |
| 90 | `zh:nang-cao:w-nc-t22-3` | stage-3 · nang-cao | 祝福 | zhù fú | chúc phúc, lời chúc tốt đẹp | `[ ]` |
| 91 | `zh:chinh:w4-145` | stage-4 · chinh | 初中 | chū zhōng | trung học cơ sở, cấp hai | `[ ]` |
| 92 | `zh:chinh:w4-237` | stage-4 · chinh | 空儿 | kòngr | thời gian rảnh | `[ ]` |
| 93 | `zh:chinh:w4-232` | stage-4 · chinh | 凉水 | liáng shuǐ | nước nguội, nước lạnh | `[ ]` |
| 94 | `zh:chinh:w4-223` | stage-4 · chinh | 积极性 | jī jí xìng | tính tích cực, sự nhiệt tình | `[ ]` |
| 95 | `zh:chinh:w4-124` | stage-4 · chinh | 学期 | xué qī | học kỳ | `[ ]` |
| 96 | `zh:chinh:w4-071` | stage-4 · chinh | 图书馆 | tú shū guǎn | thư viện | `[ ]` |
| 97 | `zh:chinh:w4-184` | stage-4 · chinh | 请假 | qǐng jià | xin nghỉ phép | `[ ]` |
| 98 | `zh:chinh:w4-097` | stage-4 · chinh | 脏 | zàng | bẩn, dơ | `[ ]` |
| 99 | `zh:chinh:w4-109` | stage-4 · chinh | 马路 | mǎ lù | đường cái, đường phố | `[ ]` |
| 100 | `zh:chinh:w4-c026` | stage-4 · chinh | 紧急 | jǐn jí | khẩn cấp, gấp gáp | `[ ]` |
| 101 | `zh:chinh:w4-231` | stage-4 · chinh | 交费 | jiāo fèi | đóng phí, nộp tiền | `[ ]` |
| 102 | `zh:chinh:w4-c022` | stage-4 · chinh | 发展 | fā zhǎn | phát triển | `[ ]` |
| 103 | `zh:chinh:w4-011` | stage-4 · chinh | 页 | yè | trang (sách, giấy) | `[ ]` |
| 104 | `zh:chinh:w4-015` | stage-4 · chinh | 草 | cǎo | cỏ | `[ ]` |
| 105 | `zh:chinh:w4-121` | stage-4 · chinh | 发烧 | fā shāo | sốt, phát sốt | `[ ]` |
| 106 | `zh:chinh:w4-136` | stage-4 · chinh | 认出 | rèn chū | nhận ra | `[ ]` |
| 107 | `zh:chinh:w4-120` | stage-4 · chinh | 大衣 | dà yī | áo khoác dài, áo măng tô | `[ ]` |
| 108 | `zh:chinh:w4-092` | stage-4 · chinh | 着急 | zháo jí | lo lắng, vội vàng | `[ ]` |
| 109 | `zh:chinh:w4-199` | stage-4 · chinh | 四季 | sì jì | bốn mùa | `[ ]` |
| 110 | `zh:chinh:w4-122` | stage-4 · chinh | 全场 | quán chǎng | toàn hội trường, tất cả mọi người | `[ ]` |
| 111 | `zh:chinh:w4-085` | stage-4 · chinh | 校园 | xiào yuán | trường học, khuôn viên trường | `[ ]` |
| 112 | `zh:chinh:w4-189` | stage-4 · chinh | 筷子 | kuài zi | đũa | `[ ]` |
| 113 | `zh:chinh:w4-105` | stage-4 · chinh | 园 | yuán | vườn | `[ ]` |
| 114 | `zh:chinh:w4-188` | stage-4 · chinh | 班级 | bān jí | lớp học, lớp | `[ ]` |
| 115 | `zh:chinh:w4-060` | stage-4 · chinh | 叔叔 | shū shu | chú, bác | `[ ]` |
| 116 | `zh:chinh:w4-c020` | stage-4 · chinh | 效率 | xiào lǜ | hiệu suất, hiệu quả làm việc | `[ ]` |
| 117 | `zh:bct:w-bc-t25-1` | stage-4 · bct | 季度 | jì dù | quý (ba tháng) | `[ ]` |
| 118 | `zh:bct:w-bc-t27-4` | stage-4 · bct | 共赢 | gòng yíng | cùng thắng, đôi bên cùng lợi | `[ ]` |
| 119 | `zh:nang-cao:w-nc-t25-2` | stage-4 · nang-cao | 行业 | háng yè | ngành nghề | `[ ]` |
| 120 | `zh:nang-cao:w-nc-t26-2` | stage-4 · nang-cao | 网店 | wǎng diàn | cửa hàng trực tuyến | `[ ]` |

### 1.2 Tiếng Anh (EN — 120 từ: 30/chặng)

| # | Mã mục | Chặng / Nhánh | Từ | Cách đọc | Nghĩa hiện tại (`meaningVi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `en:chinh:en-s1-u1-35` | stage-1 · chinh | foreign | (/ˈfɔːrən/) | nước ngoài | `[ ]` |
| 2 | `en:chinh:en-s1-u2-b24` | stage-1 · chinh | beverage | (/ˈbevərɪdʒ/) | đồ uống / thức uống | `[ ]` |
| 3 | `en:chinh:en-s1-u2-b35` | stage-1 · chinh | gratuity | (/ɡrəˈtuːəti/) | tiền boa / phí phục vụ | `[ ]` |
| 4 | `en:chinh:en-s1-u4-43` | stage-1 · chinh | mall | (/mɔːl/) | trung tâm thương mại | `[ ]` |
| 5 | `en:chinh:en-s1-u4-8` | stage-1 · chinh | month | (/mʌnθ/) | tháng | `[ ]` |
| 6 | `en:chinh:en-s1-u2-21` | stage-1 · chinh | potato | (/pəˈteɪtoʊ/) | khoai tây | `[ ]` |
| 7 | `en:chinh:en-s1-u1-36` | stage-1 · chinh | native | (/ˈneɪtɪv/) | bản xứ | `[ ]` |
| 8 | `en:chinh:en-s1-u1-b6` | stage-1 · chinh | apology | (/əˈpɑːlədʒi/) | lời xin lỗi | `[ ]` |
| 9 | `en:chinh:en-s1-u2-3` | stage-1 · chinh | snack | (/snæk/) | đồ ăn nhẹ | `[ ]` |
| 10 | `en:chinh:en-s1-u2-55` | stage-1 · chinh | napkin | (/ˈnæpkɪn/) | khăn giấy ăn | `[ ]` |
| 11 | `en:chinh:en-s1-u1-15` | stage-1 · chinh | birthday | (/ˈbɜːrθdeɪ/) | sinh nhật | `[ ]` |
| 12 | `en:chinh:en-s1-u4-25` | stage-1 · chinh | dress | (/dres/) | váy liền | `[ ]` |
| 13 | `en:chinh:en-s1-u3-19` | stage-1 · chinh | living room | (/ˈlɪvɪŋ ruːm/) | phòng khách | `[ ]` |
| 14 | `en:chinh:en-s1-u1-b17` | stage-1 · chinh | background | (/ˈbækɡraʊnd/) | nền tảng / xuất thân | `[ ]` |
| 15 | `en:chinh:en-s1-u1-8` | stage-1 · chinh | understand | (/ˌʌndərˈstænd/) | hiểu | `[ ]` |
| 16 | `en:chinh:en-s1-u1-b5` | stage-1 · chinh | compliment | (/ˈkɑːmplɪmənt/) | lời khen ngợi | `[ ]` |
| 17 | `en:chinh:en-s1-u2-b23` | stage-1 · chinh | appetizer | (/ˈæpɪtaɪzər/) | món khai vị | `[ ]` |
| 18 | `en:chinh:en-s1-u4-29` | stage-1 · chinh | hat | (/hæt/) | cái mũ / nón | `[ ]` |
| 19 | `en:chinh:en-s1-u1-11` | stage-1 · chinh | answer | (/ˈænsər/) | câu trả lời | `[ ]` |
| 20 | `en:chinh:en-s1-u2-9` | stage-1 · chinh | fish | (/fɪʃ/) | cá | `[ ]` |
| 21 | `en:chinh:en-s1-u4-b82` | stage-1 · chinh | leisure | (/ˈliːʒər/) | thời gian rảnh rỗi | `[ ]` |
| 22 | `en:chinh:en-s1-u1-53` | stage-1 · chinh | bow | (/baʊ/) | cúi chào | `[ ]` |
| 23 | `en:chinh:en-s1-u4-38` | stage-1 · chinh | white | (/waɪt/) | màu trắng | `[ ]` |
| 24 | `en:chinh:en-s1-u4-b80` | stage-1 · chinh | bond | (/bɑːnd/) | sự gắn kết tình cảm | `[ ]` |
| 25 | `en:chinh:en-s1-u1-33` | stage-1 · chinh | someone | (/ˈsʌmwʌn/) | ai đó | `[ ]` |
| 26 | `en:chinh:en-s1-u4-b62` | stage-1 · chinh | relative | (/ˈrelətɪv/) | họ hàng thân thích | `[ ]` |
| 27 | `en:chinh:en-s1-u4-53` | stage-1 · chinh | free | (/friː/) | miễn phí / rảnh | `[ ]` |
| 28 | `en:chinh:en-s1-u4-b68` | stage-1 · chinh | celebration | (/ˌselɪˈbreɪʃən/) | lễ kỷ niệm / ăn mừng | `[ ]` |
| 29 | `en:chinh:en-s1-u3-5` | stage-1 · chinh | daughter | (/ˈdɔːtər/) | con gái | `[ ]` |
| 30 | `en:chinh:en-s1-u2-b32` | stage-1 · chinh | nutritious | (/njuˈtrɪʃəs/) | giàu dinh dưỡng | `[ ]` |
| 31 | `en:chinh:en-s2-u7-b48` | stage-2 · chinh | ecosystem | (/ˈiːkoʊsɪstəm/) | hệ sinh thái | `[ ]` |
| 32 | `en:chinh:en-s2-u6-10` | stage-2 · chinh | exit | (/ˈeksɪt/) | lối ra | `[ ]` |
| 33 | `en:chinh:en-s2-u8-b66` | stage-2 · chinh | ancient | (/ˈeɪnʃənt/) | cổ đại lâu đời | `[ ]` |
| 34 | `en:chinh:en-s2-u5-21` | stage-2 · chinh | towel | (/ˈtaʊəl/) | khăn tắm | `[ ]` |
| 35 | `en:chinh:en-s2-u8-18` | stage-2 · chinh | cinema | (/ˈsɪnəmə/) | rạp chiếu phim | `[ ]` |
| 36 | `en:chinh:en-s2-u5-4` | stage-2 · chinh | customs | (/ˈkʌstəmz/) | hải quan | `[ ]` |
| 37 | `en:chinh:en-s2-u6-18` | stage-2 · chinh | bicycle | (/ˈbaɪsɪkəl/) | xe đạp | `[ ]` |
| 38 | `en:chinh:en-s2-u8-14` | stage-2 · chinh | piano | (/piˈænoʊ/) | đàn dương cầm | `[ ]` |
| 39 | `en:chinh:en-s2-u5-35` | stage-2 · chinh | adventure | (/ədˈventʃər/) | cuộc phiêu lưu | `[ ]` |
| 40 | `en:chinh:en-s2-u5-41` | stage-2 · chinh | harbor | (/ˈhɑːrbər/) | bến cảng | `[ ]` |
| 41 | `en:chinh:en-s2-u6-28` | stage-2 · chinh | seatbelt | (/ˈsiːtbelt/) | dây an toàn | `[ ]` |
| 42 | `en:chinh:en-s2-u7-15` | stage-2 · chinh | vitamin | (/ˈvaɪtəmɪn/) | vitamin | `[ ]` |
| 43 | `en:chinh:en-s2-u6-38` | stage-2 · chinh | hospital | (/ˈhɑːspɪtəl/) | bệnh viện | `[ ]` |
| 44 | `en:chinh:en-s2-u8-21` | stage-2 · chinh | documentary | (/ˌdɑːkjuˈmentəri/) | phim tài liệu | `[ ]` |
| 45 | `en:chinh:en-s2-u8-b70` | stage-2 · chinh | precise | (/prɪˈsaɪs/) | chính xác tỉ mỉ | `[ ]` |
| 46 | `en:chinh:en-s2-u5-54` | stage-2 · chinh | international | (/ˌɪntərˈnæʃnəl/) | quốc tế | `[ ]` |
| 47 | `en:chinh:en-s2-u6-49` | stage-2 · chinh | between | (/bɪˈtwiːn/) | ở giữa | `[ ]` |
| 48 | `en:chinh:en-s2-u8-31` | stage-2 · chinh | baking | (/ˈbeɪkɪŋ/) | làm bánh | `[ ]` |
| 49 | `en:chinh:en-s2-u6-9` | stage-2 · chinh | sign | (/saɪn/) | biển báo | `[ ]` |
| 50 | `en:chinh:en-s2-u7-5` | stage-2 · chinh | appointment | (/əˈpɔɪntmənt/) | lịch hẹn khám | `[ ]` |
| 51 | `en:chinh:en-s2-u8-b62` | stage-2 · chinh | vibrant | (/ˈvaɪbrənt/) | sôi động đầy sức sống | `[ ]` |
| 52 | `en:chinh:en-s2-u8-b72` | stage-2 · chinh | engaging | (/ɪnˈɡeɪdʒɪŋ/) | cuốn hút hấp dẫn | `[ ]` |
| 53 | `en:chinh:en-s2-u6-48` | stage-2 · chinh | behind | (/bɪˈhaɪnd/) | phía sau | `[ ]` |
| 54 | `en:chinh:en-s2-u7-42` | stage-2 · chinh | freezing | (/ˈfriːzɪŋ/) | lạnh cóng | `[ ]` |
| 55 | `en:chinh:en-s2-u5-51` | stage-2 · chinh | explore | (/ɪkˈsplɔːr/) | khám phá | `[ ]` |
| 56 | `en:chinh:en-s2-u6-b11` | stage-2 · chinh | consistent | (/kənˈsɪstənt/) | kiên trì đều đặn | `[ ]` |
| 57 | `en:chinh:en-s2-u7-21` | stage-2 · chinh | swim | (/swɪm/) | bơi lội | `[ ]` |
| 58 | `en:chinh:en-s2-u7-b49` | stage-2 · chinh | sunshine | (/ˈsʌnʃaɪn/) | ánh nắng mặt trời | `[ ]` |
| 59 | `en:chinh:en-s2-u8-b59` | stage-2 · chinh | compact | (/kəmˈpækt/) | nhỏ gọn tiện dụng | `[ ]` |
| 60 | `en:chinh:en-s2-u8-47` | stage-2 · chinh | applause | (/əˈplɔːz/) | tràng pháo tay | `[ ]` |
| 61 | `en:chinh:en-s3-u9-b2` | stage-3 · chinh | empathy | (/ˈempəθi/) | sự thấu cảm đồng cảm | `[ ]` |
| 62 | `en:chinh:en-s3-u12-35` | stage-3 · chinh | harvest | (/ˈhɑːrvɪst/) | mùa thu hoạch | `[ ]` |
| 63 | `en:chinh:en-s3-u10-17` | stage-3 · chinh | settings | (/ˈsetɪŋz/) | phần cài đặt | `[ ]` |
| 64 | `en:chinh:en-s3-u10-t27` | stage-3 · chinh | renaissance | (/ˈrenəsɑːns/) | sự hồi sinh bừng nở | `[ ]` |
| 65 | `en:chinh:en-s3-u10-t31` | stage-3 · chinh | embark | (/ɪmˈbɑːrk/) | bắt đầu dấn thân vào | `[ ]` |
| 66 | `en:chinh:en-s3-u9-b12` | stage-3 · chinh | inquire | (/ɪnˈkwaɪər/) | hỏi thăm tìm hiểu | `[ ]` |
| 67 | `en:chinh:en-s3-u12-54` | stage-3 · chinh | neighborhood | (/ˈneɪbərhʊd/) | khu phố hàng xóm | `[ ]` |
| 68 | `en:chinh:en-s3-u10-t28` | stage-3 · chinh | zenith | (/ˈzenɪθ/) | đỉnh cao rực rỡ | `[ ]` |
| 69 | `en:chinh:en-s3-u12-t69` | stage-3 · chinh | expedite | (/ˈekspədaɪt/) | đẩy nhanh tiến độ | `[ ]` |
| 70 | `en:chinh:en-s3-u9-7` | stage-3 · chinh | full-time | (/ˌfʊl ˈtaɪm/) | toàn thời gian | `[ ]` |
| 71 | `en:chinh:en-s3-u11-57` | stage-3 · chinh | realistic | (/ˌriːəˈlɪstɪk/) | thực tế khả thi | `[ ]` |
| 72 | `en:chinh:en-s3-u10-4` | stage-3 · chinh | laptop | (/ˈlæptɑːp/) | máy tính xách tay | `[ ]` |
| 73 | `en:chinh:en-s3-u10-25` | stage-3 · chinh | share | (/ʃer/) | chia sẻ | `[ ]` |
| 74 | `en:chinh:en-s3-u11-t57` | stage-3 · chinh | ergonomic | (/ˌɜːrɡəˈnɑːmɪk/) | công thái học bảo vệ dáng | `[ ]` |
| 75 | `en:chinh:en-s3-u9-t8` | stage-3 · chinh | alleviate | (/əˈliːvieɪt/) | làm dịu giảm bớt | `[ ]` |
| 76 | `en:chinh:en-s3-u11-10` | stage-3 · chinh | similarity | (/ˌsɪməˈlærəti/) | điểm tương đồng | `[ ]` |
| 77 | `en:chinh:en-s3-u11-46` | stage-3 · chinh | gradually | (/ˈɡrædʒuəli/) | dần dần | `[ ]` |
| 78 | `en:chinh:en-s3-u11-8` | stage-3 · chinh | comparison | (/kəmˈpærɪsən/) | sự so sánh | `[ ]` |
| 79 | `en:chinh:en-s3-u10-35` | stage-3 · chinh | signal | (/ˈsɪɡnəl/) | tín hiệu sóng | `[ ]` |
| 80 | `en:chinh:en-s3-u10-26` | stage-3 · chinh | comment | (/ˈkɑːment/) | bình luận | `[ ]` |
| 81 | `en:chinh:en-s3-u11-28` | stage-3 · chinh | suppose | (/səˈpoʊz/) | giả sử / cho rằng | `[ ]` |
| 82 | `en:chinh:en-s3-u9-14` | stage-3 · chinh | assignment | (/əˈsaɪnmənt/) | nhiệm vụ được giao | `[ ]` |
| 83 | `en:chinh:en-s3-u9-38` | stage-3 · chinh | postpone | (/poʊstˈpoʊn/) | hoãn lại | `[ ]` |
| 84 | `en:chinh:en-s3-u11-4` | stage-3 · chinh | discussion | (/dɪˈskʌʃən/) | thảo luận | `[ ]` |
| 85 | `en:chinh:en-s3-u9-b3` | stage-3 · chinh | reassure | (/ˌriːəˈʃʊr/) | trấn an làm yên lòng | `[ ]` |
| 86 | `en:chinh:en-s3-u10-59` | stage-3 · chinh | prototype | (/ˈproʊtətaɪp/) | bản mẫu thử nghiệm | `[ ]` |
| 87 | `en:chinh:en-s3-u9-t7` | stage-3 · chinh | rectify | (/ˈrektɪfaɪ/) | chấn chỉnh khắc phục | `[ ]` |
| 88 | `en:chinh:en-s3-u10-b35` | stage-3 · chinh | perseverance | (/ˌpɜːrsəˈvɪrəns/) | sự kiên trì nhẫn nại | `[ ]` |
| 89 | `en:chinh:en-s3-u12-b68` | stage-3 · chinh | streamline | (/ˈstriːmlaɪn/) | tinh gọn tối ưu hóa | `[ ]` |
| 90 | `en:chinh:en-s3-u11-t43` | stage-3 · chinh | flexibility | (/ˌfleksəˈbɪləti/) | độ dẻo dai linh hoạt | `[ ]` |
| 91 | `en:chinh:en-s4-u13-b7` | stage-4 · chinh | analytical | (/ˌænəˈlɪtɪkəl/) | có tư duy phân tích | `[ ]` |
| 92 | `en:chinh:en-s4-u13-b8` | stage-4 · chinh | synthesis | (/ˈsɪnθəsɪs/) | sự tổng hợp kết hợp | `[ ]` |
| 93 | `en:chinh:en-s4-u15-29` | stage-4 · chinh | think over | (/θɪŋk ˈoʊvər/) | suy nghĩ kỹ lại | `[ ]` |
| 94 | `en:chinh:en-s4-u14-50` | stage-4 · chinh | crucial | (/ˈkruːʃəl/) | mang tính then chốt | `[ ]` |
| 95 | `en:chinh:en-s4-u16-b61` | stage-4 · chinh | lifelong | (/ˈlaɪflɔːŋ/) | suốt đời bền lâu | `[ ]` |
| 96 | `en:chinh:en-s4-u13-25` | stage-4 · chinh | accountable | (/əˈkaʊntəbəl/) | chịu trách nhiệm giải trình | `[ ]` |
| 97 | `en:chinh:en-s4-u14-t25` | stage-4 · chinh | decorum | (/dɪˈkɔːrəm/) | phép tắc lễ độ chuẩn mực | `[ ]` |
| 98 | `en:chinh:en-s4-u13-40` | stage-4 · chinh | acquire | (/əˈkwaɪər/) | mua lại / đạt được | `[ ]` |
| 99 | `en:chinh:en-s4-u13-37` | stage-4 · chinh | facilitate | (/fəˈsɪlɪteɪt/) | điều phối hỗ trợ | `[ ]` |
| 100 | `en:chinh:en-s4-u14-30` | stage-4 · chinh | governance | (/ˈɡʌvərnəns/) | quản trị | `[ ]` |
| 101 | `en:chinh:en-s4-u15-28` | stage-4 · chinh | take over | (/teɪk ˈoʊvər/) | tiếp quản | `[ ]` |
| 102 | `en:chinh:en-s4-u16-42` | stage-4 · chinh | cultivate | (/ˈkʌltɪveɪt/) | nuôi dưỡng trau dồi | `[ ]` |
| 103 | `en:chinh:en-s4-u16-50` | stage-4 · chinh | seamless | (/ˈsiːmləs/) | mượt mà liền mạch | `[ ]` |
| 104 | `en:chinh:en-s4-u13-16` | stage-4 · chinh | metric | (/ˈmetrɪk/) | chỉ số đo lường | `[ ]` |
| 105 | `en:chinh:en-s4-u15-32` | stage-4 · chinh | back to square one | (/bæk tuː skwer wʌn/) | quay lại vạch xuất phát | `[ ]` |
| 106 | `en:chinh:en-s4-u14-t24` | stage-4 · chinh | dignitary | (/ˈdɪɡnɪtəri/) | vị quan khách cấp cao | `[ ]` |
| 107 | `en:chinh:en-s4-u15-4` | stage-4 · chinh | cut down on | (/kʌt daʊn ɑːn/) | cắt giảm bớt | `[ ]` |
| 108 | `en:chinh:en-s4-u15-7` | stage-4 · chinh | find out | (/faɪnd aʊt/) | phát hiện tìm hiểu ra | `[ ]` |
| 109 | `en:chinh:en-s4-u13-33` | stage-4 · chinh | leverage | (/ˈlevərɪdʒ/) | tận dụng đòn bẩy | `[ ]` |
| 110 | `en:chinh:en-s4-u15-44` | stage-4 · chinh | miss the boat | (/mɪs ðə boʊt/) | lỡ mất cơ hội tốt | `[ ]` |
| 111 | `en:chinh:en-s4-u13-b11` | stage-4 · chinh | empirical | (/ɪmˈpɪrɪkəl/) | dựa trên thực nghiệm | `[ ]` |
| 112 | `en:chinh:en-s4-u16-15` | stage-4 · chinh | integrity | (/ɪnˈteɡrəti/) | sự chính trực | `[ ]` |
| 113 | `en:chinh:en-s4-u13-t11` | stage-4 · chinh | postulate | (/ˈpɑːstʃəleɪt/) | đặt giả định tiên đề | `[ ]` |
| 114 | `en:chinh:en-s4-u14-38` | stage-4 · chinh | indicate | (/ˈɪndɪkeɪt/) | chỉ ra rằng | `[ ]` |
| 115 | `en:chinh:en-s4-u14-32` | stage-4 · chinh | sustainability | (/səˌsteɪnəˈbɪləti/) | tính bền vững | `[ ]` |
| 116 | `en:chinh:en-s4-u16-t71` | stage-4 · chinh | soar | (/sɔːr/) | bay cao bứt phá mạnh mẽ | `[ ]` |
| 117 | `en:chinh:en-s4-u13-t9` | stage-4 · chinh | idiomatic | (/ˌɪdiəˈmætɪk/) | tự nhiên chuẩn bản xứ | `[ ]` |
| 118 | `en:chinh:en-s4-u14-t23` | stage-4 · chinh | multilateral | (/ˌmʌltiˈlætərəl/) | đa phương nhiều bên | `[ ]` |
| 119 | `en:chinh:en-s4-u16-36` | stage-4 · chinh | contribute | (/kənˈtrɪbjuːt/) | đóng góp giá trị | `[ ]` |
| 120 | `en:chinh:en-s4-u15-t44` | stage-4 · chinh | decarbonize | (/ˌdiːˈkɑːrbənaɪz/) | khử carbon chuyển đổi xanh | `[ ]` |

### 1.3 Tiếng Nhật (JA — 120 từ: 30/chặng)

| # | Mã mục | Chặng / Nhánh | Từ | Cách đọc | Nghĩa hiện tại (`meaningVi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `ja:chinh:ja-u2-x2` | stage-1 · chinh | 昼ごはん | ひるごはん (hirugohan) | bữa trưa | `[ ]` |
| 2 | `ja:chinh:ja-u2-b50` | stage-1 · chinh | 蒸す | むす (musu) | hấp cách thủy | `[ ]` |
| 3 | `ja:chinh:ja-u4-b86` | stage-1 · chinh | 書斎 | しょさい (shosai) | phòng đọc sách / làm việc | `[ ]` |
| 4 | `ja:chinh:ja-u2-x10` | stage-1 · chinh | みかん | みかん (mikan) | quả quýt | `[ ]` |
| 5 | `ja:chinh:ja-u1-x60` | stage-1 · chinh | 練習 | れんしゅう (renshū) | luyện tập | `[ ]` |
| 6 | `ja:chinh:ja-u3-x15` | stage-1 · chinh | 分 | ふん (fun) | phút | `[ ]` |
| 7 | `ja:chinh:ja-u1-b12` | stage-1 · chinh | 教師 | きょうし (kyoushi) | giáo viên (nghề nghiệp) | `[ ]` |
| 8 | `ja:chinh:ja-u2-x8` | stage-1 · chinh | 果物 | くだもの (kudamono) | trái cây | `[ ]` |
| 9 | `ja:chinh:ja-u3-x6` | stage-1 · chinh | 六 | ろく (roku) | số 6 | `[ ]` |
| 10 | `ja:chinh:ja-u3-b59` | stage-1 · chinh | 電子マネー | でんしまねー (denshi manē) | tiền điện tử / thẻ Suica | `[ ]` |
| 11 | `ja:chinh:ja-u4-x10` | stage-1 · chinh | 兄弟 | きょうだい (kyoudai) | anh chị em | `[ ]` |
| 12 | `ja:chinh:ja-u2-x59` | stage-1 · chinh | ごちそうさまでした | ごちそうさまでした (gochisousama deshita) | cảm ơn vì bữa ăn ngon | `[ ]` |
| 13 | `ja:chinh:ja-u3-b54` | stage-1 · chinh | 為替 | かわせ (kawase) | tỷ giá hối đoái | `[ ]` |
| 14 | `ja:chinh:ja-u1-x1` | stage-1 · chinh | おやすみなさい | おやすみなさい (oyasuminasai) | chúc ngủ ngon | `[ ]` |
| 15 | `ja:chinh:ja-u3-x43` | stage-1 · chinh | 財布 | さいふ (saifu) | cái ví tiền | `[ ]` |
| 16 | `ja:chinh:ja-u4-x47` | stage-1 · chinh | 色 | いろ (iro) | màu sắc | `[ ]` |
| 17 | `ja:chinh:ja-u2-x44` | stage-1 · chinh | メニュー | めにゅー (menyū) | thực đơn | `[ ]` |
| 18 | `ja:chinh:ja-u1-b11` | stage-1 · chinh | 職業 | しょくぎょう (shokugyou) | nghề nghiệp | `[ ]` |
| 19 | `ja:chinh:ja-u1-b19` | stage-1 · chinh | 呼び方 | よびかた (yobikata) | cách gọi tên/xưng hô | `[ ]` |
| 20 | `ja:chinh:ja-u4-b85` | stage-1 · chinh | 寝室 | しんしつ (shinshitsu) | phòng ngủ | `[ ]` |
| 21 | `ja:chinh:ja-u2-x57` | stage-1 · chinh | お腹が空いた | おなかがすいた (onaka ga suita) | đói bụng | `[ ]` |
| 22 | `ja:chinh:ja-u3-x36` | stage-1 · chinh | 午前 | ごぜん (gozen) | buổi sáng (AM) | `[ ]` |
| 23 | `ja:chinh:ja-u2-x29` | stage-1 · chinh | アイスクリーム | あいすくりーむ (aisukurīmu) | kem lạnh | `[ ]` |
| 24 | `ja:chinh:ja-u2-x5` | stage-1 · chinh | 肉 | にく (niku) | thịt | `[ ]` |
| 25 | `ja:chinh:ja-u2-b37` | stage-1 · chinh | 旬 | しゅん (shun) | đúng mùa ngon nhất | `[ ]` |
| 26 | `ja:chinh:ja-u2-x35` | stage-1 · chinh | しょっぱい | しょっぱい (shoppai) | mặn | `[ ]` |
| 27 | `ja:chinh:ja-u4-x41` | stage-1 · chinh | 下手 | へた (heta) | kém / không khéo | `[ ]` |
| 28 | `ja:chinh:ja-u4-x21` | stage-1 · chinh | パソコン | ぱそこん (pasokon) | máy tính cá nhân | `[ ]` |
| 29 | `ja:chinh:ja-u4-x8` | stage-1 · chinh | 祖父 | そふ (sofu) | ông nội / ông ngoại | `[ ]` |
| 30 | `ja:chinh:ja-u4-x26` | stage-1 · chinh | 歌 | うた (uta) | bài hát | `[ ]` |
| 31 | `ja:chinh:ja-u5-x43` | stage-2 · chinh | 郵便局 | ゆうびんきょく (yūbinkyoku) | bưu điện | `[ ]` |
| 32 | `ja:chinh:ja-u8-x6` | stage-2 · chinh | 狭い | せまい (semai) | chật hẹp | `[ ]` |
| 33 | `ja:chinh:ja-u8-x54` | stage-2 · chinh | 立派 | りっぱ (rippa) | nguy nga / xuất sắc (な) | `[ ]` |
| 34 | `ja:chinh:ja-u7-b60` | stage-2 · chinh | 星空 | ほしぞら (hoshizora) | bầu trời đầy sao | `[ ]` |
| 35 | `ja:chinh:ja-u6-x52` | stage-2 · chinh | 終わってから | おわってから (owatte kara) | sau khi kết thúc | `[ ]` |
| 36 | `ja:chinh:ja-u5-x21` | stage-2 · chinh | 信号 | しんごう (shingou) | đèn giao thông | `[ ]` |
| 37 | `ja:chinh:ja-u7-b51` | stage-2 · chinh | 晴天 | せいてん (seiten) | trời quang nắng rực rỡ | `[ ]` |
| 38 | `ja:chinh:ja-u6-b47` | stage-2 · chinh | 習慣化 | しゅうかんか (shūkanka) | hình thành thói quen tự động | `[ ]` |
| 39 | `ja:chinh:ja-u5-x53` | stage-2 · chinh | 到着 | とうちゃく (touchaku) | đến nơi / cập bến | `[ ]` |
| 40 | `ja:chinh:ja-u6-x33` | stage-2 · chinh | 送る | おくる (okuru) | gửi (thư/tin nhắn) / tiễn | `[ ]` |
| 41 | `ja:chinh:ja-u8-b82` | stage-2 · chinh | 繊細 | せんさい (sensai) | tinh tế tỉ mỉ (な) | `[ ]` |
| 42 | `ja:chinh:ja-u6-x50` | stage-2 · chinh | 間に合う | まにあう (maniau) | kịp giờ | `[ ]` |
| 43 | `ja:chinh:ja-u7-x27` | stage-2 · chinh | 森 | もり (mori) | khu rừng | `[ ]` |
| 44 | `ja:chinh:ja-u8-x13` | stage-2 · chinh | 少ない | すくない (sukunai) | ít | `[ ]` |
| 45 | `ja:chinh:ja-u7-x22` | stage-2 · chinh | 紅葉 | こうよう (kouyou) | lá đỏ mùa thu | `[ ]` |
| 46 | `ja:chinh:ja-u8-b78` | stage-2 · chinh | 爽やか | さわやか (sawayaka) | sảng khoái tươi mát (な) | `[ ]` |
| 47 | `ja:chinh:ja-u8-b95` | stage-2 · chinh | 誇らしい | ほこらしい (hokorashii) | tự hào hãnh diện | `[ ]` |
| 48 | `ja:chinh:ja-u6-x18` | stage-2 · chinh | 始まる | はじまる (hajimaru) | bắt đầu (tự động từ) | `[ ]` |
| 49 | `ja:chinh:ja-u7-x16` | stage-2 · chinh | 梅雨 | つゆ (tsuyu) | mùa mưa (tháng 6 Nhật) | `[ ]` |
| 50 | `ja:chinh:ja-u6-x32` | stage-2 · chinh | 返す | かえす (kaesu) | trả lại | `[ ]` |
| 51 | `ja:chinh:ja-u6-b37` | stage-2 · chinh | 整理整頓 | せいりせいとん (seiri seiton) | sắp xếp gọn gàng ngăn nắp | `[ ]` |
| 52 | `ja:chinh:ja-u5-x28` | stage-2 · chinh | 前 | まえ (mae) | phía trước | `[ ]` |
| 53 | `ja:chinh:ja-u8-b80` | stage-2 · chinh | 素朴 | そぼく (soboku) | mộc mạc giản dị (な) | `[ ]` |
| 54 | `ja:chinh:ja-u8-x22` | stage-2 · chinh | 硬い | かたい (katai) | cứng | `[ ]` |
| 55 | `ja:chinh:ja-u7-x51` | stage-2 · chinh | 雷雨 | らいう (raiu) | mưa giông có sấm | `[ ]` |
| 56 | `ja:chinh:ja-u7-x6` | stage-2 · chinh | 台風 | たいふう (taifū) | cơn bão | `[ ]` |
| 57 | `ja:chinh:ja-u7-b57` | stage-2 · chinh | 強風 | きょうふう (kyoufū) | gió giật mạnh | `[ ]` |
| 58 | `ja:chinh:ja-u7-x45` | stage-2 · chinh | 波 | なみ (nami) | con sóng | `[ ]` |
| 59 | `ja:chinh:ja-u7-x43` | stage-2 · chinh | 海岸 | かいがん (kaigan) | bờ biển | `[ ]` |
| 60 | `ja:chinh:ja-u6-b40` | stage-2 · chinh | 時間管理 | じかんかんり (jikan kanri) | quản lý thời gian | `[ ]` |
| 61 | `ja:chinh:ja-u12-x60` | stage-3 · chinh | やりがい | やりがい (yarigai) | ý nghĩa / động lực làm việc | `[ ]` |
| 62 | `ja:chinh:ja-u10-x21` | stage-3 · chinh | 畳 | たたみ (tatami) | chiếu cói Tatami | `[ ]` |
| 63 | `ja:chinh:ja-u12-x3` | stage-3 · chinh | 上司 | じょうし (joushi) | cấp trên / sếp | `[ ]` |
| 64 | `ja:chinh:ja-u10-x50` | stage-3 · chinh | 成功 | せいこう (seikou) | thành công | `[ ]` |
| 65 | `ja:chinh:ja-u12-x46` | stage-3 · chinh | 問題 | もんだい (mondai) | vấn đề / bài toán | `[ ]` |
| 66 | `ja:chinh:ja-u10-x24` | stage-3 · chinh | ツアー | つあー (tsuā) | chuyến du lịch theo đoàn | `[ ]` |
| 67 | `ja:chinh:ja-u12-x58` | stage-3 · chinh | 出席 | しゅっせき (shusseki) | tham dự / có mặt | `[ ]` |
| 68 | `ja:chinh:ja-u11-b57` | stage-3 · chinh | 血圧 | けつあつ (ketsuatsu) | huyết áp | `[ ]` |
| 69 | `ja:chinh:ja-u9-x22` | stage-3 · chinh | 禁止 | きんし (kinshi) | nghiêm cấm | `[ ]` |
| 70 | `ja:chinh:ja-u12-b99` | stage-3 · chinh | 迅速 | じんそく (jinsoku) | nhanh chóng kịp thời (な) | `[ ]` |
| 71 | `ja:chinh:ja-u12-b88` | stage-3 · chinh | 顧客 | こきゃく (kokyaku) | khách hàng doanh nghiệp | `[ ]` |
| 72 | `ja:chinh:ja-u9-x8` | stage-3 · chinh | 並ぶ | ならぶ (narabu) | xếp hàng (chờ) | `[ ]` |
| 73 | `ja:chinh:ja-u9-b3` | stage-3 · chinh | 誤解 | ごかい (gokai) | sự hiểu lầm | `[ ]` |
| 74 | `ja:chinh:ja-u12-x28` | stage-3 · chinh | アルバイト | あるばいと (arubaito) | việc làm thêm bán thời gian | `[ ]` |
| 75 | `ja:chinh:ja-u11-x18` | stage-3 · chinh | せき | せき (seki) | cơn ho | `[ ]` |
| 76 | `ja:chinh:ja-u10-x47` | stage-3 · chinh | 交流 | こうりゅう (kouryū) | giao lưu văn hóa | `[ ]` |
| 77 | `ja:chinh:ja-u11-x56` | stage-3 · chinh | 食前 | しょくぜん (shokuzen) | trước bữa ăn | `[ ]` |
| 78 | `ja:chinh:ja-u11-x22` | stage-3 · chinh | 症状 | しょうじょう (shoujou) | triệu chứng bệnh | `[ ]` |
| 79 | `ja:chinh:ja-u11-x2` | stage-3 · chinh | 頭 | あたま (atama) | cái đầu | `[ ]` |
| 80 | `ja:chinh:ja-u12-x13` | stage-3 · chinh | 給料 | きゅうりょう (kyūryou) | tiền lương | `[ ]` |
| 81 | `ja:chinh:ja-u12-x24` | stage-3 · chinh | 印刷 | いんさつ (insatsu) | in ấn | `[ ]` |
| 82 | `ja:chinh:ja-u12-b86` | stage-3 · chinh | 売上 | うりあげ (uriage) | doanh số bán hàng | `[ ]` |
| 83 | `ja:chinh:ja-u11-x43` | stage-3 · chinh | 水分 | すいぶん (suibun) | nước / độ ẩm cơ thể | `[ ]` |
| 84 | `ja:chinh:ja-u10-x28` | stage-3 · chinh | 変更 | へんこう (henkou) | thay đổi (lịch/giờ) | `[ ]` |
| 85 | `ja:chinh:ja-u9-x4` | stage-3 · chinh | 紹介する | しょうかいする (shoukai suru) | giới thiệu | `[ ]` |
| 86 | `ja:chinh:ja-u9-x15` | stage-3 · chinh | 持って行く | もっていく (motte iku) | mang (đồ vật) đi | `[ ]` |
| 87 | `ja:chinh:ja-u12-b95` | stage-3 · chinh | 承認 | しょうにん (shounin) | phê duyệt chấp thuận | `[ ]` |
| 88 | `ja:chinh:ja-u10-x48` | stage-3 · chinh | 希望 | きぼう (kibou) | nguyện vọng / hy vọng | `[ ]` |
| 89 | `ja:chinh:ja-u11-x38` | stage-3 · chinh | ヨガ | よが (yoga) | tập Yoga | `[ ]` |
| 90 | `ja:chinh:ja-u9-b17` | stage-3 · chinh | やり取り | やりとり (yaritori) | sự trao đổi qua lại | `[ ]` |
| 91 | `ja:chinh:ja-u15-x23` | stage-4 · chinh | 習慣の違い | しゅうかんのちがい (shūkan no chigai) | sự khác biệt phong tục | `[ ]` |
| 92 | `ja:chinh:ja-u15-b68` | stage-4 · chinh | 普及 | ふきゅう (fukyū) | phổ biến rộng rãi | `[ ]` |
| 93 | `ja:chinh:ja-u14-b39` | stage-4 · chinh | ご健勝 | ごけんしょう (gokenshou) | sức khỏe dồi dào (thư từ) | `[ ]` |
| 94 | `ja:chinh:ja-u16-x37` | stage-4 · chinh | 根拠 | こんきょ (konkyo) | căn cứ / cơ sở | `[ ]` |
| 95 | `ja:chinh:ja-u15-x11` | stage-4 · chinh | 地球 | ちきゅう (chikyū) | Trái Đất | `[ ]` |
| 96 | `ja:chinh:ja-u16-x59` | stage-4 · chinh | 一生 | いっしょう (isshou) | cả cuộc đời | `[ ]` |
| 97 | `ja:chinh:ja-u13-b14` | stage-4 · chinh | 推測 | すいそく (suisoku) | suy đoán hợp lý | `[ ]` |
| 98 | `ja:chinh:ja-u16-b79` | stage-4 · chinh | 即戦力 | そくせんりょく (sokusenryoku) | nhân sự làm được việc ngay | `[ ]` |
| 99 | `ja:chinh:ja-u16-b98` | stage-4 · chinh | 門出 | かどで (kadode) | khởi đầu chặng đường mới | `[ ]` |
| 100 | `ja:chinh:ja-u13-b20` | stage-4 · chinh | 自発的 | じはつてき (jihatsuteki) | tự giác chủ động (な) | `[ ]` |
| 101 | `ja:chinh:ja-u16-x3` | stage-4 · chinh | 長所 | ちょうしょ (chousho) | điểm mạnh / ưu điểm | `[ ]` |
| 102 | `ja:chinh:ja-u16-b99` | stage-4 · chinh | 前途洋々 | ぜんとようよう (zento youyou) | tương lai rộng mở thênh thang | `[ ]` |
| 103 | `ja:chinh:ja-u13-x36` | stage-4 · chinh | 連続 | れんぞく (renzoku) | liên tiếp | `[ ]` |
| 104 | `ja:chinh:ja-u16-x1` | stage-4 · chinh | 自己紹介 | じこしょうかい (jikoshoukai) | tự giới thiệu bản thân | `[ ]` |
| 105 | `ja:chinh:ja-u15-b55` | stage-4 · chinh | 暗号化 | あんごうか (angouka) | mã hóa bảo mật | `[ ]` |
| 106 | `ja:chinh:ja-u13-x42` | stage-4 · chinh | 身につく | みにつく (mi ni tsuku) | ngấm vào người / thành thạo | `[ ]` |
| 107 | `ja:chinh:ja-u15-x34` | stage-4 · chinh | 流行 | りゅうこう (ryūkou) | xu hướng / thịnh hành | `[ ]` |
| 108 | `ja:chinh:ja-u14-x58` | stage-4 · chinh | ご不明点 | ごふめいてん (gofumeiten) | điểm chưa rõ | `[ ]` |
| 109 | `ja:chinh:ja-u13-x34` | stage-4 · chinh | 克服 | こくふく (kokufuku) | khắc phục / vượt qua | `[ ]` |
| 110 | `ja:chinh:ja-u16-x4` | stage-4 · chinh | 短所 | たんしょ (tansho) | điểm yếu / khuyết điểm | `[ ]` |
| 111 | `ja:chinh:ja-u13-x57` | stage-4 · chinh | 満点 | まんてん (manten) | điểm tuyệt đối (100/100) | `[ ]` |
| 112 | `ja:chinh:ja-u15-x20` | stage-4 · chinh | 建築 | けんちく (kenchiku) | kiến trúc | `[ ]` |
| 113 | `ja:chinh:ja-u16-x50` | stage-4 · chinh | 順調 | じゅんちょう (junchou) | thuận lợi / suôn sẻ (な) | `[ ]` |
| 114 | `ja:chinh:ja-u14-x26` | stage-4 · chinh | ご苦労様 | ごくろうさま (gokurousama) | vất vả rồi (cấp trên nói cấp dưới) | `[ ]` |
| 115 | `ja:chinh:ja-u16-b97` | stage-4 · chinh | 認定証 | にんていしょう (ninteishou) | giấy chứng nhận năng lực | `[ ]` |
| 116 | `ja:chinh:ja-u13-x6` | stage-4 · chinh | 聞こえる | きこえる (kikoeru) | nghe thấy (tự nhiên lọt tai) | `[ ]` |
| 117 | `ja:chinh:ja-u13-x9` | stage-4 · chinh | 実力 | じつりょく (jitsuryoku) | thực lực | `[ ]` |
| 118 | `ja:chinh:ja-u16-b94` | stage-4 · chinh | 磨き上げる | みがきあげる (migakiageru) | mài giũa đạt độ tinh xảo | `[ ]` |
| 119 | `ja:chinh:ja-u13-b3` | stage-4 · chinh | 応用力 | おうようりょく (ouyouryoku) | khả năng vận dụng linh hoạt | `[ ]` |
| 120 | `ja:chinh:ja-u13-b18` | stage-4 · chinh | 熟語 | じゅくご (jukugo) | từ ghép Hán-Nhật | `[ ]` |

---

## PHẦN 2 — MẢNG (c): MẪU KIỂM NGỮ CẢNH CÂU VÍ DỤ & BÀI ĐỌC/THOẠI (`N = 240 + 24` · `seed = 2026120902`)

### 2.1 Câu ví dụ Tiếng Trung (ZH — 80 câu: 20/chặng)

| # | Mã câu ví dụ | Chặng / Nhánh | Từ mục tiêu | Câu ví dụ | Dịch Việt hiện tại (`vi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `zh:chinh:w-139#ex2` | stage-1 · chinh | 妈妈 | 妈妈，生日快乐！ | Mẹ ơi, chúc mẹ sinh nhật vui vẻ! | `[ ]` |
| 2 | `zh:chinh:w-061#ex1` | stage-1 · chinh | 人 | 我是越南人。 | Tôi là người Việt Nam. | `[ ]` |
| 3 | `zh:chinh:w-110#ex1` | stage-1 · chinh | 热 | 我要一杯热咖啡。 | Cho mình một ly cà phê nóng. | `[ ]` |
| 4 | `zh:chinh:w-350#ex1` | stage-1 · chinh | 下雨 | 她迷路了，紧接着天开始下雨了。 | Cô ấy bị lạc đường, ngay sau đó trời bắt đầu đổ mưa. | `[ ]` |
| 5 | `zh:chinh:w-386#ex1` | stage-1 · chinh | 半年 | 她半年后就要出国了。 | Nửa năm nữa cô ấy sẽ đi du học rồi. | `[ ]` |
| 6 | `zh:chinh:w-183#ex1` | stage-1 · chinh | 孩子 | 男孩子在那儿。 | Thằng bé ở đằng kia. | `[ ]` |
| 7 | `zh:chinh:w-234#ex1` | stage-1 · chinh | 唱 | 你喜欢唱歌吗？ | Bạn có thích hát không? | `[ ]` |
| 8 | `zh:chinh:w-116#ex1` | stage-1 · chinh | 好喝 | 这家店的奶茶很好喝！ | Trà sữa quán này ngon lắm! | `[ ]` |
| 9 | `zh:chinh:w-080#ex2` | stage-1 · chinh | 写 | 我只写了两行。 | Tôi viết có hai dòng thôi. | `[ ]` |
| 10 | `zh:chinh:w-100#ex2` | stage-1 · chinh | 小 | 走了一个小时后，我们停下来休息。 | Sau khi đi một tiếng đồng hồ, chúng tôi dừng lại nghỉ n… | `[ ]` |
| 11 | `zh:chinh:w-343#ex1` | stage-1 · chinh | 北京 | 飞往北京的飞机就要起飞了。 | Máy bay đến Bắc Kinh sắp cất cánh. | `[ ]` |
| 12 | `zh:chinh:w-302#ex1` | stage-1 · chinh | 起床 | 我每天6点起床。 | Hàng ngày sáu giờ tôi dậy. | `[ ]` |
| 13 | `zh:chinh:w-089#ex1` | stage-1 · chinh | 和 | 她非常周到和耐心。 | Cô ấy rất kiên nhẫn và suy nghĩ vô cùng thấu đáo. | `[ ]` |
| 14 | `zh:chinh:w-137#ex1` | stage-1 · chinh | 认识 | 很高兴认识你！ | Rất vui được quen biết bạn! | `[ ]` |
| 15 | `zh:bct:w-bc-t0-4#ex1` | stage-1 · bct | 订单 | 这个订单很大。 | Đơn hàng này rất lớn. | `[ ]` |
| 16 | `zh:bct:w-bc-t8-4#ex2` | stage-1 · bct | 参观 | 明天我们去参观车间。 | Ngày mai chúng ta đi tham quan phân xưởng. | `[ ]` |
| 17 | `zh:bct:w-bc-t5-1#ex1` | stage-1 · bct | 日程 | 经理，我看一下日程。 | Quản lý, để tôi xem lịch trình đã. | `[ ]` |
| 18 | `zh:nang-cao:w-nc-t4-2#ex2` | stage-1 · nang-cao | 保修 | 保修很好。 | Chế độ bảo hành rất tốt. | `[ ]` |
| 19 | `zh:nang-cao:w-nc-t0-25#ex2` | stage-1 · nang-cao | 值得 | 努力学习，值得吗？值得。 | Cố gắng học có đáng không? Đáng. | `[ ]` |
| 20 | `zh:nang-cao:w-nc-t3-3#ex2` | stage-1 · nang-cao | 口味 | 这个菜的口味不错。 | Vị của món này khá ngon. | `[ ]` |
| 21 | `zh:chinh:w2-006#ex1` | stage-2 · chinh | 准备 | 我已经准备好了！ | Mình đã chuẩn bị sẵn sàng rồi! | `[ ]` |
| 22 | `zh:chinh:w2-018#ex1` | stage-2 · chinh | 包 | 我爸爸每天抽一包烟。 | Bố tôi mỗi ngày đều hút một bao thuốc lá. | `[ ]` |
| 23 | `zh:chinh:w2-031#ex1` | stage-2 · chinh | 考试 | 明天上午九点有考试。 | 9 giờ sáng mai có bài kiểm tra. | `[ ]` |
| 24 | `zh:chinh:w2-c013#ex2` | stage-2 · chinh | 忙 | 虽然有点儿忙，但是很充实。 | Tuy hơi bận chút nhưng rất ý nghĩa. | `[ ]` |
| 25 | `zh:chinh:w2-c021#ex1` | stage-2 · chinh | 房子 | 我想租一套离地铁近的房子。 | Mình muốn thuê một căn hộ gần tàu điện ngầm. | `[ ]` |
| 26 | `zh:chinh:w2-221#ex1` | stage-2 · chinh | 走路 | 我走路10分钟能到学校 。 | Mình đi bộ 10 phút là đến trường. | `[ ]` |
| 27 | `zh:chinh:w2-051#ex1` | stage-2 · chinh | 空调 | 夏天没有空调太热了！ | Mùa hè không có điều hòa thì nóng quá! | `[ ]` |
| 28 | `zh:chinh:w2-c019#ex2` | stage-2 · chinh | 医院 | 附近有一家大医院。 | Gần đây có một bệnh viện lớn. | `[ ]` |
| 29 | `zh:chinh:w2-169#ex1` | stage-2 · chinh | 考 | 我从早考到晚。 | Tôi đã làm bài thi từ sáng tới tối. | `[ ]` |
| 30 | `zh:chinh:w2-013#ex2` | stage-2 · chinh | 里面 | 包里面有什么东西？ | Bên trong túi có đồ gì thế? | `[ ]` |
| 31 | `zh:chinh:w2-167#ex1` | stage-2 · chinh | 心中 | 她心中充满了成为女演员的梦想。 | Trong lòng cô ấy tràn đầy ước mơ trở thành diễn viên. | `[ ]` |
| 32 | `zh:chinh:w2-291#ex1` | stage-2 · chinh | 不一会儿 | 不一会儿，雨就停了。 | Chẳng mấy chốc, trời đã tạnh mưa. | `[ ]` |
| 33 | `zh:chinh:w2-225#ex1` | stage-2 · chinh | 爱好 | 你的爱好是什么？ | Sở thích của bạn là gì? | `[ ]` |
| 34 | `zh:chinh:w2-154#ex1` | stage-2 · chinh | 想起 | 现在我想起来了。 | Hiện tại tôi nhớ ra rồi. | `[ ]` |
| 35 | `zh:bct:w-bc-t14-1#ex2` | stage-2 · bct | 条款 | 条款很清楚。 | Các điều khoản rất rõ ràng. | `[ ]` |
| 36 | `zh:bct:w-bc-t12-3#ex2` | stage-2 · bct | 合格 | 样品合格了吗？ | Hàng mẫu đã đạt chuẩn chưa? | `[ ]` |
| 37 | `zh:bct:w-bc-t11-4#ex1` | stage-2 · bct | 延迟 | 物流延迟了。 | Vận chuyển bị chậm rồi. | `[ ]` |
| 38 | `zh:nang-cao:w-nc-t12-1#ex2` | stage-2 · nang-cao | 导游 | 我们的导游很好。 | Hướng dẫn viên của chúng mình rất tốt. | `[ ]` |
| 39 | `zh:nang-cao:w-nc-t9-1#ex2` | stage-2 · nang-cao | 转账 | 转账需要带银行卡。 | Chuyển khoản cần mang thẻ ngân hàng. | `[ ]` |
| 40 | `zh:nang-cao:w-nc-t16-2#ex2` | stage-2 · nang-cao | 纸箱 | 这个纸箱太小了。 | Thùng giấy này nhỏ quá. | `[ ]` |
| 41 | `zh:chinh:w3-290#ex1` | stage-3 · chinh | 热闹 | 今晚的灯笼街真热闹！ | Phố đèn lồng tối nay thật náo nhiệt! | `[ ]` |
| 42 | `zh:chinh:w3-010#ex2` | stage-3 · chinh | 机会 | 有机会欢迎你去越南玩！ | Có dịp hoan nghênh bạn sang Việt Nam chơi nhé! | `[ ]` |
| 43 | `zh:chinh:w3-c007#ex2` | stage-3 · chinh | 电影 | 你看过这部新电影吗？ | Bạn đã từng xem bộ phim mới này chưa? | `[ ]` |
| 44 | `zh:chinh:w3-184#ex1` | stage-3 · chinh | 主要 | 这个国家的主要产品之一是咖啡。 | Cà phê là một trong những sản phẩm chủ lực của đất nước… | `[ ]` |
| 45 | `zh:chinh:w3-232#ex1` | stage-3 · chinh | 水平 | 通过努力，她的汉语水平提高了很多。 | Qua sự nỗ lực, trình độ tiếng Trung của bạn ấy đã nâng … | `[ ]` |
| 46 | `zh:chinh:w3-264#ex1` | stage-3 · chinh | 中间 | 你坐在梅格和我的中间。 | Bạn ngồi giữa Meg và mình. | `[ ]` |
| 47 | `zh:chinh:w3-208#ex1` | stage-3 · chinh | 层 | 大楼有20层。 | Tòa nhà có 20 tầng. | `[ ]` |
| 48 | `zh:chinh:w3-101#ex1` | stage-3 · chinh | 干 | 你在干什么啊？ | Bạn đang làm gì đây? | `[ ]` |
| 49 | `zh:chinh:w3-259#ex1` | stage-3 · chinh | 经理 | 对，是我们经理。 | Đúng vậy, là quản lý của bọn mình. | `[ ]` |
| 50 | `zh:chinh:w3-c024#ex2` | stage-3 · chinh | 难忘 | 那是令我最难忘的一天。 | Đó là ngày đáng nhớ nhất đối với mình. | `[ ]` |
| 51 | `zh:chinh:w3-158#ex1` | stage-3 · chinh | 变成 | 低温使水变成冰。 | Nhiệt độ thấp làm nước biến thành băng. | `[ ]` |
| 52 | `zh:chinh:w3-254#ex1` | stage-3 · chinh | 满意 | 那条新裙子让她很满意。 | Chiếc váy mới khiến bạn ấy rất hài lòng. | `[ ]` |
| 53 | `zh:chinh:w3-040#ex1` | stage-3 · chinh | 节日 | 中国和越南有很多相似的传统节日。 | Trung Quốc và Việt Nam có rất nhiều ngày lễ truyền thốn… | `[ ]` |
| 54 | `zh:chinh:w3-196#ex1` | stage-3 · chinh | 记 | 我永远记得那件事。 | Tôi nhớ mãi việc ấy. | `[ ]` |
| 55 | `zh:bct:w-bc-t22-1#ex1` | stage-3 · bct | 展会 | 展会很大。 | Hội chợ rất lớn. | `[ ]` |
| 56 | `zh:bct:w-bc-t23-5#ex2` | stage-3 · bct | 方案 | 我们需要新方案。 | Chúng tôi cần phương án mới. | `[ ]` |
| 57 | `zh:bct:w-bc-t18-5#ex2` | stage-3 · bct | 趋势 | 我们看趋势，再做计划。 | Chúng mình xem xu hướng rồi mới làm kế hoạch. | `[ ]` |
| 58 | `zh:nang-cao:w-nc-t23-5#ex1` | stage-3 · nang-cao | 道歉 | 我向你道歉。 | Mình xin lỗi bạn. | `[ ]` |
| 59 | `zh:nang-cao:w-nc-t21-3#ex1` | stage-3 · nang-cao | 感动 | 这个故事让我很感动。 | Câu chuyện này khiến mình rất cảm động. | `[ ]` |
| 60 | `zh:nang-cao:w-nc-t18-1#ex2` | stage-3 · nang-cao | 回忆 | 这张照片让我回忆起老朋友 | Tấm ảnh này làm mình nhớ tới người bạn cũ. | `[ ]` |
| 61 | `zh:chinh:w4-c026#ex1` | stage-4 · chinh | 紧急 | 请问，紧急出口在哪里？ | Xin hỏi lối thoát hiểm ở đâu ạ? | `[ ]` |
| 62 | `zh:chinh:w4-165#ex1` | stage-4 · chinh | 变为 | 水沸腾后变为蒸汽。 | Nước sôi sẽ biến thành hơi nước. | `[ ]` |
| 63 | `zh:chinh:w4-036#ex1` | stage-4 · chinh | 数学 | 数学是所有科学的基础。 | Toán học là nền tảng của tất cả các môn khoa học. | `[ ]` |
| 64 | `zh:chinh:w4-063#ex1` | stage-4 · chinh | 晚会 | 今晚会下雪吗？ | Tối nay trời có tuyết rơi không? | `[ ]` |
| 65 | `zh:chinh:w4-016#ex1` | stage-4 · chinh | 安静 | 他是个很安静的人，头顶有点秃。 | Bạn ấy khá trầm tính và hơi hói đỉnh đầu. | `[ ]` |
| 66 | `zh:chinh:w4-c002#ex2` | stage-4 · chinh | 意见 | 我觉得你的意见很宝贵。 | Mình thấy góp ý của bạn rất quý giá. | `[ ]` |
| 67 | `zh:chinh:w4-229#ex1` | stage-4 · chinh | 雨衣 | 你出门记得带一件雨衣。 | Bạn ra ngoài nhớ mang theo một chiếc áo mưa. | `[ ]` |
| 68 | `zh:chinh:w4-017#ex1` | stage-4 · chinh | 牙 | 我希望将来成为一名牙医。 | Mình hy vọng sau này sẽ trở thành nha sĩ. | `[ ]` |
| 69 | `zh:chinh:w4-071#ex1` | stage-4 · chinh | 图书馆 | 我校图书馆藏书二百五十万册。 | Thư viện trường chúng tôi có hai triệu rưởi quyển sách. | `[ ]` |
| 70 | `zh:chinh:w4-c029#ex2` | stage-4 · chinh | 办法 | 你的办法太有效了！ | Cách của bạn hiệu quả quá! | `[ ]` |
| 71 | `zh:chinh:w4-243#ex2` | stage-4 · chinh | 感谢 | 我真心感谢一路陪伴我的朋友！ | Mình chân thành cảm ơn những người bạn đã đồng hành suố… | `[ ]` |
| 72 | `zh:chinh:w4-150#ex1` | stage-4 · chinh | 卫生间 | 母亲让我打扫卫生间。 | Mẹ bảo mình dọn dẹp nhà vệ sinh. | `[ ]` |
| 73 | `zh:chinh:w4-228#ex1` | stage-4 · chinh | 划船 | 为了参加划船比赛，一支新的队伍组成了。 | Một đội mới đã được thành lập để tham gia cuộc đua thuy… | `[ ]` |
| 74 | `zh:chinh:w4-058#ex1` | stage-4 · chinh | 饮料 | 这个饮料的味道很明显是茶的味道。 | Hương vị của đồ uống này rõ ràng là vị trà. | `[ ]` |
| 75 | `zh:chinh:w4-200#ex1` | stage-4 · chinh | 代表团 | 请问你们几位是美国贸易代表团的吗？ | Xin hỏi các bạn có phải là thành viên phái đoàn thương … | `[ ]` |
| 76 | `zh:chinh:w4-053#ex1` | stage-4 · chinh | 相机 | 这个照相机是德国制造的。 | Cái máy ảnh này được sản xuất tại Đức. | `[ ]` |
| 77 | `zh:bct:w-bc-t27-5#ex1` | stage-4 · bct | 加深 | 明年我们还要加深合作。 | Năm sau chúng ta còn phải tăng cường hợp tác. | `[ ]` |
| 78 | `zh:bct:w-bc-t26-4#ex1` | stage-4 · bct | 对手 | 对手的单价不高。 | Đơn giá của đối thủ rất thấp. | `[ ]` |
| 79 | `zh:nang-cao:w-nc-t26-3#ex2` | stage-4 · nang-cao | 顾客 | 店里的人对顾客很热情。 | Người trong quán rất nhiệt tình với khách hàng. | `[ ]` |
| 80 | `zh:nang-cao:w-nc-t27-1#ex2` | stage-4 · nang-cao | 志愿者 | 志愿者们都很热情，大家很喜欢他们。 | Các tình nguyện viên đều rất nhiệt tình, mọi người đều … | `[ ]` |

### 2.2 Câu ví dụ Tiếng Anh (EN — 80 câu: 20/chặng)

| # | Mã câu ví dụ | Chặng / Nhánh | Từ mục tiêu | Câu ví dụ | Dịch Việt hiện tại (`vi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `en:chinh:en-s1-u4-b75#ex1` | stage-1 · chinh | balcony | We drink morning coffee on the balcony. | Chúng tôi uống cà phê sáng ngoài ban công. | `[ ]` |
| 2 | `en:chinh:en-s1-u3-49#ex2` | stage-1 · chinh | usually | You will often hear "usually" in natural conversation. | Bạn sẽ thường nghe từ "usually" (thường xuyên) trong hộ… | `[ ]` |
| 3 | `en:chinh:en-s1-u3-b58#ex2` | stage-1 · chinh | quarterly | You will often hear "quarterly" in natural conversation. | Bạn sẽ thường nghe từ "quarterly" (hằng quý (3 tháng)) … | `[ ]` |
| 4 | `en:chinh:en-s1-u4-53#ex1` | stage-1 · chinh | free | Entry to the museum is completely free. | Vé vào bảo tàng hoàn toàn miễn phí. | `[ ]` |
| 5 | `en:chinh:en-s1-u3-50#ex2` | stage-1 · chinh | often | You will often hear "often" in natural conversation. | Bạn sẽ thường nghe từ "often" (hay / thường) trong hội … | `[ ]` |
| 6 | `en:chinh:en-s1-u1-b6#ex1` | stage-1 · chinh | apology | Please accept my sincere apology. | Xin hãy nhận lời xin lỗi chân thành của tôi. | `[ ]` |
| 7 | `en:chinh:en-s1-u1-6#ex2` | stage-1 · chinh | language | You will often hear "language" in natural conversation. | Bạn sẽ thường nghe từ "language" (ngôn ngữ) trong hội t… | `[ ]` |
| 8 | `en:chinh:en-s1-u1-40#ex2` | stage-1 · chinh | classroom | You will often hear "classroom" in natural conversation. | Bạn sẽ thường nghe từ "classroom" (phòng học) trong hội… | `[ ]` |
| 9 | `en:chinh:en-s1-u1-11#ex1` | stage-1 · chinh | answer | That is the correct answer! | Đó là câu trả lời chính xác! | `[ ]` |
| 10 | `en:chinh:en-s1-u3-41#ex1` | stage-1 · chinh | excited | We are excited about the upcoming trip. | Chúng tôi rất hào hứng cho chuyến đi sắp tới. | `[ ]` |
| 11 | `en:chinh:en-s1-u2-37#ex2` | stage-1 · chinh | cake | You will often hear "cake" in natural conversation. | Bạn sẽ thường nghe từ "cake" (bánh ngọt) trong hội thoạ… | `[ ]` |
| 12 | `en:chinh:en-s1-u2-17#ex2` | stage-1 · chinh | orange | You will often hear "orange" in natural conversation. | Bạn sẽ thường nghe từ "orange" (quả cam) trong hội thoạ… | `[ ]` |
| 13 | `en:chinh:en-s1-u2-12#ex2` | stage-1 · chinh | cheese | You will often hear "cheese" in natural conversation. | Bạn sẽ thường nghe từ "cheese" (phô mai) trong hội thoạ… | `[ ]` |
| 14 | `en:chinh:en-s1-u1-b16#ex2` | stage-1 · chinh | citizen | You will often hear "citizen" in natural conversation. | Bạn sẽ thường nghe từ "citizen" (công dân) trong hội th… | `[ ]` |
| 15 | `en:chinh:en-s1-u4-28#ex2` | stage-1 · chinh | sneakers | You will often hear "sneakers" in natural conversation. | Bạn sẽ thường nghe từ "sneakers" (giày thể thao) trong … | `[ ]` |
| 16 | `en:chinh:en-s1-u2-b33#ex2` | stage-1 · chinh | portion | You will often hear "portion" in natural conversation. | Bạn sẽ thường nghe từ "portion" (khẩu phần ăn) trong hộ… | `[ ]` |
| 17 | `en:chinh:en-s1-u1-17#ex2` | stage-1 · chinh | phone | You will often hear "phone" in natural conversation. | Bạn sẽ thường nghe từ "phone" (điện thoại) trong hội th… | `[ ]` |
| 18 | `en:chinh:en-s1-u1-33#ex1` | stage-1 · chinh | someone | Someone is knocking at the door. | Có ai đó đang gõ cửa. | `[ ]` |
| 19 | `en:chinh:en-s1-u2-4#ex1` | stage-1 · chinh | soup | Hot chicken soup feels great on a cold day. | Súp gà nóng rất tuyệt vào ngày trời lạnh. | `[ ]` |
| 20 | `en:chinh:en-s1-u4-37#ex1` | stage-1 · chinh | black | A classic black bag never goes out of style. | Túi màu đen cổ điển không bao giờ lỗi mốt. | `[ ]` |
| 21 | `en:chinh:en-s2-u8-49#ex1` | stage-2 · chinh | talented | This experience feels genuinely talented today. | Trải nghiệm này hôm nay mang cảm giác thực sự tài năng. | `[ ]` |
| 22 | `en:chinh:en-s2-u7-39#ex1` | stage-2 · chinh | breeze | A cool sea breeze kept the afternoon comfortable. | Một làn gió nhẹ từ biển giúp buổi chiều thật dễ chịu. | `[ ]` |
| 23 | `en:chinh:en-s2-u8-35#ex1` | stage-2 · chinh | puzzle | We completed a thousand-piece jigsaw puzzle together. | Chúng tôi đã cùng nhau hoàn thành trò xếp hình một nghì… | `[ ]` |
| 24 | `en:chinh:en-s2-u7-25#ex2` | stage-2 · chinh | stress | You will often hear "stress" in natural conversation. | Bạn sẽ thường nghe từ "stress" (căng thẳng) trong hội t… | `[ ]` |
| 25 | `en:chinh:en-s2-u7-16#ex2` | stage-2 · chinh | recover | We try to recover well every single day. | Chúng tôi cố gắng hồi phục thật tốt mỗi ngày. | `[ ]` |
| 26 | `en:chinh:en-s2-u6-43#ex2` | stage-2 · chinh | theater | You will often hear "theater" in natural conversation. | Bạn sẽ thường nghe từ "theater" (nhà hát / rạp) trong h… | `[ ]` |
| 27 | `en:chinh:en-s2-u7-b32#ex1` | stage-2 · chinh | humidity | Summer humidity can be quite intense. | Độ ẩm mùa hè đôi khi khá oi bức. | `[ ]` |
| 28 | `en:chinh:en-s2-u6-37#ex2` | stage-2 · chinh | library | You will often hear "library" in natural conversation. | Bạn sẽ thường nghe từ "library" (thư viện) trong hội th… | `[ ]` |
| 29 | `en:chinh:en-s2-u6-b18#ex1` | stage-2 · chinh | errand | I ran a few quick errands before lunch. | Tôi tranh thủ giải quyết vài việc vặt trước bữa trưa. | `[ ]` |
| 30 | `en:chinh:en-s2-u8-8#ex1` | stage-2 · chinh | yoga | Twenty minutes of yoga helps me relax after work. | Hai mươi phút tập yoga giúp tôi thư giãn sau giờ làm. | `[ ]` |
| 31 | `en:chinh:en-s2-u7-b35#ex2` | stage-2 · chinh | thunderstorm | You will often hear "thunderstorm" in natural conversat… | Bạn sẽ thường nghe từ "thunderstorm" (cơn giông có sấm … | `[ ]` |
| 32 | `en:chinh:en-s2-u5-52#ex2` | stage-2 · chinh | abroad | You will often hear "abroad" in natural conversation. | Bạn sẽ thường nghe từ "abroad" (ở nước ngoài) trong hội… | `[ ]` |
| 33 | `en:chinh:en-s2-u6-20#ex2` | stage-2 · chinh | taxi | You will often hear "taxi" in natural conversation. | Bạn sẽ thường nghe từ "taxi" (xe taxi) trong hội thoại … | `[ ]` |
| 34 | `en:chinh:en-s2-u8-26#ex2` | stage-2 · chinh | comic | You will often hear "comic" in natural conversation. | Bạn sẽ thường nghe từ "comic" (truyện tranh) trong hội … | `[ ]` |
| 35 | `en:chinh:en-s2-u6-b22#ex1` | stage-2 · chinh | unwind | I unwind with an audiobook every evening. | Mỗi tối tôi thư giãn bằng sách nói. | `[ ]` |
| 36 | `en:chinh:en-s2-u7-11#ex1` | stage-2 · chinh | dizzy | This experience feels genuinely dizzy today. | Trải nghiệm này hôm nay mang cảm giác thực sự chóng mặt. | `[ ]` |
| 37 | `en:chinh:en-s2-u7-43#ex2` | stage-2 · chinh | mild | Everyone agrees that it feels very mild. | Ai cũng công nhận điều đó thật ôn hòa dễ chịu. | `[ ]` |
| 38 | `en:chinh:en-s2-u6-21#ex1` | stage-2 · chinh | train | The morning train always arrives right on time. | Chuyến tàu hỏa buổi sáng luôn đến đúng giờ. | `[ ]` |
| 39 | `en:chinh:en-s2-u6-6#ex1` | stage-2 · chinh | crosswalk | Always wait for the green signal at the crosswalk. | Luôn chờ đèn xanh tại vạch qua đường. | `[ ]` |
| 40 | `en:chinh:en-s2-u7-20#ex2` | stage-2 · chinh | jog | We try to jog well every single day. | Chúng tôi cố gắng chạy bộ nhẹ thật tốt mỗi ngày. | `[ ]` |
| 41 | `en:chinh:en-s3-u12-47#ex1` | stage-3 · chinh | honor | We practice how to honor clearly in real life. | Chúng tôi luyện cách tôn vinh rõ ràng trong đời sống th… | `[ ]` |
| 42 | `en:chinh:en-s3-u12-t65#ex2` | stage-3 · chinh | merger | You can apply "merger" naturally in B2 discussions. | Bạn có thể dùng từ "merger" (sự sáp nhập doanh nghiệp) … | `[ ]` |
| 43 | `en:chinh:en-s3-u9-10#ex1` | stage-3 · chinh | department | He works in the product design department. | Anh ấy làm việc tại phòng ban thiết kế sản phẩm. | `[ ]` |
| 44 | `en:chinh:en-s3-u11-10#ex2` | stage-3 · chinh | similarity | You will often hear "similarity" in natural conversatio… | Bạn sẽ thường nghe từ "similarity" (điểm tương đồng) tr… | `[ ]` |
| 45 | `en:chinh:en-s3-u12-30#ex1` | stage-3 · chinh | harmony | The garden was designed to live in harmony with nature. | Khu vườn được thiết kế để sống trong sự hài hòa với thi… | `[ ]` |
| 46 | `en:chinh:en-s3-u10-25#ex1` | stage-3 · chinh | share | We practice how to share clearly in real life. | Chúng tôi luyện cách chia sẻ rõ ràng trong đời sống thự… | `[ ]` |
| 47 | `en:chinh:en-s3-u11-t45#ex2` | stage-3 · chinh | dosage | You can apply "dosage" naturally in B2 discussions. | Bạn có thể dùng từ "dosage" (liều lượng thuốc) thật tự … | `[ ]` |
| 48 | `en:chinh:en-s3-u12-18#ex2` | stage-3 · chinh | folklore | You will often hear "folklore" in natural conversation. | Bạn sẽ thường nghe từ "folklore" (văn hóa dân gian) tro… | `[ ]` |
| 49 | `en:chinh:en-s3-u11-7#ex1` | stage-3 · chinh | example | Could you give a real-life example to illustrate that r… | Bạn có thể cho một ví dụ minh họa thực tế cho quy tắc đ… | `[ ]` |
| 50 | `en:chinh:en-s3-u11-8#ex2` | stage-3 · chinh | comparison | You will often hear "comparison" in natural conversatio… | Bạn sẽ thường nghe từ "comparison" (sự so sánh) trong h… | `[ ]` |
| 51 | `en:chinh:en-s3-u9-b6#ex1` | stage-3 · chinh | inconvenience | We apologize for any inconvenience caused. | Chúng tôi xin lỗi vì sự bất tiện đã gây ra. | `[ ]` |
| 52 | `en:chinh:en-s3-u12-b70#ex1` | stage-3 · chinh | scalable | Build a clean, scalable architecture from day one. | Xây dựng kiến trúc sạch và dễ mở rộng từ ngày đầu. | `[ ]` |
| 53 | `en:chinh:en-s3-u11-23#ex2` | stage-3 · chinh | regret | We try to regret well every single day. | Chúng tôi cố gắng hối tiếc thật tốt mỗi ngày. | `[ ]` |
| 54 | `en:chinh:en-s3-u10-18#ex1` | stage-3 · chinh | upload | We practice how to upload clearly in real life. | Chúng tôi luyện cách tải lên rõ ràng trong đời sống thự… | `[ ]` |
| 55 | `en:chinh:en-s3-u12-57#ex1` | stage-3 · chinh | university | He graduated from a leading university in Hanoi. | Anh ấy tốt nghiệp một trường đại học hàng đầu tại Hà Nộ… | `[ ]` |
| 56 | `en:chinh:en-s3-u10-11#ex2` | stage-3 · chinh | account | You will often hear "account" in natural conversation. | Bạn sẽ thường nghe từ "account" (tài khoản) trong hội t… | `[ ]` |
| 57 | `en:chinh:en-s3-u11-53#ex1` | stage-3 · chinh | inspiring | This experience feels genuinely inspiring today. | Trải nghiệm này hôm nay mang cảm giác thực sự truyền cả… | `[ ]` |
| 58 | `en:chinh:en-s3-u11-28#ex1` | stage-3 · chinh | suppose | We practice how to suppose clearly in real life. | Chúng tôi luyện cách giả sử / cho rằng rõ ràng trong đờ… | `[ ]` |
| 59 | `en:chinh:en-s3-u11-b46#ex2` | stage-3 · chinh | pharmacist | You will often hear "pharmacist" in natural conversatio… | Bạn sẽ thường nghe từ "pharmacist" (dược sĩ) trong hội … | `[ ]` |
| 60 | `en:chinh:en-s3-u11-49#ex1` | stage-3 · chinh | reasonable | This experience feels genuinely reasonable today. | Trải nghiệm này hôm nay mang cảm giác thực sự hợp lý. | `[ ]` |
| 61 | `en:chinh:en-s4-u15-33#ex2` | stage-4 · chinh | better late than never | You will often hear "better late than never" in natural… | Bạn sẽ thường nghe từ "better late than never" (muộn cò… | `[ ]` |
| 62 | `en:chinh:en-s4-u16-18#ex1` | stage-4 · chinh | consistency | Small daily consistency outperforms rare bursts of effo… | Sự đều đặn nhất quán mỗi ngày vượt trội hơn hẳn những đ… | `[ ]` |
| 63 | `en:chinh:en-s4-u14-t25#ex1` | stage-4 · chinh | decorum | Formal meetings expect calm decorum. | Cuộc họp trang trọng đề cao phong thái chuẩn mực. | `[ ]` |
| 64 | `en:chinh:en-s4-u14-21#ex2` | stage-4 · chinh | infrastructure | You will often hear "infrastructure" in natural convers… | Bạn sẽ thường nghe từ "infrastructure" (cơ sở hạ tầng) … | `[ ]` |
| 65 | `en:chinh:en-s4-u13-13#ex2` | stage-4 · chinh | boardroom | You will often hear "boardroom" in natural conversation. | Bạn sẽ thường nghe từ "boardroom" (phòng họp hội đồng) … | `[ ]` |
| 66 | `en:chinh:en-s4-u14-41#ex2` | stage-4 · chinh | investigate | We try to investigate well every single day. | Chúng tôi cố gắng điều tra khảo sát thật tốt mỗi ngày. | `[ ]` |
| 67 | `en:chinh:en-s4-u16-b56#ex1` | stage-4 · chinh | trajectory | Your learning trajectory is climbing steadily. | Đà tiến bộ học tập của bạn đang tăng đều đặn. | `[ ]` |
| 68 | `en:chinh:en-s4-u14-b28#ex1` | stage-4 · chinh | endorse | Experts endorsed the new safety framework. | Các chuyên gia ủng hộ khung tiêu chuẩn an toàn mới. | `[ ]` |
| 69 | `en:chinh:en-s4-u14-t20#ex1` | stage-4 · chinh | envoy | Cultural envoys strengthen bilateral friendship. | Các đại diện văn hóa thắt chặt tình hữu nghị song phươn… | `[ ]` |
| 70 | `en:chinh:en-s4-u15-43#ex2` | stage-4 · chinh | make ends meet | You will often hear "make ends meet" in natural convers… | Bạn sẽ thường nghe từ "make ends meet" (xoay xở đủ tran… | `[ ]` |
| 71 | `en:chinh:en-s4-u16-t70#ex1` | stage-4 · chinh | benchmarking | Honest benchmarking reveals what to sharpen next. | Đo chuẩn thẳng thắn chỉ rõ cần mài sắc điểm nào tiếp th… | `[ ]` |
| 72 | `en:chinh:en-s4-u16-t68#ex2` | stage-4 · chinh | capstone | You can apply "capstone" naturally in B2 discussions. | Bạn có thể dùng từ "capstone" (dự án/bài thi tổng kết đ… | `[ ]` |
| 73 | `en:chinh:en-s4-u16-46#ex1` | stage-4 · chinh | insightful | This experience feels genuinely insightful today. | Trải nghiệm này hôm nay mang cảm giác thực sự sâu sắc t… | `[ ]` |
| 74 | `en:chinh:en-s4-u16-14#ex1` | stage-4 · chinh | authenticity | Readers connect immediately with writing full of authen… | Độc giả kết nối ngay lập tức với những dòng viết giàu s… | `[ ]` |
| 75 | `en:chinh:en-s4-u15-9#ex2` | stage-4 · chinh | get over | We try to get over well every single day. | Chúng tôi cố gắng vượt qua khó khăn thật tốt mỗi ngày. | `[ ]` |
| 76 | `en:chinh:en-s4-u14-1#ex2` | stage-4 · chinh | research | You will often hear "research" in natural conversation. | Bạn sẽ thường nghe từ "research" (nghiên cứu khoa học) … | `[ ]` |
| 77 | `en:chinh:en-s4-u15-50#ex1` | stage-4 · chinh | so far so good | Native speakers often say "so far so good" in conversat… | Người bản xứ hay dùng thành ngữ "so far so good" (tới g… | `[ ]` |
| 78 | `en:chinh:en-s4-u13-b9#ex1` | stage-4 · chinh | deduce | Deduce unfamiliar meanings from context. | Suy luận nghĩa từ lạ dựa trên ngữ cảnh. | `[ ]` |
| 79 | `en:chinh:en-s4-u16-t69#ex2` | stage-4 · chinh | accolade | You can apply "accolade" naturally in B2 discussions. | Bạn có thể dùng từ "accolade" (lời khen thưởng danh dự)… | `[ ]` |
| 80 | `en:chinh:en-s4-u13-55#ex2` | stage-4 · chinh | logistics | You will often hear "logistics" in natural conversation. | Bạn sẽ thường nghe từ "logistics" (hậu cần chuỗi cung ứ… | `[ ]` |

### 2.3 Câu ví dụ Tiếng Nhật (JA — 80 câu: 20/chặng)

| # | Mã câu ví dụ | Chặng / Nhánh | Từ mục tiêu | Câu ví dụ | Dịch Việt hiện tại (`vi`) | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `ja:chinh:ja-u4-x5#ex2` | stage-1 · chinh | 姉 | 会話で「姉」をよく使います。 | Trong hội thoại thường dùng từ "姉" (chị gái (của mình)). | `[ ]` |
| 2 | `ja:chinh:ja-u4-x44#ex2` | stage-1 · chinh | かわいい | 会話で「かわいい」をよく使います。 | Trong hội thoại thường dùng từ "かわいい" (dễ thương). | `[ ]` |
| 3 | `ja:chinh:ja-u3-x42#ex1` | stage-1 · chinh | 買い物 | 母と買い物に行きます。 | Tôi đi mua sắm cùng mẹ. | `[ ]` |
| 4 | `ja:chinh:ja-u2-x50#ex2` | stage-1 · chinh | お皿 | 会話で「お皿」をよく使います。 | Trong hội thoại thường dùng từ "お皿" (cái đĩa). | `[ ]` |
| 5 | `ja:chinh:ja-u2-x1#ex1` | stage-1 · chinh | 朝ごはん | 朝ごはんはパンと卵です。 | Bữa sáng gồm bánh mì và trứng. | `[ ]` |
| 6 | `ja:chinh:ja-u4-x54#ex1` | stage-1 · chinh | ピンク | 桜は淡いピンク色です。 | Hoa anh đào có màu hồng phớt. | `[ ]` |
| 7 | `ja:chinh:ja-u4-x56#ex2` | stage-1 · chinh | 週末 | 会話で「週末」をよく使います。 | Trong hội thoại thường dùng từ "週末" (cuối tuần). | `[ ]` |
| 8 | `ja:chinh:ja-u1-x8#ex2` | stage-1 · chinh | 彼女 | 会話で「彼女」をよく使います。 | Trong hội thoại thường dùng từ "彼女" (cô ấy / bạn gái). | `[ ]` |
| 9 | `ja:chinh:ja-u2-b36#ex2` | stage-1 · chinh | わさび | 会話で「わさび」をよく使います。 | Trong hội thoại thường dùng từ "わさび" (mù tạt xanh Wasab… | `[ ]` |
| 10 | `ja:chinh:ja-u4-x26#ex2` | stage-1 · chinh | 歌 | 会話で「歌」をよく使います。 | Trong hội thoại thường dùng từ "歌" (bài hát). | `[ ]` |
| 11 | `ja:chinh:ja-u2-x41#ex2` | stage-1 · chinh | レストラン | 会話で「レストラン」をよく使います。 | Trong hội thoại thường dùng từ "レストラン" (nhà hàng). | `[ ]` |
| 12 | `ja:chinh:ja-u2-x58#ex2` | stage-1 · chinh | のどが渇いた | 会話で「のどが渇いた」をよく使います。 | Trong hội thoại thường dùng từ "のどが渇いた" (khát nước). | `[ ]` |
| 13 | `ja:chinh:ja-u3-b68#ex2` | stage-1 · chinh | 配達 | 会話で「配達」をよく使います。 | Trong hội thoại thường dùng từ "配達" (giao hàng tận nơi). | `[ ]` |
| 14 | `ja:chinh:ja-u1-x14#ex1` | stage-1 · chinh | 国 | あなたの国はどこですか。 | Đất nước của bạn ở đâu? | `[ ]` |
| 15 | `ja:chinh:ja-u2-x24#ex2` | stage-1 · chinh | みそ汁 | 会話で「みそ汁」をよく使います。 | Trong hội thoại thường dùng từ "みそ汁" (súp tương Miso). | `[ ]` |
| 16 | `ja:chinh:ja-u3-x40#ex2` | stage-1 · chinh | デパート | 会話で「デパート」をよく使います。 | Trong hội thoại thường dùng từ "デパート" (trung tâm thương… | `[ ]` |
| 17 | `ja:chinh:ja-u2-b39#ex1` | stage-1 · chinh | レシピ | 動画で簡単なレシピを調べました。 | Tôi xem công thức nấu ăn đơn giản qua video. | `[ ]` |
| 18 | `ja:chinh:ja-u4-x34#ex2` | stage-1 · chinh | 水泳 | 会話で「水泳」をよく使います。 | Trong hội thoại thường dùng từ "水泳" (bơi lội). | `[ ]` |
| 19 | `ja:chinh:ja-u3-x6#ex1` | stage-1 · chinh | 六 | 朝六時に起きます。 | Tôi dậy lúc 6 giờ sáng. | `[ ]` |
| 20 | `ja:chinh:ja-u4-x57#ex2` | stage-1 · chinh | 休み | 会話で「休み」をよく使います。 | Trong hội thoại thường dùng từ "休み" (ngày nghỉ / kỳ ngh… | `[ ]` |
| 21 | `ja:chinh:ja-u7-x43#ex1` | stage-2 · chinh | 海岸 | 夕方に海岸を歩きました。 | Chiều tối tôi đi dạo dọc bờ biển. | `[ ]` |
| 22 | `ja:chinh:ja-u7-b72#ex2` | stage-2 · chinh | 森林 | 会話で「森林」をよく使います。 | Trong hội thoại thường dùng từ "森林" (rừng rậm). | `[ ]` |
| 23 | `ja:chinh:ja-u7-x19#ex2` | stage-2 · chinh | 降る | 会話で「降る」をよく使います。 | Trong hội thoại thường dùng từ "降る" (rơi (mưa / tuyết)). | `[ ]` |
| 24 | `ja:chinh:ja-u5-x31#ex2` | stage-2 · chinh | 近く | 会話で「近く」をよく使います。 | Trong hội thoại thường dùng từ "近く" (ở gần). | `[ ]` |
| 25 | `ja:chinh:ja-u8-x53#ex1` | stage-2 · chinh | 素敵 | 素敵なジャケットを着ていますね！ | Bạn mặc chiếc áo khoác đẹp quá! | `[ ]` |
| 26 | `ja:chinh:ja-u6-b43#ex1` | stage-2 · chinh | さぼる | 一日もさぼらず連続記録を守っています。 | Không nghỉ bữa nào để giữ chuỗi ngày học. | `[ ]` |
| 27 | `ja:chinh:ja-u8-b76#ex1` | stage-2 · chinh | 鮮やか | 鮮やかな色使いの着物ですね。 | Chiếc Kimono phối màu thật rực rỡ. | `[ ]` |
| 28 | `ja:chinh:ja-u7-b68#ex2` | stage-2 · chinh | 渓谷 | 会話で「渓谷」をよく使います。 | Trong hội thoại thường dùng từ "渓谷" (hẻm núi / thung lũ… | `[ ]` |
| 29 | `ja:chinh:ja-u7-x17#ex2` | stage-2 · chinh | 涼しい | 会話で「涼しい」をよく使います。 | Trong hội thoại thường dùng từ "涼しい" (mát mẻ). | `[ ]` |
| 30 | `ja:chinh:ja-u8-x51#ex1` | stage-2 · chinh | 不便 | 車がないと少し不便な場所です。 | Không có xe thì nơi này hơi bất tiện. | `[ ]` |
| 31 | `ja:chinh:ja-u6-x42#ex1` | stage-2 · chinh | 出す | 明日レポートを出します。 | Ngày mai tôi nộp báo cáo. | `[ ]` |
| 32 | `ja:chinh:ja-u6-x34#ex1` | stage-2 · chinh | もらう | 先生からアドバイスをもらいました。 | Tôi đã nhận lời khuyên từ thầy. | `[ ]` |
| 33 | `ja:chinh:ja-u8-b82#ex1` | stage-2 · chinh | 繊細 | 日本料理は盛り付けがとても繊細です。 | Ẩm thực Nhật trình bày cực kỳ tinh tế. | `[ ]` |
| 34 | `ja:chinh:ja-u5-b8#ex1` | stage-2 · chinh | 運休 | 台風の影響で一部区間が運休です。 | Do bão nên một số tuyến tạm ngừng chạy. | `[ ]` |
| 35 | `ja:chinh:ja-u8-b90#ex1` | stage-2 · chinh | 伝統的 | 伝統的な町並みが残っています。 | Dãy phố mang nét truyền thống vẫn được lưu giữ. | `[ ]` |
| 36 | `ja:chinh:ja-u7-x40#ex2` | stage-2 · chinh | 影 | 会話で「影」をよく使います。 | Trong hội thoại thường dùng từ "影" (cái bóng). | `[ ]` |
| 37 | `ja:chinh:ja-u6-x33#ex2` | stage-2 · chinh | 送る | 会話で「送る」をよく使います。 | Trong hội thoại thường dùng từ "送る" (gửi (thư/tin nhắn)… | `[ ]` |
| 38 | `ja:chinh:ja-u6-x55#ex1` | stage-2 · chinh | まだ | いいえ、まだ食べていません。 | Chưa, tôi vẫn chưa ăn. | `[ ]` |
| 39 | `ja:chinh:ja-u5-b14#ex1` | stage-2 · chinh | 歩行者 | 歩行者優先の安全な通りです。 | Con phố an toàn ưu tiên người đi bộ. | `[ ]` |
| 40 | `ja:chinh:ja-u8-x18#ex1` | stage-2 · chinh | 太い | うどんは太い麺です。 | Mì Udon là loại sợi to dày. | `[ ]` |
| 41 | `ja:chinh:ja-u12-x37#ex1` | stage-3 · chinh | デザイン | 使いやすいデザインを工夫します。 | Sáng tạo thiết kế dễ sử dụng. | `[ ]` |
| 42 | `ja:chinh:ja-u12-x25#ex1` | stage-3 · chinh | 締め切り | 締め切りに間に合うように進めます。 | Làm đúng tiến độ để kịp hạn chót. | `[ ]` |
| 43 | `ja:chinh:ja-u10-x55#ex2` | stage-3 · chinh | これから先 | 会話で「これから先」をよく使います。 | Trong hội thoại thường dùng từ "これから先" (từ nay về sau). | `[ ]` |
| 44 | `ja:chinh:ja-u10-b28#ex1` | stage-3 · chinh | きっかけ | アニメが日本語を始めるきっかけでした。 | Anime là cơ duyên đưa mình đến với tiếng Nhật. | `[ ]` |
| 45 | `ja:chinh:ja-u12-x55#ex1` | stage-3 · chinh | 時間厳守 | 日本の会社は時間厳守が大切です。 | Công ty Nhật rất coi trọng việc đúng giờ. | `[ ]` |
| 46 | `ja:chinh:ja-u11-b66#ex2` | stage-3 · chinh | 筋肉 | 会話で「筋肉」をよく使います。 | Trong hội thoại thường dùng từ "筋肉" (cơ bắp). | `[ ]` |
| 47 | `ja:chinh:ja-u10-x36#ex2` | stage-3 · chinh | 印象 | 会話で「印象」をよく使います。 | Trong hội thoại thường dùng từ "印象" (ấn tượng). | `[ ]` |
| 48 | `ja:chinh:ja-u11-x59#ex2` | stage-3 · chinh | リラックス | 会話で「リラックス」をよく使います。 | Trong hội thoại thường dùng từ "リラックス" (thư giãn). | `[ ]` |
| 49 | `ja:chinh:ja-u11-x35#ex2` | stage-3 · chinh | 深呼吸 | 会話で「深呼吸」をよく使います。 | Trong hội thoại thường dùng từ "深呼吸" (hít thở sâu). | `[ ]` |
| 50 | `ja:chinh:ja-u11-x19#ex2` | stage-3 · chinh | くしゃみ | 会話で「くしゃみ」をよく使います。 | Trong hội thoại thường dùng từ "くしゃみ" (hắt xì hơi). | `[ ]` |
| 51 | `ja:chinh:ja-u9-x19#ex1` | stage-3 · chinh | 写真を撮る | 一緒に写真を撮ってもいいですか。 | Chúng ta chụp chung tấm ảnh được không? | `[ ]` |
| 52 | `ja:chinh:ja-u9-x49#ex1` | stage-3 · chinh | 慣れる | 日本の生活にもう慣れましたか。 | Bạn đã quen với cuộc sống ở Nhật chưa? | `[ ]` |
| 53 | `ja:chinh:ja-u11-x44#ex1` | stage-3 · chinh | うがい | 帰宅したら手洗いとうがいをします。 | Về nhà là rửa tay và súc miệng ngay. | `[ ]` |
| 54 | `ja:chinh:ja-u12-b95#ex1` | stage-3 · chinh | 承認 | 部長の承認を得て公開します。 | Xin phê duyệt của trưởng phòng rồi phát hành. | `[ ]` |
| 55 | `ja:chinh:ja-u12-b87#ex1` | stage-3 · chinh | 予算案 | 来年度の予算案を会議で検討します。 | Xem xét phương án ngân sách năm tới trong cuộc họp. | `[ ]` |
| 56 | `ja:chinh:ja-u9-x21#ex2` | stage-3 · chinh | 禁煙 | 会話で「禁煙」をよく使います。 | Trong hội thoại thường dùng từ "禁煙" (cấm hút thuốc). | `[ ]` |
| 57 | `ja:chinh:ja-u9-b17#ex2` | stage-3 · chinh | やり取り | 会話で「やり取り」をよく使います。 | Trong hội thoại thường dùng từ "やり取り" (sự trao đổi qua … | `[ ]` |
| 58 | `ja:chinh:ja-u12-x43#ex2` | stage-3 · chinh | スケジュール | 会話で「スケジュール」をよく使います。 | Trong hội thoại thường dùng từ "スケジュール" (lịch trình côn… | `[ ]` |
| 59 | `ja:chinh:ja-u12-x57#ex2` | stage-3 · chinh | 欠席 | 会話で「欠席」をよく使います。 | Trong hội thoại thường dùng từ "欠席" (vắng mặt). | `[ ]` |
| 60 | `ja:chinh:ja-u11-x24#ex1` | stage-3 · chinh | 薬局 | 駅前の薬局で風邪薬を買います。 | Tôi mua thuốc cảm ở hiệu thuốc trước ga. | `[ ]` |
| 61 | `ja:chinh:ja-u15-x54#ex2` | stage-4 · chinh | 魅力 | 会話で「魅力」をよく使います。 | Trong hội thoại thường dùng từ "魅力" (sức hấp dẫn / sức … | `[ ]` |
| 62 | `ja:chinh:ja-u13-x2#ex1` | stage-4 · chinh | 泳げる | 小学生のときから泳げます。 | Từ hồi tiểu học tôi đã biết bơi. | `[ ]` |
| 63 | `ja:chinh:ja-u16-x28#ex2` | stage-4 · chinh | 発揮 | 会話で「発揮」をよく使います。 | Trong hội thoại thường dùng từ "発揮" (phát huy (năng lực… | `[ ]` |
| 64 | `ja:chinh:ja-u14-x5#ex1` | stage-4 · chinh | くださる | 丁寧にお返事をくださり感謝します。 | Xin chân thành cảm ơn ngài đã hồi âm chu đáo. | `[ ]` |
| 65 | `ja:chinh:ja-u15-x11#ex1` | stage-4 · chinh | 地球 | 美しい地球を未来へ残したいです。 | Tôi muốn giữ lại Trái Đất xanh đẹp cho tương lai. | `[ ]` |
| 66 | `ja:chinh:ja-u15-b71#ex1` | stage-4 · chinh | 市民参加 | 市民参加で町づくりを進めます。 | Xây dựng đô thị với sự tham gia của người dân. | `[ ]` |
| 67 | `ja:chinh:ja-u14-x43#ex1` | stage-4 · chinh | お辞儀 | 感謝を込めて深くお辞儀します。 | Cúi chào thật sâu với lòng biết ơn. | `[ ]` |
| 68 | `ja:chinh:ja-u15-x22#ex1` | stage-4 · chinh | 文学 | 日本文学を原文で読んでみたいです。 | Tôi muốn đọc văn học Nhật bằng nguyên tác. | `[ ]` |
| 69 | `ja:chinh:ja-u13-x46#ex1` | stage-4 · chinh | 知識 | 幅広い知識を身につけたいです。 | Tôi muốn trau dồi kiến thức sâu rộng. | `[ ]` |
| 70 | `ja:chinh:ja-u15-x20#ex1` | stage-4 · chinh | 建築 | 木造の伝統建築はとても頑丈です。 | Kiến trúc gỗ truyền thống cực kỳ bền vững. | `[ ]` |
| 71 | `ja:chinh:ja-u13-x37#ex1` | stage-4 · chinh | やる気 | 今日はすごくやる気があります！ | Hôm nay tôi tràn đầy động lực! | `[ ]` |
| 72 | `ja:chinh:ja-u13-x28#ex2` | stage-4 · chinh | 方法 | 会話で「方法」をよく使います。 | Trong hội thoại thường dùng từ "方法" (phương pháp / cách… | `[ ]` |
| 73 | `ja:chinh:ja-u13-x10#ex2` | stage-4 · chinh | 資格 | 会話で「資格」をよく使います。 | Trong hội thoại thường dùng từ "資格" (chứng chỉ / bằng c… | `[ ]` |
| 74 | `ja:chinh:ja-u16-b82#ex2` | stage-4 · chinh | 統率力 | 会話で「統率力」をよく使います。 | Trong hội thoại thường dùng từ "統率力" (năng lực dẫn dắt … | `[ ]` |
| 75 | `ja:chinh:ja-u13-x27#ex1` | stage-4 · chinh | 改善 | 弱点を見つけて少しずつ改善します。 | Tìm điểm yếu rồi cải thiện từng chút một. | `[ ]` |
| 76 | `ja:chinh:ja-u13-x6#ex1` | stage-4 · chinh | 聞こえる | 窓から波の音が聞こえます。 | Từ cửa sổ nghe thấy tiếng sóng biển. | `[ ]` |
| 77 | `ja:chinh:ja-u15-x33#ex2` | stage-4 · chinh | 話題 | 会話で「話題」をよく使います。 | Trong hội thoại thường dùng từ "話題" (chủ đề bàn tán / h… | `[ ]` |
| 78 | `ja:chinh:ja-u13-x35#ex1` | stage-4 · chinh | 記録 | 連続学習の記録を更新しました！ | Tôi đã phá kỷ lục chuỗi ngày học liên tiếp! | `[ ]` |
| 79 | `ja:chinh:ja-u13-x32#ex2` | stage-4 · chinh | 得意 | 会話で「得意」をよく使います。 | Trong hội thoại thường dùng từ "得意" (sở trường / giỏi v… | `[ ]` |
| 80 | `ja:chinh:ja-u14-x41#ex2` | stage-4 · chinh | 謙虚 | 会話で「謙虚」をよく使います。 | Trong hội thoại thường dùng từ "謙虚" (khiêm tốn (な)). | `[ ]` |

### 2.4 Mẫu Bài đọc / Hội thoại 3 ngôn ngữ (`N = 24`: 8 ZH + 8 EN + 8 JA · 2/chặng)

| # | Ngôn ngữ | Mã bài đọc / thoại | Chặng / Loại | Tiêu đề | Tệp nguồn | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | **ZH** | `zh:nang-cao:s1:story-nc-c1` | stage-1 · reading | Chương 1: Sống sâu ở miền Nam | `content/tracks/nang-cao/stage-1/readings.json` | `[ ]` |
| 2 | **ZH** | `zh:bct:s1:r-bc-t6` | stage-1 · reading | Email gửi đối tác | `content/tracks/bct/stage-1/readings.json` | `[ ]` |
| 3 | **ZH** | `zh:chinh:s2:r-t12` | stage-2 · reading | 王老师的工作 | `content/stage-2/readings.json` | `[ ]` |
| 4 | **ZH** | `zh:nang-cao:s2:story-nc-c2` | stage-2 · reading | Khép lại miền Đông, hướng về biển | `content/tracks/nang-cao/stage-2/readings.json` | `[ ]` |
| 5 | **ZH** | `zh:bct:s3:story-bc-c3` | stage-3 · reading | Chương 3: Từ hậu mãi tới thị trường mới | `content/tracks/bct/stage-3/readings.json` | `[ ]` |
| 6 | **ZH** | `zh:chinh:s3:r-t21` | stage-3 · reading | 旅游出发前 | `content/stage-3/readings.json` | `[ ]` |
| 7 | **ZH** | `zh:nang-cao:s4:r-nc-t25` | stage-4 · reading | Ước mơ bên sông Hoàng Hà | `content/tracks/nang-cao/stage-4/readings.json` | `[ ]` |
| 8 | **ZH** | `zh:nang-cao:s4:r-nc-t27` | stage-4 · reading | Một ngày tình nguyện ở Tây Ninh | `content/tracks/nang-cao/stage-4/readings.json` | `[ ]` |
| 9 | **EN** | `en:u4:radio` | stage-1 · radio-dialogue | Unit 4 Radio — Số đếm, Giờ giấc & Mua sắm | `src/data/lang/englishCourse.ts` | `[ ]` |
| 10 | **EN** | `en:u3:radio` | stage-1 · radio-dialogue | Unit 3 Radio — Gia đình, Bạn bè & Thói quen | `src/data/lang/englishCourse.ts` | `[ ]` |
| 11 | **EN** | `en:u5:story` | stage-2 · story-reading | Unit 5 Story — Du lịch, Sân bay & Khách sạn | `src/data/lang/englishCourse.ts` | `[ ]` |
| 12 | **EN** | `en:u7:story` | stage-2 · story-reading | Unit 7 Story — Sức khỏe, Bác sĩ & Thời tiết | `src/data/lang/englishCourse.ts` | `[ ]` |
| 13 | **EN** | `en:u9:radio` | stage-3 · radio-dialogue | Unit 9 Radio — Công việc, Văn phòng & Sự nghiệp | `src/data/lang/englishCourse.ts` | `[ ]` |
| 14 | **EN** | `en:u10:story` | stage-3 · story-reading | Unit 10 Story — Công nghệ, Internet & Làm việc từ xa | `src/data/lang/englishCourse.ts` | `[ ]` |
| 15 | **EN** | `en:u16:story` | stage-4 · story-reading | Unit 16 Story — Lưu loát, Phỏng vấn & Giao tiếp Tự tin | `src/data/lang/englishCourse.ts` | `[ ]` |
| 16 | **EN** | `en:u15:story` | stage-4 · story-reading | Unit 15 Story — Cụm Động Từ & Thành Ngữ Bản Xứ | `src/data/lang/englishCourse.ts` | `[ ]` |
| 17 | **JA** | `ja:u4:story` | stage-1 · story-reading | Unit 4 Story — Gia đình, Bạn bè & Sở thích | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 18 | **JA** | `ja:u1:radio` | stage-1 · radio-dialogue | Unit 1 Radio — Chào hỏi & Tự giới thiệu | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 19 | **JA** | `ja:u8:story` | stage-2 · story-reading | Unit 8 Story — Tính từ い / な & Miêu tả | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 20 | **JA** | `ja:u6:story` | stage-2 · story-reading | Unit 6 Story — Lịch trình Hằng ngày & Động từ ます | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 21 | **JA** | `ja:u12:radio` | stage-3 · radio-dialogue | Unit 12 Radio — Công việc, Công sở & Văn hóa Nhật | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 22 | **JA** | `ja:u10:story` | stage-3 · story-reading | Unit 10 Story — Thể た · Kinh nghiệm & Kế hoạch | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 23 | **JA** | `ja:u14:story` | stage-4 · story-reading | Unit 14 Story — Kính ngữ Keigo (尊敬語 · 謙譲語) | `src/data/lang/japaneseCourse.ts` | `[ ]` |
| 24 | **JA** | `ja:u13:story` | stage-4 · story-reading | Unit 13 Story — Thể Khả Năng & Diễn đạt Năng lực | `src/data/lang/japaneseCourse.ts` | `[ ]` |

---

## PHẦN 3 — MẢNG (a): MẪU KIỂM ĐÁP ÁN BÀI TẬP (`N = 120` CÂU · `seed = 2026120903`, nguồn `exportSeed = 20261209`)

### 3.1 Đáp án bài tập Tiếng Trung (ZH — 40 câu: S0=2, S1=10, S2=10, S3=9, S4=9)

| # | Mã bài tập (`exportId`) | Tầng / Chặng | Dạng (`kind`) | Đề bài tóm tắt | Đáp án chuẩn hiện tại | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `zh:static:foundation:f0-3:zh-f0-3-q6` | static · S0 | `sound-listen` | Nghe kỹ và chọn đúng âm bạn nghe được (chú ý âm "h + en… | hen | `[ ]` |
| 2 | `zh:static:foundation:f0-3:zh-f0-3-q4` | static · S0 | `syllable-build` | Nghe âm "bù" (不 — không) rồi ghép đúng 2 mảnh Thanh mẫu… | bù | `[ ]` |
| 3 | `zh:static:co-ban:s1:t8-nghe:ng8-3` | static · S1 | `listen-tiles` | Nghe câu hoàn chỉnh và chạm thẻ theo đúng thứ tự: · 去车站… | 去车站怎么走 | `[ ]` |
| 4 | `zh:dynamic:s1:t5:l1:7:duo-ltap-w-067` | dynamic · S1 | `listen-tap` | Nghe câu tiếng Trung rồi chạm thẻ ghép lại đúng câu vừa… | 你今天有时间吗 | `[ ]` |
| 5 | `zh:static:nang-cao:s1:nc-t8-giao-tiep:rp-1` | static · S1 | `roleplay-choice` | Trả lời bằng năng lực và kinh nghiệm của mình: · 你为什么想做… | 因为我会说中文，有经验。 | `[ ]` |
| 6 | `zh:static:bct:s1:bc-stage-1-test:test:st-bc-1-3` | static · S1 | `stage-test:doc` | Đọc đoạn văn và trả lời: Dây chuyền sản xuất một ngày l… | 五百个 | `[ ]` |
| 7 | `zh:dynamic:s1:t8:l3:6:duo-zhvi-w-158` | dynamic · S1 | `translate-zh-vi` | Đọc hoặc nghe câu tiếng Trung và dịch sang tiếng Việt: … | mời ngồi xuống | `[ ]` |
| 8 | `zh:static:nang-cao:s1:nc-stage-1-test:test:st-nc-1-6` | static · S1 | `stage-test:nghe` | Nghe và chọn nội dung đúng. · 我会说中文，有经验，我想找一个兼职。 | Mình biết nói tiếng Trung, có kinh nghiệm, muốn… | `[ ]` |
| 9 | `zh:static:bct:s1:bc-t4-nghe:ex-bc-t4n-1` | static · S1 | `listen-meaning` | Nghe và chọn nghĩa đúng của câu được đọc: · 数量是一千个，没错。 | Số lượng là một nghìn cái, không sai. | `[ ]` |
| 10 | `zh:static:co-ban:s1:t4-nghe:ng4-2` | static · S1 | `listen-hanzi` | Nghe âm thanh và chọn đúng chữ Hán: · 妈妈 | 妈妈 | `[ ]` |
| 11 | `zh:dynamic:s1:t8:l1:9:duo-wb-w-151` | dynamic · S1 | `word-bank` | Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc … | 地铁站在左边 | `[ ]` |
| 12 | `zh:static:co-ban:s1:t2-giao-tiep:ex-t2-6` | static · S1 | `meaning-choice` | Đọc câu: 「老师好！我是越南同学。」 và chọn nghĩa đúng: · 老师好！我是越南同学。 | Chào thầy/cô! Em là học sinh Việt Nam. | `[ ]` |
| 13 | `zh:static:nang-cao:s2:nc-t9-nghe:ex-nc-t9n-2` | static · S2 | `listen-hanzi` | Nghe và chọn đúng chữ Hán: · 汇率 | 汇率 | `[ ]` |
| 14 | `zh:static:nang-cao:s2:nc-t10-nghe:ex-nc-t10n-4` | static · S2 | `listen-blank` | Nghe và điền từ còn thiếu: 「配件要换___的。」 · 配件要换新的。 | 新 | `[ ]` |
| 15 | `zh:dynamic:s2:t9:l3:10:duo-speak-w2-190` | dynamic · S2 | `quick-speak` | Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán… | SPOKEN | `[ ]` |
| 16 | `zh:static:co-ban:s2:stage-2-test:test:st2-q7` | static · S2 | `stage-test:viet` | Viết đúng thứ tự nét chữ 'nhảy' (tiào) · 跳 | 跳 | `[ ]` |
| 17 | `zh:static:nang-cao:s2:nc-t12-nghe:ex-nc-t12n-6` | static · S2 | `dictation` | Chép chính tả: gõ pinyin không dấu theo âm thanh: · 导游，… | daoyoutuandui | `[ ]` |
| 18 | `zh:dynamic:s2:t16:l3:10:duo-stroke-多` | dynamic · S2 | `stroke-mini` | Tô đúng thứ tự nét chữ "多" trên ô Mễ Tự Cách: · 多 | WRITTEN | `[ ]` |
| 19 | `zh:dynamic:s2:t10:l1:9:duo-wb-w2-052` | dynamic · S2 | `word-bank` | Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc … | 秋天的天气最凉快 | `[ ]` |
| 20 | `zh:static:co-ban:s2:t16-giao-tiep:rp-1` | static · S2 | `roleplay-choice` | Nói mình có ở nhà và cảm ơn: · 你好，你的包裹送了，你在家吗？ | 我在家！谢谢你！ | `[ ]` |
| 21 | `zh:dynamic:s2:t15:l3:7:duo-ltap-w2-206` | dynamic · S2 | `listen-tap` | Nghe câu tiếng Trung rồi chạm thẻ ghép lại đúng câu vừa… | 停止大声说话 | `[ ]` |
| 22 | `zh:static:bct:s2:bc-t16-giao-tiep:ex-bc-t16g-2` | static · S2 | `hanzi-choice` | Chọn chữ Hán có nghĩa 'người dẫn chương trình livestrea… | 主播 | `[ ]` |
| 23 | `zh:dynamic:s3:t20:l1:1:duo-lm-w3-286-0` | dynamic · S3 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · 赢 | w3-286 | `[ ]` |
| 24 | `zh:dynamic:s3:t21:l3:5:duo-tone-w3-211` | dynamic · S3 | `tone-identify` | Nghe và chọn đúng thanh điệu của "腿": · 腿 | 3 | `[ ]` |
| 25 | `zh:dynamic:s3:t24:l1:7:duo-cloze-w3-c024` | dynamic · S3 | `cloze-blank` | Chọn từ thích hợp nhất điền vào chỗ trống: · 这次古城之旅太难忘了！ | 难忘 | `[ ]` |
| 26 | `zh:dynamic:s3:t22:l3:9:duo-wb-w3-233` | dynamic · S3 | `word-bank` | Dịch câu tiếng Việt sang tiếng Trung (chạm thẻ từ hoặc … | 你把报纸借给我 | `[ ]` |
| 27 | `zh:static:nang-cao:s3:nc-t20-giao-tiep:rp-2` | static · S3 | `roleplay-choice` | Nêu việc tiết kiệm ở nhà: · 在家可以做什么环保的事? | 我们应该节约水,节约电,出门骑自行车。 | `[ ]` |
| 28 | `zh:dynamic:s3:t21:l3:6:duo-zhvi-w3-183` | dynamic · S3 | `translate-zh-vi` | Đọc hoặc nghe câu tiếng Trung và dịch sang tiếng Việt: … | tôi từ trên núi xuống | `[ ]` |
| 29 | `zh:dynamic:s3:t23:l1:9:duo-speak-w3-026` | dynamic · S3 | `quick-speak` | Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán… | SPOKEN | `[ ]` |
| 30 | `zh:static:nang-cao:s3:nc-t17-giao-tiep:ex-nc-t17g-5` | static · S3 | `fill-blank` | Điền từ còn thiếu vào câu: · 我的看法是,学习汉语要多说话,多交流。 | 看法 | `[ ]` |
| 31 | `zh:static:nang-cao:s3:nc-stage-3-test:test:st-nc-3-6` | static · S3 | `stage-test:doc` | Đọc đoạn văn và chọn câu đúng: · 我们的城市变化很大，比以前新多了。大家分类垃… | 城市变化很大，大家一起环保。 | `[ ]` |
| 32 | `zh:static:co-ban:s4:t28-nghe:ng28-6` | static · S4 | `dictation` | Chép chính tả nhanh: gõ pinyin không dấu (hoặc bấm thẻ … | bangmangmafan | `[ ]` |
| 33 | `zh:dynamic:s4:t25:l3:10:duo-speak-w4-026` | dynamic · S4 | `quick-speak` | Nghe mẫu rồi bấm micro đọc to để chấm điểm từng chữ Hán… | SPOKEN | `[ ]` |
| 34 | `zh:dynamic:s4:t26:l1:4:duo-lh-w4-c013` | dynamic · S4 | `listen-hanzi` | Nghe kỹ phát âm (tốc độ chuẩn hoặc chậm) và chọn đúng c… | 职业 | `[ ]` |
| 35 | `zh:static:co-ban:s4:t27-nghe:ng27-3` | static · S4 | `listen-tiles` | Nghe câu hoàn chỉnh và chạm thẻ theo đúng thứ tự: · 请把数… | 请把数据保存好 | `[ ]` |
| 36 | `zh:static:co-ban:s4:stage-4-test:test:st4-7` | static · S4 | `stage-test:viet` | Tập viết đúng thứ tự nét chữ 「梦」 (giấc mơ — trong 梦想): … | 梦 | `[ ]` |
| 37 | `zh:static:co-ban:s4:stage-4-test:test:st4-2` | static · S4 | `stage-test:giao-tiep` | Chọn câu nói ĐÚNG ngữ pháp khi nhờ ai đó giúp một việc: | 不好意思，麻烦你帮我一个忙可以吗？ | `[ ]` |
| 38 | `zh:dynamic:s4:t25:l3:5:duo-tp-w4-043` | dynamic · S4 | `tone-pair` | Nghe từ 2 âm tiết "新年" và chọn đúng cặp thanh điệu (tha… | 1-2 | `[ ]` |
| 39 | `zh:static:co-ban:s4:stage-4-test:test:st4-6` | static · S4 | `stage-test:nghe` | Nghe đoạn audio: Phần mềm thông minh giúp ích điều gì? … | Nâng cao hiệu suất học tập lên rất nhiều | `[ ]` |
| 40 | `zh:static:co-ban:s4:t27-giao-tiep:ex-t27-6` | static · S4 | `meaning-choice` | Phân biệt 「聪明」 và 「智能」: · 聪明 / 智能 | 聪明 dùng cho người/thú cưng; 智能 dùng cho thiết b… | `[ ]` |

### 3.2 Đáp án bài tập Tiếng Anh (EN — 40 câu: S0=2, S1=10, S2=10, S3=9, S4=9)

| # | Mã bài tập (`exportId`) | Tầng / Chặng | Dạng (`kind`) | Đề bài tóm tắt | Đáp án chuẩn hiện tại | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `en:static:foundation:f0-1:en-f0-1-q3` | static · S0 | `sound-listen` | Nghe kỹ độ dài nguyên âm và chọn đúng từ: · sheep | sheep | `[ ]` |
| 2 | `en:static:foundation:f0-3:en-f0-3-q3` | static · S0 | `syllable-build` | Nghe và ghép 3 từ thành câu "Tôi thích cà phê": · I lik… | I like coffee | `[ ]` |
| 3 | `en:dynamic:s1:u3:s1:9:en-speak-en-u3-w5` | dynamic · S1 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 4 | `en:dynamic:s1:u4:s4:2:en-lm-en-s1-u4-4-1` | dynamic · S1 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · Thur… | en-s1-u4-4 | `[ ]` |
| 5 | `en:dynamic:s1:u2:s4:7:en-tovi-en-s1-u2-3` | dynamic · S1 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Bạn sẽ thường nghe từ "snack" (đồ ăn nhẹ) trong… | `[ ]` |
| 6 | `en:static:u1:pat:en-p1-2` | static · S1 | `pattern-cloze` | Chọn đúng động từ to-be cho chủ ngữ "you": · Where ___ … | are | `[ ]` |
| 7 | `en:dynamic:s1:u4:s4:4:en-lt-en-s1-u4-5` | dynamic · S1 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | Friday | `[ ]` |
| 8 | `en:static:story:u1:en-s1-q1` | static · S1 | `reading-comprehension` | Minh giới thiệu mình là ai? · Ngày đầu tiên tại lớp học… | Một học viên mới đến từ Việt Nam | `[ ]` |
| 9 | `en:dynamic:s1:u3:s4:3:en-mp-3-4` | dynamic · S1 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 10 | `en:static:radio:u2:turn-1` | static · S1 | `roleplay-choice` | Gọi một tách trà nóng một cách lịch sự: · Good afternoo… | I would like a hot tea, please. | `[ ]` |
| 11 | `en:dynamic:s1:u2:s4:8:en-totarget-en-s1-u2-8` | dynamic · S1 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Anh (chạm thẻ từ hoặc gõ… | This sandwich has grilled pork and herbs. | `[ ]` |
| 12 | `en:dynamic:s1:u2:s1:5:en-ltap-en-u2-w1` | dynamic · S1 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | I drink iced coffee every morning. | `[ ]` |
| 13 | `en:dynamic:s2:u8:s1:2:en-lm-en-u8-w2-1` | dynamic · S2 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · movie | en-u8-w2 | `[ ]` |
| 14 | `en:dynamic:s2:u5:s4:9:en-speak-en-s2-u5-9` | dynamic · S2 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 15 | `en:dynamic:s2:u8:s1:8:en-totarget-en-u8-w5` | dynamic · S2 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Anh (chạm thẻ từ hoặc gõ… | I love to travel with friends. | `[ ]` |
| 16 | `en:static:story:u8:en-s8-q1` | static · S2 | `reading-comprehension` | Oliver muốn mang thứ gì đi dã ngoại? · Kế hoạch dã ngoạ… | Đàn guitar | `[ ]` |
| 17 | `en:dynamic:s2:u8:s4:3:en-mp-8-4` | dynamic · S2 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 18 | `en:dynamic:s2:u7:s4:7:en-tovi-en-s2-u7-6` | dynamic · S2 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Sốt cao là một triệu chứng phổ biến của bệnh cú… | `[ ]` |
| 19 | `en:dynamic:s2:u6:s4:4:en-lt-en-s2-u6-8` | dynamic · S2 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | traffic light | `[ ]` |
| 20 | `en:dynamic:s2:u7:s4:5:en-ltap-en-s2-u7-6` | dynamic · S2 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | You will often hear "symptom" in natural conver… | `[ ]` |
| 21 | `en:static:radio:u6:turn-1` | static · S2 | `roleplay-choice` | Chỉ đường: đi thẳng rồi rẽ phải, nó ở bên cạnh khách sạ… | Go straight and turn right. It is next to the h… | `[ ]` |
| 22 | `en:dynamic:s2:u6:s4:6:en-pat-en-p6-1` | dynamic · S2 | `pattern-cloze` | Chọn giới từ đúng đi cùng "next": · The café is next to… | to | `[ ]` |
| 23 | `en:dynamic:s3:u9:s4:8:en-totarget-en-s3-u9-10` | dynamic · S3 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Anh (chạm thẻ từ hoặc gõ… | He works in the product design department. | `[ ]` |
| 24 | `en:dynamic:s3:u9:s1:6:en-pat-en-p9-1` | dynamic · S3 | `pattern-cloze` | Chọn trợ động từ đúng cho chủ ngữ "She" ở Hiện tại hoàn… | has | `[ ]` |
| 25 | `en:static:story:u11:en-s11-q1` | static · S3 | `reading-comprehension` | Lan bổ sung yếu tố quan trọng nào bên cạnh việc xem phi… | Nói thành tiếng mỗi ngày | `[ ]` |
| 26 | `en:dynamic:s3:u10:s4:7:en-tovi-en-s3-u10-8` | dynamic · S3 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Trang web của chúng tôi tải rất nhanh ngay cả t… | `[ ]` |
| 27 | `en:dynamic:s3:u10:s1:9:en-speak-en-u10-w5` | dynamic · S3 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 28 | `en:dynamic:s3:u11:s1:3:en-mp-11-1` | dynamic · S3 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 29 | `en:dynamic:s3:u12:s1:1:en-lm-en-u12-w1-0` | dynamic · S3 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · trad… | en-u12-w1 | `[ ]` |
| 30 | `en:dynamic:s3:u12:s4:5:en-ltap-en-s3-u12-8` | dynamic · S3 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | We toured the royal palace and its lotus garden… | `[ ]` |
| 31 | `en:dynamic:s3:u12:s4:4:en-lt-en-s3-u12-10` | dynamic · S3 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | lantern | `[ ]` |
| 32 | `en:dynamic:s4:u15:s1:4:en-lt-en-u15-w3` | dynamic · S4 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | catch up | `[ ]` |
| 33 | `en:dynamic:s4:u15:s4:3:en-mp-15-4` | dynamic · S4 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 34 | `en:dynamic:s4:u13:s4:9:en-speak-en-s4-u13-20` | dynamic · S4 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 35 | `en:static:radio:u13:turn-1` | static · S4 | `roleplay-choice` | Đề xuất gia hạn thêm một tuần để đảm bảo chất lượng: · … | If we added one extra week, we could ensure a s… | `[ ]` |
| 36 | `en:static:u13:pat:en-p13-1` | static · S4 | `pattern-cloze` | Chọn tính từ cho mẫu đề nghị lịch sự chuẩn thương mại: … | possible | `[ ]` |
| 37 | `en:dynamic:s4:u13:s1:5:en-ltap-en-u13-w1` | dynamic · S4 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | Our proposal won unanimous approval. | `[ ]` |
| 38 | `en:dynamic:s4:u16:s1:7:en-tovi-en-u16-w1` | dynamic · S4 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Bây giờ bạn nói nghe tự tin hơn nhiều rồi! | `[ ]` |
| 39 | `en:dynamic:s4:u14:s4:2:en-lm-en-s4-u14-9-1` | dynamic · S4 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · fram… | en-s4-u14-9 | `[ ]` |
| 40 | `en:static:story:u13:en-s13-q1` | static · S4 | `reading-comprehension` | Lan đề xuất giải pháp gì để xử lý bài toán ngân sách? ·… | Tách triển khai thành hai cột mốc để giảm chi p… | `[ ]` |

### 3.3 Đáp án bài tập Tiếng Nhật (JA — 40 câu: S0=2, S1=10, S2=10, S3=9, S4=9)

| # | Mã bài tập (`exportId`) | Tầng / Chặng | Dạng (`kind`) | Đề bài tóm tắt | Đáp án chuẩn hiện tại | Gaia chấm |
|---:|---|---|---|---|---|---|
| 1 | `ja:static:foundation:f0-4:ja-f0-4-q4` | static · S0 | `match-pairs` | Ghép 4 từ Katakana & Kanji Hán–Việt để mở khóa Chủ đề 1… | ALL_MATCHED | `[ ]` |
| 2 | `ja:static:foundation:f0-2:ja-f0-2-q2` | static · S0 | `syllable-build` | Nghe từ "ねこ" (neko — con mèo) rồi ghép đúng 2 chữ: · ねこ | ねこ | `[ ]` |
| 3 | `ja:dynamic:s1:u4:s1:3:ja-mp-4-1` | dynamic · S1 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 4 | `ja:dynamic:s1:u2:s4:9:ja-speak-ja-u2-x10` | dynamic · S1 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 5 | `ja:dynamic:s1:u3:s1:6:ja-pat-ja-p3-1` | dynamic · S1 | `pattern-cloze` | Chọn từ chỉ định đúng đứng TRƯỚC danh từ "本" (quyển sác… | この | `[ ]` |
| 6 | `ja:dynamic:s1:u3:s4:3:ja-lt-ja-u3-x8` | dynamic · S1 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | 八 | `[ ]` |
| 7 | `ja:dynamic:s1:u1:s4:5:ja-ltap-ja-u1-x3` | dynamic · S1 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | 会話で「どういたしまして」をよく使います。 | `[ ]` |
| 8 | `ja:dynamic:s1:u2:s4:1:ja-lm-ja-u2-x6-0` | dynamic · S1 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · 魚 | ja-u2-x6 | `[ ]` |
| 9 | `ja:dynamic:s1:u2:s1:8:ja-totarget-ja-u2-w6` | dynamic · S1 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Nhật (chạm thẻ từ hoặc g… | 毎朝コーヒーを飲みます。 | `[ ]` |
| 10 | `ja:dynamic:s1:u1:s1:7:ja-tovi-ja-u1-w8` | dynamic · S1 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Tôi thích Nhật Bản. | `[ ]` |
| 11 | `ja:static:radio:u2:turn-1` | static · S1 | `roleplay-choice` | Gọi một ly cà phê thật lịch sự: · いらっしゃいませ！飲み物は何にしますか。 | コーヒーをください。 | `[ ]` |
| 12 | `ja:static:story:u3:ja-s3-q1` | static · S1 | `reading-comprehension` | Chiếc bánh mì có giá bao nhiêu? · Mua đồ ăn sáng tại Ko… | 200 yên | `[ ]` |
| 13 | `ja:dynamic:s2:u7:s1:5:ja-ltap-ja-u7-w1` | dynamic · S2 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | 春に桜が咲きます。 | `[ ]` |
| 14 | `ja:dynamic:s2:u8:s1:6:ja-pat-ja-p8-1` | dynamic · S2 | `pattern-cloze` | Nối tính từ な "静か" (yên tĩnh) với danh từ "公園" (công vi… | な | `[ ]` |
| 15 | `ja:dynamic:s2:u7:s4:4:ja-lt-ja-u7-x10` | dynamic · S2 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | 雲 | `[ ]` |
| 16 | `ja:dynamic:s2:u7:s4:3:ja-mp-7-4` | dynamic · S2 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 17 | `ja:static:radio:u5:turn-1` | static · S2 | `roleplay-choice` | Trả lời bạn đi bằng tàu điện: · 学校へどうやって行きますか。 | 毎日電車で行きます。 | `[ ]` |
| 18 | `ja:static:story:u5:ja-s5-q1` | static · S2 | `reading-comprehension` | Tàu đi Kyoto nằm ở sân ga số mấy? · Bắt tàu Shinkansen … | Sân ga số 14 | `[ ]` |
| 19 | `ja:dynamic:s2:u7:s1:9:ja-speak-ja-u7-w5` | dynamic · S2 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 20 | `ja:dynamic:s2:u5:s1:7:ja-tovi-ja-u5-w1` | dynamic · S2 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Ga Tokyo rất rộng lớn. | `[ ]` |
| 21 | `ja:dynamic:s2:u5:s1:1:ja-lm-ja-u5-w1-0` | dynamic · S2 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · 駅 | ja-u5-w1 | `[ ]` |
| 22 | `ja:dynamic:s2:u8:s1:8:ja-totarget-ja-u8-w5` | dynamic · S2 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Nhật (chạm thẻ từ hoặc g… | 日本の電車はとても便利です。 | `[ ]` |
| 23 | `ja:dynamic:s3:u12:s1:7:ja-tovi-ja-u12-w1` | dynamic · S3 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Công việc rất có ý nghĩa. | `[ ]` |
| 24 | `ja:dynamic:s3:u9:s4:4:ja-lt-ja-u9-x10` | dynamic · S3 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | 届ける | `[ ]` |
| 25 | `ja:dynamic:s3:u12:s4:9:ja-speak-ja-u12-x13` | dynamic · S3 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 26 | `ja:dynamic:s3:u9:s1:8:ja-totarget-ja-u9-w5` | dynamic · S3 | `translate-to-target` | Dịch câu tiếng Việt sang tiếng Nhật (chạm thẻ từ hoặc g… | ここに座ってもいいですか。 | `[ ]` |
| 27 | `ja:dynamic:s3:u11:s4:5:ja-ltap-ja-u11-x8` | dynamic · S3 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | 半年に一度、歯医者へ行きます。 | `[ ]` |
| 28 | `ja:static:story:u9:ja-s9-q1` | static · S3 | `reading-comprehension` | Nhân viên bảo tàng nhắc Lan điều gì khi chụp ảnh? · Tha… | Được chụp nhưng hãy tắt đèn flash | `[ ]` |
| 29 | `ja:dynamic:s3:u10:s1:3:ja-mp-10-1` | dynamic · S3 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 30 | `ja:static:radio:u10:turn-1` | static · S3 | `roleplay-choice` | Nói chưa từng nhưng rất muốn đi vào mùa xuân: · 京都へ行ったこ… | まだありませんが、春にぜひ行きたいです！ | `[ ]` |
| 31 | `ja:static:u11:pat:ja-p11-1` | static · S3 | `pattern-cloze` | Hoàn thành cấu trúc lời khuyên "Bạn nên uống thuốc thì … | ほう | `[ ]` |
| 32 | `ja:dynamic:s4:u15:s4:7:ja-tovi-ja-u15-x8` | dynamic · S4 | `translate-to-vi` | Đọc/nghe câu sau và dịch sang tiếng Việt (chạm từng từ … | Tôi đã tham quan công nghệ robot mới nhất. | `[ ]` |
| 33 | `ja:dynamic:s4:u16:s4:3:ja-mp-16-4` | dynamic · S4 | `match-pairs` | Chạm từng thẻ bên trái để nghe phát âm rồi nối đúng ngh… | ALL_MATCHED | `[ ]` |
| 34 | `ja:static:story:u16:ja-s16-q1` | static · S4 | `reading-comprehension` | Câu "おめでとうございます" có nghĩa là gì? · Lễ tốt nghiệp Học Vi… | Xin chúc mừng | `[ ]` |
| 35 | `ja:static:radio:u15:turn-1` | static · S4 | `roleplay-choice` | Nêu ý kiến dùng と思います rằng rất tiện lợi và thú vị: · アプ… | 毎日続けやすいので、とても便利で楽しいと思います！ | `[ ]` |
| 36 | `ja:static:u14:pat:ja-p14-1` | static · S4 | `pattern-cloze` | Mời khách hàng chờ một chút bằng kính ngữ chuẩn công sở… | ください | `[ ]` |
| 37 | `ja:dynamic:s4:u15:s4:1:ja-lm-ja-u15-x8-0` | dynamic · S4 | `listen-meaning` | Nghe phát âm và chọn nghĩa tiếng Việt đúng nhất: · 最新 | ja-u15-x8 | `[ ]` |
| 38 | `ja:dynamic:s4:u16:s1:9:ja-speak-ja-u16-w5` | dynamic · S4 | `quick-speak` | Nghe câu mẫu rồi bấm micro đọc to để kiểm tra phát âm: … | SPOKEN | `[ ]` |
| 39 | `ja:dynamic:s4:u16:s1:5:ja-ltap-ja-u16-w1` | dynamic · S4 | `listen-tap` | Nghe câu mẫu (không hiện chữ) rồi chạm thẻ ghép lại đún… | 明日は会社の面接があります。 | `[ ]` |
| 40 | `ja:dynamic:s4:u14:s4:4:ja-lt-ja-u14-x10` | dynamic · S4 | `listen-target` | Nghe kỹ phát âm (chuẩn hoặc chậm) rồi chọn đúng từ vừa … | 伺う | `[ ]` |

