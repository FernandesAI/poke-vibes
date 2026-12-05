import { KANTO_LOCOMOTION, KANTO_SEED, KANTO_SPRITE_SCALE } from './kanto';
import { JOHTO_LOCOMOTION, JOHTO_SEED, JOHTO_SPRITE_SCALE } from './johto';
import { HOENN_LOCOMOTION, HOENN_SEED, HOENN_SPRITE_SCALE } from './hoenn';
import { SINNOH_LOCOMOTION, SINNOH_SEED, SINNOH_SPRITE_SCALE } from './sinnoh';
import { UNOVA_LOCOMOTION, UNOVA_SEED, UNOVA_SPRITE_SCALE } from './unova';
import { KALOS_LOCOMOTION, KALOS_SEED, KALOS_SPRITE_SCALE } from './kalos';
import { ALOLA_LOCOMOTION, ALOLA_SEED, ALOLA_SPRITE_SCALE } from './alola';
import { GALAR_LOCOMOTION, GALAR_SEED, GALAR_SPRITE_SCALE } from './galar';
import { PALDEA_LOCOMOTION, PALDEA_SEED, PALDEA_SPRITE_SCALE } from './paldea';

export type Locomotion = 'walker' | 'hopper' | 'flyer' | 'floater' | 'swimmer';

export interface SpeciesSeed {
  id: number;
  name: string;
  types: string[];
  baseHappiness: number;
  locomotion?: Locomotion;
  evolvesTo?: { speciesId: number; level: number };
}

const HAND_LOCOMOTION: Record<number, Locomotion> = {
  1: 'walker', 2: 'walker', 3: 'walker',
  4: 'walker', 5: 'walker', 6: 'flyer',
  7: 'swimmer', 8: 'swimmer', 9: 'swimmer',
  152: 'walker', 153: 'walker', 154: 'walker',
  155: 'hopper', 156: 'hopper', 157: 'walker',
  158: 'walker', 159: 'walker', 160: 'walker',
  252: 'walker', 253: 'hopper', 254: 'walker',
  255: 'hopper', 256: 'walker', 257: 'walker',
  258: 'swimmer', 259: 'swimmer', 260: 'swimmer',
  100: 'hopper', 101: 'hopper',
  10231: 'hopper', 10232: 'hopper',
};

const LOCOMOTION_BY_SPECIES: Record<number, Locomotion> = {
  ...KANTO_LOCOMOTION,
  ...JOHTO_LOCOMOTION,
  ...HOENN_LOCOMOTION,
  ...SINNOH_LOCOMOTION,
  ...UNOVA_LOCOMOTION,
  ...KALOS_LOCOMOTION,
  ...ALOLA_LOCOMOTION,
  ...GALAR_LOCOMOTION,
  ...PALDEA_LOCOMOTION,
  ...HAND_LOCOMOTION,
};

export function locomotionOf(speciesId: number): Locomotion {
  return LOCOMOTION_BY_SPECIES[speciesId] ?? 'walker';
}

export const STARTER_IDS = [1, 4, 7, 152, 155, 158, 252, 255, 258];

export const SPECIES_SEED: Record<number, SpeciesSeed> = {
  ...KANTO_SEED,
  ...JOHTO_SEED,
  ...HOENN_SEED,
  ...SINNOH_SEED,
  ...UNOVA_SEED,
  ...KALOS_SEED,
  ...ALOLA_SEED,
  ...GALAR_SEED,
  ...PALDEA_SEED,
  1: { id: 1, name: 'Bulbasaur', types: ['grass', 'poison'], baseHappiness: 70, evolvesTo: { speciesId: 2, level: 16 } },
  2: { id: 2, name: 'Ivysaur', types: ['grass', 'poison'], baseHappiness: 70, evolvesTo: { speciesId: 3, level: 32 } },
  3: { id: 3, name: 'Venusaur', types: ['grass', 'poison'], baseHappiness: 70 },
  4: { id: 4, name: 'Charmander', types: ['fire'], baseHappiness: 70, evolvesTo: { speciesId: 5, level: 16 } },
  5: { id: 5, name: 'Charmeleon', types: ['fire'], baseHappiness: 70, evolvesTo: { speciesId: 6, level: 36 } },
  6: { id: 6, name: 'Charizard', types: ['fire', 'flying'], baseHappiness: 70 },
  7: { id: 7, name: 'Squirtle', types: ['water'], baseHappiness: 70, evolvesTo: { speciesId: 8, level: 16 } },
  8: { id: 8, name: 'Wartortle', types: ['water'], baseHappiness: 70, evolvesTo: { speciesId: 9, level: 36 } },
  9: { id: 9, name: 'Blastoise', types: ['water'], baseHappiness: 70 },
  152: { id: 152, name: 'Chikorita', types: ['grass'], baseHappiness: 70, evolvesTo: { speciesId: 153, level: 16 } },
  153: { id: 153, name: 'Bayleef', types: ['grass'], baseHappiness: 70, evolvesTo: { speciesId: 154, level: 32 } },
  154: { id: 154, name: 'Meganium', types: ['grass'], baseHappiness: 70 },
  155: { id: 155, name: 'Cyndaquil', types: ['fire'], baseHappiness: 70, evolvesTo: { speciesId: 156, level: 14 } },
  156: { id: 156, name: 'Quilava', types: ['fire'], baseHappiness: 70, evolvesTo: { speciesId: 157, level: 36 } },
  157: { id: 157, name: 'Typhlosion', types: ['fire'], baseHappiness: 70 },
  158: { id: 158, name: 'Totodile', types: ['water'], baseHappiness: 70, evolvesTo: { speciesId: 159, level: 18 } },
  159: { id: 159, name: 'Croconaw', types: ['water'], baseHappiness: 70, evolvesTo: { speciesId: 160, level: 30 } },
  160: { id: 160, name: 'Feraligatr', types: ['water'], baseHappiness: 70 },
  252: { id: 252, name: 'Treecko', types: ['grass'], baseHappiness: 70, evolvesTo: { speciesId: 253, level: 16 } },
  253: { id: 253, name: 'Grovyle', types: ['grass'], baseHappiness: 70, evolvesTo: { speciesId: 254, level: 36 } },
  254: { id: 254, name: 'Sceptile', types: ['grass'], baseHappiness: 70 },
  255: { id: 255, name: 'Torchic', types: ['fire'], baseHappiness: 70, evolvesTo: { speciesId: 256, level: 16 } },
  256: { id: 256, name: 'Combusken', types: ['fire', 'fighting'], baseHappiness: 70, evolvesTo: { speciesId: 257, level: 36 } },
  257: { id: 257, name: 'Blaziken', types: ['fire', 'fighting'], baseHappiness: 70 },
  258: { id: 258, name: 'Mudkip', types: ['water', 'ground'], baseHappiness: 70, evolvesTo: { speciesId: 259, level: 16 } },
  259: { id: 259, name: 'Marshtomp', types: ['water', 'ground'], baseHappiness: 70, evolvesTo: { speciesId: 260, level: 36 } },
  260: { id: 260, name: 'Swampert', types: ['water', 'ground'], baseHappiness: 70 },
  100: { id: 100, name: 'Voltorb', types: ['electric'], baseHappiness: 70, evolvesTo: { speciesId: 101, level: 30 } },
  101: { id: 101, name: 'Electrode', types: ['electric'], baseHappiness: 70 },
  10231: { id: 10231, name: 'Hisuian Voltorb', types: ['electric', 'grass'], baseHappiness: 70, evolvesTo: { speciesId: 10232, level: 30 } },
  10232: { id: 10232, name: 'Hisuian Electrode', types: ['electric', 'grass'], baseHappiness: 70 },
};

export function speciesName(id: number): string {
  return SPECIES_SEED[id]?.name ?? `#${id}`;
}

export const SPRITE_SCALE: Record<number, number> = {
  ...KANTO_SPRITE_SCALE,
  ...JOHTO_SPRITE_SCALE,
  ...HOENN_SPRITE_SCALE,
  ...SINNOH_SPRITE_SCALE,
  ...UNOVA_SPRITE_SCALE,
  ...KALOS_SPRITE_SCALE,
  ...ALOLA_SPRITE_SCALE,
  ...GALAR_SPRITE_SCALE,
  ...PALDEA_SPRITE_SCALE,
  1: 0.9, 2: 1.0, 3: 1.2,
  4: 0.8, 5: 0.95, 6: 1.25,
  7: 0.8, 8: 0.95, 9: 1.2,
  152: 0.8, 153: 0.95, 154: 1.2,
  155: 0.7, 156: 0.9, 157: 1.15,
  158: 0.75, 159: 0.95, 160: 1.2,
  252: 0.8, 253: 0.95, 254: 1.2,
  255: 0.7, 256: 0.9, 257: 1.2,
  258: 0.7, 259: 0.9, 260: 1.2,
  100: 0.65, 101: 0.8, 10231: 0.65, 10232: 0.8,
};

export function normalizeSpeciesName(name: string): string {
  return name
    .toLowerCase()
    .replace(/♀/g, 'f')
    .replace(/♂/g, 'm')
    .replace(/[^a-z0-9]/g, '');
}

export function resolveSpeciesQuery(query: string): number | null {
  const text = query.trim();
  if (!text) return null;
  const numeric = text.replace(/^#/, '');
  if (/^\d+$/.test(numeric)) {
    const id = Number(numeric);
    return SPECIES_SEED[id] ? id : null;
  }
  const wanted = normalizeSpeciesName(text);
  if (!wanted) return null;
  for (const seed of Object.values(SPECIES_SEED)) {
    if (normalizeSpeciesName(seed.name) === wanted) return seed.id;
  }
  return null;
}

export function spriteScale(speciesId: number): number {
  return SPRITE_SCALE[speciesId] ?? 1;
}

export const BATTLE_MAX_SPRITE_SCALE = 1.25;

export function battleSpriteScale(speciesId: number): number {
  return Math.min(spriteScale(speciesId), BATTLE_MAX_SPRITE_SCALE);
}
