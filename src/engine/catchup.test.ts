import { describe, expect, it } from 'vitest';
import { applyOfflineProgress, computeOfflineSummary } from './catchup';
import { createNewSave, type SaveData } from '../save/save';

function saveWith(options: { lastSeenAt: number; residents?: number }): SaveData {
  const save = createNewSave(options.lastSeenAt);
  save.lastSeenAt = options.lastSeenAt;
  for (let i = 0; i < (options.residents ?? 0); i++) {
    save.residents.push({
      speciesId: i + 1,
      nickname: null,
      level: 5,
      exp: 0,
      hunger: 80,
      happiness: 70,
      shiny: false,
      joinedAt: options.lastSeenAt,
      lastPetAt: 0,
    });
  }
  return save;
}

describe('computeOfflineSummary', () => {
  it('credits zero when the player was never away', () => {
    const now = 1_000_000;
    const summary = computeOfflineSummary(saveWith({ lastSeenAt: now }), now);
    expect(summary.awayMinutes).toBe(0);
    expect(summary.pokeDollarsGained).toBe(0);
  });

  it('converts away time into idle minutes and coins', () => {
    const lastSeen = 0;
    const now = 3 * 60 * 60_000;
    const save = saveWith({ lastSeenAt: lastSeen, residents: 2 });
    const summary = computeOfflineSummary(save, now);
    expect(summary.awayMinutes).toBe(180);
    expect(summary.idleMinutesGained).toBe(180);
    expect(summary.pokeDollarsGained).toBe(Math.floor(3 * (1 + 2 * 2)));
  });

  it('caps credited progress at 14 days', () => {
    const lastSeen = 0;
    const now = 30 * 24 * 60 * 60_000;
    const save = saveWith({ lastSeenAt: lastSeen });
    const summary = computeOfflineSummary(save, now);
    expect(summary.awayMinutes).toBe(30 * 24 * 60);
    expect(summary.creditedMinutes).toBe(14 * 24 * 60);
  });

  it('never credits negative time from clock skew', () => {
    const now = 1_000;
    const save = saveWith({ lastSeenAt: now + 60_000 });
    const summary = computeOfflineSummary(save, now);
    expect(summary.awayMinutes).toBe(0);
    expect(summary.creditedMinutes).toBe(0);
  });
});

describe('applyOfflineProgress', () => {
  it('mutates the save and moves lastSeenAt forward', () => {
    const now = 2 * 60 * 60_000;
    const save = saveWith({ lastSeenAt: 0, residents: 1 });
    const { save: updated, summary } = applyOfflineProgress(save, now);
    expect(updated.progress.idleMinutes).toBe(120);
    expect(updated.lastSeenAt).toBe(now);
    expect(updated.resources.pokeDollars).toBe(500 + summary.pokeDollarsGained);
  });
});
