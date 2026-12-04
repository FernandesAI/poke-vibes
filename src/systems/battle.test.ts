import { describe, expect, it } from 'vitest';
import { mulberry32 } from './locomotion';
import {
  accuracyStageMultiplier,
  beginBattle,
  CATCH_BASE,
  catchChance,
  chooseAutoAction,
  CRIT_CHANCE,
  effectiveAttack,
  effectiveDefense,
  effectiveSpeed,
  canReceiveStatus,
  evasionStageMultiplier,
  expectedDamage,
  HIGH_CRIT_CHANCE,
  hpStage,
  makeCombatant,
  makeWildEncounter,
  maxHpAtLevel,
  moveEffectiveness,
  playerTurn,
  statAtLevel,
  statStageMultiplier,
  STATUS_CHIP,
  switchActive,
  MAX_STAGE,
  MIN_STAGE,
  type BattleMove,
  type BattleState,
} from './battle';

function fixedRng(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length] ?? 0.5;
}

function startedBattle(): BattleState {
  const player = makeCombatant(7, 10, false, 'Bubbles');
  const wild = makeCombatant(4, 5);
  return beginBattle(player, wild);
}

describe('stat scaling', () => {
  it('scales hp with the gen formula', () => {
    expect(maxHpAtLevel(39, 5)).toBe(18);
    expect(maxHpAtLevel(39, 100)).toBe(188);
  });

  it('scales other stats with the gen formula', () => {
    expect(statAtLevel(52, 5)).toBe(10);
    expect(statAtLevel(52, 100)).toBe(109);
  });

  it('builds a combatant with a tackle and a typed move', () => {
    const squirtle = makeCombatant(7, 5);
    expect(squirtle.types).toEqual(['water']);
    expect(squirtle.moves.map((m) => m.id)).toEqual(['tackle', 'water-gun']);
  });
});

describe('moveEffectiveness', () => {
  it('doubles and halves per the chart', () => {
    expect(moveEffectiveness('water', ['fire'])).toBe(2);
    expect(moveEffectiveness('water', ['grass'])).toBe(0.5);
    expect(moveEffectiveness('electric', ['water', 'flying'])).toBe(4);
    expect(moveEffectiveness('electric', ['ground'])).toBe(0);
  });

  it('resolves dark-type matchups from gen 2 onward', () => {
    expect(moveEffectiveness('dark', ['psychic'])).toBe(2);
    expect(moveEffectiveness('dark', ['ghost'])).toBe(2);
    expect(moveEffectiveness('fighting', ['dark'])).toBe(2);
    expect(moveEffectiveness('bug', ['dark'])).toBe(2);
    expect(moveEffectiveness('psychic', ['dark'])).toBe(0.5);
    expect(moveEffectiveness('ghost', ['dark'])).toBe(0.5);
    expect(moveEffectiveness('dark', ['dark'])).toBe(0.5);
  });

  it('resolves steel and fairy matchups from gen 6 onward', () => {
    expect(moveEffectiveness('fairy', ['dragon'])).toBe(2);
    expect(moveEffectiveness('fairy', ['fighting'])).toBe(2);
    expect(moveEffectiveness('fairy', ['dark'])).toBe(2);
    expect(moveEffectiveness('dragon', ['fairy'])).toBe(0);
    expect(moveEffectiveness('poison', ['fairy'])).toBe(2);
    expect(moveEffectiveness('steel', ['fairy'])).toBe(2);
    expect(moveEffectiveness('steel', ['ice', 'rock'])).toBe(4);
    expect(moveEffectiveness('fire', ['steel'])).toBe(2);
    expect(moveEffectiveness('fighting', ['steel'])).toBe(2);
    expect(moveEffectiveness('fairy', ['steel'])).toBe(0.5);
  });
});

describe('playerTurn', () => {
  it('deals damage and logs the exchange', () => {
    const state = startedBattle();
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(21), true);
    expect(next.wild.hp).toBeLessThan(next.wild.maxHp);
    expect(next.log.some((l) => l.includes('Tackle'))).toBe(true);
    expect(next.over).toBe(false);
  });

  it('stamps the last landing attack for vfx', () => {
    const state = startedBattle();
    expect(state.attackSeq).toBe(0);
    expect(state.lastAttack).toBeNull();
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(21), true);
    expect(next.attackSeq).toBeGreaterThan(0);
    expect(next.lastAttack?.seq).toBe(next.attackSeq);
    expect(['player', 'wild']).toContain(next.lastAttack?.by);
  });

  it('credits the player side when its attack ends the exchange', () => {
    const state = startedBattle();
    state.wild.hp = 1;
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(5), true);
    expect(next.wildFainted).toBe(true);
    expect(next.lastAttack?.by).toBe('player');
    expect(next.lastAttack?.seq).toBe(next.attackSeq);
  });

  it('rests the wild pokemon instead of ending when it faints', () => {
    const state = startedBattle();
    state.wild.hp = 1;
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(5), true);
    expect(next.wildFainted).toBe(true);
    expect(next.over).toBe(false);
    expect(next.outcome).toBeNull();
  });

  it('loses the turn when out of balls', () => {
    const state = startedBattle();
    const next = playerTurn(state, { kind: 'ball' }, mulberry32(9), false);
    expect(next.log).toContain('No Pok\u00e9 Balls left!');
    expect(next.over).toBe(false);
  });

  it('catches a weakened wild pokemon with a lucky roll', () => {
    const state = startedBattle();
    state.wild.hp = 1;
    const next = playerTurn(state, { kind: 'ball' }, fixedRng([0.01, 0.5]), true);
    expect(next.outcome).toBe('caught');
    expect(next.ballsUsed).toBe(1);
  });

  it('consumes a turn when the ball fails', () => {
    const state = startedBattle();
    const next = playerTurn(state, { kind: 'ball' }, fixedRng([0.99, 0.5]), true);
    expect(next.outcome).toBeNull();
    expect(next.ballsUsed).toBe(1);
    expect(next.log.some((l) => l.includes('broke free'))).toBe(true);
  });

  it('runs away on a good roll', () => {
    const state = startedBattle();
    const next = playerTurn(state, { kind: 'run' }, fixedRng([0.01]), true);
    expect(next.outcome).toBe('ran');
    expect(next.over).toBe(true);
  });

  it('ends with the player resting when it faints', () => {
    const state = startedBattle();
    state.player.hp = 1;
    const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.99, 0.99, 0.01]), true);
    expect(next.player.hp).toBe(0);
    expect(next.outcome).toBe('lost');
    expect(next.over).toBe(true);
  });
});

describe('catchChance', () => {
  it('rises as wild hp drops', () => {
    const wild = makeCombatant(4, 5);
    const full = catchChance(wild);
    wild.hp = 1;
    const weak = catchChance(wild);
    expect(weak).toBeGreaterThan(full);
    expect(full).toBeLessThan(0.95);
  });

  it('peaks at the base rate when the wild is resting', () => {
    const wild = makeCombatant(4, 5);
    wild.hp = 0;
    expect(catchChance(wild)).toBe(CATCH_BASE);
  });
});

describe('resting wild', () => {
  function restedBattle(): BattleState {
    const state = startedBattle();
    state.wild.hp = 1;
    return playerTurn(state, { kind: 'move', index: 0 }, mulberry32(5), true);
  }

  it('catches a resting wild pokemon with a ball', () => {
    const next = playerTurn(restedBattle(), { kind: 'ball' }, fixedRng([0.01]), true);
    expect(next.outcome).toBe('caught');
    expect(next.ballsUsed).toBe(1);
  });

  it('keeps the spar open when the ball fails and the resting wild never strikes back', () => {
    const rested = restedBattle();
    const playerHp = rested.player.hp;
    const next = playerTurn(rested, { kind: 'ball' }, fixedRng([0.99]), true);
    expect(next.over).toBe(false);
    expect(next.wildFainted).toBe(true);
    expect(next.ballsUsed).toBe(1);
    expect(next.player.hp).toBe(playerHp);
  });

  it('ends as a won spar when you let the wild rest', () => {
    const next = playerTurn(restedBattle(), { kind: 'run' }, mulberry32(5), true);
    expect(next.over).toBe(true);
    expect(next.outcome).toBe('won');
  });

  it('ignores move attempts while the wild rests', () => {
    const rested = restedBattle();
    const playerHp = rested.player.hp;
    const next = playerTurn(rested, { kind: 'move', index: 0 }, mulberry32(5), true);
    expect(next.over).toBe(false);
    expect(next.player.hp).toBe(playerHp);
    expect(next.log.some((l) => l.includes('resting peacefully'))).toBe(true);
  });

  it('auto throws a ball at a resting wild, or lets it rest without balls', () => {
    expect(chooseAutoAction(restedBattle(), true)).toEqual({ kind: 'ball' });
    expect(chooseAutoAction(restedBattle(), false)).toEqual({ kind: 'run' });
  });
});

describe('chooseAutoAction', () => {
  it('throws a ball when the wild is weak enough and balls remain', () => {
    const state = startedBattle();
    state.wild.hp = Math.ceil(state.wild.maxHp * 0.2);
    expect(chooseAutoAction(state, true)).toEqual({ kind: 'ball' });
  });

  it('attacks when out of balls', () => {
    const state = startedBattle();
    state.wild.hp = Math.ceil(state.wild.maxHp * 0.2);
    const action = chooseAutoAction(state, false);
    expect(action.kind).toBe('move');
  });

  it('prefers the super-effective move', () => {
    const player = makeCombatant(7, 10);
    const wild = makeCombatant(4, 5);
    const state = beginBattle(player, wild);
    const action = chooseAutoAction(state, false);
    expect(action).toEqual({ kind: 'move', index: 1 });
  });
});

describe('turn order', () => {
  function duel(playerSpecies: number, wildSpecies: number): BattleState {
    return beginBattle(makeCombatant(playerSpecies, 10, false, 'Bubbles'), makeCombatant(wildSpecies, 10));
  }

  function firstStrike(state: BattleState, next: BattleState): string {
    void state;
    const line = next.log.find((l) => l.includes(' used '));
    return line ?? '';
  }

  it('lets the faster pokemon strike first', () => {
    const state = duel(4, 158);
    expect(state.player.speed).toBeGreaterThan(state.wild.speed);
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(7), true);
    expect(firstStrike(state, next)).toMatch(/^Bubbles used /);
  });

  it('lets the slower pokemon move second', () => {
    const state = duel(158, 4);
    expect(state.player.speed).toBeLessThan(state.wild.speed);
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(7), true);
    expect(firstStrike(state, next)).toMatch(/^Wild /);
  });

  it('sends priority moves first even when slower', () => {
    const state = duel(7, 4);
    expect(state.player.speed).toBeLessThan(state.wild.speed);
    state.player.moves = [{ id: 'quick-attack', name: 'Quick Attack', power: 40, type: 'normal', priority: 1 }];
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(7), true);
    expect(firstStrike(state, next)).toMatch(/^Bubbles used Quick Attack!/);
  });

  it('halves speed for turn order while paralyzed', () => {
    const state = duel(4, 7);
    expect(state.player.speed).toBeGreaterThan(state.wild.speed);
    state.player.status = 'paralysis';
    expect(effectiveSpeed(state.player)).toBe(Math.floor(state.player.speed / 2));
    expect(effectiveSpeed(state.player)).toBeLessThan(state.wild.speed);
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(7), true);
    expect(firstStrike(state, next)).toMatch(/^Wild /);
  });

  it('full paralysis can cost a turn', () => {
    const state = duel(4, 158);
    state.player.status = 'paralysis';
    const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.01]), true);
    expect(next.log.some((l) => l.includes("is paralyzed! It can't move!"))).toBe(true);
  });

  it('crits at 1/16 and high-crit moves at 1/8', () => {
    expect(CRIT_CHANCE).toBeCloseTo(1 / 16);
    expect(HIGH_CRIT_CHANCE).toBeCloseTo(1 / 8);
  });
});

describe('status conditions', () => {
  it('electric moves can paralyze the wild pokemon', () => {
    const state = beginBattle(makeCombatant(100, 10, false, 'Zap'), makeCombatant(7, 10));
    const next = playerTurn(state, { kind: 'move', index: 1 }, fixedRng([0.5, 0.5, 0.5, 0.5, 0.01, 0.5, 0.5, 0.5]), true);
    expect(next.wild.status).toBe('paralysis');
    expect(next.log.some((l) => l.includes('is paralyzed!'))).toBe(true);
  });

  it('fire types cannot be burned', () => {
    const state = beginBattle(makeCombatant(255, 10, false, 'Chick'), makeCombatant(4, 10));
    const next = playerTurn(state, { kind: 'move', index: 1 }, fixedRng([0.5, 0.5, 0.01, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.wild.status).toBeNull();
    expect(next.log.some((l) => l.includes('was burned'))).toBe(false);
  });

  it('burn halves the attacker strike', () => {
    function damageTaken(burned: boolean): number {
      const state = beginBattle(makeCombatant(4, 10, false, 'Flame'), makeCombatant(7, 10));
      state.wild.status = burned ? 'burn' : null;
      const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
      return next.player.maxHp - next.player.hp;
    }
    expect(damageTaken(true)).toBeLessThan(damageTaken(false));
  });

  it('poison ticks at the end of the turn', () => {
    const state = beginBattle(makeCombatant(7, 10, false, 'Bubbles'), makeCombatant(4, 10));
    state.player.status = 'poison';
    const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.log.some((l) => l.includes('is hurt by poison'))).toBe(true);
    expect(next.player.hp).toBeLessThanOrEqual(next.player.maxHp - Math.max(1, Math.floor(next.player.maxHp / 8)));
  });

  it('burn ticks at the end of the turn', () => {
    const state = beginBattle(makeCombatant(7, 10, false, 'Bubbles'), makeCombatant(4, 10));
    state.wild.status = 'burn';
    const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.log.some((l) => l.includes('is hurt by its burn'))).toBe(true);
    expect(next.wild.hp).toBeLessThan(next.wild.maxHp);
  });

  it('blocks status on immune types and on an existing status', () => {
    const fire = makeCombatant(4, 5);
    expect(canReceiveStatus(fire, 'burn')).toBe(false);
    expect(canReceiveStatus(fire, 'paralysis')).toBe(true);
    const poisonMon = makeCombatant(1, 5);
    expect(canReceiveStatus(poisonMon, 'poison')).toBe(false);
    const already = makeCombatant(7, 5);
    already.status = 'burn';
    expect(canReceiveStatus(already, 'paralysis')).toBe(false);
  });

  it('labels status chips for the battle plates', () => {
    expect(STATUS_CHIP.paralysis).toBe('PAR');
    expect(STATUS_CHIP.burn).toBe('BRN');
    expect(STATUS_CHIP.poison).toBe('PSN');
  });

  it('completes the effectiveness chart for ground defenders', () => {
    expect(moveEffectiveness('water', ['ground'])).toBe(2);
    expect(moveEffectiveness('grass', ['ground'])).toBe(2);
    expect(moveEffectiveness('water', ['water', 'ground'])).toBe(1);
  });
});

describe('stat stages', () => {
  it('multiplies stats with the showdown table', () => {
    expect(statStageMultiplier(0)).toBe(1);
    expect(statStageMultiplier(6)).toBe(4);
    expect(statStageMultiplier(-6)).toBeCloseTo(0.25);
    expect(statStageMultiplier(2)).toBe(2);
    expect(statStageMultiplier(-1)).toBeCloseTo(2 / 3);
  });

  it('scales accuracy and evasion with their own table', () => {
    expect(accuracyStageMultiplier(0)).toBe(1);
    expect(accuracyStageMultiplier(3)).toBe(2);
    expect(accuracyStageMultiplier(-3)).toBeCloseTo(0.5);
    expect(evasionStageMultiplier(3)).toBeCloseTo(0.5);
    expect(evasionStageMultiplier(-3)).toBe(2);
  });

  it('applies stages to effective stats and keeps burn stacking', () => {
    const mon = makeCombatant(6, 50);
    const baseAttack = mon.attack;
    expect(effectiveAttack(mon)).toBe(baseAttack);
    mon.stages.attack = 1;
    expect(effectiveAttack(mon)).toBe(Math.floor(baseAttack * 1.5));
    mon.status = 'burn';
    expect(effectiveAttack(mon)).toBe(Math.floor((baseAttack * 1.5) / 2));
    mon.stages.attack = -2;
    expect(effectiveAttack(mon)).toBe(Math.floor((baseAttack * (2 / 4)) / 2));
    expect(effectiveDefense(mon)).toBe(mon.defense);
    mon.stages.defense = 2;
    expect(effectiveDefense(mon)).toBe(mon.defense * 2);
  });

  it('combines speed stages with paralysis', () => {
    const mon = makeCombatant(6, 50);
    mon.stages.speed = 2;
    expect(effectiveSpeed(mon)).toBe(mon.speed * 2);
    mon.status = 'paralysis';
    expect(effectiveSpeed(mon)).toBe(Math.floor((mon.speed * 2) / 2));
  });

  it('clamps stages at the showdown bounds', () => {
    const state = beginBattle(makeCombatant(258, 10, false, 'Mud'), makeCombatant(4, 10));
    state.wild.stages.accuracy = MIN_STAGE;
    state.player.stages.evasion = MAX_STAGE;
    const next = playerTurn(state, { kind: 'move', index: 1 }, fixedRng([0.99, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.wild.stages.accuracy).toBe(MIN_STAGE);
    expect(next.player.stages.evasion).toBe(MAX_STAGE);
  });

  it('never-miss moves ignore accuracy stages', () => {
    const karateChop: BattleMove = { id: 'karate-chop', name: 'Karate Chop', power: 50, type: 'fighting', highCrit: true };
    const state = beginBattle(makeCombatant(256, 10, false, 'Comb'), makeCombatant(7, 10));
    state.player.stages.accuracy = -6;
    state.player.moves = [state.player.moves[0] ?? karateChop, karateChop];
    const next = playerTurn(state, { kind: 'move', index: 1 }, fixedRng([0.99, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.wild.hp).toBeLessThan(next.wild.maxHp);
    expect(next.log.some((l) => l.includes('missed'))).toBe(false);
  });

  it('accuracy stages can make attacks miss', () => {
    const state = beginBattle(makeCombatant(4, 10, false, 'Mud'), makeCombatant(158, 10));
    expect(state.player.speed).toBeGreaterThan(state.wild.speed);
    state.player.stages.accuracy = -6;
    const next = playerTurn(state, { kind: 'move', index: 0 }, fixedRng([0.99, 0.99, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.log.some((l) => l.includes("Mud's attack missed!"))).toBe(true);
    expect(next.wild.hp).toBe(next.wild.maxHp);
  });

  it('mud-slap lowers the target accuracy one stage', () => {
    const mudSlap: BattleMove = { id: 'mud-slap', name: 'Mud-Slap', power: 20, type: 'ground', accuracy: 100, targetStages: { accuracy: -1 } };
    const state = beginBattle(makeCombatant(258, 10, false, 'Mud'), makeCombatant(4, 10));
    state.player.moves = [state.player.moves[0] ?? mudSlap, mudSlap];
    const next = playerTurn(state, { kind: 'move', index: 1 }, fixedRng([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), true);
    expect(next.wild.stages.accuracy).toBe(-1);
    expect(next.log.some((l) => l.includes("The wild Charmander's accuracy fell!"))).toBe(true);
  });
});

describe('poke-engine style auto ai', () => {
  it('estimates expected damage from staged stats', () => {
    const player = makeCombatant(9, 20);
    const wild = makeCombatant(4, 2);
    const waterGun: BattleMove = { id: 'water-gun', name: 'Water Gun', power: 40, type: 'water', accuracy: 100 };
    const dmg = expectedDamage(player, wild, waterGun);
    expect(dmg).toBeGreaterThan(0);
    player.stages.attack = 2;
    expect(expectedDamage(player, wild, waterGun)).toBeGreaterThan(dmg);
  });

  it('prefers a move that knocks out the wild', () => {
    const state = beginBattle(makeCombatant(9, 20, false, 'Bubbles'), makeCombatant(4, 2));
    const action = chooseAutoAction(state, false);
    expect(action).toEqual({ kind: 'move', index: 1 });
  });

  it('still throws a ball at a weakened wild before landing a knockout', () => {
    const state = beginBattle(makeCombatant(9, 20, false, 'Bubbles'), makeCombatant(4, 2));
    state.wild.hp = Math.ceil(state.wild.maxHp * 0.2);
    expect(chooseAutoAction(state, true)).toEqual({ kind: 'ball' });
  });

  it('values an accuracy drop while the target can still be lowered', () => {
    const player = makeCombatant(258, 10, false, 'Mud');
    const wild = makeCombatant(152, 10);
    const state = beginBattle(player, wild);
    const mudSlap: BattleMove = { id: 'mud-slap', name: 'Mud-Slap', power: 20, type: 'ground', accuracy: 100, targetStages: { accuracy: -1 } };
    state.player.moves = [state.player.moves[0] ?? mudSlap, mudSlap];
    expect(chooseAutoAction(state, false)).toEqual({ kind: 'move', index: 1 });
    wild.stages.accuracy = MIN_STAGE;
    expect(chooseAutoAction(state, false)).toEqual({ kind: 'move', index: 0 });
  });
});

describe('switchActive', () => {
  it('swaps the active combatant and consumes the turn', () => {
    const state = startedBattle();
    const incoming = makeCombatant(6, 12, false, 'Blaze');
    const next = switchActive(state, incoming, mulberry32(7));
    expect(next.player.name).toBe('Blaze');
    expect(next.log.some((l) => l.includes('Come back, Bubbles!'))).toBe(true);
    expect(next.log.some((l) => l.includes('Go, Blaze!'))).toBe(true);
    expect(next.player.hp).toBeLessThan(next.player.maxHp);
    expect(next.over).toBe(false);
  });

  it('does not mutate the outgoing combatant held by the caller', () => {
    const state = startedBattle();
    const outgoing = state.player;
    const incoming = makeCombatant(6, 12, false, 'Blaze');
    switchActive(state, incoming, mulberry32(7));
    expect(state.player.name).toBe(outgoing.name);
    expect(state.player.hp).toBe(outgoing.hp);
  });

  it('ends the spar when the wild knocks out the newcomer', () => {
    const state = startedBattle();
    const incoming = makeCombatant(6, 2, false, 'Blaze');
    incoming.hp = 1;
    const next = switchActive(state, incoming, fixedRng([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
    expect(next.over).toBe(true);
    expect(next.outcome).toBe('lost');
  });

  it('does nothing when the battle is over', () => {
    const state = startedBattle();
    state.over = true;
    const next = switchActive(state, makeCombatant(6, 12, false, 'Blaze'), mulberry32(7));
    expect(next.player.name).toBe(state.player.name);
  });

  it('does nothing while the wild rests', () => {
    const state = startedBattle();
    state.wildFainted = true;
    const next = switchActive(state, makeCombatant(6, 12, false, 'Blaze'), mulberry32(7));
    expect(next.player.name).toBe(state.player.name);
  });

  it('carries the newcomer stages and status into the fight', () => {
    const state = startedBattle();
    const incoming = makeCombatant(6, 12, false, 'Blaze');
    incoming.stages.attack = 2;
    incoming.status = 'burn';
    const next = switchActive(state, incoming, mulberry32(7));
    expect(next.player.stages.attack).toBe(2);
    expect(next.player.status).toBe('burn');
  });
});

describe('hpStage', () => {
  it('classifies hp bands for the battle bar', () => {
    expect(hpStage(100)).toBe('ok');
    expect(hpStage(51)).toBe('ok');
    expect(hpStage(50)).toBe('warn');
    expect(hpStage(21)).toBe('warn');
    expect(hpStage(20)).toBe('low');
    expect(hpStage(0)).toBe('low');
  });
});

describe('makeWildEncounter', () => {
  it('spawns a levelled wild near the player level', () => {
    const rng = mulberry32(3);
    for (let i = 0; i < 50; i++) {
      const wild = makeWildEncounter(5, rng);
      expect(wild.level).toBeGreaterThanOrEqual(2);
      expect(wild.level).toBeLessThanOrEqual(12);
      expect(wild.hp).toBe(wild.maxHp);
    }
  });
});
