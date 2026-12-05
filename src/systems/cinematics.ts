export const INTRO_DURATION_MS = 2400;
export const IMPACT_LIFETIME_MS = 900;

export interface IntroTimeline {
  wildAppearMs: number;
  ballThrowMs: number;
  flashMs: number;
  allyAppearMs: number;
  platesMs: number;
  readyMs: number;
}

export function introTimeline(): IntroTimeline {
  return {
    wildAppearMs: 300,
    ballThrowMs: 900,
    flashMs: 1500,
    allyAppearMs: 1700,
    platesMs: 1750,
    readyMs: INTRO_DURATION_MS,
  };
}

export interface SkyPalette {
  label: 'night' | 'dawn' | 'day' | 'dusk';
  sky: string;
  horizon: string;
  ground: string;
  groundDeep: string;
}

const SKY_PALETTES: Record<SkyPalette['label'], Omit<SkyPalette, 'label'>> = {
  night: { sky: '#1c2748', horizon: '#2c3a66', ground: '#3f5a4a', groundDeep: '#2c4038' },
  dawn: { sky: '#8ea6d8', horizon: '#ffd9a0', ground: '#a8c98f', groundDeep: '#6f9a63' },
  day: { sky: '#9ed8f0', horizon: '#c3e5f7', ground: '#a7d7a0', groundDeep: '#7fb069' },
  dusk: { sky: '#6f6aa8', horizon: '#f4a26b', ground: '#97b57f', groundDeep: '#5f7d54' },
};

export function skyPalette(hour: number): SkyPalette {
  const label: SkyPalette['label'] = hour < 5 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : hour < 20 ? 'dusk' : 'night';
  return { label, ...SKY_PALETTES[label] };
}

export function skyGradient(palette: SkyPalette): string {
  return `linear-gradient(180deg, ${palette.sky} 0%, ${palette.horizon} 40%, ${palette.ground} 40%, ${palette.groundDeep} 100%)`;
}

export interface ImpactEffect {
  kind: 'hit' | 'crit';
  magnitude: number;
  damage: number;
}

export function impactEffect(prevHp: number, nextHp: number, crit: boolean): ImpactEffect | null {
  if (nextHp >= prevHp) return null;
  const damage = prevHp - nextHp;
  const ratio = damage / Math.max(1, prevHp);
  return { kind: crit ? 'crit' : 'hit', magnitude: crit ? 1 : Math.min(1, 0.4 + ratio), damage };
}

export const TYPE_COLORS: Record<string, string> = {
  normal: '#c8c8b8',
  fire: '#ff9d55',
  water: '#5aa7e8',
  grass: '#7fd069',
  electric: '#f7d94c',
  poison: '#b567e0',
  flying: '#9fb8f0',
  fighting: '#e05a4e',
  ground: '#d8b06a',
  ice: '#9adfe8',
  psychic: '#f97fb0',
  bug: '#a8c83c',
  rock: '#c0a868',
  ghost: '#9070c8',
  dragon: '#7a5ff0',
  dark: '#6b5b78',
  steel: '#b8c8d8',
  fairy: '#f0a8d8',
};

export function typeColor(type: string): string {
  return TYPE_COLORS[type] ?? '#f4f6fb';
}

export function shakeClass(magnitude: number, crit: boolean): 'shake-hard' | 'shake-soft' | null {
  if (crit || magnitude >= 0.6) return 'shake-hard';
  if (magnitude >= 0.2) return 'shake-soft';
  return null;
}

export const PROJECTILE_DURATION_MS = 420;
export const LUNGE_DURATION_MS = 320;
export const RECOIL_DURATION_MS = 380;

export function lungeClass(by: 'player' | 'wild'): 'lunge-ally' | 'lunge-foe' {
  return by === 'player' ? 'lunge-ally' : 'lunge-foe';
}

export function recoilClass(magnitude: number, crit: boolean): 'recoil-hard' | 'recoil-soft' | null {
  if (crit || magnitude >= 0.6) return 'recoil-hard';
  if (magnitude >= 0.2) return 'recoil-soft';
  return null;
}

export type ProjectileShape = 'flame' | 'jet' | 'leaf' | 'bolt' | 'blob' | 'gust' | 'shard' | 'ring' | 'wisp' | 'flash';

export interface ProjectileFx {
  shape: ProjectileShape;
  color: string;
  trail: boolean;
}

const PROJECTILE_SHAPES: Record<string, ProjectileShape> = {
  fire: 'flame',
  water: 'jet',
  grass: 'leaf',
  electric: 'bolt',
  poison: 'blob',
  flying: 'gust',
  ice: 'shard',
  psychic: 'ring',
  bug: 'leaf',
  rock: 'shard',
  ghost: 'wisp',
  dragon: 'blob',
  ground: 'shard',
  dark: 'wisp',
  steel: 'shard',
  fairy: 'gust',
  normal: 'flash',
  fighting: 'flash',
};

export function projectileFx(moveType: string): ProjectileFx {
  const shape = PROJECTILE_SHAPES[moveType] ?? 'flash';
  return { shape, color: typeColor(moveType), trail: shape !== 'flash' };
}
