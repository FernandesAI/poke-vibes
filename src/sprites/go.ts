export const POGO_ASSETS_BASE =
  'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/Pokemon%20-%20256x256';

const GO_UNSUPPORTED = new Set([10231, 10232]);

export function goIconUrl(speciesId: number, shiny: boolean): string | null {
  if (GO_UNSUPPORTED.has(speciesId)) return null;
  const id = String(speciesId).padStart(3, '0');
  return `${POGO_ASSETS_BASE}/pokemon_icon_${id}_00${shiny ? '_shiny' : ''}.png`;
}
