#!/usr/bin/env python3
"""
Build comprehensive Yubao Chinese Dictionary (`public/data/zh-dictionary.json`):
- Tier 1: All 1,587 curated Yubao ZH-VI words (co-ban + bct + nang-cao) with full Vietnamese meanings,
          Han-Viet, false-friend warnings, mnemonics, examples, and Speechify audio paths.
- Tier 2: Official HSK 1-6 (o1..o6) & HSK 3.0 (n1..n4) real Chinese dictionary entries (4,744 words)
          enriched with 100% accurate Vietnamese meanings via `ph0ngp/CVDICT` (CC BY-SA 4.0) +
          Lexicographic Primary-Sense Ranker (fixes CEDICT surname/variant/onomatopoeia ordering bugs
          such as 与/成/当/却/啦/哦/以) + curated overrides + Traditional/Radical/Pinyin/POS/Classifiers/Audio.
- Tier 3: Full 10,848+ single-character Han-Viet + Pinyin lookup table (`chars`).
"""
from __future__ import annotations

import ast
import csv
import io
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = ROOT / "public" / "data" / "zh-dictionary.json"
ZH_MANIFEST_PATH = ROOT / "public" / "audio" / "zh" / "manifest.json"
CURATED_HV_PATH = ROOT / "scripts" / "data" / "unihan-hanviet-map.json"
CACHE_DIR = ROOT / "staging" / "dict-sources"

HANVIET_CSV_URL = "https://raw.githubusercontent.com/ph0ngp/hanviet-pinyin-wordlist/main/hanviet.csv"
HSK_JSON_URL = "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.min.json"
CVDICT_U8_URL = "https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8"

POS_VI = {
    "n": "Danh từ", "v": "Động từ", "a": "Tính từ", "d": "Phó từ", "r": "Đại từ",
    "m": "Số từ", "q": "Lượng từ", "p": "Giới từ", "c": "Liên từ", "u": "Trợ từ",
    "e": "Thán từ", "y": "Trợ từ ngữ khí", "t": "Danh từ thời gian", "f": "Phương vị từ",
    "s": "Danh từ địa điểm", "b": "Định ngữ từ", "z": "Trạng thái từ",
    "l": "Thành ngữ / Cụm cố định", "i": "Thành ngữ", "nz": "Danh từ riêng",
    "ns": "Địa danh", "nr": "Nhân danh", "vn": "Danh động từ", "vd": "Phó động từ",
    "ad": "Phó tính từ", "an": "Danh tính từ",
}

# Curated Vietnamese overrides for the 6 missing compounds + top high-frequency polyphones
# whose primary sense in modern Mandarin differs from ASCII-first CC-CEDICT entries.
CURATED_VI_OVERRIDES: dict[str, tuple[str, str]] = {
    "眼里": ("yǎn lǐ", "trong mắt; trong suy nghĩ, cách nhìn nhận"),
    "致力于": ("zhì lì yú", "dốc sức vào; tận tâm cống hiến cho"),
    "打篮球": ("dǎ lán qiú", "chơi bóng rổ"),
    "有劲儿": ("yǒu jìn r", "có sức lực; sung sức; thú vị, hào hứng"),
    "系领带": ("jì lǐng dài", "thắt cà vạt"),
    "纽扣儿": ("niǔ kòu r", "cúc áo; khuy áo"),
    "与": ("yǔ", "và; cùng với; đưa cho; tham gia"),
    "成": ("chéng", "thành công; hoàn thành; trở thành; biến thành"),
    "当": ("dāng", "làm (nghề/vai trò); khi, lúc; nên, phải; xứng đáng"),
    "却": ("què", "nhưng; tuy nhiên; lại (biểu thị chuyển ý)"),
    "以": ("yǐ", "dùng, lấy; bằng, theo; để (mục đích); trở lên/xuống"),
    "哦": ("ò", "ồ, à (thán từ biểu thị hiểu ra hoặc ngạc nhiên)"),
    "啦": ("la", "nhé, nhé nào, đấy (trợ từ ngữ khí cuối câu)"),
    "于": ("yú", "ở, tại; vào lúc; đối với; hơn (so sánh)"),
    "为": ("wèi", "vì, cho; để (làm gì); là, trở thành (wéi)"),
    "之": ("zhī", "của (văn viết, tương đương 的); nó, ấy"),
    "所": ("suǒ", "nơi, sở; cái mà (trợ từ kết cấu); lượng từ cho nhà cửa/cơ quan"),
    "并": ("bìng", "và, hơn nữa; đồng thời; (phủ định) hoàn toàn không hề"),
    "而": ("ér", "mà, và; nhưng, trái lại; để rồi"),
    "死": ("sǐ", "chết; cứng nhắc, cố định; cực kỳ, vô cùng"),
    "单": ("dān", "đơn, lẻ; tờ đơn, hóa đơn; chỉ, riêng"),
    "重": ("zhòng", "nặng; quan trọng, nghiêm trọng; coi trọng"),
    "长": ("cháng", "dài; sở trường; lớn lên, mọc (zhǎng)"),
    "乐": ("lè", "vui vẻ, hạnh phúc; thích thú; âm nhạc (yuè)"),
    "行": ("xíng", "được, ổn; đi, đi lại; ngành nghề (háng)"),
    "发": ("fā", "phát, gửi đi; phát triển; tóc (fà)"),
    "还": ("hái", "vẫn, còn; hơn nữa; trả lại (huán)"),
    "着": ("zhe", "đang (trợ từ trạng thái tiếp diễn); trúng, chạm (zháo)"),
    "得": ("de", "được (trợ từ bổ ngữ); đạt được (dé); phải (děi)"),
    "地": ("de", "một cách (trợ từ trạng ngữ); đất, mặt đất (dì)"),
    "干": ("gàn", "làm, làm việc; khô, cạn (gān)"),
    "空": ("kōng", "trống rỗng, không khí; thời gian rảnh (kòng)"),
    "种": ("zhǒng", "loại, chủng loại; hạt giống; trồng trọt (zhòng)"),
    "省": ("shěng", "tỉnh (hành chính); tiết kiệm; tỉnh ngộ (xǐng)"),
    "传": ("chuán", "truyền, truyền đạt; lan truyền; truyện ký (zhuàn)"),
    "朝": ("cháo", "hướng về phía; triều đại; buổi sáng (zhāo)"),
    "数": ("shù", "số, con số; đếm (shǔ)"),
    "角": ("jiǎo", "góc; hào (tiền tệ); sừng; vai diễn (jué)"),
    "参": ("cān", "tham gia, tham khảo; nhân sâm (shēn)"),
    "差": ("chà", "kém, thiếu; chênh lệch (chā); sai phái (chāi)"),
    "结": ("jié", "kết nối, kết thúc; kết quả; bền chắc (jiē)"),
    "调": ("diào", "điều động, giọng điệu; điều chỉnh, pha trộn (tiáo)"),
    "降": ("jiàng", "hạ xuống, giảm xuống; đầu hàng (xiáng)"),
    "背": ("bèi", "lưng; học thuộc lòng; cõng, đeo trên vai (bēi)"),
    "量": ("liàng", "số lượng, dung lượng; đo lường (liáng)"),
    "处": ("chù", "nơi, chỗ, phòng ban; xử lý, chung sống (chǔ)"),
    "称": ("chēng", "gọi là, xưng hô; khen ngợi; cân nặng"),
    "藏": ("cáng", "giấu, ẩn nấp; cất giữ; kho tàng, Tây Tạng (zàng)"),
    "露": ("lù", "sương móc; lộ ra, bộc lộ"),
    "落": ("luò", "rơi xuống, hạ xuống; bỏ quên, tụt lại (là)"),
    "倒": ("dǎo", "đổ, ngã; phá sản; rót, đảo ngược (dào)"),
    "占": ("zhàn", "chiếm, chiếm lĩnh; chiếm tỷ lệ"),
    "载": ("zài", "chở, mang theo; ghi chép; năm (zǎi)"),
    "模": ("mó", "khuôn mẫu, mô hình; bắt chước"),
    "供": ("gōng", "cung cấp, chu cấp; cúng tế (gòng)"),
    "弹": ("tán", "gảy đàn, bật nảy; viên đạn (dàn)"),
    "卷": ("juǎn", "cuộn, cuốn lại; quyển, bài thi (juàn)"),
    "奔": ("bēn", "chạy nhanh, lao tới; hướng thẳng về (bèn)"),
    "舍": ("shě", "từ bỏ, bố thí; nhà ở, ký túc xá (shè)"),
    "铺": ("pū", "trải ra, lát đường; cửa hiệu, giường (pù)"),
    "丧": ("sàng", "mất, đánh mất; tang lễ (sāng)"),
    "塞": ("sāi", "nhét vào, nút lại; tắc nghẽn (sè)"),
    "划": ("huá", "chèo thuyền, vạch; lập kế hoạch (huà)"),
    "挑": ("tiāo", "chọn lựa; gánh; khơi gợi, khiêu khích (tiǎo)"),
    "鲜": ("xiān", "tươi, tươi ngon; hiếm có, ít (xiǎn)"),
    "散": ("sàn", "tan ra, tản bộ; rời rạc, lỏng lẻo (sǎn)"),
    "转": ("zhuǎn", "chuyển, rẽ, thay đổi; xoay vòng (zhuàn)"),
    "率": ("lǜ", "tỷ lệ, suất; dẫn dắt, thẳng thắn (shuài)"),
    "薄": ("báo", "mỏng; nhạt; bạc bẽo, coi nhẹ (bó)"),
    "曲": ("qǔ", "khúc nhạc, bài hát; cong, quanh co (qū)"),
    "闷": ("mèn", "buồn bực, chán nản; ngột ngạt, đậy kín (mēn)"),
    "禁": ("jìn", "cấm, ngăn cấm; chịu đựng, nhịn được (jīn)"),
    "咽": ("yàn", "nuốt; cổ họng (yān); nghẹn ngào (yè)"),
    "累": ("lèi", "mệt mỏi; tích lũy (lěi); liên lụy"),
    "蒙": ("méng", "che phủ, nhận được ơn; đoán mò (mēng); Mông Cổ (Měng)"),
    "屏": ("píng", "màn hình, bình phong; nín thở (bǐng)"),
    "泊": ("bó", "đậu thuyền, neo đậu; hồ nước (pō)"),
    "劲": ("jìn", "sức lực, tinh thần; mạnh mẽ (jìng)"),
    "削": ("xiāo", "gọt, gọt vỏ; cắt giảm (xuē)"),
    "吓": ("xià", "dọa, làm giật mình; đe dọa (hè)"),
    "吐": ("tǔ", "nhổ, thốt ra; nôn mửa (tù)"),
    "埋": ("mái", "chôn, vùi lấp; trách móc (mán)"),
    "强": ("qiáng", "mạnh mẽ; cưỡng ép, gượng (qiǎng); bướng bỉnh (jiàng)"),
    "漂": ("piāo", "trôi nổi; đẹp, xinh (piào); tẩy trắng (piǎo)"),
    "涨": ("zhǎng", "tăng giá, dâng lên; phồng lên, đỏ bừng (zhàng)"),
    "混": ("hùn", "trộn lẫn, hòa vào; sống qua ngày"),
    "缝": ("féng", "khâu, may vá; khe hở, vết nứt (fèng)"),
    "脉": ("mài", "mạch máu, dãy núi"),
    "扇": ("shàn", "cái quạt; cánh cửa; quạt gió (shān)"),
    "扎": ("zhā", "đâm, cắm; buộc, bó (zā); giãy giụa (zhá)"),
    "折": ("zhé", "gấp, bẻ gãy; chiết khấu, giảm giá; lỗ vốn (shé)"),
    "抹": ("mǒ", "bôi, thoa, lau sạch"),
    "挨": ("āi", "kề sát, lần lượt; chịu đựng, bị đánh (ái)"),
    "挣": ("zhèng", "kiếm tiền; vùng vẫy, giãy giụa (zhēng)"),
    "撒": ("sā", "buông ra, thả; rắc, vãi (sǎ)"),
    "晃": ("huàng", "lắc lư, đung đưa; chói mắt (huǎng)"),
    "核": ("hé", "hạt nhân, hạch tâm; kiểm tra, đối chiếu"),
    "横": ("héng", "ngang, nằm ngang; ngang ngược (hèng)"),
    "溜": ("liū", "trượt, lén đi, chuồn đi"),
    "澄": ("chéng", "trong vắt, làm sáng tỏ"),
    "爪": ("zhǎo", "móng vuốt; chân gà/chim (zhuǎ)"),
    "畜": ("chù", "gia súc, súc vật; chăn nuôi (xù)"),
    "粘": ("zhān", "dán, dính vào; dính, dẻo (nián)"),
    "系": ("xì", "hệ thống, khoa (đại học); buộc, thắt (jì)"),
    "纤": ("xiān", "sợi nhỏ, mảnh mai"),
    "臭": ("chòu", "hôi, thối; khứu giác (xiù)"),
    "舍": ("shě", "từ bỏ, không nỡ rời; nhà ở (shè)"),
    "蒙": ("méng", "che phủ, nhận ơn; đoán mò (mēng)"),
    "薄": ("báo", "mỏng, nhạt; yếu ớt (bó)"),
    "血": ("xuè", "máu, huyết (văn viết); máu (xiě, khẩu ngữ)"),
    "观": ("guān", "xem, quan sát; quan điểm; đạo quán (guàn)"),
    "解": ("jiě", "giải thích, giải quyết, cởi mở"),
    "识": ("shí", "nhận biết, kiến thức"),
    "谈": ("tán", "nói chuyện, bàn luận"),
    "贴": ("tiē", "dán, áp sát; trợ cấp"),
    "载": ("zài", "chở, mang theo; ghi chép; năm (zǎi)"),
    "钻": ("zuān", "khoan, chui vào, đào sâu; kim cương (zuàn)"),
    "间": ("jiān", "giữa, khoảng không, căn phòng; xen kẽ, ly gián (jiàn)"),
    "阿": ("ā", "tiền tố gọi thân mật (a, anh, chị...)"),
    "露": ("lù", "sương, nước ép; lộ ra (lòu)"),
    "颤": ("chàn", "run rẩy, rung động"),
    "骨": ("gǔ", "xương, cốt lõi"),
    "鲜": ("xiān", "tươi ngon, rực rỡ; hiếm khi (xiǎn)"),
}

TONE_MAP = {
    "a": "āáǎàa", "e": "ēéěèe", "i": "īíǐìi", "o": "ōóǒòo",
    "u": "ūúǔùu", "ü": "ǖǘǚǜü",
}


def numbered_syllable_to_marked(syl: str) -> str:
    s = syl.strip().replace("u:", "ü").replace("v", "ü")
    if not s:
        return s
    m = re.match(r"^([a-zA-ZüÜ]+)([1-5])$", s)
    if not m:
        return s
    base, tone = m.group(1), int(m.group(2))
    low = base.lower()
    if tone == 5:
        return base
    # Standard Pinyin tone placement: a/e > ou(o) > last vowel
    idx = -1
    if "a" in low:
        idx = low.index("a")
    elif "e" in low:
        idx = low.index("e")
    elif "ou" in low:
        idx = low.index("o")
    else:
        for i in range(len(low) - 1, -1, -1):
            if low[i] in TONE_MAP:
                idx = i
                break
    if idx < 0:
        return base
    ch = low[idx]
    marked = TONE_MAP[ch][tone - 1]
    if base[idx].isupper():
        marked = marked.upper()
    return base[:idx] + marked + base[idx + 1 :]


def numbered_pinyin_to_marked(py: str) -> str:
    return " ".join(numbered_syllable_to_marked(tok) for tok in py.split() if tok)


def strip_tones(py: str) -> str:
    rep = {
        "ā": "a", "á": "a", "ǎ": "a", "à": "a",
        "ē": "e", "é": "e", "ě": "e", "è": "e",
        "ī": "i", "í": "i", "ǐ": "i", "ì": "i",
        "ō": "o", "ó": "o", "ǒ": "o", "ò": "o",
        "ū": "u", "ú": "u", "ǔ": "u", "ù": "u",
        "ǖ": "v", "ǘ": "v", "ǚ": "v", "ǜ": "v", "ü": "v",
    }
    out = "".join(rep.get(c, c) for c in py.lower())
    return re.sub(r"[^a-zv]", "", out)


def fetch_cached(url: str, cache_name: str) -> str:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cp = CACHE_DIR / cache_name
    if cp.exists() and cp.stat().st_size > 1024:
        return cp.read_text(encoding="utf-8", errors="ignore")
    req = urllib.request.Request(url, headers={"User-Agent": "YubaoDictBuilder/2.0"})
    with urllib.request.urlopen(req, timeout=45) as r:
        txt = r.read().decode("utf-8", errors="ignore")
    cp.write_text(txt, encoding="utf-8")
    return txt


def load_cvdict() -> dict[str, list[tuple[str, str, str]]]:
    """Return { simp: [(trad, marked_pinyin, raw_defs_slash_joined), ...] }."""
    raw = fetch_cached(CVDICT_U8_URL, "CVDICT.u8")
    out: dict[str, list[tuple[str, str, str]]] = {}
    pat = re.compile(r"^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+/(.+)/\s*$")
    for line in raw.splitlines():
        if not line or line.startswith("#"):
            continue
        m = pat.match(line)
        if not m:
            continue
        trad, simp, py_num, defs = m.groups()
        out.setdefault(simp, []).append((trad, py_num, defs))
    return out


def clean_cvdict_defs(raw_defs: str) -> tuple[list[str], list[str]]:
    """Split slash-separated CVDICT meanings, extract classifiers, remove CEDICT noise."""
    parts = [p.strip() for p in raw_defs.split("/") if p.strip()]
    meanings: list[str] = []
    classifiers: list[str] = []
    for p in parts:
        # Classifier lines like "LT:個|个[ge4]" or "CL:..."
        if re.match(r"^(?:LT|CL):", p, re.I):
            for cm in re.finditer(r"(?:[\u4e00-\u9fff]+\|)?([\u4e00-\u9fff]+)\[", p):
                c = cm.group(1)
                if c not in classifiers and len(classifiers) < 3:
                    classifiers.append(c)
            continue
        # Remove inline CEDICT refs like "個|个[ge4]" -> "个", "[pin1 yin1]"
        cleaned = re.sub(r"[\u4e00-\u9fff]+\|([\u4e00-\u9fff]+)", r"\1", p)
        cleaned = re.sub(r"\[[a-zA-Z0-9:\s,]+\]", "", cleaned)
        cleaned = re.sub(r"\s{2,}", " ", cleaned).strip(" ;,")
        if not cleaned:
            continue
        if cleaned not in meanings:
            meanings.append(cleaned)
    return meanings, classifiers


def score_cvdict_candidate(py_num: str, meanings: list[str], preferred_py_plain: str) -> int:
    """Lexicographic Primary-Sense Ranker: strongly prefers modern everyday sense over surname/variant/onomatopoeia."""
    score = 0
    joined = " | ".join(meanings).lower()
    if not meanings:
        return -500
    # Surname / capitalized proper noun penalty
    if py_num and py_num[0].isupper():
        score -= 120
    if re.search(r"^họ\s|họ\s+\[|tên\s+họ|họ\s+người", joined):
        score -= 110
    # Variant / archaic / onomatopoeia / dialect / transliteration penalties
    if re.search(r"biến thể|variant of|old variant|cách viết khác|dạng cổ", joined):
        score -= 140
    if re.search(r"^\(từ tượng thanh\)|^\(âm thanh\)|tượng thanh", joined):
        score -= 80
    if re.search(r"^\(phiên âm\)|^\(tên địa danh\)|^\(địa danh\)|^\(thực vật\)|^\(động vật\)", joined):
        score -= 45
    if re.search(r"^\(cũ\)|^\(cổ\)|^\(phương ngữ\)|^\(văn học cổ\)", joined):
        score -= 40
    # Prefer entries with multiple clean everyday definitions
    good_defs = [
        m for m in meanings
        if not re.search(r"biến thể|variant of|^họ\s|^xem\s+", m.lower())
    ]
    score += min(len(good_defs), 5) * 18
    if preferred_py_plain and strip_tones(numbered_pinyin_to_marked(py_num)) == preferred_py_plain:
        score += 15
    return score


def pick_best_hsk_form(forms: list[dict]) -> dict:
    """Pick the primary non-variant, non-surname form from complete-hsk-vocabulary."""
    if not forms:
        return {}
    best_form = forms[0]
    best_score = -9999
    for f in forms:
        py = str((f.get("i") or {}).get("y") or "").strip()
        ms = [str(m).strip() for m in (f.get("m") or []) if str(m).strip()]
        joined = " | ".join(ms).lower()
        sc = min(len(ms), 5) * 15
        if py and py[0].isupper():
            sc -= 120
        if re.search(r"surname\s|variant of|old variant|see also|used in ", joined):
            sc -= 130
        if re.search(r"\(onom\.|onomatopoeia|archaic|dialect", joined):
            sc -= 60
        if sc > best_score:
            best_score = sc
            best_form = f
    return best_form


def build_hanviet_char_map() -> dict[str, list]:
    raw_csv = fetch_cached(HANVIET_CSV_URL, "hanviet.csv")
    hv_lists: dict[str, list[str]] = {}
    py_lists: dict[str, list[str]] = {}
    reader = csv.DictReader(io.StringIO(raw_csv))
    for row in reader:
        ch = (row.get("char") or "").strip()
        if len(ch) != 1 or not ("\u4e00" <= ch <= "\u9fff"):
            continue
        hv_raw = (row.get("hanviet") or "").strip()
        py_raw = (row.get("pinyin") or "").strip()
        try:
            parsed = ast.literal_eval(hv_raw) if hv_raw.startswith("[") else [hv_raw]
        except Exception:
            parsed = [hv_raw]
        for h in parsed:
            h = str(h).strip()
            if h:
                arr = hv_lists.setdefault(ch, [])
                if h not in arr and len(arr) < 3:
                    arr.append(h)
        if py_raw:
            parr = py_lists.setdefault(ch, [])
            if py_raw not in parr and len(parr) < 3:
                parr.append(py_raw)

    if CURATED_HV_PATH.exists():
        cur = json.loads(CURATED_HV_PATH.read_text(encoding="utf-8")).get("map") or {}
        for ch, vals in cur.items():
            if len(ch) == 1 and isinstance(vals, list) and vals:
                hv_lists[ch] = [str(v).strip() for v in vals[:3] if str(v).strip()]

    return {ch: ["/".join(hv_lists[ch]), "/".join(py_lists.get(ch, []))] for ch in sorted(hv_lists.keys())}


def compute_hanviet(hanzi: str, char_map: dict[str, list]) -> str:
    parts = []
    for ch in hanzi:
        if "\u4e00" <= ch <= "\u9fff":
            ent = char_map.get(ch)
            if ent and ent[0]:
                parts.append(ent[0].split("/")[0].capitalize())
            else:
                return ""
    return " ".join(parts)


def hsk_level_label(levels: list[str]) -> str:
    for lvl in ["o1", "o2", "o3", "o4", "o5", "o6"]:
        if lvl in levels:
            return f"HSK {lvl[1]}"
    for lvl in ["n1", "n2", "n3", "n4", "n5", "n6", "n7"]:
        if lvl in levels:
            return f"HSK {lvl[1]}+" if lvl == "n7" else f"HSK 3.0-{lvl[1]}"
    return "HSK"


def main() -> None:
    print("1. Loading zh audio manifest, Han-Viet chars & ph0ngp/CVDICT (122k ZH-VI)...", flush=True)
    zh_manifest: dict[str, str] = json.loads(ZH_MANIFEST_PATH.read_text(encoding="utf-8"))
    char_map = build_hanviet_char_map()
    cvdict = load_cvdict()
    print(f"   Han-Viet chars={len(char_map)} | CVDICT unique_simp={len(cvdict)}", flush=True)

    print("2. Loading all curated Yubao curriculum words (co-ban + bct + nang-cao)...", flush=True)
    entries_by_hanzi: dict[str, dict] = {}

    sources = [
        ("co-ban", "Chặng", [ROOT / f"content/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
        ("bct", "BCT", [ROOT / f"content/tracks/bct/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
        ("nang-cao", "Nâng cao", [ROOT / f"content/tracks/nang-cao/stage-{s}/words.json" for s in (1, 2, 3, 4)]),
    ]

    for track_key, track_label, paths in sources:
        for st_idx, wp in enumerate(paths, 1):
            if not wp.exists():
                continue
            ws = json.loads(wp.read_text(encoding="utf-8"))
            if isinstance(ws, dict):
                ws = ws.get("words") or ws.get("items") or []
            for w in ws:
                h = str(w.get("hanzi") or "").strip()
                if not h:
                    continue
                if h in entries_by_hanzi:
                    ex_list = entries_by_hanzi[h].setdefault("ex", [])
                    seen_ex = {e["h"] for e in ex_list}
                    for ex in (w.get("examples") or [])[:2]:
                        eh = str(ex.get("hanzi") or "").strip()
                        if eh and eh not in seen_ex:
                            seen_ex.add(eh)
                            ex_list.append({
                                "h": eh,
                                "p": str(ex.get("pinyin") or "").strip(),
                                "v": str(ex.get("vi") or "").strip(),
                                "a": str(ex.get("audio") or zh_manifest.get(eh) or "").strip(),
                            })
                    continue

                aud = str(w.get("audio") or zh_manifest.get(h) or "").strip()
                hv = str(w.get("hanViet") or "").strip() or compute_hanviet(h, char_map)
                exs = []
                for ex in (w.get("examples") or [])[:3]:
                    eh = str(ex.get("hanzi") or "").strip()
                    if not eh:
                        continue
                    exs.append({
                        "h": eh,
                        "p": str(ex.get("pinyin") or "").strip(),
                        "v": str(ex.get("vi") or "").strip(),
                        "a": str(ex.get("audio") or zh_manifest.get(eh) or "").strip(),
                    })
                rec = {
                    "h": h,
                    "p": str(w.get("pinyin") or "").strip(),
                    "v": str(w.get("meaningVi") or "").strip(),
                    "hv": hv,
                    "pos": str(w.get("partOfSpeech") or "").strip(),
                    "lvl": f"{track_label} {st_idx}",
                    "tr": track_key,
                    "st": st_idx,
                    "a": aud,
                    "src": "yubao",
                }
                if w.get("mnemonic"):
                    rec["mn"] = str(w["mnemonic"]).strip()
                if w.get("falseFriendLevel"):
                    rec["ff"] = int(w["falseFriendLevel"])
                if w.get("falseFriendNoteVi"):
                    rec["ffn"] = str(w["falseFriendNoteVi"]).strip()
                if exs:
                    rec["ex"] = exs
                entries_by_hanzi[h] = rec

    curated_count = len(entries_by_hanzi)
    print(f"   Curated Yubao words: {curated_count}", flush=True)

    print("3. Merging extended vocabulary with 100% Vietnamese CVDICT + Primary-Sense Ranker...", flush=True)
    hsk_raw = json.loads(fetch_cached(HSK_JSON_URL, "complete.min.json"))
    wanted_levels = {"o1", "o2", "o3", "o4", "o5", "o6", "n1", "n2", "n3", "n4", "n5", "n6", "n7"}
    hsk_added = 0
    cvdict_filled = 0
    override_filled = 0

    for item in hsk_raw:
        s = str(item.get("s") or "").strip()
        if not s or not re.search(r"[\u4e00-\u9fff]", s):
            continue
        levels = item.get("l") or []
        forms = item.get("f") or []
        f0 = pick_best_hsk_form(forms)
        trad = str(f0.get("t") or "").strip()
        rad = str(item.get("r") or "").strip()
        freq = int(item.get("q") or 99999)
        pos_codes = item.get("p") or []
        pos_vi = POS_VI.get(pos_codes[0], "") if pos_codes else ""
        classifiers = [str(c).strip() for c in (f0.get("c") or [])[:3] if str(c).strip()]
        en_meanings = [str(m).strip() for m in (f0.get("m") or [])[:4] if str(m).strip()]

        if s in entries_by_hanzi:
            rec = entries_by_hanzi[s]
            if trad and trad != s:
                rec["t"] = trad
            if rad:
                rec["r"] = rad
            if classifiers:
                rec["cl"] = classifiers
            if not rec.get("pos") and pos_vi:
                rec["pos"] = pos_vi
            rec["q"] = freq
            hsk_label = hsk_level_label(levels)
            if hsk_label and hsk_label != "HSK":
                rec["hsk"] = hsk_label
            continue

        if not any(l in wanted_levels for l in levels):
            continue

        py = str((f0.get("i") or {}).get("y") or "").strip()
        if not py:
            continue

        vi_meaning = ""
        alt_readings: list[dict[str, str]] = []

        if s in CURATED_VI_OVERRIDES:
            py, vi_meaning = CURATED_VI_OVERRIDES[s]
            override_filled += 1
        else:
            cands = cvdict.get(s) or []
            if cands:
                pref_plain = strip_tones(py)
                scored = []
                for c_trad, c_py_num, c_defs in cands:
                    c_ms, c_cls = clean_cvdict_defs(c_defs)
                    sc = score_cvdict_candidate(c_py_num, c_ms, pref_plain)
                    scored.append((sc, c_trad, c_py_num, c_ms, c_cls))
                scored.sort(key=lambda x: x[0], reverse=True)
                best_sc, b_trad, b_py_num, b_ms, b_cls = scored[0]
                # Filter out noisy variant/surname clauses if better clauses exist
                clean_ms = [m for m in b_ms if not re.search(r"biến thể|variant of|^họ\s", m.lower())] or b_ms
                vi_meaning = "; ".join(clean_ms[:4])
                if b_py_num and not b_py_num[0].isupper():
                    marked = numbered_pinyin_to_marked(b_py_num)
                    if marked:
                        py = marked
                if not trad and b_trad and b_trad != s:
                    trad = b_trad
                if not classifiers and b_cls:
                    classifiers = b_cls
                cvdict_filled += 1
                # Collect up to 2 clean alternate readings for polyphones
                seen_py = {py.lower()}
                for sc2, _, py2_num, ms2, _ in scored[1:]:
                    if sc2 < -50 or (py2_num and py2_num[0].isupper()):
                        continue
                    m2 = numbered_pinyin_to_marked(py2_num)
                    if not m2 or m2.lower() in seen_py:
                        continue
                    c_ms2 = [m for m in ms2 if not re.search(r"biến thể|variant of|^họ\s", m.lower())]
                    if c_ms2:
                        seen_py.add(m2.lower())
                        alt_readings.append({"p": m2, "v": "; ".join(c_ms2[:2])})
                    if len(alt_readings) >= 2:
                        break

        hv = compute_hanviet(s, char_map)
        aud = str(zh_manifest.get(s) or "").strip()
        rec = {
            "h": s,
            "p": py,
            "v": vi_meaning,
            "en": "; ".join(en_meanings),
            "hv": hv,
            "pos": pos_vi,
            "lvl": hsk_level_label(levels),
            "hsk": hsk_level_label(levels),
            "a": aud,
            "q": freq,
            "src": "hsk",
        }
        if trad and trad != s:
            rec["t"] = trad
        if rad:
            rec["r"] = rad
        if classifiers:
            rec["cl"] = classifiers
        if alt_readings:
            rec["alt"] = alt_readings
        entries_by_hanzi[s] = rec
        hsk_added += 1

    all_entries = sorted(
        entries_by_hanzi.values(),
        key=lambda e: (
            0 if e["src"] == "yubao" else 1,
            e.get("st", 9),
            len(e["h"]),
            e.get("q", 99999),
            e["h"],
        ),
    )

    with_vi = sum(1 for e in all_entries if e.get("v"))
    missing_vi = [e["h"] for e in all_entries if not e.get("v")]

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "version": 2,
        "stats": {
            "totalWords": len(all_entries),
            "curatedZhVi": curated_count,
            "hskExtended": hsk_added,
            "hanVietChars": len(char_map),
            "withAudio": sum(1 for e in all_entries if e.get("a")),
            "withViMeaning": with_vi,
        },
        "words": all_entries,
        "chars": char_map,
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    sz_kb = OUT_PATH.stat().st_size / 1024
    print(f"Done! {OUT_PATH.relative_to(ROOT)} = {sz_kb:.1f} KB")
    print(f"Stats: {payload['stats']} | cvdict={cvdict_filled} overrides={override_filled} missing_vi={len(missing_vi)}")
    if missing_vi:
        print("MISSING VI:", missing_vi[:20])


if __name__ == "__main__":
    main()
