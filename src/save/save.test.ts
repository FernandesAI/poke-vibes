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
    expect(save.version).toBe(1);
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
    expect(save.version).toBe(1);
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
        happiness: 120,
        shiny: false,
        joinedAt: 1,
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
      version: 999,
      residents: [{ speciesId: -5 }, 'junk', { speciesId: 25, level: 9999 }],
      dex: { seen: [0, 25, 'x', 6.5, 99999] },
      resources: { pokeBalls: -3 },
      settings: { battleMode: 'hardcore', replaySpeed: -1 },
    });
    expect(save.version).toBe(1);
    expect(save.residents).toHaveLength(1);
    expect(save.residents[0]?.speciesId).toBe(25);
    expect(save.residents[0]?.level).toBe(5);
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
