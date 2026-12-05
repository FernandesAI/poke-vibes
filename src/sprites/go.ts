export const POGO_ASSETS_BASE =
  'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/Pokemon%20-%20256x256';
export const POGO_TYPES_BASE = 'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/Types';
export const POGO_ITEMS_BASE = 'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/Items';

const GO_UNSUPPORTED = new Set([10231, 10232]);

const GO_TYPE_NAMES = new Set([
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
]);

export function goIconUrl(speciesId: number, shiny: boolean): string | null {
  if (GO_UNSUPPORTED.has(speciesId)) return null;
  const id = String(speciesId).padStart(3, '0');
  return `${POGO_ASSETS_BASE}/pokemon_icon_${id}_00${shiny ? '_shiny' : ''}.png`;
}

export function goTypeIconUrl(type: string): string | null {
  const t = type.toLowerCase();
  if (!GO_TYPE_NAMES.has(t)) return null;
  return `${POGO_TYPES_BASE}/POKEMON_TYPE_${t.toUpperCase()}.png`;
}

export function goItemUrl(item: string): string {
  return `${POGO_ITEMS_BASE}/${item}.png`;
}
