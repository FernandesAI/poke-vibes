import { describe, expect, it } from 'vitest';
import { goIconUrl, POGO_ASSETS_BASE } from './go';

describe('pokemon go icon urls', () => {
  it('builds zero-padded base-form urls', () => {
    expect(goIconUrl(1, false)).toBe(`${POGO_ASSETS_BASE}/pokemon_icon_001_00.png`);
    expect(goIconUrl(100, false)).toBe(`${POGO_ASSETS_BASE}/pokemon_icon_100_00.png`);
    expect(goIconUrl(1025, false)).toBe(`${POGO_ASSETS_BASE}/pokemon_icon_1025_00.png`);
  });

  it('appends the shiny suffix', () => {
    expect(goIconUrl(7, true)).toBe(`${POGO_ASSETS_BASE}/pokemon_icon_007_00_shiny.png`);
  });

  it('returns null for species missing from the GO icon set', () => {
    expect(goIconUrl(10231, false)).toBeNull();
    expect(goIconUrl(10232, true)).toBeNull();
  });
});
