import { useEffect, useState } from 'preact/hooks';
import { game } from '../game';
import type { BattleCombatant, BattleState } from '../systems/battle';
import { hpStage, STATUS_CHIP } from '../systems/battle';
import { spriteUrls } from '../sprites/registry';
import { spriteScale } from '../data/pokedex';

const FOE_BASE = 120;
const ALLY_BASE = 136;
const FOE_FEET = 194;

function spriteSizes(speciesId: number, ally: boolean): { size: number; plate: Record<string, string>; platform: Record<string, string> } {
  const scale = spriteScale(speciesId);
  const size = Math.round((ally ? ALLY_BASE : FOE_BASE) * scale);
  const platW = Math.round((ally ? 168 : 150) * scale);
  const platH = Math.round((ally ? 34 : 30) * scale);
  const overlap = Math.round((ally ? 18 : 24) * scale);
  const plate: Record<string, string> = ally
    ? { bottom: '8px', left: '16px' }
    : { top: `${Math.max(64, FOE_FEET - size - Math.round(6 * scale))}px`, right: '22px' };
  return {
    size,
    plate,
    platform: { width: `${platW}px`, height: `${platH}px`, marginTop: `-${overlap}px` },
  };
}

function BattleInfo({ combatant, ally }: { combatant: BattleCombatant; ally: boolean }) {
  const pct = Math.max(0, (combatant.hp / combatant.maxHp) * 100);
  return (
    <div class={`battle-info ${ally ? 'ally-info' : 'foe-info'}`}>
      <strong>
        {combatant.name} <span class="battle-lv">Lv {combatant.level}</span>
        {combatant.status && (
          <span class={`battle-status status-${combatant.status}`}>{STATUS_CHIP[combatant.status]}</span>
        )}
      </strong>
      <div class="bar hp">
        <div class={`fill stage-${hpStage(pct)}`} style={{ width: `${pct}%` }} />
      </div>
      {ally && (
        <span class="battle-hp">
          {combatant.hp}/{combatant.maxHp}
        </span>
      )}
    </div>
  );
}

function BattleSprite({ combatant, ally }: { combatant: BattleCombatant; ally: boolean }) {
  const { size, plate, platform } = spriteSizes(combatant.speciesId, ally);
  return (
    <div class={`battle-plate ${ally ? 'ally-plate' : 'foe-plate'}`} style={plate}>
      <img
        src={spriteUrls.showdownView(combatant.speciesId, combatant.shiny, ally ? 'back' : 'front')}
        alt={combatant.name}
        class={combatant.shiny ? 'shiny' : ''}
        style={{ width: `${size}px`, height: `${size}px` }}
      />
      <span class="battle-platform" aria-hidden="true" style={platform} />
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
  const resting = !battle.over && battle.wildFainted;
  const message = battle.over
    ? outcome === 'caught'
      ? 'Gotcha! The new friend joins your sanctuary.'
      : outcome === 'won'
        ? 'The spar is over — your friend is beaming!'
        : outcome === 'ran'
          ? 'You got away safely.'
          : 'The Ranger calls it — time to rest.'
    : resting
      ? `${battle.wild.name} is resting peacefully — throw a Poké Ball to welcome it, or let it be.`
      : auto
        ? 'Auto training is on — sit back and watch.'
        : `What will ${battle.player.name} do?`;

  return (
    <div class="modal-backdrop">
      <div class="modal battle-modal">
        <div class="modal-head">
          <h2>Wild encounter</h2>
          <button class="close" onClick={() => game.dismissBattle()} aria-label="Close">
            ✕
          </button>
        </div>

        <div class="battle-stage">
          <BattleInfo combatant={battle.wild} ally={false} />
          <BattleSprite combatant={battle.wild} ally={false} />
          <BattleSprite combatant={battle.player} ally={true} />
          <BattleInfo combatant={battle.player} ally={true} />
        </div>

        <div class="battle-message">{message}</div>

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
            {!resting &&
              battle.player.moves.map((move, i) => (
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
              {resting ? 'Let it rest' : 'Run'}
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
