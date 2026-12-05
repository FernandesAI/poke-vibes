import type { Rng, SceneZones } from './locomotion';

export const TRAP_FIRST_DELAY_MIN = 20;
export const TRAP_FIRST_DELAY_MAX = 40;
export const TRAP_DELAY_MIN = 45;
export const TRAP_DELAY_MAX = 100;
export const TRAP_STAY_MS = 75_000;
export const TRAP_ELECTRODE_CHANCE = 0.25;

export function trapDelay(rng: Rng, first = false): number {
  const min = first ? TRAP_FIRST_DELAY_MIN : TRAP_DELAY_MIN;
  const max = first ? TRAP_FIRST_DELAY_MAX : TRAP_DELAY_MAX;
  return min + rng() * (max - min);
}

export function pickTrapSpecies(rng: Rng): number {
  return rng() < TRAP_ELECTRODE_CHANCE ? 101 : 100;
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
