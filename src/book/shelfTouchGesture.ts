/** Horizontal inspection never consumes a predominantly vertical touch pan. */
export function touchDragIntent(dx: number, dy: number): 'pending' | 'vertical' | 'horizontal' {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (y >= 10 && y >= x / 1.2) return 'vertical';
  if (x >= 10 && x > y * 1.2) return 'horizontal';
  return 'pending';
}
/** Readable resting face after touch. Keep equivalent rotations near the
 * current yaw so the transition never spins through an unnecessary full turn. */
export function nearestReadableTouchYaw(yaw: number): number {
  const near = (target: number) => Math.round((yaw - target) / 360) * 360 + target;
  const front = near(-24), rear = near(180);
  return Math.abs(yaw - front) <= Math.abs(yaw - rear) ? front : rear;
}
