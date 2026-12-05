import { describe, expect, it } from 'vitest';
import {
  LOOK_EXTRA_MAX,
  movementPersonality,
  NAP_BIAS_MAX,
  NAP_BIAS_MIN,
  STRIDE_SCALE_MAX,
  SIT_BIAS_MAX,
  SIT_BIAS_MIN,
  STRIDE_SCALE_MIN,
  TEMPO_MAX,
  TEMPO_MIN,
} from './personality';

describe('movementPersonality', () => {
  it('is deterministic for the same species', () => {
    expect(movementPersonality(25)).toEqual(movementPersonality(25));
    expect(movementPersonality(6)).toEqual(movementPersonality(6));
  });

  it('keeps every trait inside its range', () => {
    for (const id of [1, 25, 150, 1010]) {
      const p = movementPersonality(id);
      expect(p.tempo).toBeGreaterThanOrEqual(TEMPO_MIN);
      expect(p.tempo).toBeLessThanOrEqual(TEMPO_MAX);
      expect(p.strideScale).toBeGreaterThanOrEqual(STRIDE_SCALE_MIN);
      expect(p.strideScale).toBeLessThanOrEqual(STRIDE_SCALE_MAX);
      expect(p.napBias).toBeGreaterThanOrEqual(NAP_BIAS_MIN);
      expect(p.napBias).toBeLessThanOrEqual(NAP_BIAS_MAX);
      expect(p.lookExtra).toBeGreaterThanOrEqual(0);
      expect(p.lookExtra).toBeLessThanOrEqual(LOOK_EXTRA_MAX);
      expect(p.sitBias).toBeGreaterThanOrEqual(SIT_BIAS_MIN);
      expect(p.sitBias).toBeLessThanOrEqual(SIT_BIAS_MAX);
    }
  });

  it('gives different species different cadences', () => {
    const ids = [1, 4, 7, 25, 133, 448, 887, 1010];
    const tempos = new Set(ids.map((id) => movementPersonality(id).tempo.toFixed(3)));
    expect(tempos.size).toBeGreaterThan(ids.length / 2);
  });
});
