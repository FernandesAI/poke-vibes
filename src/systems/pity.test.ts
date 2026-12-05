import { describe, expect, it } from 'vitest';
import {
  LEGENDARY_IDS,
  MYTHICAL_IDS,
  ULTRA_BEAST_IDS,
  PARADOX_IDS,
  LEGENDARY_QUALITY_IDS,
  canonClassification,
  canonClassificationLabel,
  isLegendaryQuality,
} from '../data/legendaries';
import { SPECIES_SEED } from '../data/pokedex';
import { BASE_STATS } from './battle';
import { createNewSave, migrate } from '../save/save';
import {
  LEGENDARY_PITY_MINUTES,
  advanceHuntPity,
  pickLegendaryEncounter,
  pityDue,
  pityRemainingMinutes,
  resetHuntPity,
} from './pity';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('canon classification registry', () => {
  it('only lists species that exist in the dex with full battle stats', () => {
    const lists: Array<[string, readonly number[]]> = [
      ['legendary', LEGENDARY_IDS],
      ['mythical', MYTHICAL_IDS],
      ['ultra beast', ULTRA_BEAST_IDS],
      ['paradox', PARADOX_IDS],
    ];
    for (const [label, ids] of lists) {
      for (const id of ids) {
        expect(SPECIES_SEED[id], `${label} ${id} missing from SPECIES_SEED`).toBeDefined();
        expect(BASE_STATS[id], `${label} ${id} missing BASE_STATS`).toBeDefined();
      }
    }
  });

  it('keeps the canon groups disjoint', () => {
    const all = [...LEGENDARY_IDS, ...MYTHICAL_IDS, ...ULTRA_BEAST_IDS, ...PARADOX_IDS];
    expect(new Set(all).size).toBe(all.length);
    expect(LEGENDARY_QUALITY_IDS).toHaveLength(LEGENDARY_IDS.length + MYTHICAL_IDS.length + ULTRA_BEAST_IDS.length);
  });

  it('classifies every species with a standard canon tier', () => {
    expect(canonClassification(144)).toBe('legendary');
    expect(canonClassification(151)).toBe('mythical');
    expect(canonClassification(793)).toBe('ultra-beast');
    expect(canonClassification(984)).toBe('paradox');
    expect(canonClassification(1009)).toBe('paradox');
    expect(canonClassification(1025)).toBe('mythical');
    expect(canonClassification(25)).toBe('standard');
    expect(canonClassificationLabel(144)).toBe('Legendary');
    expect(canonClassificationLabel(151)).toBe('Mythical');
    expect(canonClassificationLabel(793)).toBe('Ultra Beast');
    expect(canonClassificationLabel(984)).toBe('Paradox');
    expect(canonClassificationLabel(25)).toBe('Standard');
  });

  it('treats legendary quality as legendary, mythical, and ultra beast only', () => {
    expect(isLegendaryQuality(151)).toBe(true);
    expect(isLegendaryQuality(1025)).toBe(true);
    expect(isLegendaryQuality(793)).toBe(true);
    expect(isLegendaryQuality(984)).toBe(false);
    expect(isLegendaryQuality(1009)).toBe(false);
    expect(isLegendaryQuality(25)).toBe(false);
    expect(isLegendaryQuality(1)).toBe(false);
  });

  it('never rolls a paradox species from the pity pool', () => {
    const paradox = new Set(PARADOX_IDS);
    for (const id of LEGENDARY_QUALITY_IDS) {
      expect(paradox.has(id)).toBe(false);
    }
  });
});

describe('legendary pity', () => {
  it('accumulates hunt minutes up to the one-hour ceiling', () => {
    let save = createNewSave();
    expect(save.huntPityMinutes).toBe(0);
    save = advanceHuntPity(save, 25);
    expect(save.huntPityMinutes).toBe(25);
    save = advanceHuntPity(save, 40);
    expect(save.huntPityMinutes).toBe(LEGENDARY_PITY_MINUTES);
    save = advanceHuntPity(save, 100);
    expect(save.huntPityMinutes).toBe(LEGENDARY_PITY_MINUTES);
    expect(pityDue(save)).toBe(true);
    expect(pityRemainingMinutes(save)).toBe(0);
  });

  it('ignores invalid minute deltas', () => {
    const save = advanceHuntPity(createNewSave(), -5);
    expect(save.huntPityMinutes).toBe(0);
    expect(pityDue(save)).toBe(false);
  });

  it('resets after a legendary-quality capture', () => {
    let save = advanceHuntPity(createNewSave(), 60);
    save = resetHuntPity(save);
    expect(save.huntPityMinutes).toBe(0);
    expect(pityDue(save)).toBe(false);
  });

  it('reports the remaining guarantee window', () => {
    const save = advanceHuntPity(createNewSave(), 17);
    expect(pityRemainingMinutes(save)).toBe(LEGENDARY_PITY_MINUTES - 17);
  });

  it('rolls only legendary species inside a fair level band around the lead', () => {
    const rng = mulberry32(20261205);
    for (let i = 0; i < 200; i++) {
      const pick = pickLegendaryEncounter(rng, 12);
      expect(pick.guaranteed).toBe(true);
      expect(isLegendaryQuality(pick.speciesId)).toBe(true);
      expect(pick.level).toBeGreaterThanOrEqual(15);
      expect(pick.level).toBeLessThanOrEqual(60);
    }
  });
});

describe('hunt pity save migration', () => {
  it('round-trips the pity counter through migration', () => {
    const save = advanceHuntPity(createNewSave(), 42);
    const migrated = migrate(JSON.parse(JSON.stringify(save)));
    expect(migrated.huntPityMinutes).toBe(42);
  });

  it('clamps corrupted pity counters', () => {
    const raw = createNewSave();
    const migrated = migrate({ ...JSON.parse(JSON.stringify(raw)), huntPityMinutes: 9999 });
    expect(migrated.huntPityMinutes).toBe(60);
    const negative = migrate({ ...JSON.parse(JSON.stringify(raw)), huntPityMinutes: -3 });
    expect(negative.huntPityMinutes).toBe(0);
  });
});
