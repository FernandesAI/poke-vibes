import { createNewSave, type SaveData, type SaveResident } from '../save/save';
import { expForLevel, MAX_LEVEL } from './exp';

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

export function applyDevReset(save: SaveData): void {
  Object.assign(save, createNewSave(save.createdAt));
}
