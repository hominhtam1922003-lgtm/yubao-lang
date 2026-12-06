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

/** Xáo trộn mảng một cách xác định theo seed (không đột biến mảng gốc). */
export function shuffleWithSeed<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  let s = (Math.floor(seed) >>> 0) || 1;
  for (let i = arr.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
