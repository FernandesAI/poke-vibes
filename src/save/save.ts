export const SAVE_VERSION = 4;
export const SAVE_KEY = 'poke-vibes-save';
export const MAX_OFFLINE_DAYS = 14;
export const HUNT_SQUAD_SLOTS = 3;
export const HUNT_SQUAD_SIZE = 2;

export type HuntEncounterResult = 'captured' | 'defeated' | 'overwhelmed';

export interface SaveHuntEncounter {
  speciesId: number;
  level: number;
  shiny: boolean;
  result: HuntEncounterResult;
}

export interface SaveActiveHunt {
  habitatId: string;
  squad: number[];
  startedAt: number;
  minutesLeft: number;
  encounterIn: number;
  log: SaveHuntEncounter[];
}

export interface SaveSettings {
  battleMode: 'manual' | 'auto';
  replaySpeed: number;
  reducedMotion: boolean;
  soundMuted: boolean;
}

export interface SaveResources {
  pokeBalls: number;
  greatBalls: number;
  ultraBalls: number;
  pokeDollars: number;
  berries: Record<string, number>;
}

export interface ForagePlotState {
  slot: number;
  berry: string | null;
  progress: number;
  respawnMinutes: number;
}

export interface SaveResident {
  speciesId: number;
  nickname: string | null;
  level: number;
  exp: number;
  hunger: number;
  happiness: number;
  shiny: boolean;
  joinedAt: number;
  lastPetAt: number;
}

export interface SaveData {
  version: number;
  createdAt: number;
  updatedAt: number;
  lastSeenAt: number;
  trainer: {
    name: string;
    starterSpeciesId: number | null;
    startedAt: number;
  };
  resources: SaveResources;
  foragePlots: ForagePlotState[];
  residents: SaveResident[];
  party: number[];
  huntSquads: number[][];
  activeHunt: SaveActiveHunt | null;
  dex: {
    seen: number[];
    caught: number[];
    shiny: number[];
  };
  progress: {
    idleMinutes: number;
  };
  settings: SaveSettings;
}

export function createNewSave(now: number = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    lastSeenAt: now,
    trainer: {
      name: '',
      starterSpeciesId: null,
      startedAt: now,
    },
    resources: {
      pokeBalls: 5,
      greatBalls: 0,
      ultraBalls: 0,
      pokeDollars: 500,
      berries: {},
    },
    foragePlots: [
      { slot: 0, berry: 'cheri', progress: 0, respawnMinutes: 0 },
      { slot: 1, berry: 'oran', progress: 0, respawnMinutes: 0 },
      { slot: 2, berry: 'sitrus', progress: 0, respawnMinutes: 0 },
      { slot: 3, berry: 'oran', progress: 0, respawnMinutes: 0 },
    ],
    residents: [],
    party: [],
    huntSquads: [[], [], []],
    activeHunt: null,
    dex: {
      seen: [],
      caught: [],
      shiny: [],
    },
    progress: {
      idleMinutes: 0,
    },
    settings: {
      battleMode: 'manual',
      replaySpeed: 1,
      reducedMotion: false,
      soundMuted: false,
    },
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function sanitizeSettings(raw: unknown): SaveSettings {
  const defaults = createNewSave().settings;
  if (typeof raw !== 'object' || raw === null) return defaults;
  const r = raw as Record<string, unknown>;
  return {
    battleMode: r.battleMode === 'auto' ? 'auto' : 'manual',
    replaySpeed: isFiniteNumber(r.replaySpeed) && r.replaySpeed > 0 ? r.replaySpeed : defaults.replaySpeed,
    reducedMotion: r.reducedMotion === true,
    soundMuted: r.soundMuted === true,
  };
}

function clampCount(v: unknown, fallback: number): number {
  return isFiniteNumber(v) && v >= 0 ? Math.floor(v) : fallback;
}

function sanitizeBerries(raw: unknown): Record<string, number> {
  if (typeof raw !== 'object' || raw === null) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const count = clampCount(value, 0);
    if (count > 0 && /^[a-z-]+$/.test(key)) out[key] = count;
  }
  return out;
}

function sanitizeResources(raw: unknown): SaveResources {
  const defaults = createNewSave().resources;
  if (typeof raw !== 'object' || raw === null) return { ...defaults, berries: {} };
  const r = raw as Record<string, unknown>;
  return {
    pokeBalls: clampCount(r.pokeBalls, defaults.pokeBalls),
    greatBalls: clampCount(r.greatBalls, 0),
    ultraBalls: clampCount(r.ultraBalls, 0),
    pokeDollars: clampCount(r.pokeDollars, defaults.pokeDollars),
    berries: sanitizeBerries(r.berries),
  };
}

function sanitizeIdList(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (id): id is number => isFiniteNumber(id) && Number.isInteger(id) && id >= 1 && id <= 10000,
  );
}

function sanitizeResidents(raw: unknown): SaveResident[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  const out: SaveResident[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) continue;
    const r = entry as Record<string, unknown>;
    if (!isFiniteNumber(r.speciesId) || r.speciesId < 1) continue;
    out.push({
      speciesId: r.speciesId,
      nickname: typeof r.nickname === 'string' ? r.nickname : null,
      level: clampCount(r.level, 5) === 0 ? 5 : Math.min(100, clampCount(r.level, 5)),
      exp: isFiniteNumber(r.exp) && r.exp >= 0 ? r.exp : 0,
      hunger: isFiniteNumber(r.hunger) ? Math.min(100, Math.max(0, r.hunger)) : 80,
      happiness: isFiniteNumber(r.happiness) && r.happiness >= 0 && r.happiness <= 255 ? r.happiness : 70,
      shiny: r.shiny === true,
      joinedAt: isFiniteNumber(r.joinedAt) ? r.joinedAt : now,
      lastPetAt: isFiniteNumber(r.lastPetAt) && r.lastPetAt >= 0 ? r.lastPetAt : 0,
    });
  }
  return out;
}

function sanitizePlots(raw: unknown): ForagePlotState[] {
  const defaults = createNewSave().foragePlots;
  if (!Array.isArray(raw)) return defaults;
  const out: ForagePlotState[] = [];
  for (let slot = 0; slot < defaults.length; slot++) {
    const entry = raw.find((p) => typeof p === 'object' && p !== null && (p as Record<string, unknown>).slot === slot);
    if (!entry) {
      out.push(defaults[slot] as ForagePlotState);
      continue;
    }
    const r = entry as Record<string, unknown>;
    out.push({
      slot,
      berry: typeof r.berry === 'string' && /^[a-z-]+$/.test(r.berry) ? r.berry : null,
      progress: clampCount(r.progress, 0),
      respawnMinutes: clampCount(r.respawnMinutes, 0),
    });
  }
  return out;
}

function residentsCount(residents: unknown): number {
  return Array.isArray(residents) ? residents.length : 0;
}

function sanitizeParty(raw: unknown, residentCount: number): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const entry of raw) {
    if (!isFiniteNumber(entry) || !Number.isInteger(entry)) continue;
    if (entry < 0 || entry >= residentCount) continue;
    if (out.includes(entry)) continue;
    out.push(entry);
    if (out.length >= 3) break;
  }
  return out;
}

function sanitizeHuntSquads(raw: unknown, residentCount: number): number[][] {
  const slots: number[][] = [];
  const arr = Array.isArray(raw) ? raw : [];
  for (let i = 0; i < HUNT_SQUAD_SLOTS; i++) {
    const slot = arr[i];
    const members: number[] = [];
    if (Array.isArray(slot)) {
      for (const entry of slot) {
        if (!isFiniteNumber(entry) || !Number.isInteger(entry)) continue;
        if (entry < 0 || entry >= residentCount) continue;
        if (members.includes(entry)) continue;
        members.push(entry);
        if (members.length >= HUNT_SQUAD_SIZE) break;
      }
    }
    slots.push(members);
  }
  return slots;
}

function sanitizeActiveHunt(raw: unknown, residentCount: number): SaveActiveHunt | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.habitatId !== 'string') return null;
  const squad: number[] = [];
  if (Array.isArray(r.squad)) {
    for (const entry of r.squad) {
      if (!isFiniteNumber(entry) || !Number.isInteger(entry)) continue;
      if (entry < 0 || entry >= residentCount) continue;
      if (squad.includes(entry)) continue;
      squad.push(entry);
      if (squad.length >= HUNT_SQUAD_SIZE) break;
    }
  }
  if (squad.length === 0) return null;
  const log: SaveHuntEncounter[] = [];
  if (Array.isArray(r.log)) {
    for (const entry of r.log) {
      if (typeof entry !== 'object' || entry === null) continue;
      const e = entry as Record<string, unknown>;
      if (!isFiniteNumber(e.speciesId)) continue;
      const result = e.result;
      if (result !== 'captured' && result !== 'defeated' && result !== 'overwhelmed') continue;
      log.push({
        speciesId: e.speciesId,
        level: clampCount(e.level, 1),
        shiny: e.shiny === true,
        result,
      });
      if (log.length >= 12) break;
    }
  }
  return {
    habitatId: r.habitatId,
    squad,
    startedAt: isFiniteNumber(r.startedAt) ? r.startedAt : Date.now(),
    minutesLeft: clampCount(r.minutesLeft, 0),
    encounterIn: clampCount(r.encounterIn, 0),
    log,
  };
}

export function migrate(raw: unknown): SaveData {
  if (typeof raw !== 'object' || raw === null) return createNewSave();
  const r = raw as Record<string, unknown>;
  const now = Date.now();
  const createdAt = isFiniteNumber(r.createdAt) ? r.createdAt : now;
  const trainer = (typeof r.trainer === 'object' && r.trainer !== null ? r.trainer : {}) as Record<string, unknown>;
  const dex = (typeof r.dex === 'object' && r.dex !== null ? r.dex : {}) as Record<string, unknown>;
  const progress = (typeof r.progress === 'object' && r.progress !== null ? r.progress : {}) as Record<string, unknown>;
  return {
    version: SAVE_VERSION,
    createdAt,
    updatedAt: isFiniteNumber(r.updatedAt) ? r.updatedAt : now,
    lastSeenAt: isFiniteNumber(r.lastSeenAt) && r.lastSeenAt <= now ? r.lastSeenAt : now,
    trainer: {
      name: typeof trainer.name === 'string' ? trainer.name : '',
      starterSpeciesId: isFiniteNumber(trainer.starterSpeciesId) ? trainer.starterSpeciesId : null,
      startedAt: isFiniteNumber(trainer.startedAt) ? trainer.startedAt : createdAt,
    },
    resources: sanitizeResources(r.resources),
    foragePlots: sanitizePlots(r.foragePlots),
    residents: sanitizeResidents(r.residents),
    party: sanitizeParty(r.party, residentsCount(r.residents)),
    huntSquads: sanitizeHuntSquads(r.huntSquads, residentsCount(r.residents)),
    activeHunt: sanitizeActiveHunt(r.activeHunt, residentsCount(r.residents)),
    dex: {
      seen: sanitizeIdList(dex.seen),
      caught: sanitizeIdList(dex.caught),
      shiny: sanitizeIdList(dex.shiny),
    },
    progress: {
      idleMinutes: isFiniteNumber(progress.idleMinutes)
        ? Math.max(0, Math.floor(progress.idleMinutes))
        : 0,
    },
    settings: sanitizeSettings(r.settings),
  };
}

export interface SaveStorage {
  get(): Promise<string | null>;
  set(value: string): Promise<void>;
}

export class LocalStorageSaveStorage implements SaveStorage {
  async get(): Promise<string | null> {
    return globalThis.localStorage.getItem(SAVE_KEY);
  }
  async set(value: string): Promise<void> {
    globalThis.localStorage.setItem(SAVE_KEY, value);
  }
}

export class MemorySaveStorage implements SaveStorage {
  private value: string | null = null;
  async get(): Promise<string | null> {
    return this.value;
  }
  async set(value: string): Promise<void> {
    this.value = value;
  }
}

export class SaveManager {
  private save: SaveData | null = null;
  private dirty = false;

  constructor(private storage: SaveStorage) {}

  async load(now: number = Date.now()): Promise<SaveData> {
    if (this.save) return this.save;
    const raw = await this.storage.get();
    if (raw) {
      try {
        this.save = migrate(JSON.parse(raw));
      } catch {
        this.save = createNewSave(now);
      }
    } else {
      this.save = createNewSave(now);
    }
    return this.save;
  }

  get current(): SaveData | null {
    return this.save;
  }

  update(mutate: (save: SaveData) => void): SaveData {
    if (!this.save) throw new Error('Save not loaded');
    mutate(this.save);
    this.save.updatedAt = Date.now();
    this.dirty = true;
    return this.save;
  }

  async persist(): Promise<void> {
    if (!this.save || !this.dirty) return;
    await this.storage.set(JSON.stringify(this.save));
    this.dirty = false;
  }

  export(): string {
    if (!this.save) throw new Error('Save not loaded');
    return JSON.stringify(this.save);
  }

  async import(json: string): Promise<SaveData> {
    const parsed = migrate(JSON.parse(json));
    this.save = parsed;
    this.dirty = true;
    await this.persist();
    return parsed;
  }
}
