import { useEffect, useState } from 'preact/hooks';
import { game, useGame } from './game';
import { formatDuration } from './ui/format';
import { StarterScreen } from './ui/StarterScreen';
import { SanctuaryScene } from './ui/SanctuaryScene';
import { Hud } from './ui/Hud';
import { DexPanel } from './ui/DexPanel';
import { PartyPanel } from './ui/PartyPanel';
import { Toasts } from './ui/Toasts';
import { EvolutionOverlay } from './ui/EvolutionOverlay';
import { BattleModal } from './ui/BattleModal';
import { DevPanel } from './ui/DevPanel';
import { goItemUrl } from './sprites/go';
import type { SimEvent } from './systems/simulation';

export function App() {
  const snapshot = useGame();
  const [dexOpen, setDexOpen] = useState(false);
  const [partyOpen, setPartyOpen] = useState(false);
  const [evoEvent, setEvoEvent] = useState<Extract<SimEvent, { type: 'evolution' }> | null>(null);
  const [seenEventKeys, setSeenEventKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    void game.start();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') game.stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      game.stop();
    };
  }, []);

  useEffect(() => {
    for (const event of snapshot.events) {
      if (event.type !== 'evolution') continue;
      const key = `${event.fromSpecies}-${event.toSpecies}-${event.residentIndex}`;
      if (seenEventKeys.has(key)) continue;
      setSeenEventKeys((prev) => new Set(prev).add(key));
      setEvoEvent(event);
    }
  }, [snapshot.events, seenEventKeys]);

  if (!snapshot.ready) {
    return <p class="loading">Loading sanctuary…</p>;
  }

  if (!snapshot.save.trainer.starterSpeciesId) {
    return <StarterScreen />;
  }

  const { save } = snapshot;
  const summary = snapshot.offlineSummary;

  return (
    <div class="app-frame">
      <header>
        <h1>poke-vibes</h1>
        <p>
          Your sanctuary · {save.dex.caught.length} caught · idle for{' '}
          {formatDuration(save.progress.idleMinutes)}
        </p>
        <div class="res-chips">
          <span class="res-chip" title="PokéDollars">
            ₽{save.resources.pokeDollars}
          </span>
          <span class="res-chip" title="Poké Balls">
            <img src={goItemUrl('pokeball_sprite')} alt="" aria-hidden="true" loading="lazy" />
            {save.resources.pokeBalls}
          </span>
        </div>
      </header>

      {summary && summary.awayMinutes >= 1 && (
        <div class="away-overlay" onClick={() => game.dismissOfflineSummary()}>
          <div
            class="card away-card"
            onClick={(e) => {
              e.stopPropagation();
            }}
          >
            <h2>While you were away</h2>
            <dl>
              <div class="stat">
                <dt>Away</dt>
                <dd>{formatDuration(summary.awayMinutes)}</dd>
              </div>
              <div class="stat">
                <dt>Progress credited</dt>
                <dd>{formatDuration(summary.creditedMinutes)}</dd>
              </div>
              <div class="stat">
                <dt>Berries harvested</dt>
                <dd>+{summary.berriesHarvested}</dd>
              </div>
              <div class="stat">
                <dt>Levels gained</dt>
                <dd>+{summary.levelsGained}</dd>
              </div>
              <div class="stat">
                <dt>Evolution friends</dt>
                <dd>{summary.evolutions.length}</dd>
              </div>
              <div class="stat">
                <dt>PokéDollars found</dt>
                <dd>+{summary.pokeDollarsGained}</dd>
              </div>
            </dl>
            <button onClick={() => game.dismissOfflineSummary()}>Nice!</button>
          </div>
        </div>
      )}

      <div class="stage">
        <SanctuaryScene save={save} />
        <Toasts events={snapshot.events} />
        <Hud save={save} />
        <DevPanel save={save} />

        <div class="actions">
          <button onClick={() => setPartyOpen(true)}>Battle party</button>
          <button onClick={() => setDexOpen(true)}>Open Pokédex</button>
          <button
            onClick={() => {
              const blob = new Blob([game.exportSave()], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'poke-vibes-save.json';
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export save
          </button>
        </div>
      </div>

      {dexOpen && <DexPanel save={save} onClose={() => setDexOpen(false)} />}
      {partyOpen && <PartyPanel save={save} onClose={() => setPartyOpen(false)} />}
      {snapshot.battle && <BattleModal battle={snapshot.battle} />}
      {evoEvent && (
        <EvolutionOverlay
          fromSpecies={evoEvent.fromSpecies}
          toSpecies={evoEvent.toSpecies}
          onDone={() => setEvoEvent(null)}
        />
      )}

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
          project, and Pokémon GO sprite assets by{' '}
          <a href="https://github.com/PokeMiners/pogo_assets" target="_blank" rel="noreferrer">
            PokeMiners
          </a>
          . Pokémon and Pokémon character names are trademarks of Nintendo, Creatures Inc. and GAME
          FREAK Inc.
        </p>
      </footer>
    </div>
  );
}
