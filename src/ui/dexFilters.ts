export interface GenRange {
  name: string;
  lo: number;
  hi: number;
}

export const GEN_RANGES: GenRange[] = [
  { name: 'Kanto', lo: 1, hi: 151 },
  { name: 'Johto', lo: 152, hi: 251 },
  { name: 'Hoenn', lo: 252, hi: 386 },
  { name: 'Sinnoh', lo: 387, hi: 493 },
  { name: 'Unova', lo: 494, hi: 649 },
  { name: 'Kalos', lo: 650, hi: 721 },
  { name: 'Alola', lo: 722, hi: 809 },
  { name: 'Galar', lo: 810, hi: 905 },
  { name: 'Paldea', lo: 906, hi: 1025 },
];

export const DEX_PAGE_SIZE = 60;

export function inGenRange(id: number, genIndex: number): boolean {
  const range = GEN_RANGES[genIndex];
  if (!range) return false;
  return id >= range.lo && id <= range.hi;
}

export function dexPageCount(total: number, size: number = DEX_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / size));
}

export function dexPageSlice<T>(items: readonly T[], page: number, size: number = DEX_PAGE_SIZE): T[] {
  const pages = dexPageCount(items.length, size);
  const safe = Math.min(Math.max(0, page), pages - 1);
  return items.slice(safe * size, safe * size + size);
}

export function dexPageLabel(page: number, total: number, size: number = DEX_PAGE_SIZE): string {
  if (total === 0) return '0 of 0';
  const pages = dexPageCount(total, size);
  const safe = Math.min(Math.max(0, page), pages - 1);
  const start = safe * size + 1;
  const end = Math.min(total, safe * size + size);
  return `${start}\u2013${end} of ${total}`;
}

export function dexTotalSpecies(): number {
  return GEN_RANGES.reduce((sum, r) => sum + (r.hi - r.lo + 1), 0);
}

export function genProgress(caughtIds: readonly number[], genIndex: number): { caught: number; total: number } {
  const range = GEN_RANGES[genIndex];
  if (!range) return { caught: 0, total: 0 };
  const caught = caughtIds.filter((id) => id >= range.lo && id <= range.hi).length;
  return { caught, total: range.hi - range.lo + 1 };
}

export function dexSearchMatches(name: string, id: number, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (name.toLowerCase().includes(q)) return true;
  const digits = q.replace(/^#/, '');
  if (/^\d+$/.test(digits)) {
    return id === Number(digits) || String(id).padStart(3, '0').includes(digits);
  }
  return false;
}
