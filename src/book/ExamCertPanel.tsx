/**
 * Multi-Skill Mock Exam & Honest Internal Certificate Panel (`src/book/ExamCertPanel.tsx`)
 * Supports all 8 languages (HSK 3.0, CEFR/IELTS, PTE/AU, JLPT, TOPIK, Thai, Goethe, DELF).
 * - Timed 12-question multi-skill test (Reading, Listening, Recall, Context Cloze)
 * - Anti-length-bias distractor selection + deterministic shuffle (zero answer leakage)
 * - Generates an honest Internal Completion Record with deterministic verification hash (never claims official govt diploma)
 */
import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Printer, RotateCcw, Volume2 } from 'lucide-react';
import { getCorpusMeta, type CompiledCorpus, type WorldRing } from '../core/types';
import { getLanguageBook } from '../core/languageRegistry';
import { playHanziAudio } from '../core/audio';
import { getLocalDateKey, type ProgressSnapshot } from '../core/worldStore';

interface ExamQuestion {
  id: string;
  atomId: string;
  skill: 'reading' | 'listening' | 'recall' | 'context';
  promptMain: string;
  promptSub?: string;
  audioText?: string;
  audioRelPath?: string;
  options: { label: string; sub?: string; value: string; correct: boolean }[];
}

interface ExamCertPanelProps {
  corpus: CompiledCorpus;
  progress: ProgressSnapshot;
  learnerName: string;
  audioRate: number;
  initialRing: WorldRing;
  onNotify: (msg: string) => void;
}

function hashCodeHex(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).toUpperCase();
}

function buildExamQuestions(corpus: CompiledCorpus, ring: WorldRing, seed: number): ExamQuestion[] {
  const ringAtoms = corpus.lessons
    .filter((l) => l.r <= ring)
    .flatMap((l) => l.w)
    .filter((id, idx, arr) => Boolean(corpus.atoms[id]) && arr.indexOf(id) === idx);
  if (ringAtoms.length < 4) return [];

  const targetCount = Math.min(12, ringAtoms.length);
  const stride = Math.max(1, Math.floor(ringAtoms.length / targetCount));
  const selectedIds: string[] = [];
  for (let i = 0; i < targetCount; i++) {
    selectedIds.push(ringAtoms[(seed * 7 + i * stride) % ringAtoms.length]);
  }

  const skills: ExamQuestion['skill'][] = ['reading', 'listening', 'recall', 'context'];

  return selectedIds.map((id, idx) => {
    const atom = corpus.atoms[id];
    const shortV = atom.v.split(/[;,]/)[0].trim();
    let skill = skills[idx % skills.length];
    if (skill === 'context' && (!atom.ex?.[0] || !atom.ex[0].toLowerCase().includes(id.toLowerCase()))) {
      skill = 'reading';
    }

    const byMeaning = skill === 'reading';
    const targetLen = byMeaning ? shortV.length : id.length;

    const cands = ringAtoms
      .filter((cid) => cid !== id && Boolean(corpus.atoms[cid]))
      .sort((a, b) => {
        const la = byMeaning ? corpus.atoms[a].v.split(/[;,]/)[0].trim().length : a.length;
        const lb = byMeaning ? corpus.atoms[b].v.split(/[;,]/)[0].trim().length : b.length;
        return Math.abs(la - targetLen) - Math.abs(lb - targetLen);
      });

    const seen = new Set<string>([(byMeaning ? shortV : id).toLowerCase()]);
    const opts: { label: string; sub?: string; value: string; correct: boolean }[] = [
      { label: byMeaning ? shortV : id, sub: byMeaning ? undefined : atom.p, value: id, correct: true },
    ];
    for (const cid of cands) {
      if (opts.length >= 4) break;
      const ca = corpus.atoms[cid];
      const lbl = byMeaning ? ca.v.split(/[;,]/)[0].trim() : cid;
      if (!lbl || seen.has(lbl.toLowerCase())) continue;
      seen.add(lbl.toLowerCase());
      opts.push({ label: lbl, sub: byMeaning ? undefined : ca.p, value: cid, correct: false });
    }

    // Deterministic rotation to eliminate position bias
    const rot = (seed + idx * 3 + id.charCodeAt(0)) % Math.max(1, opts.length);
    const shuffled = [...opts.slice(rot), ...opts.slice(0, rot)];

    if (skill === 'listening') {
      return {
        id: `ex-${idx}-${id}`,
        atomId: id,
        skill,
        promptMain: 'Nghe phát âm và chọn đúng từ mục tiêu:',
        promptSub: `Gợi ý nghĩa: ${shortV}`,
        audioText: id,
        audioRelPath: atom.a,
        options: shuffled,
      };
    }
    if (skill === 'context' && atom.ex) {
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const masked = atom.ex[0].replace(new RegExp(escaped, 'i'), '〔 ＿＿ 〕');
      return {
        id: `ex-${idx}-${id}`,
        atomId: id,
        skill,
        promptMain: masked,
        promptSub: atom.ex[2] || shortV,
        audioText: atom.ex[0],
        audioRelPath: atom.ex[3],
        options: shuffled,
      };
    }
    if (skill === 'recall') {
      return {
        id: `ex-${idx}-${id}`,
        atomId: id,
        skill,
        promptMain: shortV,
        promptSub: atom.hv ? `${atom.hv}` : undefined,
        options: shuffled,
      };
    }
    return {
      id: `ex-${idx}-${id}`,
      atomId: id,
      skill: 'reading',
      promptMain: id,
      promptSub: atom.p,
      audioText: id,
      audioRelPath: atom.a,
      options: shuffled,
    };
  });
}

const SKILL_LABEL_VI: Record<ExamQuestion['skill'], string> = {
  reading: 'Đọc hiểu',
  listening: 'Nghe hiểu',
  recall: 'Gợi nhớ',
  context: 'Ngữ cảnh',
};

export function ExamCertPanel({
  corpus,
  progress,
  learnerName,
  audioRate,
  initialRing,
  onNotify,
}: ExamCertPanelProps) {
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const book = useMemo(() => getLanguageBook(meta.lang), [meta.lang]);
  const [ring, setRing] = useState<WorldRing>(initialRing);
  const [seed, setSeed] = useState(1);
  const [started, setStarted] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { picked: string; correct: boolean; skill: ExamQuestion['skill'] }>>({});
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [finished, setFinished] = useState(false);

  const questions = useMemo(() => buildExamQuestions(corpus, ring, seed), [corpus, ring, seed]);
  const curQ = questions[qIdx] ?? null;

  useEffect(() => {
    if (!started || finished) return;
    const tid = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setFinished(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(tid);
  }, [started, finished]);

  const startNewExam = (targetRing: WorldRing) => {
    setRing(targetRing);
    setSeed((s) => s + 1);
    setQIdx(0);
    setAnswers({});
    setSecondsLeft(180);
    setFinished(false);
    setStarted(true);
  };

  const handlePick = (optVal: string, correct: boolean) => {
    if (!curQ || finished) return;
    const nextAnswers = {
      ...answers,
      [curQ.id]: { picked: optVal, correct, skill: curQ.skill },
    };
    setAnswers(nextAnswers);
    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
    } else {
      setFinished(true);
      const score = Object.values(nextAnswers).filter((x) => x.correct).length;
      onNotify(`Hoàn tất bài thi thử ${book.examSystemLabel}: ${score}/${questions.length} câu đúng.`);
    }
  };

  const totalCorrect = Object.values(answers).filter((a) => a.correct).length;
  const pct = questions.length > 0 ? Math.round((totalCorrect / questions.length) * 100) : 0;
  const passed = pct >= 75;
  const ringTitle = meta.ringNames[ring - 1] ?? `Vòng ${ring}`;
  const certCode = useMemo(
    () =>
      `MT-${meta.lang.toUpperCase()}-R${ring}-${hashCodeHex(
        `${learnerName || 'HOCVIEN'}|${meta.lang}|${ring}|${totalCorrect}/${questions.length}|${getLocalDateKey()}`,
      ).slice(0, 10)}`,
    [meta.lang, ring, learnerName, totalCorrect, questions.length],
  );

  const skillBreakdown = useMemo(() => {
    const out: Record<ExamQuestion['skill'], { ok: number; total: number }> = {
      reading: { ok: 0, total: 0 },
      listening: { ok: 0, total: 0 },
      recall: { ok: 0, total: 0 },
      context: { ok: 0, total: 0 },
    };
    for (const q of questions) {
      out[q.skill].total++;
      if (answers[q.id]?.correct) out[q.skill].ok++;
    }
    return out;
  }, [questions, answers]);

  return (
    <div className="bk-panel bk-exam-panel" data-testid="panel-exam">
      <div className="bk-page-head">
        <span className="bk-running-head">THI THỬ & CHỨNG NHẬN NỘI BỘ · {book.examSystemLabel}</span>
        {started && !finished && (
          <span className="bk-pill-muted">
            <Clock size={12} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
          </span>
        )}
      </div>

      {!started ? (
        <div className="bk-exam-intro">
          <h3>Đánh giá tổng hợp 4 kỹ năng ({book.nameVi})</h3>
          <p>
            12 câu hỏi có bấm giờ (3 phút): Đọc hiểu, Nghe hiểu, Gợi nhớ và Ngữ cảnh. Đạt từ <strong>75%</strong> sẽ cấp{' '}
            <strong>Chứng nhận năng lực nội bộ Tủ Sách Mộc Thư</strong> kèm mã xác minh (không thay thế bằng cấp khảo thí quốc gia).
          </p>

          <div className="bk-setting-group">
            <div className="bk-section-kicker">CHỌN CẤP ĐỘ THI THỬ</div>
            <div className="bk-ring-tabs">
              {meta.rings.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`bk-paper-chip ${ring === r ? 'is-active' : ''}`}
                  onClick={() => setRing(r)}
                >
                  {meta.ringNames[r - 1] ?? `Vòng ${r}`}
                </button>
              ))}
            </div>
          </div>

          <div className="bk-audit-summary">
            Hồ sơ hiện tại của cuốn {book.nameVi}: <strong>{progress.verifiedAtoms.length}</strong> từ đã xác thực ·{' '}
            <strong>{progress.completedLessonIds.length}</strong> bài hoàn tất.
          </div>

          <button
            type="button"
            className="bk-open-cta"
            data-testid="btn-start-exam"
            onClick={() => startNewExam(ring)}
          >
            <Award size={16} /> Bắt đầu thi thử {meta.ringNames[ring - 1] ?? `Vòng ${ring}`}
          </button>
        </div>
      ) : !finished && curQ ? (
        <div className="bk-exam-card" data-testid="exam-question-card">
          <div className="bk-quiz-top">
            <span>
              Câu {qIdx + 1} / {questions.length} · <strong>{SKILL_LABEL_VI[curQ.skill]}</strong>
            </span>
            <span>{ringTitle}</span>
          </div>
          <div className="bk-progress-track">
            <div className="bk-progress-fill" style={{ width: `${((qIdx + 1) / questions.length) * 100}%` }} />
          </div>

          <div className="bk-exam-prompt">
            <strong lang={meta.bcp47}>{curQ.promptMain}</strong>
            {curQ.promptSub && <span>{curQ.promptSub}</span>}
            {curQ.audioText && (
              <button
                type="button"
                className="bk-mini-btn is-accent"
                onClick={() =>
                  playHanziAudio(curQ.audioText!, curQ.audioRelPath, corpus.audioBaseUrl, audioRate, `exam:${curQ.id}`, meta.bcp47)
                }
              >
                <Volume2 size={13} /> Nghe phát âm
              </button>
            )}
          </div>

          <div className="bk-quiz-opts">
            {curQ.options.map((opt, idx) => (
              <button
                key={`${opt.value}-${idx}`}
                type="button"
                className="bk-quiz-opt"
                data-testid={`exam-opt-${idx}`}
                onClick={() => handlePick(opt.value, opt.correct)}
              >
                <span className="bk-opt-key">{idx + 1}</span>
                <span className="bk-choice-content">
                  <span lang={curQ.skill === 'reading' ? 'vi' : meta.bcp47}>{opt.label}</span>
                  {curQ.skill !== 'listening' && opt.sub && (
                    <small className="bk-choice-sub">{opt.sub}</small>
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bk-cert-result" data-testid="exam-cert-result">
          <div className={`bk-cert-frame ${passed ? 'is-passed' : ''}`}>
            <div className="bk-cert-kicker">
              <Award size={15} /> {passed ? 'CHỨNG NHẬN NĂNG LỰC NỘI BỘ · TỦ SÁCH MỘC THƯ' : 'KẾT QUẢ THI THỬ ĐÁNH GIÁ'}
            </div>
            <h3>{learnerName || 'Học viên Mộc Thư'}</h3>
            <p className="bk-cert-sub">
              {book.bookNameVi} ({ringTitle}) — Điểm: <strong>{totalCorrect}/{questions.length} ({pct}%)</strong>
            </p>
            <div className="bk-cert-skills">
              {(Object.entries(skillBreakdown) as [ExamQuestion['skill'], { ok: number; total: number }][]).map(
                ([sk, stat]) =>
                  stat.total > 0 && (
                    <span key={sk} className="bk-pill-muted">
                      {SKILL_LABEL_VI[sk]}: {stat.ok}/{stat.total}
                    </span>
                  ),
              )}
            </div>
            {passed ? (
              <div className="bk-cert-verify">
                <CheckCircle2 size={14} /> Mã xác minh nội bộ: <code>{certCode}</code> · Ngày cấp: {getLocalDateKey()}
              </div>
            ) : (
              <p className="bk-privacy-note">
                Cần đạt từ 75% trở lên để cấp chứng nhận nội bộ. Hãy ôn thêm ở Phòng Sửa Lỗi và FSRS-5 rồi thi lại nhé.
              </p>
            )}
            <p className="bk-cert-disclaimer">
              Lưu ý minh bạch: Chứng nhận này ghi nhận quá trình tự học trong Tủ Sách Mộc Thư, không phải văn bằng khảo thí quốc gia.
            </p>
          </div>

          <div className="bk-privacy-actions">
            {passed && (
              <button type="button" className="bk-mini-btn is-accent" onClick={() => window.print()}>
                <Printer size={13} /> In chứng nhận
              </button>
            )}
            <button type="button" className="bk-mini-btn" onClick={() => startNewExam(ring)}>
              <RotateCcw size={13} /> Làm đề mới
            </button>
          </div>
        </div>
      )}

      <div className="bk-page-foot">
        <span>Trang thi thử</span>
        <span>{book.examSystemLabel}</span>
      </div>
    </div>
  );
}
