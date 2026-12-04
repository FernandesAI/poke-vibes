import { createStore, get, set } from 'idb-keyval';
import type { CacheEntry, PokeApiCache } from './pokeapi';

const store = createStore('poke-vibes-api-cache', 'entries');

export class IdbPokeApiCache implements PokeApiCache {
  async get<T>(key: string): Promise<CacheEntry<T> | undefined> {
    return (await get<CacheEntry<T>>(key, store)) ?? undefined;
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    await set(key, entry, store);
  }
}
