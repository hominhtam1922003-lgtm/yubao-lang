/**
 * Internal vocabulary assessment, not a claim of formal exam alignment,
 * productive speaking/writing, or unverified contextual competence.
 */
import type { CompiledAtom, CompiledCorpus, WorldRing } from './types';
import type { ProgressSnapshot } from './worldStore';

export const EXAM_SKILLS = ['reading', 'recall', 'listening'] as const;
export type ExamSkill = typeof EXAM_SKILLS[number];
export const QUESTIONS_PER_SKILL = 4;
export const QUESTION_COUNT = EXAM_SKILLS.length * QUESTIONS_PER_SKILL;
export const SECONDS_PER_EXAM = 180;
export const SKILL_PASS_MIN = 3;

export interface ExamQuestion {
  id: string;
  atomId: string;
  skill: ExamSkill;
  promptMain: string;
  audioRelPath?: string;
  options: { label: string; value: string }[];
}
export interface ExamPlan {
  questions: ExamQuestion[];
  eligible: number;
  reason: string | null;
}
export type ExamResponse =
  | { status: 'answered'; value: string }
  | { status: 'audio-unavailable' };
export type ExamResponses = Record<string, ExamResponse>;
type Mastery = Pick<ProgressSnapshot, 'verifiedAtoms' | 'demotedAtoms'>;
type Candidate = {
  id: string;
  idKey: string;
  meaning: string;
  senses: Set<string>;
  phonetics: Set<string>;
  audioRelPath: string | null;
  allowedDistractors?: ReadonlySet<string>;
};

const normalizeKey = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const intersect = (a: Set<string>, b: Set<string>): boolean => [...a].some((key) => b.has(key));
const isCompound = (atom: CompiledAtom) => atom.t >= 2;

function prerequisiteIds(corpus: CompiledCorpus, id: string): string[] {
  const atom = corpus.atoms[id];
  if (atom.parts?.length) return atom.parts;
  if (corpus.lang === 'zh' || corpus.lang === 'ja' || !corpus.lang) {
    return id.match(/[\u4E00-\u9FFF]/g) ?? [];
  }
  return [];
}

/** Completed lesson IDs or dictionary order alone do not prove mastery. */
export function getMasteredExamIds(corpus: CompiledCorpus, progress: Mastery, ring: WorldRing): string[] {
  const verified = new Set(progress.verifiedAtoms);
  const demoted = new Set(progress.demotedAtoms);
  const inLessons = new Set(corpus.lessons.filter((lesson) => lesson.r <= ring).flatMap((lesson) => lesson.w));
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();
  const verifiedWithPrerequisites = (id: string): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    if (!verified.has(id) || demoted.has(id) || !Object.hasOwn(corpus.atoms, id) || !inLessons.has(id) || visiting.has(id)) return false;
    const atom = corpus.atoms[id];
    if (!atom || atom.r > ring) return false;
    visiting.add(id);
    const parts = prerequisiteIds(corpus, id);
    // A compound without at least two declared/identifiable components cannot be
    // treated as a verified compositional assessment item.
    const ok = !isCompound(atom) || (parts.length >= 2 && parts.every((p) => verifiedWithPrerequisites(p)));
    visiting.delete(id);
    memo.set(id, ok);
    return ok;
  };
  return [...inLessons].filter(verifiedWithPrerequisites);
}

function meaningLabel(raw: string): string {
  return raw.normalize('NFC').replace(/^[,;:\s]+/, '').replace(/\s+/g, ' ').trim();
}
function meaningKeys(raw: string): Set<string> {
  const stripped = raw.replace(/\([^()]*\)/g, ' ').replace(/（[^（）]*）/g, ' ');
  return new Set([normalizeKey(raw), ...stripped.split(/[;,/]/g).map(normalizeKey).filter(Boolean)]);
}
function pronunciationKeys(raw: string): Set<string> {
  return new Set(raw.normalize('NFKC').split(/\s*[·;|]\s*|\s+\/\s+/u)
    .map((part) => normalizeKey(part.replace(/[\[\]\/]/g, '')))
    .filter(Boolean));
}

/** Detect a visible target without matching a Latin substring inside a word. */
export function containsExamTarget(text: string, target: string): boolean {
  const hay = normalizeKey(text);
  const needle = normalizeKey(target);
  if (!needle) return true;
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u.test(needle)) {
    return hay.includes(needle);
  }
  const escaped = needle.replace(/[.*+?^{}$()|[\]\\]/g, '\\$&');
  return new RegExp('(?:^|[^\\p{L}\\p{N}])' + escaped + '(?=$|[^\\p{L}\\p{N}])', 'iu').test(hay);
}

/** Exam audio is local and locale-specific. Never silently substitute a different TTS voice. */
export function getExamAudioPath(path: string | undefined, lang: string): string | null {
  if (!path) return null;
  const match = /^\/audio\/v1\/([a-z-]+)\/words\/[a-f0-9]{20}\.mp3(?:\?v=[a-z0-9-]+)?$/i.exec(path);
  return match && match[1].toLowerCase() === lang.toLowerCase() ? path : null;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
function shuffled<T>(values: readonly T[], rand: () => number): T[] {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function compatible(target: Candidate, option: Candidate, skill: ExamSkill): boolean {
  if (target.idKey === option.idKey || intersect(target.senses, option.senses) || (target.allowedDistractors && !target.allowedDistractors.has(option.id)) || (option.allowedDistractors && !option.allowedDistractors.has(target.id))) return false;
  if (skill === 'listening') {
    if (!target.audioRelPath || !option.audioRelPath || !target.phonetics.size || !option.phonetics.size || intersect(target.phonetics, option.phonetics) ||
      target.audioRelPath === option.audioRelPath) return false;
  }
  if (skill === 'reading' && containsExamTarget(option.meaning, target.id)) return false;
  if (skill === 'recall' && containsExamTarget(target.meaning, option.id)) return false;
  return true;
}

export function getExamAtomAudioPath(atom: CompiledAtom, lang: string): string | null {
  return atom.audioReview || atom.audioVerification || atom.readingReview ? null : getExamAudioPath(atom.a, lang);
}

export function buildExamPlan(corpus: CompiledCorpus, progress: Mastery, ring: WorldRing, seed: number): ExamPlan {
  const mastered = getMasteredExamIds(corpus, progress, ring);
  const lang = corpus.lang ?? 'zh';
  const candidates = mastered.flatMap((id): Candidate[] => {
    const atom = corpus.atoms[id];
    if (!atom || atom.senseReview || typeof atom.v !== 'string' || typeof atom.p !== 'string') return [];
    const meaning = meaningLabel(atom.v);
    if (!meaning || containsExamTarget(meaning, id)) return [];
    return [{
      id,
      idKey: normalizeKey(id),
      meaning,
      senses: meaningKeys(meaning),
      phonetics: pronunciationKeys(atom.p),
      audioRelPath: getExamAtomAudioPath(atom, lang),
      allowedDistractors: atom.studyDistractors ? new Set(atom.studyDistractors) : undefined,
    }];
  });
  const targetCandidates = candidates.filter(candidate => corpus.atoms[candidate.id].r === ring);
  const eligible = targetCandidates.length;
  const noPlan = (reason: string): ExamPlan => ({ questions: [], eligible, reason });
  if (eligible < QUESTION_COUNT) {
    return noPlan('Cần ít nhất 12 từ đã xác thực có nghĩa rõ, không chứa chính đáp án và đủ gốc tiên quyết trong vòng đã chọn.');
  }

  const rand = seededRandom(seed);
  const targets = shuffled(targetCandidates, rand);
  const usedTargets = new Set<string>();
  const bySkill = new Map<ExamSkill, ExamQuestion[]>();
  // Restrictive listening first to reserve candidates with valid language-matched audio.
  for (const skill of ['listening', 'recall', 'reading'] as const) {
    const questions: ExamQuestion[] = [];
    const slots = shuffled([0, 1, 2, 3], rand);
    for (const target of targets) {
      if (questions.length >= QUESTIONS_PER_SKILL) break;
      if (usedTargets.has(target.idKey)) continue;
      if (skill === 'listening' && (!target.audioRelPath || !target.phonetics.size)) continue;
      const targetLength = skill === 'reading' ? target.meaning.length : target.id.length;
      const candidatesByLength = shuffled(candidates, rand).sort((a, b) => {
        const size = (c: Candidate) => skill === 'reading' ? c.meaning.length : c.id.length;
        return Math.abs(size(a) - targetLength) - Math.abs(size(b) - targetLength);
      });
      const chosen: Candidate[] = [];
      for (const candidate of candidatesByLength) {
        if (chosen.length === 3) break;
        if (!compatible(target, candidate, skill) || chosen.some((other) =>
          !compatible(other, candidate, skill) || !compatible(candidate, other, skill))) continue;
        chosen.push(candidate);
      }
      if (chosen.length !== 3) continue;
      const opts = shuffled(chosen, rand);
      opts.splice(slots[questions.length], 0, target);
      questions.push({
        id: 'exam-' + skill + '-' + target.id,
        atomId: target.id,
        skill,
        promptMain: skill === 'reading' ? target.id : skill === 'recall' ? target.meaning : '🔊',
        audioRelPath: skill === 'listening' ? target.audioRelPath! : undefined,
        options: opts.map((option) => ({
          label: skill === 'reading' ? option.meaning : option.id,
          value: option.id,
        })),
      });
      usedTargets.add(target.idKey);
    }
    if (questions.length !== QUESTIONS_PER_SKILL) {
      const label = skill === 'listening' ? 'nghe và nhận diện' : skill === 'recall' ? 'gợi nhớ từ' : 'nhận diện nghĩa';
      return noPlan('Chưa tạo được 4 câu ' + label + ' với đáp án khác biệt, không rò đáp án và đủ dữ liệu đã xác thực. Hãy học và ôn thêm.');
    }
    bySkill.set(skill, questions);
  }

  // Snapshot this interleaved plan when Start is pressed.
  const questions = Array.from({ length: QUESTIONS_PER_SKILL }, (_, i) =>
    EXAM_SKILLS.map((skill) => bySkill.get(skill)![i])).flat();
  return { questions, eligible, reason: null };
}

export function scoreExam(questions: readonly ExamQuestion[], responses: ExamResponses) {
  const skills = Object.fromEntries(EXAM_SKILLS.map(skill => [skill, { correct: 0, answered: 0, unavailable: 0, total: 0 }])) as
    Record<ExamSkill, { correct: number; answered: number; unavailable: number; total: number }>;
  for (const q of questions) {
    const stat = skills[q.skill];
    stat.total++;
    const response = responses[q.id];
    if (!response) continue;
    if (response.status === 'audio-unavailable') {
      if (q.skill === 'listening') stat.unavailable++;
      continue;
    }
    if (!q.options.some(option => option.value === response.value)) continue;
    stat.answered++;
    if (response.value === q.atomId) stat.correct++;
  }
  const totals = Object.values(skills);
  const totalCorrect = totals.reduce((sum, s) => sum + s.correct, 0);
  const answered = totals.reduce((sum, s) => sum + s.answered, 0);
  const unavailable = totals.reduce((sum, s) => sum + s.unavailable, 0);
  const unattempted = questions.length - answered - unavailable;
  const complete = questions.length === QUESTION_COUNT && answered === QUESTION_COUNT &&
    EXAM_SKILLS.every(skill => skills[skill].total === QUESTIONS_PER_SKILL);
  const passed = complete && EXAM_SKILLS.every(skill => skills[skill].correct >= SKILL_PASS_MIN);
  return { skills, totalCorrect, answered, unavailable, unattempted, complete, passed,
    pct: answered > 0 ? Math.round(100 * totalCorrect / answered) : null };
}
