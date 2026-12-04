import { useSyncExternalStore } from 'preact/compat';
import type { OfflineSummary } from './engine/catchup';
import { GameClock } from './engine/clock';
import { SaveManager, LocalStorageSaveStorage, createNewSave, type SaveData } from './save/save';
import { PokeApiClient } from './api/pokeapi';
import { IdbPokeApiCache } from './api/idbCache';
import { simulateMinutes, type SimEvent } from './systems/simulation';
import { ballClickPayout, canBuyBall, BALL_PILE_COST, type BallPayout } from './systems/balls';
import { canPet, petHappiness } from './systems/petting';
import { SPECIES_SEED } from './data/pokedex';

export const saveManager = new SaveManager(new LocalStorageSaveStorage());
export const pokeApi = new PokeApiClient({ cache: new IdbPokeApiCache() });

export interface GameSnapshot {
  ready: boolean;
  save: SaveData;
  events: SimEvent[];
  offlineSummary: OfflineSummary | null;
  apiState: 'checking' | 'online' | 'offline';
  apiSampleName: string | null;
}

type Listener = () => void;

class GameController {
  private listeners = new Set<Listener>();
  private snapshot: GameSnapshot = {
    ready: false,
    save: createNewSave(),
    events: [],
    offlineSummary: null,
    apiState: 'checking',
    apiSampleName: null,
  };
  private clock: GameClock | null = null;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): GameSnapshot => this.snapshot;

  private emit(): void {
    this.snapshot = { ...this.snapshot };
    for (const listener of this.listeners) listener();
  }

  private setSave(): void {
    const save = saveManager.current;
    if (save) this.snapshot.save = { ...save };
  }

  async start(): Promise<void> {
    const save = await saveManager.load();
    this.setSave();
    this.clock = new GameClock({
      getSave: () => saveManager.current as SaveData,
      onSimMinutes: (_current, minutes) => {
        saveManager.update((s) => {
          const events = simulateMinutes(s, minutes);
          s.progress.idleMinutes += minutes;
          this.pushEvents(events);
        });
        this.setSave();
        this.emit();
      },
      onTick: () => {
        this.setSave();
        this.emit();
      },
      persist: () => saveManager.persist(),
      onOfflineSummary: (summary) => {
        this.snapshot.offlineSummary = summary;
        this.pushEvents(summary.events);
      },
    });
    await this.clock.start(save);
    await saveManager.persist();
    this.snapshot.ready = true;
    this.emit();

    pokeApi
      .get<{ name: string }>('/pokemon-species/1')
      .then((species) => {
        this.snapshot.apiState = 'online';
        this.snapshot.apiSampleName = species.name;
        this.emit();
      })
      .catch(() => {
        this.snapshot.apiState = 'offline';
        this.emit();
      });
  }

  private pushEvents(events: SimEvent[]): void {
    if (events.length === 0) return;
    this.snapshot.events = [...this.snapshot.events, ...events].slice(-30);
  }

  dismissOfflineSummary(): void {
    this.snapshot.offlineSummary = null;
    this.emit();
  }

  selectStarter(speciesId: number): void {
    const seed = SPECIES_SEED[speciesId];
    if (!seed) return;
    saveManager.update((s) => {
      s.trainer.starterSpeciesId = speciesId;
      s.dex.seen = Array.from(new Set([...s.dex.seen, speciesId]));
      s.dex.caught = Array.from(new Set([...s.dex.caught, speciesId]));
      s.residents.push({
        speciesId,
        nickname: null,
        level: 5,
        exp: 125,
        hunger: 80,
        happiness: seed.baseHappiness,
        shiny: false,
        joinedAt: Date.now(),
        lastPetAt: 0,
      });
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  clickBallPile(): BallPayout {
    const payout = ballClickPayout(Math.random);
    saveManager.update((s) => {
      s.resources.pokeBalls += payout.gain;
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
    return payout;
  }

  buyBall(): boolean {
    const save = saveManager.current;
    if (!save || !canBuyBall(save.resources.pokeDollars)) return false;
    saveManager.update((s) => {
      s.resources.pokeDollars -= BALL_PILE_COST;
      s.resources.pokeBalls += 1;
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
    return true;
  }

  petResident(index: number): 'petted' | 'cooldown' | null {
    const save = saveManager.current;
    const resident = save?.residents[index];
    if (!save || !resident) return null;
    const now = Date.now();
    if (!canPet(resident.lastPetAt, now)) return 'cooldown';
    saveManager.update((s) => {
      const target = s.residents[index];
      if (!target) return;
      target.happiness = petHappiness(target.happiness);
      target.lastPetAt = now;
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
    return 'petted';
  }

  exportSave(): string {
    return saveManager.export();
  }

  stop(): void {
    this.clock?.stop();
    void saveManager.persist();
  }
}

export const game = new GameController();

export function useGame(): GameSnapshot {
  return useSyncExternalStore(game.subscribe, game.getSnapshot);
}

export type { SaveData };
export type { SimEvent };
export type { OfflineSummary };
