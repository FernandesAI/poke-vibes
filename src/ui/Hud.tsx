import { BERRIES, berryById } from '../data/berries';
import type { SaveData } from '../save/save';
import { expForNextLevel, expIntoLevel } from '../systems/exp';
import { canBuyBall, BALL_PILE_COST } from '../systems/balls';
import { etaLabel, nextPlotBerry, plotMinutesRemaining } from '../systems/plots';
import { SPECIES_SEED } from '../data/pokedex';
import { game } from '../game';

export function Hud({ save }: { save: SaveData }) {
  const berryLines = BERRIES.filter((b) => (save.resources.berries[b.id] ?? 0) > 0);
  const readyCount = save.foragePlots.filter((p) => !p.berry).length;

  return (
    <div class="hud">
      <div class="card">
        <h2>Residents</h2>
        {save.residents.map((resident, i) => {
          const seed = SPECIES_SEED[resident.speciesId];
          const name = resident.nickname ?? seed?.name ?? `#${resident.speciesId}`;
          const expInto = expIntoLevel(resident.exp, resident.level);
          const expNeed = expForNextLevel(resident.exp, resident.level);
          const progress = expInto + expNeed > 0 ? (expInto / (expInto + expNeed)) * 100 : 100;
          return (
            <div class="resident-row" key={i}>
              <strong>{name}</strong>
              <span>Lv {resident.level}</span>
              <div class="bars">
                <div class="bar hunger">
                  <div class="fill" style={{ width: `${resident.hunger}%` }} />
                </div>
                <div class="bar exp">
                  <div class="fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
              <span class="mood" title={`Happiness ${resident.happiness}`}>
                {resident.happiness >= 150 ? '😄' : resident.happiness >= 80 ? '🙂' : '😐'}
              </span>
            </div>
          );
        })}
        {save.residents.length === 0 && <p>No residents yet.</p>}
      </div>

      <div class="card">
        <h2>Forage</h2>
        <p class="plot-status">
          {save.foragePlots.length - readyCount}/{save.foragePlots.length} plots growing
          {readyCount > 0 ? ` · ${readyCount} respawning` : ''}
        </p>
        {save.foragePlots.map((plot) => {
          const eta = plotMinutesRemaining(plot);
          if (!plot.berry) {
            return (
              <div class="plot" key={plot.slot}>
                <span class="plot-icon">🌱</span>
                <span>{berryById(nextPlotBerry(plot.slot))?.name ?? nextPlotBerry(plot.slot)} · {eta !== null ? etaLabel(eta) : 'soon'}</span>
              </div>
            );
          }
          const seed = berryById(plot.berry);
          const grow = seed?.growMinutes ?? 60;
          const pct = Math.min(100, (plot.progress / grow) * 100);
          return (
            <div class="plot" key={plot.slot}>
              <span class="plot-icon">🫐</span>
              <span>{seed?.name ?? plot.berry}</span>
              {eta !== null && <span class="plot-eta">{etaLabel(eta)} left</span>}
              <div class="bar grow">
                <div class="fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div class="card">
        <h2>Bag</h2>
        {berryLines.length === 0 && <p>No berries yet — the plots are growing.</p>}
        {berryLines.map((b) => (
          <div class="stat" key={b.id}>
            <dt>{b.name}</dt>
            <dd>×{save.resources.berries[b.id]}</dd>
          </div>
        ))}
        <div class="stat">
          <dt>PokéDollars</dt>
          <dd>{save.resources.pokeDollars}</dd>
        </div>
        <div class="stat">
          <dt>Poké Balls</dt>
          <dd>
            {save.resources.pokeBalls}
            <button
              class="buy-ball"
              disabled={!canBuyBall(save.resources.pokeDollars)}
              onClick={() => game.buyBall()}
            >
              Buy · ₽{BALL_PILE_COST}
            </button>
          </dd>
        </div>
      </div>
    </div>
  );
}
