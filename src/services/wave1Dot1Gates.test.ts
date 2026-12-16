// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  disableSilentMode,
  enableSilentMode30Min,
  filterBlindListeningQuestions,
  getSilentModeRemainingMin,
  isSilentModeActive,
  toggleSilentMode30Min,
} from './accessibilityPrefs';
import {
  evaluateTopicSequenceLock,
  getPassedTestOutTopics,
  markTopicTestOutPassed,
} from './stageUnlockPolicy';

describe('Đợt 1 — Silent Mode 30p & Khóa Tuần Tự 2 Lớp + Test Out', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => void store.set(k, String(v)),
        removeItem: (k: string) => void store.delete(k),
        clear: () => store.clear(),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
          return store.size;
        },
      },
    });
  });

  it('bật/tắt chế độ Im lặng 30 phút và lọc đúng câu nghe mù + nói micro', () => {
    expect(isSilentModeActive()).toBe(false);
    enableSilentMode30Min(30);
    expect(isSilentModeActive()).toBe(true);
    expect(getSilentModeRemainingMin()).toBeGreaterThanOrEqual(29);

    const qs = [
      { id: '1', kind: 'listen-hanzi' },
      { id: '2', kind: 'speak-word' },
      { id: '3', kind: 'meaning-choice' },
      { id: '4', kind: 'word-bank' },
    ];
    const filtered = filterBlindListeningQuestions(qs);
    expect(filtered.map((q) => q.id)).toEqual(['3', '4']);

    toggleSilentMode30Min();
    expect(isSilentModeActive()).toBe(false);
    expect(filterBlindListeningQuestions(qs).length).toBe(4);
    disableSilentMode();
  });

  it('khóa tuần tự Chủ đề N khi Chủ đề N-1 dưới 70%, bảo toàn tiến độ cũ (Grandfathering) & mở khóa qua Test Out', () => {
    // Chủ đề 1 luôn mở
    const t1 = evaluateTopicSequenceLock({
      lang: 'zh',
      topicId: 1,
      topicIdx: 0,
      displayTopicNum: 1,
      prevCoreDone: 0,
      prevCoreTotal: 4,
      currentDoneCount: 0,
      startingLevel: 1,
      isPreschool: false,
      isLockedByF0: false,
    });
    expect(t1.locked).toBe(false);

    // Chủ đề 2 bị khóa mềm khi Chủ đề 1 mới đạt 50% (< 70%)
    const t2Locked = evaluateTopicSequenceLock({
      lang: 'zh',
      topicId: 2,
      topicIdx: 1,
      displayTopicNum: 2,
      prevCoreDone: 2,
      prevCoreTotal: 4,
      currentDoneCount: 0,
      startingLevel: 1,
      isPreschool: false,
      isLockedByF0: false,
    });
    expect(t2Locked.locked).toBe(true);
    expect(t2Locked.prevRatioPct).toBe(50);

    // Grandfathering: nếu Chủ đề 2 đã có tiến độ cũ -> không bao giờ khóa ngược
    const t2Legacy = evaluateTopicSequenceLock({
      lang: 'zh',
      topicId: 2,
      topicIdx: 1,
      displayTopicNum: 2,
      prevCoreDone: 0,
      prevCoreTotal: 4,
      currentDoneCount: 1,
      startingLevel: 1,
      isPreschool: false,
      isLockedByF0: false,
    });
    expect(t2Legacy.locked).toBe(false);
    expect(t2Legacy.grandfathered).toBe(true);

    // Vượt Test Out -> mở khóa hợp pháp
    markTopicTestOutPassed('zh', 2);
    expect(getPassedTestOutTopics('zh').has(2)).toBe(true);
    const t2TestOut = evaluateTopicSequenceLock({
      lang: 'zh',
      topicId: 2,
      topicIdx: 1,
      displayTopicNum: 2,
      prevCoreDone: 0,
      prevCoreTotal: 4,
      currentDoneCount: 0,
      startingLevel: 1,
      isPreschool: false,
      isLockedByF0: false,
    });
    expect(t2TestOut.locked).toBe(false);
    expect(t2TestOut.passedTestOut).toBe(true);

    // Hoàn thành >= 70% Chủ đề 1 -> tự động mở Chủ đề 2
    const t2Auto = evaluateTopicSequenceLock({
      lang: 'zh',
      topicId: 3,
      topicIdx: 2,
      displayTopicNum: 3,
      prevCoreDone: 3,
      prevCoreTotal: 4,
      currentDoneCount: 0,
      startingLevel: 1,
      isPreschool: false,
      isLockedByF0: false,
    });
    expect(t2Auto.locked).toBe(false);
    expect(t2Auto.prevRatioPct).toBe(75);
  });
});
