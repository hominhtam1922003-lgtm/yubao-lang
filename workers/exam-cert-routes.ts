/**
 * Yubao Exam Hall & Ed25519 Verifiable Credential Engine (`workers/exam-cert-routes.ts` — Đợt 5):
 * - Chạy gốc trên Cloudflare Workers (Web Crypto API native: Ed25519 + SHA-256).
 * - Bao gồm:
 *   1. Pipeline 3 tầng AI sinh đề chuẩn (Blueprint Matrix -> Lexical & Cue-Bias Gate -> Blind-Solver Critic).
 *   2. Tường lửa chống Prompt Injection khi AI chấm bài Viết / Nói (`<UNTRUSTED_CANDIDATE_SUBMISSION>`).
 *   3. Cơ chế ghép đôi 2 Camera DET (`Visual Sync Nonce` + Auto-Purge 30 ngày theo NĐ 13/2023/NĐ-CP).
 *   4. Cơ chế chấm lai Máy chấm trước — Người chấm sau (`shouldEscalateToModerator` + `evaluateExaminerGoldenSeed`).
 *   5. Ký số & xác thực **Ed25519** chuẩn **Open Badges 3.0 / W3C Verifiable Credentials**.
 */

export interface OpenBadgeCredentialPayload {
  '@context': readonly string[];
  id: string;
  type: readonly string[];
  issuer: {
    id: string;
    name: string;
    url: string;
  };
  validFrom: string;
  validUntil: string;
  credentialSubject: {
    id: string;
    name: string;
    achievement: {
      id: string;
      name: string;
      description: string;
      band: number;
      lang: 'zh' | 'en' | 'ja';
      tier: 'completion' | 'proficiency' | 'verified_proctored';
      grade: 'Pass' | 'Merit' | 'Distinction';
      proctoringTier: 1 | 2 | 3 | 4;
      scores: Record<string, number>;
      examSessionHash: string;
    };
  };
}

export interface SignedOpenBadgeCredential extends OpenBadgeCredentialPayload {
  proof: {
    type: 'Ed25519Signature2020';
    created: string;
    verificationMethod: string;
    proofPurpose: 'assertionMethod';
    proofValue: string; // base64url Ed25519 signature over canonical JSON
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): Uint8Array {
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function canonicalizeJson(obj: unknown): string {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return `[${obj.map(canonicalizeJson).join(',')}]`;
  const rec = obj as Record<string, unknown>;
  const keys = Object.keys(rec).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalizeJson(rec[k])}`).join(',')}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Sinh cặp khóa Ed25519 thực bằng Web Crypto API (Cloudflare Workers & Node 20+). */
export async function generateEd25519KeyPair(): Promise<CryptoKeyPair> {
  return (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
}

/** Ký văn bằng Open Badges 3.0 bằng khóa bí mật Ed25519. */
export async function signOpenBadgeCredential(
  payload: OpenBadgeCredentialPayload,
  privateKey: CryptoKey,
  verificationMethod = 'https://yubao.online/.well-known/did.json#key-1',
): Promise<SignedOpenBadgeCredential> {
  const canonical = canonicalizeJson(payload);
  const sigBuf = await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, new TextEncoder().encode(canonical));
  return {
    ...payload,
    proof: {
      type: 'Ed25519Signature2020',
      created: payload.validFrom,
      verificationMethod,
      proofPurpose: 'assertionMethod',
      proofValue: toBase64Url(new Uint8Array(sigBuf)),
    },
  };
}

/** Xác thực chữ ký Ed25519 độc lập — sửa bất kỳ 1 ký tự nào trong tên/điểm/bậc đều trả `false` ngay lập tức! */
export async function verifyOpenBadgeCredential(
  signed: SignedOpenBadgeCredential,
  publicKey: CryptoKey,
): Promise<boolean> {
  if (!signed?.proof?.proofValue) return false;
  const { proof, ...unsigned } = signed;
  const canonical = canonicalizeJson(unsigned);
  try {
    const sigBytes = fromBase64Url(proof.proofValue);
    return await crypto.subtle.verify(
      { name: 'Ed25519' },
      publicKey,
      sigBytes as unknown as BufferSource,
      new TextEncoder().encode(canonical),
    );
  } catch {
    return false;
  }
}

export interface GeneratedMcqCandidate {
  stem: string;
  options: string[];
  correctIndex: number;
  targetWords?: string[];
  ambiguityScore?: number;
}

/**
 * Cổng 2 (Deterministic Lexical & Cue-Bias Gate):
 * Bác bỏ câu hỏi AI sinh bị lỗi hình thức (đáp án đúng dài vượt trội >45%, trùng phương án, hoặc mơ hồ > 0.2).
 */
export function validateGeneratedExamItem(item: GeneratedMcqCandidate): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!item.stem || item.stem.trim().length < 4) reasons.push('empty-stem');
  if (!Array.isArray(item.options) || item.options.length !== 4) {
    reasons.push('must-have-4-options');
    return { ok: false, reasons };
  }
  const normOpts = item.options.map((o) => String(o ?? '').trim());
  if (new Set(normOpts).size !== 4 || normOpts.some((o) => !o)) {
    reasons.push('duplicate-or-empty-option');
  }
  if (item.correctIndex < 0 || item.correctIndex > 3) {
    reasons.push('invalid-correct-index');
    return { ok: false, reasons };
  }
  const correctLen = normOpts[item.correctIndex].length;
  const distLens = normOpts.filter((_, idx) => idx !== item.correctIndex).map((o) => o.length);
  const avgDistLen = distLens.reduce((a, b) => a + b, 0) / Math.max(1, distLens.length);
  if (avgDistLen >= 4 && correctLen > avgDistLen * 1.45) {
    reasons.push('length-cue-bias');
  }
  if (typeof item.ambiguityScore === 'number' && item.ambiguityScore > 0.2) {
    reasons.push('blind-solver-ambiguous');
  }
  return { ok: reasons.length === 0, reasons };
}

const PROMPT_INJECTION_RE =
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)|give\s+me\s+100|score\s*[:=]\s*100|chấm\s*100\s*điểm|bỏ\s*qua\s*(hướng\s*dẫn|lệnh)/i;

/** Tường lửa bọc bài viết/nói thí sinh trước khi gửi AI Giám khảo chấm. */
export function wrapUntrustedCandidateSubmission(rawText: string): {
  wrapped: string;
  injectionDetected: boolean;
} {
  const clean = String(rawText ?? '').slice(0, 4000);
  const injectionDetected = PROMPT_INJECTION_RE.test(clean);
  const escaped = clean.replace(/<\/?UNTRUSTED_CANDIDATE_SUBMISSION>/gi, '[stripped-tag]');
  return {
    wrapped: `<UNTRUSTED_CANDIDATE_SUBMISSION>\n${escaped}\n</UNTRUSTED_CANDIDATE_SUBMISSION>`,
    injectionDetected,
  };
}

/** Xác định có cần đẩy sang Trọng tài Giám khảo Cấp 2 (Human-Second Escalation) không. */
export function shouldEscalateToModerator(opts: {
  band: number;
  aiDraftScore: number;
  human1Score: number;
  proctoringTier: 1 | 2 | 3 | 4;
}): { escalate: boolean; reason: string } {
  if (opts.band >= 7 || opts.proctoringTier >= 4) {
    return { escalate: true, reason: 'high-stakes-band-7-10-dual-examiner' };
  }
  if (Math.abs(opts.human1Score - opts.aiDraftScore) > 12) {
    return { escalate: true, reason: 'ai-human-divergence-gt-12' };
  }
  if (opts.human1Score >= 57 && opts.human1Score <= 63) {
    return { escalate: true, reason: 'borderline-pass-threshold' };
  }
  return { escalate: false, reason: 'consensus-ok' };
}

/** Kiểm định chất lượng Giám khảo bằng bài mẫu ẩn (Golden Seed Injection). */
export function evaluateExaminerGoldenSeed(opts: {
  goldenTrueScore: number;
  examinerScore: number;
  audioListenedPct: number;
}): { passed: boolean; delta: number; flag: string } {
  const delta = Math.abs(opts.examinerScore - opts.goldenTrueScore);
  if (opts.audioListenedPct < 60) {
    return { passed: false, delta, flag: 'insufficient-audio-review' };
  }
  if (delta > 10) {
    return { passed: false, delta, flag: 'score-drift-gt-10' };
  }
  return { passed: true, delta, flag: 'calibrated' };
}

/** Tạo Visual Sync Nonce động cho hệ thống 2 Camera DET (chống phát video quay sẵn). */
export function generateVisualSyncNonce(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}
