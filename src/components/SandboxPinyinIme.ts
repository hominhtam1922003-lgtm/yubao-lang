/**
 * In-App Sandbox Pinyin IME (`SandboxPinyinIme.ts` — Đợt 5):
 * - Bộ gõ Pinyin nội bộ sạch cho Phòng Thi Thực Tế: tắt hoàn toàn gợi ý cả đoạn văn AI của OS/Gboard/iOS,
 *   chặn paste/drop, chỉ gợi ý chữ đơn / từ cơ bản theo Pinyin gõ vào và ghi nhận nhịp phím (Keystroke Cadence).
 */
import { escapeHtml } from '../utils/html';

const BASIC_PINYIN_CANDIDATES: Record<string, string[]> = {
  wo: ['我', '握', '卧'],
  ni: ['你', '尼', '泥'],
  ta: ['他', '她', '它'],
  men: ['们', '门', '闷'],
  de: ['的', '得', '地'],
  shi: ['是', '时', '事', '师', '十'],
  bu: ['不', '步', '部', '布'],
  zai: ['在', '再', '载'],
  you: ['有', '又', '友', '右'],
  he: ['和', '喝', '河', '合'],
  hen: ['很', '恨'],
  hao: ['好', '号', '豪'],
  xue: ['学', '雪', '血'],
  xi: ['习', '喜', '西', '系'],
  zhong: ['中', '重', '种', '钟'],
  wen: ['文', '问', '温', '闻'],
  mei: ['每', '美', '没', '妹'],
  tian: ['天', '甜', '田'],
  dou: ['都', '豆', '斗'],
  jian: ['坚', '见', '间', '件'],
  chi: ['持', '吃', '迟'],
  ting: ['听', '停', '厅'],
  shuo: ['说', '硕'],
  du: ['读', '度', '都', '独'],
  xie: ['写', '谢', '些'],
  ren: ['人', '认', '任', '忍'],
  wei: ['为', '位', '微', '味'],
  yin: ['因', '音', '引'],
  suo: ['所', '锁'],
  yi: ['以', '一', '已', '意', '易'],
  dan: ['但', '单', '担'],
  sui: ['虽', '岁', '随'],
  ran: ['然', '燃'],
  ru: ['如', '入', '乳'],
  guo: ['果', '国', '过'],
  jiu: ['就', '旧', '九', '久'],
  neng: ['能'],
  hui: ['会', '回', '汇'],
  yao: ['要', '药', '遥'],
  xiang: ['想', '向', '像', '香'],
  kan: ['看', '刊'],
  zuo: ['做', '作', '坐', '左'],
  gong: ['工', '公', '共', '功'],
  fang: ['方', '放', '房', '防'],
  fa: ['法', '发', '罚'],
  xiao: ['效', '小', '笑', '校'],
  gao: ['高', '告', '搞'],
  kuai: ['快', '块'],
  man: ['慢', '满'],
  chang: ['长', '常', '场'],
  qi: ['期', '起', '气', '七'],
  ji: ['记', '几', '及', '极'],
  fu: ['复', '父', '服', '副'],
  jing: ['经', '精', '静', '京'],
  yan: ['验', '言', '眼', '严'],
  lao: ['老', '劳'],
  shu: ['树', '书', '数', '熟'],
  shui: ['水', '睡', '税'],
  jiao: ['交', '教', '叫', '脚'],
  liu: ['流', '六', '留'],
  ke: ['可', '课', '科', '客'],
  zhe: ['这', '着', '者'],
  na: ['那', '哪', '拿'],
  ge: ['个', '各', '歌', '哥'],
  duo: ['多', '朵', '夺'],
  shao: ['少', '烧', '稍'],
  da: ['大', '打', '达', '答'],
  xin: ['新', '心', '信', '辛'],
  yu: ['语', '与', '雨', '于'],
  wai: ['外'],
  dian: ['点', '电', '店'],
  shi_jian: ['时间'],
};

export function lookupSandboxPinyinCandidates(pinyinInput: string): string[] {
  const clean = String(pinyinInput || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (!clean) return [];
  if (BASIC_PINYIN_CANDIDATES[clean]) return BASIC_PINYIN_CANDIDATES[clean];
  // Khớp tiền tố gần nhất
  const prefixHits: string[] = [];
  for (const [k, vals] of Object.entries(BASIC_PINYIN_CANDIDATES)) {
    if (k.startsWith(clean)) {
      for (const ch of vals) {
        if (!prefixHits.includes(ch)) prefixHits.push(ch);
        if (prefixHits.length >= 6) return prefixHits;
      }
    }
  }
  return prefixHits;
}

export function renderSandboxImeHtml(opts: {
  inputId: string;
  value: string;
  pinyinBuffer: string;
  minChars: number;
}): string {
  const candidates = lookupSandboxPinyinCandidates(opts.pinyinBuffer);
  const charCount = Array.from(opts.value.replace(/\s+/g, '')).length;
  return `
    <div class="yc-sandbox-ime" data-sandbox-ime="${escapeHtml(opts.inputId)}" style="display:flex;flex-direction:column;gap:8px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
        <span style="font-weight:800;color:var(--ac-brand-text);">Sandbox Pinyin IME (Chặn copy-paste &amp; tắt gợi ý AI)</span>
        <span style="font-weight:700;color:${charCount >= opts.minChars ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">Đã viết: ${charCount}/${opts.minChars} ký tự</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
        <input
          type="text"
          data-ime-py-input="${escapeHtml(opts.inputId)}"
          value="${escapeHtml(opts.pinyinBuffer)}"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Gõ Pinyin không dấu (vd: wo, xuexi, zhongwen)..."
          style="width:230px;padding:6px 9px;border-radius:8px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;font-weight:700;"
        />
        <div style="display:flex;gap:5px;flex-wrap:wrap;flex:1;" data-ime-candidates="${escapeHtml(opts.inputId)}">
          ${
            candidates.length > 0
              ? candidates
                  .map(
                    (ch, idx) =>
                      `<button type="button" class="btn btn-sm btn-soft" data-ime-pick="${escapeHtml(opts.inputId)}|${escapeHtml(ch)}" style="padding:4px 9px;min-height:30px;font-size:15px;font-weight:800;">${idx + 1}. ${escapeHtml(ch)}</button>`,
                  )
                  .join('')
              : `<span style="font-size:12px;color:var(--ac-muted);">Gõ Pinyin rồi bấm chọn chữ hoặc gõ trực tiếp bên dưới.</span>`
          }
        </div>
      </div>
      <textarea
        data-exam-essay-input="${escapeHtml(opts.inputId)}"
        rows="5"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="Bài làm của bạn (chặn dán văn bản copy-paste, ghi nhận nhịp gõ phím thật)..."
        style="width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:16px;line-height:1.6;"
      >${escapeHtml(opts.value)}</textarea>
    </div>
  `;
}
