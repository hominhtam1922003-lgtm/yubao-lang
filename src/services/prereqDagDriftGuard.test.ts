import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { CurriculumTrack } from './db';
import {
  buildLangPrereqNodes,
  buildZhTrackPrereqNodes,
  computePrereqChecksum,
  validatePrereqDag,
} from './prereqGraph';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { LangVocabItem } from '../data/lang/langTypes';

const ROOT = process.cwd();
const readJson = <T,>(rel: string): T => JSON.parse(readFileSync(resolve(ROOT, rel), 'utf8')) as T;

function loadMergedZhStageWords(track: CurriculumTrack, stage: number): WordItem[] {
  const baseWords = readJson<WordItem[]>(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson<WordItem[]>(`content/tracks/${track}/stage-${stage}/words.json`);
  const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
  const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
  const merged = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
  merged.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
  return merged;
}

function loadLangStageExtra(lang: 'en' | 'ja'): Record<number, LangVocabItem[]> {
  const out: Record<number, LangVocabItem[]> = {};
  for (const st of [1, 2, 3, 4]) {
    const raw = readJson<LangVocabItem[] | { words?: LangVocabItem[] }>(`content/${lang}/stage-${st}/words.json`);
    out[st] = Array.isArray(raw) ? raw : Array.isArray(raw.words) ? raw.words : [];
  }
  return out;
}

describe('Prerequisite DAG Drift Guard (CI #118 — YL-001/YL-002)', () => {
  it('content/prereq-map.json khớp 100% checksum & DAG hợp lệ với duoSessionGenerator/langCourseEngine/content hiện tại', () => {
    const zhTracks = {} as Record<CurriculumTrack, ReturnType<typeof buildZhTrackPrereqNodes>>;
    for (const track of ['co-ban', 'nang-cao', 'bct'] as const) {
      const curFile = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson<CurriculumMeta>(curFile);
      const stages: Record<number, { words: WordItem[]; lessons: LessonItem[] }> = {};
      for (const st of curriculum.stages) {
        const lessonPath =
          track === 'co-ban' ? `content/stage-${st.id}/lessons.json` : `content/tracks/${track}/stage-${st.id}/lessons.json`;
        stages[st.id] = {
          words: loadMergedZhStageWords(track, st.id),
          lessons: readJson<LessonItem[]>(lessonPath),
        };
      }
      const nodes = buildZhTrackPrereqNodes(track, curriculum, stages);
      expect(validatePrereqDag(nodes).ok).toBe(true);
      zhTracks[track] = nodes;
    }

    const enNodes = buildLangPrereqNodes('en', ENGLISH_COURSE, loadLangStageExtra('en'));
    const jaNodes = buildLangPrereqNodes('ja', JAPANESE_COURSE, loadLangStageExtra('ja'));
    expect(validatePrereqDag(enNodes).ok).toBe(true);
    expect(validatePrereqDag(jaNodes).ok).toBe(true);

    const actualChecksum = computePrereqChecksum({ zh: zhTracks, en: enNodes, ja: jaNodes });
    const saved = readJson<{ checksum: string }>('content/prereq-map.json');
    expect(saved.checksum).toBe(actualChecksum);
  });

  it('package.json khoá cứng prereq:check vào build, qa:content, qa:content:strict, qa:readings và có qa:sync-all', () => {
    const pkg = readJson<{ scripts: Record<string, string> }>('package.json');
    expect(pkg.scripts.build).toContain('generate-prereq-map.mjs --check');
    expect(pkg.scripts['qa:content']).toContain('generate-prereq-map.mjs --check');
    expect(pkg.scripts['qa:content:strict']).toContain('generate-prereq-map.mjs --check');
    expect(pkg.scripts['qa:readings']).toContain('generate-prereq-map.mjs --check');
    expect(pkg.scripts['qa:sync-all']).toContain('generate-prereq-map.mjs');
    expect(pkg.scripts['qa:sync-all']).toContain('verify-build-profile.mjs --sync');
  });
});
