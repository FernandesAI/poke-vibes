import { describe, expect, it } from 'vitest';
import {
  createNewSave,
  LocalStorageSaveStorage,
  MemorySaveStorage,
  migrate,
  SaveManager,
} from './save';

describe('SaveManager', () => {
  it('creates a fresh save when none exists', async () => {
    const manager = new SaveManager(new MemorySaveStorage());
    const save = await manager.load(1234);
    expect(save.version).toBe(4);
    expect(save.resources.pokeBalls).toBe(5);
    expect(save.createdAt).toBe(1234);
  });

  it('round-trips through storage', async () => {
    const storage = new MemorySaveStorage();
    const first = new SaveManager(storage);
    const save = await first.load();
    first.update((s) => {
      s.resources.pokeDollars = 12345;
    });
    await first.persist();

    const second = new SaveManager(storage);
    const reloaded = await second.load();
    expect(reloaded.resources.pokeDollars).toBe(12345);
    expect(reloaded.createdAt).toBe(save.createdAt);
  });

  it('falls back to a new save on corrupted JSON', async () => {
    const storage = new MemorySaveStorage();
    await storage.set('{not json');
    const manager = new SaveManager(storage);
    const save = await manager.load();
    expect(save.version).toBe(4);
    expect(save.residents).toEqual([]);
  });

  it('exports and imports save data', async () => {
    const manager = new SaveManager(new MemorySaveStorage());
    await manager.load();
    manager.update((s) => {
      s.trainer.name = 'Leaf';
      s.residents.push({
        speciesId: 25,
        nickname: 'Sparky',
        level: 12,
        exp: 340,
        hunger: 60,
        happiness: 120,
        shiny: false,
        joinedAt: 1,
      lastPetAt: 0,
      });
    });
    const exported = manager.export();
    const other = new SaveManager(new MemorySaveStorage());
    const imported = await other.import(exported);
    expect(imported.trainer.name).toBe('Leaf');
    expect(imported.residents[0]?.nickname).toBe('Sparky');
  });
});

describe('migrate', () => {
  it('repairs garbage input into a valid save', () => {
    const save = migrate({
      version: 1,
      residents: [{ speciesId: -5 }, 'junk', { speciesId: 25, level: 9999 }],
      dex: { seen: [0, 25, 'x', 6.5, 99999] },
      resources: { pokeBalls: -3 },
      settings: { battleMode: 'hardcore', replaySpeed: -1 },
    });
    expect(save.version).toBe(4);
    expect(save.residents).toHaveLength(1);
    expect(save.residents[0]?.speciesId).toBe(25);
    expect(save.residents[0]?.level).toBe(100);
    expect(save.dex.seen).toEqual([25]);
    expect(save.resources.pokeBalls).toBe(5);
    expect(save.settings.battleMode).toBe('manual');
    expect(save.settings.replaySpeed).toBe(1);
  });

  it('returns a brand new save for null input', () => {
    const save = migrate(null);
    expect(save).toEqual(createNewSave(save.createdAt));
  });
});

describe('LocalStorageSaveStorage', () => {
  it('writes and reads through localStorage', async () => {
    const backing = new Map<string, string>();
    const fakeGlobal = globalThis as unknown as { localStorage: Storage };
    fakeGlobal.localStorage = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => void backing.set(k, v),
      removeItem: (k: string) => void backing.delete(k),
      clear: () => backing.clear(),
      key: () => null,
      length: 0,
    } as Storage;

    const storage = new LocalStorageSaveStorage();
    await storage.set('{"version":1}');
    expect(await storage.get()).toBe('{"version":1}');
  });
});

describe('save v1 -> v2 migration', () => {
  it('adds berries, plots and hunger to a phase-0 save', async () => {
    const v1 = {
      version: 1,
      createdAt: 1000,
      updatedAt: 1000,
      lastSeenAt: 1000,
      trainer: { name: 'Leaf', starterSpeciesId: null, startedAt: 1000 },
      resources: { pokeBalls: 3, greatBalls: 1, ultraBalls: 0, pokeDollars: 900 },
      residents: [
        { speciesId: 4, nickname: null, level: 7, exp: 400, happiness: 90, shiny: false, joinedAt: 900 },
      ],
      dex: { seen: [4], caught: [4], shiny: [] },
      progress: { idleMinutes: 42 },
      settings: { battleMode: 'manual', replaySpeed: 1, reducedMotion: false, soundMuted: false },
    };
    const migrated = migrate(v1);
    expect(migrated.version).toBe(4);
    expect(migrated.resources.berries).toEqual({});
    expect(migrated.foragePlots).toHaveLength(4);
    expect(migrated.residents[0]?.hunger).toBe(80);
    expect(migrated.residents[0]?.speciesId).toBe(4);
  });
});

describe('save v2 -> v3 migration', () => {
  it('adds pet bookkeeping to phase-1 residents', () => {
    const v2 = {
      version: 2,
      createdAt: 1000,
      updatedAt: 1000,
      lastSeenAt: 1000,
      trainer: { name: 'Leaf', starterSpeciesId: 4, startedAt: 1000 },
      resources: { pokeBalls: 3, greatBalls: 1, ultraBalls: 0, pokeDollars: 900, berries: {} },
      foragePlots: [{ slot: 0, berry: 'cheri', progress: 0, respawnMinutes: 0 }],
      residents: [
        {
          speciesId: 4,
          nickname: null,
          level: 7,
          exp: 400,
          hunger: 80,
          happiness: 90,
          shiny: false,
          joinedAt: 900,
        },
      ],
      dex: { seen: [4], caught: [4], shiny: [] },
      progress: { idleMinutes: 42 },
      settings: { battleMode: 'manual', replaySpeed: 1, reducedMotion: false, soundMuted: false },
    };
    const migrated = migrate(v2);
    expect(migrated.version).toBe(4);
    expect(migrated.residents[0]?.lastPetAt).toBe(0);
    expect(migrated.residents[0]?.happiness).toBe(90);
  });
});

describe('save v3 -> v4 migration', () => {
  it('adds an empty party to a phase-2 save', () => {
    const v3 = {
      version: 3,
      createdAt: 100,
      updatedAt: 100,
      lastSeenAt: 100,
      trainer: { name: 'Ash', starterSpeciesId: 7, startedAt: 100 },
      resources: { pokeBalls: 5, greatBalls: 0, ultraBalls: 0, pokeDollars: 500, berries: {} },
      foragePlots: [],
      residents: [
        {
          speciesId: 7,
          nickname: null,
          level: 7,
          exp: 400,
          hunger: 80,
          happiness: 90,
          shiny: false,
          joinedAt: 900,
          lastPetAt: 0,
        },
      ],
      dex: { seen: [7], caught: [7], shiny: [] },
      progress: { idleMinutes: 42 },
      settings: { battleMode: 'manual', replaySpeed: 1, reducedMotion: false, soundMuted: false },
    };
    const migrated = migrate(v3);
    expect(migrated.version).toBe(4);
    expect(migrated.party).toEqual([]);
  });

  it('drops party entries that no longer match residents', () => {
    const raw = { residents: [{ speciesId: 7, level: 7 }], party: [0, 3, 0, -1] };
    const migrated = migrate(raw);
    expect(migrated.party).toEqual([0]);
  });
});
