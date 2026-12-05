import { describe, expect, it } from 'vitest';
import { DEX_PAGE_SIZE, dexPageCount, dexPageLabel, dexPageSlice, dexSearchMatches, dexTotalSpecies, GEN_RANGES, genProgress, inGenRange } from './dexFilters';

describe('dex gen ranges', () => {
  it('covers all nine generations contiguously', () => {
    expect(GEN_RANGES).toHaveLength(9);
    expect(GEN_RANGES[0]).toEqual({ name: 'Kanto', lo: 1, hi: 151 });
    expect(GEN_RANGES[8]).toEqual({ name: 'Paldea', lo: 906, hi: 1025 });
    for (let i = 1; i < GEN_RANGES.length; i += 1) {
      const prev = GEN_RANGES[i - 1];
      const cur = GEN_RANGES[i];
      if (!prev || !cur) continue;
      expect(cur.lo).toBe(prev.hi + 1);
    }
  });

  it('places boundary ids in the right generation', () => {
    expect(inGenRange(1, 0)).toBe(true);
    expect(inGenRange(151, 0)).toBe(true);
    expect(inGenRange(152, 0)).toBe(false);
    expect(inGenRange(152, 1)).toBe(true);
    expect(inGenRange(494, 4)).toBe(true);
    expect(inGenRange(649, 4)).toBe(true);
    expect(inGenRange(722, 6)).toBe(true);
    expect(inGenRange(905, 7)).toBe(true);
    expect(inGenRange(906, 8)).toBe(true);
    expect(inGenRange(1025, 8)).toBe(true);
  });

  it('rejects out-of-range ids and unknown gen indexes', () => {
    expect(inGenRange(0, 0)).toBe(false);
    expect(inGenRange(1026, 8)).toBe(false);
    expect(inGenRange(1, 9)).toBe(false);
    expect(inGenRange(1, -1)).toBe(false);
  });
});

describe('dex pagination', () => {
  it('computes page counts', () => {
    expect(dexPageCount(0)).toBe(1);
    expect(dexPageCount(1)).toBe(1);
    expect(dexPageCount(DEX_PAGE_SIZE)).toBe(1);
    expect(dexPageCount(DEX_PAGE_SIZE + 1)).toBe(2);
    expect(dexPageCount(1025)).toBe(18);
  });

  it('slices pages and clamps out-of-range pages', () => {
    const items = Array.from({ length: 125 }, (_, i) => i);
    expect(dexPageSlice(items, 0)).toHaveLength(DEX_PAGE_SIZE);
    expect(dexPageSlice(items, 2)).toHaveLength(5);
    expect(dexPageSlice(items, 2)[0]).toBe(120);
    expect(dexPageSlice(items, 99)).toHaveLength(5);
    expect(dexPageSlice(items, -1)).toHaveLength(DEX_PAGE_SIZE);
    expect(dexPageSlice([], 0)).toEqual([]);
  });

  it('labels pages with 1-based inclusive ranges', () => {
    expect(dexPageLabel(0, 1025)).toBe('1\u201360 of 1025');
    expect(dexPageLabel(1, 1025)).toBe('61\u2013120 of 1025');
    expect(dexPageLabel(17, 1025)).toBe('1021\u20131025 of 1025');
    expect(dexPageLabel(0, 0)).toBe('0 of 0');
    expect(dexPageLabel(99, 10)).toBe('1\u201310 of 10');
  });
});

describe('dex search', () => {
  it('matches names case-insensitively as substrings', () => {
    expect(dexSearchMatches('Pikachu', 25, 'pika')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, 'PIKA')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, 'chu')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, 'raichu')).toBe(false);
  });

  it('matches exact id and zero-padded id', () => {
    expect(dexSearchMatches('Pikachu', 25, '25')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, '#25')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, '025')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, '26')).toBe(false);
  });

  it('treats blank queries as matches and ignores stray text', () => {
    expect(dexSearchMatches('Pikachu', 25, '')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, '   ')).toBe(true);
    expect(dexSearchMatches('Pikachu', 25, 'zz')).toBe(false);
    expect(dexSearchMatches('Mr. Mime', 122, 'mr. m')).toBe(true);
  });
});

describe('dex gen progress', () => {
  it('totals 1025 across all generations', () => {
    expect(dexTotalSpecies()).toBe(1025);
    const perGen = GEN_RANGES.map((_, i) => genProgress([], i).total);
    expect(perGen).toEqual([151, 100, 135, 107, 156, 72, 88, 96, 120]);
  });

  it('counts caught ids inside each range', () => {
    const caught = [1, 6, 25, 151, 152, 906, 1025];
    expect(genProgress(caught, 0)).toEqual({ caught: 4, total: 151 });
    expect(genProgress(caught, 1)).toEqual({ caught: 1, total: 100 });
    expect(genProgress(caught, 8)).toEqual({ caught: 2, total: 120 });
    expect(genProgress(caught, 4)).toEqual({ caught: 0, total: 156 });
  });

  it('returns zeros for unknown indexes', () => {
    expect(genProgress([1], -1)).toEqual({ caught: 0, total: 0 });
    expect(genProgress([1], 9)).toEqual({ caught: 0, total: 0 });
  });
});
