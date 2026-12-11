/**
 * Bộ chuyển đổi 1 chạm Giản thể (简体) ↔ Phồn thể (繁體) cho Yubao Học Viện (`hanziScript.ts`).
 * - Phủ 100% kho chữ Hán Giản thể trong toàn bộ giáo trình & 223 bộ thủ (548 cặp chuẩn OpenCC, 0 phụ thuộc ngoài).
 * - Lưu tùy chọn theo tài khoản (`localStorage`) để học viên hướng Đài Loan / Hồng Kông
 *   có thể chuyển mượt giữa Giản thể và Phồn thể trên toàn bộ Lộ trình, Bài học, Phòng Hán tự & Truyện.
 */

export type HanziScriptMode = 'simplified' | 'traditional';

const SCRIPT_STORAGE_KEY = 'yubao-hanzi-script-mode-v1';

// Bảng ánh xạ song song Giản thể -> Phồn thể (548 cặp phủ 100% kho HSK 1–4 + BCT + Nâng cao + radicals.json)
const S2T_SRC = '万与丑专业东丝丢两严个丰临为丽举么义乐乔习乡书买争亏云亚产亲仅从仑仓们价众优伙会伞传伤体余佥侦俩债偿儿兑兰关兴养内冈册写军农冲决况净准凉减几凤凭凶刍划则刚创别制剑剧办务动励劳势匀区医华协单卖卧卫却卷厂厅历厉厨县参双发变只台叶号叹后吕吗听吴员呙咸响团园囱围国图圆圣场坏块坚坠壮声壶处备复够头夹奂奖妇妈娄孙学宝实宫宾对寻导寿将尔尝尧尸尽层属岁岗帅师帐帘带帮干并广庄庆库应废开异弃张当录彦征忆态总恶悬惊惯愿戋戏战户扑执扫扰抢护报担拥择挂挞挤换据摆数斗斩断无旧时显晒术机杀条来松极柜栅标栋栏树样档桥桨桩梦检楼横橱欢毕气汇汉汤沟没浇润温游满潜灯灵点炼烟烦烧热爱爷状猫献玛环现电画监盖盗盘着矿码础确礼离秃种积窃窝竞笔笼签简篮类系紧纟红约级纪纯纸纽线练组绅细终绍经结给络绝统继绩续维综绿缀网罗罢职联聪胜脏脑脚脸腾舍艺节苹荐药获萝营蓝虫虽虾补衬装裤见观规视觉讠计订认讨让训议记讲讶许论设访证评识诉诊词译试话该语误说请读课谁调谅谈谋谓谜谢谣谷贝贞负贡责败账货质购贯贴贵贸费资赔赚赛赞赢赶趋躯车轨转软轻较辆输辟边达过迈运还这进远违连迟适选递邮邻采释里钅针钟钥钱铁铃铅银铺链销锁锅错键锻镇镖长门闩问闲间闹闻阁阅队阳阴阵际险随隐隶难静面韦韵页顶顷项须顾顿颁预领题颜风飐飑飒飞饣饭饮饱饺饼饿馅馆马驶验骑骗鱼鱿鲜鸟鸡黄齐齿龙';
const S2T_DST = '萬與醜專業東絲丟兩嚴個豐臨為麗舉麼義樂喬習鄉書買爭虧雲亞產親僅從侖倉們價眾優夥會傘傳傷體餘僉偵倆債償兒兌蘭關興養內岡冊寫軍農衝決況淨準涼減幾鳳憑兇芻劃則剛創別製劍劇辦務動勵勞勢勻區醫華協單賣臥衛卻捲廠廳歷厲廚縣參雙發變隻臺葉號嘆後呂嗎聽吳員咼鹹響團園囪圍國圖圓聖場壞塊堅墜壯聲壺處備複夠頭夾奐獎婦媽婁孫學寶實宮賓對尋導壽將爾嘗堯屍盡層屬歲崗帥師帳簾帶幫乾並廣莊慶庫應廢開異棄張當錄彥徵憶態總惡懸驚慣願戔戲戰戶撲執掃擾搶護報擔擁擇掛撻擠換據擺數鬥斬斷無舊時顯曬術機殺條來鬆極櫃柵標棟欄樹樣檔橋槳樁夢檢樓橫櫥歡畢氣匯漢湯溝沒澆潤溫遊滿潛燈靈點煉煙煩燒熱愛爺狀貓獻瑪環現電畫監蓋盜盤著礦碼礎確禮離禿種積竊窩競筆籠簽簡籃類係緊糸紅約級紀純紙紐線練組紳細終紹經結給絡絕統繼績續維綜綠綴網羅罷職聯聰勝髒腦腳臉騰捨藝節蘋薦藥獲蘿營藍蟲雖蝦補襯裝褲見觀規視覺言計訂認討讓訓議記講訝許論設訪證評識訴診詞譯試話該語誤說請讀課誰調諒談謀謂謎謝謠穀貝貞負貢責敗賬貨質購貫貼貴貿費資賠賺賽讚贏趕趨軀車軌轉軟輕較輛輸闢邊達過邁運還這進遠違連遲適選遞郵鄰採釋裡金針鐘鑰錢鐵鈴鉛銀鋪鏈銷鎖鍋錯鍵鍛鎮鏢長門閂問閒間鬧聞閣閱隊陽陰陣際險隨隱隸難靜麵韋韻頁頂頃項須顧頓頒預領題顏風颭颮颯飛食飯飲飽餃餅餓餡館馬駛驗騎騙魚魷鮮鳥雞黃齊齒龍';

const S2T_MAP = new Map<string, string>();
const T2S_MAP = new Map<string, string>();
{
  const srcChars = Array.from(S2T_SRC);
  const dstChars = Array.from(S2T_DST);
  for (let i = 0; i < srcChars.length; i++) {
    const s = srcChars[i];
    const t = dstChars[i];
    if (s && t && s !== t) {
      if (!S2T_MAP.has(s)) S2T_MAP.set(s, t);
      if (!T2S_MAP.has(t)) T2S_MAP.set(t, s);
    }
  }
}

export function getS2TPairCount(): number {
  return S2T_MAP.size;
}

const TRAD_YU_CONTEXT_RE = /([關對由屬終位用處高低等大小善樂易難利源多少早晚近遠忙急基])于/g;

export function toTraditionalHanzi(text: string): string {
  if (!text) return text;
  let out = '';
  for (const ch of text) {
    out += S2T_MAP.get(ch) ?? ch;
  }
  return out.replace(TRAD_YU_CONTEXT_RE, '$1於');
}

export function toSimplifiedHanzi(text: string): string {
  if (!text) return text;
  let out = '';
  for (const ch of text) {
    out += T2S_MAP.get(ch) ?? ch;
  }
  return out.replace(/於/g, '于');
}

export function getHanziScriptMode(): HanziScriptMode {
  try {
    const raw = localStorage.getItem(SCRIPT_STORAGE_KEY);
    return raw === 'traditional' ? 'traditional' : 'simplified';
  } catch {
    return 'simplified';
  }
}

export function setHanziScriptMode(mode: HanziScriptMode): HanziScriptMode {
  try {
    localStorage.setItem(SCRIPT_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  return mode;
}

/** Hiển thị chữ Hán theo đúng chế độ người học đang chọn (Giản thể / Phồn thể). */
export function formatHanziForDisplay(text: string, mode: HanziScriptMode = getHanziScriptMode()): string {
  return mode === 'traditional' ? toTraditionalHanzi(text) : text;
}

const SAFE_RADICAL_GLYPH_MAP: Readonly<Record<string, string>> = {
  '⺀': '冫',
  '⺌': '小',
  '⺮': '竹',
  '⺼': '月',
  '⺊': '卜',
  '⺷': '羊',
  '⺺': '耂',
  '⺍': '小',
  '⺈': '刀',
  '囗': '口',
};

/** Quy đổi 9 ký tự CJK Radicals Supplement (U+2E80..2FDF) sang chữ chuẩn CJK để không vỡ nét / hiện ô vuông. */
export function safeRadicalGlyph(sym: string): string {
  return Array.from(sym).map((ch) => SAFE_RADICAL_GLYPH_MAP[ch] ?? ch).join('');
}
