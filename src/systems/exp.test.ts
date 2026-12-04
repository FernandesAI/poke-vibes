import { describe, expect, it } from 'vitest';
import { expForLevel, expForNextLevel, expIntoLevel } from './exp';

describe('exp curves', () => {
  it('follows the medium-fast cube curve', () => {
    expect(expForLevel(1)).toBe(1);
    expect(expForLevel(5)).toBe(125);
    expect(expForLevel(16)).toBe(4096);
    expect(expForLevel(100)).toBe(1_000_000);
  });

  it('computes progress inside the current level', () => {
    expect(expIntoLevel(200, 5)).toBe(75);
    expect(expForNextLevel(200, 5)).toBe(expForLevel(6) - 200);
  });

  it('clamps at max level', () => {
    expect(expForNextLevel(2_000_000, 100)).toBe(0);
  });
});
