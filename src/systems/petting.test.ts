import { describe, expect, it } from 'vitest';
import { canPet, petCooldownRemaining, petHappiness, PET_COOLDOWN_MS, PET_MAX_HAPPINESS } from './petting';

describe('canPet', () => {
  it('allows petting after the cooldown has fully elapsed', () => {
    expect(canPet(0, PET_COOLDOWN_MS)).toBe(true);
    expect(canPet(1000, 31000)).toBe(true);
  });

  it('blocks petting inside the cooldown window', () => {
    expect(canPet(1000, 30099)).toBe(false);
    expect(canPet(5000, 5000)).toBe(false);
  });
});

describe('petCooldownRemaining', () => {
  it('counts down to zero and never goes negative', () => {
    expect(petCooldownRemaining(1000, 2000)).toBe(PET_COOLDOWN_MS - 1000);
    expect(petCooldownRemaining(1000, 31000)).toBe(0);
    expect(petCooldownRemaining(1000, 999999)).toBe(0);
  });
});

describe('petHappiness', () => {
  it('adds the pet gain', () => {
    expect(petHappiness(70)).toBe(74);
  });

  it('caps at 255', () => {
    expect(petHappiness(253)).toBe(PET_MAX_HAPPINESS);
    expect(petHappiness(PET_MAX_HAPPINESS)).toBe(PET_MAX_HAPPINESS);
  });
});
