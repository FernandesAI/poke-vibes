import { describe, expect, it } from 'vitest';
import { FOE_FEET, INFO_HEIGHT, STAGE_HEIGHT, battleInfoWidth, battlePlacement } from './battleLayout';

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function intersects(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

const STAGE_WIDTHS = [260, 288, 320, 388, 448, 480];
const SPECIES = [25, 6, 95, 149, 208];

describe('battle hud layout guarantee', () => {
  for (const width of STAGE_WIDTHS) {
    for (const speciesId of SPECIES) {
      it(`keeps both hud plates clear of both sprites on a ${width}px stage for species ${speciesId}`, () => {
        const infoW = battleInfoWidth(width);
        const foeInfo: Rect = { left: 12, top: 12, right: 12 + infoW, bottom: 12 + INFO_HEIGHT };
        const allyInfo: Rect = {
          left: width - 12 - infoW,
          top: STAGE_HEIGHT - 12 - INFO_HEIGHT,
          right: width - 12,
          bottom: STAGE_HEIGHT - 12,
        };
        const foe = battlePlacement(width, speciesId, false);
        const ally = battlePlacement(width, speciesId, true);
        const foeSprite: Rect = {
          left: foe.sprite.left,
          top: foe.sprite.top,
          right: foe.sprite.left + foe.size,
          bottom: FOE_FEET,
        };
        const allySprite: Rect = {
          left: 16,
          top: ally.sprite.top,
          right: 16 + ally.size,
          bottom: STAGE_HEIGHT - 8,
        };
        expect(intersects(foeInfo, foeSprite)).toBe(false);
        expect(intersects(allyInfo, allySprite)).toBe(false);
        expect(intersects(foeInfo, allySprite)).toBe(false);
        expect(intersects(allyInfo, foeSprite)).toBe(false);
        expect(foe.sprite.top).toBeGreaterThanOrEqual(0);
        expect(ally.sprite.top).toBeGreaterThanOrEqual(0);
        expect(foe.size).toBeGreaterThan(0);
        expect(ally.size).toBeGreaterThan(0);
      });
    }
  }

  it('keeps giant species proportional while clamped', () => {
    const tiny = battlePlacement(388, 25, false);
    const giant = battlePlacement(388, 95, false);
    expect(giant.size).toBeGreaterThan(tiny.size);
    expect(giant.size).toBeLessThanOrEqual(150);
  });
});
