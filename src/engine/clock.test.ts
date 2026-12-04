import { describe, expect, it } from 'vitest';
import { GameClock } from './clock';
import type { SaveData } from '../save/save';

function fakeSave(): SaveData {
  return {
    lastSeenAt: 0,
    progress: { idleMinutes: 0 },
    resources: { pokeBalls: 0, greatBalls: 0, ultraBalls: 0, pokeDollars: 0 },
  } as unknown as SaveData;
}

describe('GameClock', () => {
  it('runs catch-up on start and reports the offline summary', async () => {
    const save = fakeSave();
    const summaries: number[] = [];
    let ticks = 0;
    const clock = new GameClock({
      getSave: () => save,
      onSimMinutes: () => {},
      onTick: () => {
        ticks += 1;
      },
      persist: async () => {},
      onOfflineSummary: (s) => summaries.push(s.awayMinutes),
      catchUp: async ({ save: s }) => ({
        save: s,
        summary: {
          awayMinutes: 5,
          creditedMinutes: 5,
          idleMinutesGained: 5,
          pokeDollarsGained: 1,
          berriesHarvested: 0,
          levelsGained: 0,
          evolutions: [],
          events: [],
        },
      }),
    });
    await clock.start(save);
    clock.stop();
    expect(summaries).toEqual([5]);
    expect(ticks).toBe(1);
  });

  it('does not report a summary when the player was not away', async () => {
    const save = fakeSave();
    const summaries: unknown[] = [];
    const clock = new GameClock({
      getSave: () => save,
      onSimMinutes: () => {},
      onTick: () => {},
      persist: async () => {},
      onOfflineSummary: (s) => summaries.push(s),
      catchUp: async ({ save: s }) => ({
        save: s,
        summary: {
          awayMinutes: 0,
          creditedMinutes: 0,
          idleMinutesGained: 0,
          pokeDollarsGained: 0,
          berriesHarvested: 0,
          levelsGained: 0,
          evolutions: [],
          events: [],
        },
      }),
    });
    await clock.start(save);
    clock.stop();
    expect(summaries).toEqual([]);
  });
});
