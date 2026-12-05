import { HABITATS } from '../systems/habitats';

export const SAVE_VERSION = 4;
export const SAVE_KEY = 'poke-vibes-save';
export const MAX_OFFLINE_DAYS = 14;
export const HUNT_DUO_SLOTS = 6;
export const HUNT_DUO_SIZE = 2;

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
  huntDuos: number[][];
  activeDuoSlot: number;
  huntRoute: string;
  huntPityMinutes: number;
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
    huntDuos: [[], [], [], [], [], []],
    activeDuoSlot: 0,
    huntRoute: 'meadow',
    huntPityMinutes: 0,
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

function sanitizeHuntDuos(raw: unknown, residentCount: number): number[][] {
  const slots: number[][] = [];
  const arr = Array.isArray(raw) ? raw : [];
  for (let i = 0; i < HUNT_DUO_SLOTS; i++) {
    const slot = arr[i];
    const members: number[] = [];
    if (Array.isArray(slot)) {
      for (const entry of slot) {
        if (!isFiniteNumber(entry) || !Number.isInteger(entry)) continue;
        if (entry < 0 || entry >= residentCount) continue;
        if (members.includes(entry)) continue;
        members.push(entry);
        if (members.length >= HUNT_DUO_SIZE) break;
      }
    }
    slots.push(members);
  }
  return slots;
}

function sanitizeActiveDuoSlot(raw: unknown): number {
  if (!isFiniteNumber(raw) || !Number.isInteger(raw)) return 0;
  return Math.min(HUNT_DUO_SLOTS - 1, Math.max(0, raw));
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
    huntDuos: sanitizeHuntDuos(r.huntDuos, residentsCount(r.residents)),
    activeDuoSlot: sanitizeActiveDuoSlot(r.activeDuoSlot),
    huntRoute:
      typeof r.huntRoute === 'string' && HABITATS.some((h) => h.id === r.huntRoute) ? r.huntRoute : 'meadow',
    huntPityMinutes: isFiniteNumber(r.huntPityMinutes)
      ? Math.max(0, Math.min(60, Math.floor(r.huntPityMinutes)))
      : 0,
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
