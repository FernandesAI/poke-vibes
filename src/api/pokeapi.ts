export interface CacheEntry<T> {
  data: T;
  etag: string | null;
  fetchedAt: number;
}

export interface PokeApiCache {
  get<T>(key: string): Promise<CacheEntry<T> | undefined>;
  set<T>(key: string, entry: CacheEntry<T>): Promise<void>;
}

export class MemoryPokeApiCache implements PokeApiCache {
  private map = new Map<string, CacheEntry<unknown>>();

  async get<T>(key: string): Promise<CacheEntry<T> | undefined> {
    return this.map.get(key) as CacheEntry<T> | undefined;
  }

  async set<T>(key: string, entry: CacheEntry<T>): Promise<void> {
    this.map.set(key, entry as CacheEntry<unknown>);
  }
}

export class PokeApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'PokeApiError';
  }
}

export interface PokeApiClientOptions {
  baseUrl?: string;
  cache?: PokeApiCache;
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  initialBackoffMs?: number;
}

const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_INITIAL_BACKOFF_MS = 500;

export class PokeApiClient {
  private readonly inflight = new Map<string, Promise<unknown>>();

  constructor(private readonly options: PokeApiClientOptions = {}) {}

  private get baseUrl(): string {
    return this.options.baseUrl ?? 'https://pokeapi.co/api/v2';
  }

  private get cache(): PokeApiCache {
    return this.options.cache ?? new MemoryPokeApiCache();
  }

  private get fetchImpl(): typeof fetch {
    return this.options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  canonicalKey(pathOrUrl: string): string {
    if (pathOrUrl.startsWith('http')) return pathOrUrl;
    return `${this.baseUrl}/${pathOrUrl.replace(/^\/+/, '')}`;
  }

  async get<T>(pathOrUrl: string): Promise<T> {
    const url = this.canonicalKey(pathOrUrl);
    const existing = this.inflight.get(url);
    if (existing) return existing as Promise<T>;

    const promise = this.request<T>(url).finally(() => {
      this.inflight.delete(url);
    });
    this.inflight.set(url, promise);
    return promise;
  }

  private async request<T>(url: string): Promise<T> {
    const maxRetries = this.options.maxRetries ?? DEFAULT_MAX_RETRIES;
    const initialBackoff = this.options.initialBackoffMs ?? DEFAULT_INITIAL_BACKOFF_MS;
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.attemptOnce<T>(url);
      } catch (error) {
        lastError = error;
        if (error instanceof PokeApiError && error.status !== null && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await delay(initialBackoff * 2 ** attempt + Math.random() * 100);
        }
      }
    }
    const stale = await this.cache.get<T>(url);
    if (stale) return stale.data;
    throw lastError;
  }

  private async attemptOnce<T>(url: string): Promise<T> {
    const cached = await this.cache.get<T>(url);
    const headers: HeadersInit = {};
    if (cached?.etag) headers['If-None-Match'] = cached.etag;

    const response = await this.fetchImpl(url, { headers });

    if (response.status === 304 && cached) {
      const refreshed: CacheEntry<T> = { ...cached, fetchedAt: Date.now() };
      await this.cache.set(url, refreshed);
      return cached.data;
    }

    if (!response.ok) {
      throw new PokeApiError(`PokeAPI request failed: ${response.status} ${url}`, response.status);
    }

    const etag = response.headers.get('ETag');
    const data = (await response.json()) as T;
    await this.cache.set(url, { data, etag, fetchedAt: Date.now() });
    return data;
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
