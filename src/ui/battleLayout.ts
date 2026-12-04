import { battleSpriteScale } from '../data/pokedex';

export const STAGE_HEIGHT = 280;
export const FOE_FEET = 172;
const ALLY_FEET = 272;
const FOE_MARGIN = 12;
const ALLY_MARGIN = 16;
const INFO_MARGIN = 12;
const GAP = 12;
const INFO_MIN_WIDTH = 116;
const INFO_MAX_WIDTH = 170;
export const INFO_HEIGHT = 84;
const ALLY_MAX_SIZE = ALLY_FEET - INFO_MARGIN - INFO_HEIGHT - GAP;
const FOE_BASE = 120;
const ALLY_BASE = 136;

export interface BattlePlacement {
  size: number;
  scale: number;
  infoWidth: number;
  sprite: { top: number; left: number };
}

export function battleInfoWidth(stageWidth: number): number {
  return Math.min(Math.max(Math.round(stageWidth * 0.42), INFO_MIN_WIDTH), INFO_MAX_WIDTH);
}

function allyInfoLeft(stageWidth: number, infoWidth: number): number {
  return stageWidth - INFO_MARGIN - infoWidth;
}

export function battlePlacement(stageWidth: number, speciesId: number, ally: boolean): BattlePlacement {
  const base = ally ? ALLY_BASE : FOE_BASE;
  const natural = Math.round(base * battleSpriteScale(speciesId));
  const infoWidth = battleInfoWidth(stageWidth);
  const size = ally
    ? Math.min(natural, ALLY_MAX_SIZE, allyInfoLeft(stageWidth, infoWidth) - GAP - ALLY_MARGIN)
    : Math.min(natural, stageWidth - FOE_MARGIN - infoWidth - GAP - FOE_MARGIN);
  const left = ally ? ALLY_MARGIN : stageWidth - FOE_MARGIN - size;
  const top = (ally ? ALLY_FEET : FOE_FEET) - size;
  return { size, scale: size / base, infoWidth, sprite: { top, left } };
}
