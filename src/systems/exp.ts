export const MAX_LEVEL = 100;

export function expForLevel(level: number): number {
  if (level < 1) return 0;
  return level * level * level;
}

export function expIntoLevel(exp: number, level: number): number {
  return Math.max(0, exp - expForLevel(level));
}

export function expForNextLevel(exp: number, level: number): number {
  if (level >= MAX_LEVEL) return 0;
  return Math.max(0, expForLevel(level + 1) - exp);
}
