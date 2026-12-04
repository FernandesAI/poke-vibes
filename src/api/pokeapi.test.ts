import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryPokeApiCache, PokeApiClient, PokeApiError } from './pokeapi';

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...init.headers },
    ...init,
  });
}

describe('PokeApiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches and caches responses', async () => {
    const fetchImpl = vi.fn().mockImplementation(() => Promise.resolve(jsonResponse({ name: 'bulbasaur' })));
    const cache = new MemoryPokeApiCache();
    const client = new PokeApiClient({ fetchImpl, cache });

    const first = await client.get<{ name: string }>('/pokemon-species/1');
    const second = await client.get<{ name: string }>('/pokemon-species/1');

    expect(first.name).toBe('bulbasaur');
    expect(second.name).toBe('bulbasaur');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(await cache.get('https://pokeapi.co/api/v2/pokemon-species/1')).toBeDefined();
  });

  it('sends If-None-Match and honors 304 responses', async () => {
    const cache = new MemoryPokeApiCache();
    await cache.set('https://pokeapi.co/api/v2/pokemon-species/1', {
      data: { name: 'bulbasaur' },
      etag: 'W/"abc"',
      fetchedAt: 1,
    });
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 304, headers: { ETag: 'W/"abc"' } }));
    const client = new PokeApiClient({ fetchImpl, cache });

    const result = await client.get<{ name: string }>('/pokemon-species/1');
    expect(result.name).toBe('bulbasaur');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[1]?.headers).toMatchObject({ 'If-None-Match': 'W/"abc"' });
  });

  it('deduplicates concurrent requests', async () => {
    const fetchImpl = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(jsonResponse({ ok: true })), 10);
        }),
    );
    const client = new PokeApiClient({ fetchImpl });
    const [a, b] = await Promise.all([client.get('/pokemon/1'), client.get('/pokemon/1')]);
    expect(a).toEqual(b);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('retries on 500 then succeeds', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('boom', { status: 500 }))
      .mockResolvedValue(jsonResponse({ name: 'ivysaur' }));
    const client = new PokeApiClient({ fetchImpl, initialBackoffMs: 1 });

    const result = await client.get<{ name: string }>('/pokemon-species/2');
    expect(result.name).toBe('ivysaur');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry on 404 and surfaces a PokeApiError', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('nope', { status: 404 }));
    const client = new PokeApiClient({ fetchImpl });

    await expect(client.get('/pokemon/99999')).rejects.toMatchObject({
      name: 'PokeApiError',
      status: 404,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('serves stale cache when the network fails completely', async () => {
    const cache = new MemoryPokeApiCache();
    await cache.set('https://pokeapi.co/api/v2/pokemon-species/3', {
      data: { name: 'venusaur' },
      etag: null,
      fetchedAt: 1,
    });
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('network down'));
    const client = new PokeApiClient({ fetchImpl, cache, initialBackoffMs: 1 });

    const result = await client.get<{ name: string }>('/pokemon-species/3');
    expect(result.name).toBe('venusaur');
  });

  it('throws when there is no cache and the network fails', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError('network down'));
    const client = new PokeApiClient({ fetchImpl, initialBackoffMs: 1, maxRetries: 1 });

    await expect(client.get('/pokemon-species/4')).rejects.toBeInstanceOf(TypeError);
  });

  it('normalizes paths and passes through absolute urls', () => {
    const client = new PokeApiClient();
    expect(client.canonicalKey('/pokemon/1')).toBe('https://pokeapi.co/api/v2/pokemon/1');
    expect(client.canonicalKey('pokemon/1')).toBe('https://pokeapi.co/api/v2/pokemon/1');
    expect(client.canonicalKey('https://pokeapi.co/api/v2/pokemon/2')).toBe(
      'https://pokeapi.co/api/v2/pokemon/2',
    );
  });

  it('rejects unexpected client errors without retry', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('bad', { status: 418 }));
    const client = new PokeApiClient({ fetchImpl });
    await expect(client.get('/pokemon/1')).rejects.toBeInstanceOf(PokeApiError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
