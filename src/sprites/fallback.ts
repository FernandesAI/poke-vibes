import { spriteUrls } from './registry';

export type SpriteView = 'front' | 'back';

const missingShowdown = new Set<string>();

function cacheKey(speciesId: number, shiny: boolean, view: SpriteView): string {
  return `${speciesId}:${shiny ? 'shiny' : 'plain'}:${view}`;
}

export function markShowdownMissing(speciesId: number, shiny: boolean, view: SpriteView): void {
  missingShowdown.add(cacheKey(speciesId, shiny, view));
}

export function isShowdownKnownMissing(speciesId: number, shiny: boolean, view: SpriteView): boolean {
  return missingShowdown.has(cacheKey(speciesId, shiny, view));
}

export function staticSpriteUrl(speciesId: number, shiny: boolean): string {
  return shiny ? spriteUrls.homeShiny(speciesId) : spriteUrls.home(speciesId);
}

export function animatedSpriteUrl(speciesId: number, shiny: boolean, view: SpriteView): string {
  if (isShowdownKnownMissing(speciesId, shiny, view)) return staticSpriteUrl(speciesId, shiny);
  return spriteUrls.showdownView(speciesId, shiny, view);
}

export function resetMissingSprites(): void {
  missingShowdown.clear();
}
