import { describe, expect, it } from 'vitest';
import { MOOD_HUNGRY_THRESHOLD, MOOD_ICON, MOOD_JOYFUL_THRESHOLD, MOOD_SAD_THRESHOLD, moodOf } from './mood';

describe('mood', () => {
  it('is sleepy first when napping', () => {
    expect(moodOf(0, 0, true)).toBe('sleepy');
    expect(moodOf(100, 255, true)).toBe('sleepy');
  });

  it('flags hunger below the threshold', () => {
    expect(moodOf(MOOD_HUNGRY_THRESHOLD - 1, 100, false)).toBe('hungry');
    expect(moodOf(MOOD_HUNGRY_THRESHOLD, 100, false)).not.toBe('hungry');
  });

  it('flags sadness before hunger only when fed', () => {
    expect(moodOf(100, MOOD_SAD_THRESHOLD - 1, false)).toBe('sad');
    expect(moodOf(10, MOOD_SAD_THRESHOLD - 1, false)).toBe('hungry');
  });

  it('flags joy only above the joyful threshold', () => {
    expect(moodOf(100, MOOD_JOYFUL_THRESHOLD + 1, false)).toBe('joyful');
    expect(moodOf(100, MOOD_JOYFUL_THRESHOLD, false)).toBe('content');
    expect(moodOf(100, 100, false)).toBe('content');
  });

  it('maps moods to icons, content hidden', () => {
    expect(MOOD_ICON.hungry).not.toBe('');
    expect(MOOD_ICON.sad).not.toBe('');
    expect(MOOD_ICON.joyful).not.toBe('');
    expect(MOOD_ICON.sleepy).not.toBe('');
    expect(MOOD_ICON.content).toBe('');
  });
});
