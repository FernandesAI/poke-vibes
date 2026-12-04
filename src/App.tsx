import { useEffect, useState } from 'preact/hooks';
import { bootstrapGame, pokeApi, saveManager } from './game';
import type { OfflineSummary } from './engine/catchup';
import type { SaveData } from './save/save';

interface ApiStatus {
  state: 'checking' | 'online' | 'offline';
  sampleName?: string;
}

export function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const [summary, setSummary] = useState<OfflineSummary | null>(null);
  const [api, setApi] = useState<ApiStatus>({ state: 'checking' });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void saveManager.persist();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    bootstrapGame(
      (next) => {
        if (!disposed) setSave({ ...next });
      },
      (s) => {
        if (!disposed) setSummary(s);
      },
    ).then(() => {
      if (!disposed) setReady(true);
    });
    pokeApi
      .get<{ name: string }>('/pokemon-species/1')
      .then((species) => {
        if (!disposed) setApi({ state: 'online', sampleName: species.name });
      })
      .catch(() => {
        if (!disposed) setApi({ state: 'offline' });
      });
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!save || !ready) {
    return <p>Loading sanctuary…</p>;
  }

  const exportSave = () => {
    const blob = new Blob([saveManager.export()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'poke-vibes-save.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <header>
        <h1>poke-vibes</h1>
        <p>A cozy idle sanctuary — watch, chill, come back later.</p>
      </header>

      {summary && summary.awayMinutes >= 1 && (
        <div class="card">
          <h2>While you were away</h2>
          <dl>
            <div class="stat">
              <dt>Away</dt>
              <dd>{formatDuration(summary.awayMinutes)}</dd>
            </div>
            <div class="stat">
              <dt>Progress credited (max 14 days)</dt>
              <dd>{formatDuration(summary.creditedMinutes)}</dd>
            </div>
            <div class="stat">
              <dt>PokéDollars found</dt>
              <dd>+{summary.pokeDollarsGained}</dd>
            </div>
          </dl>
        </div>
      )}

      <div class="card">
        <h2>Sanctuary</h2>
        <dl>
          <div class="stat">
            <dt>Residents</dt>
            <dd>{save.residents.length}</dd>
          </div>
          <div class="stat">
            <dt>Idle minutes lived</dt>
            <dd>{save.progress.idleMinutes}</dd>
          </div>
          <div class="stat">
            <dt>Poké Balls</dt>
            <dd>{save.resources.pokeBalls}</dd>
          </div>
          <div class="stat">
            <dt>PokéDollars</dt>
            <dd>{save.resources.pokeDollars}</dd>
          </div>
        </dl>
      </div>

      <div class="card">
        <h2>Foundations</h2>
        <dl>
          <div class="stat">
            <dt>Save system</dt>
            <dd>autosaving every 30s</dd>
          </div>
          <div class="stat">
            <dt>PokeAPI</dt>
            <dd>
              {api.state === 'checking' && 'checking…'}
              {api.state === 'online' && `online (sample: ${api.sampleName})`}
              {api.state === 'offline' && 'offline — cached/stale data will be used'}
            </dd>
          </div>
          <div class="stat">
            <dt>Offline catch-up</dt>
            <dd>Web Worker with sync fallback</dd>
          </div>
        </dl>
      </div>

      <button onClick={exportSave}>Export save</button>

      <footer>
        <p>
          Fan-made, non-commercial idle game. Data and sprites courtesy of{' '}
          <a href="https://pokeapi.co" target="_blank" rel="noreferrer">
            PokéAPI
          </a>{' '}
          and the{' '}
          <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noreferrer">
            PokeAPI/sprites
          </a>{' '}
          project. Pokémon and Pokémon character names are trademarks of Nintendo,
          Creatures Inc. and GAME FREAK Inc.
        </p>
      </footer>
    </div>
  );
}

function formatDuration(minutes: number): string {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
  return parts.join(' ');
}
