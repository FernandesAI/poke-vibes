import type { SaveData } from '../save/save';
import { HUNT_DUO_SLOTS, HUNT_DUO_SIZE } from '../save/save';
import { HABITATS } from './habitats';

export { HUNT_DUO_SLOTS, HUNT_DUO_SIZE };

export function normalizeDuo(members: unknown, residentCount: number): number[] {
  if (!Array.isArray(members)) return [];
  const out: number[] = [];
  for (const entry of members) {
    if (typeof entry !== 'number' || !Number.isInteger(entry)) continue;
    if (entry < 0 || entry >= residentCount) continue;
    if (out.includes(entry)) continue;
    out.push(entry);
    if (out.length >= HUNT_DUO_SIZE) break;
  }
  return out;
}

export function setHuntDuo(save: SaveData, slot: number, members: number[]): boolean {
  if (slot < 0 || slot >= HUNT_DUO_SLOTS) return false;
  const duo = normalizeDuo(members, save.residents.length);
  if (duo.length === 0) return false;
  save.huntDuos[slot] = duo;
  return true;
}

export function activateHuntDuo(save: SaveData, slot: number): boolean {
  if (slot < 0 || slot >= HUNT_DUO_SLOTS) return false;
  if ((save.huntDuos[slot]?.length ?? 0) === 0) return false;
  save.activeDuoSlot = slot;
  return true;
}

export function activeDuo(save: SaveData): number[] {
  const duo = save.huntDuos[save.activeDuoSlot];
  return Array.isArray(duo) ? duo : [];
}

export function setHuntRoute(save: SaveData, routeId: unknown): boolean {
  if (typeof routeId !== 'string') return false;
  if (!HABITATS.some((h) => h.id === routeId)) return false;
  save.huntRoute = routeId;
  return true;
}

export function huntRoute(save: SaveData): string {
  return HABITATS.some((h) => h.id === save.huntRoute) ? save.huntRoute : 'meadow';
}
