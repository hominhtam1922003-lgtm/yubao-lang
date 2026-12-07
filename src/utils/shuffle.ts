/**
 * Xáo trộn thứ tự đáp án trắc nghiệm khi HIỂN THỊ.
 *
 * Dữ liệu giáo trình viết đáp án đúng ở vị trí đầu trong 1.123/1.186 bộ
 * đáp án (đo 01/12/2026) — không xáo thì học viên cứ bấm A là trúng.
 * Thứ tự xáo được ghi nhớ theo CHÍNH object câu hỏi (WeakMap) nên ổn
 * định qua mọi lần render lại của cùng một câu (kể cả sau khi đã trả
 * lời), và tự xáo mới cho câu khác / lần tải trang khác.
 *
 * Trả về mảng chỉ số gốc theo thứ tự hiển thị: phần tử tại vị trí hiển
 * thị k là đáp án gốc order[k].
 */
const orderCache = new WeakMap<object, number[]>();

export function shuffledOrder(owner: object, length: number): number[] {
  let order = orderCache.get(owner);
  if (!order || order.length !== length) {
    order = Array.from({ length }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    orderCache.set(owner, order);
  }
  return order;
}

/** Xáo trộn mảng một cách xác định theo seed bằng Mulberry32 (tránh lỗi thiên vị bit thấp của LCG giữ đáp án ở vị trí A). */
export function shuffleWithSeed<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = (Math.floor(seed) >>> 0) || 0x9e3779b9;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const rand = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(rand * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Xáo cột phải cho bài ghép cặp (match-pairs) với bảo đảm hoán vị lệch hoàn toàn (derangement):
 * 100% không bao giờ có hàng nào khớp thẳng ngang (right[i].id === leftIds[i]).
 */
export function shuffleDeranged<T extends { id: string }>(
  items: readonly T[],
  leftIds: readonly string[],
  seed: number,
): T[] {
  if (items.length <= 1) return [...items];
  const isDeranged = (arr: readonly T[]) => arr.every((it, idx) => it.id !== leftIds[idx]);
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = shuffleWithSeed(items, seed + attempt * 997 + 13);
    if (isDeranged(candidate)) return candidate;
  }
  const rotated = [...items.slice(1), items[0]];
  if (isDeranged(rotated)) return rotated;
  const fallback = [...items];
  for (let i = 0; i < fallback.length; i++) {
    if (fallback[i].id === leftIds[i]) {
      const swapWith = (i + 1) % fallback.length;
      [fallback[i], fallback[swapWith]] = [fallback[swapWith], fallback[i]];
    }
  }
  return fallback;
}
