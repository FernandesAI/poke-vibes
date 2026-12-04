export type SpriteView = 'front' | 'back';

export const VIEW_DOMINANCE = 0.55;
export const VIEW_LATCH_S = 0.22;
export const VIEW_MIN_SPEED = 0.05;

export function updateSpriteView(
  current: SpriteView,
  vx: number,
  vy: number,
  acc: number,
  dt: number,
): { view: SpriteView; acc: number } {
  const speed = Math.hypot(vx, vy);
  if (speed < VIEW_MIN_SPEED) return { view: current, acc: 0 };
  if (Math.abs(vy) / speed < VIEW_DOMINANCE) return { view: current, acc: 0 };
  const next = acc + dt;
  if (next < VIEW_LATCH_S) return { view: current, acc: next };
  return { view: vy < 0 ? 'back' : 'front', acc: next };
}
