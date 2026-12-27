/**
 * Internal, mastery-gated vocabulary assessment.
 * It does not claim to measure writing, speaking, general contextual proficiency,
 * or readiness for an external accredited exam.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Clock, Printer, RotateCcw, Volume2 } from 'lucide-react';
import { getCorpusMeta, type CompiledCorpus, type WorldRing } from '../core/types';
import { getLanguageBook } from '../core/languageRegistry';
import { stopHanziAudio } from '../core/audio';
import { withBase } from '../core/assetUrl';
import './examIntegrity.css';
import type { ProgressSnapshot } from '../core/worldStore';
import {
  buildExamPlan, EXAM_SKILLS, QUESTION_COUNT, QUESTIONS_PER_SKILL,
  SECONDS_PER_EXAM, SKILL_PASS_MIN, scoreExam,
  type ExamPlan, type ExamResponse, type ExamResponses, type ExamSkill,
} from '../core/examEngine';

interface ExamCertPanelProps {
  corpus: CompiledCorpus;
  progress: ProgressSnapshot;
  learnerName: string;
  audioRate: number;
  initialRing: WorldRing;
  onNotify: (msg: string) => void;
  onBack?: () => void;
}
const SKILL_LABEL_VI: Record<ExamSkill, string> = {
  reading: 'Nhận diện nghĩa',
  recall: 'Gợi nhớ từ',
  listening: 'Nghe & nhận diện',
};
type ListeningState = 'idle' | 'loading' | 'playing' | 'ready' | 'failed';

function randomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    return crypto.getRandomValues(new Uint32Array(1))[0] || 1;
  }
  return Date.now() >>> 0 || 1;
}

export function ExamCertPanel({
  corpus, progress, learnerName, audioRate, initialRing, onNotify, onBack,
}: ExamCertPanelProps) {
  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const book = useMemo(() => getLanguageBook(meta.lang), [meta.lang]);
  const [ring, setRing] = useState<WorldRing>(initialRing);
  const [seed, setSeed] = useState(randomSeed);
  const [session, setSession] = useState<ExamPlan | null>(null);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<ExamResponses>({});
  const [secondsLeft, setSecondsLeft] = useState(SECONDS_PER_EXAM);
  const [finished, setFinished] = useState(false);
  const [listenState, setListenState] = useState<ListeningState>('idle');

  const handledQuestions = useRef(new Set<string>());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioTimer = useRef<number | null>(null);
  const audioGeneration = useRef(0);
  const preview = useMemo(() => buildExamPlan(corpus, progress, ring, seed), [corpus, progress, ring, seed]);
  // A selected question list is frozen during an attempt, even if progress changes.
  const questions = session?.questions ?? [];
  const curQ = questions[qIdx] ?? null;
  const isListening = curQ?.skill === 'listening';

  const clearAudio = useCallback(() => {
    audioGeneration.current++;
    if (audioTimer.current !== null) {
      window.clearTimeout(audioTimer.current);
      audioTimer.current = null;
    }
    const audio = audioRef.current;
    audioRef.current = null;
    if (audio) {
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
  }, []);

  useEffect(() => {
    clearAudio();
    stopHanziAudio();
    handledQuestions.current.clear();
    setRing(meta.rings.includes(initialRing) ? initialRing : meta.rings[0]);
    setSeed(randomSeed());
    setSession(null);
    setQIdx(0);
    setAnswers({});
    setSecondsLeft(SECONDS_PER_EXAM);
    setFinished(false);
    setListenState('idle');
  }, [meta.lang, initialRing, clearAudio]); // deliberate reset on language switch only

  useEffect(() => {
    clearAudio();
    setListenState('idle');
    return clearAudio;
  }, [curQ?.id, clearAudio]);

  useEffect(() => {
    if (finished || !session) clearAudio();
    return clearAudio;
  }, [session, finished, clearAudio]);

  // Listening cannot be assessed until the actual audio finishes successfully.
  // No timer is charged during loading, playback, or equipment/network failure.
  const answerable = Boolean(curQ && (!isListening || listenState === 'ready'));
  useEffect(() => {
    if (!session || finished || !answerable) return;
    let lastSecond = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastSecond) / 1000);
      if (elapsed > 0) {
        lastSecond += elapsed * 1000;
        setSecondsLeft(prev => Math.max(0, prev - elapsed));
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [session, finished, answerable]);

  useEffect(() => {
    if (session && !finished && secondsLeft <= 0) {
      clearAudio();
      setFinished(true);
    }
  }, [session, finished, secondsLeft, clearAudio]);

  const playExamAudio = useCallback(() => {
    const path = curQ?.audioRelPath;
    if (!curQ || curQ.skill !== 'listening' || finished || !path || handledQuestions.current.has(curQ.id)) return;
    clearAudio();
    stopHanziAudio();
    setListenState('loading');
    const generation = audioGeneration.current;
    // The existing optional public mirror uses the canonical same-language MP3 host.
    const audioBase = (import.meta as unknown as { env?: { VITE_AUDIO_BASE_URL?: string } }).env?.VITE_AUDIO_BASE_URL?.replace(/\/$/, '');
    const audio = new Audio(audioBase ? audioBase + path : withBase(path));
    audioRef.current = audio;
    audio.preload = 'auto';
    // MS70 clips are already recorded at 0.70x. Preserve the learner's selected
    // accommodation without generating a different synthetic voice during assessment.
    const rate = Math.max(0.5, Math.min(1.25, Number.isFinite(audioRate) ? audioRate : 0.7));
    audio.playbackRate = path.includes('?v=ms70') ? Math.max(0.75, Math.min(1.45, rate / 0.7)) : rate;
    audio.preservesPitch = true;
    const fail = () => {
      if (audioGeneration.current !== generation) return;
      clearAudio();
      setListenState('failed');
    };
    audio.onplaying = () => {
      if (audioGeneration.current === generation) setListenState('playing');
    };
    audio.onended = () => {
      if (audioGeneration.current !== generation) return;
      clearAudio();
      setListenState('ready');
    };
    audio.onerror = fail;
    audioTimer.current = window.setTimeout(fail, 30_000);
    try {
      void audio.play().catch(fail);
    } catch {
      fail();
    }
  }, [curQ, clearAudio, finished, audioRate]);

  const startExam = (plan: ExamPlan) => {
    if (plan.reason || plan.questions.length !== QUESTION_COUNT) return;
    clearAudio();
    stopHanziAudio();
    handledQuestions.current.clear();
    setSession(plan);
    setQIdx(0);
    setAnswers({});
    setSecondsLeft(SECONDS_PER_EXAM);
    setFinished(false);
    setListenState('idle');
  };

  const returnToSetup = () => {
    clearAudio();
    handledQuestions.current.clear();
    setSession(null);
    setFinished(false);
    setQIdx(0);
    setAnswers({});
    setSecondsLeft(SECONDS_PER_EXAM);
    setListenState('idle');
    setSeed(randomSeed());
  };

  const advance = (response: ExamResponse) => {
    if (!curQ || finished || secondsLeft <= 0 || handledQuestions.current.has(curQ.id)) return;
    handledQuestions.current.add(curQ.id);
    clearAudio();
    const next = { ...answers, [curQ.id]: response };
    setAnswers(next);
    setListenState('idle');
    if (qIdx + 1 < questions.length) {
      setQIdx(i => i + 1);
    } else {
      setFinished(true);
      const result = scoreExam(questions, next);
      onNotify(result.complete
        ? 'Hoàn tất kiểm tra từ vựng: ' + result.totalCorrect + '/' + questions.length + '.'
        : 'Kiểm tra kết thúc. Có câu không đo được nên chưa đủ cơ sở kết luận đạt.');
    }
  };
  const handlePick = (value: string) => {
    if (!curQ || !answerable || !curQ.options.some(option => option.value === value)) return;
    advance({ status: 'answered', value });
  };

  useEffect(() => {
    if (!session || finished || !curQ) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key === ' ' && isListening && !(event.target instanceof HTMLElement && event.target.closest('button'))) {
        event.preventDefault();
        playExamAudio();
        return;
      }
      const index = ['1', '2', '3', '4'].indexOf(event.key);
      if (answerable && index >= 0 && curQ.options[index]) {
        event.preventDefault();
        handlePick(curQ.options[index].value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, finished, curQ, isListening, answerable, listenState, qIdx, answers, secondsLeft, playExamAudio]);

  const result = useMemo(() => scoreExam(questions, answers), [questions, answers]);
  const ringTitle = meta.ringNames[ring - 1] ?? 'Vòng ' + ring;

  return (
    <div className="bk-panel bk-exam-panel" data-testid="panel-exam">
      <div className="bk-page-head">
        <span className="bk-running-head">KIỂM TRA TỪ VỰNG NỘI BỘ · {book.nameVi}</span>
        {session && !finished ? (
          <div className="bk-head-actions">
            <span className="bk-pill-muted" aria-label={answerable ? 'Thời gian trả lời còn lại' : 'Tạm dừng giờ khi chờ âm thanh'}>
              <Clock size={12} /> {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
              {!answerable && isListening && ' · Tạm dừng'}
            </span>
            <button type="button" className="bk-mini-btn" data-testid="btn-exit-exam" onClick={returnToSetup}>Thoát đề</button>
          </div>
        ) : onBack ? (
          <button type="button" className="bk-mini-btn" data-testid="btn-exam-back" onClick={() => { clearAudio(); onBack(); }}>Quay lại</button>
        ) : null}
      </div>

      {!session ? (
        <div className="bk-exam-intro">
          <h3>Tự kiểm tra từ đã học · {book.nameVi}</h3>
          <p>
            12 câu trắc nghiệm, mỗi nhóm 4 câu: Nhận diện nghĩa, Gợi nhớ từ theo nghĩa, Nghe &amp; nhận diện.
            Thời gian trả lời 3 phút, tạm dừng trong lúc chờ phát âm; mỗi nhóm cần đúng ít nhất 3/4 để đạt mốc tự kiểm tra.
          </p>
          <p className="bk-privacy-note">
            Không phải đề chuẩn thi quốc tế, không cấp văn bằng hoặc chứng nhận năng lực.
            Nói, viết và khả năng sử dụng trong ngữ cảnh chưa được đo trong đề này.
          </p>
          <div className="bk-setting-group">
            <div className="bk-section-kicker">CHỌN VÒNG TỪ ĐÃ HỌC · KHÔNG PHẢI TRÌNH ĐỘ KHẢO THÍ</div>
            <div className="bk-ring-tabs">
              {meta.rings.map(r => (
                <button key={r} type="button" aria-pressed={ring === r} className={'bk-paper-chip' + (ring === r ? ' is-active' : '')}
                  onClick={() => setRing(r)}>{meta.ringNames[r - 1] ?? 'Vòng ' + r}</button>
              ))}
            </div>
          </div>
          <div className="bk-audit-summary" role="status" data-testid="exam-eligibility">
            <strong>{preview.eligible}</strong> từ đủ điều kiện về từ vựng thuộc vòng {ringTitle}; trong đó <strong data-testid="exam-audio-eligible">{preview.audioEligible}</strong> từ có âm thanh đủ điều kiện kiểm tra nghe. Đề chỉ đánh giá từ của vòng này; phương án nhiễu dùng từ đã học ở vòng này hoặc trước đó.
            {preview.reason && <p>{preview.reason}</p>}
          </div>
          <button type="button" className="bk-open-cta" data-testid="btn-start-exam" disabled={Boolean(preview.reason)} onClick={() => startExam(preview)}>
            <Award size={16} /> Bắt đầu kiểm tra
          </button>
        </div>
      ) : !finished && curQ ? (
        <div className="bk-exam-card" data-testid="exam-question-card" data-skill={curQ.skill}>
          <div className="bk-quiz-top">
            <span>Câu {qIdx + 1} / {questions.length} · <strong>{SKILL_LABEL_VI[curQ.skill]}</strong></span>
            <span>{ringTitle}</span>
          </div>
          <div className="bk-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={qIdx}>
            <div className="bk-progress-fill" style={{ width: (qIdx / questions.length) * 100 + '%' }} />
          </div>
          <div className="bk-exam-prompt">
            <span>{curQ.skill === 'reading' ? 'Chọn nghĩa tiếng Việt đúng của từ sau:' : curQ.skill === 'recall' ? 'Chọn từ tương ứng với nghĩa sau:' : 'Nghe xong mới chọn đáp án.'}</span>
            <strong lang={curQ.skill === 'reading' ? meta.bcp47 : 'vi'}>{curQ.promptMain}</strong>
            {isListening && (
              <>
                <button type="button" className="bk-mini-btn is-accent" data-testid="btn-exam-audio"
                  onClick={playExamAudio} disabled={listenState === 'loading' || listenState === 'playing'}>
                  <Volume2 size={13} /> {listenState === 'loading' ? 'Đang tải âm thanh…' : listenState === 'playing' ? 'Đang phát…' : listenState === 'ready' ? 'Nghe lại' : 'Phát âm thanh'}
                </button>
                <span role="status" data-testid="exam-audio-status">
                  {listenState === 'ready' ? 'Đã phát xong; bạn có thể trả lời.' : listenState === 'failed'
                    ? 'Không phát được tệp âm thanh. Giờ đang dừng; bạn có thể thử lại hoặc bỏ qua, không bị tính sai.'
                    : 'Giờ làm bài dừng cho tới khi âm thanh phát xong.'}
                </span>
                {listenState === 'failed' && (
                  <button type="button" className="bk-mini-btn" data-testid="btn-exam-skip-audio" onClick={() => advance({ status: 'audio-unavailable' })}>
                    Bỏ câu không đo được
                  </button>
                )}
              </>
            )}
          </div>
          <div className="bk-quiz-opts">
            {curQ.options.map((option, idx) => (
              <button key={option.value} type="button" className="bk-quiz-opt" data-testid={'exam-opt-' + idx}
                disabled={!answerable || secondsLeft <= 0} onClick={() => handlePick(option.value)}>
                <span className="bk-opt-key">{idx + 1}</span>
                <span className="bk-choice-content"><span lang={curQ.skill === 'reading' ? 'vi' : meta.bcp47}>{option.label}</span></span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bk-cert-result" data-testid="exam-cert-result">
          <div className={'bk-cert-frame' + (result.passed ? ' is-passed' : '')}>
            <div className="bk-cert-kicker"><Award size={15} /> KẾT QUẢ TỰ KIỂM TRA TỪ VỰNG</div>
            <h3>{learnerName || 'Học viên Mộc Thư'}</h3>
            <p className="bk-cert-sub">{book.bookNameVi} ({ringTitle}) · <strong>
              {result.complete ? (result.passed ? 'Đạt mốc tự kiểm tra' : 'Chưa đạt mốc tự kiểm tra') : 'Chưa đủ dữ liệu để kết luận'}
            </strong></p>
            <p>Đúng <strong>{result.totalCorrect}/{result.answered} câu đã chấm</strong>{result.pct !== null ? ' (' + result.pct + '% trên câu đã chấm)' : ''} · {result.unavailable} không đo được · {result.unattempted} chưa trả lời.</p>
            <div className="bk-cert-skills">
              {EXAM_SKILLS.map(skill => {
                const stat = result.skills[skill];
                return <span key={skill} className="bk-pill-muted">
                  {SKILL_LABEL_VI[skill]}: {stat.correct}/{stat.answered} đúng
                  {' · ' + (stat.answered === QUESTIONS_PER_SKILL ? (stat.correct >= SKILL_PASS_MIN ? 'Đạt' : 'Chưa đạt') : 'Chưa đủ mẫu')}
                </span>;
              })}
            </div>
            <p className="bk-cert-disclaimer">
              Đây là kết quả tham khảo trên máy cho các từ đã học, không phải giấy chứng nhận hay điểm chuẩn khảo thí.
              Không đánh giá nói, viết hoặc năng lực ngữ cảnh. Câu không phát được âm thanh không tính sai và không đủ cơ sở kết luận đạt.
            </p>
          </div>
          <div className="bk-privacy-actions">
            {result.complete && <button type="button" className="bk-mini-btn is-accent" onClick={() => window.print()}><Printer size={13} /> In kết quả tham khảo</button>}
            <button type="button" className="bk-mini-btn" onClick={returnToSetup}><RotateCcw size={13} /> Làm đề khác</button>
            {onBack && <button type="button" className="bk-mini-btn" data-testid="btn-exam-choose-ring" onClick={onBack}>Về hồ sơ</button>}
          </div>
        </div>
      )}

      <div className="bk-page-foot"><span>Trang tự kiểm tra</span><span>TỪ ĐÃ XÁC THỰC</span></div>
    </div>
  );
}
