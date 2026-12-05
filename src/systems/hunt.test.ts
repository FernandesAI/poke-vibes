import { describe, expect, it } from 'vitest';
import { createNewSave, migrate } from '../save/save';
import { HUNT_DUO_SLOTS, HUNT_DUO_SIZE, activateHuntDuo, activeDuo, normalizeDuo, setHuntDuo, setHuntRoute, huntRoute } from './hunt';

function saveWithResidents(count: number) {
  const save = createNewSave();
  for (let i = 0; i < count; i++) {
    save.residents.push({
      speciesId: 25 + i,
      nickname: null,
      level: 10 + i,
      exp: 0,
      hunger: 80,
      happiness: 70,
      shiny: false,
      joinedAt: 0,
      lastPetAt: 0,
    });
  }
  return save;
}

describe('hunt duos', () => {
  it('normalizes duos to at most two distinct valid members', () => {
    expect(normalizeDuo([0, 0, 1, 2], 3)).toEqual([0, 1]);
    expect(normalizeDuo([7], 3)).toEqual([]);
    expect(normalizeDuo('nope', 3)).toEqual([]);
    expect(normalizeDuo([0, 1], 3)).toHaveLength(HUNT_DUO_SIZE);
  });

  it('stores duos only in the six fixed slots', () => {
    const save = saveWithResidents(4);
    expect(setHuntDuo(save, 0, [0, 1])).toBe(true);
    expect(setHuntDuo(save, 5, [2])).toBe(true);
    expect(save.huntDuos[0]).toEqual([0, 1]);
    expect(setHuntDuo(save, 6, [0])).toBe(false);
    expect(setHuntDuo(save, -1, [0])).toBe(false);
    expect(setHuntDuo(save, 3, [])).toBe(false);
    expect(save.huntDuos[3]).toEqual([]);
  });

  it('activates only armed slots', () => {
    const save = saveWithResidents(4);
    setHuntDuo(save, 2, [1, 0]);
    expect(activateHuntDuo(save, 2)).toBe(true);
    expect(save.activeDuoSlot).toBe(2);
    expect(activeDuo(save)).toEqual([1, 0]);
    expect(activateHuntDuo(save, 4)).toBe(false);
    expect(activateHuntDuo(save, 9)).toBe(false);
    expect(save.activeDuoSlot).toBe(2);
  });

  it('reads the active duo defensively', () => {
    const save = saveWithResidents(2);
    expect(activeDuo(save)).toEqual([]);
    save.activeDuoSlot = 4;
    save.huntDuos[4] = undefined as unknown as number[];
    expect(activeDuo(save)).toEqual([]);
  });

  it('round-trips through save migration', () => {
    const save = saveWithResidents(4);
    setHuntDuo(save, 1, [0, 3]);
    activateHuntDuo(save, 1);
    const migrated = migrate(JSON.parse(JSON.stringify(save)));
    expect(migrated.huntDuos).toHaveLength(HUNT_DUO_SLOTS);
    expect(migrated.huntDuos[1]).toEqual([0, 3]);
    expect(migrated.activeDuoSlot).toBe(1);
  });

  it('clamps a corrupted active slot', () => {
    const save = saveWithResidents(1);
    const raw = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    raw.activeDuoSlot = 42;
    expect(migrate(raw).activeDuoSlot).toBe(HUNT_DUO_SLOTS - 1);
    raw.activeDuoSlot = -3;
    expect(migrate(raw).activeDuoSlot).toBe(0);
  });
});

describe('hunt routes', () => {
  it('accepts only known habitat ids', () => {
    const save = createNewSave();
    expect(save.huntRoute).toBe('meadow');
    expect(setHuntRoute(save, 'pond')).toBe(true);
    expect(save.huntRoute).toBe('pond');
    expect(setHuntRoute(save, 'nowhere')).toBe(false);
    expect(setHuntRoute(save, 7)).toBe(false);
    expect(setHuntRoute(save, null)).toBe(false);
    expect(save.huntRoute).toBe('pond');
    expect(huntRoute(save)).toBe('pond');
  });

  it('falls back to the meadow for corrupted routes', () => {
    const save = createNewSave();
    save.huntRoute = 'bogus';
    expect(huntRoute(save)).toBe('meadow');
  });

  it('round-trips the route through migration', () => {
    const save = createNewSave();
    setHuntRoute(save, 'peak');
    const migrated = migrate(JSON.parse(JSON.stringify(save)));
    expect(migrated.huntRoute).toBe('peak');
    const broken = migrate({ ...JSON.parse(JSON.stringify(save)), huntRoute: 'narnia' });
    expect(broken.huntRoute).toBe('meadow');
  });
});
