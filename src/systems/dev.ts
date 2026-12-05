import { createNewSave, type SaveData, type SaveResident } from '../save/save';
import { SPECIES_SEED } from '../data/pokedex';
import { expForLevel, MAX_LEVEL } from './exp';
import { clearQueuedShiny } from './shiny';

export const DEV_DOLLAR_GRANT = 1000;
export const DEV_BALL_GRANT = 50;
export const DEV_CARE_HAPPINESS = 180;

export function applyDevGrant(save: SaveData): void {
  save.resources.pokeDollars += DEV_DOLLAR_GRANT;
  save.resources.pokeBalls += DEV_BALL_GRANT;
}

export function devLevelResident(resident: SaveResident): SaveResident {
  const level = Math.min(MAX_LEVEL, resident.level + 1);
  return { ...resident, level, exp: Math.max(resident.exp, expForLevel(level)) };
}

export function devCareResident(resident: SaveResident): SaveResident {
  return {
    ...resident,
    hunger: Math.max(resident.hunger, 100),
    happiness: Math.max(resident.happiness, DEV_CARE_HAPPINESS),
  };
}

export function devLevelResidentTo(resident: SaveResident, level: number): SaveResident {
  const target = Math.min(MAX_LEVEL, Math.max(1, level));
  return { ...resident, level: target, exp: Math.max(resident.exp, expForLevel(target)) };
}

export function applyDevUnlockDex(save: SaveData): void {
  const all = Object.keys(SPECIES_SEED).map(Number);
  save.dex.seen = all;
  save.dex.caught = all;
}

export function devResident(speciesId: number, level: number, shiny: boolean, now: number): SaveResident | null {
  const seed = SPECIES_SEED[speciesId];
  if (!seed) return null;
  const target = Math.min(MAX_LEVEL, Math.max(1, level));
  return {
    speciesId,
    nickname: null,
    level: target,
    exp: expForLevel(target),
    hunger: 100,
    happiness: seed.baseHappiness,
    shiny,
    joinedAt: now,
    lastPetAt: 0,
  };
}

export function applyDevReset(save: SaveData): void {
  Object.assign(save, createNewSave(save.createdAt));
  clearQueuedShiny();
}

