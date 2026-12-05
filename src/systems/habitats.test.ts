import { describe, expect, it } from 'vitest';
import { SPECIES_SEED } from '../data/pokedex';
import { mulberry32, type Rng } from './locomotion';
import {
  HABITATS,
  habitatAnchor,
  habitatById,
  habitatPool,
  habitatUnlocked,
  nextHabitatUnlock,
  pickEncounter,
  unlockedHabitats,
} from './habitats';

function stub(value: number): Rng {
  return () => value;
}

describe('habitat atlas', () => {
  it('orders habitats by unlock threshold', () => {
    const thresholds = HABITATS.map((h) => h.unlockCaught);
    expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
    expect(thresholds[0]).toBe(0);
  });

  it('builds non-empty pools that only contain the habitat types', () => {
    for (const habitat of HABITATS) {
      const pool = habitatPool(habitat);
      expect(pool.length).toBeGreaterThan(0);
      const wanted = new Set(habitat.types);
      for (const id of pool) {
        const seed = SPECIES_SEED[id];
        expect(seed).toBeDefined();
        expect(seed?.types.some((t) => wanted.has(t))).toBe(true);
      }
    }
  });

  it('resolves scene anchors with a safe fallback', () => {
    for (const habitat of HABITATS) {
      const anchor = habitatAnchor(habitat.id);
      expect(anchor.x).toBeGreaterThanOrEqual(0);
      expect(anchor.x).toBeLessThanOrEqual(100);
      expect(anchor.y).toBeGreaterThanOrEqual(0);
      expect(anchor.y).toBeLessThanOrEqual(100);
    }
    expect(habitatAnchor('no-such-route')).toEqual({ x: 50, y: 60 });
  });

  it('caches pools per habitat id', () => {
    const habitat = HABITATS[0];
    expect(habitat).toBeDefined();
    if (!habitat) return;
    expect(habitatPool(habitat)).toBe(habitatPool(habitat));
  });

  it('falls back to a safe pool when a habitat type has no species', () => {
    const empty: (typeof HABITATS)[number] = {
      id: 'void',
      name: 'Void',
      blurb: '',
      unlockCaught: 0,
      levelMin: 1,
      levelMax: 2,
      types: ['shadow'],
      anchor: { x: 50, y: 60 },
    };
    expect(habitatPool(empty)).toEqual([25]);
  });

  it('gates habitats behind caught-dex progress', () => {
    expect(unlockedHabitats(0).map((h) => h.id)).toEqual(['meadow']);
    expect(habitatUnlocked(HABITATS[1]!, 4)).toBe(false);
    expect(habitatUnlocked(HABITATS[1]!, 5)).toBe(true);
    expect(unlockedHabitats(999).length).toBe(HABITATS.length);
  });

  it('describes the next unlock', () => {
    const next = nextHabitatUnlock(3);
    expect(next?.habitat.id).toBe('pond');
    expect(next?.remaining).toBe(2);
    expect(nextHabitatUnlock(999)).toBeNull();
  });

  it('looks habitats up by id', () => {
    expect(habitatById('pond')?.name).toBe('Glass Pond');
    expect(habitatById('space')).toBeNull();
  });
});

describe('pickEncounter', () => {
  it('stays inside the habitat level window and pool', () => {
    const habitat = HABITATS[1]!;
    const pool = new Set(habitatPool(habitat));
    const rng = mulberry32(7);
    for (let i = 0; i < 100; i++) {
      const encounter = pickEncounter(habitat, rng);
      expect(pool.has(encounter.speciesId)).toBe(true);
      expect(encounter.level).toBeGreaterThanOrEqual(habitat.levelMin);
      expect(encounter.level).toBeLessThanOrEqual(habitat.levelMax);
    }
  });

  it('rolls shinies with the global shiny roll', () => {
    const habitat = HABITATS[0]!;
    const never = pickEncounter(habitat, stub(0.999));
    expect(never.shiny).toBe(false);
    const rng = mulberry32(11);
    const seen = new Set<number>();
    for (let i = 0; i < 100; i++) seen.add(pickEncounter(habitat, rng).speciesId);
    expect(seen.size).toBeGreaterThan(1);
  });
});
