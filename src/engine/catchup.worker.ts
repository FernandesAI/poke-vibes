import { applyOfflineProgress, type OfflineSummary } from './catchup';
import { migrate, type SaveData } from '../save/save';

export interface CatchUpRequest {
  save: SaveData;
  now: number;
}

export interface CatchUpResponse {
  save: SaveData;
  summary: OfflineSummary;
}

self.onmessage = (event: MessageEvent<CatchUpRequest>) => {
  const { save, now } = event.data;
  const response = applyOfflineProgress(migrate(save), now);
  self.postMessage(response);
};
