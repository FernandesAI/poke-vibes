export const PET_COOLDOWN_MS = 30000;
export const PET_HAPPINESS_GAIN = 4;
export const PET_MAX_HAPPINESS = 255;

export function canPet(lastPetAt: number, now: number): boolean {
  return now - lastPetAt >= PET_COOLDOWN_MS;
}

export function petCooldownRemaining(lastPetAt: number, now: number): number {
  return Math.max(0, PET_COOLDOWN_MS - (now - lastPetAt));
}

export function petHappiness(happiness: number): number {
  return Math.min(PET_MAX_HAPPINESS, happiness + PET_HAPPINESS_GAIN);
}
