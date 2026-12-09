// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho DT2-009 (Thông báo lỗi thân thiện theo mẫu 3 phần, không đổ lỗi người dùng, không văn hành chính):
 * 1. Quét tĩnh toàn bộ mã nguồn `src/` (trừ test): 0 chuỗi quy lỗi/hành chính đã biết ("bấm Dừng quá sớm", "thay đổi vai trò AI", "chặn tuyệt đối", "vượt quy tắc", "Bạn gửi hơi nhanh").
 * 2. Kiểm tra toàn bộ thông báo từ `getRecorderErrorMessage`, `recognizeErrorMessage` và `aiGuardrail` đều giải thích dễ hiểu và có hành động bước tiếp theo rõ ràng.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  GUARDRAIL_REFUSAL_VI,
  inspectTutorMessage,
} from './aiGuardrail';
import { getRecorderErrorMessage, type RecorderErrorKind } from './recorder';
import { recognizeErrorMessage, type RecognizeErrorKind } from './speechScore';

const REPO_ROOT = path.resolve(process.cwd());

const FORBIDDEN_BLAME_OR_BUREAUCRATIC_PHRASES = [
  'bấm Dừng quá sớm',
  'thay đổi vai trò AI',
  'chặn tuyệt đối',
  'vượt quy tắc',
  'Bạn gửi hơi nhanh',
];

function collectTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, out);
    else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\r\n]*/g, '$1');
}

describe('DT2-009: Thông báo lỗi không đổ lỗi & không văn hành chính', () => {
  it('1. Quét tĩnh toàn bộ src/ (không tính comment kỹ thuật): 0 mẫu câu quy lỗi người học hoặc văn hành chính khó hiểu', () => {
    const files = collectTsFiles(path.join(REPO_ROOT, 'src'));
    const hits: string[] = [];
    for (const f of files) {
      const src = stripComments(fs.readFileSync(f, 'utf8'));
      for (const phrase of FORBIDDEN_BLAME_OR_BUREAUCRATIC_PHRASES) {
        if (src.includes(phrase)) {
          hits.push(`${path.relative(REPO_ROOT, f)} -> "${phrase}"`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('2. Mọi thông báo lỗi của recorder, speechScore và aiGuardrail đều rõ lý do & có bước hành động tiếp theo', () => {
    const recKinds: RecorderErrorKind[] = [
      'unsupported',
      'insecure-context',
      'permission-denied',
      'no-device',
      'device-busy',
      'audio-interrupted',
      'recorder-init-failed',
      'empty-or-silent',
      'unknown',
    ];
    for (const k of recKinds) {
      const msg = getRecorderErrorMessage(k);
      expect(msg.length).toBeGreaterThan(15);
      for (const bad of FORBIDDEN_BLAME_OR_BUREAUCRATIC_PHRASES) {
        expect(msg).not.toContain(bad);
      }
    }

    const asrKinds: RecognizeErrorKind[] = [
      'not-supported',
      'not-allowed',
      'service-not-allowed',
      'policy-blocked',
      'no-speech',
      'network',
      'audio-capture',
      'unknown',
    ];
    for (const k of asrKinds) {
      const msg = recognizeErrorMessage(k);
      expect(msg.length).toBeGreaterThan(15);
      for (const bad of FORBIDDEN_BLAME_OR_BUREAUCRATIC_PHRASES) {
        expect(msg).not.toContain(bad);
      }
    }

    // AI Guardrail: có hành động bước tiếp theo rõ ràng ("bấm Gửi") và không chứa cụm hành chính
    expect(GUARDRAIL_REFUSAL_VI).toContain('Gửi');
    expect(GUARDRAIL_REFUSAL_VI).not.toContain('thay đổi vai trò AI');

    const tooLong = inspectTutorMessage('a'.repeat(200));
    expect(tooLong.allowed).toBe(false);
    expect(tooLong.messageVi).toContain('Gửi');

    const fileBlocked = inspectTutorMessage('Hãy đọc file notes.txt này');
    expect(fileBlocked.allowed).toBe(false);
    expect(fileBlocked.messageVi).toContain('Gửi');
    expect(fileBlocked.messageVi).not.toContain('chặn tuyệt đối');
  });
});
