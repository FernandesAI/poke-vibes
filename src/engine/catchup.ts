import type { SaveData } from '../save/save';
import { MAX_OFFLINE_DAYS } from '../save/save';

export interface OfflineSummary {
  awayMinutes: number;
  creditedMinutes: number;
  idleMinutesGained: number;
  pokeDollarsGained: number;
}

export const COINS_PER_RESIDENT_PER_HOUR = 2;
export const BASE_COINS_PER_HOUR = 1;
const MINUTES_PER_HOUR = 60;

export function computeOfflineSummary(save: SaveData, now: number): OfflineSummary {
  const awayMs = Math.max(0, now - save.lastSeenAt);
  const awayMinutes = Math.floor(awayMs / 60_000);
  const maxMinutes = MAX_OFFLINE_DAYS * 24 * MINUTES_PER_HOUR;
  const creditedMinutes = Math.min(awayMinutes, maxMinutes);
  const hours = creditedMinutes / MINUTES_PER_HOUR;
  const residents = save.residents.length;
  const pokeDollarsGained = Math.floor(
    hours * (BASE_COINS_PER_HOUR + residents * COINS_PER_RESIDENT_PER_HOUR),
  );
  return {
    awayMinutes,
    creditedMinutes,
    idleMinutesGained: creditedMinutes,
    pokeDollarsGained,
  };
}

export function applyOfflineProgress(
  save: SaveData,
  now: number,
): { save: SaveData; summary: OfflineSummary } {
  const summary = computeOfflineSummary(save, now);
  save.lastSeenAt = now;
  save.progress.idleMinutes += summary.idleMinutesGained;
  save.resources.pokeDollars += summary.pokeDollarsGained;
  save.updatedAt = now;
  return { save, summary };
}
