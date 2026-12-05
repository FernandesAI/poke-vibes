import { berryById, PLOT_BERRY_CYCLE } from '../data/berries';
import { SPECIES_SEED } from '../data/pokedex';
import type { SaveData, SaveResident } from '../save/save';
import { MAX_LEVEL, expForLevel } from './exp';
import type { Rng } from './locomotion';
import { advanceHunt } from './hunts';

export const PLOT_COUNT = 4;
export const HUNGER_DECAY_PER_MINUTE = 0.05;
export const EAT_HUNGER_THRESHOLD = 60;
export const RESPAWN_MINUTES = 10;
export const MAX_STORED_EVENTS = 30;

export interface ForagePlot {
  slot: number;
  berry: string | null;
  progress: number;
  respawnMinutes: number;
}

export type SimEvent =
  | { type: 'harvest'; berry: string }
  | { type: 'eat'; residentIndex: number; berry: string }
  | { type: 'level-up'; residentIndex: number; level: number }
  | { type: 'evolution'; residentIndex: number; fromSpecies: number; toSpecies: number }
  | { type: 'hunt-capture'; habitatId: string; speciesId: number; shiny: boolean }
  | { type: 'hunt-defeat'; habitatId: string; speciesId: number }
  | { type: 'hunt-overwhelmed'; habitatId: string; speciesId: number }
  | { type: 'hunt-return'; habitatId: string; captures: number; defeats: number };

export function createForagePlots(): ForagePlot[] {
  return Array.from({ length: PLOT_COUNT }, (_, slot) => ({
    slot,
    berry: PLOT_BERRY_CYCLE[slot % PLOT_BERRY_CYCLE.length] as string,
    progress: 0,
    respawnMinutes: 0,
  }));
}

export function residentEats(save: SaveData, resident: SaveResident, index: number, events: SimEvent[]): void {
  const inventory = save.resources.berries;
  let best: { id: string; restore: number } | null = null;
  for (const [id, count] of Object.entries(inventory)) {
    if (count <= 0) continue;
    const seed = berryById(id);
    if (!seed) continue;
    if (!best || seed.hungerRestore > best.restore) {
      best = { id, restore: seed.hungerRestore };
    }
  }
  if (!best) return;
  const seed = berryById(best.id);
  if (!seed) return;
  const remaining = (inventory[best.id] ?? 0) - 1;
  if (remaining > 0) inventory[best.id] = remaining;
  else delete inventory[best.id];
  resident.hunger = Math.min(100, resident.hunger + seed.hungerRestore);
  resident.happiness = Math.min(255, resident.happiness + seed.happiness);
  resident.exp += seed.exp;
  events.push({ type: 'eat', residentIndex: index, berry: best.id });
}

export function levelUpAndEvolve(save: SaveData, resident: SaveResident, index: number, events: SimEvent[]): void {
  while (resident.level < MAX_LEVEL && resident.exp >= expForLevel(resident.level + 1)) {
    resident.level += 1;
    events.push({ type: 'level-up', residentIndex: index, level: resident.level });
    const evo = SPECIES_SEED[resident.speciesId]?.evolvesTo;
    if (evo && resident.level >= evo.level) {
      const from = resident.speciesId;
      resident.speciesId = evo.speciesId;
      resident.happiness = Math.min(255, resident.happiness + 10);
      save.dex.caught = Array.from(new Set([...save.dex.caught, evo.speciesId]));
      save.dex.seen = Array.from(new Set([...save.dex.seen, evo.speciesId]));
      events.push({ type: 'evolution', residentIndex: index, fromSpecies: from, toSpecies: evo.speciesId });
    }
  }
}

export function simulateMinutes(save: SaveData, minutes: number, rng: Rng = Math.random): SimEvent[] {
  if (minutes <= 0) return [];
  const events: SimEvent[] = [];
  const clamped = Math.min(minutes, 14 * 24 * 60);

  for (const plot of save.foragePlots) {
    for (let m = 0; m < clamped; m++) {
      if (!plot.berry) {
        if (plot.respawnMinutes > 0) {
          plot.respawnMinutes -= 1;
        } else {
          plot.berry = PLOT_BERRY_CYCLE[plot.slot % PLOT_BERRY_CYCLE.length] as string;
          plot.progress = 0;
        }
        continue;
      }
      plot.progress += 1;
      const growMinutes = berryById(plot.berry)?.growMinutes ?? 60;
      if (plot.progress >= growMinutes) {
        save.resources.berries[plot.berry] = (save.resources.berries[plot.berry] ?? 0) + 1;
        events.push({ type: 'harvest', berry: plot.berry });
        plot.berry = null;
        plot.progress = 0;
        plot.respawnMinutes = RESPAWN_MINUTES;
      }
    }
  }

  save.residents.forEach((resident, index) => {
    for (let m = 0; m < clamped; m++) {
      resident.hunger = Math.max(0, resident.hunger - HUNGER_DECAY_PER_MINUTE);
      if (resident.hunger < EAT_HUNGER_THRESHOLD) {
        residentEats(save, resident, index, events);
      }
      const trickle = resident.happiness / 50;
      resident.exp += trickle;
      levelUpAndEvolve(save, resident, index, events);
    }
  });

  advanceHunt(save, clamped, events, rng);

  return events.slice(0, MAX_STORED_EVENTS);
}
