import { describe, expect, it } from 'vitest';
import { mulberry32, SCENE_ZONES, type Rng } from './locomotion';
import { pickTrapSpecies, trapDelay, trapPressure, trapSpot, TRAP_SPECIES, TRAP_STAY_MS } from './trap';

function stub(value: number): Rng {
  return () => value;
}

describe('trapDelay', () => {
  it('stays inside the first-visit window', () => {
    expect(trapDelay(stub(0), true)).toBeGreaterThanOrEqual(20);
    expect(trapDelay(stub(0.999), true)).toBeLessThan(40);
  });

  it('stays inside the repeat window', () => {
    expect(trapDelay(stub(0))).toBeGreaterThanOrEqual(45);
    expect(trapDelay(stub(0.999))).toBeLessThan(100);
  });

  it('keeps the legacy window when pressure is zero', () => {
    expect(trapDelay(stub(0), false, 0)).toBe(45);
    expect(trapDelay(stub(0), true, 0)).toBe(20);
  });

  it('shrinks the window under full pressure', () => {
    const delay = trapDelay(stub(0), false, 1);
    expect(delay).toBeCloseTo(45 * (1 - 0.45));
    expect(trapDelay(stub(0.999), true, 1)).toBeLessThan(40 * (1 - 0.45) + 0.001);
  });

  it('clamps pressure into the safe range', () => {
    expect(trapDelay(stub(0), false, 3)).toBe(trapDelay(stub(0), false, 1));
    expect(trapDelay(stub(0), false, -1)).toBe(trapDelay(stub(0), false, 0));
  });
});

describe('trapPressure', () => {
  it('rises with the caught dex and caps at full pressure', () => {
    expect(trapPressure(0)).toBe(0);
    expect(trapPressure(150)).toBeCloseTo(0.5);
    expect(trapPressure(300)).toBe(1);
    expect(trapPressure(900)).toBe(1);
  });
});

describe('pickTrapSpecies', () => {
  it('draws from the weighted mimic pool', () => {
    expect(pickTrapSpecies(stub(0.54))).toBe(100);
    expect(pickTrapSpecies(stub(0.56))).toBe(101);
    expect(pickTrapSpecies(stub(0.71))).toBe(590);
    expect(pickTrapSpecies(stub(0.91))).toBe(591);
  });

  it('falls back to Voltorb past the pool and keeps the weights bounded', () => {
    expect(pickTrapSpecies(stub(1.5))).toBe(100);
    expect(TRAP_SPECIES.reduce((sum, e) => sum + e.weight, 0)).toBeCloseTo(1);
  });
});

describe('trapSpot', () => {
  it('lands on the ground and away from the pond', () => {
    const rng = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const spot = trapSpot(SCENE_ZONES, rng);
      expect(spot.x).toBeGreaterThanOrEqual(SCENE_ZONES.minX);
      expect(spot.x).toBeLessThanOrEqual(SCENE_ZONES.maxX);
      expect(spot.y).toBeGreaterThanOrEqual(SCENE_ZONES.groundMinY);
      expect(spot.y).toBeLessThanOrEqual(SCENE_ZONES.groundMaxY);
      const dx = (spot.x - SCENE_ZONES.pond.cx) / SCENE_ZONES.pond.rx;
      const dy = (spot.y - SCENE_ZONES.pond.cy) / SCENE_ZONES.pond.ry;
      expect(Math.hypot(dx, dy)).toBeGreaterThan(1.15);
    }
  });

  it('keeps an ignored trap only for a limited time', () => {
    expect(TRAP_STAY_MS).toBe(75_000);
  });
});
