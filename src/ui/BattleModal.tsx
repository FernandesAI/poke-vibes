import { useEffect, useRef, useState } from 'preact/hooks';
import { game } from '../game';
import type { BattleCombatant, BattleState } from '../systems/battle';
import { expReward, hpStage, STATUS_CHIP, wildCaptureChance } from '../systems/battle';
import {
  IMPACT_LIFETIME_MS as FX_LIFE,
  impactEffect,
  INTRO_DURATION_MS,
  LUNGE_DURATION_MS,
  lungeClass,
  PROJECTILE_DURATION_MS,
  projectileFx,
  recoilClass,
  RECOIL_DURATION_MS,
  shakeClass,
  skyGradient,
  skyPalette,
  typeColor,
  type ImpactEffect,
} from '../systems/cinematics';
import { animatedSpriteUrl, markShowdownMissing, staticSpriteUrl } from '../sprites/fallback';
import { goItemUrl, goTypeIconUrl } from '../sprites/go';
import { locomotionOf } from '../data/pokedex';
import { movementPersonality } from '../systems/personality';
import { battleInfoWidth, battlePlacement } from './battleLayout';

function spriteSizes(stageWidth: number, speciesId: number, ally: boolean): { size: number; plate: Record<string, string>; platform: Record<string, string> } {
  const { size, scale, sprite } = battlePlacement(stageWidth, speciesId, ally);
  const platW = Math.round((ally ? 168 : 150) * scale);
  const platH = Math.round((ally ? 34 : 30) * scale);
  const overlap = Math.round((ally ? 18 : 24) * scale);
  return {
    size,
    plate: { top: `${sprite.top}px`, left: `${sprite.left}px` },
    platform: { width: `${platW}px`, height: `${platH}px`, marginTop: `-${overlap}px` },
  };
}

interface FloatingFx {
  id: number;
  side: 'foe' | 'ally';
  kind: 'hit' | 'crit';
  magnitude: number;
  damage: number;
  moveType: string;
  projectile: boolean;
}

function TypeChip({ type }: { type: string }) {
  const icon = goTypeIconUrl(type);
  return (
    <span class="type-chip" style={{ background: typeColor(type) } as Record<string, string>}>
      {icon && <img class="type-chip-icon" src={icon} alt="" loading="lazy" aria-hidden="true" />}
      {type.toUpperCase()}
    </span>
  );
}

function BattleInfo({ combatant, ally, infoWidth }: { combatant: BattleCombatant; ally: boolean; infoWidth: number }) {
  const pct = Math.max(0, (combatant.hp / combatant.maxHp) * 100);
  return (
    <div class={`battle-info ${ally ? 'ally-info' : 'foe-info'}`} style={({ width: `${infoWidth}px` } as Record<string, string>)}>
      <strong>
        {combatant.name} <span class="battle-lv">Lv {combatant.level}</span>
        {combatant.status && (
          <span class={`battle-status status-${combatant.status}`}>{STATUS_CHIP[combatant.status]}</span>
        )}
      </strong>
      <div class="type-chips">
        {combatant.types.slice(0, 2).map((type) => (
          <TypeChip key={type} type={type} />
        ))}
      </div>
      <div class="bar hp">
        <div class={`fill stage-${hpStage(pct)}`} style={{ width: `${pct}%` }} />
      </div>
      <span class="battle-hp">
        {Math.round(pct)}%
      </span>
    </div>
  );
}

function BattleSprite({ combatant, ally, resting, stageWidth, lunge, recoil }: { combatant: BattleCombatant; ally: boolean; resting: boolean; stageWidth: number; lunge?: string | null; recoil?: string | null }) {
  const { size, plate, platform } = spriteSizes(stageWidth, combatant.speciesId, ally);
  const profile = locomotionOf(combatant.speciesId);
  const view = ally ? 'back' : 'front';
  const img = (
    <img
      src={animatedSpriteUrl(combatant.speciesId, combatant.shiny, view)}
      alt={combatant.name}
      class={`${combatant.shiny ? 'shiny' : ''} ${resting ? 'resting-fade' : ''}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      onError={(e) => {
        const el = e.target as HTMLImageElement;
        markShowdownMissing(combatant.speciesId, combatant.shiny, view);
        const fallbackSrc = staticSpriteUrl(combatant.speciesId, combatant.shiny);
        if (el.src !== fallbackSrc) el.src = fallbackSrc;
      }}
    />
  );
  const tempo = movementPersonality(combatant.speciesId).tempo;
  const idlePeriod =
    profile === 'flyer' ? 0.72 : profile === 'floater' ? 2.6 : profile === 'swimmer' ? 2.2 : 3.4;
  const layerStyle = { animationDuration: `${(idlePeriod / tempo).toFixed(3)}s` };
  const body =
    profile === 'flyer' ? (
      <span class="flap-layer" style={layerStyle} aria-hidden="true">{img}</span>
    ) : profile === 'floater' ? (
      <span class="hover-layer" style={layerStyle} aria-hidden="true">{img}</span>
    ) : profile === 'swimmer' ? (
      <span class="sway-layer" style={layerStyle} aria-hidden="true">{img}</span>
    ) : profile === 'walker' || profile === 'hopper' ? (
      <span class="ground-layer" style={layerStyle} aria-hidden="true">{img}</span>
    ) : (
      img
    );
  return (
    <div class={`battle-plate ${ally ? 'ally-plate' : 'foe-plate'} ${lunge ?? ''} ${recoil ?? ''}`} style={plate}>
      {body}
      <span class="battle-platform" aria-hidden="true" style={platform} />
    </div>
  );
}

export function BattleModal({ battle }: { battle: BattleState }) {
  const [auto, setAuto] = useState(false);
  const [intro, setIntro] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [fx, setFx] = useState<FloatingFx | null>(null);
  const [lunge, setLunge] = useState<{ cls: string; id: number } | null>(null);
  const [recoil, setRecoil] = useState<{ cls: string; side: 'foe' | 'ally'; id: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState(448);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageWidth(el.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const prevHp = useRef<{ wild: number; player: number } | null>(null);
  const prevAttackSeq = useRef(0);

  useEffect(() => {
    const zoom = window.setTimeout(() => setZoomed(true), 60);
    const ready = window.setTimeout(() => setIntro(false), INTRO_DURATION_MS);
    return () => {
      window.clearTimeout(zoom);
      window.clearTimeout(ready);
    };
  }, []);

  useEffect(() => {
    if (!intro) {
      const prev = prevHp.current;
      prevHp.current = { wild: battle.wild.hp, player: battle.player.hp };
      const seq = battle.lastAttack?.seq ?? 0;
      const attack = seq !== prevAttackSeq.current ? battle.lastAttack : null;
      prevAttackSeq.current = seq;
      if (!prev) return;
      if (attack) {
        setLunge({ cls: lungeClass(attack.by), id: Date.now() });
      }
      const crit = battle.log[battle.log.length - 1] === 'A critical hit!';
      let next: FloatingFx | null = null;
      if (battle.wild.hp < prev.wild) {
        const effect: ImpactEffect | null = impactEffect(prev.wild, battle.wild.hp, crit);
        if (effect) {
          const byPlayer = attack?.by === 'player';
          next = { ...effect, side: 'foe', id: Date.now(), moveType: byPlayer && attack ? attack.moveType : battle.player.types[0] ?? 'normal', projectile: byPlayer };
        }
      } else if (battle.player.hp < prev.player) {
        const effect = impactEffect(prev.player, battle.player.hp, crit);
        if (effect) {
          const byWild = attack?.by === 'wild';
          next = { ...effect, side: 'ally', id: Date.now(), moveType: byWild && attack ? attack.moveType : battle.wild.types[0] ?? 'normal', projectile: byWild };
        }
      }
      if (next) {
        setFx(next);
        const cls = recoilClass(next.magnitude, next.kind === 'crit');
        if (cls) setRecoil({ cls, side: next.side, id: next.id });
      }
    } else {
      prevHp.current = { wild: battle.wild.hp, player: battle.player.hp };
    }
  }, [battle, intro]);

  useEffect(() => {
    if (!fx) return;
    const life = fx.projectile ? PROJECTILE_DURATION_MS + FX_LIFE : FX_LIFE;
    const id = window.setTimeout(() => setFx(null), life);
    return () => window.clearTimeout(id);
  }, [fx]);

  useEffect(() => {
    if (!lunge) return;
    const id = window.setTimeout(() => setLunge(null), LUNGE_DURATION_MS);
    return () => window.clearTimeout(id);
  }, [lunge]);

  useEffect(() => {
    if (!recoil) return;
    const id = window.setTimeout(() => setRecoil(null), RECOIL_DURATION_MS);
    return () => window.clearTimeout(id);
  }, [recoil]);

  useEffect(() => {
    if (!auto || battle.over || intro) return;
    const id = window.setInterval(() => game.battleAutoStep(), 900);
    return () => window.clearInterval(id);
  }, [auto, battle.over, intro]);

  const balls = game.getSnapshot().save.resources.pokeBalls;
  const partyView = game.battlePartyView();
  const outcome = battle.outcome;
  const resting = !battle.over && battle.wildFainted;
  const cinematic = intro || resting || battle.over;
  const sky = skyGradient(skyPalette(new Date().getHours()));
  const shake = fx ? shakeClass(fx.magnitude, fx.kind === 'crit') : null;
  const foeImpact = fx?.side === 'foe' ? fx : null;
  const allyImpact = fx?.side === 'ally' ? fx : null;
  const fxProjectile = fx?.projectile ? projectileFx(fx.moveType) : null;
  const stageStyle = {
    background: sky,
    ...(fx?.projectile ? ({ '--shake-delay': `${PROJECTILE_DURATION_MS}ms` } as Record<string, string>) : {}),
  };

  const message = battle.over
    ? outcome === 'caught'
      ? 'Gotcha! The new friend joins your sanctuary.'
      : outcome === 'won'
        ? 'The spar is over \u2014 your friend is beaming!'
        : outcome === 'ran'
          ? 'You got away safely.'
          : 'The Ranger calls it \u2014 time to rest.'
    : resting
      ? `${battle.wild.name} is resting peacefully \u2014 throw a Pok\u00e9 Ball to welcome it, or let it be.`
      : intro
        ? 'A wild visitor approaches\u2026'
        : auto
          ? 'Auto training is on \u2014 sit back and watch.'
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

        <div
          ref={stageRef}
          class={`battle-stage ${intro ? 'stage-intro' : ''} ${shake ?? ''} ${cinematic ? 'stage-cinematic' : ''} ${battle.over && outcome === 'caught' ? 'stage-caught' : ''}`}
          style={stageStyle}
          onClick={() => intro && setIntro(false)}
        >
          <span class="letterbox letterbox-top" aria-hidden="true" />
          <span class="letterbox letterbox-bottom" aria-hidden="true" />
          <span class={`camera-inner ${zoomed ? 'camera-in' : 'camera-out'}`}>
            <BattleSprite combatant={battle.wild} ally={false} resting={resting} stageWidth={stageWidth} lunge={lunge?.cls === 'lunge-foe' ? lunge.cls : null} recoil={recoil?.side === 'foe' ? recoil.cls : null} />
            <BattleSprite combatant={battle.player} ally={true} resting={battle.over && outcome === 'lost'} stageWidth={stageWidth} lunge={lunge?.cls === 'lunge-ally' ? lunge.cls : null} recoil={recoil?.side === 'ally' ? recoil.cls : null} />
          </span>
          <BattleInfo combatant={battle.wild} ally={false} infoWidth={battleInfoWidth(stageWidth)} />
          <BattleInfo combatant={battle.player} ally={true} infoWidth={battleInfoWidth(stageWidth)} />
          <span class="ball-arc" aria-hidden="true" />
          <span class="flash-burst" aria-hidden="true" />
          {battle.over && outcome === 'won' && (
            <span key={`exp-${battle.log.length}`} class="exp-float" aria-hidden="true">
              +{expReward(battle.wild)} exp
            </span>
          )}
          {battle.over && outcome === 'caught' && (
            <div class="capture-ceremony" aria-hidden="true">
              <span class="ceremony-ball" />
              <span class={`ceremony-stars${battle.wild.shiny ? ' gold' : ''}`}>
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>
          )}
          {foeImpact && fxProjectile && (
            <span
              key={`proj-${foeImpact.id}`}
              class={`attack-projectile to-foe proj-${fxProjectile.shape}`}
              style={{ '--proj-color': fxProjectile.color } as Record<string, string>}
              aria-hidden="true"
            />
          )}
          {foeImpact && (
            <>
              <span
                key={`fx-${foeImpact.id}`}
                class={`battle-impact impact-${foeImpact.kind}`}
                style={{ '--fx-color': typeColor(foeImpact.moveType), right: '70px', top: '150px', '--fx-delay': foeImpact.projectile ? `${PROJECTILE_DURATION_MS}ms` : '0ms' } as Record<string, string>}
              />
              <span key={`dmg-${foeImpact.id}`} class="damage-float foe-damage" style={{ '--mag': `${foeImpact.magnitude}`, '--fx-delay': foeImpact.projectile ? `${PROJECTILE_DURATION_MS}ms` : '0ms' } as Record<string, string>}>
                -{foeImpact.damage}
              </span>
            </>
          )}
          {allyImpact && fxProjectile && (
            <span
              key={`proj-${allyImpact.id}`}
              class={`attack-projectile to-ally proj-${fxProjectile.shape}`}
              style={{ '--proj-color': fxProjectile.color } as Record<string, string>}
              aria-hidden="true"
            />
          )}
          {allyImpact && (
            <>
              <span
                key={`fx-${allyImpact.id}`}
                class={`battle-impact impact-${allyImpact.kind}`}
                style={{ '--fx-color': typeColor(allyImpact.moveType), left: '80px', bottom: '110px', '--fx-delay': allyImpact.projectile ? `${PROJECTILE_DURATION_MS}ms` : '0ms' } as Record<string, string>}
              />
              <span key={`dmg-${allyImpact.id}`} class="damage-float ally-damage" style={{ '--mag': `${allyImpact.magnitude}`, '--fx-delay': allyImpact.projectile ? `${PROJECTILE_DURATION_MS}ms` : '0ms' } as Record<string, string>}>
                -{allyImpact.damage}
              </span>
            </>
          )}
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
            <div class="move-grid">
              {!resting &&
                battle.player.moves.map((move, i) => (
                  <button
                    key={move.id}
                    class="move-btn"
                    style={{ '--move-color': typeColor(move.type), '--i': `${i}` } as Record<string, string>}
                    disabled={auto || intro}
                    onClick={() => game.battleAction({ kind: 'move', index: i })}
                  >
                    <span class="move-name">{move.name}</span>
                    <span class="move-power">
                      {move.power} · {move.type}
                    </span>
                  </button>
                ))}
            </div>
            <div class="utility-row">
              {!resting &&
                partyView.length > 1 &&
                partyView.map((member) => (
                  <button
                    key={member.index}
                    class={member.active ? 'party-slot party-active' : 'party-slot'}
                    disabled={auto || intro || member.active}
                    onClick={() => game.battleAction({ kind: 'switch', index: member.index })}
                  >
                    {member.active ? `${member.name} is out` : `Switch: ${member.name}`}
                    <span class="move-power">Lv {member.level}</span>
                  </button>
                ))}
              <button
                class="utility-btn ball-btn"
                disabled={auto || intro || balls <= 0}
                onClick={() => game.battleAction({ kind: 'ball' })}
              >
                <img class="ball-btn-icon" src={goItemUrl('pokeball_sprite')} alt="" aria-hidden="true" loading="lazy" />
                Throw Ball <span class="move-power">×{balls} · ≈{Math.round(wildCaptureChance(battle.wild) * 100)}%</span>
              </button>
              <button class="utility-btn" disabled={auto || intro} onClick={() => game.battleAction({ kind: 'run' })}>
                {resting ? 'Let it rest' : 'Run'}
              </button>
              <button class={auto ? 'utility-btn auto-on' : 'utility-btn'} onClick={() => setAuto((a) => !a)}>
                {auto ? 'Auto: ON' : 'Auto: OFF'}
              </button>
            </div>
          </div>
        )}

        {!battle.over && <p class="battle-hint">Fainting is never scary here \u2014 a fainted friend just takes a rest.</p>}
      </div>
    </div>
  );
}

