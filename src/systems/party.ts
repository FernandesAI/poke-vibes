import type { SaveResident } from '../save/save';

export const PARTY_MAX = 3;

export function togglePartyMember(party: number[], index: number, residentCount: number): number[] {
  if (index < 0 || index >= residentCount) return party;
  if (party.includes(index)) return party.filter((i) => i !== index);
  if (party.length >= PARTY_MAX) return party;
  return [...party, index];
}

export function normalizeParty(raw: unknown, residentCount: number): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'number' || !Number.isInteger(entry)) continue;
    if (entry < 0 || entry >= residentCount) continue;
    if (out.includes(entry)) continue;
    out.push(entry);
    if (out.length >= PARTY_MAX) break;
  }
  return out;
}

export function partyLeadIndex(party: number[], residents: SaveResident[]): number {
  const lead = party.find((i) => i >= 0 && i < residents.length);
  if (lead !== undefined) return lead;
  let best = -1;
  let bestLevel = -1;
  residents.forEach((r, i) => {
    if (r.level > bestLevel) {
      bestLevel = r.level;
      best = i;
    }
  });
  return best;
}
