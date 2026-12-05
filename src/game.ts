import { useSyncExternalStore } from 'preact/compat';
import type { OfflineSummary } from './engine/catchup';
import { GameClock } from './engine/clock';
import { SaveManager, LocalStorageSaveStorage, createNewSave, type SaveData } from './save/save';
import { PokeApiClient } from './api/pokeapi';
import { IdbPokeApiCache } from './api/idbCache';
import {
  simulateMinutes,
  levelUpAndEvolve,
  residentEats,
  type SimEvent,
} from './systems/simulation';
import { ballClickPayout, canBuyBall, BALL_PILE_COST, type BallPayout } from './systems/balls';
import { canPet, petHappiness } from './systems/petting';
import { partyLeadIndex, togglePartyMember } from './systems/party';
import {
  applyDevGrant,
  applyDevReset,
  applyDevUnlockDex,
  devCareResident,
  devLevelResident,
  devLevelResidentTo,
  devResident,
} from './systems/dev';
import { DEV_MODE } from './dev';
import { queueShinyOnce, setShinyRate } from './systems/shiny';
import {
  battleRng,
  beginBattle,
  chooseAutoAction,
  expReward,
  makeCombatant,
  makeWildEncounter,
  playerTurn,
  switchActive,
  type BattleAction,
  type BattleCombatant,
  type BattleState,
} from './systems/battle';
import type { Rng } from './systems/locomotion';
import { expForLevel } from './systems/exp';
import { SPECIES_SEED } from './data/pokedex';
import { activateHuntDuo, setHuntDuo, setHuntRoute as applyHuntRoute } from './systems/hunt';
import {
  advanceHuntPity,
  isLegendaryQuality,
  pickLegendaryEncounter,
  pityDue,
} from './systems/pity';

export const saveManager = new SaveManager(new LocalStorageSaveStorage());
export const pokeApi = new PokeApiClient({ cache: new IdbPokeApiCache() });

export interface GameSnapshot {
  ready: boolean;
  save: SaveData;
  events: SimEvent[];
  offlineSummary: OfflineSummary | null;
  apiState: 'checking' | 'online' | 'offline';
  apiSampleName: string | null;
  battle: BattleState | null;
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
    battle: null,
  };
  private clock: GameClock | null = null;
  private battleRngRef: Rng | null = null;
  private battleLeadIndex = 0;
  private battleRosterRef: Map<number, BattleCombatant> | null = null;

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

  feedResident(index: number): boolean {
    const save = saveManager.current;
    if (!save || !save.residents[index]) return false;
    let fed = false;
    saveManager.update((s) => {
      const resident = s.residents[index];
      if (!resident) return;
      const events: SimEvent[] = [];
      residentEats(s, resident, index, events);
      fed = events.length > 0;
    });
    if (!fed) return false;
    this.setSave();
    this.emit();
    void saveManager.persist();
    return true;
  }

  private leadResidentIndex(): number {
    const save = saveManager.current;
    if (!save || save.residents.length === 0) return -1;
    return partyLeadIndex(save.party, save.residents);
  }

  togglePartyMember(index: number): void {
    const save = saveManager.current;
    if (!save) return;
    saveManager.update((s) => {
      s.party = togglePartyMember(s.party, index, s.residents.length);
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  private startBattle(wild: BattleCombatant, leadIndex: number): void {
    const save = saveManager.current;
    const lead = save?.residents[leadIndex];
    if (!save || !lead) return;
    this.battleRngRef = battleRng(Date.now() >>> 0);
    this.battleLeadIndex = leadIndex;
    this.battleRosterRef = new Map();
    const party = save.party.length > 0 ? save.party : [leadIndex];
    for (const idx of party) {
      const resident = save.residents[idx];
      if (!resident) continue;
      this.battleRosterRef.set(
        idx,
        makeCombatant(resident.speciesId, resident.level, resident.shiny, resident.nickname),
      );
    }
    const player = makeCombatant(lead.speciesId, lead.level, lead.shiny, lead.nickname);
    this.snapshot.battle = beginBattle(player, wild);
    saveManager.update((s) => {
      s.dex.seen = Array.from(new Set([...s.dex.seen, wild.speciesId]));
    });
    this.setSave();
    this.emit();
  }

  startScout(): void {
    const save = saveManager.current;
    if (!save || save.residents.length === 0 || this.snapshot.battle) return;
    const leadIndex = this.leadResidentIndex();
    const lead = leadIndex >= 0 ? save.residents[leadIndex] : null;
    if (!lead) return;
    const wild = makeWildEncounter(lead.level, battleRng(Date.now() >>> 0));
    this.startBattle(wild, leadIndex);
  }

  startWildEncounter(
    speciesId: number,
    level: number,
    shiny: boolean,
    guaranteedCapture = false,
  ): boolean {
    const save = saveManager.current;
    if (!save || save.residents.length === 0 || this.snapshot.battle) return false;
    const leadIndex = this.leadResidentIndex();
    const lead = leadIndex >= 0 ? save.residents[leadIndex] : null;
    if (!lead) return false;
    const wild = makeCombatant(speciesId, level, shiny);
    if (guaranteedCapture) wild.guaranteedCapture = true;
    this.startBattle(wild, leadIndex);
    return true;
  }

  addHuntPityMinutes(minutes: number): void {
    saveManager.update((s) => {
      s.huntPityMinutes = advanceHuntPity(s, minutes).huntPityMinutes;
    });
    this.setSave();
    this.emit();
  }

  pityReady(): boolean {
    const save = saveManager.current;
    return Boolean(save && pityDue(save));
  }

  useHuntBall(): boolean {
    const save = saveManager.current;
    if (!save || save.resources.pokeBalls <= 0) return false;
    saveManager.update((s) => {
      s.resources.pokeBalls = Math.max(0, s.resources.pokeBalls - 1);
    });
    this.setSave();
    this.emit();
    return true;
  }

  captureWild(speciesId: number, level: number, shiny: boolean): void {
    saveManager.update((s) => {
      const leadIndex = this.leadResidentIndex();
      const lead = leadIndex >= 0 ? s.residents[leadIndex] : null;
      const seed = SPECIES_SEED[speciesId];
      s.residents.push({
        speciesId,
        nickname: null,
        level,
        exp: expForLevel(level),
        hunger: 80,
        happiness: seed?.baseHappiness ?? 70,
        shiny,
        joinedAt: Date.now(),
        lastPetAt: 0,
      });
      s.dex.seen = Array.from(new Set([...s.dex.seen, speciesId]));
      s.dex.caught = Array.from(new Set([...s.dex.caught, speciesId]));
      if (shiny) {
        s.dex.shiny = Array.from(new Set([...s.dex.shiny, speciesId]));
      }
      if (isLegendaryQuality(speciesId)) {
        s.huntPityMinutes = 0;
      }
      if (lead && leadIndex >= 0) {
        lead.exp += expReward(makeCombatant(speciesId, level, shiny));
        lead.happiness = Math.min(255, lead.happiness + 3);
        const events: SimEvent[] = [];
        levelUpAndEvolve(s, lead, leadIndex, events);
        this.pushEvents(events);
      }
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  rollPityEncounter(leadLevel: number): {
    speciesId: number;
    level: number;
    shiny: boolean;
    guaranteed: true;
  } {
    return pickLegendaryEncounter(battleRng(Date.now() >>> 0), leadLevel);
  }

  devGrantPity(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => {
      s.huntPityMinutes = 60;
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  battleAction(action: BattleAction): void {
    const state = this.snapshot.battle;
    const save = saveManager.current;
    if (!state || !save || state.over || !this.battleRngRef) return;
    if (action.kind === 'switch') {
      this.switchPartyMember(action.index);
      return;
    }
    const hasBalls = save.resources.pokeBalls > 0;
    if (action.kind === 'ball' && hasBalls) {
      saveManager.update((s) => {
        s.resources.pokeBalls = Math.max(0, s.resources.pokeBalls - 1);
      });
    }
    const next = playerTurn(state, action, this.battleRngRef, hasBalls);
    this.snapshot.battle = next;
    if (next.over) this.settleBattle(next);
    this.setSave();
    this.emit();
  }

  battleAutoStep(): void {
    const state = this.snapshot.battle;
    const save = saveManager.current;
    if (!state || state.over) return;
    this.battleAction(chooseAutoAction(state, (save?.resources.pokeBalls ?? 0) > 0));
  }

  private settleBattle(state: BattleState): void {
    saveManager.update((s) => {
      const lead = s.residents[this.battleLeadIndex];
      if (!lead) return;
      if (state.outcome === 'won') {
        lead.exp += expReward(state.wild);
        lead.happiness = Math.min(255, lead.happiness + 3);
        const events: SimEvent[] = [];
        levelUpAndEvolve(s, lead, this.battleLeadIndex, events);
        this.pushEvents(events);
      } else if (state.outcome === 'caught') {
        const seed = SPECIES_SEED[state.wild.speciesId];
        s.residents.push({
          speciesId: state.wild.speciesId,
          nickname: null,
          level: state.wild.level,
          exp: expForLevel(state.wild.level),
          hunger: 80,
          happiness: seed?.baseHappiness ?? 70,
          shiny: state.wild.shiny,
          joinedAt: Date.now(),
          lastPetAt: 0,
        });
        s.dex.seen = Array.from(new Set([...s.dex.seen, state.wild.speciesId]));
        s.dex.caught = Array.from(new Set([...s.dex.caught, state.wild.speciesId]));
        if (state.wild.shiny) {
          s.dex.shiny = Array.from(new Set([...s.dex.shiny, state.wild.speciesId]));
        }
        if (isLegendaryQuality(state.wild.speciesId)) {
          s.huntPityMinutes = 0;
        }
      } else if (state.outcome === 'lost') {
        lead.happiness = Math.max(0, lead.happiness - 3);
        lead.hunger = Math.min(100, lead.hunger + 5);
      }
    });
  }

  private switchPartyMember(index: number): void {
    const state = this.snapshot.battle;
    const save = saveManager.current;
    const roster = this.battleRosterRef;
    if (!state || !save || !roster || state.over || state.wildFainted || !this.battleRngRef) return;
    if (!save.party.includes(index) || index === this.battleLeadIndex) return;
    const incoming = roster.get(index);
    if (!incoming) return;
    roster.set(this.battleLeadIndex, state.player);
    this.battleLeadIndex = index;
    const next = switchActive(state, incoming, this.battleRngRef);
    this.snapshot.battle = next;
    if (next.over) this.settleBattle(next);
    this.setSave();
    this.emit();
  }

  battlePartyView(): Array<{ index: number; name: string; level: number; active: boolean }> {
    const state = this.snapshot.battle;
    const save = saveManager.current;
    if (!state || !save || !this.battleRosterRef) return [];
    const view: Array<{ index: number; name: string; level: number; active: boolean }> = [];
    for (const idx of save.party) {
      const combatant = this.battleRosterRef.get(idx);
      if (!combatant) continue;
      view.push({
        index: idx,
        name: combatant.name,
        level: combatant.level,
        active: idx === this.battleLeadIndex,
      });
    }
    return view;
  }

  dismissBattle(): void {
    this.snapshot.battle = null;
    this.battleRngRef = null;
    this.battleRosterRef = null;
    this.emit();
  }

  devUnlockDex(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => {
      applyDevUnlockDex(s);
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devAddResident(speciesId: number, level: number, shiny: boolean): boolean {
    if (!DEV_MODE) return false;
    const resident = devResident(speciesId, level, shiny, Date.now());
    if (!resident) return false;
    saveManager.update((s) => {
      s.residents.push(resident);
      s.dex.seen = Array.from(new Set([...s.dex.seen, speciesId]));
      s.dex.caught = Array.from(new Set([...s.dex.caught, speciesId]));
      if (shiny) s.dex.shiny = Array.from(new Set([...s.dex.shiny, speciesId]));
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
    return true;
  }

  devLevelAllTo(level: number): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => {
      s.residents = s.residents.map((r) => devLevelResidentTo(r, level));
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devGrantResources(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => applyDevGrant(s));
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devLevelAll(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => {
      s.residents = s.residents.map(devLevelResident);
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devCareAll(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => {
      s.residents = s.residents.map(devCareResident);
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devSetShinyRate(percent: number): void {
    if (!DEV_MODE) return;
    setShinyRate(percent / 100);
  }

  setHuntDuo(slot: number, members: number[]): boolean {
    const save = saveManager.current;
    if (!save) return false;
    const ok = setHuntDuo(save, slot, members);
    if (!ok) return false;
    this.setSave();
    this.emit();
    return true;
  }

  activateHuntDuo(slot: number): boolean {
    const save = saveManager.current;
    if (!save) return false;
    const ok = activateHuntDuo(save, slot);
    if (!ok) return false;
    this.setSave();
    this.emit();
    return true;
  }

  setHuntRoute(routeId: string): boolean {
    const save = saveManager.current;
    if (!save) return false;
    const ok = applyHuntRoute(save, routeId);
    if (!ok) return false;
    this.setSave();
    this.emit();
    return true;
  }

  devQueueShiny(): void {
    if (!DEV_MODE) return;
    queueShinyOnce();
  }

  devAdvanceTime(minutes: number): void {
    if (!DEV_MODE || minutes <= 0) return;
    saveManager.update((s) => {
      const events = simulateMinutes(s, minutes);
      s.progress.idleMinutes += minutes;
      this.pushEvents(events);
    });
    this.setSave();
    this.emit();
    void saveManager.persist();
  }

  devReset(): void {
    if (!DEV_MODE) return;
    saveManager.update((s) => applyDevReset(s));
    this.snapshot.battle = null;
    this.battleRosterRef = null;
    this.snapshot.offlineSummary = null;
    this.snapshot.events = [];
    this.setSave();
    this.emit();
    void saveManager.persist();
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
