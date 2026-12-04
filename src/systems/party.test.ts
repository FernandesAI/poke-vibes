import { describe, expect, it } from 'vitest';
import type { SaveResident } from '../save/save';
import { PARTY_MAX, normalizeParty, partyLeadIndex, togglePartyMember } from './party';

function residents(levels: number[]): SaveResident[] {
  return levels.map((level, i) => ({
    speciesId: 1 + i,
    nickname: null,
    level,
    exp: 0,
    hunger: 80,
    happiness: 70,
    shiny: false,
    joinedAt: 1000 + i,
    lastPetAt: 0,
  }));
}

describe('togglePartyMember', () => {
  it('adds a member up to the cap', () => {
    let party: number[] = [];
    party = togglePartyMember(party, 2, 5);
    expect(party).toEqual([2]);
    party = togglePartyMember(party, 0, 5);
    party = togglePartyMember(party, 1, 5);
    expect(party).toEqual([2, 0, 1]);
  });

  it('refuses a fourth member', () => {
    const party = togglePartyMember(togglePartyMember(togglePartyMember([9], 8, 10), 7, 10), 6, 10);
    expect(party).toEqual([9, 8, 7]);
    expect(togglePartyMember(party, 5, 10)).toEqual([9, 8, 7]);
  });

  it('removes an existing member', () => {
    expect(togglePartyMember([0, 1, 2], 1, 3)).toEqual([0, 2]);
    expect(togglePartyMember([0], 0, 3)).toEqual([]);
  });

  it('ignores out-of-range indices', () => {
    expect(togglePartyMember([0], -1, 3)).toEqual([0]);
    expect(togglePartyMember([0], 3, 3)).toEqual([0]);
  });
});

describe('normalizeParty', () => {
  it('keeps only valid unique indices within the cap', () => {
    expect(normalizeParty([4, 1, 1, 9, 2, 0], 5)).toEqual([4, 1, 2]);
    expect(normalizeParty('nope', 5)).toEqual([]);
    expect(normalizeParty([-1, 5, 1.5, 2], 5)).toEqual([2]);
    expect(normalizeParty([0, 1, 2, 3], 10)).toEqual([0, 1, 2]);
  });

  it('never exceeds the party cap', () => {
    expect(PARTY_MAX).toBe(3);
    expect(normalizeParty([3, 2, 1, 0], 4)).toHaveLength(3);
  });
});

describe('partyLeadIndex', () => {
  it('returns the first valid party member', () => {
    expect(partyLeadIndex([2, 0], residents([5, 6, 7]))).toBe(2);
  });

  it('skips stale indices and falls back inside the party', () => {
    expect(partyLeadIndex([9, 1], residents([5, 6, 7]))).toBe(1);
  });

  it('falls back to the highest-level resident without a party', () => {
    expect(partyLeadIndex([], residents([5, 9, 7]))).toBe(1);
    expect(partyLeadIndex([], [])).toBe(-1);
  });
});
