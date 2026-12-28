/** A transient, in-memory receipt for the exact recorded listening question.
 * Never persisted as learner evidence; a new question/attempt/owner starts idle. */
export type QuizListeningStatus = 'idle' | 'playing' | 'ready' | 'failed';
export interface QuizListeningSnapshot {
  key: string | null;
  status: QuizListeningStatus;
  generation: number;
}

export function createQuizListeningGate() {
  let generation = 0;
  let entry: QuizListeningSnapshot = { key: null, status: 'idle', generation };
  const snapshot = (): QuizListeningSnapshot => ({ ...entry });
  const enter = (key: string | null): QuizListeningSnapshot => {
    if (entry.key !== key) entry = { key, status: 'idle', generation: ++generation };
    return snapshot();
  };
  const begin = (key: string): number | null => {
    if (!key) return null;
    enter(key);
    if (entry.status === 'playing') return null;
    entry = { key, status: 'playing', generation: ++generation };
    return entry.generation;
  };
  const finish = (key: string, token: number, naturallyFinished: boolean): boolean => {
    if (entry.key !== key || entry.generation !== token || entry.status !== 'playing') return false;
    entry = { ...entry, status: naturallyFinished === true ? 'ready' : 'failed' };
    return true;
  };
  const invalidate = (key: string | null): void => {
    if (entry.key === key) entry = { key: null, status: 'idle', generation: ++generation };
  };
  const canAnswer = (key: string | null, ownerCurrent: boolean): boolean =>
    Boolean(ownerCurrent && key && entry.key === key && entry.status === 'ready');
  return { snapshot, enter, begin, finish, invalidate, canAnswer };
}
