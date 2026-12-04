export const ZOOM_MIN = 1;
export const ZOOM_MAX = 1.6;
export const ZOOM_STEP = 0.1;

export function stepZoom(current: number, deltaY: number): number {
  const direction = deltaY < 0 ? 1 : -1;
  const next = Math.round((current + direction * ZOOM_STEP) * 10) / 10;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
}

export function zoomLabel(zoom: number): string {
  return `×${zoom.toFixed(1)}`;
}
