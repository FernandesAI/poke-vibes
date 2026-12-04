import { describe, expect, it } from 'vitest';
import { DEFAULT_SHINY_RATE, getShinyRate, rollShiny, setShinyRate } from './shiny';

describe('shiny rate', () => {
  it('defaults to 1%', () => {
    setShinyRate(DEFAULT_SHINY_RATE);
    expect(getShinyRate()).toBe(0.01);
  });

  it('clamps to 0..1', () => {
    setShinyRate(-0.5);
    expect(getShinyRate()).toBe(0);
    setShinyRate(1.5);
    expect(getShinyRate()).toBe(1);
    setShinyRate(0.5);
    expect(getShinyRate()).toBe(0.5);
  });

  it('rolls against the current rate', () => {
    setShinyRate(1);
    expect(rollShiny(() => 0.999)).toBe(true);
    setShinyRate(0);
    expect(rollShiny(() => 0)).toBe(false);
    setShinyRate(0.5);
    expect(rollShiny(() => 0.4)).toBe(true);
    expect(rollShiny(() => 0.6)).toBe(false);
  });
});
