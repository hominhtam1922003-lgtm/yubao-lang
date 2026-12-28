/** Read-only review presentation clock. Never writes learner data. */
export function reviewDeadlines(
  known: ReadonlySet<string>,
  cards: Readonly<Record<string, { due?: string }>> | undefined,
  fallback: Readonly<Record<string, string>> | undefined,
): number[] {
  const tracked = new Set([...Object.keys(cards ?? {}), ...Object.keys(fallback ?? {})]);
  const times = new Set<number>();
  for (const id of tracked) {
    if (!known.has(id)) continue;
    const stamp = Date.parse(cards?.[id]?.due ?? fallback?.[id] ?? '');
    if (Number.isFinite(stamp)) times.add(stamp);
  }
  return [...times].sort((a, b) => a - b);
}
export interface ReviewClockHost {
  now(): number;
  visible(): boolean;
  arm(fn: () => void, delay: number): number;
  disarm(id: number): void;
  listenVisibility(fn: () => void): () => void;
  listenFocus(fn: () => void): () => void;
}
const MAX_TIMEOUT_MS = 2_147_483_647;
/** One timer for the next distinct future due deadline; no interval/polling.
 * Visibility/focus recheck actual wall time and clear old timer. */
export function subscribeReviewClock(host: ReviewClockHost, sortedDeadlines: readonly number[], publish: (now: number) => void): () => void {
  let timer: number | undefined;
  let stopped = false;
  const cancel = () => {
    if (timer !== undefined) { host.disarm(timer); timer = undefined; }
  };
  const refresh = () => {
    cancel();
    if (stopped || !host.visible()) return;
    const now = host.now();
    if (!Number.isFinite(now)) return;
    publish(now);
    const next = sortedDeadlines.find(stamp => stamp > now);
    if (next !== undefined) timer = host.arm(refresh, Math.min(MAX_TIMEOUT_MS, Math.max(1, next - now)));
  };
  const unobserve = host.listenVisibility(refresh);
  const unfocus = host.listenFocus(refresh);
  refresh();
  return () => { stopped = true; cancel(); unobserve(); unfocus(); };
}
