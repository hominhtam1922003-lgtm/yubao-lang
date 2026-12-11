/**
 * YL-078 (+ YL-057, YL-059): Lưu nháp phiên học bền bỉ chống mất bài khi rớt mạng / tab bị iOS kill / sập nguồn.
 * - Lưu xuống `localStorage` phân vùng theo `uid` (`safeScopedGetItem`/`SetItem`/`RemoveItem` — cô lập tài khoản DT2-075).
 * - TUYỆT ĐỐI không dùng `sessionStorage` (bị xóa sạch khi Safari crash/sập nguồn).
 * - Hạn TTL 2 giờ tính bằng đồng hồ tin cậy `getTrustedNowMs()` (DT2-070).
 * - Trần kích thước cứng 24 KB (`MAX_DRAFT_CHARS`) chống phình quota (`YL-084`).
 * - Chịu JSON hỏng / cắt cụt tuyệt đối: tự dọn sạch & trả `null`, 0 exception.
 */
import type { ActiveLanguage } from './db';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';
import { getTrustedNowMs } from './trustedClock';
import { escapeHtml } from '../utils/html';

export const SESSION_DRAFT_KEY = 'yubao-session-draft-v1';
export const SESSION_DRAFT_TTL_MS = 2 * 60 * 60_000;
export const MAX_DRAFT_CHARS = 24_000;

export type SessionDraftKind = 'duo' | 'lang' | 'mock-test';

export interface LessonSessionDraft {
  schemaVersion: 1;
  kind: 'duo' | 'lang';
  /** Khóa định danh tuyến chính xác, vd: 'zh:unit:t1:l2', 'en:unit:u3:s4', 'ja:legendary:u1'. */
  routeKey: string;
  lang: ActiveLanguage;
  /** Cô lập nháp theo hồ sơ & nhóm tuổi đang học (GỐC 1) để không rò banner học dở sang hồ sơ khác. */
  profileId?: string;
  ageBand?: string;
  savedAtMs: number;
  totalQuestions: number;
  currentIdx: number;
  questionIds: string[];
  stats: {
    attemptCount: number;
    correctCount: number;
    firstTryCorrectCount: number;
    afterHintCorrectCount: number;
    seenAnswerRetryCount: number;
    skippedCount: number;
    combo: number;
    maxCombo: number;
    hearts: number;
    xpRunning?: number;
  };
}

export interface MockTestQuestionSnapshot {
  id: string;
  section: 'Nghe hiểu' | 'Từ vựng' | 'Ngữ pháp' | 'Đọc hiểu';
  promptVi: string;
  stimulus?: string;
  subStimulus?: string;
  speakText?: string;
  audioPath?: string;
  options: { label: string; value: string }[];
  answer: string;
  explainVi: string;
}

export interface MockTestSessionDraft {
  schemaVersion: 1;
  kind: 'mock-test';
  /** Vd: 'mock:zh:st1', 'mock:en:st2'. */
  routeKey: string;
  lang: ActiveLanguage;
  profileId?: string;
  ageBand?: string;
  stage: 1 | 2 | 3 | 4;
  savedAtMs: number;
  qIdx: number;
  secLeft: number;
  answers: [string, string][];
  questionSnapshot: MockTestQuestionSnapshot[];
}

export type SessionDraftPayload = LessonSessionDraft | MockTestSessionDraft;

function readActiveFamilyProfileId(): string {
  try {
    const raw = safeScopedGetItem('yubao-family-profiles-v1');
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { activeProfileId?: unknown };
    return typeof parsed?.activeProfileId === 'string' ? parsed.activeProfileId : '';
  } catch {
    return '';
  }
}

export function saveSessionDraft(draft: SessionDraftPayload): boolean {
  try {
    const activePid = draft.profileId ?? readActiveFamilyProfileId();
    const stamped: SessionDraftPayload = {
      ...draft,
      ...(activePid ? { profileId: activePid } : {}),
      schemaVersion: 1,
      savedAtMs: Number.isFinite(draft.savedAtMs) && draft.savedAtMs > 0 ? draft.savedAtMs : getTrustedNowMs(),
    };
    const serialized = JSON.stringify(stamped);
    if (serialized.length > MAX_DRAFT_CHARS) {
      return false;
    }
    return safeScopedSetItem(SESSION_DRAFT_KEY, serialized, 'sessionDraft:saveSessionDraft');
  } catch {
    return false;
  }
}

export function clearSessionDraft(routeKey?: string): void {
  if (!routeKey) {
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:clearSessionDraft');
    return;
  }
  const raw = safeScopedGetItem(SESSION_DRAFT_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw) as Partial<SessionDraftPayload>;
    if (!parsed || typeof parsed !== 'object' || parsed.routeKey === routeKey) {
      safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:clearSessionDraft');
    }
  } catch {
    // JSON hỏng -> dọn luôn
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:clearSessionDraft:corrupt');
  }
}

export function loadValidSessionDraft(
  routeKey: string,
  ttlMs = SESSION_DRAFT_TTL_MS,
  expectedAgeBand?: string,
): SessionDraftPayload | null {
  const raw = safeScopedGetItem(SESSION_DRAFT_KEY);
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:loadValidSessionDraft:corrupt');
    return null;
  }

  if (!parsed || typeof parsed !== 'object') {
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:loadValidSessionDraft:invalid');
    return null;
  }

  const draft = parsed as Partial<SessionDraftPayload>;
  if (draft.schemaVersion !== 1 || typeof draft.routeKey !== 'string' || typeof draft.savedAtMs !== 'number') {
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:loadValidSessionDraft:schema');
    return null;
  }

  const age = getTrustedNowMs() - draft.savedAtMs;
  if (!Number.isFinite(age) || age < 0 || age > ttlMs) {
    safeScopedRemoveItem(SESSION_DRAFT_KEY, 'sessionDraft:loadValidSessionDraft:expired');
    return null;
  }

  const activePid = readActiveFamilyProfileId();
  if (draft.profileId && activePid && draft.profileId !== activePid) {
    return null;
  }
  if (expectedAgeBand && draft.ageBand && draft.ageBand !== expectedAgeBand) {
    return null;
  }

  if (draft.routeKey !== routeKey) return null;

  if (draft.kind === 'mock-test') {
    const m = draft as MockTestSessionDraft;
    // Wave 15 (#9): Cho phép khôi phục bài thi ngay cả khi chưa chọn đáp án câu 1 (chống tải lại trang để reset đồng hồ/đề)
    if (
      !Array.isArray(m.answers) ||
      !Array.isArray(m.questionSnapshot) ||
      m.questionSnapshot.length === 0 ||
      !Number.isFinite(m.secLeft) ||
      m.secLeft <= 0
    ) {
      return null;
    }
    return m;
  }

  if (draft.kind === 'duo' || draft.kind === 'lang') {
    const l = draft as LessonSessionDraft;
    if (!Number.isFinite(l.currentIdx) || l.currentIdx <= 0 || !Array.isArray(l.questionIds)) {
      return null;
    }
    return l;
  }

  return null;
}

/**
 * Dựng thẻ khôi phục phiên học dở chuẩn `[data-session-draft-banner]` (YL-078).
 */
export function renderSessionDraftBannerHtml(opts: {
  summaryVi: string;
  detailVi?: string;
}): string {
  return `
    <div data-session-draft-banner role="region" aria-label="Khôi phục bài học đang làm dở" style="margin:0 0 16px;padding:14px 16px;border-radius:16px;background:var(--ac-sky-soft);border:1.5px solid var(--ac-sky);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;text-align:left;">
      <div style="flex:1;min-width:210px;">
        <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">📌 ${escapeHtml(opts.summaryVi)}</div>
        ${opts.detailVi ? `<div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:2px;">${escapeHtml(opts.detailVi)}</div>` : ''}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-comm" data-draft-resume>Tiếp tục làm tiếp →</button>
        <button type="button" class="btn btn-sm btn-soft" data-draft-restart>Làm lại từ đầu</button>
      </div>
    </div>
  `;
}
