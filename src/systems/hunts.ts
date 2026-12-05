import { CATCH_BASE } from './battle';
import { SPECIES_SEED } from '../data/pokedex';
import { expForLevel } from './exp';
import { habitatById, pickEncounter } from './habitats';
import type { Rng } from './locomotion';
import type { SaveActiveHunt, SaveData, SaveResident, SaveHuntEncounter } from '../save/save';
import { HUNT_SQUAD_SIZE, HUNT_SQUAD_SLOTS } from '../save/save';
import type { SimEvent } from './simulation';

export const MAX_SQUAD_SIZE = HUNT_SQUAD_SIZE;
export const SQUAD_SLOTS = HUNT_SQUAD_SLOTS;
export const HUNT_MINUTES = 12;
export const ENCOUNTER_GAP_MIN = 2;
export const ENCOUNTER_GAP_MAX = 4;
export const SHINY_WARINESS = 0.65;
export const ASSIST_BONUS = 0.12;
export const ASSIST_LEVEL_WINDOW = 3;
export const WIN_CHANCE_BASE = 0.55;
export const WIN_CHANCE_PER_LEVEL = 0.05;
export const WIN_CHANCE_FLOOR = 0.15;
export const WIN_CHANCE_CEIL = 0.95;
export const EXP_PER_WIN = 12;

export function captureChance(shiny: boolean): number {
  return Math.min(0.95, CATCH_BASE * (shiny ? SHINY_WARINESS : 1));
}

export function squadWinChance(lead: SaveResident | null, assist: SaveResident | null, wildLevel: number): number {
  const leadLevel = lead?.level ?? 1;
  const assistBonus = assist && assist.level >= wildLevel - ASSIST_LEVEL_WINDOW ? ASSIST_BONUS : 0;
  const chance = WIN_CHANCE_BASE + (leadLevel - wildLevel) * WIN_CHANCE_PER_LEVEL + assistBonus;
  return Math.min(WIN_CHANCE_CEIL, Math.max(WIN_CHANCE_FLOOR, chance));
}

export function normalizeSquad(members: unknown, residentCount: number): number[] {
  if (!Array.isArray(members)) return [];
  const out: number[] = [];
  for (const entry of members) {
    if (typeof entry !== 'number' || !Number.isInteger(entry)) continue;
    if (entry < 0 || entry >= residentCount) continue;
    if (out.includes(entry)) continue;
    out.push(entry);
    if (out.length >= MAX_SQUAD_SIZE) break;
  }
  return out;
}

export function setHuntSquad(save: SaveData, slot: number, members: number[]): boolean {
  if (slot < 0 || slot >= SQUAD_SLOTS) return false;
  const squad = normalizeSquad(members, save.residents.length);
  if (squad.length === 0) return false;
  save.huntSquads[slot] = squad;
  return true;
}

export function startHunt(save: SaveData, habitatId: string, squad: number[], now: number, rng: Rng): boolean {
  if (save.activeHunt) return false;
  const habitat = habitatById(habitatId);
  if (!habitat) return false;
  const members = normalizeSquad(squad, save.residents.length);
  if (members.length === 0) return false;
  const lead = save.residents[members[0] as number];
  if (!lead) return false;
  const gap = ENCOUNTER_GAP_MIN + rng() * (ENCOUNTER_GAP_MAX - ENCOUNTER_GAP_MIN);
  const hunt: SaveActiveHunt = {
    habitatId,
    squad: members,
    startedAt: now,
    minutesLeft: HUNT_MINUTES,
    encounterIn: Math.max(1, Math.round(gap)),
    log: [],
  };
  save.activeHunt = hunt;
  return true;
}

export function recallHunt(save: SaveData): boolean {
  if (!save.activeHunt) return false;
  save.activeHunt = null;
  return true;
}

function grantExp(resident: SaveResident, amount: number): void {
  resident.exp += amount;
}

function addCapturedResident(save: SaveData, speciesId: number, level: number, shiny: boolean): void {
  const seed = SPECIES_SEED[speciesId];
  save.residents.push({
    speciesId,
    nickname: null,
    level,
    exp: expForLevel(level),
    hunger: 80,
    happiness: seed?.baseHappiness ?? 70,
    shiny,
    joinedAt: Date.now(),
    lastPetAt: 0,
  });
  save.dex.seen = Array.from(new Set([...save.dex.seen, speciesId]));
  save.dex.caught = Array.from(new Set([...save.dex.caught, speciesId]));
  if (shiny) {
    save.dex.shiny = Array.from(new Set([...save.dex.shiny, speciesId]));
  }
}

function resolveEncounter(save: SaveData, hunt: SaveActiveHunt, events: SimEvent[], rng: Rng): void {
  const habitat = habitatById(hunt.habitatId);
  if (!habitat) return;
  const lead = save.residents[hunt.squad[0] as number] ?? null;
  const assist = hunt.squad.length > 1 ? save.residents[hunt.squad[1] as number] ?? null : null;
  if (!lead) {
    save.activeHunt = null;
    return;
  }
  const wild = pickEncounter(habitat, rng);
  const record: SaveHuntEncounter = { speciesId: wild.speciesId, level: wild.level, shiny: wild.shiny, result: 'overwhelmed' };
  if (rng() < squadWinChance(lead, assist, wild.level)) {
    const exp = EXP_PER_WIN + wild.level * 4;
    grantExp(lead, exp);
    if (assist) grantExp(assist, exp);
    lead.happiness = Math.min(255, lead.happiness + 2);
    if (save.resources.pokeBalls > 0 && rng() < captureChance(wild.shiny)) {
      save.resources.pokeBalls -= 1;
      record.result = 'captured';
      addCapturedResident(save, wild.speciesId, wild.level, wild.shiny);
      events.push({ type: 'hunt-capture', habitatId: hunt.habitatId, speciesId: wild.speciesId, shiny: wild.shiny });
    } else {
      record.result = 'defeated';
      events.push({ type: 'hunt-defeat', habitatId: hunt.habitatId, speciesId: wild.speciesId });
    }
  } else {
    const exp = 4 + wild.level * 2;
    grantExp(lead, exp);
    if (assist) grantExp(assist, exp);
    events.push({ type: 'hunt-overwhelmed', habitatId: hunt.habitatId, speciesId: wild.speciesId });
  }
  hunt.log = [...hunt.log, record].slice(-12);
}

export function advanceHunt(save: SaveData, minutes: number, events: SimEvent[], rng: Rng = Math.random): void {
  const hunt = save.activeHunt;
  if (!hunt || minutes <= 0) return;
  for (let m = 0; m < minutes; m++) {
    if (!save.activeHunt) return;
    hunt.encounterIn -= 1;
    if (hunt.encounterIn <= 0) {
      resolveEncounter(save, hunt, events, rng);
      if (!save.activeHunt) return;
      const gap = ENCOUNTER_GAP_MIN + rng() * (ENCOUNTER_GAP_MAX - ENCOUNTER_GAP_MIN);
      hunt.encounterIn = Math.max(1, Math.round(gap));
    }
    hunt.minutesLeft -= 1;
    if (hunt.minutesLeft <= 0) {
      const captures = hunt.log.filter((e) => e.result === 'captured').length;
      const defeats = hunt.log.filter((e) => e.result === 'defeated').length;
      events.push({ type: 'hunt-return', habitatId: hunt.habitatId, captures, defeats });
      save.activeHunt = null;
      return;
    }
  }
}
