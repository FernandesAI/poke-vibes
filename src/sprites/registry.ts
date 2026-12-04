export const SPRITES_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';
export const CRIES_BASE = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest';

export type TypeIconKind = 'name' | 'symbol';

export const spriteUrls = {
  frontDefault(id: number): string {
    return `${SPRITES_BASE}/pokemon/${id}.png`;
  },
  frontShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/shiny/${id}.png`;
  },
  backDefault(id: number): string {
    return `${SPRITES_BASE}/pokemon/back/${id}.png`;
  },
  backShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/back/shiny/${id}.png`;
  },
  officialArtwork(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/official-artwork/${id}.png`;
  },
  officialArtworkShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/official-artwork/shiny/${id}.png`;
  },
  home(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/home/${id}.png`;
  },
  homeShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/home/shiny/${id}.png`;
  },
  showdown(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/showdown/${id}.gif`;
  },
  showdownShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/showdown/shiny/${id}.gif`;
  },
  showdownBack(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/showdown/back/${id}.gif`;
  },
  showdownBackShiny(id: number): string {
    return `${SPRITES_BASE}/pokemon/other/showdown/back/shiny/${id}.gif`;
  },
  showdownView(id: number, shiny: boolean, view: 'front' | 'back'): string {
    if (view === 'back') return shiny ? this.showdownBackShiny(id) : this.showdownBack(id);
    return shiny ? this.showdownShiny(id) : this.showdown(id);
  },
  generationSprite(gen: 'gen1' | 'gen2' | 'gen3' | 'gen4' | 'gen5', id: number): string {
    return `${SPRITES_BASE}/pokemon/${gen}/${id}.png`;
  },
  typeIcon(kind: TypeIconKind, typeId: number): string {
    return kind === 'name'
      ? `${SPRITES_BASE}/types/name_icon/${typeId}.png`
      : `${SPRITES_BASE}/types/symbol_icon/${typeId}.png`;
  },
  itemSprite(itemId: number): string {
    return `${SPRITES_BASE}/items/${itemId}.png`;
  },
  cry(id: number): string {
    return `${CRIES_BASE}/${id}.ogg`;
  },
};
