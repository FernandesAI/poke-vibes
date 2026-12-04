import { describe, expect, it } from 'vitest';
import { SPECIES_SEED, SPRITE_SCALE, locomotionOf, speciesName, spriteScale } from './pokedex';
import { BASE_STATS } from '../systems/battle';

describe('species seed integrity', () => {
  it('resolves every evolution target', () => {
    for (const seed of Object.values(SPECIES_SEED)) {
      if (!seed.evolvesTo) continue;
      expect(SPECIES_SEED[seed.evolvesTo.speciesId], `${seed.name} evolves into an unknown species`).toBeDefined();
      expect(seed.evolvesTo.level).toBeGreaterThan(0);
    }
  });

  it('gives every species battle base stats', () => {
    for (const id of Object.keys(SPECIES_SEED).map(Number)) {
      expect(BASE_STATS[id], `${speciesName(id)} is missing BASE_STATS`).toBeDefined();
    }
  });

  it('gives every species an explicit sprite scale', () => {
    for (const id of Object.keys(SPECIES_SEED).map(Number)) {
      expect(SPRITE_SCALE[id], `${speciesName(id)} is missing SPRITE_SCALE`).toBeDefined();
    }
    expect(spriteScale(999)).toBe(1);
  });

  it('includes the full Voltorb line', () => {
    expect(speciesName(100)).toBe('Voltorb');
    expect(speciesName(101)).toBe('Electrode');
    expect(speciesName(10231)).toBe('Hisuian Voltorb');
    expect(speciesName(10232)).toBe('Hisuian Electrode');
    expect(SPECIES_SEED[100]?.evolvesTo).toEqual({ speciesId: 101, level: 30 });
    expect(SPECIES_SEED[10231]?.evolvesTo).toEqual({ speciesId: 10232, level: 30 });
    expect(SPECIES_SEED[101]?.types).toEqual(['electric']);
    expect(SPECIES_SEED[10231]?.types).toEqual(['electric', 'grass']);
    expect(locomotionOf(100)).toBe('hopper');
    expect(locomotionOf(10232)).toBe('hopper');
  });
});
