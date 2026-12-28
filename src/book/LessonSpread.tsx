import {getStorageOwnerRevision} from '../core/storageOwner';
import { withBase } from '../core/assetUrl';
import { isAtomAudioPending } from '../core/audioReviewPolicy';
import { isTtsPolicyLearningOnlyPath } from '../core/humanLearningAudio';
import { createQuizListeningGate } from '../core/quizListeningGate';
import { useEffect, useMemo, useRef, useState } from 'react';
import { verifiedStudyAtoms, standardRecordedStudyAtoms, inspectSentence, safeAnnotation, safeKoreanStudyGloss, exactComponents, isUsableExample, safeStudyMetadata, studyWordMetadata, exposedStudyComponents, safeStudyPreviewGloss, safeStudyRetryHint } from '../core/lessonIntegrity';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Keyboard,
  Lightbulb,
  Lock,
  List,
  Mic,
  MicOff,
  PenTool,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import {
  FOREST_LANGUAGES,
  getCorpusMeta,
  type CompiledCorpus,
  type CompiledLesson,
  type LessonVisualStatus,
} from '../core/types';
import {
  buildZeroLeakQuiz,quizMasteredForLesson,curatedQuizDonorReadiness,QUIZ_DONOR_REQUIRED,
  exactTypedRecall,
  isCoverageSingletonTypedLesson,
  cleanShortGloss,
  extractCjk,
  getAtomComponents,
  type ProgressSnapshot,
  type QuizQuestion,
} from '../core/worldStore';
import {
  playHanziAudio,
  playHanziAudioAsync,
  preloadPaddedAudio,
  stopHanziAudio,
  subscribeAudioState,
} from '../core/audio';
import { playBookChime } from '../core/pageSound';
import { startLanguageMicSession, startLocalRecordingSession, type MicResult } from '../core/speechMic';
import {
  buildContrastiveFeedback,
  findDecayingRootPrerequisites,
} from '../core/adaptiveEngine';
import { PAPER_TONES, type LearnerProfile, type PaperTone } from '../core/profileStore';
import { MagneticButton } from './LuxuryMotionFX';
import { StudyAudioPlayer, type StudyAudioPlayerHandle } from './StudyAudioPlayer';
import { AudioRateSelect } from './AudioRateSelect';
import { CatalogAudioNotice } from './CatalogAudioNotice';
import { readLearningDraft, saveLearningDraft, initialStudyIndex, readStudyPhonetics, saveStudyPhonetics } from '../core/studySession';

/** Lenient comparison for an allowed reading aid only, never for written spelling. */
function normalizeRecallInput(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:'"()（）【】\-_/·\s]+/g, '')
    .toLowerCase();
}


function writtenRecallKey(raw: string): string {
  return String(raw || '').normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
function allowsPhoneticRecall(corpus: CompiledCorpus, atom: QuizQuestion['atom']): boolean {
  const lang = corpus.lang ?? 'zh';
  return (lang === 'zh' || lang === 'ja' || lang === 'ko' || lang === 'th') &&
    !atom.readingReview && !atom.audioReview;
}
function optionalTypedRecall(raw: string, q: QuizQuestion, corpus: CompiledCorpus): boolean {
  const written = writtenRecallKey(raw);
  if (!written) return false;
  if (written === writtenRecallKey(q.atomId)) return true;
  // Latin books assess the written word, not an IPA/diacritic-stripped alias.
  // Script-specific reading scaffolds retain their old tolerant comparison.
  if (!allowsPhoneticRecall(corpus, q.atom)) return false;
  const reading = normalizeRecallInput(q.atom.p || '');
  if (!reading || normalizeRecallInput(raw) !== reading) return false;
  // Never interpret a different actual written vocabulary item as a phonetic aid.
  return !Object.keys(corpus.atoms).some(id => id !== q.atomId && writtenRecallKey(id) === written);
}

interface LessonSpreadProps {
  corpus: CompiledCorpus;
  lesson: CompiledLesson;
  lessonStatus: LessonVisualStatus;
  progress: ProgressSnapshot;
  profile: LearnerProfile;
  prevLesson: CompiledLesson | null;
  nextLesson: CompiledLesson | null;
  nextLessonUnlocked: boolean;
  replayMode: boolean;
  forceTeaching: boolean;
  requestedWordId: string | null;
  onRestartLesson: () => void;
  onComplete: (lesson: CompiledLesson) => number | false;
  onRecordConfusion?: (expectedId: string, wrongPickedId: string) => void;
  onToggleBookmark: (atomId: string) => void;
  onBackToToc: () => void;
  returnToTopic?:boolean;
  onSelectPaperTone: (tone: PaperTone) => void;
  onChangeAudioRate?: (rate: number) => void;
  onTurnToLesson: (target: CompiledLesson, dir: 'next' | 'prev') => void;
}

function detectMandarinTone(pinyinStr: string): { tone: 1 | 2 | 3 | 4 | 5; label: string; path: string } | null {
  const firstSyllable = String(pinyinStr || '').trim().split(/\s+/)[0] || '';
  if (!firstSyllable) return null;
  if (/[āēīōūǖ]/.test(firstSyllable)) {
    return { tone: 1, label: 'Thanh 1 · Ngang 55', path: 'M 2 4 L 22 4' };
  }
  if (/[áéíóúǘ]/.test(firstSyllable)) {
    return { tone: 2, label: 'Thanh 2 · Lên 35', path: 'M 2 12 L 22 3' };
  }
  if (/[ǎěǐǒǔǚ]/.test(firstSyllable)) {
    return { tone: 3, label: 'Thanh 3 · Vòng 214', path: 'M 2 9 Q 10 15 22 6' };
  }
  if (/[àèìòùǜ]/.test(firstSyllable)) {
    return { tone: 4, label: 'Thanh 4 · Xuống 51', path: 'M 2 3 L 22 14' };
  }
  return { tone: 5, label: 'Thanh nhẹ', path: 'M 10 8 A 2 2 0 1 0 14 8 A 2 2 0 1 0 10 8' };
}

function detectToneSandhi(hanzi: string, pinyinStr: string): string | null {
  const syls = String(pinyinStr || '').trim().split(/\s+/).filter(Boolean);
  if (syls.length < 2) return null;
  const isT3 = (s: string) => /[ǎěǐǒǔǚ]/.test(s);
  const isT4 = (s: string) => /[àèìòùǜ]/.test(s);
  for (let i = 0; i < syls.length - 1; i++) {
    if (isT3(syls[i]) && isT3(syls[i + 1])) {
      return `Biến điệu thanh 3: hai thanh 3 liền nhau (${syls[i]} + ${syls[i + 1]}), khi đọc tự nhiên âm đầu nâng thành thanh 2!`;
    }
  }
  if (hanzi.startsWith('不') && isT4(syls[1])) {
    return 'Biến điệu chữ 不: đứng trước thanh 4, 「不」đổi từ bù sang thanh 2 (bú).';
  }
  if (hanzi.startsWith('一') && syls.length >= 2) {
    return isT4(syls[1])
      ? 'Biến điệu chữ 一: đứng trước thanh 4, 「一」đổi từ yī sang thanh 2 (yí).'
      : 'Biến điệu chữ 一: đứng trước thanh 1/2/3, 「一」đổi từ yī sang thanh 4 (yì).';
  }
  return null;
}

const KO_L = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const KO_V = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const KO_T = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

function decomposeHangulJamo(word: string): string | null {
  const parts: string[] = [];
  for (const ch of word) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const s = code - 0xac00;
      const l = Math.floor(s / 588);
      const v = Math.floor((s % 588) / 28);
      const t = s % 28;
      parts.push(t > 0 ? `${KO_L[l]}+${KO_V[v]}+${KO_T[t]}` : `${KO_L[l]}+${KO_V[v]}`);
    }
  }
  return parts.length > 0 && parts.length <= 4 ? parts.join(' · ') : null;
}

function detectGermanGender(word: string): { cls: string; label: string } | null {
  if (/^der\s/i.test(word)) return { cls: 'is-de-m', label: 'der · Giống đực' };
  if (/^die\s/i.test(word)) return { cls: 'is-de-f', label: 'die · Giống cái' };
  if (/^das\s/i.test(word)) return { cls: 'is-de-n', label: 'das · Giống trung' };
  return null;
}

function detectFrenchGender(word: string): { cls: string; label: string } | null {
  if (/^le\s/i.test(word)) return { cls: 'is-fr-m', label: 'le · Giống đực' };
  if (/^la\s/i.test(word)) return { cls: 'is-fr-f', label: 'la · Giống cái' };
  if (/^l[’']/i.test(word)) return { cls: 'is-fr-e', label: 'l’ · Lược âm' };
  return null;
}

function detectThaiToneBadge(hvStr: string): { cls: string; label: string; path: string } | null {
  if (/Thanh ngang/i.test(hvStr)) return { cls: 'is-t1', label: 'Thanh ngang', path: 'M2 9 L22 9' };
  if (/Thanh huyền/i.test(hvStr)) return { cls: 'is-t2', label: 'Thanh huyền', path: 'M2 11 Q12 13 22 15' };
  if (/Thanh rơi/i.test(hvStr)) return { cls: 'is-t4', label: 'Thanh rơi', path: 'M2 5 Q11 3 22 15' };
  if (/Thanh cao/i.test(hvStr)) return { cls: 'is-t1', label: 'Thanh cao', path: 'M2 7 Q12 4 22 2' };
  if (/Thanh hỏi/i.test(hvStr)) return { cls: 'is-t3', label: 'Thanh hỏi', path: 'M2 12 Q11 16 22 3' };
  return null;
}

const BRIDGE_TEXT: Record<CompiledLesson['bt'], string> = {
  root: 'Khởi điểm gốc rễ Tầng 1',
  coocc: 'Ôn nối với từ đã học ở trang liền trước',
  rad: 'Nối cầu cùng bộ thủ với trang liền trước',
  shared: 'Nối cầu chung chữ gốc từ trang liền trước',
  anchor: 'Neo vững vào chữ đơn đã học ở tầng dưới',
};

export function LessonSpread({
  corpus,
  lesson,
  lessonStatus,
  progress,
  profile,
  prevLesson,
  nextLesson,
  nextLessonUnlocked,
  replayMode,
  forceTeaching,
  requestedWordId,
  onRestartLesson,
  onComplete,
  onRecordConfusion,
  onToggleBookmark,
  onBackToToc,
  returnToTopic=false,
  onSelectPaperTone,
  onChangeAudioRate,
  onTurnToLesson,
}: LessonSpreadProps) {
  // App keys this component by profile, book, lesson and explicit attempt.
  // A valid draft can only restore navigation/teaching checks, not actual mastery.
  const [initialDraft] = useState(() => {
    if (forceTeaching || replayMode || ['verified','due'].includes(lessonStatus)) return null;
    return readLearningDraft(profile.profileId, profile.lang, lesson, verifiedStudyAtoms(corpus,progress));
  });
  const [initialIdx] = useState(() =>
    initialStudyIndex(lesson, requestedWordId, initialDraft, verifiedStudyAtoms(corpus,progress), forceTeaching));
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [showStroke, setShowStroke] = useState(false);
  const [showWritePad, setShowWritePad] = useState(false);
  const [writeMode, setWriteMode] = useState<'type' | 'draw'>('type');
  const [typeInput, setTypeInput] = useState('');
  const [typeMatched, setTypeMatched] = useState(false);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [previewCompoundId, setPreviewCompoundId] = useState<string | null>(null);
  const [mobilePane, setMobilePane] = useState<'study' | 'practice'>('study');
  // Contextual jumps must still navigate when the pages are stacked but neither
  // page is hidden (641–900 CSS px). Keep the narrow tab and desktop behavior.
  const studyPageRef = useRef<HTMLElement>(null);
  const practicePageRef = useRef<HTMLElement>(null);
  const jumpToMobilePane = (pane: 'study' | 'practice') => {
    setMobilePane(pane);
    if (!window.matchMedia?.('(max-width: 900px)').matches || window.matchMedia('(max-width: 640px)').matches) return;
    const target = pane === 'study' ? studyPageRef.current : practicePageRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'auto' });
  };
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [shadowCue, setShadowCue] = useState<{ step: 1 | 2 | 3; text: string } | null>(null);
  const playAllTimersRef = useRef<number[]>([]);
  const shadowRunIdRef = useRef(0);
  const [micState, setMicState] = useState<MicResult | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const stopMicRef = useRef<(() => void) | null>(null);
  const finishRecordingRef = useRef<(() => void) | null>(null);
  const micGenerationRef = useRef(0);
  const micReplayRef = useRef<HTMLAudioElement | null>(null);
  const podcastRef = useRef<StudyAudioPlayerHandle | null>(null);
  const stopPodcast = () => podcastRef.current?.stop();
  const micBlobUrlRef = useRef<string | null>(null);

  const stopMicReplay = () => {
    if (micReplayRef.current) {
      try {
        micReplayRef.current.pause();
        micReplayRef.current.currentTime = 0;
        micReplayRef.current.onended = null;
        micReplayRef.current.removeAttribute('src');
        micReplayRef.current.load();
      } catch {
        // ignore
      }
      micReplayRef.current = null;
    }
  };

  const revokeMicBlobUrl = (keepUrl?: string) => {
    if (micBlobUrlRef.current && micBlobUrlRef.current !== keepUrl) {
      try {
        URL.revokeObjectURL(micBlobUrlRef.current);
      } catch {
        // ignore
      }
      micBlobUrlRef.current = null;
    }
  };

  const cancelMicSession = (reset = true) => {
    micGenerationRef.current++;
    stopMicRef.current?.();
    stopMicRef.current = null;
    finishRecordingRef.current = null;
    stopMicReplay();
    revokeMicBlobUrl();
    if (reset) { setMicState(null); setMicLevel(0); }
  };

  const meta = useMemo(() => getCorpusMeta(corpus), [corpus]);
  const activeLangSpec = FOREST_LANGUAGES.find((l) => l.id === meta.lang) ?? FOREST_LANGUAGES[0];
  const isCjkLike = meta.lang === 'zh' || meta.lang === 'ja';
  const speak = (text: string, audioRelPath?: string, rate = profile.audioRate, keyOverride?: string) =>
    {
      const contextId = keyOverride?.startsWith('ex:') || keyOverride?.startsWith('qcloze:') ? keyOverride.slice(keyOverride.indexOf(':') + 1) : undefined;
      if (isAtomAudioPending(corpus.atoms[text]) || (contextId && isAtomAudioPending(corpus.atoms[contextId]))) return;
      stopPodcast();
      if (stopMicRef.current) cancelMicSession();
      else stopMicReplay();
      playHanziAudio(text, audioRelPath, corpus.audioBaseUrl, rate, keyOverride, meta.bcp47);
    };

  const decayingRoots = useMemo(
    () => findDecayingRootPrerequisites(lesson, progress, corpus),
    [lesson, progress, corpus],
  );

  // Practice phase on the right page
  const mastered = useMemo(() => verifiedStudyAtoms(corpus,progress), [corpus,progress]);
  const quizMastered=useMemo(()=>quizMasteredForLesson(corpus,lesson,progress,mastered),[corpus,progress,mastered,lesson]);
  const baseQuestions = useMemo(
    () => buildZeroLeakQuiz(corpus, lesson, { ageGroup: profile.ageGroup, confusionPairs: progress.confusionPairs, masteredAtomIds: quizMastered }),
    [corpus, lesson, profile.ageGroup, progress.confusionPairs, quizMastered],
  );
  const quizReady=baseQuestions.length>=lesson.w.length*2;
  const quizBlockMessage=!curatedQuizDonorReadiness(corpus,lesson,quizMastered).ready?QUIZ_DONOR_REQUIRED:'Bài luyện chưa đủ câu hỏi đã kiểm định. Hãy quay lại mục lục.';
  const quizBlockedControl=<div className="bk-lock-banner" role="status" data-testid="quiz-readiness-blocked"><span>{quizBlockMessage}</span><button type="button" className="bk-mini-btn" onClick={onBackToToc}>Quay lại mục lục</button></div>;
  const isInitDone = lesson.w.every((id) => mastered.has(id));
  const [phase, setPhase] = useState<'learn' | 'ready' | 'quiz' | 'done'>(() =>
    forceTeaching ? 'learn' : initialDraft?.phase ?? (isInitDone ? 'ready' : 'learn'),
  );
  const [lockedWords, setLockedWords] = useState<Record<string, boolean>>(initialDraft?.lockedWords ?? {});
  const [lockWrong, setLockWrong] = useState<string | null>(null);
  const [quizQueue, setQuizQueue] = useState<(QuizQuestion & { isRetry?: boolean })[]>(baseQuestions);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]);
  const [composedTileIds, setComposedTileIds] = useState<string[]>([]);
  const [shakeTick, setShakeTick] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [requeueCount, setRequeueCount] = useState(0);
  const [earnedXp, setEarnedXp] = useState(30);
  const [peekDuringQuiz, setPeekDuringQuiz] = useState(false);
  const [showOptionPinyin, setShowOptionPinyin] = useState(() => readStudyPhonetics(profile.profileId, profile.lang));
  const studyOwnerRevision=useRef(getStorageOwnerRevision()).current;
  const togglePhonetics = () => {
    if(studyOwnerRevision!==getStorageOwnerRevision())return;
    const next = !showOptionPinyin;
    setShowOptionPinyin(next);
    saveStudyPhonetics(profile.profileId, profile.lang, next);
  };
  const [quizInputMode, setQuizInputMode] = useState<'choice' | 'typing'>('choice');
  const typingCompositionRef=useRef(false);
  const [typingAnswer, setTypingAnswer] = useState('');
  const [typingHintShown, setTypingHintShown] = useState(false);
  const [showKbdSheet, setShowKbdSheet] = useState(false);
  const kbdCloseRef = useRef<HTMLButtonElement>(null);
  const kbdDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showKbdSheet) return;
    const previous = document.activeElement;
    const close = kbdCloseRef.current;
    close?.focus();
    // Inert the modal's surrounding branches, not the dialog or its ancestors.
    // This removes pointer/focus/assistive-technology interaction with the
    // background in supporting browsers; retain the existing focus trap as fallback.
    const background: { element: HTMLElement; wasInert: boolean }[] = [];
    let branch: HTMLElement | null = kbdDialogRef.current;
    while (branch?.parentElement) {
      const parent: HTMLElement = branch.parentElement;
      for (const sibling of Array.from(parent.children)) {
        if (sibling !== branch && sibling instanceof HTMLElement && 'inert' in sibling) {
          background.push({ element: sibling, wasInert: sibling.inert });
          sibling.inert = true;
        }
      }
      if (parent === document.body) break;
      branch = parent;
    }
    const keepFocusInHelp = (event: FocusEvent) => {
      // The only focusable control is Close; redirect programmatic or pointer
      // focus that would otherwise escape the aria-modal help sheet.
      if (close && event.target !== close) close.focus();
    };
    document.addEventListener('focusin', keepFocusInHelp);
    return () => {
      document.removeEventListener('focusin', keepFocusInHelp);
      for (const { element, wasInert } of background.reverse()) element.inert = wasInert;
      if (previous instanceof HTMLElement && previous.isConnected &&
          (document.activeElement === close || document.activeElement === document.body)) previous.focus();
    };
  }, [showKbdSheet]);
  const [justCompleted, setJustCompleted] = useState(false);
  const completionFiredRef = useRef(false);
  const retryNeededRef = useRef(new Set<string>());
  const quizKey = (q: QuizQuestion) => `${q.kind}:${q.atomId}:${q.scaffold}`;

  // Listening is a measured practice action, not just a prompt decoration.
  // A receipt can only authorize the exact current question and owner; it is
  // never persisted or inherited from an earlier question/retry/lesson.
  const listeningGate = useMemo(createQuizListeningGate, []);
  const [listeningView, setListeningView] = useState(() => listeningGate.snapshot());
  const listeningQuestion = phase === 'quiz' ? quizQueue[qIdx] : undefined;
  const listeningKey = listeningQuestion?.kind === 'listen-to-hz' ? JSON.stringify([
    studyOwnerRevision, profile.profileId, meta.lang, meta.bcp47, lesson.id, qIdx,
    quizKey(listeningQuestion), Boolean(listeningQuestion.isRetry), listeningQuestion.atom.a,
  ]) : null;
  const listeningKeyRef = useRef(listeningKey);
  listeningKeyRef.current = listeningKey;
  const listeningOwnerCurrent = () => studyOwnerRevision === getStorageOwnerRevision();
  const listeningStatus = listeningView.key === listeningKey ? listeningView.status : 'idle';
  const eligibleListening = (q: QuizQuestion) => Boolean(q.atom.a && !isAtomAudioPending(q.atom) &&
    !q.atom.audioVerification && !isTtsPolicyLearningOnlyPath(q.atom.a));
  const canAnswerListening = (q: QuizQuestion) => q.kind !== 'listen-to-hz' || Boolean(
    listeningKey && listeningKeyRef.current === listeningKey && eligibleListening(q) &&
    listeningGate.canAnswer(listeningKey, listeningOwnerCurrent()),
  );
  useEffect(() => {
    setListeningView(listeningGate.enter(listeningKey));
    return () => listeningGate.invalidate(listeningKey);
  }, [listeningKey, listeningGate]);

  const playQuizListening = async () => {
    const q = listeningQuestion;
    const key = listeningKey;
    if (!q || !key || picked !== null || listeningKeyRef.current !== key || !listeningOwnerCurrent()) return;
    const token = listeningGate.begin(key);
    if (token === null) return;
    setListeningView(listeningGate.snapshot());
    let ok = false;
    if (eligibleListening(q)) {
      stopPodcast();
      if (stopMicRef.current) cancelMicSession();
      else stopMicReplay();
      try {
        // No speechSynthesis fallback may count as this exact listening prompt.
        ok = await playHanziAudioAsync(q.atomId, q.atom.a, corpus.audioBaseUrl,
          profile.audioRate, `quiz-listening:${key}`, meta.bcp47, false, false);
      } catch { ok = false; }
    }
    if (listeningKeyRef.current === key && listeningOwnerCurrent() && listeningGate.finish(key, token, ok)) {
      setListeningView(listeningGate.snapshot());
    }
  };

  const strokeRef = useRef<HTMLDivElement>(null);

  // Track global single-channel audio playback state
  useEffect(() => {
    return subscribeAudioState((_st, key) => setPlayingAudioKey(key));
  }, []);

  const stopPlayAll = () => {
    shadowRunIdRef.current++;
    for (const id of playAllTimersRef.current) window.clearTimeout(id);
    playAllTimersRef.current = [];
    setIsPlayingAll(false);
    setShadowCue(null);
  };

  // Pre-warm zero-clip padded WAV audio for all words in this lesson on mount
  useEffect(() => {
    preloadPaddedAudio(
      lesson.w.filter(id => !isAtomAudioPending(corpus.atoms[id])).map((id) => corpus.atoms[id]?.a),
      corpus.audioBaseUrl,
    );
  }, [lesson.id, corpus]);

  // Keep the teaching checkpoint across navigation/reload. Quiz attempts are
  // restarted from the summary instead of trusting answer or pass data from storage.
  useEffect(() => {
    if (studyOwnerRevision!==getStorageOwnerRevision()||replayMode || ['verified', 'due'].includes(lessonStatus) || phase === 'done') return;
    saveLearningDraft(profile.profileId, profile.lang, lesson, {
      selectedIdx, lockedWords, phase: phase === 'quiz' ? 'ready' : phase,
    });
  }, [profile.profileId, profile.lang, lesson, selectedIdx, lockedWords, phase, replayMode, lessonStatus]);

  // Cleanup mic & audio on unmount
  useEffect(() => {
    return () => {
      stopPlayAll();
      cancelMicSession(false);
      stopHanziAudio();
    };
  }, []);

  useEffect(() => {
    setMicState(null); setMicLevel(0);
    return () => cancelMicSession(false);
  }, [lesson.id, profile.profileId, profile.lang, selectedIdx, phase, mobilePane]);

  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') cancelMicSession(); };
    document.addEventListener('visibilitychange', hidden);
    const pageHidden = () => cancelMicSession();
    window.addEventListener('pagehide', pageHidden);
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', pageHidden); };
  }, []);

  const waitShadowPause = (ms: number, runId: number) =>
    new Promise<boolean>((resolve) => {
      const tid = window.setTimeout(() => {
        resolve(shadowRunIdRef.current === runId);
      }, ms);
      playAllTimersRef.current.push(tid);
    });

  // Single-word Echo Shadowing: Listen clear (0.68–0.70x) -> Pause -> Slow confirm -> Repeat pause
  const handleShadowWord = async (wordId: string) => {
    const a = corpus.atoms[wordId];
    if (!a || isAtomAudioPending(a)) return;
    if (shadowCue && !isPlayingAll) {
      stopPlayAll();
      stopHanziAudio();
      return;
    }
    stopPodcast();
    stopPlayAll();
    cancelMicSession();
    const runId = ++shadowRunIdRef.current;
    const clearRate = profile.audioRate;
    const slowRate = Math.max(0.5, Number((clearRate * 0.82).toFixed(2)));

    setShadowCue({ step: 1, text: `Lần 1 · Nghe rõ「${wordId}」(${clearRate.toFixed(2)}x)...` });
    const ok1 = await playHanziAudioAsync(wordId, a.a, corpus.audioBaseUrl, clearRate, `sh1:${wordId}`, meta.bcp47);
    if (!ok1 || shadowRunIdRef.current !== runId) { if (shadowRunIdRef.current === runId) stopPlayAll(); return; }

    setShadowCue({ step: 2, text: `Nghỉ nhịp · chuẩn bị nghe chậm「${wordId}」...` });
    if (!(await waitShadowPause(550, runId))) return;

    setShadowCue({ step: 2, text: `Lần 2 · Nghe chậm chốt âm「${wordId}」(${slowRate.toFixed(2)}x)...` });
    const ok2 = await playHanziAudioAsync(wordId, a.a, corpus.audioBaseUrl, slowRate, `sh2:${wordId}`, meta.bcp47);
    if (!ok2 || shadowRunIdRef.current !== runId) { if (shadowRunIdRef.current === runId) stopPlayAll(); return; }

    setShadowCue({ step: 3, text: `Đến lượt bạn đọc theo「${wordId}」!` });
    if (!(await waitShadowPause(1700, runId))) return;
    if (shadowRunIdRef.current === runId) setShadowCue(null);
  };

  // Sequential Lesson Shadowing: NEVER cuts off words — 2x clear/slow listen + 1.6s repeat pause per word
  const handlePlayAllWords = async () => {
    if (isPlayingAll) {
      stopPlayAll();
      stopHanziAudio();
      return;
    }
    stopPodcast();
    stopPlayAll();
    cancelMicSession();
    const runId = ++shadowRunIdRef.current;
    setIsPlayingAll(true);
    const clearRate = profile.audioRate;
    const slowRate = Math.max(0.5, Number((clearRate * 0.82).toFixed(2)));

    for (let idx = 0; idx < lesson.w.length; idx++) {
      if (shadowRunIdRef.current !== runId) return;
      const id = lesson.w[idx];
      const a = corpus.atoms[id];
      if (!a || isAtomAudioPending(a)) continue;
      if (phase === 'learn' && !canSelectStudyWord(idx)) break;
      setSelectedIdx(idx);

      setShadowCue({ step: 1, text: `Từ ${idx + 1}/${lesson.w.length} · Nghe rõ「${id}」(${clearRate.toFixed(2)}x)...` });
      const ok1 = await playHanziAudioAsync(id, a.a, corpus.audioBaseUrl, clearRate, `sum:${id}`, meta.bcp47);
      if (!ok1 || shadowRunIdRef.current !== runId) { if (shadowRunIdRef.current === runId) stopPlayAll(); return; }

      if (!(await waitShadowPause(500, runId))) return;

      setShadowCue({ step: 2, text: `Từ ${idx + 1}/${lesson.w.length} · Nghe chậm「${id}」(${slowRate.toFixed(2)}x)...` });
      const ok2 = await playHanziAudioAsync(id, a.a, corpus.audioBaseUrl, slowRate, `sum-slow:${id}`, meta.bcp47);
      if (!ok2 || shadowRunIdRef.current !== runId) { if (shadowRunIdRef.current === runId) stopPlayAll(); return; }

      setShadowCue({ step: 3, text: `Đến lượt bạn đọc theo「${id}」${showOptionPinyin ? ` (${a.p})` : ''}...` });
      if (!(await waitShadowPause(1650, runId))) return;
    }

    if (shadowRunIdRef.current === runId) {
      setIsPlayingAll(false);
      setShadowCue(null);
    }
  };

  const curWordId = lesson.w[selectedIdx] ?? lesson.w[0];
  const curAtom = corpus.atoms[curWordId];
  // During the teaching phase only the current explicitly taught item and items
  // whose knowledge was checked are exposed. After teaching, the entire page is allowed.
  const exposureSet = useMemo(() => {
    const set = new Set(mastered);
    if (phase === 'learn') {
      set.add(curWordId);
      for (const id of lesson.w) if (lockedWords[id]) set.add(id);
    } else {
      for (const id of lesson.w) set.add(id);
    }
    return set;
  }, [mastered, phase, curWordId, lesson.w, lockedWords]);
  const visibleMetadata = studyWordMetadata(corpus, curAtom, exposureSet);
  const visibleComponents = exposedStudyComponents(corpus, curWordId, exposureSet);
  const safeExample = Boolean(isUsableExample(curWordId, curAtom) && curAtom?.ex?.[0] && inspectSentence(corpus, curAtom.ex[0], exposureSet).safe);
  const learnedCompounds = curAtom?.up?.filter((id) => exposedStudyComponents(corpus, id, exposureSet).length > 0) ?? [];
  const canSelectStudyWord = (idx: number) => phase !== 'learn' || lockedWords[lesson.w[idx]] ||
    lesson.w.slice(0, idx).every((id) => lockedWords[id] || mastered.has(id));
  const showPinyinInQuiz = profile.ageGroup === 'kid' || lesson.t <= 2;

  // Dual Coding auto-audio: calm 280ms breathing pause so eyes settle before clear spoken prompt
  useEffect(() => {
    if (phase !== 'quiz') return;
    const q = quizQueue[qIdx];
    if (!q || q.mandatoryTyping || (q.scaffold !== 'guided' && q.kind !== 'listen-to-hz')) return;
    const tid = window.setTimeout(() => {
      if (q.kind === 'listen-to-hz') {
        // A manual click may already have started/completed the same prompt.
        if (listeningKeyRef.current === listeningKey && listeningGate.snapshot().status === 'idle') void playQuizListening();
      } else speak(q.atomId, q.atom.a, profile.audioRate, `quiz-auto:${q.atomId}:${qIdx}`);
    }, 280);
    return () => window.clearTimeout(tid);
  }, [phase, qIdx, quizQueue, listeningKey]);

  // High-Scaffold 1-Word Lock Check options for the current character in 'learn' phase
  const learnLockOptions = useMemo(() => {
    if (!curAtom) return [];
    const correctV = curAtom.v.split(/[;,]/)[0].trim();
    const seen = new Set<string>([correctV.toLowerCase()]);
    const opts: { label: string; value: string; correct: boolean }[] = [
      { label: correctV, value: curWordId, correct: true },
    ];
    const candidates = [...new Set([...lesson.w.filter((id) => lockedWords[id]), ...quizMastered])].reverse().filter(id => !isCoverageSingletonTypedLesson(corpus, lesson) || curAtom.studyDistractors?.includes(id));
    for (const wid of candidates) {
      if (wid === curWordId || opts.length >= 3) continue;
      const a = corpus.atoms[wid];
      const v = a?.v.split(/[;,]/)[0].trim();
      if (v && safeAnnotation(corpus, v, exposureSet) && !seen.has(v.toLowerCase())) {
        seen.add(v.toLowerCase());
        opts.push({ label: v, value: wid, correct: false });
      }
    }
    // Deterministic rotate by selectedIdx so correct answer isn't always slot 0
    const shift = (selectedIdx + lesson.u) % Math.max(1, opts.length);
    return [...opts.slice(shift), ...opts.slice(0, shift)];
  }, [curAtom, curWordId, lesson.w, lesson.u, selectedIdx, corpus, lockedWords, quizMastered, exposureSet]);

  const [strokeStatus, setStrokeStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [strokeMode, setStrokeMode] = useState<'animate' | 'trace'>('animate');
  const [traceFeedback, setTraceFeedback] = useState<string>('');
  const writerRef = useRef<{ animateCharacter: () => void; quiz: (opts?: Record<string, unknown>) => void } | null>(null);

  const canShowStroke = Boolean(
    meta.supportsStrokeWriter && curAtom?.t === 1 && curWordId && extractCjk(curWordId).length === 1 && curWordId.length === 1,
  );

  useEffect(() => {
    if (!showStroke || !strokeRef.current || !canShowStroke) return;
    let alive = true;
    const el = strokeRef.current;
    el.replaceChildren();
    writerRef.current = null;
    setStrokeStatus('loading');
    setTraceFeedback('');
    void import('hanzi-writer').then(({ default: HanziWriter }) => {
      if (!alive || !strokeRef.current) return;
      try {
        const isNightPaper = profile.paperTone === 'night';
        const writer = HanziWriter.create(el, curWordId, {
          width: 124,
          height: 124,
          padding: 8,
          strokeColor: isNightPaper ? '#e8decb' : '#1a5c48',
          radicalColor: isNightPaper ? '#f08b7d' : '#c23b2b',
          outlineColor: isNightPaper ? 'rgba(220, 200, 165, 0.28)' : '#d9cbb3',
          drawingColor: isNightPaper ? '#70c7aa' : '#1a5c48',
          drawingWidth: 18,
          showOutline: true,
          showHintAfterMisses: 2,
          onLoadCharDataSuccess: () => {
            if (!alive) return;
            setStrokeStatus('ready');
            writerRef.current = writer;
            if (strokeMode === 'trace') {
              setTraceFeedback(`Dùng chuột hoặc ngón tay đồ từng nét chữ「${curWordId}」...`);
              writer.quiz({
                onCorrectStroke: (data: { strokeNum: number; strokesRemaining: number }) => {
                  if (!alive) return;
                  setTraceFeedback(
                    data.strokesRemaining > 0
                      ? `Chuẩn nét ${data.strokeNum + 1}! Còn ${data.strokesRemaining} nét nữa.`
                      : `Tuyệt vời! Bạn đã viết trọn chữ「${curWordId}」!`,
                  );
                },
                onMistake: () => {
                  if (!alive) return;
                  setTraceFeedback('Chưa khớp hướng nét — đi theo nét mờ gợi ý nhé.');
                },
                onComplete: () => {
                  if (!alive) return;
                  setTraceFeedback(`Hoàn thành xuất sắc nét viết chữ「${curWordId}」!`);
                },
              });
            } else {
              writer.animateCharacter();
            }
          },
          onLoadCharDataError: () => {
            if (!alive) return;
            el.replaceChildren();
            setStrokeStatus('fallback');
          },
        });
      } catch {
        setStrokeStatus('fallback');
      }
    });
    return () => {
      alive = false;
      writerRef.current = null;
    };
  }, [showStroke, strokeMode, curWordId, curAtom?.t, profile.paperTone]);

  const finishLessonOnce = () => {
    if (completionFiredRef.current) return;
    if (retryNeededRef.current.size > 0) return;
    const awardedXp=onComplete(lesson);
    if(awardedXp===false)return;
    completionFiredRef.current = true;
    setEarnedXp(awardedXp);
    setJustCompleted(true);
    setPhase('done');
    playBookChime('complete');
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      void import('canvas-confetti').then(({ default: fireConfetti }) =>
        fireConfetti.create(undefined,{useWorker:false,resize:true})({
          particleCount: 40,
          spread: 62,
          origin: { y: 0.65 },
          colors: ['#1d5b47', '#d4af6a', '#f4e3b8'],
        }),
      );
    }
  };

  const handleSelectQuizOption = (optValue: string, isCorrect: boolean, fromTyping = false) => {
    const q = quizQueue[qIdx];
    if (!q || picked !== null || (q.mandatoryTyping && !fromTyping)) return;
    if (!canAnswerListening(q)) return;

    if (isCorrect) {
      retryNeededRef.current.delete(quizKey(q));
      setPicked(optValue);
      // Full credit on first try (original questions only)
      if (wrongAttempts.length === 0 && !q.isRetry) {
        setCorrectCount((c) => c + 1);
      }
      playBookChime('lock');
      speak(q.atomId, q.atom.a, profile.audioRate, `quiz:${q.atomId}`);
      return;
    }

    playBookChime('incorrect');
    setShakeTick((n) => n + 1);
    if(!q.mandatoryTyping) onRecordConfusion?.(q.atomId, optValue);

    // Progressive hint pedagogy: 1st mistake teaches with contrastive feedback + mnemonic & lets learner retry
    if (!q.mandatoryTyping && wrongAttempts.length === 0 && !wrongAttempts.includes(optValue)) {
      setWrongAttempts([optValue]);
      return;
    }

    // 2nd mistake reveals answer AND Expanding Retrieval re-queues 1 mastery retry at end of session (max 3)
    setWrongAttempts((prev) => (prev.includes(optValue) ? prev : [...prev, optValue]));
    setPicked(optValue);
    retryNeededRef.current.add(quizKey(q));
    // A revealed answer is not mastery. Every missed question receives a retry.
    if (!quizQueue.slice(qIdx + 1).some((item) => quizKey(item) === quizKey(q))) {
      setRequeueCount((n) => n + 1);
      setQuizQueue((prev) => [...prev, { ...q, isRetry: true }]);
    }
    speak(q.atomId, q.atom.a, profile.audioRate, `quiz:${q.atomId}`);
  };

  const handleTapComposeTile = (tileId: string) => {
    const q = quizQueue[qIdx];
    if (!q || q.kind !== 'compose-word' || !q.composeTiles || picked !== null) return;
    if (composedTileIds.includes(tileId)) return;
    const expectedParts = q.composeExpectedParts ?? getAtomComponents(q.atomId, corpus);
    const targetLen = expectedParts.length;
    const nextIds = [...composedTileIds, tileId];
    setComposedTileIds(nextIds);

    const tile = q.composeTiles.find((t) => t.id === tileId);
    if (tile && corpus.atoms[tile.char]) {
      speak(tile.char, corpus.atoms[tile.char].a, profile.audioRate, `tile:${tile.char}`);
    }

    if (nextIds.length >= targetLen) {
      const builtParts = nextIds.map((tid) => q.composeTiles!.find((t) => t.id === tid)?.char || '');
      const isExactMatch =
        builtParts.length === expectedParts.length &&
        builtParts.every((p, idx) => p === expectedParts[idx]);
      if (isExactMatch) {
        handleSelectQuizOption(q.atomId, true);
      } else {
        const builtStr = builtParts.join(' + ');
        setShakeTick((n) => n + 1);
        if (wrongAttempts.length === 0) {
          playBookChime('incorrect');
          setWrongAttempts([builtStr]);
          window.setTimeout(() => setComposedTileIds([]), 420);
        } else {
          handleSelectQuizOption(builtStr, false);
        }
      }
    }
  };

  const advanceQuestion = () => {
    if (quizQueue[qIdx]?.kind === 'listen-to-hz' && picked === null) return;
    if (qIdx + 1 < quizQueue.length) {
      setQIdx((i) => i + 1);
      setPicked(null);
      setWrongAttempts([]);
      setComposedTileIds([]);
      setTypingAnswer('');
      setTypingHintShown(false);
      setPeekDuringQuiz(false);
    } else {
      finishLessonOnce();
    }
  };

  const handleSubmitTypingRecall = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = quizQueue[qIdx];
    if (!q || picked !== null || typingCompositionRef.current) return;
    if (!canAnswerListening(q)) return;
    const raw = typingAnswer.trim();
    if (!raw) return;
    const isOk = q.mandatoryTyping ? exactTypedRecall(raw,q.atomId) : optionalTypedRecall(raw,q,corpus);
    if (isOk) {
      handleSelectQuizOption(q.atomId, true,true);
    } else {
      handleSelectQuizOption(raw, false,true);
    }
  };

  const startPractice = () => {
    if (!lesson.w.every((id) => lockedWords[id] || mastered.has(id))) return;
    if (baseQuestions.length < lesson.w.length * 2) {setMobilePane('practice');return;}
    setPeekDuringQuiz(false);
    cancelMicSession();
    setMobilePane('practice');
    setQuizQueue(baseQuestions);
    retryNeededRef.current.clear();
    setRequeueCount(0);
    setCorrectCount(0);
    setPicked(null);
    setWrongAttempts([]);
    setComposedTileIds([]);
    setTypingAnswer('');
    setTypingHintShown(false);
    setQIdx(0);
    completionFiredRef.current = false;
    setPhase('quiz');
  };

  const micBlocked = !curAtom || Boolean(curAtom?.audioReview || curAtom?.audioVerification || curAtom?.readingReview || isTtsPolicyLearningOnlyPath(curAtom?.a));
  const updateMic = (generation: number, res: MicResult) => {
    if (generation !== micGenerationRef.current) {
      if (res.playbackUrl) URL.revokeObjectURL(res.playbackUrl);
      return;
    }
    if (res.playbackUrl) {
      revokeMicBlobUrl(res.playbackUrl);
      micBlobUrlRef.current = res.playbackUrl;
    }
    setMicState(res);
    if (res.status !== 'listening') {
      stopMicRef.current = null;
      finishRecordingRef.current = null;
      setMicLevel(0);
    }
  };

  const handleToggleMic = () => {
    if (!curAtom || micBlocked || (micState?.status === 'listening' && micState.mode === 'recording')) return;
    if (micState?.status === 'listening') { cancelMicSession(); return; }
    stopPodcast(); stopPlayAll(); stopHanziAudio(); cancelMicSession();
    const generation = micGenerationRef.current;
    const normPy = (s: string) => s.normalize('NFC').replace(/[\s·]/g, '').toLowerCase();
    const targetPyNorm = normPy(curAtom.p || '');
    const homophoneCheck = targetPyNorm.length >= 2
      ? (spoken: string) => {
          const spAtom = corpus.atoms[spoken];
          return Boolean(spAtom?.p && !spAtom.readingReview && !spAtom.audioReview && !spAtom.audioVerification && !isTtsPolicyLearningOnlyPath(spAtom.a) && normPy(spAtom.p) === targetPyNorm);
        }
      : undefined;
    let terminal = false;
    const cancel = startLanguageMicSession(curWordId, curAtom.p, (res) => {
      terminal = res.status !== 'listening';
      updateMic(generation, res);
    }, meta.bcp47, activeLangSpec.nameVi, undefined, homophoneCheck);
    if (!terminal && generation === micGenerationRef.current) stopMicRef.current = cancel;
  };

  const handleRecordMic = () => {
    if (!curAtom || micBlocked || (micState?.status === 'listening' && micState.mode !== 'recording')) return;
    if (micState?.status === 'listening') { finishRecordingRef.current?.(); return; }
    stopPodcast(); stopPlayAll(); stopHanziAudio(); cancelMicSession();
    const generation = micGenerationRef.current;
    let terminal = false;
    const session = startLocalRecordingSession((res) => {
      terminal = res.status !== 'listening';
      updateMic(generation, res);
    }, (level) => { if (generation === micGenerationRef.current) setMicLevel(level); });
    if (!terminal && generation === micGenerationRef.current) {
      stopMicRef.current = session.cancel;
      finishRecordingRef.current = session.stop;
    }
  };

  // Keyboard shortcuts for effortless book navigation (1-4 pick option, Enter next, R slow audio, ? cheat-sheet, ArrowLeft/Right turn page)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
      if (showKbdSheet) {
        if (e.key === 'Tab') {
          // The help sheet has exactly one focusable control: keep focus inside,
          // including held Shift/Tab keys.
          e.preventDefault();
          kbdCloseRef.current?.focus();
        } else if ((e.key === 'Enter' || e.key === ' ') && e.target !== kbdCloseRef.current) {
          // A background focused control must not receive native activation.
          e.preventDefault();
        } else if (!e.repeat &&
          (e.key === 'Escape' || e.key === '?' || (e.key === '/' && e.shiftKey))) {
          e.preventDefault();
          setShowKbdSheet(false);
        }
        // No lesson audio, answer or navigation shortcuts while help is open.
        return;
      }
      if (e.repeat) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement || (e.target instanceof HTMLElement && e.target.isContentEditable)) return;
      if (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' ')) return;
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        e.preventDefault();
        setShowKbdSheet((v) => !v);
        return;
      }
      if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (phase === 'quiz' && quizQueue[qIdx]) {
          const q = quizQueue[qIdx];
          if (picked === null && q.kind === 'listen-to-hz') void playQuizListening();
          else if (picked !== null || q.kind === 'hz-to-vi') speak(q.atomId, q.atom.a, profile.audioRate, `qrepeat:${q.atomId}`);
        } else if (curAtom) {
          speak(curWordId, curAtom.a, profile.audioRate, normalAudioKey);
        }
        return;
      }
      if (phase === 'learn' && lockedWords[curWordId] && e.key === 'Enter') {
        e.preventDefault();
        const nextAfter = lesson.w.findIndex((id, idx) => idx > selectedIdx && !lockedWords[id]);
        const fallbackIdx = lesson.w.findIndex((id) => !lockedWords[id]);
        const targetIdx = nextAfter !== -1 ? nextAfter : fallbackIdx;
        if (targetIdx !== -1) {
          stopPlayAll();
          setSelectedIdx(targetIdx);
          setLockWrong(null);
          setShowStroke(false);
          const nextId = lesson.w[targetIdx];
          const nextAtom = corpus.atoms[nextId];
          if (nextAtom) speak(nextId, nextAtom.a, profile.audioRate, `study:${nextId}:norm`);
        } else {
          stopPlayAll();
          startPractice();
        }
        return;
      }
      if (phase === 'learn' && !lockedWords[curWordId] && ['1', '2', '3'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = learnLockOptions[idx];
        if (opt) {
          if (opt.correct) {
            setLockedWords((prev) => ({ ...prev, [curWordId]: true }));
            setLockWrong(null);
            playBookChime('lock');
            if (curAtom) speak(curWordId, curAtom.a, profile.audioRate, `lock:${curWordId}`);
          } else {
            playBookChime('incorrect'); setLockWrong(opt.value);
          }
        }
        return;
      }
      if (phase === 'done' && nextLesson && nextLessonUnlocked && e.key === 'Enter') {
        e.preventDefault();
        onTurnToLesson(nextLesson, 'next');
        return;
      }
      if (phase === 'quiz' && picked === null && quizQueue[qIdx]?.kind !== 'compose-word' && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const opt = quizQueue[qIdx]?.options[idx];
        if (opt && !wrongAttempts.includes(opt.value)) {
          e.preventDefault();
          handleSelectQuizOption(opt.value, opt.correct);
        }
        return;
      }
      if (phase === 'quiz' && picked !== null && e.key === 'Enter') {
        e.preventDefault();
        advanceQuestion();
        return;
      }
      if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (phase === 'quiz' && quizQueue[qIdx]) {
          const q = quizQueue[qIdx];
          if (picked === null && q.kind === 'listen-to-hz') void playQuizListening();
          else if (picked !== null || q.kind === 'hz-to-vi') speak(q.atomId, q.atom.a, profile.audioRate, `qspace:${q.atomId}`);
        } else if (curAtom) {
          speak(curWordId, curAtom.a, profile.audioRate, normalAudioKey);
        }
        return;
      }
      if (e.key === 'ArrowLeft' && prevLesson && phase !== 'quiz') {
        onTurnToLesson(prevLesson, 'prev');
      } else if (
        e.key === 'ArrowRight' &&
        nextLesson &&
        nextLessonUnlocked &&
        phase !== 'quiz'
      ) {
        onTurnToLesson(nextLesson, 'next');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, picked, qIdx, quizQueue, wrongAttempts, lockedWords, learnLockOptions, selectedIdx, lesson.w, curAtom, curWordId, prevLesson, nextLesson, nextLessonUnlocked, justCompleted, profile.audioRate, showKbdSheet, listeningKey]);

  const canTurnNext = Boolean(nextLesson && nextLessonUnlocked);
  const displayLessonPosition = Math.max(1, corpus.lessons.findIndex(l => l.id === lesson.id) + 1);
  const pageLeftNum = displayLessonPosition * 2 - 1;
  const pageRightNum = displayLessonPosition * 2;
  const isPreviouslyDone =
    lessonStatus === 'verified' || lessonStatus === 'provisional' || lessonStatus === 'due';

  const normalAudioKey = `study:${curWordId}:norm`;
  const mandatoryRecall=phase==='quiz' && !!quizQueue[qIdx]?.mandatoryTyping && picked===null;
  const canFastTrack = lesson.w.every((id) => lockedWords[id] || mastered.has(id));

  return (
    <div className="bk-spread is-lesson" data-testid="lesson-spread" data-lesson-id={lesson.id}>
      {/* Mobile-only pane switcher so one face fits 100% cleanly on narrow screens */}
      <div className="bk-mobile-pane-bar" role="tablist" aria-label="Chuyển mặt trang bài học">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'study'}
          data-testid="mobile-tab-study"
          className={mobilePane === 'study' ? 'is-active' : ''}
          onClick={() => setMobilePane('study')}
        >
          <BookOpen size={15} /> Trang học chữ
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'practice'}
          data-testid="mobile-tab-practice"
          className={mobilePane === 'practice' ? 'is-active' : ''}
          onClick={() => setMobilePane('practice')}
        >
          <CheckCircle2 size={15} /> Trang luyện tập
        </button>
      </div>

      <div className="bk-lesson-tools" role="group" aria-label="Công cụ bài học" aria-describedby="catalog-audio-disclosure">
        <button type="button" className="bk-mini-btn bk-lesson-back" data-testid="btn-back-toc" onClick={onBackToToc}>
          <List size={15} /> {returnToTopic?'Chủ đề':'Mục lục'}
        </button>
        <button type="button" className="bk-mini-btn" data-testid="btn-toggle-quiz-pinyin" aria-pressed={showOptionPinyin}
          title={`Bật hoặc ẩn dòng ${meta.phoneticLabel} trên trang học, câu hỏi và đáp án`}
          onClick={togglePhonetics}>{showOptionPinyin ? `Ẩn ${meta.phoneticLabel}` : `Hiện ${meta.phoneticLabel}`}</button>
        <button type="button" className="bk-mini-btn" data-testid="btn-restart-lesson" onClick={() => {
          if ((phase === 'quiz' || Object.values(lockedWords).some(Boolean)) &&
              !window.confirm('Học lại bài này từ đầu? Các bước đang làm sẽ bắt đầu lại; tiến độ đã lưu không bị xoá.')) return;
          onRestartLesson();
        }}><RotateCcw size={14} /> Học lại bài</button>
        {onChangeAudioRate && <AudioRateSelect rate={profile.audioRate} testId="lesson-audio-rate"
          onChange={rate => { stopPodcast(); stopPlayAll(); stopHanziAudio(); onChangeAudioRate(rate); }} />}
        {replayMode && <span className="bk-replay-label">Học lại · giữ tiến độ</span>}
        <CatalogAudioNotice microphone />
      </div>
      {/* LEFT PAGE: Lesson Reading, Audio Playback State, Speaking Mic & Stroke Order */}
      <section
        className={`bk-page bk-page-left ${mobilePane === 'practice' ? 'is-mobile-hidden' : ''}`}
        ref={studyPageRef} tabIndex={-1}
        aria-label="Trang học từ vựng"
      >
        <div className="bk-page-head">
          <span className="bk-running-head">
            {(meta.ringNames[lesson.r - 1] ?? `VÒNG ${lesson.r}`).toUpperCase()} · {meta.tierLabels[lesson.t - 1].toUpperCase()} · BÀI #{lesson.tu}
          </span>
          {isPreviouslyDone && <span className="bk-pill-done">Đã học</span>}
        </div>

        {mandatoryRecall ? <div className="bk-quiz-veil" data-testid="mandatory-recall-veil">
          <strong>Gõ lại từ đã học</strong><p>Để xác thực trí nhớ, không hiện từ mẫu hay gợi ý trong câu này. Dùng bàn phím ngôn ngữ trên thiết bị; nếu chưa có, bạn có thể học bài khác rồi quay lại khi có đủ lựa chọn ôn tập.</p>
          <button type="button" className="bk-mini-btn" onClick={()=>jumpToMobilePane('practice')}>Sang trang luyện tập</button>
        </div> : <>
        {/* Bridge line connecting previous lesson (auto-fixes self-bridges to point at prevLesson + shows pinyin & Vietnamese) */}
        {(() => {
          const isSelfBridge =
            lesson.br.length > 0 &&
            lesson.br.length === lesson.w.length &&
            lesson.br.every((b) => lesson.w.includes(b));
          const bridgeIds = (isSelfBridge && prevLesson ? prevLesson.w : lesson.br).filter((id) => mastered.has(id) && corpus.atoms[id]);
          return (
            <div className="bk-bridge-strip" data-testid="lesson-bridge-strip">
              <span className="bk-bridge-tag">{BRIDGE_TEXT[lesson.bt]}</span>
              {bridgeIds.length > 0 && (
                <div className="bk-bridge-chips">
                  <span className="bk-bridge-label">Cầu nối:</span>
                  {bridgeIds.map((bid) => {
                    const ba = corpus.atoms[bid];
                    const shortVi = cleanShortGloss(ba?.v, 26);
                    return (
                      <button
                        key={bid}
                        type="button"
                        className="bk-bridge-chip"
                        title={ba ? `${bid}${showOptionPinyin ? ` (${ba.p})` : ''} · ${ba.v}` : bid}
                        onClick={() => ba && speak(bid, ba.a, profile.audioRate, `br:${bid}`)}
                      >
                        <strong lang={meta.bcp47}>{bid}</strong>
                        {showOptionPinyin && ba?.p && <span className="bk-bridge-py">{ba.p}</span>}
                        {shortVi && <small className="bk-bridge-vi">{shortVi}</small>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* Prerequisite Decay Interleaver: warns if any Tier 1 root for this compound faded below 85% R(t) */}
        {decayingRoots.length > 0 && (
          <div className="bk-decay-banner" data-testid="decay-interleave-banner">
            <span>Gốc sắp quên — bấm ôn nhanh trước khi ghép:</span>
            <div className="bk-decay-chips">
              {decayingRoots.map((dr) => (
                <button
                  key={dr.rootId}
                  type="button"
                  className="bk-decay-chip"
                  onClick={() => speak(dr.rootId, corpus.atoms[dr.rootId]?.a, profile.audioRate, `decay:${dr.rootId}`)}
                >
                  <strong lang={meta.bcp47}>{dr.rootId}</strong>
                  <small>
                    {dr.meaning} ({dr.retrievabilityPct}%)
                  </small>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Selectable word tabs for the lesson with spring sliding indicator */}
        <div className="bk-word-tabs" role="tablist" aria-label="Các từ trong bài">
          {lesson.w.map((id, idx) => {
            const active = selectedIdx === idx;
            const locked = !canSelectStudyWord(idx);
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`word-tab-${idx}`}
                className={`bk-word-tab ${active ? 'is-active' : ''}`}
                disabled={locked}
                title={locked ? 'Hoàn thành các từ trước để mở bước này' : undefined}
                onClick={() => {
                  stopPlayAll();
                  cancelMicSession();
                  setSelectedIdx(idx);
                  setLockWrong(null);
                  setShowStroke(false);
                  setShowWritePad(false);
                  setTypeInput('');
                  setTypeMatched(false);
                  setPreviewCompoundId(null);
                  const atom = corpus.atoms[id];
                  if (atom) {
                    speak(id, atom.a, profile.audioRate, `study:${id}:norm`);
                  }
                }}
              >
                {active && <span className="fx-pill-bg is-jade-soft" aria-hidden="true" />}
                <span className="bk-word-tab-hz fx-pill-label" lang={meta.bcp47}>
                  {exposureSet.has(id) ? id : `Từ ${idx + 1}`}
                </span>
                {locked && <span className="bk-word-tab-lock" aria-hidden="true"><Lock size={12} /> Chờ lượt</span>}
                {showOptionPinyin && exposureSet.has(id) && <span className="bk-word-tab-py fx-pill-label">{corpus.atoms[id]?.p}</span>}
                {exposureSet.has(id) && !(phase === 'quiz' && !peekDuringQuiz) && corpus.atoms[id]?.v && (
                  <span className="bk-word-tab-vi fx-pill-label">
                    {safeAnnotation(corpus, corpus.atoms[id].v, exposureSet) ? cleanShortGloss(corpus.atoms[id].v, 30) : safeKoreanStudyGloss(corpus,id,exposureSet) ? cleanShortGloss(safeKoreanStudyGloss(corpus,id,exposureSet)!,30) : 'Chú thích chờ xác minh'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {requestedWordId && lesson.w[initialIdx] !== requestedWordId && <div className="bk-hint-banner" data-testid="requested-word-gated">
          Từ tra cứu nằm ở bước sau; hãy hoàn thành các bước trước để mở đúng từ.
        </div>}
        {/* Hero word display — softly veiled during active quiz so answers never spoil */}
        {curAtom && phase === 'quiz' && !peekDuringQuiz ? (
          <div className="bk-quiz-veil" data-testid="quiz-study-veil">
            <span className="bk-section-kicker">CHẾ ĐỘ LUYỆN PHẢN XẠ</span>
            <strong>Đang ẩn nghĩa để luyện trí nhớ thật</strong>
            <p>
              Hãy tự nhớ và chọn đáp án đúng. Hoàn thành {quizQueue.length} câu để đóng dấu ĐẠT và mở lại sổ tra đầy đủ.
            </p>
            <button
              type="button"
              className="bk-mini-btn is-accent bk-mobile-only-inline"
              data-testid="btn-jump-practice-pane"
              onClick={() => jumpToMobilePane('practice')}
            >
              Sang trang luyện tập
            </button>
            <button
              type="button"
              className="bk-paper-btn"
              data-testid="btn-peek-hint"
              onClick={() => setPeekDuringQuiz(true)}
            >
              <BookOpen size={14} /> Mở xem lại thẻ chữ (gợi ý)
            </button>
          </div>
        ) : curAtom && (
          <div className="bk-word-stage">
            <div className={`bk-word-hero-row ${!isCjkLike && curWordId.length > 5 ? 'is-wide-word' : ''}`}>
              <div
                className={`bk-tianzige-box ${curWordId.length > 1 ? 'is-multi' : ''} ${
                  !isCjkLike ? 'is-non-cjk' : ''
                } ${curWordId.length >= 10 ? 'is-phrase' : ''}`}
              >
                <div
                  key={curWordId}
                  className="bk-hanzi-glyph bk-anim-pop"
                  data-testid="study-hanzi"
                  lang={meta.bcp47}
                >
                  {curWordId}
                </div>
              </div>
              <div className="bk-word-details">
                <div className="bk-word-py-row">
                  {showOptionPinyin && <div className="bk-word-pinyin" data-testid="study-phonetics">{curAtom.p}</div>}
                  {showOptionPinyin && meta.lang === 'zh' && curAtom.t === 1 && (() => {
                    const toneInfo = detectMandarinTone(curAtom.p);
                    return toneInfo ? (
                      <span className={`bk-tone-pill is-t${toneInfo.tone}`} data-testid="tone-badge">
                        <svg className="bk-tone-svg" viewBox="0 0 24 18" width="22" height="14" aria-hidden="true">
                          <path d={toneInfo.path} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                        {toneInfo.label}
                      </span>
                    ) : null;
                  })()}
                  {meta.lang === 'th' && (() => {
                    const thTone = detectThaiToneBadge(curAtom.hv);
                    return thTone ? (
                      <span className={`bk-tone-pill ${thTone.cls}`} data-testid="tone-badge">
                        <svg className="bk-tone-svg" viewBox="0 0 24 18" width="22" height="14" aria-hidden="true">
                          <path d={thTone.path} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                        {thTone.label}
                      </span>
                    ) : null;
                  })()}
                  {meta.lang === 'de' && (() => {
                    const g = detectGermanGender(curWordId);
                    return g ? (
                      <span className={`bk-tone-pill ${g.cls}`} data-testid="gender-badge">
                        {g.label}
                      </span>
                    ) : null;
                  })()}
                  {meta.lang === 'fr' && (() => {
                    const g = detectFrenchGender(curWordId);
                    return g ? (
                      <span className={`bk-tone-pill ${g.cls}`} data-testid="gender-badge">
                        {g.label}
                      </span>
                    ) : null;
                  })()}
                  {meta.lang === 'ko' && (() => {
                    const jamo = decomposeHangulJamo(curWordId);
                    return jamo ? (
                      <span className="bk-tone-pill is-ko-jamo" data-testid="jamo-badge" lang="ko">
                        {jamo}
                      </span>
                    ) : null;
                  })()}
                </div>
                <div className="bk-word-meaning">{safeAnnotation(corpus, curAtom.v, exposureSet) ? curAtom.v : safeKoreanStudyGloss(corpus,curWordId,exposureSet) ?? cleanShortGloss(curAtom.v)}</div>
                <div className="bk-meta-chips">
                  {visibleMetadata.cognate && (
                    <span className="bk-meta-chip">
                      {meta.cognateLabel}: {visibleMetadata.cognate}
                    </span>
                  )}
                  {visibleMetadata.structure && (
                    <span className="bk-meta-chip">
                      {meta.structLabel}: {visibleMetadata.structure}
                      {visibleMetadata.structureMeaning ? ` (${visibleMetadata.structureMeaning})` : ''}
                    </span>
                  )}
                  {curAtom.mc === 'paired' && <span className="bk-meta-chip is-warm">Cặp liên miên</span>}
                  {curAtom.mc === 'bound' && (
                    <span className="bk-meta-chip is-warm">
                      {meta.lang === 'ja' ? 'Kanji gốc' : 'Hình vị gốc'}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {(() => {
              const autoMnemonic = (() => {
                if (visibleMetadata.mnemonic) return visibleMetadata.mnemonic;
                const parts = curAtom.t >= 2 ? exactComponents(corpus, curWordId) : [];
                if (parts && parts.length >= 2 && parts.every(p => exposureSet.has(p))) {
                  const breakdown = parts
                    .map((p) => {
                      const pa = corpus.atoms[p];
                      const gv = safeStudyMetadata(corpus, pa?.v?.split(/[;,]/)[0], exposureSet) ?? '';
                      return pa ? `「${p}」${showOptionPinyin && pa.p ? ` (${pa.p})` : ''}${gv ? ` · ${gv}` : ''}` : `「${p}」`;
                    })
                    .join(' + ');
                  const gloss = safeStudyMetadata(corpus, curAtom.v.split(/[;,]/)[0], exposureSet);
                  return `Ghép từ gốc đã học: ${breakdown} → 「${curWordId}」${gloss ? ` (${gloss})` : ''}.`;
                }
                const clues = [
                  visibleMetadata.cognate ? `${meta.cognateLabel}: ${visibleMetadata.cognate}` : '',
                  visibleMetadata.structure
                    ? `${meta.structLabel}: ${visibleMetadata.structure}${visibleMetadata.structureMeaning ? ` (${visibleMetadata.structureMeaning})` : ''}`
                    : '',
                  showOptionPinyin && curAtom.p ? `đọc ${curAtom.p}` : '',
                ].filter(Boolean);
                return clues.length > 0 ? `Neo trí nhớ nhanh: ${clues.join(' · ')}.` : '';
              })();
              return autoMnemonic ? (
                <div className="bk-mnemonic-box" data-testid="word-mnemonic">
                  <Lightbulb size={15} className="bk-mnemonic-icon" />
                  <div>
                    <strong>Mẹo nhớ nhanh:</strong> {autoMnemonic}
                  </div>
                </div>
              ) : null;
            })()}

            {showOptionPinyin && meta.lang === 'zh' && curAtom.t >= 2 && (() => {
              const sandhi = detectToneSandhi(curWordId, curAtom.p);
              return sandhi ? (
                <div className="bk-sandhi-tip" data-testid="tone-sandhi-tip">
                  <Volume2 size={14} />
                  <span>{sandhi}</span>
                </div>
              ) : null;
            })()}

            {curAtom.audioVerification === 'machine-text-verified-needs-human-review' && <div className="bk-hint-banner" data-testid="audio-machine-reviewed">Giọng AI (TTS), không phải bản thu người thật, đã đối chiếu đúng nội dung bằng máy; phát âm, thanh điệu hoặc giọng bản ngữ chưa xác minh. Chỉ dùng để nghe học, chưa chấm nghe/nói. {(curAtom.a?.includes('v=offline-') || curAtom.a?.includes('v=sp-')) && <a href={withBase('/audio-credits.html')} target="_blank" rel="noopener noreferrer">Nguồn âm thanh và giấy phép</a>}</div>}
            {isTtsPolicyLearningOnlyPath(curAtom.a) && !curAtom.audioVerification && <div className="bk-hint-banner" data-testid="tts-restored-learning-only">Giọng AI (TTS) được khôi phục từ tệp đã lưu; chưa xác minh phát âm bản ngữ. Chỉ dùng để nghe học, chưa chấm nghe/nói.</div>}
            {curAtom.audioVerification === 'human-recorded-text-verified-needs-native-review' && <div className="bk-hint-banner" data-testid="audio-human-reviewed">{meta.lang === 'zh' ? 'Bản thu người thật, đã đối chiếu nguồn và cách đọc; nhận dạng máy không chứng nhận chữ viết, thanh điệu hay giọng bản ngữ. Chỉ dùng để nghe học, chưa chấm nghe/nói.' : 'Bản thu người thật, đã đối chiếu đúng nội dung bằng máy; chưa xác minh giọng vùng miền hoặc phát âm bản ngữ. Chỉ dùng để nghe học, chưa chấm nghe/nói.'} <a href={withBase('/audio-credits.html')} target="_blank" rel="noopener noreferrer">Nguồn và giấy phép bản thu</a></div>}
            {curAtom.readingReview && <div className="bk-hint-banner" data-testid="kanji-reading-review">Âm On/Kun tham khảo theo từ; không phải một cách phát âm riêng lẻ bắt buộc.</div>}
            {curAtom.senseReview === 'needs-character-sense-verification' && <div className="bk-hint-banner">Nghĩa ghi nhớ của chữ đang chờ đối chiếu theo từ; chưa dùng cho thi thử.</div>}
            {curAtom.senseReview === 'corrected-meaning-needs-reassessment' && <div className="bk-hint-banner" data-testid="meaning-reassessment-pending">Nghĩa đã được cập nhật theo từ điển. Tiến độ cũ được giữ; nghĩa mới cần được kiểm tra lại, chưa dùng cho thi thử.</div>}
            {curAtom.senseReview === 'needs-composition-sense-verification' && <div className="bk-hint-banner">Quan hệ nghĩa của các thành phần đang chờ xác minh; chưa dùng cho thi thử.</div>}
            {isAtomAudioPending(curAtom) && <div className="bk-hint-banner" data-testid="audio-review-pending">Âm thanh đang chờ đối chiếu phiên âm. Chưa dùng để đánh giá nghe.</div>}
            {curAtom.ex && curAtom.ex[0] && !safeExample && <div className="bk-hint-banner">Câu ví dụ chờ đủ kiến thức tiên quyết hoặc xác minh ngôn ngữ.</div>}
            {safeExample && curAtom.ex && curAtom.ex[0] && (
              <div className="bk-example-box" data-testid="word-example">
                <button
                  type="button"
                  className="bk-icon-btn is-sm"
                  title="Nghe câu ví dụ"
                  aria-label="Nghe câu ví dụ"
                  disabled={isAtomAudioPending(curAtom)}
                  onClick={() =>
                    speak(curAtom.ex![0], curAtom.ex![3] || '', profile.audioRate, `ex:${curWordId}`)
                  }
                >
                  <Volume2 size={14} />
                </button>
                <div className="bk-example-copy">
                  <div className="bk-example-zh" lang={meta.bcp47}>
                    {curAtom.ex[0]}
                  </div>
                  <div className="bk-example-sub">
                    {showOptionPinyin && <><span>{curAtom.ex[1]}</span> · </>}{curAtom.ex[2]}
                  </div>
                </div>
              </div>
            )}

            <div className="bk-audio-controls">
              <button
                type="button"
                className={`bk-paper-btn ${playingAudioKey === normalAudioKey ? 'is-playing' : ''}`}
                data-testid="btn-audio-normal"
                disabled={isAtomAudioPending(curAtom)}
                title={isAtomAudioPending(curAtom) ? 'Âm thanh đang chờ xác minh' : undefined}
                aria-pressed={playingAudioKey === normalAudioKey}
                onClick={() => {
                  stopPlayAll();
                  speak(curWordId, curAtom.a, profile.audioRate, normalAudioKey);
                }}
              >
                <Volume2 size={15} />{' '}
                {playingAudioKey === normalAudioKey
                  ? 'Đang phát...'
                  : `Nghe (${profile.audioRate.toFixed(2)}x)`}
              </button>
              <button
                type="button"
                className={`bk-paper-btn ${shadowCue && !isPlayingAll ? 'is-playing' : ''}`}
                data-testid="btn-audio-shadow"
                disabled={isAtomAudioPending(curAtom)}
                title={isAtomAudioPending(curAtom) ? 'Âm thanh đang chờ xác minh' : undefined}
                aria-pressed={Boolean(shadowCue && !isPlayingAll)}
                onClick={() => void handleShadowWord(curWordId)}
              >
                <Volume2 size={15} /> {shadowCue && !isPlayingAll ? 'Dừng đọc theo' : 'Nghe & nhại (2 lượt)'}
              </button>
              <button
                type="button"
                className={`bk-paper-btn ${micState?.status === 'listening' && micState.mode !== 'recording' ? 'is-listening' : ''}`}
                data-testid="btn-speak-mic"
                aria-describedby="mic-mode-notice"
                aria-pressed={micState?.status === 'listening' && micState.mode !== 'recording'}
                disabled={micBlocked || (micState?.status === 'listening' && micState.mode === 'recording')}
                title={micBlocked ? 'Đọc và âm thanh đang chờ xác minh' : 'Nhận dạng chữ có thể dùng dịch vụ giọng nói của trình duyệt'}
                onClick={handleToggleMic}
              >
                {micState?.status === 'listening' && micState.mode !== 'recording' ? <MicOff size={14} /> : <Mic size={14} />}
                {micState?.status === 'listening' && micState.mode !== 'recording' ? 'Dừng nghe' : 'Nhận dạng chữ (Mic)'}
              </button>
                <button
                  type="button"
                  className="bk-paper-btn"
                  data-testid="btn-record-mic"
                  aria-describedby="mic-mode-notice"
                  aria-pressed={micState?.status === 'listening' && micState.mode === 'recording'}
                  disabled={micBlocked || (micState?.status === 'listening' && micState.mode !== 'recording')}
                  onClick={handleRecordMic}
                >
                  <Mic size={14} /> {micState?.status === 'listening' && micState.mode === 'recording' ? 'Dừng & nghe lại' : 'Ghi âm & nghe lại'}
                </button>
              {canShowStroke ? (
                <button
                  type="button"
                  className={`bk-paper-btn ${showStroke ? 'is-active' : ''}`}
                  data-testid="btn-toggle-stroke"
                  aria-expanded={showStroke}
                  onClick={() => setShowStroke((s) => !s)}
                >
                  <PenTool size={14} /> {showStroke ? 'Ẩn tập viết' : 'Tập viết nét'}
                </button>
              ) : (
                <button
                  type="button"
                  className={`bk-paper-btn ${showWritePad ? 'is-active' : ''}`}
                  data-testid="btn-toggle-write-pad"
                  aria-expanded={showWritePad}
                  onClick={() => {
                    setShowWritePad((s) => !s);
                    setTypeInput('');
                    setTypeMatched(false);
                  }}
                >
                  <PenTool size={14} /> {showWritePad ? 'Ẩn tập viết' : 'Tập viết / Gõ'}
                </button>
              )}
              {(() => {
                const isSaved = (progress.bookmarkedAtoms ?? []).includes(curWordId);
                return (
                  <button
                    type="button"
                    className={`bk-paper-btn ${isSaved ? 'is-active bk-bookmark-active' : ''}`}
                    data-testid="btn-bookmark-word"
                    aria-pressed={isSaved}
                    onClick={() => onToggleBookmark(curWordId)}
                  >
                    <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                    {isSaved ? 'Đã lưu từ khó' : 'Lưu từ khó'}
                  </button>
                );
              })()}

            </div>

            {!micBlocked && <small id="mic-mode-notice" className="bk-mic-privacy" data-testid="mic-mode-notice">Nhận dạng chữ có thể dùng dịch vụ giọng nói của trình duyệt; ghi âm chỉ lưu trong bộ nhớ. Chưa thể đánh giá chính xác phát âm, âm vị hay thanh điệu.</small>}

            {shadowCue && (
              <div className="bk-shadow-cue" role="status" aria-live="polite" data-testid="shadow-cue-banner">
                <div className="bk-shadow-steps" aria-hidden="true">
                  <span className={shadowCue.step >= 1 ? 'is-on' : ''}>1. Nghe rõ</span>
                  <span className={shadowCue.step >= 2 ? 'is-on' : ''}>2. Nghe chậm</span>
                  <span className={shadowCue.step >= 3 ? 'is-on' : ''}>3. Bạn đọc theo</span>
                </div>
                <div className="bk-shadow-text">
                  <Volume2 size={14} />
                  <span>{shadowCue.text}</span>
                </div>
              </div>
            )}

            {micState && (
              <div
                className={`bk-mic-feedback is-${micState.status}`}
                role="status"
                aria-live="polite"
                data-testid="mic-feedback"
              >
                <div className="bk-mic-fb-copy">
                  <span>{micState.feedbackVi}</span>
                  {micState.status === 'listening' && micState.mode === 'recording' && micState.captureActive && micState.meterAvailable && (
                    <div className="bk-mic-meter" aria-hidden="true">
                      <div className="bk-mic-meter-fill" style={{ width: `${Math.max(0, Math.round(micLevel * 100))}%` }} />
                    </div>
                  )}
                  <small className="bk-mic-privacy">
                    {micState.mode === 'recording' ? 'Bản ghi ở bộ nhớ trình duyệt, không gửi lên máy chủ; tự xóa khi rời bài.' : 'Nhận dạng chữ có thể gửi giọng nói tới dịch vụ của trình duyệt. Không dùng để chấm phát âm hay XP.'}
                  </small>
                </div>
                <div className="bk-mic-fb-actions">
                  {micState.playbackUrl && (
                    <button
                      type="button"
                      className="bk-mini-btn is-accent"
                      data-testid="btn-replay-mic"
                      onClick={() => {
                        stopPodcast();
                        stopPlayAll();
                        stopHanziAudio();
                        stopMicReplay();
                        const a = new Audio(micState.playbackUrl!);
                        micReplayRef.current = a;
                        a.onended = () => {
                          if (micReplayRef.current === a) micReplayRef.current = null;
                        };
                        void a.play().catch(() => {
                          if (micReplayRef.current === a) { micReplayRef.current = null; setMicState(prev => prev ? { ...prev, feedbackVi: 'Trình duyệt không phát được bản ghi này. Bạn có thể ghi lại hoặc tự đọc tiếp.' } : prev); }
                        });
                      }}
                    >
                      <Volume2 size={12} /> Nghe lại giọng mình
                    </button>
                  )}
                  {micState.status !== 'listening' && (
                    <button
                      type="button"
                      className="bk-mini-btn"
                      onClick={() => {
                        cancelMicSession();
                      }}
                    >
                      Tự đọc tiếp
                    </button>
                  )}
                </div>
              </div>
            )}

            {showStroke && (
              <div className="bk-stroke-panel" data-testid="stroke-panel">
                <div className="bk-stroke-canvas">
                  <div ref={strokeRef} />
                  {strokeStatus === 'fallback' && (
                    <span className="bk-stroke-fallback-glyph" aria-label={`Mẫu chữ ${curWordId}`} lang={meta.bcp47}>
                      {curWordId}
                    </span>
                  )}
                </div>
                <div className="bk-stroke-meta">
                  <div className="bk-stroke-actions">
                    <button
                      type="button"
                      className={`bk-mini-btn ${strokeMode === 'animate' ? 'is-accent' : ''}`}
                      data-testid="btn-stroke-animate"
                      onClick={() => {
                        if (strokeMode === 'animate') writerRef.current?.animateCharacter();
                        else setStrokeMode('animate');
                      }}
                    >
                      Xem nét mẫu
                    </button>
                    <button
                      type="button"
                      className={`bk-mini-btn ${strokeMode === 'trace' ? 'is-accent' : ''}`}
                      data-testid="btn-stroke-trace"
                      onClick={() => setStrokeMode('trace')}
                    >
                      Tự đồ nét
                    </button>
                  </div>
                  <span className="bk-stroke-note" data-testid="stroke-feedback">
                    {strokeStatus === 'loading'
                      ? `Đang nạp thứ tự nét cho chữ「${curWordId}」...`
                      : strokeStatus === 'fallback'
                        ? `Chữ「${curWordId}」hiển thị ô điền tự tập viết chuẩn.`
                        : strokeMode === 'trace'
                          ? traceFeedback || `Dùng chuột hoặc ngón tay vẽ từng nét chữ「${curWordId}」.`
                          : `Thứ tự nét chuẩn cho chữ「${curWordId}」— chuyển sang "Tự đồ nét" để tập viết tay!`}
                  </span>
                </div>
              </div>
            )}

            {showWritePad && !canShowStroke && (
              <div className="bk-write-pad" data-testid="universal-write-pad">
                <div className="bk-write-pad-head">
                  <div className="bk-stroke-actions">
                    <button
                      type="button"
                      className={`bk-mini-btn ${writeMode === 'type' ? 'is-accent' : ''}`}
                      onClick={() => setWriteMode('type')}
                    >
                      Gõ chính tả
                    </button>
                    <button
                      type="button"
                      className={`bk-mini-btn ${writeMode === 'draw' ? 'is-accent' : ''}`}
                      onClick={() => setWriteMode('draw')}
                    >
                      Viết tay trên giấy
                    </button>
                  </div>
                  <span className="bk-write-pad-target" lang={meta.bcp47}>
                    Mẫu: <strong>{curWordId}</strong>{showOptionPinyin && ` (${curAtom.p})`}
                  </span>
                </div>

                {writeMode === 'type' ? (
                  <div className="bk-write-type-row">
                    <input
                      id="lesson-write-practice"
                      name="writePractice"
                      type="text"
                      aria-label={`Gõ lại chính tả ${curWordId}`}
                      className={`bk-write-input ${typeMatched ? 'is-ok' : ''}`}
                      data-testid="input-write-practice"
                      lang={meta.bcp47}
                      autoComplete="off"
                      spellCheck={false}
                      value={typeInput}
                      placeholder={`Gõ lại「${curWordId}」để nhớ chính tả...`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTypeInput(val);
                        const norm = (s: string) =>
                          s.normalize('NFC').replace(/‿/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
                        const ok = norm(val) === norm(curWordId);
                        setTypeMatched(ok);
                        if (ok) {
                          playBookChime('lock');
                          speak(curWordId, curAtom.a, profile.audioRate, `wr:${curWordId}`);
                        }
                      }}
                    />
                    {(() => {
                      const cleanDisplay = curWordId.normalize('NFC').replace(/‿/g, ' ').replace(/\s+/g, ' ').trim();
                      const norm = (s: string) =>
                        s.normalize('NFC').replace(/‿/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
                      const cleanTarget = cleanDisplay.toLowerCase();
                      const cleanTyped = norm(typeInput);
                      let matchedLen = 0;
                      while (
                        matchedLen < cleanTyped.length &&
                        matchedLen < cleanTarget.length &&
                        cleanTyped[matchedLen] === cleanTarget[matchedLen]
                      ) {
                        matchedLen++;
                      }
                      const hasMismatch = cleanTyped.length > matchedLen;
                      return (
                        <div className={`bk-write-status ${typeMatched ? 'is-ok' : hasMismatch ? 'is-warn' : ''}`}>
                          {typeMatched ? (
                            'Chuẩn chính tả! Đã phát lại âm chuẩn.'
                          ) : cleanTyped.length === 0 ? (
                            'Gõ đúng từng ký tự (có phân biệt mạo từ/dấu nếu có)'
                          ) : hasMismatch ? (
                            <>
                              Khớp <strong className="bk-diff-ok">{cleanDisplay.slice(0, matchedLen)}</strong> — ký tự kế tiếp là{' '}
                              <strong className="bk-diff-next">「{cleanDisplay[matchedLen] ?? ''}」</strong>
                            </>
                          ) : (
                            <>
                              Đúng rồi ({matchedLen}/{cleanTarget.length}):{' '}
                              <strong className="bk-diff-ok">{cleanDisplay.slice(0, matchedLen)}</strong>… tiếp tục nhé!
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="bk-write-draw-wrap">
                    <div className="bk-draw-surface">
                      <span className="bk-draw-guide" aria-hidden="true" lang={meta.bcp47}>
                        {curWordId}
                      </span>
                      <canvas
                        ref={drawCanvasRef}
                        width={360}
                        height={120}
                        className="bk-draw-canvas"
                        onPointerDown={(e) => {
                          const c = drawCanvasRef.current;
                          if (!c) return;
                          const ctx = c.getContext('2d');
                          if (!ctx) return;
                          const r = c.getBoundingClientRect();
                          isDrawingRef.current = true;
                          c.setPointerCapture(e.pointerId);
                          ctx.strokeStyle = profile.paperTone === 'night' ? '#84dbb9' : '#1a5c48';
                          ctx.lineWidth = 3.2;
                          ctx.lineCap = 'round';
                          ctx.lineJoin = 'round';
                          ctx.beginPath();
                          ctx.moveTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
                        }}
                        onPointerMove={(e) => {
                          if (!isDrawingRef.current) return;
                          const c = drawCanvasRef.current;
                          if (!c) return;
                          const ctx = c.getContext('2d');
                          if (!ctx) return;
                          const r = c.getBoundingClientRect();
                          ctx.lineTo(((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height);
                          ctx.stroke();
                        }}
                        onPointerUp={() => {
                          isDrawingRef.current = false;
                        }}
                        onPointerCancel={() => {
                          isDrawingRef.current = false;
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="bk-mini-btn"
                      onClick={() => {
                        const c = drawCanvasRef.current;
                        const ctx = c?.getContext('2d');
                        if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
                      }}
                    >
                      <RotateCcw size={12} /> Xóa viết lại
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Word Family / Compositional Graph (all 8 languages) */}
            {curAtom.t >= 2 && visibleComponents.length > 0 ? (
              <div className="bk-morph-card">
                <div className="bk-section-kicker">GHÉP TỪ GỐC ĐÃ HỌC (BẤM TỪNG PHẦN ĐỂ NGHE)</div>
                <div className="bk-morph-list">
                  {visibleComponents.map((ch, idx) => {
                    const sub = corpus.atoms[ch];
                    return (
                      <button
                        key={`${ch}-${idx}`}
                        type="button"
                        className="bk-morph-item is-clickable"
                        data-testid={`morph-char-${idx}`}
                        onClick={() => sub && speak(ch, sub.a, profile.audioRate, `morph:${ch}`)}
                      >
                        <strong lang={meta.bcp47}>{ch}</strong>
                        <span>{safeStudyMetadata(corpus, sub?.hv, exposureSet) || (showOptionPinyin ? sub?.p : '') || ''}</span>
                        <small>{safeStudyPreviewGloss(corpus, sub, exposureSet) || 'Chú thích chờ xác minh'}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              learnedCompounds.length > 0 && (() => {
                const activeCompoundId =
                  previewCompoundId && learnedCompounds.includes(previewCompoundId) ? previewCompoundId : null;
                const activeCompound = activeCompoundId ? corpus.atoms[activeCompoundId] : null;
                return (
                  <div className="bk-morph-card" data-testid="hanzigraph-family">
                    <div className="bk-section-kicker">
                      NHÁNH TỪ GHÉP TỪ「{curWordId}」· {learnedCompounds.length} TỪ ĐÃ HỌC
                    </div>
                    <div className="bk-unlock-pills">
                      {learnedCompounds.slice(0, 6).map((w) => {
                        const isSelected = activeCompoundId === w;
                        const compAtom = corpus.atoms[w];
                        const compVi = safeStudyPreviewGloss(corpus, compAtom, exposureSet);
                        return (
                          <button
                            key={w}
                            type="button"
                            className={`bk-unlock-chip ${isSelected ? 'is-active' : ''}`}
                            data-testid={`hanzigraph-chip-${w}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setPreviewCompoundId(isSelected ? null : w);
                              if (compAtom) {
                                speak(w, compAtom.a, profile.audioRate, `hg:${w}`);
                              }
                            }}
                          >
                            <span lang={meta.bcp47}>{w}</span>
                            {showOptionPinyin && compAtom?.p && <small className="bk-chip-sub">{compAtom.p}</small>}
                            {compVi && <small className="bk-chip-vi">· {compVi}</small>}
                          </button>
                        );
                      })}
                    </div>
                    {activeCompoundId && activeCompound && (
                      <div className="bk-hanzigraph-preview" data-testid="hanzigraph-preview">
                        <div className="bk-hg-eq" aria-label={`Cấu tạo ${activeCompoundId}`}>
                          {exposedStudyComponents(corpus, activeCompoundId, exposureSet).map((ch, ci) => {
                            const piece = corpus.atoms[ch];
                            const isRoot = ch === curWordId;
                            return (
                              <span key={`${ch}-${ci}`} className="bk-hg-piece-wrap">
                                {ci > 0 && <span className="bk-hg-plus">+</span>}
                                <span className={`bk-hg-char ${isRoot ? 'is-root' : ''}`}>
                                  <strong lang={meta.bcp47}>{ch}</strong>
                                  <small>{safeStudyPreviewGloss(corpus, piece, exposureSet) || (showOptionPinyin ? piece?.p : '') || ''}</small>
                                </span>
                              </span>
                            );
                          })}
                          <span className="bk-hg-plus">=</span>
                          <span className="bk-hg-result">
                            <strong lang={meta.bcp47}>{activeCompoundId}</strong>
                            {showOptionPinyin && <span>{activeCompound.p}</span>}
                          </span>
                        </div>
                        <div className="bk-hg-meta">
                          <span>
                            <strong>{safeStudyPreviewGloss(corpus, activeCompound, exposureSet) || 'Chú thích chờ xác minh'}</strong>
                            {safeStudyMetadata(corpus, activeCompound.hv, exposureSet) ? ` · ${safeStudyMetadata(corpus, activeCompound.hv, exposureSet)}` : ''}
                          </span>
                          <span className="bk-hg-badge">
                            {meta.ringNames[activeCompound.r - 1] ?? `Vòng ${activeCompound.r}`} · Tầng {activeCompound.t}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Mobile CTA to move to right practice page */}
        <div className="bk-mobile-next-pane">
          {phase!=='learn'&&!quizReady?quizBlockedControl:<button
            type="button"
            className="bk-primary-cta"
            data-testid="btn-mobile-next-pane"
            onClick={() => {
              if (phase === 'learn') {
                setMobilePane('practice');
              } else {
                startPractice();
              }
            }}
          >
            {phase === 'learn' ? 'Sang khóa chữ đang học' : 'Sang trang luyện tập'} <ArrowRight size={16} />
          </button>}
        </div>

        <div className="bk-page-foot">
          {prevLesson ? (
            <button
              type="button"
              className="bk-turn-link"
              data-testid="btn-prev-lesson"
              onClick={() => onTurnToLesson(prevLesson, 'prev')}
            >
              <ArrowLeft size={14} /> Trang trước (Bài #{prevLesson.tu})
            </button>
          ) : (
            <span>Đầu chương</span>
          )}
          <span>Trang {pageLeftNum}</span>
        </div>
        </>}
      </section>

      {/* CENTER BOOK SPINE / GUTTER */}
      <div className="bk-gutter" aria-hidden="true" />

      {/* RIGHT PAGE: Zero-Leak Practice with Progressive Hint Retry & Turn to Next Page */}
      <section
        className={`bk-page bk-page-right ${mobilePane === 'study' ? 'is-mobile-hidden' : ''}`}
        ref={practicePageRef} tabIndex={-1}
        aria-label="Trang luyện tập và hoàn thành bài"
      >
        <div className="bk-page-head">
          <span className="bk-running-head">
            {phase === 'learn' ? 'HỌC TỪNG CHỮ · KHÓA TRÍ NHỚ' : 'LUYỆN PHẢN XẠ · 0 CHỮ LẠ'}
          </span>
          <div className="bk-head-actions">

            <span className="bk-pill-muted">
              {phase === 'learn' ? `${lesson.w.length} bước học` : `${quizQueue.length} câu hỏi`}
            </span>
          </div>
        </div>

        {phase === 'learn' && curAtom && (() => {
          const isCurLocked = Boolean(lockedWords[curWordId]);
          const lockedCount = lesson.w.filter((id) => lockedWords[id]).length;
          const nextUnlearnedIdx = lesson.w.findIndex((id, idx) => idx > selectedIdx && !lockedWords[id]);
          const fallbackUnlearnedIdx = lesson.w.findIndex((id) => !lockedWords[id]);
          const nextStepIdx = nextUnlearnedIdx !== -1 ? nextUnlearnedIdx : fallbackUnlearnedIdx;
          const allLocked = lockedCount >= lesson.w.length;

          return (
            <div className="bk-practice-ready" data-testid="phase-learn">
              <div className="bk-ready-card">
                <div className="bk-learn-step-head">
                  <span className="bk-section-kicker">
                    HỌC TỪNG CHỮ · BƯỚC {selectedIdx + 1} / {lesson.w.length}
                  </span>
                  <span className="bk-pill-done">
                    Đã nạp {lockedCount}/{lesson.w.length}
                  </span>
                </div>

                <h2 className="bk-ready-title">
                  Khóa nhanh {isCjkLike ? 'chữ' : 'từ'}「{curWordId}」{showOptionPinyin && ` (${curAtom.p})`} vào trí nhớ
                </h2>

                <div className="bk-learn-prompt">
                  <button
                    type="button"
                    className="bk-paper-btn"
                    disabled={isAtomAudioPending(curAtom)}
                    onClick={() => speak(curWordId, curAtom.a, profile.audioRate, `lock:${curWordId}`)}
                  >
                    <Volume2 size={15} /> Nghe lại「{curWordId}{showOptionPinyin && ` · ${curAtom.p}`}」
                  </button>
                  <p>
                    Xem mục từ &amp; mẹo nhớ, rồi chọn nghĩa tiếng Việt đúng của{' '}
                    <strong lang={meta.bcp47}>{curWordId}</strong>:
                  </p>
                </div>

                <div className="bk-lock-choices">
                  {learnLockOptions.map((opt, optIdx) => {
                    const isPickedWrong = lockWrong === opt.value;
                    const isCorrectDone = isCurLocked && opt.correct;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        data-testid={`lock-opt-${optIdx}`}
                        disabled={isCurLocked}
                        className={`bk-choice-btn ${isCorrectDone ? 'is-correct' : isPickedWrong ? 'is-wrong' : ''}`}
                        onClick={() => {
                          if (opt.correct) {
                            setLockWrong(null);
                            setLockedWords((prev) => ({ ...prev, [curWordId]: true }));
                            playBookChime('lock');
                            speak(curWordId, curAtom.a, profile.audioRate, `lock-ok:${curWordId}`);
                          } else {
                            playBookChime('incorrect'); setLockWrong(opt.value);
                          }
                        }}
                      >
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {lockWrong && !isCurLocked && (
                  <div className="bk-hint-banner" role="status" data-testid="lock-wrong-hint">
                    <Lightbulb size={15} />
                    <span>
                      Chưa đúng — xem lại mẹo nhớ chữ <strong lang={meta.bcp47}>{curWordId}</strong> rồi chọn lại.
                    </span>
                    <button
                      type="button"
                      className="bk-mini-btn bk-mobile-only-inline"
                      data-testid="btn-jump-study-pane"
                      onClick={() => jumpToMobilePane('study')}
                    >
                      Xem lại chữ
                    </button>
                  </div>
                )}

                {isCurLocked ? (
                  <div className="bk-learn-next-box">
                    <div className="bk-feedback-bar is-ok">
                      <div className="bk-feedback-msg">
                        <CheckCircle2 size={16} /> Đã khóa chữ <strong lang={meta.bcp47}>{curWordId}</strong> ({showOptionPinyin && `${curAtom.p} = `}
                        {curAtom.v.split(/[;,]/)[0].trim()})!
                      </div>
                    </div>

                    {!allLocked && nextStepIdx !== -1 ? (
                      <MagneticButton
                        type="button"
                        className="bk-primary-cta is-hero"
                        data-testid="btn-learn-next-word"
                        onClick={() => {
                          setSelectedIdx(nextStepIdx);
                          setLockWrong(null);
                          setShowStroke(false);
                          const nextId = lesson.w[nextStepIdx];
                          const nextAtom = corpus.atoms[nextId];
                          if (nextAtom) {
                            speak(nextId, nextAtom.a, profile.audioRate, `study:${nextId}:norm`);
                          }
                        }}
                      >
                        <span>
                          Học chữ tiếp theo ({nextStepIdx + 1}/{lesson.w.length})
                        </span>
                        <ArrowRight size={16} />
                      </MagneticButton>
                    ) : !quizReady ? quizBlockedControl : (
                      <MagneticButton
                        type="button"
                        className="bk-primary-cta is-hero"
                        data-testid="btn-start-quiz"
                        onClick={() => {
                          stopPlayAll();
                          startPractice();
                        }}
                      >
                        <span>Đã nạp đủ {lesson.w.length} chữ · Vào luyện phản xạ ({baseQuestions.length} câu)</span>
                        <ArrowRight size={16} />
                      </MagneticButton>
                    )}
                  </div>
                ) : (
                  <div className="bk-learn-fasttrack">
                    <button
                      type="button"
                      className="bk-more-toggle"
                      data-testid="btn-skip-to-ready"
                      onClick={() => { if (canFastTrack) setPhase('ready'); }}
                      disabled={!canFastTrack}
                      aria-describedby={!canFastTrack ? 'bk-fasttrack-locked-reason' : undefined}
                    >
                      {canFastTrack ? `Xem bảng tổng hợp ${lesson.w.length} ${isCjkLike ? 'chữ' : 'từ'} và vào luyện phản xạ` : 'Xem bảng tổng hợp · chưa mở'}
                    </button>
                    {!canFastTrack && <p id="bk-fasttrack-locked-reason" className="bk-fasttrack-locked-reason">
                      Hoàn thành các bước học từng {isCjkLike ? 'chữ' : 'từ'} để mở bảng tổng hợp.
                    </p>}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {phase === 'ready' && (
          <div className="bk-practice-ready" data-testid="practice-ready">
            <div className="bk-ready-editorial">
              <div className="bk-ready-top">
                <div>
                  <div className="bk-section-kicker">BẢNG TỪ TRANG BÀI #{lesson.tu}</div>
                  <h2 className="bk-ready-title">{lesson.w.length} từ cốt lõi trên trang này</h2>
                </div>
                <button
                  type="button"
                  className={`bk-paper-btn ${isPlayingAll ? 'is-playing' : ''}`}
                  data-testid="btn-play-all"
                  onClick={() => void handlePlayAllWords()}
                >
                  <Volume2 size={15} /> {isPlayingAll ? 'Dừng đọc mẫu' : 'Nghe & Đọc theo cả bài'}
                </button>
              </div>

              <div className="bk-summary-list">
                {lesson.w.map((id, i) => {
                  const a = corpus.atoms[id];
                  if (!a) return null;
                  const rowKey = `sum:${id}`;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`bk-summary-row ${selectedIdx === i ? 'is-focused' : ''} ${playingAudioKey === rowKey ? 'is-playing' : ''}`}
                      onClick={() => {
                        stopPlayAll();
                        setSelectedIdx(i);
                        speak(id, a.a, profile.audioRate, rowKey);
                      }}
                    >
                      <span className="bk-summary-idx">0{i + 1}</span>
                      <span className="bk-summary-hz" lang={meta.bcp47}>
                        {id}
                      </span>
                      <span className="bk-summary-mid">
                        {showOptionPinyin && <span className="bk-summary-py">{a.p}</span>}
                        <span className="bk-summary-v">{a.v.split(/[;,]/)[0]}</span>
                      </span>
                      <Volume2 size={15} className="bk-summary-spk" />
                    </button>
                  );
                })}
              </div>

              <StudyAudioPlayer
                ref={podcastRef}
                onBeforeStart={()=>{
                  stopPlayAll();
                  if(stopMicRef.current)cancelMicSession();
                  else stopMicReplay();
                }}
                title={`Bài #${lesson.tu}`}
                tracks={lesson.w
                  .map((id) => ({ id, atom: corpus.atoms[id] }))
                  .filter((t) => Boolean(t.atom))}
                audioBaseUrl={corpus.audioBaseUrl}
                bcp47={meta.bcp47}
                audioRate={profile.audioRate}
                showPhonetics={showOptionPinyin}
                onActiveTrackChange={(aid) => {
                  if (!aid) return;
                  const idx = lesson.w.indexOf(aid);
                  if (idx >= 0) setSelectedIdx(idx);
                }}
              />

              <div className="bk-marginalia">
                <strong>Mẹo nhớ nhanh trang này:</strong>{' '}
                {lesson.t === 1
                  ? 'Bấm từng chữ để nghe phát âm, tập viết nét hoặc luyện đọc Mic trước khi làm bài.'
                  : 'Mỗi từ ghép được kiểm tra các đơn vị cấu thành đã xác thực trước khi giao bài.'}
              </div>

              {!quizReady?quizBlockedControl:<MagneticButton
                type="button"
                className="bk-primary-cta is-hero"
                data-testid="btn-start-quiz"
                onClick={() => {
                  stopPlayAll();
                  startPractice();
                }}
              >
                <span>{isPreviouslyDone ? 'Làm lại bài luyện phản xạ' : `Bắt đầu luyện phản xạ (${baseQuestions.length} câu)`}</span>
                <ArrowRight size={16} />
              </MagneticButton>}
            </div>
          </div>
        )}

        {phase === 'quiz' && quizQueue[qIdx] && (() => {
          const q = quizQueue[qIdx];
          const answered = picked !== null;
          const listeningAnswerReady = canAnswerListening(q);
          const isCorrect = picked === q.atomId;
          const hasRetryHint = !q.mandatoryTyping && !answered && wrongAttempts.length > 0;
          const recallReadingAllowed = !q.mandatoryTyping && allowsPhoneticRecall(corpus, q.atom);
          const recallAnswerLabel = recallReadingAllowed ? `từ hoặc ${meta.phoneticLabel} đúng` : 'từ đúng, giữ nguyên dấu và cách viết';

          const hintText = safeStudyRetryHint(corpus, q.atom, exposureSet, showOptionPinyin, meta);

          const modeBadge =
            q.isRetry
              ? 'Ôn lại để nhớ chắc'
              : q.kind === 'listen-to-hz'
                ? 'Luyện nghe phân biệt âm'
                : q.kind === 'compose-word'
                  ? 'Ghép chữ đơn thành từ'
                  : q.kind === 'context-cloze'
                    ? 'Điền từ vào câu thật'
                    : q.scaffold === 'guided'
                      ? 'Vòng 1/2: Nhận diện'
                      : 'Vòng 2/2: Gợi nhớ';

          return (
            <div className="bk-quiz-body" data-testid="phase-quiz" data-quiz-kind={q.kind}>
              <div className="bk-quiz-progress-row">
                <span>
                  Câu {qIdx + 1} / {quizQueue.length} · {modeBadge}
                </span>
                <div className="bk-quiz-meta-actions">
                  {!q.mandatoryTyping && profile.ageGroup !== 'kid' && (q.kind === 'vi-to-hz' || q.kind === 'listen-to-hz' || q.kind === 'context-cloze') && (
                    <button
                      type="button"
                      className={`bk-mini-btn ${quizInputMode === 'typing' ? 'is-accent' : ''}`}
                      data-testid="btn-toggle-typing-recall"
                      aria-pressed={quizInputMode === 'typing'}
                      disabled={!listeningAnswerReady}
                      onClick={() => {
                        setQuizInputMode((m) => (m === 'typing' ? 'choice' : 'typing'));
                        setTypingAnswer('');
                        setTypingHintShown(false);
                      }}
                      title="Chuyển giữa bấm chọn và tự gõ để nhớ sâu gấp 3 lần"
                    >
                      <Keyboard size={13} /> {quizInputMode === 'typing' ? 'Gõ' : 'Gõ nhớ'}
                    </button>
                  )}
                  <span>Đúng: {correctCount}</span>
                </div>
              </div>
              <div className="bk-bar-track" aria-hidden="true">
                <div
                  className="bk-bar-fill"
                  style={{ width: `${Math.round(((qIdx + (answered ? 1 : 0)) / quizQueue.length) * 100)}%` }}
                />
              </div>

              <div
                key={`${qIdx}-${q.atomId}-${q.kind}-${shakeTick > 0 && !answered ? shakeTick : 0}`}
                className={`bk-quiz-card-wrap bk-anim-fade ${shakeTick > 0 && !answered ? 'is-shaking' : ''}`}
              >
                  <div className="bk-quiz-prompt-box">
                    <div className="bk-quiz-instruction">
                      {q.mandatoryTyping ? 'Gõ chính xác từ đã học, giữ nguyên dấu và chữ theo ngôn ngữ:' : q.kind === 'hz-to-vi'
                        ? `Nghe & nhìn từ ${activeLangSpec.nameVi} — chọn nghĩa tiếng Việt đúng:`
                        : q.kind === 'listen-to-hz'
                          ? quizInputMode === 'typing' && profile.ageGroup !== 'kid'
                            ? `Nghe phát âm ${activeLangSpec.nameVi} (ẩn chữ) — gõ ${recallAnswerLabel}:`
                            : `Nghe phát âm ${activeLangSpec.nameVi} (ẩn chữ) — chọn đáp án đúng:`
                          : q.kind === 'context-cloze'
                            ? quizInputMode === 'typing' && profile.ageGroup !== 'kid'
                              ? `Đọc câu giao tiếp — gõ ${recallAnswerLabel} vào ô trống:`
                              : 'Đọc câu giao tiếp — chọn từ điền vào ô trống:'
                            : q.kind === 'compose-word'
                              ? 'Bấm ghép đúng thứ tự các gốc đã học để tạo thành từ ghép:'
                              : quizInputMode === 'typing' && profile.ageGroup !== 'kid'
                                ? `Gõ ${recallAnswerLabel} tương ứng với nghĩa:`
                                : `Chọn từ ${activeLangSpec.nameVi} tương ứng với nghĩa:`}
                    </div>

                    {q.kind === 'listen-to-hz' ? (
                      <div className="bk-listen-prompt">
                        <button
                          type="button"
                          className="bk-listen-orb"
                          data-testid="btn-quiz-listen-main"
                          disabled={!answered && listeningStatus === 'playing'}
                          onClick={() => answered ? speak(q.atomId, q.atom.a, profile.audioRate, `ql:${q.atomId}`) : void playQuizListening()}
                        >
                          <Volume2 size={24} />
                          <span>{!answered && listeningStatus === 'playing' ? 'Đang phát…' : !answered && listeningStatus === 'failed' ? 'Thử nghe lại' : 'Nghe phát âm'}</span>
                        </button>
                        {!answered && <p role="status" aria-live="polite" data-testid="quiz-listening-status">
                          {listeningStatus === 'ready' ? 'Đã nghe xong · chọn đáp án.' : listeningStatus === 'failed' ? 'Chưa phát được âm thanh. Hãy thử nghe lại; chưa tính điểm.' : listeningStatus === 'playing' ? 'Nghe hết âm thanh trước khi trả lời.' : 'Bấm nghe phát âm để mở đáp án.'}
                        </p>}
                      </div>
                    ) : q.kind === 'context-cloze' && q.clozeSentence ? (
                      <div className="bk-cloze-prompt">
                        <div className="bk-cloze-zh" lang={meta.bcp47}>
                          {answered ? q.clozeSentence.fullZh : q.clozeSentence.maskedZh}
                        </div>
                        {showOptionPinyin && (answered ? q.clozeSentence.fullPinyin : q.clozeSentence.maskedPinyin) && (
                          <div className="bk-cloze-pinyin" data-testid="cloze-pinyin">
                            {answered ? q.clozeSentence.fullPinyin : q.clozeSentence.maskedPinyin}
                          </div>
                        )}
                        {answered && <div className="bk-cloze-vi">{q.clozeSentence.vi}</div>}
                        <button
                          type="button"
                          disabled={!answered || isAtomAudioPending(q.atom)}
                          className="bk-mini-btn"
                          onClick={() =>
                            answered && speak(q.clozeSentence!.fullZh, q.clozeSentence!.audio || '', profile.audioRate, `qcloze:${q.atomId}`)
                          }
                        >
                          <Volume2 size={13} /> Nghe cả câu mẫu
                        </button>
                      </div>
                    ) : q.kind === 'compose-word' ? (
                      <div className="bk-compose-prompt">
                        <div className="bk-quiz-vi-prompt">{q.atom.v.split(/[;,]/)[0].trim()}</div>
                        <div className="bk-quiz-audio-row">
                          {showOptionPinyin && <span className="bk-word-pinyin">{q.atom.p}</span>}
                          <button
                            type="button"
                            className="bk-mini-btn"
                            disabled={isAtomAudioPending(q.atom)}
                            onClick={() => speak(q.atomId, q.atom.a, profile.audioRate, `qcmp:${q.atomId}`)}
                          >
                            <Volume2 size={13} /> Nghe từ mẫu
                          </button>
                        </div>
                        <div className="bk-compose-slots" data-testid="compose-slots">
                          {(q.composeExpectedParts ?? getAtomComponents(q.atomId, corpus)).map((_, si) => {
                            const tid = composedTileIds[si];
                            const tile = tid ? q.composeTiles?.find((t) => t.id === tid) : null;
                            return (
                              <button
                                key={si}
                                type="button"
                                aria-label={tile ? `Bỏ mảnh ${tile.char} khỏi ô ${si + 1}` : `Ô ghép chữ ${si + 1} (trống)`}
                                className={`bk-compose-slot ${tile ? 'is-filled' : ''} ${answered ? (isCorrect ? 'is-ok' : 'is-err') : ''}`}
                                disabled={!tile || answered}
                                onClick={() => setComposedTileIds((prev) => prev.filter((_, i) => i !== si))}
                              >
                                <span lang={meta.bcp47}>{tile ? tile.char : ''}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div
                          className={q.kind === 'hz-to-vi' ? `bk-hanzi-glyph ${!isCjkLike ? 'is-latin-quiz' : ''}` : 'bk-quiz-vi-prompt'}
                          lang={q.kind === 'hz-to-vi' ? meta.bcp47 : 'vi'}
                        >
                          {q.kind === 'hz-to-vi' ? q.atomId : q.typingPrompt ?? q.atom.v.split(/[;,]/)[0].trim()}
                        </div>
                        <div className="bk-quiz-audio-row">
                          {q.kind === 'hz-to-vi' && showPinyinInQuiz && showOptionPinyin && (
                            <span className="bk-word-pinyin">{q.atom.p}</span>
                          )}
                          <button
                            type="button"
                            className="bk-mini-btn"
                            disabled={isAtomAudioPending(q.atom) || (q.kind !== 'hz-to-vi' && !answered)}
                          onClick={() => speak(q.atomId, q.atom.a, profile.audioRate, `qprompt:${q.atomId}`)}
                          >
                            <Volume2 size={13} /> {q.kind === 'hz-to-vi' ? 'Nghe lại' : 'Nghe âm gợi ý'}
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {hasRetryHint && (() => {
                    const contrastive = buildContrastiveFeedback(q.atomId, wrongAttempts[0], corpus);
                    return (
                      <div className="bk-hint-banner" role="status" aria-live="polite" data-testid="quiz-retry-hint">
                        <Lightbulb size={16} />
                        <span>
                          {contrastive ? `${contrastive} · ` : ''}
                          Gợi ý nhớ nhanh: <strong>{hintText || 'Bấm Nghe lại phát âm'}</strong>
                        </span>
                      </div>
                    );
                  })()}

                  {q.kind === 'compose-word' && q.composeTiles ? (
                    <div className="bk-compose-bank" data-testid="compose-bank">
                      {q.composeTiles.map((tile) => {
                        const used = composedTileIds.includes(tile.id);
                        return (
                          <button
                            key={tile.id}
                            type="button"
                            disabled={used || answered}
                            data-testid={`compose-tile-${tile.char}`}
                            className={`bk-compose-tile ${used ? 'is-used' : ''}`}
                            onClick={() => handleTapComposeTile(tile.id)}
                          >
                            <strong lang={meta.bcp47}>{tile.char}</strong>
                            {showOptionPinyin && tile.hint && <small>{tile.hint}</small>}
                            {tile.meaning && <span className="bk-tile-vi">{tile.meaning}</span>}
                          </button>
                        );
                      })}
                    </div>
                  ) : q.mandatoryTyping || (quizInputMode === 'typing' &&
                    profile.ageGroup !== 'kid' &&
                    (q.kind === 'vi-to-hz' || q.kind === 'listen-to-hz' || q.kind === 'context-cloze')) ? (
                    <div className="bk-typing-recall" data-testid="quiz-typing-recall">
                      <form className="bk-typing-form" onSubmit={handleSubmitTypingRecall}>
                        <input
                          id="quiz-typing-recall-input"
                          name="quizTypingRecall"
                          type="text"
                          className={`bk-typing-input ${answered ? (isCorrect ? 'is-ok' : 'is-err') : ''}`}
                          data-testid="input-typing-recall"
                          aria-label={q.mandatoryTyping || !recallReadingAllowed ? "Gõ chữ hoặc từ đúng, giữ nguyên dấu và cách viết" : `Gõ từ hoặc ${meta.phoneticLabel} đúng`}
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          disabled={answered || !listeningAnswerReady}
                          lang={meta.bcp47}
                          onCompositionStart={()=>{typingCompositionRef.current=true;}}
                          onCompositionEnd={()=>{typingCompositionRef.current=false;}}
                          onKeyDown={e=>{if(e.nativeEvent.isComposing||e.keyCode===229)e.stopPropagation();}}
                          value={typingAnswer}
                          placeholder={q.mandatoryTyping || !recallReadingAllowed ? "Gõ chữ hoặc từ đúng, giữ nguyên dấu..." : `Gõ ${activeLangSpec.nameVi} hoặc ${meta.phoneticLabel}...`}
                          onChange={(e) => setTypingAnswer(e.target.value)}
                        />
                        <button
                          type="submit"
                          className="bk-mini-btn is-accent"
                          data-testid="btn-submit-typing-recall"
                          disabled={answered || !typingAnswer.trim() || !listeningAnswerReady}
                        >
                          Kiểm tra
                        </button>
                      </form>
                      {!q.mandatoryTyping && !recallReadingAllowed && <small className="bk-typing-hint-pill">Phiên âm chỉ dùng để gợi nhớ phát âm; khi gõ cần đúng cách viết.</small>}
                      <div className="bk-typing-actions">
                        {!q.mandatoryTyping && !answered && (
                          <button
                            type="button"
                            className="bk-mini-btn"
                            data-testid="btn-typing-hint"
                            disabled={!listeningAnswerReady}
                            onClick={() => setTypingHintShown(true)}
                          >
                            <Lightbulb size={13} /> Gợi ý mở đầu
                          </button>
                        )}
                        {!q.mandatoryTyping && typingHintShown && !answered && (
                          <span className="bk-typing-hint-pill" data-testid="typing-hint-text">
                            Mở đầu: <strong>{(recallReadingAllowed && !isAtomAudioPending(q.atom) ? (q.atom.p || q.atomId) : q.atomId).slice(0, 2)}…</strong> ({q.atomId.length} ký tự)
                            {!recallReadingAllowed && !q.atom.readingReview && !isAtomAudioPending(q.atom) && q.atom.p && <> · Phiên âm: <strong>{q.atom.p.slice(0, 2)}…</strong></>}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={`bk-options-grid ${q.options.length === 3 ? 'is-three' : ''}`}>
                      {q.options.map((opt, oIdx) => {
                        const wasEliminated = wrongAttempts.includes(opt.value);
                        const isHanziOpt = q.kind !== 'hz-to-vi';
                        const stateCls = !answered
                          ? wasEliminated
                            ? 'is-wrong is-dim'
                            : ''
                          : opt.correct
                            ? 'is-correct'
                            : picked === opt.value
                              ? 'is-wrong'
                              : 'is-dim';
                        const showSub =
                          isHanziOpt &&
                          Boolean(opt.sub) &&
                          showOptionPinyin &&
                          (answered || q.kind !== 'listen-to-hz' || wrongAttempts.length > 0 || profile.ageGroup === 'kid');
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={answered || wasEliminated || !listeningAnswerReady}
                            data-testid={`quiz-opt-${oIdx}`}
                            className={`bk-choice-btn ${isHanziOpt ? 'is-hanzi' : ''} ${stateCls}`}
                            onClick={() => handleSelectQuizOption(opt.value, opt.correct)}
                          >
                            <span className="bk-choice-key" aria-hidden="true">
                              {oIdx + 1}
                            </span>
                            <span className="bk-choice-content">
                              <span lang={isHanziOpt ? meta.bcp47 : 'vi'}>{opt.label}</span>
                              {showSub && <small className="bk-choice-sub">{opt.sub}</small>}
                              {answered && isHanziOpt && opt.meaning && (
                                <small className="bk-choice-meaning">{opt.meaning}</small>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
              </div>

              {answered && (
                <div className={`bk-feedback-bar ${isCorrect ? 'is-ok' : 'is-err'}`} data-testid="quiz-feedback">
                  <div className="bk-feedback-msg">
                    {isCorrect ? (
                      <>
                        <CheckCircle2 size={16} />{' '}
                        {wrongAttempts.length > 0
                          ? `Đúng rồi! Nhớ kỹ「${q.atomId}」${showOptionPinyin ? ` (${q.atom.p})` : ''} nhé.`
                          : 'Chính xác!'}
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={16} /> Đáp án đúng: <strong lang={meta.bcp47}>{q.atomId}</strong> ({showOptionPinyin && `${q.atom.p} · `}
                        {q.atom.v.split(/[;,]/)[0].trim()})
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className="bk-mini-btn is-accent"
                    data-testid="btn-quiz-next"
                    onClick={advanceQuestion}
                  >
                    {qIdx + 1 < quizQueue.length ? 'Câu tiếp theo' : 'Hoàn thành trang'} <ArrowRight size={14} />
                  </button>
                </div>
              )}

              <div className="bk-kbd-hint">
                Phím tắt: 1–4 chọn · Space/R nghe lại · Enter tiếp ·{' '}
                <button
                  type="button"
                  className="bk-kbd-trigger"
                  data-testid="btn-open-kbd-sheet"
                  onClick={() => setShowKbdSheet(true)}
                >
                  ? bảng phím tắt
                </button>
              </div>
            </div>
          );
        })()}

        {phase === 'done' && (
          <div className="bk-done-panel bk-anim-fade" data-testid="phase-done">
            <div className="bk-ink-stamp bk-anim-stamp" aria-hidden="true">
              <span>印</span>
              <small>ĐẠT</small>
            </div>
            <h2>{replayMode ? 'Đã học lại' : 'Hoàn thành'} Bài #{lesson.tu}</h2>
            {replayMode ? <p>Đã hoàn thành lượt học lại. Tiến độ, XP và lịch ôn cũ không thay đổi.</p> : <p>
              Đúng ngay lần đầu{' '}
              <strong>{Math.round((correctCount * 100) / Math.max(1, baseQuestions.length))}%</strong> · Đã lưu{' '}
              {lesson.w.length} từ vào Sổ Ôn Chữ ({earnedXp === 0 ? '0 XP – xác thực lại' : earnedXp === 10 ? '+10 XP ôn tập' : '+30 XP'}).
            </p>}
            <div className="bk-unlock-pills">
              {lesson.w.map((id) => {
                const a = corpus.atoms[id];
                const shortV = a?.v ? a.v.split(/[;,]/)[0].trim() : '';
                return (
                  <span key={id} className="bk-unlock-chip">
                    <span lang={meta.bcp47}>{id}</span>
                    {showOptionPinyin && a?.p && <small className="bk-chip-sub">{a.p}</small>}
                    {shortV && <small className="bk-chip-vi">· {shortV}</small>}
                  </span>
                );
              })}
            </div>

            <div className="bk-done-actions">
              {nextLesson && (
                <>
                  <div className="bk-next-preview" data-testid="done-next-preview">
                    <span className="bk-next-preview-kicker">SẮP MỞ · BÀI #{nextLesson.tu}</span>
                    <div className="bk-next-preview-words">
                      {nextLesson.w.length} mục sẽ được giới thiệu sau khi mở bài.
                    </div>
                  </div>
                  <MagneticButton
                    type="button"
                    className="bk-primary-cta"
                    data-testid="btn-turn-next-lesson"
                    disabled={!nextLessonUnlocked}
                    onClick={() => nextLessonUnlocked && onTurnToLesson(nextLesson, 'next')}
                  >
                    <span>
                      Lật sang Bài #{nextLesson.tu} (Enter)
                    </span>
                    <ArrowRight size={16} />
                  </MagneticButton>
                </>
              )}
              <div className="bk-done-secondary">
                {quizReady?<button type="button" className="bk-mini-btn" onClick={startPractice}>
                  <RotateCcw size={14} /> Ôn lại trang này
                </button>:quizBlockedControl}
                <button type="button" className="bk-mini-btn" onClick={onBackToToc}>
                  <List size={14} /> {returnToTopic?'Quay lại chủ đề':'Về Mục lục'}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="bk-page-foot">
          <span>Trang {pageRightNum}</span>
          {nextLesson ? (
            <button
              type="button"
              className="bk-turn-link"
              disabled={!canTurnNext}
              data-testid="btn-foot-next-lesson"
              title={
                canTurnNext
                  ? `Lật sang Bài #${nextLesson.tu} (phím →)`
                  : 'Hoàn thành bài này để mở khóa trang tiếp theo'
              }
              onClick={() => canTurnNext && onTurnToLesson(nextLesson, 'next')}
            >
              {canTurnNext ? `Trang sau (Bài #${nextLesson.tu})` : 'Hoàn thành để lật tiếp'} <ArrowRight size={14} />
            </button>
          ) : (
            <span>Hết chương</span>
          )}
        </div>

        {/* Tactile corner-peel hover hint on bottom-right corner of open lesson page */}
        {canTurnNext && nextLesson && (
          <button
            type="button"
            className="bk-corner-peel"
            aria-label={`Lật góc trang sang Bài #${nextLesson.tu}`}
            title={`Bấm góc trang để lật sang Bài #${nextLesson.tu}`}
            onClick={() => onTurnToLesson(nextLesson, 'next')}
          />
        )}
      </section>

      {showKbdSheet && (
        <div
          className="bk-kbd-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Bảng phím tắt học nhanh"
          data-testid="kbd-shortcut-modal"
          ref={kbdDialogRef}
          onClick={() => setShowKbdSheet(false)}
        >
          <div className="bk-kbd-card" onClick={(e) => e.stopPropagation()}>
            <div className="bk-kbd-head">
              <h3>Bảng phím tắt thư phòng</h3>
              <button
                type="button"
                className="bk-icon-btn"
                aria-label="Đóng bảng phím tắt"
                ref={kbdCloseRef}
                onClick={() => setShowKbdSheet(false)}
              >
                <X size={15} />
              </button>
            </div>
            <ul className="bk-kbd-list">
              <li><span>Chọn đáp án nhanh</span><kbd>1 – 4</kbd></li>
              <li><span>Nghe theo tốc độ đã chọn</span><kbd>Space</kbd></li>
              <li><span>Nghe lại</span><kbd>R</kbd></li>
              <li><span>Sang câu tiếp / Mở trang sau</span><kbd>Enter</kbd></li>
              <li><span>Lật trang bài trước / sau</span><kbd>← / →</kbd></li>
              <li><span>Mở hoặc đóng bảng này</span><kbd>? / Esc</kbd></li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
