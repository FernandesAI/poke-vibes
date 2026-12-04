import { describe, expect, it } from 'vitest';
import { mulberry32 } from './locomotion';
import {
  beginBattle,
  catchChance,
  chooseAutoAction,
  hpStage,
  makeCombatant,
  makeWildEncounter,
  maxHpAtLevel,
  moveEffectiveness,
  playerTurn,
  statAtLevel,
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
});

describe('playerTurn', () => {
  it('deals damage and logs the exchange', () => {
    const state = startedBattle();
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(21), true);
    expect(next.wild.hp).toBeLessThan(next.wild.maxHp);
    expect(next.log.some((l) => l.includes('Tackle'))).toBe(true);
    expect(next.over).toBe(false);
  });

  it('wins when the wild pokemon faints', () => {
    const state = startedBattle();
    state.wild.hp = 1;
    const next = playerTurn(state, { kind: 'move', index: 0 }, mulberry32(5), true);
    expect(next.over).toBe(true);
    expect(next.outcome).toBe('won');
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
