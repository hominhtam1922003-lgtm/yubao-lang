/**
 * Bộ Huấn Luyện Khẩu Hình & Luyện Đọc Âm Khó Tiếng Trung (`zhArticulationCoach.ts` — Đợt 2C):
 * - Tự phát hiện 10 nhóm âm khó với người Việt (Erhua `-r` như 老头儿 lǎo tóur, `zh/ch/sh/r`, `j/q/x`,
 *   `z/c/s`, nguyên âm tròn môi `ü`, âm bật hơi `p/t/k/q/ch/c`, biến điệu thanh 3, thanh nhẹ, âm cụt thanh 4).
 * - Sinh hướng dẫn đặt lưỡi–môi–hơi bằng tiếng Việt trực quan + lộ trình luyện đọc 3 bước chậm `0.62× → 0.75× → 1.0×`.
 */
import { escapeHtml } from '../utils/html';

export interface ArticulationTip {
  code: string;
  titleVi: string;
  mouthVi: string;
  mistakeVi: string;
}

export interface ArticulationStep {
  stepNum: 1 | 2 | 3;
  labelVi: string;
  displayText: string;
  rate: number;
  speakText: string;
}

export interface ZhArticulationAnalysis {
  isHard: boolean;
  isErhua: boolean;
  trapCount: number;
  difficultyLabelVi: string;
  tips: ArticulationTip[];
  threeStepDrill: ArticulationStep[];
}

function stripTones(py: string): string {
  return py
    .replace(/[üǖǘǚǜ]/gi, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function detectToneNum(syllable: string): 1 | 2 | 3 | 4 | 5 {
  if (/[āēīōūǖ]/.test(syllable)) return 1;
  if (/[áéíóúǘ]/.test(syllable)) return 2;
  if (/[ǎěǐǒǔǚ]/.test(syllable)) return 3;
  if (/[àèìòùǜ]/.test(syllable)) return 4;
  return 5;
}

export function analyzeZhArticulation(hanzi: string, pinyin: string): ZhArticulationAnalysis {
  const cleanHz = String(hanzi || '').trim();
  const cleanPy = String(pinyin || '').trim();
  const rawSyls = cleanPy.split(/\s+/).filter(Boolean);
  const tips: ArticulationTip[] = [];
  const seen = new Set<string>();

  const pushTip = (tip: ArticulationTip) => {
    if (seen.has(tip.code)) return;
    seen.add(tip.code);
    tips.push(tip);
  };

  // 1. Erhua (-r cuối từ như 老头儿 lǎo tóur, 哪儿 nǎr, 一点儿 yīdiǎnr)
  const isErhua =
    cleanHz.length >= 2 &&
    cleanHz.endsWith('儿') &&
    !/^(女儿|儿子|儿童|婴儿|孤儿|健儿|男儿|少儿)$/.test(cleanHz);

  if (isErhua) {
    const baseHz = cleanHz.slice(0, -1);
    const lastSyl = rawSyls[rawSyls.length - 1] ?? cleanPy;
    const baseSyl = lastSyl.replace(/r$/i, '');
    pushTip({
      code: 'erhua',
      titleVi: `Âm uốn lưỡi Erhua (儿 · "${lastSyl}")`,
      mouthVi: `Đừng đọc rời chữ "ơ" cuối! Hãy đọc vần "${baseSyl}" xong lập tức cong nhẹ đầu lưỡi lên sát vòm miệng (không chạm răng) khi âm chưa dứt — chữ "${baseHz}" và "儿" hòa thành ĐÚNG 1 âm tiết trượt mượt.`,
      mistakeVi: 'Người Việt hay tách thành 2 tiếng rời (vd: "lảo thấu ơ") làm câu bị cứng và sai nhịp bản xứ.',
    });
  }

  let hasRetroflex = false;
  let hasPalatal = false;
  let hasDental = false;
  let hasUmlaut = false;
  let hasAspirated = false;
  let hasNeutral = false;
  let hasApical = false;
  const tones: number[] = [];

  for (const s of rawSyls) {
    const ascii = stripTones(s);
    tones.push(detectToneNum(s));
    if (/^(zh|ch|sh|r)/.test(ascii)) hasRetroflex = true;
    if (/^(j|q|x)/.test(ascii)) hasPalatal = true;
    if (/^(z|c|s)(?!h)/.test(ascii)) hasDental = true;
    if (/v|^(j|q|x|y)u/.test(ascii)) hasUmlaut = true;
    if (/^(p|t|k|q|ch|c(?!h))/.test(ascii)) hasAspirated = true;
    if (detectToneNum(s) === 5 && rawSyls.length >= 2) hasNeutral = true;
    if (/^(zi|ci|si|zhi|chi|shi|ri)r?$/.test(ascii)) hasApical = true;
  }

  if (hasUmlaut) {
    pushTip({
      code: 'umlaut',
      titleVi: 'Nguyên âm tròn môi ü (ju / qu / xu / nü / lü)',
      mouthVi: 'Bước 1: Đọc chữ "i" và giữ cứng đầu lưỡi. Bước 2: Từ từ chu tròn hai môi như đang huýt sáo chữ "u" nhưng KHÔNG rụt lưỡi về sau.',
      mistakeVi: 'Dễ đọc trượt thành "u" hoặc "uy" tiếng Việt.',
    });
  }

  if (hasRetroflex) {
    pushTip({
      code: 'retroflex',
      titleVi: 'Âm uốn lưỡi (zh / ch / sh / r)',
      mouthVi: 'Uốn cong đầu lưỡi ngược lên phần vòm cứng phía sau chân răng trên (giống chữ "tr/s" miền Nam nhưng sâu và tròn hơi hơn).',
      mistakeVi: 'Thả phẳng lưỡi sẽ biến thành âm z/c/s hoàn toàn khác nghĩa.',
    });
  }

  if (hasPalatal) {
    pushTip({
      code: 'palatal',
      titleVi: 'Âm mặt lưỡi (j / q / x)',
      mouthVi: 'Đầu lưỡi tì nhẹ sau răng cửa dưới, nâng phần mặt lưỡi lên gần vòm miệng rồi mỉm cười nhẹ (q bật hơi mạnh, j không bật hơi, x xì gió mảnh).',
      mistakeVi: 'Đọc giống "ch/x" nặng tiếng Việt hoặc chu môi quá nhiều.',
    });
  }

  if (hasDental) {
    pushTip({
      code: 'dental',
      titleVi: 'Âm đầu lưỡi phẳng (z / c / s)',
      mouthVi: 'Khép nhẹ hai hàm răng, đặt phẳng đầu lưỡi chạm mặt sau răng cửa trên; "z" giống "ch" không bật hơi, "c" bật hơi mạnh ("ts"), "s" xì gió đều.',
      mistakeVi: 'Nhầm lẫn z/c với zh/ch hoặc không bật hơi rõ ở chữ "c".',
    });
  }

  if (hasApical) {
    pushTip({
      code: 'apical',
      titleVi: 'Vần ẩn "-i" (zi / ci / si / zhi / chi / shi / ri)',
      mouthVi: 'Chữ "i" ở đây KHÔNG đọc là "i"! Chỉ giữ nguyên vị trí lưỡi của phụ âm đầu rồi ngân nhẹ tiếng "ư" ngắn trong cổ họng.',
      mistakeVi: 'Đọc thành "di / chi / si" có âm "i" cười như tiếng Việt.',
    });
  }

  if (hasAspirated) {
    pushTip({
      code: 'aspirated',
      titleVi: 'Âm bật hơi mạnh (p / t / k / q / ch / c)',
      mouthVi: 'Giữ tờ giấy mỏng trước miệng 5cm: khi đọc âm bật hơi, luồng gió phải thổi làm tờ giấy rung mạnh.',
      mistakeVi: 'Bật hơi yếu khiến người bản xứ nghe nhầm p↔b, t↔d, k↔g.',
    });
  }

  // Biến điệu thanh 3 liền nhau
  for (let i = 0; i < tones.length - 1; i++) {
    if (tones[i] === 3 && tones[i + 1] === 3) {
      pushTip({
        code: 'tone3-sandhi',
        titleVi: 'Biến điệu hai thanh 3 liền nhau (3+3 → 2+3)',
        mouthVi: 'Âm tiết thanh 3 đứng trước tự động đọc vút lên thành thanh 2 (giống dấu sắc), chỉ hạ sâu ở âm thanh 3 phía sau.',
        mistakeVi: 'Cố hạ giọng cả 2 chữ liên tiếp khiến câu bị nặng và đứt hơi.',
      });
      break;
    }
  }

  if (hasNeutral) {
    pushTip({
      code: 'neutral-tone',
      titleVi: 'Thanh nhẹ (không dấu)',
      mouthVi: 'Đọc thật ngắn, thả lỏng và nhẹ bằng nửa độ dài âm tiết chính phía trước, không nhấn mạnh.',
      mistakeVi: 'Đọc nặng và kéo dài âm cuối làm mất tự nhiên.',
    });
  }

  // Âm cụt đơn tiết thanh 4
  if (rawSyls.length === 1 && tones[0] === 4) {
    pushTip({
      code: 'short-tone4',
      titleVi: 'Âm đơn thanh 4 rơi dứt khoát (51)',
      mouthVi: 'Bắt đầu thật cao rồi thả rơi mạnh, gọn xuống đáy như giọng ra lệnh ngắn gọn ("đi!", "đúng!").',
      mistakeVi: 'Đọc ngang hoặc hạ quá chậm khiến dễ nhầm sang thanh 1 hoặc thanh 3.',
    });
  }

  // Lộ trình luyện đọc 3 bước chậm 0.62× -> 0.75× -> 1.0×
  const charArray = Array.from(cleanHz);
  const step1Text = isErhua
    ? `${charArray.slice(0, -1).join(' · ')} (+ 儿 cong lưỡi)`
    : charArray.join(' · ');
  const step1Speak = isErhua ? `${cleanHz.slice(0, -1)}，${cleanHz}` : charArray.join('，');

  const threeStepDrill: ArticulationStep[] = [
    {
      stepNum: 1,
      labelVi: 'Bước 1 · Tách từng âm siêu chậm (0.62×)',
      displayText: step1Text,
      rate: 0.62,
      speakText: step1Speak,
    },
    {
      stepNum: 2,
      labelVi: 'Bước 2 · Nối liền nhịp chậm (0.75×)',
      displayText: `${cleanHz} (${cleanPy})`,
      rate: 0.75,
      speakText: cleanHz,
    },
    {
      stepNum: 3,
      labelVi: 'Bước 3 · Tốc độ bản xứ tự nhiên (1.0×)',
      displayText: cleanHz,
      rate: 1.0,
      speakText: cleanHz,
    },
  ];

  const trapCount = tips.length;
  const difficultyLabelVi =
    isErhua || trapCount >= 3
      ? 'Âm khó · Nên luyện 3 bước'
      : trapCount >= 1
        ? 'Lưu ý khẩu hình'
        : 'Âm cơ bản';

  return {
    isHard: isErhua || trapCount >= 2,
    isErhua,
    trapCount,
    difficultyLabelVi,
    tips: tips.slice(0, 3),
    threeStepDrill,
  };
}

export function renderArticulationCoachHtml(hanzi: string, pinyin: string): string {
  const analysis = analyzeZhArticulation(hanzi, pinyin);
  if (analysis.tips.length === 0) return '';
  return `
    <div class="yc-articulation-box" data-articulation-coach style="margin-top:12px;padding:13px 15px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border-strong);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
        <span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">
          Huấn luyện khẩu hình · ${escapeHtml(analysis.difficultyLabelVi)}
        </span>
        <span style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">Bấm từng bước để nghe &amp; bắt chước</span>
      </div>
      <div style="display:grid;gap:7px;margin-bottom:10px;">
        ${analysis.tips
          .map(
            (t) => `
          <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
            <div style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(t.titleVi)}</div>
            <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.45;margin-top:2px;">${escapeHtml(t.mouthVi)}</div>
            <div style="font-size:11.5px;color:var(--ac-muted);margin-top:2px;">Hay nhầm: ${escapeHtml(t.mistakeVi)}</div>
          </div>
        `,
          )
          .join('')}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:7px;">
        ${analysis.threeStepDrill
          .map(
            (st) => `
          <button type="button" class="btn btn-sm btn-soft" data-artic-step-speak="${escapeHtml(st.speakText)}" data-artic-step-rate="${st.rate}" style="text-align:left;justify-content:flex-start;flex-direction:column;align-items:flex-start;height:auto;padding:8px 10px;gap:2px;">
            <span style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(st.labelVi)}</span>
            <span style="font-size:13px;font-weight:800;color:var(--ac-ink);">${escapeHtml(st.displayText)}</span>
          </button>
        `,
          )
          .join('')}
      </div>
    </div>
  `;
}
