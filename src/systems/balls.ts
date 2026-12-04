export const BALL_PILE_COST = 200;
export const BALL_LUCKY_CHANCE = 0.08;
export const BALL_LUCKY_BONUS = 1;

export interface BallPayout {
  gain: number;
  lucky: boolean;
}

export function ballClickPayout(rng: () => number): BallPayout {
  const lucky = rng() < BALL_LUCKY_CHANCE;
  return { gain: 1 + (lucky ? BALL_LUCKY_BONUS : 0), lucky };
}

export function canBuyBall(pokeDollars: number): boolean {
  return pokeDollars >= BALL_PILE_COST;
}
