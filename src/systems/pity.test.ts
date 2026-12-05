import { describe, expect, it } from 'vitest';
import { LEGENDARY_IDS, isLegendaryQuality } from '../data/legendaries';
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

describe('legendary registry', () => {
  it('only lists species that exist in the dex with full battle stats', () => {
    for (const id of LEGENDARY_IDS) {
      expect(SPECIES_SEED[id], `legendary ${id} missing from SPECIES_SEED`).toBeDefined();
      expect(BASE_STATS[id], `legendary ${id} missing BASE_STATS`).toBeDefined();
    }
  });

  it('recognizes legendary quality by species id', () => {
    expect(isLegendaryQuality(151)).toBe(true);
    expect(isLegendaryQuality(1025)).toBe(true);
    expect(isLegendaryQuality(25)).toBe(false);
    expect(isLegendaryQuality(1)).toBe(false);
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
