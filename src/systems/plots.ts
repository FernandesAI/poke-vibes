import { berryById, PLOT_BERRY_CYCLE } from '../data/berries';
import type { ForagePlot } from './simulation';

export function plotMinutesRemaining(plot: ForagePlot): number | null {
  if (!plot.berry) {
    return plot.respawnMinutes > 0 ? plot.respawnMinutes : null;
  }
  const grow = berryById(plot.berry)?.growMinutes ?? 60;
  return Math.max(0, grow - plot.progress);
}

export function nextPlotBerry(slot: number): string {
  return PLOT_BERRY_CYCLE[slot % PLOT_BERRY_CYCLE.length] as string;
}

export function etaLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}
