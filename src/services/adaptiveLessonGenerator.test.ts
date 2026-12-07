import { describe, expect, it, beforeEach } from 'vitest';
import { resetBrainStoreForTests, recordBrainAttempt } from './yubaoBrain';
import { generateAdaptiveLesson, inferLearnerProfile } from './adaptiveLessonGenerator';

describe('adaptiveLessonGenerator', () => {
  beforeEach(() => {
    resetBrainStoreForTests();
  });

  it('infers learner style and generates illustrated lesson for zh', () => {
    recordBrainAttempt({ lang: 'zh', questionKind: 'listen_pick', ok: true, responseMs: 1800 });
    recordBrainAttempt({ lang: 'zh', questionKind: 'listen_pick', ok: true, responseMs: 1600 });

    const profile = inferLearnerProfile('zh');
    expect(profile.lang).toBe('zh');
    expect(['auditory', 'visual', 'kinesthetic', 'conversational']).toContain(profile.learningStyle);

    const lesson = generateAdaptiveLesson('zh', 'Giao tiếp quán cà phê');
    expect(lesson.items.length).toBeGreaterThan(0);
    expect(lesson.items[0].illustrationSvg).toContain('<svg');
    expect(lesson.title).toContain('Giao tiếp quán cà phê');
  });
});
