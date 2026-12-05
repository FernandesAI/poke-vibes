import { describe, expect, it } from 'vitest';
import type { ForagePlot } from './simulation';
import { etaLabel, plotMinutesRemaining } from './plots';

function plot(overrides: Partial<ForagePlot>): ForagePlot {
  return { slot: 0, berry: 'oran', progress: 0, respawnMinutes: 0, ...overrides };
}

describe('plotMinutesRemaining', () => {
  it('returns grow time minus progress for a growing plot', () => {
    expect(plotMinutesRemaining(plot({ berry: 'oran', progress: 10 }))).toBe(30);
  });

  it('clamps at zero when the plot is past its grow time', () => {
    expect(plotMinutesRemaining(plot({ berry: 'cheri', progress: 25 }))).toBe(0);
  });

  it('defaults to 60 grow minutes for an unknown berry', () => {
    expect(plotMinutesRemaining(plot({ berry: 'mystery', progress: 5 }))).toBe(55);
  });

  it('returns respawn minutes for an empty plot', () => {
    expect(plotMinutesRemaining(plot({ berry: null, respawnMinutes: 7 }))).toBe(7);
  });

  it('returns null for an empty plot not waiting on respawn', () => {
    expect(plotMinutesRemaining(plot({ berry: null, respawnMinutes: 0 }))).toBeNull();
  });
});

describe('etaLabel', () => {
  it('formats minutes under an hour', () => {
    expect(etaLabel(45)).toBe('45m');
  });

  it('formats whole hours', () => {
    expect(etaLabel(120)).toBe('2h');
  });

  it('formats mixed hours and minutes', () => {
    expect(etaLabel(125)).toBe('2h 5m');
  });
});
