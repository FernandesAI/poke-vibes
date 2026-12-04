import { describe, expect, it } from 'vitest';
import { mulberry32 } from './locomotion';
import { SPECIES_SEED } from '../data/pokedex';
import {
  lingerDuration,
  nextVisitorDelay,
  pickVisitor,
  VISITOR_DELAY_MAX,
  VISITOR_DELAY_MIN,
  VISITOR_FIRST_DELAY_MAX,
  VISITOR_FIRST_DELAY_MIN,
  VISITOR_LINGER_MAX,
  VISITOR_LINGER_MIN,
  VISITOR_LEVEL_MAX,
  VISITOR_LEVEL_MIN,
  VISITOR_MAX,
  visitorLevel,
} from './visitors';

describe('nextVisitorDelay', () => {
  it('returns the short first-visit window', () => {
    expect(nextVisitorDelay(() => 0, true)).toBe(VISITOR_FIRST_DELAY_MIN);
    expect(nextVisitorDelay(() => 0.999, true)).toBeCloseTo(VISITOR_FIRST_DELAY_MAX, 1);
  });

  it('returns the regular window for later visits', () => {
    expect(nextVisitorDelay(() => 0)).toBe(VISITOR_DELAY_MIN);
    expect(nextVisitorDelay(() => 0.999)).toBeCloseTo(VISITOR_DELAY_MAX, 1);
  });

  it('stays inside its bounds over long runs', () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const first = i === 0;
      const delay = nextVisitorDelay(rng, first);
      expect(delay).toBeGreaterThanOrEqual(first ? VISITOR_FIRST_DELAY_MIN : VISITOR_DELAY_MIN);
      expect(delay).toBeLessThan(first ? VISITOR_FIRST_DELAY_MAX : VISITOR_DELAY_MAX);
    }
  });
});

describe('lingerDuration', () => {
  it('stays inside the linger window', () => {
    const rng = mulberry32(11);
    for (let i = 0; i < 1000; i++) {
      const linger = lingerDuration(rng);
      expect(linger).toBeGreaterThanOrEqual(VISITOR_LINGER_MIN);
      expect(linger).toBeLessThan(VISITOR_LINGER_MAX);
    }
  });
});

describe('pickVisitor', () => {
  it('always picks a species from the dex pool', () => {
    const rng = mulberry32(42);
    for (let i = 0; i < 500; i++) {
      const pick = pickVisitor(rng);
      expect(SPECIES_SEED[pick.speciesId]).toBeDefined();
    }
  });

  it('covers many species over long runs', () => {
    const rng = mulberry32(99);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      seen.add(pickVisitor(rng).speciesId);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('keeps the shiny rate at about 1%', () => {
    const rng = mulberry32(5);
    let shiny = 0;
    for (let i = 0; i < 10000; i++) {
      if (pickVisitor(rng).shiny) shiny++;
    }
    expect(shiny).toBeGreaterThan(40);
    expect(shiny).toBeLessThan(160);
  });
});

describe('visitorLevel', () => {
  it('clamps to the visitor level window', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 1000; i++) {
      const level = visitorLevel(rng);
      expect(level).toBeGreaterThanOrEqual(VISITOR_LEVEL_MIN);
      expect(level).toBeLessThanOrEqual(VISITOR_LEVEL_MAX);
    }
  });

  it('produces integer levels', () => {
    const rng = mulberry32(8);
    for (let i = 0; i < 100; i++) {
      expect(Number.isInteger(visitorLevel(rng))).toBe(true);
    }
  });
});

describe('constants', () => {
  it('keeps at most a couple of simultaneous visitors', () => {
    expect(VISITOR_MAX).toBe(2);
  });
});
