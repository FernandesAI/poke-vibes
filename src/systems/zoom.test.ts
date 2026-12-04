import { describe, expect, it } from 'vitest';
import { ZOOM_MAX, ZOOM_MIN, stepZoom, zoomLabel } from './zoom';

describe('stepZoom', () => {
  it('zooms in on wheel up in fixed 10% steps', () => {
    expect(stepZoom(1, -100)).toBe(1.1);
    expect(stepZoom(1.1, -100)).toBe(1.2);
    expect(stepZoom(1.5, -100)).toBe(1.6);
  });

  it('zooms out on wheel down', () => {
    expect(stepZoom(1.3, 100)).toBe(1.2);
    expect(stepZoom(1.1, 100)).toBe(1);
  });

  it('never goes below 100%', () => {
    expect(stepZoom(ZOOM_MIN, 100)).toBe(ZOOM_MIN);
    expect(stepZoom(1, 500)).toBe(1);
  });

  it('never exceeds 160%', () => {
    expect(stepZoom(ZOOM_MAX, -100)).toBe(ZOOM_MAX);
    expect(stepZoom(1.6, -500)).toBe(1.6);
  });

  it('snaps to one decimal so float drift cannot accumulate', () => {
    expect(stepZoom(1.30000000000000004, 100)).toBe(1.2);
    expect(stepZoom(1.6, 100)).toBe(1.5);
  });

  it('formats a badge label with one decimal', () => {
    expect(zoomLabel(1)).toBe('×1.0');
    expect(zoomLabel(1.6)).toBe('×1.6');
  });
});
