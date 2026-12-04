export const SAVE_VERSION = 1;
export const SAVE_KEY = 'poke-vibes-save';
export const MAX_OFFLINE_DAYS = 14;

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
}

export interface SaveResident {
  speciesId: number;
  nickname: string | null;
  level: number;
  exp: number;
  happiness: number;
  shiny: boolean;
  joinedAt: number;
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
  residents: SaveResident[];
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
    },
    residents: [],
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

function sanitizeResources(raw: unknown): SaveResources {
  const defaults = createNewSave().resources;
  if (typeof raw !== 'object' || raw === null) return defaults;
  const r = raw as Record<string, unknown>;
  const clamp = (v: unknown, fallback: number): number =>
    isFiniteNumber(v) && v >= 0 ? Math.floor(v) : fallback;
  return {
    pokeBalls: clamp(r.pokeBalls, defaults.pokeBalls),
    greatBalls: clamp(r.greatBalls, 0),
    ultraBalls: clamp(r.ultraBalls, 0),
    pokeDollars: clamp(r.pokeDollars, defaults.pokeDollars),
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
      level: isFiniteNumber(r.level) && r.level >= 1 && r.level <= 100 ? r.level : 5,
      exp: isFiniteNumber(r.exp) && r.exp >= 0 ? r.exp : 0,
      happiness: isFiniteNumber(r.happiness) && r.happiness >= 0 && r.happiness <= 255 ? r.happiness : 70,
      shiny: r.shiny === true,
      joinedAt: isFiniteNumber(r.joinedAt) ? r.joinedAt : now,
    });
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
    residents: sanitizeResidents(r.residents),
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
