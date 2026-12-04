import { useEffect, useState } from 'preact/hooks';
import { game } from '../game';
import type { BattleCombatant, BattleState } from '../systems/battle';
import { spriteUrls } from '../sprites/registry';

function CombatantCard({ combatant, ally }: { combatant: BattleCombatant; ally: boolean }) {
  const pct = Math.max(0, (combatant.hp / combatant.maxHp) * 100);
  return (
    <div class={`battle-card ${ally ? 'ally' : 'foe'}`}>
      <img src={spriteUrls.showdown(combatant.speciesId)} alt={combatant.name} class={combatant.shiny ? 'shiny' : ''} />
      <div class="battle-card-info">
        <strong>
          {combatant.name} <span class="battle-lv">Lv {combatant.level}</span>
        </strong>
        <div class="bar hp">
          <div class="fill" style={{ width: `${pct}%` }} />
        </div>
        <span class="battle-hp">
          {combatant.hp}/{combatant.maxHp}
        </span>
      </div>
    </div>
  );
}

export function BattleModal({ battle }: { battle: BattleState }) {
  const [auto, setAuto] = useState(false);

  useEffect(() => {
    if (!auto || battle.over) return;
    const id = window.setInterval(() => game.battleAutoStep(), 900);
    return () => window.clearInterval(id);
  }, [auto, battle.over]);

  const balls = game.getSnapshot().save.resources.pokeBalls;
  const outcome = battle.outcome;

  return (
    <div class="modal-backdrop">
      <div class="modal battle-modal">
        <div class="modal-head">
          <h2>Wild encounter</h2>
          <button class="close" onClick={() => game.dismissBattle()} aria-label="Close">
            ✕
          </button>
        </div>

        <div class="battle-arena">
          <CombatantCard combatant={battle.wild} ally={false} />
          <span class="battle-vs">vs</span>
          <CombatantCard combatant={battle.player} ally={true} />
        </div>

        <div class="battle-log">
          {battle.log.slice(-6).map((line, i) => (
            <p key={`${i}-${line}`}>{line}</p>
          ))}
        </div>

        {battle.over ? (
          <div class="battle-actions">
            <button onClick={() => game.dismissBattle()}>
              {outcome === 'caught'
                ? 'Welcome the new friend!'
                : outcome === 'won'
                  ? 'Great spar!'
                  : outcome === 'ran'
                    ? 'Phew!'
                    : 'Take a rest'}
            </button>
          </div>
        ) : (
          <div class="battle-actions">
            {battle.player.moves.map((move, i) => (
              <button key={move.id} disabled={auto} onClick={() => game.battleAction({ kind: 'move', index: i })}>
                {move.name}
                <span class="move-power">
                  {move.power} · {move.type}
                </span>
              </button>
            ))}
            <button disabled={auto || balls <= 0} onClick={() => game.battleAction({ kind: 'ball' })}>
              Throw Ball <span class="move-power">×{balls}</span>
            </button>
            <button disabled={auto} onClick={() => game.battleAction({ kind: 'run' })}>
              Run
            </button>
            <button class={auto ? 'auto-on' : ''} onClick={() => setAuto((a) => !a)}>
              {auto ? 'Auto: ON' : 'Auto: OFF'}
            </button>
          </div>
        )}

        {!battle.over && <p class="battle-hint">Fainting is never scary here — a fainted friend just takes a rest.</p>}
      </div>
    </div>
  );
}
