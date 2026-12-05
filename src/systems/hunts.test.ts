import { describe, expect, it, vi } from 'vitest';
import { createNewSave, migrate, type SaveData } from '../save/save';
import { mulberry32, type Rng } from './locomotion';
import {
  advanceHunt,
  captureChance,
  normalizeSquad,
  recallHunt,
  setHuntSquad,
  squadWinChance,
  startHunt,
  ENCOUNTER_GAP_MAX,
  ENCOUNTER_GAP_MIN,
  HUNT_MINUTES,
} from './hunts';

function saveWithResident(level: number): SaveData {
  const save = createNewSave();
  save.residents.push({
    speciesId: 25,
    nickname: null,
    level,
    exp: 0,
    hunger: 80,
    happiness: 70,
    shiny: false,
    joinedAt: 0,
    lastPetAt: 0,
  });
  return save;
}

function stub(value: number): Rng {
  return () => value;
}

describe('hunt squads', () => {
  it('normalizes squads to at most two distinct valid members', () => {
    expect(normalizeSquad([0, 0, 1, 2], 3)).toEqual([0, 1]);
    expect(normalizeSquad([9], 3)).toEqual([]);
    expect(normalizeSquad('nope', 3)).toEqual([]);
  });

  it('stores presets only in the three fixed slots', () => {
    const save = saveWithResident(10);
    expect(setHuntSquad(save, 0, [0])).toBe(true);
    expect(setHuntSquad(save, 2, [0])).toBe(true);
    expect(save.huntSquads[0]).toEqual([0]);
    expect(setHuntSquad(save, 3, [0])).toBe(false);
    expect(setHuntSquad(save, 1, [])).toBe(false);
    expect(save.huntSquads[1]).toEqual([]);
  });
});

describe('startHunt', () => {
  it('rejects unknown habitats, empty squads, and double dispatch', () => {
    const save = saveWithResident(10);
    expect(startHunt(save, 'space', [0], 0, stub(0.5))).toBe(false);
    expect(startHunt(save, 'meadow', [], 0, stub(0.5))).toBe(false);
    expect(startHunt(save, 'meadow', [0], 0, stub(0.5))).toBe(true);
    expect(save.activeHunt?.squad).toEqual([0]);
    expect(startHunt(save, 'pond', [0], 1, stub(0.5))).toBe(false);
  });

  it('keeps the first encounter inside the first gap window', () => {
    const save = saveWithResident(10);
    expect(startHunt(save, 'meadow', [0], 0, stub(0))).toBe(true);
    expect(save.activeHunt?.encounterIn).toBeGreaterThanOrEqual(ENCOUNTER_GAP_MIN);
    expect(save.activeHunt?.encounterIn).toBeLessThanOrEqual(ENCOUNTER_GAP_MAX);
    expect(save.activeHunt?.minutesLeft).toBe(HUNT_MINUTES);
  });

  it('recalls an active hunt', () => {
    const save = saveWithResident(10);
    startHunt(save, 'meadow', [0], 0, stub(0.5));
    expect(recallHunt(save)).toBe(true);
    expect(save.activeHunt).toBeNull();
    expect(recallHunt(save)).toBe(false);
  });
});

describe('advanceHunt', () => {
  it('plays out a full patrol with captures when balls and rolls align', () => {
    const save = saveWithResident(30);
    save.resources.pokeBalls = 10;
    startHunt(save, 'meadow', [0], 0, stub(0.99));
    const events: ReturnType<SaveData['dex']['seen']['slice']> | unknown[] = [];
    const rng = stub(0.01);
    advanceHunt(save, HUNT_MINUTES + 1, events as never, rng);
    expect(save.activeHunt).toBeNull();
    const types = (events as { type: string }[]).map((e) => e.type);
    expect(types).toContain('hunt-capture');
    expect(types[types.length - 1]).toBe('hunt-return');
    expect(save.residents.length).toBeGreaterThan(1);
    expect(save.resources.pokeBalls).toBeLessThan(10);
  });

  it('defeats wild pokemon without balls and never captures', () => {
    const save = saveWithResident(30);
    save.resources.pokeBalls = 0;
    startHunt(save, 'meadow', [0], 0, stub(0.99));
    const events: unknown[] = [];
    advanceHunt(save, HUNT_MINUTES + 1, events as never, stub(0.01));
    const types = (events as { type: string }[]).map((e) => e.type);
    expect(types).toContain('hunt-defeat');
    expect(types).not.toContain('hunt-capture');
    expect(save.residents.length).toBe(1);
  });

  it('lets a stronger wild overwhelm a weak squad', () => {
    const save = saveWithResident(2);
    startHunt(save, 'peak', [0], 0, stub(0.99));
    const events: unknown[] = [];
    advanceHunt(save, HUNT_MINUTES + 1, events as never, stub(0.99));
    const types = (events as { type: string }[]).map((e) => e.type);
    expect(types).toContain('hunt-overwhelmed');
    expect(types).not.toContain('hunt-capture');
  });

  it('does nothing without an active hunt', () => {
    const save = saveWithResident(10);
    const events: unknown[] = [];
    advanceHunt(save, 10, events as never, stub(0.5));
    expect(events).toEqual([]);
  });

  it('uses Math.random by default', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const save = saveWithResident(10);
    startHunt(save, 'meadow', [0], 0, stub(0.99));
    advanceHunt(save, HUNT_MINUTES, [], undefined);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('patrol odds', () => {
  it('scales win chance with level gap and an able assistant', () => {
    const lead = { level: 20 } as never;
    const weakAssist = { level: 5 } as never;
    const ableAssist = { level: 20 } as never;
    const solo = squadWinChance(lead, null, 20);
    expect(solo).toBeCloseTo(0.55);
    expect(squadWinChance(lead, weakAssist, 20)).toBe(solo);
    expect(squadWinChance(lead, ableAssist, 20)).toBeCloseTo(0.55 + 0.12);
    expect(squadWinChance(lead, null, 40)).toBe(0.15);
    expect(squadWinChance(lead, null, 1)).toBe(0.95);
  });

  it('makes shinies warier to catch', () => {
    expect(captureChance(false)).toBeCloseTo(0.8);
    expect(captureChance(true)).toBeCloseTo(0.8 * 0.65);
  });
});

describe('save migration', () => {
  it('round-trips squads and active hunts safely', () => {
    const save = saveWithResident(10);
    setHuntSquad(save, 0, [0]);
    startHunt(save, 'meadow', [0], 0, stub(0.5));
    const migrated = migrate(JSON.parse(JSON.stringify(save)));
    expect(migrated.huntSquads).toHaveLength(3);
    expect(migrated.huntSquads[0]).toEqual([0]);
    expect(migrated.activeHunt?.habitatId).toBe('meadow');
  });

  it('drops hunts whose squad no longer resolves to residents', () => {
    const save = saveWithResident(10);
    startHunt(save, 'meadow', [0], 0, stub(0.5));
    save.residents = [];
    const migrated = migrate(JSON.parse(JSON.stringify(save)));
    expect(migrated.activeHunt).toBeNull();
  });
});

describe('determinism', () => {
  it('produces identical patrols from the same seeded rng', () => {
    const run = (seed: number) => {
      const save = saveWithResident(12);
      save.resources.pokeBalls = 99;
      startHunt(save, 'forest', [0], 0, mulberry32(seed));
      const events: unknown[] = [];
      advanceHunt(save, HUNT_MINUTES + 1, events as never, mulberry32(seed + 1));
      return {
        log: save.activeHunt?.log ?? [],
        residents: save.residents.length,
        types: (events as { type: string }[]).map((e) => e.type),
      };
    };
    expect(run(42)).toEqual(run(42));
  });
});
