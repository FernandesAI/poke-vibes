import { describe, expect, it } from 'vitest';
import { updateSpriteView, VIEW_DOMINANCE, VIEW_LATCH_S, type SpriteView } from './facing';

const SUSTAIN = VIEW_LATCH_S + 0.01;

describe('sprite view selector', () => {
  it('stays front while walking sideways', () => {
    expect(updateSpriteView('front', 1, 0, 0, 1).view).toBe('front');
    expect(updateSpriteView('front', -1, 0, 0, 1).view).toBe('front');
  });

  it('switches to back after sustained upward movement', () => {
    const building = updateSpriteView('front', 0, -1, 0, VIEW_LATCH_S - 0.01);
    expect(building.view).toBe('front');
    expect(building.acc).toBe(VIEW_LATCH_S - 0.01);
    const switched = updateSpriteView('front', 0, -1, 0, SUSTAIN);
    expect(switched.view).toBe('back');
  });

  it('returns to front after sustained downward movement', () => {
    expect(updateSpriteView('back', 0, 1, 0, SUSTAIN).view).toBe('front');
  });

  it('keeps the current view when vertical movement is not dominant', () => {
    const ratio = 0.4;
    const vy = ratio * Math.hypot(1, ratio);
    expect(Math.abs(vy) / Math.hypot(1, vy)).toBeLessThan(VIEW_DOMINANCE);
    expect(updateSpriteView('back', 1, vy, SUSTAIN, 1).view).toBe('back');
    expect(updateSpriteView('front', 1, -vy, SUSTAIN, 1).view).toBe('front');
  });

  it('ignores brief vertical flickers', () => {
    let state: { view: SpriteView; acc: number } = { view: 'front', acc: 0 };
    for (let i = 0; i < 10; i++) {
      state = updateSpriteView(state.view, 0, -1, state.acc, 0.02);
      state = updateSpriteView(state.view, 1, 0, state.acc, 0.02);
    }
    expect(state.view).toBe('front');
  });

  it('resets the latch when the agent stops', () => {
    const building = updateSpriteView('front', 0, -1, 0, VIEW_LATCH_S - 0.01);
    const stopped = updateSpriteView(building.view, 0, 0, building.acc, 0.02);
    expect(stopped.acc).toBe(0);
    expect(stopped.view).toBe('front');
  });

  it('keeps the current view while idle', () => {
    expect(updateSpriteView('back', 0, 0, 0, 1).view).toBe('back');
  });
});
