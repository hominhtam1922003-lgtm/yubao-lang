/**
 * Bộ Chấm Phát Âm Từng Từ / Âm Tiết (`pronunciationCoach.ts`):
 * - Đối chiếu câu mẫu với chuỗi ASR nhận diện ở mức từng từ (EN) hoặc từng âm tiết/chữ (JA/ZH).
 * - Đánh dấu xanh (chuẩn) · vàng (gần đúng) · đỏ (thiếu/nhầm) và chỉ ra lỗi phát âm điển hình của người Việt.
 */
import type { ActiveLanguage } from './db';
import { levenshtein } from './translationGrader';
import { escapeHtml } from '../utils/html';

export interface PronTokenResult {
  token: string;
  status: 'hit' | 'near' | 'miss';
  heard?: string;
}

export interface PronunciationReport {
  scorePct: number;
  tokens: PronTokenResult[];
  tipVi: string;
}

function tokenizeForPron(lang: ActiveLanguage, text: string): string[] {
  if (lang === 'en') {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }
  const clean = text.replace(/[。、！？「」『』・.,!?\s]/g, '');
  return Array.from(clean);
}

export function evaluatePronunciation(
  lang: ActiveLanguage,
  expected: string,
  transcript: string,
): PronunciationReport {
  const expToks = tokenizeForPron(lang, expected);
  const gotToks = tokenizeForPron(lang, transcript);
  if (expToks.length === 0) {
    return { scorePct: 100, tokens: [], tipVi: 'Phát âm rõ ràng.' };
  }
  if (gotToks.length === 0) {
    return {
      scorePct: 0,
      tokens: expToks.map((token) => ({ token, status: 'miss' as const })),
      tipVi: 'Máy chưa nghe được tiếng rõ ràng. Hãy bấm micro và đọc to, chậm hơn.',
    };
  }

  // Căn chỉnh tuần tự bằng LCS (tôn trọng đúng thứ tự từ/âm tiết, KHÔNG chấm đếm túi từ lộn xộn!)
  const n = expToks.length;
  const m = gotToks.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] =
        expToks[i] === gotToks[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const matchedExpToGot = new Map<number, number>();
  const usedGot = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (expToks[i] === gotToks[j]) {
      matchedExpToGot.set(i, j);
      usedGot.add(j);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const results: PronTokenResult[] = [];
  let points = 0;

  for (let idx = 0; idx < n; idx++) {
    const tok = expToks[idx];
    const hitGotIdx = matchedExpToGot.get(idx);
    if (hitGotIdx !== undefined) {
      points += 1;
      results.push({ token: tok, status: 'hit', heard: gotToks[hitGotIdx] });
      continue;
    }
    // Gần đúng (sai 1 âm/chữ cái gần vị trí tương ứng cho từ tiếng Anh dài >= 4)
    if (lang === 'en' && tok.length >= 4) {
      const nearIdx = gotToks.findIndex(
        (g, gIdx) => !usedGot.has(gIdx) && Math.abs(gIdx - idx) <= 1 && levenshtein(g, tok) <= 1,
      );
      if (nearIdx >= 0) {
        usedGot.add(nearIdx);
        points += 0.6;
        results.push({ token: tok, status: 'near', heard: gotToks[nearIdx] });
        continue;
      }
    }
    results.push({ token: tok, status: 'miss' });
  }

  // Phạt từ đọc thừa để tránh đọc bừa một câu dài vẫn đạt điểm cao
  const denom = Math.max(n, m);
  const scorePct = Math.round((points / denom) * 100);
  const missed = results.filter((r) => r.status !== 'hit').map((r) => r.token);

  let tipVi = 'Phát âm rất rõ ràng và tự nhiên!';
  if (scorePct < 100) {
    if (lang === 'en') {
      const hasTh = missed.some((w) => w.includes('th'));
      const hasEnding = missed.some((w) => /(s|ed|t|d|k)$/.test(w));
      if (hasTh) {
        tipVi = 'Chú ý đặt nhẹ đầu lưỡi giữa hai răng cho âm "th" (/θ/ hoặc /ð/) ở các từ tô màu.';
      } else if (hasEnding) {
        tipVi = 'Người Việt hay nuốt phụ âm cuối (-s, -ed, -t, -d). Hãy bật rõ âm đuôi các từ tô đỏ/vàng nhé.';
      } else {
        tipVi = `Thử đọc chậm hơn và nhấn rõ trọng âm vào: ${missed.slice(0, 3).join(', ')}.`;
      }
    } else if (lang === 'ja') {
      tipVi = 'Chú ý đọc đều nhịp từng âm tiết (mora), giữ rõ trường âm và trợ từ (は · が · を · に · で).';
    } else {
      tipVi = 'Chú ý giữ rõ 4 thanh điệu tiếng Trung, đặc biệt thanh 3 xuống sâu và thanh 4 dứt khoát.';
    }
  }

  return { scorePct, tokens: results, tipVi };
}

export function renderPronunciationReportHtml(report: PronunciationReport, lang: ActiveLanguage): string {
  const pills = report.tokens
    .map((t) => {
      const style =
        t.status === 'hit'
          ? 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border:1px solid var(--ac-brand);'
          : t.status === 'near'
            ? 'background:var(--ac-gold-soft);color:var(--ac-gold-deep);border:1px solid var(--ac-gold);'
            : 'background:var(--ac-err-soft);color:var(--ac-err-deep);border:1px solid var(--ac-err);';
      return `<span style="display:inline-block;padding:3px 8px;border-radius:8px;font-size:14px;font-weight:800;${style}" title="${t.heard ? `Máy nghe: ${escapeHtml(t.heard)}` : 'Chưa rõ âm này'}">${escapeHtml(t.token)}</span>`;
    })
    .join(lang === 'en' ? ' ' : '');

  return `
    <div style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;text-align:left;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">Phân tích phát âm từng từ</span>
        <span class="yw-room-pill" style="padding:2px 9px;font-size:11.5px;">Độ khớp: ${report.scorePct}%</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">${pills}</div>
      <div style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;">${escapeHtml(report.tipVi)}</div>
    </div>
  `;
}
