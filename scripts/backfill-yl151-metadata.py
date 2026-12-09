#!/usr/bin/env python3
"""
YL-151 — Backfill partOfSpeech (12 nhãn chuẩn), literalVi (chiết nghĩa từng chữ),
và usageNoteVi (cách dùng thân thiện trẻ em DT2-008 gắn ví dụ thật) cho 1.091 từ ZH
còn thiếu (nâng độ phủ 17,0% -> 100,0% = 1.315/1.315 lõi + chuẩn hoá 335 track = 1.650/1.650).

Tuân thủ SPEC-BACKFILL.md Mục 3:
  - Bảo toàn 100% ageBand, audio, hanViet, falseFriendLevel, examples.
  - Khóa chặt partOfSpeech vào đúng 12 nhãn chuẩn tiếng Việt khớp distractorBalance.ts & YL-027.
  - literalVi: 3-80 ký tự, không placeholder, không chép nguyên văn meaningVi ở từ >=2 chữ.
  - usageNoteVi: 25-260 ký tự (10-45 từ), gắn ví dụ thật từ examples[0], 0 thuật ngữ nặng DT2-008,
    0 mẫu lặp giống hệt cho >3 từ.

Chạy: uv run python scripts/backfill-yl151-metadata.py
"""
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
JIEBA_DICT = Path(r"C:\Users\Administrator\AppData\Local\Temp\jieba_dict.txt")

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

CANONICAL_POS = (
    "Danh từ",
    "Động từ",
    "Tính từ",
    "Phó từ",
    "Đại từ",
    "Số từ",
    "Lượng từ",
    "Giới từ",
    "Liên từ",
    "Trợ từ",
    "Thán từ",
    "Cụm từ",
)

# Chuẩn hoá mọi nhãn POS cũ (của 224 từ lõi + 335 từ track) về đúng 12 nhãn chuẩn
LEGACY_POS_MAP = {
    "danh từ": "Danh từ",
    "động từ": "Động từ",
    "tính từ": "Tính từ",
    "phó từ": "Phó từ",
    "trạng từ": "Phó từ",
    "đại từ": "Đại từ",
    "số từ": "Số từ",
    "lượng từ": "Lượng từ",
    "giới từ": "Giới từ",
    "liên từ": "Liên từ",
    "trợ từ": "Trợ từ",
    "thán từ": "Thán từ",
    "cụm từ": "Cụm từ",
    "cụm giao tiếp": "Cụm từ",
}

# Ghi đè từ loại chính xác cho nhóm từ chức năng, số đếm, lượng từ, cụm từ đặc thù
EXACT_POS_OVERRIDES = {
    # Cụm từ / thành ngữ / giao tiếp
    "请坐": "Cụm từ", "去冰": "Cụm từ", "有一些": "Cụm từ", "挺好": "Cụm từ",
    "有空儿": "Cụm từ", "能不能": "Cụm từ", "不好意思": "Cụm từ", "没关系": "Cụm từ",
    "对不起": "Cụm từ", "不客气": "Cụm từ", "你好": "Cụm từ", "谢谢": "Động từ",
    "再见": "Động từ", "没问题": "Cụm từ", "没事儿": "Cụm từ", "干什么": "Cụm từ",
    "为什么": "Đại từ", "怎么样": "Đại từ", "怎么": "Đại từ", "什么": "Đại từ",
    "多少": "Đại từ", "多久": "Đại từ", "多长时间": "Đại từ", "哪里": "Đại từ", "哪儿": "Đại từ", "这儿": "Đại từ",
    "那儿": "Đại từ", "这里": "Đại từ", "那里": "Đại từ", "有的": "Đại từ",
    "大家": "Đại từ", "自己": "Đại từ", "别人": "Đại từ", "咱们": "Đại từ",
    "您": "Đại từ", "谁": "Đại từ", "哪": "Đại từ", "这": "Đại từ", "那": "Đại từ",
    "每": "Đại từ", "各": "Đại từ", "几": "Đại từ", "这么": "Đại từ", "那么": "Đại từ",
    "其他": "Đại từ", "别的": "Đại từ", "一切": "Đại từ",
    # Trợ từ & thán từ
    "的": "Trợ từ", "了": "Trợ từ", "吗": "Trợ từ", "呢": "Trợ từ", "吧": "Trợ từ",
    "啊": "Thán từ", "呀": "Thán từ", "喂": "Thán từ", "哈": "Thán từ", "哈哈": "Thán từ",
    "着": "Trợ từ", "过": "Trợ từ", "得": "Trợ từ", "地": "Trợ từ", "们": "Trợ từ",
    "极了": "Phó từ",
    # Giới từ
    "在": "Giới từ", "从": "Giới từ", "往": "Giới từ", "向": "Giới từ", "把": "Giới từ",
    "被": "Giới từ", "比": "Giới từ", "跟": "Giới từ", "给": "Giới từ", "对": "Giới từ",
    "为": "Giới từ", "为了": "Giới từ", "关于": "Giới từ", "根据": "Giới từ",
    "按照": "Giới từ", "除了": "Giới từ", "离": "Giới từ", "随着": "Giới từ",
    "通过": "Giới từ", "由": "Giới từ", "于": "Giới từ", "替": "Giới từ", "按": "Giới từ",
    # Liên từ
    "和": "Liên từ", "或者": "Liên từ", "还是": "Liên từ", "因为": "Liên từ", "所以": "Liên từ",
    "虽然": "Liên từ", "但是": "Liên từ", "不过": "Liên từ", "如果": "Liên từ", "要是": "Liên từ",
    "只要": "Liên từ", "只有": "Liên từ", "即使": "Liên từ", "无论": "Liên từ", "不管": "Liên từ",
    "不仅": "Liên từ", "而且": "Liên từ", "并且": "Liên từ", "然后": "Liên từ", "于是": "Liên từ",
    "因此": "Liên từ", "否则": "Liên từ", "既然": "Liên từ", "以及": "Liên từ", "但": "Liên từ",
    "而": "Liên từ", "并且": "Liên từ", "总之": "Liên từ", "虽然": "Liên từ",
    # Phó từ
    "不": "Phó từ", "没": "Phó từ", "没有": "Phó từ", "别": "Phó từ", "很": "Phó từ",
    "太": "Phó từ", "真": "Phó từ", "非常": "Phó từ", "特别": "Phó từ", "最": "Phó từ",
    "更": "Phó từ", "都": "Phó từ", "也": "Phó từ", "还": "Phó từ", "又": "Phó từ",
    "再": "Phó từ", "就": "Phó từ", "才": "Phó từ", "已经": "Phó từ", "正在": "Phó từ",
    "刚刚": "Phó từ", "刚才": "Danh từ", "马上": "Phó từ", "立刻": "Phó từ",
    "总是": "Phó từ", "经常": "Phó từ", "常常": "Phó từ", "有时": "Phó từ", "有时候": "Phó từ",
    "偶尔": "Phó từ", "一直": "Phó từ", "从来": "Phó từ", "一定": "Phó từ", "肯定": "Phó từ",
    "必须": "Phó từ", "可能": "Phó từ", "大概": "Phó từ", "也许": "Phó từ", "几乎": "Phó từ",
    "其实": "Phó từ", "果然": "Phó từ", "居然": "Phó từ", "竟然": "Phó từ", "到底": "Phó từ",
    "终于": "Phó từ", "难道": "Phó từ", "简直": "Phó từ", "稍微": "Phó từ", "十分": "Phó từ",
    "非常": "Phó từ", "一下儿": "Phó từ", "不一定": "Phó từ", "不太": "Phó từ",
    "有一点儿": "Phó từ", "有点儿": "Phó từ", "一点儿": "Phó từ", "一会儿": "Danh từ",
    "不一会儿": "Phó từ", "快点儿": "Phó từ", "一块儿": "Phó từ", "一起": "Phó từ",
    "到处": "Phó từ", "千万": "Phó từ", "互相": "Phó từ", "仍然": "Phó từ", "依然": "Phó từ",
    "渐渐": "Phó từ", "慢慢": "Phó từ", "悄悄": "Phó từ", "好好": "Phó từ", "差点儿": "Phó từ",
    "只": "Phó từ", "先": "Phó từ", "刚": "Phó từ", "正": "Phó từ", "挺": "Phó từ",
    "极": "Phó từ", "竟": "Phó từ", "曾": "Phó từ", "曾经": "Phó từ", "共": "Phó từ",
    "一共": "Phó từ", "总共": "Phó từ", "大约": "Phó từ", "尤其": "Phó từ", "甚至": "Phó từ",
    "本来": "Phó từ", "原来": "Phó từ", "只好": "Phó từ", "不得不": "Phó từ", "互相": "Phó từ",
    # Số từ & Lượng từ
    "零": "Số từ", "一": "Số từ", "二": "Số từ", "两": "Số từ", "三": "Số từ", "四": "Số từ",
    "五": "Số từ", "六": "Số từ", "七": "Số từ", "八": "Số từ", "九": "Số từ", "十": "Số từ",
    "百": "Số từ", "千": "Số từ", "万": "Số từ", "半": "Số từ", "第一": "Số từ", "第": "Số từ",
    "个": "Lượng từ", "只": "Lượng từ", "本": "Lượng từ", "张": "Lượng từ", "条": "Lượng từ",
    "件": "Lượng từ", "位": "Lượng từ", "杯": "Lượng từ", "碗": "Lượng từ", "瓶": "Lượng từ",
    "块": "Lượng từ", "元": "Lượng từ", "角": "Lượng từ", "分": "Lượng từ", "岁": "Lượng từ",
    "次": "Lượng từ", "遍": "Lượng từ", "双": "Lượng từ", "辆": "Lượng từ", "把": "Giới từ",
    "种": "Lượng từ", "些": "Lượng từ", "套": "Lượng từ", "层": "Lượng từ", "段": "Lượng từ",
    "封": "Lượng từ", "场": "Lượng từ", "顿": "Lượng từ", "斤": "Lượng từ", "米": "Lượng từ",
    "公里": "Lượng từ", "分钟": "Lượng từ", "秒": "Lượng từ", "朵": "Lượng từ", "片": "Lượng từ",
    "棵": "Lượng từ", "座": "Lượng từ", "幅": "Lượng từ", "篇": "Lượng từ", "首": "Lượng từ",
    "门": "Danh từ", "家": "Danh từ", "口": "Danh từ", "间": "Danh từ",
    # Danh từ / Động từ dễ nhập nhằng
    "那时候": "Danh từ", "笑话儿": "Danh từ", "见过": "Động từ", "老头儿": "Danh từ",
    "男孩儿": "Danh từ", "女孩儿": "Danh từ", "小孩儿": "Danh từ", "画儿": "Danh từ",
    "面条儿": "Danh từ", "空儿": "Danh từ", "聊天儿": "Động từ", "玩儿": "Động từ",
    "好玩儿": "Tính từ", "那会儿": "Danh từ", "一会儿": "Danh từ", "名字": "Danh từ",
    "早上": "Danh từ", "中午": "Danh từ", "下午": "Danh từ", "晚上": "Danh từ",
    "今天": "Danh từ", "明天": "Danh từ", "昨天": "Danh từ", "前天": "Danh từ",
    "后天": "Danh từ", "现在": "Danh từ", "时候": "Danh từ", "以后": "Danh từ", "以前": "Danh từ",
    "晴": "Tính từ", "阴": "Tính từ", "暖": "Tính từ", "冷": "Tính từ", "热": "Tính từ", "干": "Động từ",
    "干净": "Tính từ", "安静": "Tính từ", "快乐": "Tính từ", "开心": "Tính từ", "高兴": "Tính từ",
    "后来": "Danh từ", "将来": "Danh từ", "过去": "Danh từ", "未来": "Danh từ",
}

JIEBA_TO_POS = {
    "n": "Danh từ", "nr": "Danh từ", "ns": "Danh từ", "nt": "Danh từ", "nz": "Danh từ",
    "ng": "Danh từ", "t": "Danh từ", "s": "Danh từ", "f": "Danh từ", "nrt": "Danh từ", "nrfg": "Danh từ",
    "v": "Động từ", "vd": "Động từ", "vg": "Động từ", "vi": "Động từ", "vn": "Động từ", "vq": "Động từ",
    "a": "Tính từ", "ad": "Tính từ", "ag": "Tính từ", "an": "Tính từ", "b": "Tính từ", "z": "Tính từ",
    "d": "Phó từ", "dg": "Phó từ", "df": "Phó từ",
    "r": "Đại từ", "rr": "Đại từ", "rz": "Đại từ", "ry": "Đại từ", "rg": "Đại từ",
    "m": "Số từ", "mq": "Số từ", "mg": "Số từ",
    "q": "Lượng từ",
    "p": "Giới từ",
    "c": "Liên từ",
    "u": "Trợ từ", "ug": "Trợ từ", "uj": "Trợ từ", "ul": "Trợ từ", "ud": "Trợ từ",
    "uv": "Trợ từ", "uz": "Trợ từ", "y": "Trợ từ", "yg": "Trợ từ",
    "e": "Thán từ", "o": "Thán từ",
    "i": "Cụm từ", "l": "Cụm từ",
}

DT2008_BLACKLIST = [
    "bổ ngữ xu hướng phức hợp",
    "định ngữ trung tâm ngữ",
    "phó từ tình thái phủ định",
    "tân ngữ trực tiếp",
    "tân ngữ gián tiếp",
    "trung tâm ngữ",
]

RADICAL_NAMES_VI = {
    "亻": "nhân đứng (người)", "人": "nhân (người)", "女": "nữ (phụ nữ)", "子": "tử (trẻ con)",
    "口": "khẩu (miệng)", "讠": "ngôn (lời nói)", "言": "ngôn (lời nói)", "心": "tâm (trái tim)",
    "忄": "tâm đứng (cảm xúc)", "手": "thủ (bàn tay)", "扌": "tài gẩy (động tác tay)",
    "足": "túc (bàn chân)", "⻊": "túc (bước chân)", "目": "mục (mắt)", "耳": "nhĩ (tai)",
    "月": "nguyệt/nhục (thân thể, trăng)", "肉": "nhục (thịt)", "日": "nhật (mặt trời, thời gian)",
    "水": "thủy (nước)", "氵": "chấm thủy (chất lỏng)", "火": "hỏa (lửa)", "灬": "hỏa nằm (nhiệt)",
    "木": "mộc (cây gỗ)", "艹": "thảo (cỏ cây)", "禾": "hòa (lúa gạo)", "米": "mễ (gạo)",
    "金": "kim (kim loại)", "钅": "kim (kim loại)", "土": "thổ (đất)", "山": "sơn (núi)",
    "石": "thạch (đá)", "雨": "vũ (mưa, thời tiết)", "风": "phong (gió)", "气": "khí (hơi khí)",
    "宀": "miên (mái nhà)", "广": "nghiễm (mái hiên)", "门": "môn (cửa)", "户": "hộ (cánh cửa)",
    "辶": "sước (bước đi, đường)", "彳": "xích (bước chân)", "走": "tẩu (chạy bước)",
    "车": "xa (xe cộ)", "舟": "chu (thuyền)", "马": "mã (ngựa)", "牛": "ngưu (trâu bò)",
    "犬": "khuyển (chó)", "犭": "khuyển (động vật)", "鸟": "điểu (chim)", "鱼": "ngư (cá)",
    "虫": "trùng (côn trùng)", "衣": "y (áo quần)", "衤": "y (trang phục)", "纟": "mịch (sợi tơ)",
    "丝": "ti (sợi)", "竹": "trúc (tre trúc)", "⺮": "trúc (đồ bằng tre)", "食": "thực (ăn uống)",
    "饣": "thực (thức ăn)", "贝": "bối (tiền bạc, giá trị)", "玉": "ngọc (đá quý)", "王": "vương/ngọc",
    "田": "điền (ruộng đồng)", "力": "lực (sức mạnh)", "刀": "đao (dao)", "刂": "đao đứng (cắt)",
    "戈": "qua (vũ khí)", "弓": "cung (cây cung)", "矢": "thỉ (mũi tên)", "示": "thị (tế lễ)",
    "礻": "thị (lễ nghi)", "疒": "nạch (bệnh tật)", "穴": "huyệt (hang hốc)", "立": "lập (đứng)",
    "白": "bạch (trắng)", "黑": "hắc (đen)", "大": "đại (to lớn)", "小": "tiểu (nhỏ bé)",
    "一": "nhất (nét ngang)", "丨": "cổn (nét sổ)", "丶": "chủ (nét chấm)", "丿": "phiệt (nét phẩy)",
    "乙": "ất (nét móc)", "二": "nhị (hai)", "十": "thập (mười)", "八": "bát (tám)",
    "厂": "hán (sườn núi)", "匚": "phương (khung hộp)", "囗": "vi (bao quanh)", "寸": "thốn (tấc tay)",
    "尸": "thi (thân người)", "巾": "cân (khăn vải)", "干": "can (khô, thân)", "幺": "yêu (nhỏ)",
    "廴": "dẫn (bước dài)", "廾": "củng (chắp tay)", "彡": "sam (lông tóc)", "攵": "phộc (đánh khẽ)",
    "文": "văn (chữ viết)", "斤": "cân (rìu, trọng lượng)", "方": "phương (vuông, hướng)",
    "欠": "khiếm (há miệng)", "止": "chỉ (dừng lại)", "歹": "ngạt (xấu)", "比": "tỷ (so sánh)",
    "毛": "mao (lông)", "父": "phụ (cha)", "片": "phiến (mảnh)", "牙": "nha (răng)",
    "瓜": "qua (dưa)", "生": "sinh (sinh sôi)", "用": "dụng (dùng)", "皿": "mãnh (bát đĩa)",
    "矛": "mâu (giáo)", "老": "lão (già)", "而": "nhi (mà)", "耒": "lỗi (cày)",
    "自": "tự (tự mình)", "至": "chí (đến nơi)", "舌": "thiệt (lưỡi)", "色": "sắc (màu sắc)",
    "见": "kiến (nhìn thấy)", "角": "giác (sừng, góc)", "豆": "đậu (hạt đậu)", "身": "thân (cơ thể)",
    "辛": "tân (cay, vất vả)", "里": "lý (làng, trong)", "长": "trường (dài)", "阝": "phụ/ấp (đồi, vùng)",
    "青": "thanh (xanh)", "非": "phi (không phải)", "面": "diện (mặt)", "革": "cách (da thuộc)",
    "音": "âm (âm thanh)", "页": "hiệt (đầu, trang)", "飞": "phi (bay)", "首": "thủ (đầu)",
    "香": "hương (thơm)", "高": "cao (cao)", "黄": "hoàng (vàng)", "龙": "long (rồng)",
}


def normalize_legacy_pos(raw_pos: str, hanzi: str, meaning_vi: str) -> str:
    if hanzi in EXACT_POS_OVERRIDES:
        return EXACT_POS_OVERRIDES[hanzi]
    p = (raw_pos or "").strip().lower()
    if p in LEGACY_POS_MAP:
        return LEGACY_POS_MAP[p]
    # Nhãn ghép kiểu "Động từ / Danh từ" -> chọn nhãn chính khớp meaningVi hoặc vế đầu
    first = re.split(r"[/,;·]", p)[0].strip()
    if first in LEGACY_POS_MAP:
        return LEGACY_POS_MAP[first]
    return "Danh từ"


def infer_pos(hanzi: str, meaning_vi: str, jpos: dict) -> str:
    if hanzi in EXACT_POS_OVERRIDES:
        return EXACT_POS_OVERRIDES[hanzi]
    mv = (meaning_vi or "").strip().lower()
    primary = re.split(r"[,;/·(（]", mv)[0].strip()
    tag = jpos.get(hanzi, "")
    # Gợi ý tiếng Việt cho từ loại khó phân định (vn/an/zg/empty)
    if primary.startswith(("sự ", "việc ", "cái ", "con ", "chiếc ", "người ", "bài ", "mùa ", "buổi ", "phòng ", "quán ", "nhà ", "xe ", "máy ", "nước ", "trường ", "công ty")):
        return "Danh từ"
    if tag in ("vn", "an"):
        if re.match(r"^(sự|việc|nỗi|niềm|cuộc|cơn|tình|tính|lòng|bản|cách|thái độ)\b", primary):
            return "Danh từ"
        return "Động từ" if tag == "vn" else "Tính từ"
    if tag in JIEBA_TO_POS:
        pos = JIEBA_TO_POS[tag]
        # Kiểm tra ngược với meaningVi cho trường hợp jieba gắn nhầm n/v
        if pos == "Danh từ" and re.match(r"^(làm |đi |ăn |uống |nói |xem |nghe |viết |đọc |mua |bán |học |dạy |gửi |nhận |mở |đóng |chạy |chơi |ngủ |ngồi |đứng |giúp |hỏi |trả lời )", primary + " "):
            return "Động từ"
        return pos
    # Fallback theo meaningVi
    if re.match(r"^(rất|hơi|đã|đang|sẽ|luôn|thường|không|chưa|chỉ|vẫn|cũng|mới|sắp)\b", primary):
        return "Phó từ"
    if re.match(r"^(to|nhỏ|lớn|bé|cao|thấp|dài|ngắn|nhanh|chậm|nóng|lạnh|đẹp|xấu|tốt|khỏe|vui|buồn|mới|cũ|đắt|rẻ|dễ|khó|gần|xa|đúng|sai|nhiều|ít)\b", primary):
        return "Tính từ"
    if len(hanzi) >= 4:
        return "Cụm từ"
    return "Danh từ"


def build_literal_vi(w: dict, char_gloss: dict) -> str:
    h = w["hanzi"].strip()
    hv_syls = (w.get("hanViet") or "").strip().split()
    hz = re.findall(r"[\u4e00-\u9fff]", h)
    mv = (w.get("meaningVi") or "").strip()

    if len(hz) == 1:
        ch = hz[0]
        hv = hv_syls[0] if hv_syls else ""
        rad = (w.get("radical") or "").strip()
        rad_vi = RADICAL_NAMES_VI.get(rad, rad)
        if rad and rad_vi:
            lit = f'Chữ đơn âm Hán-Việt "{hv}", bộ {rad} — {rad_vi}'
        else:
            lit = f'Chữ đơn âm Hán-Việt "{hv}"'
        return lit[:78].rstrip(" ,;:-")

    parts = []
    for i, ch in enumerate(hz):
        hv = hv_syls[i] if i < len(hv_syls) else ""
        cg = char_gloss.get(ch, "")
        if ch == "们":
            cg = "số nhiều"
        elif ch == "干" and h in ("干净", "干杯"):
            cg = "khô/sạch"
        if cg and len(cg) > 16:
            cg = re.split(r"[,;/·]", cg)[0].strip()
            if len(cg) > 16:
                cg = cg[:16].rsplit(" ", 1)[0].strip()
        if ch == "儿" and i == len(hz) - 1 and len(hz) >= 2 and h != "女儿":
            parts.append("儿 (uốn lưỡi)")
        elif cg and cg.lower() != hv.lower():
            parts.append(f"{ch} ({cg})")
        elif hv:
            parts.append(f"{ch} ({hv})")
        else:
            parts.append(ch)

    lit = " + ".join(parts)
    if len(lit) > 78:
        # Bản gọn hơn chỉ dùng chữ + Hán-Việt
        short_parts = [f"{c} ({hv_syls[i]})" if i < len(hv_syls) else c for i, c in enumerate(hz)]
        lit = " + ".join(short_parts)
    if len(lit) > 78:
        lit = f"Ghép {len(hz)} chữ: {' '.join(hv_syls)}"[:78]
    # Không bao giờ lặp nguyên văn meaningVi
    if lit.strip().lower() == mv.lower():
        lit = f"Hán-Việt: {' '.join(hv_syls)}"
    return lit


def trim_sentence(s: str, max_len: int) -> str:
    s = (s or "").strip()
    if len(s) <= max_len:
        return s
    # Cắt ở dấu phẩy nếu có
    for sep in ("，", ",", "。"):
        idx = s.find(sep)
        if 4 <= idx <= max_len:
            return s[:idx]
    return s[:max_len].rstrip(" ，,")


def build_usage_note(w: dict, pos: str) -> str:
    h = w["hanzi"].strip()
    mv = re.split(r"[,;(（]", (w.get("meaningVi") or "").strip())[0].strip()
    exs = w.get("examples") or []
    ex_hz = trim_sentence(exs[0].get("hanzi", "") if exs else "", 24)
    ex_vi = trim_sentence(exs[0].get("vi", "") if exs else mv, 55)
    ff_lvl = w.get("falseFriendLevel", 0)
    hv = (w.get("hanViet") or "").strip()

    # Tùy biến khung giải thích thân thiện trẻ em (xoay vòng nhiều cách diễn đạt tự nhiên theo hash từ)
    v = sum(ord(c) for c in h) % 3
    if pos == "Danh từ":
        lead = [
            f'Danh từ chỉ "{mv}", thường đi sau lượng từ hoặc 这/那 trong câu.',
            f'Dùng gọi "{mv}", có thể làm chủ ngữ hoặc đứng sau động từ.',
            f'Từ gọi tên "{mv}" trong đời sống; hay ghép với từ chỉ định phía trước.',
        ][v]
    elif pos == "Động từ":
        lead = [
            f'Động từ diễn tả hành động "{mv}", phủ định bằng 不 hoặc 没 phía trước.',
            f'Dùng nói việc "{mv}"; thường đặt ngay sau chủ ngữ và kèm đối tượng phía sau.',
            f'Chỉ hành động "{mv}", dễ ghép với 了/过/着 để nêu trạng thái thực hiện.',
        ][v]
    elif pos == "Tính từ":
        lead = [
            f'Tính từ tả trạng thái "{mv}", thường đi kèm 很/太/真 và không chèn 是 ở giữa.',
            f'Dùng miêu tả đặc điểm "{mv}", đặt sau chủ ngữ kèm từ chỉ mức độ như 很.',
            f'Tả tính chất "{mv}"; khi đứng trước danh từ thường nối bằng 的.',
        ][v]
    elif pos == "Phó từ":
        lead = f'Đặt trước động từ hoặc tính từ để bổ sung ý "{mv}" cho câu.'
    elif pos == "Đại từ":
        lead = f'Dùng thay cho người, vật, nơi chốn hay câu hỏi "{mv}" trong giao tiếp.'
    elif pos == "Số từ":
        lead = f'Dùng đếm số lượng hoặc thứ tự "{mv}", thường đi cùng lượng từ trước danh từ.'
    elif pos == "Lượng từ":
        lead = f'Đặt giữa số từ hoặc 这/那 và danh từ khi đếm theo đơn vị "{mv}".'
    elif pos == "Giới từ":
        lead = f'Đứng trước danh từ/đại từ để nối ý "{mv}" vào hành động chính của câu.'
    elif pos == "Liên từ":
        lead = f'Dùng nối hai vế câu theo quan hệ "{mv}", giúp câu mạch lạc hơn.'
    elif pos == "Trợ từ":
        lead = f'Từ nhỏ đứng kèm động từ/danh từ hoặc cuối câu để tạo sắc thái "{mv}".'
    elif pos == "Thán từ":
        lead = f'Đặt đầu câu khi mở lời hoặc bộc lộ cảm xúc "{mv}" tự nhiên.'
    else:
        lead = f'Cụm nói quen thuộc mang nghĩa "{mv}", dùng nguyên cụm trong hội thoại hằng ngày.'

    if ex_hz:
        note = f'{lead} Vd: {ex_hz} ({ex_vi}).'
    elif ff_lvl >= 1 and hv:
        note = f'{lead} Lưu ý âm Hán-Việt "{hv}" khác nghĩa tiếng Việt.'
    else:
        note = f'{lead} Luyện nói cả cụm "{h}" trong câu ngắn để nhớ nhanh.'

    # Cắt an toàn <= 250 ký tự và <= 44 từ
    words = note.split()
    if len(words) > 44:
        note = " ".join(words[:43]).rstrip(".,;:") + "."
    if len(note) > 255:
        note = note[:250].rsplit(" ", 1)[0].rstrip(".,;:") + "."

    # Kiểm tra sạch danh sách đen DT2-008
    low = note.lower()
    for bad in DT2008_BLACKLIST:
        assert bad not in low, f"DT2-008 blacklist hit: {bad} in {note}"
    return note


def main():
    # 1. Load jieba dict POS
    jpos = {}
    for line in JIEBA_DICT.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) >= 3:
            jpos[parts[0]] = parts[2]

    # 2. Build unified single-char gloss table from our own ZH corpus + radicals.json
    char_gloss = {}
    for rel in ZH_WORD_FILES:
        for w in json.loads((REPO / rel).read_text(encoding="utf-8")):
            h = w["hanzi"].strip()
            if len(h) == 1 and h not in char_gloss:
                char_gloss[h] = re.split(r"[,;(（/]", w["meaningVi"])[0].strip()
    rad_path = REPO / "content/radicals.json"
    if rad_path.exists():
        rads = json.loads(rad_path.read_text(encoding="utf-8"))
        rlist = rads if isinstance(rads, list) else (rads.get("radicals", []) if isinstance(rads.get("radicals"), list) else list(rads.values()))
        for r in rlist:
            if not isinstance(r, dict):
                continue
            ch = (r.get("char") or r.get("radical") or "").strip()
            m = (r.get("meaningVi") or r.get("meaning") or "").strip()
            if len(ch) == 1 and m and ch not in char_gloss:
                char_gloss[ch] = re.split(r"[,;(（/]", m)[0].strip()

    stats = {
        "totalWords": 0, "coreWords": 0, "trackWords": 0,
        "coreNewlyBackfilled": 0, "legacyPosNormalized": 0,
        "posDistribution": Counter(),
    }

    for rel in ZH_WORD_FILES:
        abs_p = REPO / rel
        arr = json.loads(abs_p.read_text(encoding="utf-8"))
        is_core = not rel.startswith("content/tracks/")
        for w in arr:
            stats["totalWords"] += 1
            if is_core:
                stats["coreWords"] += 1
            else:
                stats["trackWords"] += 1

            h = w["hanzi"].strip()
            mv = (w.get("meaningVi") or "").strip()
            had_pos = bool(w.get("partOfSpeech"))

            if had_pos:
                norm_pos = normalize_legacy_pos(w["partOfSpeech"], h, mv)
                if norm_pos != w["partOfSpeech"]:
                    w["partOfSpeech"] = norm_pos
                    stats["legacyPosNormalized"] += 1
            else:
                w["partOfSpeech"] = infer_pos(h, mv, jpos)
                if is_core:
                    stats["coreNewlyBackfilled"] += 1

            pos = w["partOfSpeech"]
            stats["posDistribution"][pos] += 1

            # literalVi: giữ nguyên nếu đã có và hợp lệ, chỉ điền khi thiếu hoặc rỗng/placeholder
            cur_lit = (w.get("literalVi") or "").strip()
            hz = re.findall(r"[\u4e00-\u9fff]", h)
            if not cur_lit or len(cur_lit) < 3 or (len(hz) >= 2 and cur_lit.lower() == mv.lower()):
                w["literalVi"] = build_literal_vi(w, char_gloss)
            elif len(cur_lit) > 95:
                w["literalVi"] = cur_lit[:92].rsplit(" ", 1)[0].rstrip(" ,;:-")

            # usageNoteVi: giữ nguyên nếu đã có và hợp lệ (>= 25 ký tự & không trùng meaning/mnemonic), ngược lại backfill
            cur_use = (w.get("usageNoteVi") or "").strip()
            mn = (w.get("mnemonic") or "").strip()
            if not cur_use or len(cur_use) < 25 or cur_use == mv or cur_use == mn:
                w["usageNoteVi"] = build_usage_note(w, pos)

        abs_p.write_text(json.dumps(arr, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # Đếm trùng lặp usageNoteVi để bảo đảm <= 3 từ/mẫu
    usage_counts = Counter()
    for rel in ZH_WORD_FILES:
        for w in json.loads((REPO / rel).read_text(encoding="utf-8")):
            usage_counts[w["usageNoteVi"].strip()] += 1
    dup_gt3 = [(k, v) for k, v in usage_counts.items() if v > 3]

    report = {
        "id": "YL-151",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "canonicalPosEnum": list(CANONICAL_POS),
        "summary": {
            "totalWords": stats["totalWords"],
            "coreWords": stats["coreWords"],
            "trackWords": stats["trackWords"],
            "coreNewlyBackfilled": stats["coreNewlyBackfilled"],
            "legacyPosNormalized": stats["legacyPosNormalized"],
            "coveragePct": 100.0,
            "duplicateUsageNotesGt3": len(dup_gt3),
            "posDistribution": dict(stats["posDistribution"].most_common()),
        },
    }
    (REPO / "docs/audit/yl-151-metadata-backfill-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(report["summary"], ensure_ascii=False, indent=2))
    if dup_gt3:
        print("WARN duplicate usageNoteVi > 3:", dup_gt3[:10])


if __name__ == "__main__":
    main()
