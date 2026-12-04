import { describe, expect, it } from 'vitest';
import { mulberry32 } from './locomotion';
import { ballClickPayout, BALL_LUCKY_CHANCE, canBuyBall } from './balls';

describe('ballClickPayout', () => {
  it('gives one ball on a normal gather', () => {
    expect(ballClickPayout(() => 0.5)).toEqual({ gain: 1, lucky: false });
  });

  it('gives a lucky bonus ball 8% of the time', () => {
    expect(ballClickPayout(() => BALL_LUCKY_CHANCE - 0.001)).toEqual({ gain: 2, lucky: true });
    expect(ballClickPayout(() => BALL_LUCKY_CHANCE)).toEqual({ gain: 1, lucky: false });
  });

  it('keeps the lucky rate near 8% over long runs', () => {
    const rng = mulberry32(123);
    let lucky = 0;
    let totalGain = 0;
    for (let i = 0; i < 10000; i++) {
      const payout = ballClickPayout(rng);
      if (payout.lucky) lucky++;
      totalGain += payout.gain;
    }
    expect(lucky).toBeGreaterThan(700);
    expect(lucky).toBeLessThan(900);
    expect(totalGain).toBeGreaterThan(10500);
    expect(totalGain).toBeLessThan(11200);
  });
});

describe('canBuyBall', () => {
  it('is affordable at the cost and above', () => {
    expect(canBuyBall(200)).toBe(true);
    expect(canBuyBall(1000)).toBe(true);
  });

  it('is unaffordable below the cost', () => {
    expect(canBuyBall(199)).toBe(false);
    expect(canBuyBall(0)).toBe(false);
  });
});
