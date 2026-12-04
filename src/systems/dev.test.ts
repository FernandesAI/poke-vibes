import { describe, expect, it } from 'vitest';
import { createNewSave, type SaveData, type SaveResident } from '../save/save';
import { expForLevel, MAX_LEVEL } from './exp';
import {
  applyDevGrant,
  applyDevReset,
  DEV_BALL_GRANT,
  DEV_CARE_HAPPINESS,
  DEV_DOLLAR_GRANT,
  devCareResident,
  devLevelResident,
} from './dev';

function resident(overrides: Partial<SaveResident> = {}): SaveResident {
  return {
    speciesId: 7,
    nickname: null,
    level: 5,
    exp: 125,
    hunger: 80,
    happiness: 70,
    shiny: false,
    joinedAt: 0,
    lastPetAt: 0,
    ...overrides,
  };
}

describe('dev helpers', () => {
  it('grants dollars and balls', () => {
    const save = createNewSave(0) as SaveData;
    const beforeDollars = save.resources.pokeDollars;
    const beforeBalls = save.resources.pokeBalls;
    applyDevGrant(save);
    expect(save.resources.pokeDollars).toBe(beforeDollars + DEV_DOLLAR_GRANT);
    expect(save.resources.pokeBalls).toBe(beforeBalls + DEV_BALL_GRANT);
  });

  it('levels a resident and sets exp for the new level', () => {
    const leveled = devLevelResident(resident({ level: 9, exp: 5 }));
    expect(leveled.level).toBe(10);
    expect(leveled.exp).toBe(expForLevel(10));
  });

  it('keeps higher exp when leveling', () => {
    const leveled = devLevelResident(resident({ level: 5, exp: 9999 }));
    expect(leveled.level).toBe(6);
    expect(leveled.exp).toBe(9999);
  });

  it('caps level at MAX_LEVEL', () => {
    const leveled = devLevelResident(resident({ level: MAX_LEVEL, exp: 0 }));
    expect(leveled.level).toBe(MAX_LEVEL);
  });

  it('full care tops up hunger and happiness', () => {
    const cared = devCareResident(resident({ hunger: 12, happiness: 40 }));
    expect(cared.hunger).toBe(100);
    expect(cared.happiness).toBe(DEV_CARE_HAPPINESS);
  });

  it('full care never lowers stats', () => {
    const cared = devCareResident(resident({ hunger: 100, happiness: 255 }));
    expect(cared.hunger).toBe(100);
    expect(cared.happiness).toBe(255);
  });

  it('resets a save in place, keeping createdAt', () => {
    const save = createNewSave(12345) as SaveData;
    save.trainer.starterSpeciesId = 7;
    save.residents.push(resident());
    save.dex.caught.push(7);
    applyDevReset(save);
    expect(save.trainer.starterSpeciesId).toBeNull();
    expect(save.residents).toHaveLength(0);
    expect(save.dex.caught).toHaveLength(0);
    expect(save.createdAt).toBe(12345);
  });
});
