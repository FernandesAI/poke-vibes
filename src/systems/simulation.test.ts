import { describe, expect, it } from 'vitest';
import { createForagePlots, simulateMinutes } from './simulation';
import { SPECIES_SEED } from '../data/pokedex';
import { createNewSave, type SaveData } from '../save/save';

function saveWithResident(speciesId = 4, overrides: Partial<SaveData['residents'][number]> = {}): SaveData {
  const save = createNewSave();
  save.trainer.starterSpeciesId = speciesId;
  save.foragePlots = createForagePlots();
  save.residents.push({
    speciesId,
    nickname: null,
    level: 5,
    exp: 125,
    hunger: 80,
    happiness: SPECIES_SEED[speciesId]?.baseHappiness ?? 70,
    shiny: false,
    joinedAt: 0,
    lastPetAt: 0,
    ...overrides,
  });
  return save;
}

describe('simulateMinutes', () => {
  it('harvests berries from growing plots', () => {
    const save = saveWithResident();
    const events = simulateMinutes(save, 60);
    const harvests = events.filter((e) => e.type === 'harvest');
    expect(harvests.length).toBeGreaterThanOrEqual(3);
    expect((save.resources.berries['cheri'] ?? 0) + (save.resources.berries['oran'] ?? 0)).toBeGreaterThan(0);
  });

  it('replants empty plots after respawn delay', () => {
    const save = saveWithResident();
    save.foragePlots = save.foragePlots.map((p) => ({ ...p, berry: null, progress: 0, respawnMinutes: 1 }));
    simulateMinutes(save, 5);
    expect(save.foragePlots.every((p) => p.berry !== null)).toBe(true);
  });

  it('decays hunger and auto-feeds from the bag', () => {
    const save = saveWithResident();
    save.resources.berries['oran'] = 3;
    save.residents[0]!.hunger = 10;
    const events = simulateMinutes(save, 5);
    const eats = events.filter((e) => e.type === 'eat');
    expect(eats.length).toBeGreaterThanOrEqual(1);
    expect(save.residents[0]!.hunger).toBeGreaterThan(10);
    expect(save.resources.berries['oran']).toBeLessThan(3);
  });

  it('levels up from exp trickle and berry exp', () => {
    const save = saveWithResident(4, { exp: 4912, happiness: 200, hunger: 100 });
    simulateMinutes(save, 2);
    expect(save.residents[0]!.level).toBeGreaterThanOrEqual(16);
  });

  it('triggers evolution at the level gate and records dex', () => {
    const save = saveWithResident(4, { exp: 4096, level: 15, happiness: 100, hunger: 100 });
    const events = simulateMinutes(save, 3);
    const evolutions = events.filter((e) => e.type === 'evolution');
    expect(evolutions.length).toBeGreaterThanOrEqual(1);
    expect(save.residents[0]!.speciesId).toBe(5);
    expect(save.dex.caught).toContain(5);
  });

  it('handles a 14-day offline catch-up without exploding', () => {
    const save = saveWithResident();
    const events = simulateMinutes(save, 14 * 24 * 60);
    expect(save.residents[0]!.level).toBeGreaterThan(5);
    expect(events.length).toBeLessThanOrEqual(30);
  });

  it('returns no events for zero minutes', () => {
    const save = saveWithResident();
    expect(simulateMinutes(save, 0)).toEqual([]);
  });
});
