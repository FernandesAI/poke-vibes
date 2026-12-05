import { mulberry32 } from './locomotion';

export interface MovementPersonality {
  tempo: number;
  strideScale: number;
  napBias: number;
  lookExtra: number;
  sitBias: number;
}

export const TEMPO_MIN = 0.85;
export const TEMPO_MAX = 1.15;
export const STRIDE_SCALE_MIN = 0.9;
export const STRIDE_SCALE_MAX = 1.15;
export const NAP_BIAS_MIN = 0.6;
export const NAP_BIAS_MAX = 1.4;
export const LOOK_EXTRA_MAX = 0.3;
export const SIT_BIAS_MIN = 0.2;
export const SIT_BIAS_MAX = 0.8;

export function movementPersonality(speciesId: number): MovementPersonality {
  const rng = mulberry32((speciesId * 2654435761) >>> 0);
  return {
    tempo: TEMPO_MIN + rng() * (TEMPO_MAX - TEMPO_MIN),
    strideScale: STRIDE_SCALE_MIN + rng() * (STRIDE_SCALE_MAX - STRIDE_SCALE_MIN),
    napBias: NAP_BIAS_MIN + rng() * (NAP_BIAS_MAX - NAP_BIAS_MIN),
    lookExtra: rng() * LOOK_EXTRA_MAX,
    sitBias: SIT_BIAS_MIN + rng() * (SIT_BIAS_MAX - SIT_BIAS_MIN),
  };
}
