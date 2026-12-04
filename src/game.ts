import type { OfflineSummary } from './engine/catchup';
import type { SaveData } from './save/save';
import { SaveManager, LocalStorageSaveStorage } from './save/save';
import { GameClock } from './engine/clock';
import { PokeApiClient } from './api/pokeapi';
import { IdbPokeApiCache } from './api/idbCache';

export const saveManager = new SaveManager(new LocalStorageSaveStorage());
export const pokeApi = new PokeApiClient({ cache: new IdbPokeApiCache() });

export async function bootstrapGame(
  onTick: (save: SaveData) => void,
  onOfflineSummary?: (summary: OfflineSummary) => void,
): Promise<{ clock: GameClock; save: SaveData }> {
  const save = await saveManager.load();
  const clock = new GameClock({
    getSave: () => saveManager.current as SaveData,
    onSimMinutes: (current, minutes) => {
      saveManager.update((s) => {
        s.progress.idleMinutes += minutes;
      });
      void current;
    },
    onTick,
    persist: () => saveManager.persist(),
    onOfflineSummary,
  });
  const loaded = await clock.start(save);
  await saveManager.persist();
  return { clock, save: loaded };
}
