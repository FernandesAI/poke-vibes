import { beforeEach, describe, expect, it } from 'vitest';
import { spriteUrls } from './registry';
import {
  animatedSpriteUrl,
  isShowdownKnownMissing,
  markShowdownMissing,
  resetMissingSprites,
  staticSpriteUrl,
} from './fallback';

describe('animatedSpriteUrl', () => {
  beforeEach(() => resetMissingSprites());

  it('returns showdown urls until a sprite is marked missing', () => {
    expect(animatedSpriteUrl(25, false, 'front')).toBe(spriteUrls.showdownView(25, false, 'front'));
    expect(animatedSpriteUrl(25, true, 'back')).toBe(spriteUrls.showdownView(25, true, 'back'));
    expect(isShowdownKnownMissing(25, false, 'front')).toBe(false);
  });

  it('falls back to home art once the showdown file is known missing', () => {
    markShowdownMissing(1010, false, 'front');
    expect(animatedSpriteUrl(1010, false, 'front')).toBe(spriteUrls.home(1010));
    expect(isShowdownKnownMissing(1010, false, 'front')).toBe(true);
  });

  it('tracks shiny and view variants independently', () => {
    markShowdownMissing(1024, false, 'back');
    expect(animatedSpriteUrl(1024, false, 'back')).toBe(spriteUrls.home(1024));
    expect(animatedSpriteUrl(1024, false, 'front')).toBe(spriteUrls.showdownView(1024, false, 'front'));
    expect(animatedSpriteUrl(1024, true, 'back')).toBe(spriteUrls.showdownView(1024, true, 'back'));
  });

  it('clears the cache on reset', () => {
    markShowdownMissing(1025, true, 'front');
    resetMissingSprites();
    expect(isShowdownKnownMissing(1025, true, 'front')).toBe(false);
  });
});

describe('staticSpriteUrl', () => {
  it('picks home art for every species and shiny variant', () => {
    expect(staticSpriteUrl(1010, false)).toBe(spriteUrls.home(1010));
    expect(staticSpriteUrl(1010, true)).toBe(spriteUrls.homeShiny(1010));
  });
});
