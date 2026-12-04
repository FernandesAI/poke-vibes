import { describe, expect, it } from 'vitest';
import { spriteUrls, SPRITES_BASE, CRIES_BASE } from './registry';

describe('spriteUrls', () => {
  it('builds front and shiny sprite urls', () => {
    expect(spriteUrls.frontDefault(25)).toBe(`${SPRITES_BASE}/pokemon/25.png`);
    expect(spriteUrls.frontShiny(25)).toBe(`${SPRITES_BASE}/pokemon/shiny/25.png`);
    expect(spriteUrls.backShiny(25)).toBe(`${SPRITES_BASE}/pokemon/back/shiny/25.png`);
  });

  it('builds artwork, home and showdown urls', () => {
    expect(spriteUrls.officialArtwork(1)).toBe(
      `${SPRITES_BASE}/pokemon/other/official-artwork/1.png`,
    );
    expect(spriteUrls.officialArtworkShiny(1)).toBe(
      `${SPRITES_BASE}/pokemon/other/official-artwork/shiny/1.png`,
    );
    expect(spriteUrls.homeShiny(1)).toBe(`${SPRITES_BASE}/pokemon/other/home/shiny/1.png`);
    expect(spriteUrls.showdown(6)).toBe(`${SPRITES_BASE}/pokemon/other/showdown/6.gif`);
    expect(spriteUrls.showdownShiny(6)).toBe(
      `${SPRITES_BASE}/pokemon/other/showdown/shiny/6.gif`,
    );
    expect(spriteUrls.showdownBack(6)).toBe(
      `${SPRITES_BASE}/pokemon/other/showdown/back/6.gif`,
    );
    expect(spriteUrls.showdownBackShiny(6)).toBe(
      `${SPRITES_BASE}/pokemon/other/showdown/back/shiny/6.gif`,
    );
    expect(spriteUrls.showdownView(6, false, 'back')).toBe(spriteUrls.showdownBack(6));
    expect(spriteUrls.showdownView(6, true, 'back')).toBe(spriteUrls.showdownBackShiny(6));
    expect(spriteUrls.showdownView(6, false, 'front')).toBe(spriteUrls.showdown(6));
    expect(spriteUrls.showdownView(6, true, 'front')).toBe(spriteUrls.showdownShiny(6));
  });

  it('builds generation-specific urls', () => {
    expect(spriteUrls.generationSprite('gen1', 1)).toBe(`${SPRITES_BASE}/pokemon/gen1/1.png`);
  });

  it('builds type icons for name and symbol kinds', () => {
    expect(spriteUrls.typeIcon('name', 13)).toBe(`${SPRITES_BASE}/types/name_icon/13.png`);
    expect(spriteUrls.typeIcon('symbol', 13)).toBe(`${SPRITES_BASE}/types/symbol_icon/13.png`);
  });

  it('builds item and cry urls', () => {
    expect(spriteUrls.itemSprite(4)).toBe(`${SPRITES_BASE}/items/4.png`);
    expect(spriteUrls.cry(25)).toBe(`${CRIES_BASE}/25.ogg`);
  });
});
