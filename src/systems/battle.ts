import { SPECIES_SEED, type SpeciesSeed } from '../data/pokedex';
import { mulberry32, type Rng } from './locomotion';

export type PokemonType = 'normal' | 'fire' | 'water' | 'grass' | 'electric' | 'poison' | 'flying' | 'fighting' | 'ground';

export interface BattleMove {
  id: string;
  name: string;
  power: number;
  type: PokemonType;
}

export interface BattleCombatant {
  speciesId: number;
  name: string;
  level: number;
  types: PokemonType[];
  maxHp: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  moves: BattleMove[];
  shiny: boolean;
}

export type BattleOutcome = 'won' | 'lost' | 'caught' | 'ran';

export interface BattleState {
  player: BattleCombatant;
  wild: BattleCombatant;
  turn: number;
  log: string[];
  over: boolean;
  outcome: BattleOutcome | null;
  ballsUsed: number;
  wildFainted: boolean;
}

export type BattleAction = { kind: 'move'; index: number } | { kind: 'ball' } | { kind: 'run' };

export const BASE_STATS: Record<number, { hp: number; attack: number; defense: number; speed: number }> = {
  1: { hp: 45, attack: 49, defense: 49, speed: 45 },
  2: { hp: 60, attack: 62, defense: 63, speed: 60 },
  3: { hp: 80, attack: 82, defense: 83, speed: 80 },
  4: { hp: 39, attack: 52, defense: 43, speed: 65 },
  5: { hp: 58, attack: 64, defense: 58, speed: 80 },
  6: { hp: 78, attack: 84, defense: 78, speed: 100 },
  7: { hp: 44, attack: 48, defense: 65, speed: 43 },
  8: { hp: 59, attack: 63, defense: 80, speed: 58 },
  9: { hp: 79, attack: 83, defense: 100, speed: 78 },
  152: { hp: 45, attack: 49, defense: 65, speed: 45 },
  153: { hp: 60, attack: 62, defense: 80, speed: 60 },
  154: { hp: 80, attack: 82, defense: 100, speed: 80 },
  155: { hp: 39, attack: 52, defense: 43, speed: 65 },
  156: { hp: 58, attack: 64, defense: 58, speed: 80 },
  157: { hp: 78, attack: 84, defense: 78, speed: 100 },
  158: { hp: 50, attack: 65, defense: 64, speed: 43 },
  159: { hp: 65, attack: 80, defense: 80, speed: 58 },
  160: { hp: 85, attack: 105, defense: 100, speed: 78 },
  252: { hp: 40, attack: 45, defense: 35, speed: 70 },
  253: { hp: 50, attack: 65, defense: 45, speed: 95 },
  254: { hp: 70, attack: 85, defense: 65, speed: 120 },
  255: { hp: 45, attack: 60, defense: 40, speed: 45 },
  256: { hp: 60, attack: 85, defense: 60, speed: 55 },
  257: { hp: 80, attack: 120, defense: 70, speed: 80 },
  258: { hp: 50, attack: 70, defense: 50, speed: 40 },
  259: { hp: 70, attack: 85, defense: 70, speed: 50 },
  260: { hp: 100, attack: 110, defense: 90, speed: 60 },
  100: { hp: 40, attack: 30, defense: 50, speed: 100 },
  101: { hp: 60, attack: 50, defense: 70, speed: 150 },
  10231: { hp: 40, attack: 30, defense: 50, speed: 100 },
  10232: { hp: 65, attack: 45, defense: 75, speed: 150 },
};

const TYPE_MOVES: Record<string, BattleMove> = {
  grass: { id: 'vine-whip', name: 'Vine Whip', power: 45, type: 'grass' },
  fire: { id: 'ember', name: 'Ember', power: 40, type: 'fire' },
  water: { id: 'water-gun', name: 'Water Gun', power: 40, type: 'water' },
  electric: { id: 'thundershock', name: 'Thunder Shock', power: 40, type: 'electric' },
  poison: { id: 'acid', name: 'Acid', power: 40, type: 'poison' },
  flying: { id: 'gust', name: 'Gust', power: 40, type: 'flying' },
  fighting: { id: 'karate-chop', name: 'Karate Chop', power: 50, type: 'fighting' },
  ground: { id: 'mud-slap', name: 'Mud-Slap', power: 20, type: 'ground' },
  normal: { id: 'quick-attack', name: 'Quick Attack', power: 40, type: 'normal' },
};

const TACKLE: BattleMove = { id: 'tackle', name: 'Tackle', power: 40, type: 'normal' };

const EFFECTIVENESS: Partial<Record<PokemonType, Partial<Record<PokemonType, number>>>> = {
  fire: { grass: 2, water: 0.5, fire: 0.5 },
  water: { fire: 2, water: 0.5, grass: 0.5 },
  grass: { water: 2, fire: 0.5, grass: 0.5, flying: 0.5, poison: 0.5 },
  electric: { water: 2, flying: 2, grass: 0.5, electric: 0.5, ground: 0 },
  flying: { grass: 2, fighting: 2, electric: 0.5 },
  fighting: { normal: 2, poison: 0.5, flying: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5 },
  ground: { fire: 2, electric: 2, grass: 0.5, flying: 0, poison: 2 },
  normal: {},
};

export const CATCH_HP_WEIGHT = 0.7;
export const CATCH_BASE = 0.8;
export const CRIT_CHANCE = 1 / 16;
export const STAB_MULTIPLIER = 1.5;
export const CRIT_MULTIPLIER = 1.5;

export function moveEffectiveness(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  const chart = EFFECTIVENESS[moveType] ?? {};
  let eff = 1;
  for (const defType of defenderTypes) {
    eff *= chart[defType] ?? 1;
  }
  return eff;
}

function effectivenessLabel(eff: number): string | null {
  if (eff === 0) return "It has no effect\u2026";
  if (eff >= 2) return "It's super effective!";
  if (eff <= 0.5) return "It's not very effective\u2026";
  return null;
}

export function statAtLevel(base: number, level: number): number {
  return Math.floor((base * 2 * level) / 100) + 5;
}

export function maxHpAtLevel(baseHp: number, level: number): number {
  return Math.floor((baseHp * 2 * level) / 100) + level + 10;
}

function movesFor(types: PokemonType[]): BattleMove[] {
  const moves = [TACKLE];
  const primary = types[0];
  if (primary) {
    const typed = TYPE_MOVES[primary];
    if (typed && typed.id !== 'quick-attack') moves.push(typed);
  }
  return moves;
}

export function makeCombatant(speciesId: number, level: number, shiny = false, nickname: string | null = null): BattleCombatant {
  const seed: SpeciesSeed | undefined = SPECIES_SEED[speciesId];
  const stats = BASE_STATS[speciesId] ?? { hp: 50, attack: 50, defense: 50, speed: 50 };
  const types = ((seed?.types ?? ['normal']) as PokemonType[]).filter((t) => t in TYPE_MOVES || t === 'normal');
  return {
    speciesId,
    name: nickname ?? seed?.name ?? `#${speciesId}`,
    level,
    types: types.length > 0 ? types : ['normal'],
    maxHp: maxHpAtLevel(stats.hp, level),
    hp: maxHpAtLevel(stats.hp, level),
    attack: statAtLevel(stats.attack, level),
    defense: statAtLevel(stats.defense, level),
    speed: statAtLevel(stats.speed, level),
    moves: movesFor(types.length > 0 ? types : ['normal']),
    shiny,
  };
}

export function catchChance(wild: BattleCombatant): number {
  const ratio = wild.hp / wild.maxHp;
  return Math.min(0.95, CATCH_BASE * (1 - CATCH_HP_WEIGHT * ratio));
}

export function beginBattle(player: BattleCombatant, wild: BattleCombatant): BattleState {
  return {
    player,
    wild,
    turn: 1,
    log: [`A wild ${wild.name} (Lv ${wild.level}) appears!`, `Go, ${player.name}!`],
    over: false,
    outcome: null,
    ballsUsed: 0,
    wildFainted: false,
  };
}

function clone(state: BattleState): BattleState {
  return {
    ...state,
    player: { ...state.player },
    wild: { ...state.wild },
    log: [...state.log],
  };
}

function pushLog(state: BattleState, line: string): void {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function computeDamage(attacker: BattleCombatant, defender: BattleCombatant, move: BattleMove, rng: Rng): { damage: number; eff: number; crit: boolean } {
  const eff = moveEffectiveness(move.type, defender.types);
  const stab = attacker.types.includes(move.type) ? STAB_MULTIPLIER : 1;
  const crit = rng() < CRIT_CHANCE;
  const random = 0.85 + 0.15 * rng();
  const base = Math.floor(Math.floor(Math.floor((2 * attacker.level) / 5 + 2) * move.power * attacker.attack) / Math.max(1, defender.defense) / 50) + 2;
  const total = Math.floor(base * eff * stab * random * (crit ? CRIT_MULTIPLIER : 1));
  return { damage: Math.max(1, total), eff, crit };
}

function applyMove(state: BattleState, attacker: BattleCombatant, defender: BattleCombatant, move: BattleMove, rng: Rng, label: string): void {
  pushLog(state, `${label} used ${move.name}!`);
  const { damage, eff, crit } = computeDamage(attacker, defender, move, rng);
  defender.hp = Math.max(0, defender.hp - damage);
  if (crit) pushLog(state, 'A critical hit!');
  const line = effectivenessLabel(eff);
  if (line) pushLog(state, line);
}

export function playerTurn(state: BattleState, action: BattleAction, rng: Rng, hasBalls: boolean): BattleState {
  const next = clone(state);
  if (next.over) return next;

  if (next.wildFainted) {
    if (action.kind === 'ball') {
      if (!hasBalls) {
        pushLog(next, 'No Pok\u00e9 Balls left!');
        return next;
      }
      next.ballsUsed += 1;
      pushLog(next, `You threw a Pok\u00e9 Ball! (${next.ballsUsed})`);
      if (rng() < catchChance(next.wild)) {
        pushLog(next, `Gotcha! ${next.wild.name} was caught!`);
        next.over = true;
        next.outcome = 'caught';
        return next;
      }
      pushLog(next, `Oh no! ${next.wild.name} broke free!`);
      return next;
    }
    if (action.kind === 'run') {
      pushLog(next, `You let the wild ${next.wild.name} rest. Great spar!`);
      next.over = true;
      next.outcome = 'won';
      return next;
    }
    pushLog(next, `The wild ${next.wild.name} is resting peacefully\u2026`);
    return next;
  }

  if (action.kind === 'move') {
    const move = next.player.moves[action.index];
    if (!move) return next;
    applyMove(next, next.player, next.wild, move, rng, next.player.name);
    if (next.wild.hp <= 0) {
      next.wildFainted = true;
      pushLog(next, `The wild ${next.wild.name} is resting peacefully\u2026`);
      pushLog(next, 'Throw a Pok\u00e9 Ball if you want it to join you, or let it be.');
      return next;
    }
  } else if (action.kind === 'ball') {
    if (!hasBalls) {
      pushLog(next, 'No Poké Balls left!');
      return next;
    }
    next.ballsUsed += 1;
    pushLog(next, `You threw a Poké Ball! (${next.ballsUsed})`);
    if (rng() < catchChance(next.wild)) {
      pushLog(next, `Gotcha! ${next.wild.name} was caught!`);
      next.over = true;
      next.outcome = 'caught';
      return next;
    }
    pushLog(next, `Oh no! ${next.wild.name} broke free!`);
  } else {
    const runChance = Math.min(0.9, Math.max(0.25, 0.4 + (next.player.speed - next.wild.speed) / 100));
    if (rng() < runChance) {
      pushLog(next, 'You got away safely!');
      next.over = true;
      next.outcome = 'ran';
      return next;
    }
    pushLog(next, "You couldn't get away!");
  }

  return wildTurn(next, rng);
}

function wildTurn(state: BattleState, rng: Rng): BattleState {
  const moveIndex = Math.floor(rng() * state.wild.moves.length);
  const move = state.wild.moves[moveIndex];
  if (!move) return state;
  applyMove(state, state.wild, state.player, move, rng, `Wild ${state.wild.name}`);
  if (state.player.hp <= 0) {
    pushLog(state, `${state.player.name} is resting\u2026 The Ranger ends the spar.`);
    state.over = true;
    state.outcome = 'lost';
  }
  return state;
}

export function chooseAutoAction(state: BattleState, hasBalls: boolean): BattleAction {
  if (state.wildFainted) return hasBalls ? { kind: 'ball' } : { kind: 'run' };
  const ratio = state.wild.hp / state.wild.maxHp;
  if (ratio <= 0.35 && hasBalls) return { kind: 'ball' };
  let best = 0;
  let bestScore = -1;
  state.player.moves.forEach((move, index) => {
    const score = move.power * moveEffectiveness(move.type, state.wild.types) * (state.player.types.includes(move.type) ? STAB_MULTIPLIER : 1);
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return { kind: 'move', index: best };
}

export function hpStage(pct: number): 'ok' | 'warn' | 'low' {
  if (pct > 50) return 'ok';
  if (pct > 20) return 'warn';
  return 'low';
}

export function expReward(wild: BattleCombatant): number {
  return 30 + wild.level * 10;
}

export function makeWildEncounter(playerLevel: number, rng: Rng): BattleCombatant {
  const ids = Object.keys(SPECIES_SEED).map(Number);
  const speciesId = ids[Math.floor(rng() * ids.length)] ?? 1;
  const level = Math.max(2, Math.min(12, playerLevel + Math.floor(rng() * 4) - 1));
  const shiny = rng() < 0.01;
  return makeCombatant(speciesId, level, shiny);
}

export function battleRng(seed: number): Rng {
  return mulberry32(seed);
}
