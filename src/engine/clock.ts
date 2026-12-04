import type { OfflineSummary } from './catchup';
import { applyOfflineProgress } from './catchup';
import type { SaveData } from '../save/save';

export interface CatchUpRequest {
  save: SaveData;
  now: number;
}

export interface CatchUpResponse {
  save: SaveData;
  summary: OfflineSummary;
}

export type CatchUpImpl = (request: CatchUpRequest) => Promise<CatchUpResponse>;

export const syncCatchUp: CatchUpImpl = async ({ save, now }) => applyOfflineProgress(save, now);

export function workerCatchUp(): CatchUpImpl | null {
  if (typeof Worker === 'undefined') return null;
  try {
    const worker = new Worker(new URL('./catchup.worker.ts', import.meta.url), { type: 'module' });
    return (request: CatchUpRequest) =>
      new Promise((resolve, reject) => {
        worker.onmessage = (event: MessageEvent<CatchUpResponse>) => resolve(event.data);
        worker.onerror = (event) => {
          reject(new Error(event.message));
          worker.terminate();
        };
        worker.postMessage(request);
      });
  } catch {
    return null;
  }
}

export interface GameClockOptions {
  getSave: () => SaveData;
  onSimMinutes: (save: SaveData, minutes: number) => void;
  onTick: (save: SaveData) => void;
  persist: () => Promise<void>;
  onOfflineSummary?: (summary: OfflineSummary) => void;
  catchUp?: CatchUpImpl;
}

export const UI_TICK_MS = 1_000;
export const SIM_RESOLUTION_MS = 60_000;
export const AUTOSAVE_INTERVAL_MS = 30_000;

export class GameClock {
  private intervalId: number | null = null;
  private lastTickAt: number | null = null;
  private simCarryMs = 0;
  private lastAutosaveAt = 0;

  constructor(private readonly options: GameClockOptions) {}

  async start(save: SaveData): Promise<SaveData> {
    const runCatchUp = this.options.catchUp ?? workerCatchUp() ?? syncCatchUp;
    const now = Date.now();
    const { save: caughtUp, summary } = await runCatchUp({ save, now });
    this.lastTickAt = now;
    this.lastAutosaveAt = now;
    this.simCarryMs = 0;
    this.intervalId = globalThis.setInterval(() => this.tick(), UI_TICK_MS);
    if (summary.awayMinutes > 0) {
      this.options.onOfflineSummary?.(summary);
    }
    this.options.onTick(caughtUp);
    return caughtUp;
  }

  stop(): void {
    if (this.intervalId !== null) {
      globalThis.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private tick(): void {
    const now = Date.now();
    const last = this.lastTickAt ?? now;
    this.lastTickAt = now;
    this.simCarryMs += now - last;

    const minutes = Math.floor(this.simCarryMs / SIM_RESOLUTION_MS);
    if (minutes > 0) {
      this.simCarryMs -= minutes * SIM_RESOLUTION_MS;
      this.options.onSimMinutes(this.options.getSave(), minutes);
    }
    this.options.onTick(this.options.getSave());

    if (now - this.lastAutosaveAt >= AUTOSAVE_INTERVAL_MS) {
      this.lastAutosaveAt = now;
      void this.options.persist();
    }
  }
}
