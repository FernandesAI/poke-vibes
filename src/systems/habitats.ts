import { SPECIES_SEED } from '../data/pokedex';
import type { Rng } from './locomotion';
import { rollShiny } from './shiny';

export interface HabitatAnchor {
  x: number;
  y: number;
}

export interface Habitat {
  id: string;
  name: string;
  blurb: string;
  unlockCaught: number;
  levelMin: number;
  levelMax: number;
  types: string[];
  anchor: HabitatAnchor;
}

export const HABITATS: Habitat[] = [
  {
    id: 'meadow',
    name: 'Sunlit Meadow',
    blurb: 'Open grass where young Pokémon graze in the afternoon light.',
    unlockCaught: 0,
    levelMin: 2,
    levelMax: 8,
    types: ['normal', 'grass', 'bug', 'flying'],
    anchor: { x: 30, y: 55 },
  },
  {
    id: 'pond',
    name: 'Glass Pond',
    blurb: 'Still water at the sanctuary edge, crowded at dawn and dusk.',
    unlockCaught: 5,
    levelMin: 5,
    levelMax: 14,
    types: ['water'],
    anchor: { x: 74, y: 62 },
  },
  {
    id: 'forest',
    name: 'Whisper Forest',
    blurb: 'Deep shade and older trails, patrolled by cautious families.',
    unlockCaught: 20,
    levelMin: 10,
    levelMax: 22,
    types: ['bug', 'grass', 'poison', 'fairy'],
    anchor: { x: 12, y: 45 },
  },
  {
    id: 'ridge',
    name: 'Ember Ridge',
    blurb: 'Warm stone above the treeline, cracked with old vents.',
    unlockCaught: 60,
    levelMin: 18,
    levelMax: 32,
    types: ['fire', 'rock', 'ground'],
    anchor: { x: 88, y: 38 },
  },
  {
    id: 'hollow',
    name: 'Moonlit Hollow',
    blurb: 'A sinkhole grove the Rangers only enter in pairs.',
    unlockCaught: 120,
    levelMin: 28,
    levelMax: 45,
    types: ['ghost', 'dark', 'psychic'],
    anchor: { x: 10, y: 85 },
  },
  {
    id: 'peak',
    name: 'Frozen Peak',
    blurb: 'Thin air, old ice, and Pokémon that have never met a trainer.',
    unlockCaught: 250,
    levelMin: 40,
    levelMax: 60,
    types: ['ice', 'steel', 'dragon', 'fighting', 'electric'],
    anchor: { x: 90, y: 30 },
  },
];

const HABITAT_FALLBACK_POOL = [25];

const poolCache = new Map<string, number[]>();

export function habitatPool(habitat: Habitat): number[] {
  const cached = poolCache.get(habitat.id);
  if (cached) return cached;
  const wanted = new Set(habitat.types);
  const pool = Object.values(SPECIES_SEED)
    .filter((seed) => seed.types.some((t) => wanted.has(t)))
    .map((seed) => seed.id)
    .sort((a, b) => a - b);
  const resolved = pool.length > 0 ? pool : HABITAT_FALLBACK_POOL;
  poolCache.set(habitat.id, resolved);
  return resolved;
}

const HABITAT_FALLBACK_ANCHOR: HabitatAnchor = { x: 50, y: 60 };

export function habitatAnchor(id: string): HabitatAnchor {
  return HABITATS.find((h) => h.id === id)?.anchor ?? HABITAT_FALLBACK_ANCHOR;
}

export function habitatById(id: string): Habitat | null {
  return HABITATS.find((h) => h.id === id) ?? null;
}

export function habitatUnlocked(habitat: Habitat, caughtCount: number): boolean {
  return caughtCount >= habitat.unlockCaught;
}

export function unlockedHabitats(caughtCount: number): Habitat[] {
  return HABITATS.filter((h) => habitatUnlocked(h, caughtCount));
}

export function nextHabitatUnlock(
  caughtCount: number,
): { habitat: Habitat; remaining: number } | null {
  const locked = HABITATS.filter((h) => !habitatUnlocked(h, caughtCount));
  const next = locked[0];
  if (!next) return null;
  return { habitat: next, remaining: next.unlockCaught - caughtCount };
}

export interface HabitatEncounter {
  speciesId: number;
  level: number;
  shiny: boolean;
}

export function pickEncounter(habitat: Habitat, rng: Rng): HabitatEncounter {
  const pool = habitatPool(habitat);
  const pick = pool[Math.floor(rng() * pool.length)] ?? HABITAT_FALLBACK_POOL[0];
  const level = Math.floor(habitat.levelMin + rng() * (habitat.levelMax - habitat.levelMin + 1));
  return { speciesId: pick ?? 25, level, shiny: rollShiny(rng) };
}
