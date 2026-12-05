import type { Rng } from './locomotion';

export const DEFAULT_SHINY_RATE = 0.01;

let shinyRate = DEFAULT_SHINY_RATE;

export function setShinyRate(rate: number): void {
  shinyRate = Math.min(1, Math.max(0, rate));
}

export function getShinyRate(): number {
  return shinyRate;
}

let shinyQueued = false;

export function queueShinyOnce(): void {
  shinyQueued = true;
}

export function isShinyQueued(): boolean {
  return shinyQueued;
}

export function clearQueuedShiny(): void {
  shinyQueued = false;
}

export function rollShiny(rng: Rng): boolean {
  if (shinyQueued) {
    shinyQueued = false;
    return true;
  }
  return rng() < shinyRate;
}
