import { SPECIES_SEED } from '../data/pokedex';
import type { Rng } from './locomotion';
import { rollShiny } from './shiny';

export const VISITOR_FIRST_DELAY_MIN = 10;
export const VISITOR_FIRST_DELAY_MAX = 20;
export const VISITOR_DELAY_MIN = 40;
export const VISITOR_DELAY_MAX = 90;
export const VISITOR_LINGER_MIN = 60;
export const VISITOR_LINGER_MAX = 120;
export const VISITOR_MAX = 2;
export const VISITOR_LEVEL_MIN = 2;
export const VISITOR_LEVEL_MAX = 12;
export const VISITOR_SHINY_CHANCE = 0.01;

export interface VisitorPick {
  speciesId: number;
  shiny: boolean;
}

export function nextVisitorDelay(rng: Rng, first = false): number {
  const min = first ? VISITOR_FIRST_DELAY_MIN : VISITOR_DELAY_MIN;
  const max = first ? VISITOR_FIRST_DELAY_MAX : VISITOR_DELAY_MAX;
  return min + rng() * (max - min);
}

export function lingerDuration(rng: Rng): number {
  return VISITOR_LINGER_MIN + rng() * (VISITOR_LINGER_MAX - VISITOR_LINGER_MIN);
}

const VISITOR_POOL = Object.values(SPECIES_SEED);

export function pickVisitor(rng: Rng): VisitorPick {
  const seed = VISITOR_POOL[Math.floor(rng() * VISITOR_POOL.length)];
  if (!seed) return { speciesId: 1, shiny: false };
  return { speciesId: seed.id, shiny: rollShiny(rng) };
}

export function visitorLevel(rng: Rng): number {
  return Math.floor(VISITOR_LEVEL_MIN + rng() * (VISITOR_LEVEL_MAX - VISITOR_LEVEL_MIN + 1));
}
