import type { Rng, SceneZones } from './locomotion';

export const TRAP_FIRST_DELAY_MIN = 20;
export const TRAP_FIRST_DELAY_MAX = 40;
export const TRAP_DELAY_MIN = 45;
export const TRAP_DELAY_MAX = 100;
export const TRAP_STAY_MS = 75_000;
export const TRAP_PRESSURE_SHRINK = 0.45;
export const TRAP_PRESSURE_FULL_CAUGHT = 300;

export function trapPressure(caughtCount: number): number {
  return Math.min(1, caughtCount / TRAP_PRESSURE_FULL_CAUGHT);
}

export interface TrapSpeciesEntry {
  speciesId: number;
  weight: number;
}

export const TRAP_SPECIES: TrapSpeciesEntry[] = [
  { speciesId: 100, weight: 0.55 },
  { speciesId: 101, weight: 0.15 },
  { speciesId: 590, weight: 0.2 },
  { speciesId: 591, weight: 0.1 },
];

export function trapDelay(rng: Rng, first = false, pressure = 0): number {
  const min = first ? TRAP_FIRST_DELAY_MIN : TRAP_DELAY_MIN;
  const max = first ? TRAP_FIRST_DELAY_MAX : TRAP_DELAY_MAX;
  const scale = 1 - TRAP_PRESSURE_SHRINK * Math.min(1, Math.max(0, pressure));
  return (min + rng() * (max - min)) * scale;
}

export function pickTrapSpecies(rng: Rng): number {
  let roll = rng();
  for (const entry of TRAP_SPECIES) {
    if (roll < entry.weight) return entry.speciesId;
    roll -= entry.weight;
  }
  return 100;
}

export function trapSpot(zones: SceneZones, rng: Rng): { x: number; y: number } {
  const pad = 6;
  for (let i = 0; i < 8; i++) {
    const x = zones.minX + pad + rng() * (zones.maxX - zones.minX - pad * 2);
    const y = zones.groundMinY + rng() * (zones.groundMaxY - zones.groundMinY);
    const dx = (x - zones.pond.cx) / zones.pond.rx;
    const dy = (y - zones.pond.cy) / zones.pond.ry;
    if (Math.hypot(dx, dy) > 1.15) return { x, y };
  }
  return { x: zones.minX + 8, y: zones.groundMinY + 5 };
}
