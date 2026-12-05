import { LEGENDARY_QUALITY_IDS, isLegendaryQuality } from '../data/legendaries';
import { SPECIES_SEED } from '../data/pokedex';
import type { Rng } from './locomotion';
import { rollShiny } from './shiny';

export const LEGENDARY_PITY_MINUTES = 60;

export interface HuntPitySave {
  huntPityMinutes: number;
}

export function advanceHuntPity<S extends HuntPitySave>(save: S, minutes: number): S {
  if (!Number.isFinite(minutes) || minutes <= 0) return save;
  return {
    ...save,
    huntPityMinutes: Math.min(LEGENDARY_PITY_MINUTES, Math.floor(save.huntPityMinutes + minutes)),
  };
}

export function resetHuntPity<S extends HuntPitySave>(save: S): S {
  return { ...save, huntPityMinutes: 0 };
}

export function pityDue(save: HuntPitySave): boolean {
  return save.huntPityMinutes >= LEGENDARY_PITY_MINUTES;
}

export function pityRemainingMinutes(save: HuntPitySave): number {
  return Math.max(0, LEGENDARY_PITY_MINUTES - save.huntPityMinutes);
}

export interface LegendaryEncounter {
  speciesId: number;
  level: number;
  shiny: boolean;
  guaranteed: true;
}

export function pickLegendaryEncounter(rng: Rng, leadLevel: number): LegendaryEncounter {
  const pool = LEGENDARY_QUALITY_IDS.filter((id) => Boolean(SPECIES_SEED[id]));
  const source = pool.length > 0 ? pool : LEGENDARY_QUALITY_IDS;
  const index = Math.floor(rng() * source.length);
  const speciesId = source[index] ?? 151;
  const level = Math.max(15, Math.min(60, Math.floor(leadLevel + 4 + rng() * 3)));
  return { speciesId, level, shiny: rollShiny(rng), guaranteed: true };
}

export { isLegendaryQuality };
