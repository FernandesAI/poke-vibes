export interface BerrySeed {
  id: string;
  name: string;
  growMinutes: number;
  hungerRestore: number;
  happiness: number;
  exp: number;
}

export const BERRIES: BerrySeed[] = [
  { id: 'cheri', name: 'Cheri Berry', growMinutes: 20, hungerRestore: 20, happiness: 1, exp: 2 },
  { id: 'oran', name: 'Oran Berry', growMinutes: 40, hungerRestore: 40, happiness: 3, exp: 5 },
  { id: 'pecha', name: 'Pecha Berry', growMinutes: 60, hungerRestore: 50, happiness: 3, exp: 6 },
  { id: 'sitrus', name: 'Sitrus Berry', growMinutes: 120, hungerRestore: 70, happiness: 4, exp: 9 },
  { id: 'leppa', name: 'Leppa Berry', growMinutes: 180, hungerRestore: 80, happiness: 5, exp: 12 },
  { id: 'lum', name: 'Lum Berry', growMinutes: 240, hungerRestore: 90, happiness: 6, exp: 15 },
];

export const PLOT_BERRY_CYCLE = ['cheri', 'oran', 'sitrus', 'oran'] as const;

export const berryById = (id: string): BerrySeed | undefined => BERRIES.find((b) => b.id === id);
