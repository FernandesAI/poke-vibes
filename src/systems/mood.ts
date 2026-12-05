export const MOOD_HUNGRY_THRESHOLD = 25;
export const MOOD_SAD_THRESHOLD = 40;
export const MOOD_JOYFUL_THRESHOLD = 200;

export type Mood = 'hungry' | 'sad' | 'joyful' | 'sleepy' | 'content';

export function moodOf(hunger: number, happiness: number, napping: boolean): Mood {
  if (napping) return 'sleepy';
  if (hunger < MOOD_HUNGRY_THRESHOLD) return 'hungry';
  if (happiness < MOOD_SAD_THRESHOLD) return 'sad';
  if (happiness > MOOD_JOYFUL_THRESHOLD) return 'joyful';
  return 'content';
}

export const MOOD_ICON: Record<Mood, string> = {
  hungry: '\u{1F343}',
  sad: '\u{1F4A2}',
  joyful: '\u{1F3B5}',
  sleepy: '\u{1F4A4}',
  content: '',
};
