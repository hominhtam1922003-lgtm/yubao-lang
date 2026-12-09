#!/usr/bin/env python3
"""
YL-150 — Backfill hanViet + falseFriendLevel + falseFriendNoteVi cho 1.650 từ ZH
(1.315 từ lõi stage-1..4 + 170 BCT + 165 Nâng cao) theo SPEC-BACKFILL.md Mục 2.

Nguồn Hán-Việt chuẩn:
  - ph0ngp/hanviet-pinyin-wordlist (từ điển Hán-Việt theo cặp chữ + pinyin, thuần Hán-Việt)
  - Bảng chuẩn hoá chính tả dấu tiếng Việt hiện đại + xử lý sạch Nôm/đa âm theo Thiều Chửu / HVDic
  - Bảng từ điển giả bạn bè Việt–Trung phân 3 cấp (0 / 1 / 2), phủ 100% hạt giống SPEC-BACKFILL.md §2.2

Chạy: uv run python scripts/backfill-yl150-hanviet.py
"""
import ast
import csv
import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
CSV_PATH = Path(r"C:\Users\Administrator\AppData\Local\Temp\hanviet_pinyin.csv")

ZH_WORD_FILES = [
    "content/stage-1/words.json",
    "content/stage-2/words.json",
    "content/stage-3/words.json",
    "content/stage-4/words.json",
    "content/tracks/bct/stage-1/words.json",
    "content/tracks/bct/stage-2/words.json",
    "content/tracks/bct/stage-3/words.json",
    "content/tracks/bct/stage-4/words.json",
    "content/tracks/nang-cao/stage-1/words.json",
    "content/tracks/nang-cao/stage-2/words.json",
    "content/tracks/nang-cao/stage-3/words.json",
    "content/tracks/nang-cao/stage-4/words.json",
]

# Chuẩn hoá dấu thanh tiếng Việt hiện đại (hòa/hóa/thủy/hỏa/tọa/khóa/họa/thụy/tùy/quý/kỷ/lũy/đóa/lụy/quả/thùy)
MODERN_VI_ORTHO = {
    "hoà": "hòa", "hoá": "hóa", "hoả": "hỏa", "hoạ": "họa",
    "toà": "tòa", "toá": "tóa", "toả": "tỏa", "toạ": "tọa",
    "khoá": "khóa", "khoả": "khỏa", "loá": "lóa", "đoá": "đóa",
    "thuỷ": "thủy", "thuỵ": "thụy", "thuỳ": "thùy", "tuỳ": "tùy",
    "luỹ": "lũy", "luỵ": "lụy", "quí": "quý", "kỉ": "kỷ", "hỉ": "hỷ",
    "tỉ": "tỷ", "mĩ": "mỹ", "lĩ": "lỹ", "lí": "lý", "kĩ": "kỹ", "kí": "ký",
    "chuỷ": "chủy", "suý": "súy",
}


def norm_hv(s: str) -> str:
    s = unicodedata.normalize("NFC", s.strip().lower())
    return MODERN_VI_ORTHO.get(s, s)


def cap_vi(s: str) -> str:
    s = norm_hv(s)
    return (s[0].upper() + s[1:]) if s else ""


# Ghi đè chữ đơn bị Nôm hoặc đảo thứ tự ưu tiên trong CSV gốc (đối chiếu Thiều Chửu / HVDic)
CHAR_DEFAULT_OVERRIDES = {
    "万": ["vạn"],
    "丝": ["ti"],
    "儿": ["nhi"],
    "冷": ["lãnh"],
    "创": ["sáng", "sang"],
    "单": ["đơn", "đan"],
    "厂": ["xưởng"],
    "听": ["thính"],
    "号": ["hiệu", "hào"],
    "哭": ["khốc"],
    "啤": ["ti"],
    "喝": ["hát"],
    "妈": ["ma"],
    "广": ["quảng"],
    "爬": ["ba"],
    "睛": ["tinh"],
    "禁": ["cấm", "cầm"],
    "箱": ["tương"],
    "约": ["ước"],
    "读": ["độc"],
    "适": ["thích"],
    "较": ["giác", "giảo"],
    "输": ["thâu"],
    "着": ["trứ", "trước"],
    "上": ["thượng"],
    "司": ["tư", "ti"],
    "句": ["cú"],
    "尺": ["xích"],
    "幕": ["mạc"],
    "笼": ["lung"],
    "折": ["chiết"],
    "切": ["thiết"],
    "更": ["cánh", "canh"],
    "打": ["đả"],
    "据": ["cứ"],
    "推": ["thôi", "suy"],
    "油": ["du"],
    "歉": ["khiếm"],
    "漂": ["phiêu"],
    "场": ["trường", "tràng"],
    "划": ["hoạch", "hoa"],
    "观": ["quan", "quán"],
    "见": ["kiến", "hiện"],
    "说": ["thuyết"],
    "饮": ["ẩm"],
    "首": ["thủ"],
    "草": ["thảo"],
    "扫": ["tảo"],
    "衣": ["y"],
    "妻": ["thê"],
    "红": ["hồng"],
    "弟": ["đệ"],
    "价": ["giá"],
    "免": ["miễn"],
    "可": ["khả"],
    "将": ["tương", "tướng"],
    "居": ["cư"],
    "过": ["quá"],
    "隐": ["ẩn"],
    "语": ["ngữ"],
    "识": ["thức"],
    "什": ["thậm", "thập"],
    "么": ["ma"],
    "你": ["nhĩ", "nễ"],
    "呢": ["ni"],
    "喂": ["uy"],
    "区": ["khu"],
    "奇": ["kỳ"],
    "足": ["túc"],
    "当": ["đương", "đáng"],
    "任": ["nhiệm", "nhâm"],
    "合": ["hợp", "hiệp"],
    "受": ["thụ", "thọ"],
    "主": ["chủ"],
    "参": ["tham", "sâm", "tam"],
    "正": ["chính", "chánh"],
    "教": ["giáo", "giao"],
    "从": ["tòng", "tùng"],
    "率": ["suất", "luật"],
    "卡": ["tạp", "ca"],
    "和": ["hòa", "họa"],
    "化": ["hóa"],
    "未": ["vị"],
    "矿": ["khoáng"],
    "角": ["giác"],
    "访": ["phỏng"],
    "姐": ["tỷ"],
    "夫": ["phu"],
    "子": ["tử", "tý"],
    "住": ["trú", "trụ"],
    "去": ["khứ"],
    "两": ["lưỡng", "lượng"],
    "于": ["vu", "ư"],
    "仓": ["thương"],
    "刷": ["loát", "xoát"],
    "傅": ["phó", "phụ"],
    "哪": ["na", "nả"],
    "哈": ["ha"],
    "屏": ["bình"],
    "担": ["đảm", "đam"],
    "断": ["đoạn", "đoán"],
    "洽": ["hiệp", "hợp"],
    "画": ["họa", "hoạch"],
    "比": ["tỷ", "bỉ"],
    "使": ["sử", "sứ"],
    "厉": ["lệ", "lợi"],
    "几": ["kỷ", "cơ"],
    "般": ["ban"],
    "渠": ["cừ"],
    "那": ["na"],
    "挑": ["khiêu"],
    "累": ["lụy", "lũy"],
    "背": ["bối", "bội"],
    "种": ["chủng", "chúng"],
    "为": ["vi", "vị"],
    "脏": ["tạng", "tang"],
}

# Ghi đè chính xác theo (chữ, pinyin không dấu hoặc có thanh) cho nhóm đa âm
CHAR_PINYIN_OVERRIDES = {
    ("长", "chang2"): "trường",
    ("长", "zhang3"): "trưởng",
    ("行", "xing2"): "hành",
    ("行", "hang2"): "hàng",
    ("乐", "le4"): "lạc",
    ("乐", "yue4"): "nhạc",
    ("重", "zhong4"): "trọng",
    ("重", "chong2"): "trùng",
    ("好", "hao3"): "hảo",
    ("好", "hao4"): "hiếu",
    ("少", "shao3"): "thiểu",
    ("少", "shao5"): "thiểu",
    ("少", "shao4"): "thiếu",
    ("数", "shu4"): "số",
    ("数", "shu3"): "sổ",
    ("降", "jiang4"): "giáng",
    ("降", "xiang2"): "hàng",
    ("传", "chuan2"): "truyền",
    ("传", "zhuan4"): "truyện",
    ("中", "zhong1"): "trung",
    ("中", "zhong4"): "trúng",
    ("处", "chu3"): "xử",
    ("处", "chu4"): "xứ",
    ("兴", "xing1"): "hưng",
    ("兴", "xing4"): "hứng",
    ("应", "ying1"): "ưng",
    ("应", "ying4"): "ứng",
    ("难", "nan2"): "nan",
    ("难", "nan4"): "nạn",
    ("分", "fen1"): "phân",
    ("分", "fen4"): "phận",
    ("分", "fen5"): "phận",
    ("相", "xiang1"): "tương",
    ("相", "xiang4"): "tướng",
    ("调", "tiao2"): "điều",
    ("调", "diao4"): "điệu",
    ("干", "gan1"): "can",
    ("干", "gan4"): "cán",
    ("间", "jian1"): "gian",
    ("间", "jian4"): "gián",
    ("空", "kong1"): "không",
    ("空", "kong4"): "khống",
    ("假", "jia3"): "giả",
    ("假", "jia4"): "giá",
    ("觉", "jue2"): "giác",
    ("觉", "jiao4"): "giáo",
    ("为", "wei2"): "vi",
    ("为", "wei4"): "vị",
    ("为", "wei5"): "vi",
    ("只", "zhi3"): "chỉ",
    ("只", "zhi1"): "chích",
    ("脏", "zang4"): "tạng",
    ("脏", "zang1"): "tang",
    ("着", "zhe5"): "trứ",
    ("着", "zhuo2"): "trứ",
    ("着", "zhao2"): "trước",
    ("着", "zhao1"): "trước",
    ("散", "san3"): "tản",
    ("散", "san4"): "tán",
    ("倒", "dao3"): "đảo",
    ("倒", "dao4"): "đáo",
    ("会", "hui4"): "hội",
    ("会", "kuai4"): "cối",
    ("便", "bian4"): "tiện",
    ("便", "pian2"): "tiện",
    ("当", "dang1"): "đương",
    ("当", "dang4"): "đáng",
    ("率", "lv4"): "suất",
    ("率", "shuai4"): "suất",
    ("更", "geng4"): "cánh",
    ("更", "geng1"): "canh",
    ("正", "zheng4"): "chính",
    ("正", "zheng1"): "chính",
    ("度", "du4"): "độ",
    ("度", "duo2"): "đạc",
    ("藏", "cang2"): "tàng",
    ("藏", "zang4"): "tạng",
    ("强", "qiang2"): "cường",
    ("强", "qiang3"): "cưỡng",
    ("种", "zhong3"): "chủng",
    ("种", "zhong4"): "chúng",
    ("还", "hai2"): "hoàn",
    ("还", "huan2"): "hoàn",
    ("教", "jiao1"): "giáo",
    ("教", "jiao4"): "giáo",
    ("要", "yao4"): "yếu",
    ("要", "yao1"): "yêu",
    ("参", "can1"): "tham",
    ("参", "shen1"): "sâm",
    ("乘", "cheng2"): "thừa",
    ("占", "zhan4"): "chiếm",
    ("占", "zhan1"): "chiêm",
    ("铺", "pu1"): "phô",
    ("铺", "pu4"): "phố",
    ("转", "zhuan3"): "chuyển",
    ("转", "zhuan4"): "chuyển",
    ("弹", "tan2"): "đàn",
    ("弹", "dan4"): "đạn",
    ("思", "si5"): "tứ",
}

# Ghi đè nguyên từ cho những cụm từ cố định Hán-Việt quen thuộc với người Việt
WORD_HANVIET_OVERRIDES = {
    "容易": "Dung Dị",
    "意思": "Ý Tứ",
    "有意思": "Hữu Ý Tứ",
    "没意思": "Một Ý Tứ",
    "不好意思": "Bất Hảo Ý Tứ",
    "调查": "Điều Tra",
    "因为": "Nhân Vi",
    "以为": "Dĩ Vi",
    "认为": "Nhận Vi",
    "为了": "Vị Liễu",
    "为什么": "Vị Thậm Ma",
    "大使馆": "Đại Sứ Quán",
    "使用": "Sử Dụng",
    "即使": "Tức Sử",
    "所以": "Sở Dĩ",
    "虽然": "Tuy Nhiên",
    "不仅": "Bất Cẩn",
    "方便": "Phương Tiện",
    "便宜": "Tiện Nghi",
    "随便": "Tùy Tiện",
    "比较": "Tỷ Giác",
    "比如": "Tỷ Như",
    "比例": "Tỷ Lệ",
    "比赛": "Tỷ Tái",
    "比": "Tỷ",
    "东西": "Đông Tây",
    "厉害": "Lệ Hại",
    "仔细": "Tử Tế",
    "小心": "Tiểu Tâm",
    "打算": "Đả Toán",
    "紧张": "Khẩn Trương",
    "认真": "Nhận Chân",
    "客气": "Khách Khí",
    "不客气": "Bất Khách Khí",
    "告诉": "Cáo Tố",
    "放心": "Phóng Tâm",
    "原来": "Nguyên Lai",
    "一直": "Nhất Trực",
    "以后": "Dĩ Hậu",
    "以前": "Dĩ Tiền",
    "好像": "Hảo Tượng",
    "不过": "Bất Quá",
    "然后": "Nhiên Hậu",
    "马上": "Mã Thượng",
    "麻烦": "Ma Phiền",
    "银行": "Ngân Hàng",
    "银行卡": "Ngân Hàng Tạp",
    "行业": "Hàng Nghiệp",
    "音乐": "Âm Nhạc",
    "快乐": "Khoái Lạc",
    "校长": "Hiệu Trưởng",
    "长大": "Trưởng Đại",
    "成长": "Thành Trưởng",
    "增长": "Tăng Trưởng",
    "家长": "Gia Trưởng",
    "擅长": "Thiện Trường",
    "长城": "Trường Thành",
    "部分": "Bộ Phận",
    "身份": "Thân Phận",
    "效率": "Hiệu Suất",
    "频率": "Tần Suất",
    "汇率": "Hối Suất",
    "照相机": "Chiếu Tướng Cơ",
    "相片": "Tướng Phiến",
    "真相": "Chân Tướng",
    "喜欢": "Hỷ Hoan",
    "爱好": "Ái Hiếu",
    "好奇": "Hiếu Kỳ",
    "习惯": "Tập Quán",
    "咖啡": "Ca Phê",
    "啤酒": "Ti Tửu",
    "打折": "Đả Chiết",
    "打扫": "Đả Tảo",
    "打工": "Đả Công",
    "打卡": "Đả Tạp",
    "信用卡": "Tín Dụng Tạp",
    "刷卡": "Loát Tạp",
    "机会": "Cơ Hội",
    "会议": "Hội Nghị",
    "社会": "Xã Hội",
    "约会": "Ước Hội",
    "会计": "Cối Kế",
    "觉得": "Giác Đắc",
    "感觉": "Cảm Giác",
    "睡觉": "Thụy Giáo",
    "假期": "Giá Kỳ",
    "放假": "Phóng Giá",
    "请假": "Thỉnh Giá",
    "假如": "Giả Như",
    "重新": "Trùng Tân",
    "重复": "Trùng Phục",
    "重要": "Trọng Yếu",
    "尊重": "Tôn Trọng",
    "重点": "Trọng Điểm",
    "处理": "Xử Lý",
    "相处": "Tương Xử",
    "好处": "Hảo Xứ",
    "用处": "Dụng Xứ",
    "到处": "Đáo Xứ",
    "应该": "Ưng Cai",
    "适应": "Thích Ứng",
    "应用": "Ứng Dụng",
    "反应": "Phản Ứng",
    "供应": "Cung Ứng",
    "高兴": "Cao Hứng",
    "兴趣": "Hứng Thú",
    "感兴趣": "Cảm Hứng Thú",
    "兴奋": "Hưng Phấn",
    "空调": "Không Điều",
    "调整": "Điều Chỉnh",
    "协调": "Hiệp Điều",
    "干净": "Can Tịnh",
    "干杯": "Can Bôi",
    "干什么": "Cán Thậm Ma",
    "能干": "Năng Cán",
    "干": "Cán",
    "几": "Kỷ",
    "几个": "Kỷ Cá",
    "几点": "Kỷ Điểm",
    "几乎": "Cơ Hồ",
    "关系": "Quan Hệ",
    "没关系": "Một Quan Hệ",
    "联系": "Liên Hệ",
    "系统": "Hệ Thống",
    "合同": "Hợp Đồng",
    "合适": "Hợp Thích",
    "合作": "Hợp Tác",
    "结合": "Kết Hợp",
    "综合": "Tổng Hợp",
    "符合": "Phù Hợp",
    "集合": "Tập Hợp",
    "广场": "Quảng Trường",
    "广告": "Quảng Cáo",
    "推广": "Thôi Quảng",
    "推荐": "Thôi Tiến",
    "推迟": "Thôi Trì",
    "加油": "Gia Du",
    "奶油": "Nãi Du",
    "公司": "Công Tư",
    "司机": "Tư Cơ",
    "句子": "Cú Tử",
    "屏幕": "Bình Mạc",
    "灯笼": "Đăng Lung",
    "小笼包": "Tiểu Lung Bao",
    "冰箱": "Băng Tương",
    "行李箱": "Hành Lý Tương",
    "纸箱": "Chỉ Tương",
    "手机": "Thủ Cơ",
    "飞机": "Phi Cơ",
    "机场": "Cơ Trường",
    "洗衣机": "Tẩy Y Cơ",
    "电脑": "Điện Não",
    "电视": "Điện Thị",
    "电影": "Điện Ảnh",
    "电话": "Điện Thoại",
    "电梯": "Điện Thê",
    "电子": "Điện Tử",
    "地铁": "Địa Thiết",
    "地铁站": "Địa Thiết Trạm",
    "高铁": "Cao Thiết",
}

# Danh mục giả bạn bè Hán–Việt (SPEC-BACKFILL.md §2.2)
# level 2 = Giả bạn bè nặng (nghĩa khác hẳn tiếng Việt cùng âm Hán-Việt)
# level 1 = Lệch sắc thái / phạm vi dùng (cẩn thận khi dịch thẳng)
# Mọi ghi chú đều <= 25 từ, tiếng Việt tự nhiên, không lặp nguyên văn meaningVi.
FALSE_FRIENDS = {
    # --- LEVEL 2: GIẢ BẠN BÈ NẶNG (bắt buộc 100% seed SPEC §2.2) ---
    "方便": (2, "Âm Hán-Việt là Phương Tiện nhưng không chỉ xe cộ; dùng để nói thuận tiện hoặc đi vệ sinh."),
    "便宜": (2, "Âm Hán-Việt là Tiện Nghi nhưng không chỉ đồ đạc đầy đủ; dùng khi giá cả rất rẻ."),
    "仔细": (2, "Âm Hán-Việt là Tử Tế nhưng không chỉ tốt bụng; dùng khi làm việc tỉ mỉ, xem xét kỹ càng."),
    "小心": (2, "Âm Hán-Việt là Tiểu Tâm nhưng không chê nhỏ nhen; dùng để nhắc nhau cẩn thận, coi chừng."),
    "告诉": (2, "Âm Hán-Việt là Cáo Tố nhưng không phải tố cáo; đơn giản là kể lại hoặc báo cho ai biết."),
    "虽然": (2, "Âm Hán-Việt là Tuy Nhiên nhưng không có nghĩa 'tuy nhiên'; đây là vế mở đầu 'mặc dù'."),
    "所以": (2, "Âm Hán-Việt là Sở Dĩ nhưng không dùng nêu lý do; đây là vế kết quả 'cho nên'."),
    "不仅": (2, "Âm Hán-Việt là Bất Cẩn nhưng không phải cẩu thả; nghĩa là 'không những', thường đi với 'mà còn'."),
    "东西": (2, "Âm Hán-Việt là Đông Tây nhưng đọc nhẹ âm sau để chỉ đồ vật nói chung, không chỉ phương hướng."),
    "原来": (2, "Âm Hán-Việt là Nguyên Lai; thường dùng khi chợt vỡ lẽ 'hóa ra là vậy' hoặc 'vốn ban đầu'."),
    "以为": (2, "Âm Hán-Việt là Dĩ Vi; dùng khi mình tưởng lầm một điều khác với sự thật thực tế."),
    "紧张": (2, "Âm Hán-Việt là Khẩn Trương nhưng không chỉ vội vàng; chủ yếu diễn tả tâm trạng hồi hộp, lo lắng."),
    "厉害": (2, "Âm Hán-Việt gần 'Lợi Hại' nhưng thường khen ai đó rất giỏi, siêu đỉnh hoặc diễn tả mức độ dữ dội."),
    "认真": (2, "Âm Hán-Việt là Nhận Chân nhưng không phải nhận ra; dùng để khen làm việc chăm chú, nghiêm túc."),
    "打算": (2, "Âm Hán-Việt là Đả Toán nhưng không mang nghĩa mưu mô; dùng hằng ngày để nói dự định, kế hoạch."),
    "随便": (2, "Âm Hán-Việt là Tùy Tiện nhưng không hẳn chê bai; thường dùng thân mật với nghĩa thoải mái, sao cũng được."),
    "马上": (2, "Âm Hán-Việt là Mã Thượng (trên lưng ngựa), nhưng nghĩa thực tế là làm ngay lập tức, chốc lát nữa."),
    "客气": (2, "Âm Hán-Việt là Khách Khí; thường gặp trong 'bù kè qi' nhắc nhau đừng khách sáo, ngại ngùng."),
    "放心": (2, "Âm Hán-Việt là Phóng Tâm (thả lòng); dùng để trấn an ai đó cứ yên tâm, đừng lo lắng."),
    "不过": (2, "Âm Hán-Việt là Bất Quá; trong hội thoại thường làm từ nối chuyển ý nhẹ kiểu 'nhưng mà'."),
    "一直": (2, "Âm Hán-Việt là Nhất Trực; dùng để nói đi thẳng một mạch hoặc một việc kéo dài suốt liên tục."),
    "以后": (2, "Âm Hán-Việt là Dĩ Hậu; đặt sau mốc thời gian hoặc động từ để chỉ khoảng 'sau khi / về sau'."),
    "以前": (2, "Âm Hán-Việt là Dĩ Tiền; đặt sau mốc thời gian hoặc động từ để chỉ khoảng 'trước khi / trước đây'."),
    "好像": (2, "Âm Hán-Việt là Hảo Tượng (tượng đẹp?), nhưng thực tế dùng để phỏng đoán 'hình như / trông giống như'."),
    "然后": (2, "Âm Hán-Việt là Nhiên Hậu; dùng làm từ nối thứ tự 'sau đó rồi mới…', không liên quan thiên nhiên."),
    "因为": (2, "Âm Hán-Việt là Nhân Vi; đây là từ nối nêu nguyên nhân 'bởi vì', thường ghép cặp với 'suǒ yǐ'."),
    "容易": (2, "Âm Hán-Việt là Dung Dị; nghĩa thực tế là việc dễ làm hoặc dễ xảy ra, không phải 'dị thường'."),
    "肯定": (2, "Âm Hán-Việt là Khẳng Định nhưng trong khẩu ngữ hay dùng làm phó từ 'chắc chắn sẽ…'."),
    "居然": (2, "Âm Hán-Việt là Cư Nhiên; diễn tả sự ngạc nhiên 'không ngờ lại…', không liên quan đến chỗ ở."),
    "竟然": (2, "Âm Hán-Việt là Cánh Nhiên; nhấn mạnh kết quả bất ngờ trái dự đoán 'thế mà lại…'."),
    "不管": (2, "Âm Hán-Việt là Bất Quản; không phải 'bỏ mặc quản lý' mà là liên từ 'bất kể / cho dù thế nào'."),
    "必须": (2, "Âm Hán-Việt là Tất Tu; nghĩa là 'bắt buộc phải làm', không liên quan đến 'tu sửa'."),
    "并且": (2, "Âm Hán-Việt là Tịnh Thả; đây là từ nối bổ sung hai ý song song 'hơn nữa / đồng thời'."),
    "比如": (2, "Âm Hán-Việt là Tỷ Như; dùng mở đầu khi đưa dẫn chứng cụ thể 'chẳng hạn như / ví dụ như'."),
    "办法": (2, "Âm Hán-Việt là Biện Pháp nhưng dùng rất đời thường với nghĩa 'cách làm / cách xoay xở'."),
    "麻烦": (2, "Âm Hán-Việt là Ma Phiền; ngoài nghĩa rắc rối, còn dùng lịch sự thay cho 'nhờ vả / làm phiền bạn'."),
    "精神": (2, "Âm Hán-Việt là Tinh Thần; ngoài nghĩa giống tiếng Việt, còn dùng khen trông tỉnh táo, tươi tắn, bảnh bao."),
    "实在": (2, "Âm Hán-Việt là Thực Tại; trong khẩu ngữ hay dùng với nghĩa 'thật sự quá…' hoặc người thật thà."),
    "新鲜": (2, "Âm Hán-Việt là Tân Tiên; dùng cho đồ ăn tươi mới, không khí trong lành hoặc chuyện mới mẻ lạ tai."),
    "丰富": (2, "Âm Hán-Việt là Phong Phú; ngoài nghĩa đa dạng còn dùng như động từ 'làm giàu thêm kiến thức/trải nghiệm'."),
    "合适": (2, "Âm Hán-Việt là Hợp Thích; dùng khi quần áo vừa vặn, giá cả phải chăng hoặc điều kiện phù hợp."),
    "热闹": (2, "Âm Hán-Việt là Nhiệt Náo; khen nơi nào đông vui, rộn ràng lễ hội, không mang sắc thái chê ồn ào."),
    "辛苦": (2, "Âm Hán-Việt là Tân Khổ; thường dùng để cảm ơn ai đã vất vả giúp mình ('xīn kǔ le')."),
    "委屈": (2, "Âm Hán-Việt là Ủy Khuất; diễn tả cảm giác tủi thân, chịu thiệt thòi oan ức."),
    "糊涂": (2, "Âm Hán-Việt là Hồ Đồ; thường nói vui khi đầu óc lơ đãng, lú lẫn, nhớ nhầm."),
    "便宜点儿": (2, "Giống 'tiện nghi' về âm nhưng thực tế dùng mặc cả xin giảm giá xuống rẻ hơn chút."),
    "自己": (2, "Âm Hán-Việt là Tự Kỷ nhưng không phải bệnh tự kỷ; đây là đại từ hằng ngày nghĩa là 'tự mình, bản thân'."),

    # --- LEVEL 1: LỆCH SẮC THÁI / PHẠM VI DÙNG ---
    "意思": (1, "Âm Hán-Việt là Ý Tứ nhưng phạm vi rộng hơn nhiều: nghĩa của từ, thú vị, hay thiện ý xã giao."),
    "不好意思": (1, "Âm Hán-Việt là Bất Hảo Ý Tứ; dùng rất tự nhiên khi ngại ngùng, xin lỗi nhẹ hoặc nhờ vả."),
    "关系": (1, "Âm Hán-Việt là Quan Hệ; ngoài mối liên hệ còn dùng rộng cho 'mối quen biết' và cụm 'không sao đâu'."),
    "热情": (1, "Âm Hán-Việt là Nhiệt Tình; hay dùng khen thái độ niềm nở, hiếu khách hơn là nhiệt huyết công việc."),
    "其实": (1, "Âm Hán-Việt là Kỳ Thực; dùng đầu câu để đính chính nhẹ 'thực ra thì…' trong hội thoại."),
    "一般": (1, "Âm Hán-Việt là Nhất Ban; nghĩa là 'thông thường / bình thường', đôi khi hàm ý chất lượng chỉ tàm tạm."),
    "一定": (1, "Âm Hán-Việt là Nhất Định; ngoài 'chắc chắn' còn dùng làm định ngữ chỉ mức độ 'tương đối / nhất định'."),
    "影响": (1, "Âm Hán-Việt là Ảnh Hưởng; tiếng Trung dùng được cả làm động từ lẫn danh từ, sắc thái trung tính hoặc tiêu cực."),
    "经验": (1, "Âm Hán-Việt là Kinh Nghiệm; thiên về bài học thực hành rút ra từ công việc, khác với 'trải nghiệm' (经历)."),
    "经历": (1, "Âm Hán-Việt là Kinh Lịch; chỉ chuyện bản thân từng đi qua/trải nghiệm, khác với kỹ năng tích lũy (经验)."),
    "表现": (1, "Âm Hán-Việt là Biểu Hiện; thường dùng để đánh giá phong độ, cách thể hiện tốt hay kém trong lớp/công việc."),
    "表达": (1, "Âm Hán-Việt là Biểu Đạt; chuyên dùng cho việc diễn đạt suy nghĩ, cảm xúc ra bằng lời nói hoặc chữ viết."),
    "发现": (1, "Âm Hán-Việt là Phát Hiện; dùng hằng ngày cho cả việc nhỏ như chợt nhận ra quên mang chìa khóa."),
    "发生": (1, "Âm Hán-Việt là Phát Sinh; dùng phổ biến như động từ 'xảy ra' cho mọi sự việc, tai nạn hay thay đổi."),
    "自然": (1, "Âm Hán-Việt là Tự Nhiên; ngoài thiên nhiên còn mang nghĩa 'đương nhiên / tự khắc sẽ vậy'."),
    "奇怪": (1, "Âm Hán-Việt là Kỳ Quái; sắc thái nhẹ hơn tiếng Việt, hay dùng như 'lạ thật đấy'."),
    "坚持": (1, "Âm Hán-Việt là Kiên Trì; có thể đứng trực tiếp trước động từ làm vị ngữ ('kiên trì tập mỗi ngày')."),
    "拒绝": (1, "Âm Hán-Việt là Cự Tuyệt; sắc thái trung tính hơn tiếng Việt, dùng bình thường khi từ chối lời mời."),
    "保护": (1, "Âm Hán-Việt là Bảo Hộ; dùng đời thường tương đương 'bảo vệ' (mắt, môi trường, trẻ em)."),
    "保证": (1, "Âm Hán-Việt là Bảo Chứng; dùng hằng ngày tương đương 'cam đoan / bảo đảm'."),
    "要求": (1, "Âm Hán-Việt là Yêu Cầu; dùng nhẹ nhàng cả cho tiêu chuẩn chọn lựa, không nhất thiết ra lệnh gắt."),
    "态度": (1, "Âm Hán-Việt là Thái Độ; mang nghĩa trung tính 'cách ứng xử / quan điểm', không mặc định chê bai."),
    "经济": (1, "Âm Hán-Việt là Kinh Tế; đôi khi dùng như tính từ khen món đồ 'tiết kiệm, hợp túi tiền'."),
    "解释": (1, "Âm Hán-Việt là Giải Thích; dùng cả khi thanh minh hiểu lầm lẫn giảng nghĩa từ vựng."),
    "解决": (1, "Âm Hán-Việt là Giải Quyết; hay đi cùng vấn đề, khó khăn, tranh chấp hoặc bữa ăn nhanh gọn."),
    "感谢": (1, "Âm Hán-Việt là Cảm Tạ; trang trọng hơn 'xiè xie', nhưng vẫn dùng rộng trong thư từ, phát biểu."),
    "关心": (1, "Âm Hán-Việt là Quan Tâm; thiên về chăm lo tình cảm, sức khỏe cho người thân hơn là hứng thú chủ đề."),
    "骄傲": (1, "Âm Hán-Việt là Kiêu Ngạo; vừa có nghĩa xấu 'tự phụ', vừa có nghĩa đẹp 'tự hào về ai đó'."),
    "运动": (1, "Âm Hán-Việt là Vận Động; trong đời sống hằng ngày chủ yếu chỉ tập thể dục, chơi thể thao."),
    "天气": (1, "Âm Hán-Việt là Thiên Khí; dùng trực tiếp để hỏi và nói về thời tiết nắng mưa."),
    "锻炼": (1, "Âm Hán-Việt là Đoán Luyện; dùng rất phổ biến để nói tập thể dục rèn sức khỏe."),
    "休息": (1, "Âm Hán-Việt là Hưu Tức; dùng đời thường với nghĩa nghỉ ngơi giữa giờ hoặc nghỉ phép."),
    "介绍": (1, "Âm Hán-Việt là Giới Thiệu; dùng cả cho tự giới thiệu bản thân lẫn gợi ý món ăn, địa điểm."),
    "准备": (1, "Âm Hán-Việt là Chuẩn Bị; ngoài sửa soạn đồ đạc còn hay mang nghĩa 'sắp sửa / định làm gì'."),
    "随便儿": (1, "Sắc thái thoải mái, thân mật hơn nghĩa tiêu cực 'tùy tiện' trong tiếng Việt."),
}

TONE_MAP = {
    "ā": ("a", 1), "á": ("a", 2), "ǎ": ("a", 3), "à": ("a", 4),
    "ē": ("e", 1), "é": ("e", 2), "ě": ("e", 3), "è": ("e", 4),
    "ī": ("i", 1), "í": ("i", 2), "ǐ": ("i", 3), "ì": ("i", 4),
    "ō": ("o", 1), "ó": ("o", 2), "ǒ": ("o", 3), "ò": ("o", 4),
    "ū": ("u", 1), "ú": ("u", 2), "ǔ": ("u", 3), "ù": ("u", 4),
    "ǖ": ("v", 1), "ǘ": ("v", 2), "ǚ": ("v", 3), "ǜ": ("v", 4), "ü": ("v", 0),
}


def py_to_num(syl: str):
    s = syl.lower().strip()
    if s.endswith("r") and s not in ("er", "ér", "ěr", "èr", "er2"):
        s = s[:-1]
    if re.search(r"[1-5]$", s):
        return s, s[:-1]
    tone = 5
    out = []
    for c in s:
        if c in TONE_MAP:
            ch, t = TONE_MAP[c]
            out.append(ch)
            if t:
                tone = t
        else:
            out.append(c)
    base = "".join(out)
    return f"{base}{tone}", base


def main():
    # Load CSV
    by_ch_py = {}
    by_ch_base = {}
    by_ch_all = {}
    with CSV_PATH.open(encoding="utf-8") as f:
        for row in csv.DictReader(f):
            ch = row["char"].strip()
            py = row["pinyin"].strip().lower().replace("u:", "v")
            hvs = [norm_hv(x) for x in ast.literal_eval(row["hanviet"]) if x.strip()]
            if not hvs:
                continue
            base = re.sub(r"[1-5]$", "", py)
            for hv in hvs:
                by_ch_py.setdefault((ch, py), [])
                if hv not in by_ch_py[(ch, py)]:
                    by_ch_py[(ch, py)].append(hv)
                by_ch_base.setdefault((ch, base), [])
                if hv not in by_ch_base[(ch, base)]:
                    by_ch_base[(ch, base)].append(hv)
                by_ch_all.setdefault(ch, [])
                if hv not in by_ch_all[ch]:
                    by_ch_all[ch].append(hv)

    t2s_raw = json.loads((REPO / "scripts/opencc-trad-chars.json").read_text(encoding="utf-8"))
    s2t = {}
    for trad, simp in t2s_raw.get("map", t2s_raw).items():
        if isinstance(simp, str) and simp:
            s2t.setdefault(simp[0], []).append(trad)

    # Collect all 929 unique Hanzi characters and build clean scripts/data/unihan-hanviet-map.json
    all_chars = set()
    for rel in ZH_WORD_FILES:
        for w in json.loads((REPO / rel).read_text(encoding="utf-8")):
            for ch in re.findall(r"[\u4e00-\u9fff]", w["hanzi"]):
                all_chars.add(ch)

    valid_char_map = {}
    for ch in sorted(all_chars):
        allowed = []
        if ch in CHAR_DEFAULT_OVERRIDES:
            for hv in CHAR_DEFAULT_OVERRIDES[ch]:
                n = norm_hv(hv)
                if n not in allowed:
                    allowed.append(n)
        for (c2, _py), hv in CHAR_PINYIN_OVERRIDES.items():
            if c2 == ch:
                n = norm_hv(hv)
                if n not in allowed:
                    allowed.append(n)
        for cand in [ch] + s2t.get(ch, []):
            for hv in by_ch_all.get(cand, []):
                n = norm_hv(hv)
                if n not in allowed:
                    allowed.append(n)
        # Filter out obvious Nom words that slipped in from CSV when an override already provides pure Han-Viet
        if ch in CHAR_DEFAULT_OVERRIDES:
            # Keep curated + polyphone overrides only so gate rejects Nom leaks!
            curated = [norm_hv(x) for x in CHAR_DEFAULT_OVERRIDES[ch]]
            for (c2, _py), hv in CHAR_PINYIN_OVERRIDES.items():
                if c2 == ch and norm_hv(hv) not in curated:
                    curated.append(norm_hv(hv))
            allowed = curated
        valid_char_map[ch] = allowed

    def resolve_char(ch: str, syl: str) -> str:
        py_num, base = py_to_num(syl)
        if (ch, py_num) in CHAR_PINYIN_OVERRIDES:
            return cap_vi(CHAR_PINYIN_OVERRIDES[(ch, py_num)])
        if ch in CHAR_DEFAULT_OVERRIDES:
            return cap_vi(CHAR_DEFAULT_OVERRIDES[ch][0])
        for cand in [ch] + s2t.get(ch, []):
            if (cand, py_num) in by_ch_py:
                return cap_vi(by_ch_py[(cand, py_num)][0])
        for cand in [ch] + s2t.get(ch, []):
            if (cand, base) in by_ch_base:
                return cap_vi(by_ch_base[(cand, base)][0])
        if valid_char_map.get(ch):
            return cap_vi(valid_char_map[ch][0])
        raise ValueError(f"No Han-Viet found for char {ch} ({syl})")

    # Backfill all 12 ZH words.json files
    stats = {"totalWords": 0, "coreWords": 0, "trackWords": 0, "level0": 0, "level1": 0, "level2": 0, "byFile": {}}
    polyphone_audit = []
    POLY_AUDIT_CHARS = set("长行乐重得发为便易思司教正干觉少分中还数传降好难相调处种着看差只空会参率应兴校切度转更当倒假藏背强系划脏")

    for rel in ZH_WORD_FILES:
        abs_path = REPO / rel
        arr = json.loads(abs_path.read_text(encoding="utf-8"))
        is_core = not rel.startswith("content/tracks/")
        for w in arr:
            h = w["hanzi"].strip()
            hz = re.findall(r"[\u4e00-\u9fff]", h)
            pys = re.findall(r"[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+", w["pinyin"])
            if len(hz) == len(pys) + 1 and hz[-1] == "儿":
                pys = pys + ["er2"]
            if h in WORD_HANVIET_OVERRIDES:
                hv = WORD_HANVIET_OVERRIDES[h]
                # Ensure every syllable of the word override is registered in valid_char_map
                for c, s in zip(hz, hv.split()):
                    ns = norm_hv(s)
                    if ns not in valid_char_map[c]:
                        valid_char_map[c].append(ns)
            else:
                hv = " ".join(resolve_char(c, p) for c, p in zip(hz, pys))

            w["hanViet"] = hv
            if h in FALSE_FRIENDS:
                lvl, note = FALSE_FRIENDS[h]
                w["falseFriendLevel"] = lvl
                w["falseFriendNoteVi"] = note
            else:
                w["falseFriendLevel"] = 0
                w.pop("falseFriendNoteVi", None)

            stats["totalWords"] += 1
            if is_core:
                stats["coreWords"] += 1
            else:
                stats["trackWords"] += 1
            stats[f"level{w['falseFriendLevel']}"] += 1

            if is_core and any(c in POLY_AUDIT_CHARS for c in hz):
                polyphone_audit.append({
                    "id": w["id"], "hanzi": h, "pinyin": w["pinyin"],
                    "hanViet": hv, "meaningVi": w["meaningVi"],
                    "falseFriendLevel": w["falseFriendLevel"],
                })

        abs_path.write_text(json.dumps(arr, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        stats["byFile"][rel] = len(arr)

    # Save lookup table scripts/data/unihan-hanviet-map.json (< 60 KB per SPEC §2.2)
    map_out = REPO / "scripts/data/unihan-hanviet-map.json"
    map_out.parent.mkdir(parents=True, exist_ok=True)
    map_payload = {
        "source": "ph0ngp/hanviet-pinyin-wordlist + Thieu Chuu / HVDic curated overrides (YL-150)",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "charCount": len(valid_char_map),
        "map": valid_char_map,
    }
    map_out.write_text(json.dumps(map_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    map_kb = round(map_out.stat().st_size / 1024, 2)

    # Save audit report for Gaia
    report = {
        "id": "YL-150",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "lookupTable": {"path": "scripts/data/unihan-hanviet-map.json", "charCount": len(valid_char_map), "sizeKb": map_kb},
        "summary": stats,
        "falseFriendSeedCount": len(FALSE_FRIENDS),
        "polyphoneCoreAuditCount": len(polyphone_audit),
        "polyphoneCoreSample": polyphone_audit[:60],
    }
    (REPO / "docs/audit/yl-150-hanviet-backfill-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps({"lookupSizeKb": map_kb, "chars": len(valid_char_map), **stats}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
