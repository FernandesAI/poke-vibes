import { SPECIES_SEED, type SpeciesSeed } from '../data/pokedex';
import { KANTO_BASE_STATS } from '../data/kanto';
import { JOHTO_BASE_STATS } from '../data/johto';
import { HOENN_BASE_STATS } from '../data/hoenn';
import { SINNOH_BASE_STATS } from '../data/sinnoh';
import { UNOVA_BASE_STATS } from '../data/unova';
import { KALOS_BASE_STATS } from '../data/kalos';
import { ALOLA_BASE_STATS } from '../data/alola';
import { GALAR_BASE_STATS } from '../data/galar';
import { PALDEA_BASE_STATS } from '../data/paldea';
import { mulberry32, type Rng } from './locomotion';
import { rollShiny } from './shiny';

export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'grass'
  | 'electric'
  | 'poison'
  | 'flying'
  | 'fighting'
  | 'ground'
  | 'ice'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon'
  | 'dark'
  | 'steel'
  | 'fairy';

export interface BattleMove {
  id: string;
  name: string;
  power: number;
  type: PokemonType;
  priority?: number;
  highCrit?: boolean;
  statusInflict?: BattleStatus;
  accuracy?: number;
  targetStages?: Partial<StatStages>;
}

export interface StatStages {
  attack: number;
  defense: number;
  speed: number;
  accuracy: number;
  evasion: number;
}

export const MAX_STAGE = 6;
export const MIN_STAGE = -6;

export function statStageMultiplier(stage: number): number {
  const n = Math.max(MIN_STAGE, Math.min(MAX_STAGE, stage));
  return n >= 0 ? (2 + n) / 2 : 2 / (2 - n);
}

export function accuracyStageMultiplier(stage: number): number {
  const n = Math.max(MIN_STAGE, Math.min(MAX_STAGE, stage));
  return n >= 0 ? (3 + n) / 3 : 3 / (3 - n);
}

export function evasionStageMultiplier(stage: number): number {
  const n = Math.max(MIN_STAGE, Math.min(MAX_STAGE, stage));
  return n >= 0 ? 3 / (3 + n) : (3 - n) / 3;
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
  status: BattleStatus | null;
  stages: StatStages;
  guaranteedCapture?: boolean;
}

export type BattleStatus = 'paralysis' | 'burn' | 'poison';

export const STATUS_CHIP: Record<BattleStatus, string> = {
  paralysis: 'PAR',
  burn: 'BRN',
  poison: 'PSN',
};

export type BattleOutcome = 'won' | 'lost' | 'caught' | 'ran';

export interface LastAttack {
  by: 'player' | 'wild';
  moveType: PokemonType;
  seq: number;
}

export interface BattleState {
  player: BattleCombatant;
  wild: BattleCombatant;
  turn: number;
  log: string[];
  over: boolean;
  outcome: BattleOutcome | null;
  ballsUsed: number;
  wildFainted: boolean;
  attackSeq: number;
  lastAttack: LastAttack | null;
}

export type BattleAction =
  | { kind: 'move'; index: number }
  | { kind: 'ball' }
  | { kind: 'run' }
  | { kind: 'switch'; index: number };

export const BASE_STATS: Record<
  number,
  { hp: number; attack: number; defense: number; speed: number }
> = {
  ...KANTO_BASE_STATS,
  ...JOHTO_BASE_STATS,
  ...HOENN_BASE_STATS,
  ...SINNOH_BASE_STATS,
  ...UNOVA_BASE_STATS,
  ...KALOS_BASE_STATS,
  ...ALOLA_BASE_STATS,
  ...GALAR_BASE_STATS,
  ...PALDEA_BASE_STATS,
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
  grass: { id: 'vine-whip', name: 'Vine Whip', power: 45, type: 'grass', accuracy: 100 },
  fire: {
    id: 'ember',
    name: 'Ember',
    power: 40,
    type: 'fire',
    statusInflict: 'burn',
    accuracy: 100,
  },
  water: { id: 'water-gun', name: 'Water Gun', power: 40, type: 'water', accuracy: 100 },
  electric: {
    id: 'thundershock',
    name: 'Thunder Shock',
    power: 40,
    type: 'electric',
    statusInflict: 'paralysis',
    accuracy: 100,
  },
  poison: {
    id: 'acid',
    name: 'Acid',
    power: 40,
    type: 'poison',
    statusInflict: 'poison',
    accuracy: 100,
  },
  flying: { id: 'gust', name: 'Gust', power: 40, type: 'flying', accuracy: 100 },
  fighting: { id: 'karate-chop', name: 'Karate Chop', power: 50, type: 'fighting', highCrit: true },
  ground: {
    id: 'mud-slap',
    name: 'Mud-Slap',
    power: 20,
    type: 'ground',
    accuracy: 100,
    targetStages: { accuracy: -1 },
  },
  normal: {
    id: 'quick-attack',
    name: 'Quick Attack',
    power: 40,
    type: 'normal',
    priority: 1,
    accuracy: 100,
  },
  ice: { id: 'powder-snow', name: 'Powder Snow', power: 40, type: 'ice', accuracy: 100 },
  psychic: { id: 'confusion', name: 'Confusion', power: 50, type: 'psychic', accuracy: 100 },
  bug: { id: 'fury-cutter', name: 'Fury Cutter', power: 40, type: 'bug', accuracy: 100 },
  rock: { id: 'rock-throw', name: 'Rock Throw', power: 50, type: 'rock', accuracy: 100 },
  ghost: { id: 'lick', name: 'Lick', power: 30, type: 'ghost', accuracy: 100 },
  dragon: { id: 'dragon-breath', name: 'Dragon Breath', power: 60, type: 'dragon', accuracy: 100 },
  dark: { id: 'bite', name: 'Bite', power: 60, type: 'dark', accuracy: 100 },
  steel: { id: 'metal-claw', name: 'Metal Claw', power: 50, type: 'steel', accuracy: 95 },
  fairy: { id: 'fairy-wind', name: 'Fairy Wind', power: 40, type: 'fairy', accuracy: 100 },
};

const TACKLE: BattleMove = {
  id: 'tackle',
  name: 'Tackle',
  power: 40,
  type: 'normal',
  accuracy: 100,
};

const EFFECTIVENESS: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  normal: { rock: 0.5, ghost: 0 },
  fire: {
    grass: 2,
    ice: 2,
    bug: 2,
    water: 0.5,
    fire: 0.5,
    rock: 0.5,
    dragon: 0.5,
    steel: 2,
    fairy: 0.5,
  },
  water: { fire: 2, ground: 2, rock: 2, water: 0.5, grass: 0.5, dragon: 0.5 },
  grass: {
    water: 2,
    ground: 2,
    rock: 2,
    fire: 0.5,
    grass: 0.5,
    poison: 0.5,
    flying: 0.5,
    bug: 0.5,
    dragon: 0.5,
  },
  electric: { water: 2, flying: 2, grass: 0.5, electric: 0.5, ground: 0, dragon: 0.5 },
  ice: {
    grass: 2,
    ground: 2,
    flying: 2,
    dragon: 2,
    fire: 0.5,
    water: 0.5,
    ice: 0.5,
    rock: 0.5,
    steel: 0.5,
  },
  fighting: {
    normal: 2,
    rock: 2,
    ice: 2,
    poison: 0.5,
    flying: 0.5,
    psychic: 0.5,
    bug: 0.5,
    ghost: 0,
    dark: 2,
    steel: 2,
    fairy: 0.5,
  },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, fairy: 2 },
  ground: { fire: 2, electric: 2, rock: 2, poison: 2, grass: 0.5, bug: 0.5, flying: 0, steel: 2 },
  flying: { grass: 2, fighting: 2, bug: 2, electric: 0.5, rock: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0.5 },
  bug: {
    grass: 2,
    psychic: 2,
    fire: 0.5,
    fighting: 0.5,
    poison: 0.5,
    flying: 0.5,
    ghost: 0.5,
    dark: 2,
    fairy: 0.5,
    steel: 0.5,
  },
  rock: { fire: 2, ice: 2, flying: 2, bug: 2, fighting: 0.5, ground: 0.5, steel: 0.5 },
  ghost: { ghost: 2, psychic: 2, normal: 0, dark: 0.5 },
  dragon: { dragon: 2, fairy: 0 },
  dark: { ghost: 2, psychic: 2, fighting: 0.5, dark: 0.5, fairy: 0.5 },
  steel: { ice: 2, rock: 2, fairy: 2, fire: 0.5, water: 0.5, electric: 0.5, steel: 0.5 },
  fairy: { fighting: 2, dragon: 2, dark: 2, poison: 0.5, fire: 0.5, steel: 0.5 },
};

export const CATCH_HP_WEIGHT = 0.7;
export const CATCH_BASE = 0.8;
export const CRIT_CHANCE = 1 / 16;
export const HIGH_CRIT_CHANCE = 1 / 8;
export const STAB_MULTIPLIER = 1.5;
export const CRIT_MULTIPLIER = 1.5;
export const STATUS_CHANCE = 0.1;
export const FULL_PARALYSIS_CHANCE = 0.25;
export const STATUS_TICK_DIVISOR = 8;

export function moveEffectiveness(moveType: PokemonType, defenderTypes: PokemonType[]): number {
  const chart = EFFECTIVENESS[moveType] ?? {};
  let eff = 1;
  for (const defType of defenderTypes) {
    eff *= chart[defType] ?? 1;
  }
  return eff;
}

function effectivenessLabel(eff: number): string | null {
  if (eff === 0) return 'It has no effect\u2026';
  if (eff >= 2) return "It's super effective!";
  if (eff <= 0.5) return "It's not very effective\u2026";
  return null;
}

export function effectiveSpeed(combatant: BattleCombatant): number {
  const staged = Math.floor(combatant.speed * statStageMultiplier(combatant.stages.speed));
  return combatant.status === 'paralysis' ? Math.max(1, Math.floor(staged / 2)) : staged;
}

export function effectiveAttack(combatant: BattleCombatant): number {
  const staged = Math.max(
    1,
    Math.floor(combatant.attack * statStageMultiplier(combatant.stages.attack)),
  );
  return combatant.status === 'burn' ? Math.max(1, Math.floor(staged / 2)) : staged;
}

export function effectiveDefense(combatant: BattleCombatant): number {
  return Math.max(1, Math.floor(combatant.defense * statStageMultiplier(combatant.stages.defense)));
}

export function hitChance(
  attacker: BattleCombatant,
  defender: BattleCombatant,
  move: BattleMove,
): number | null {
  if (move.accuracy === undefined) return null;
  return Math.min(
    1,
    (move.accuracy / 100) *
      accuracyStageMultiplier(attacker.stages.accuracy) *
      evasionStageMultiplier(defender.stages.evasion),
  );
}

export function canReceiveStatus(combatant: BattleCombatant, status: BattleStatus): boolean {
  if (combatant.status) return false;
  if (status === 'burn') return !combatant.types.includes('fire');
  if (status === 'poison') return !combatant.types.includes('poison');
  return true;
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

export function makeCombatant(
  speciesId: number,
  level: number,
  shiny = false,
  nickname: string | null = null,
): BattleCombatant {
  const seed: SpeciesSeed | undefined = SPECIES_SEED[speciesId];
  const stats = BASE_STATS[speciesId] ?? { hp: 50, attack: 50, defense: 50, speed: 50 };
  const types = ((seed?.types ?? ['normal']) as PokemonType[]).filter(
    (t) => t in TYPE_MOVES || t === 'normal',
  );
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
    status: null,
    stages: { attack: 0, defense: 0, speed: 0, accuracy: 0, evasion: 0 },
  };
}

export function catchChance(wild: BattleCombatant): number {
  const ratio = wild.hp / wild.maxHp;
  return Math.min(0.95, CATCH_BASE * (1 - CATCH_HP_WEIGHT * ratio));
}

export function wildCaptureChance(wild: BattleCombatant): number {
  return wild.guaranteedCapture ? 1 : catchChance(wild);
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
    attackSeq: 0,
    lastAttack: null,
  };
}

function clone(state: BattleState): BattleState {
  return {
    ...state,
    player: { ...state.player, stages: { ...state.player.stages } },
    wild: { ...state.wild, stages: { ...state.wild.stages } },
    log: [...state.log],
  };
}

function pushLog(state: BattleState, line: string): void {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function computeDamage(
  attacker: BattleCombatant,
  defender: BattleCombatant,
  move: BattleMove,
  rng: Rng,
): { damage: number; eff: number; crit: boolean } {
  const eff = moveEffectiveness(move.type, defender.types);
  const stab = attacker.types.includes(move.type) ? STAB_MULTIPLIER : 1;
  const crit = rng() < (move.highCrit ? HIGH_CRIT_CHANCE : CRIT_CHANCE);
  const random = 0.85 + 0.15 * rng();
  const base =
    Math.floor(
      Math.floor(
        Math.floor((2 * attacker.level) / 5 + 2) * move.power * effectiveAttack(attacker),
      ) /
        Math.max(1, effectiveDefense(defender)) /
        50,
    ) + 2;
  const total = Math.floor(base * eff * stab * random * (crit ? CRIT_MULTIPLIER : 1));
  return { damage: Math.max(1, total), eff, crit };
}

export function strikeDamage(
  attacker: BattleCombatant,
  defender: BattleCombatant,
  rng: Rng,
): number {
  const move = attacker.moves[Math.floor(rng() * attacker.moves.length)];
  if (!move) return Math.max(1, Math.round(effectiveAttack(attacker) / 8));
  return computeDamage(attacker, defender, move, rng).damage;
}

function statusMessage(target: BattleCombatant, status: BattleStatus, wild: boolean): string {
  const name = wild ? `The wild ${target.name}` : target.name;
  if (status === 'paralysis') return `${name} is paralyzed! It may be unable to move!`;
  if (status === 'burn') return `${name} was burned!`;
  return `${name} was poisoned!`;
}

function stageChangeLabel(key: string, delta: number): string | null {
  if (delta === 0) return null;
  if (key === 'accuracy') return delta < 0 ? 'accuracy fell' : 'accuracy rose';
  if (key === 'evasion') return delta < 0 ? 'evasion fell' : 'evasion rose';
  return delta < 0 ? `${key} fell` : `${key} rose`;
}

function applyTargetStages(
  state: BattleState,
  defender: BattleCombatant,
  move: BattleMove,
  defenderIsWild: boolean,
): void {
  const changes = move.targetStages;
  if (!changes) return;
  for (const [key, delta] of Object.entries(changes) as Array<[keyof StatStages, number]>) {
    if (!delta) continue;
    const before = defender.stages[key];
    const after = Math.max(MIN_STAGE, Math.min(MAX_STAGE, before + delta));
    if (after === before) continue;
    defender.stages[key] = after;
    const text = stageChangeLabel(key, delta);
    if (!text) continue;
    const name = defenderIsWild ? `The wild ${defender.name}` : defender.name;
    pushLog(state, `${name}'s ${text}!`);
  }
}

function applyMove(
  state: BattleState,
  attacker: BattleCombatant,
  defender: BattleCombatant,
  move: BattleMove,
  rng: Rng,
  label: string,
  defenderIsWild: boolean,
): void {
  pushLog(state, `${label} used ${move.name}!`);
  const chance = hitChance(attacker, defender, move);
  if (chance !== null && rng() >= chance) {
    pushLog(state, `${label}'s attack missed!`);
    return;
  }
  const { damage, eff, crit } = computeDamage(attacker, defender, move, rng);
  defender.hp = Math.max(0, defender.hp - damage);
  state.attackSeq += 1;
  state.lastAttack = {
    by: defenderIsWild ? 'player' : 'wild',
    moveType: move.type,
    seq: state.attackSeq,
  };
  if (crit) pushLog(state, 'A critical hit!');
  const line = effectivenessLabel(eff);
  if (line) pushLog(state, line);
  if (
    defender.hp > 0 &&
    move.statusInflict &&
    rng() < STATUS_CHANCE &&
    canReceiveStatus(defender, move.statusInflict)
  ) {
    defender.status = move.statusInflict;
    pushLog(state, statusMessage(defender, move.statusInflict, defenderIsWild));
  }
  if (defender.hp > 0) applyTargetStages(state, defender, move, defenderIsWild);
}

function actWithMove(
  state: BattleState,
  attacker: BattleCombatant,
  defender: BattleCombatant,
  move: BattleMove,
  rng: Rng,
  label: string,
  defenderIsWild: boolean,
): void {
  if (attacker.status === 'paralysis' && rng() < FULL_PARALYSIS_CHANCE) {
    pushLog(state, `${label} is paralyzed! It can't move!`);
    return;
  }
  applyMove(state, attacker, defender, move, rng, label, defenderIsWild);
}

function faintWild(state: BattleState): void {
  state.wildFainted = true;
  pushLog(state, `The wild ${state.wild.name} is resting peacefully\u2026`);
  pushLog(state, 'Throw a Pok\u00e9 Ball if you want it to join you, or let it be.');
}

function faintPlayer(state: BattleState): void {
  pushLog(state, `${state.player.name} is resting\u2026 The Ranger ends the spar.`);
  state.over = true;
  state.outcome = 'lost';
}

function statusTickDamage(combatant: BattleCombatant): number {
  return Math.max(1, Math.floor(combatant.maxHp / STATUS_TICK_DIVISOR));
}

function tickStatuses(state: BattleState): void {
  if (state.over) return;
  if (state.wild.status && state.wild.hp > 0) {
    state.wild.hp = Math.max(0, state.wild.hp - statusTickDamage(state.wild));
    pushLog(
      state,
      state.wild.status === 'poison'
        ? `The wild ${state.wild.name} is hurt by poison!`
        : `The wild ${state.wild.name} is hurt by its burn!`,
    );
    if (state.wild.hp <= 0) {
      faintWild(state);
      return;
    }
  }
  if (state.player.status && state.player.hp > 0) {
    state.player.hp = Math.max(0, state.player.hp - statusTickDamage(state.player));
    pushLog(
      state,
      state.player.status === 'poison'
        ? `${state.player.name} is hurt by poison!`
        : `${state.player.name} is hurt by its burn!`,
    );
    if (state.player.hp <= 0) faintPlayer(state);
  }
}

function pickWildMove(state: BattleState, rng: Rng): BattleMove | undefined {
  const moves = state.wild.moves;
  if (moves.length === 0) return undefined;
  return moves[Math.floor(rng() * moves.length)] ?? moves[0];
}

function playerFirst(
  player: BattleCombatant,
  playerMove: BattleMove,
  wild: BattleCombatant,
  wildMove: BattleMove,
  rng: Rng,
): boolean {
  const playerPriority = playerMove.priority ?? 0;
  const wildPriority = wildMove.priority ?? 0;
  if (playerPriority !== wildPriority) return playerPriority > wildPriority;
  const playerSpeed = effectiveSpeed(player);
  const wildSpeed = effectiveSpeed(wild);
  if (playerSpeed !== wildSpeed) return playerSpeed > wildSpeed;
  return rng() < 0.5;
}

export function switchActive(state: BattleState, incoming: BattleCombatant, rng: Rng): BattleState {
  const next = clone(state);
  if (next.over || next.wildFainted) return next;
  pushLog(next, `Come back, ${next.player.name}!`);
  pushLog(next, `Go, ${incoming.name}!`);
  next.player = { ...incoming, stages: { ...incoming.stages } };
  return wildTurn(next, rng);
}

export function playerTurn(
  state: BattleState,
  action: BattleAction,
  rng: Rng,
  hasBalls: boolean,
): BattleState {
  const next = clone(state);
  if (next.over) return next;
  if (action.kind === 'switch') return next;

  if (next.wildFainted) {
    if (action.kind === 'ball') {
      if (!hasBalls) {
        pushLog(next, 'No Pok\u00e9 Balls left!');
        return next;
      }
      next.ballsUsed += 1;
      pushLog(next, `You threw a Pok\u00e9 Ball! (${next.ballsUsed})`);
      if (rng() < wildCaptureChance(next.wild)) {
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
    const wildMove = pickWildMove(next, rng);
    if (!wildMove) {
      actWithMove(next, next.player, next.wild, move, rng, next.player.name, true);
      if (next.wild.hp <= 0) faintWild(next);
      return next;
    }
    const playerGoesFirst = playerFirst(next.player, move, next.wild, wildMove, rng);
    const sequence: Array<'player' | 'wild'> = playerGoesFirst
      ? ['player', 'wild']
      : ['wild', 'player'];
    for (const side of sequence) {
      if (side === 'player') {
        if (next.wild.hp <= 0) break;
        actWithMove(next, next.player, next.wild, move, rng, next.player.name, true);
        if (next.wild.hp <= 0) {
          faintWild(next);
          return next;
        }
        if (next.player.hp <= 0) {
          faintPlayer(next);
          return next;
        }
      } else {
        if (next.player.hp <= 0) break;
        actWithMove(next, next.wild, next.player, wildMove, rng, `Wild ${next.wild.name}`, false);
        if (next.player.hp <= 0) {
          faintPlayer(next);
          return next;
        }
        if (next.wild.hp <= 0) {
          faintWild(next);
          return next;
        }
      }
    }
    tickStatuses(next);
    return next;
  } else if (action.kind === 'ball') {
    if (!hasBalls) {
      pushLog(next, 'No Poké Balls left!');
      return next;
    }
    next.ballsUsed += 1;
    pushLog(next, `You threw a Poké Ball! (${next.ballsUsed})`);
    if (rng() < wildCaptureChance(next.wild)) {
      pushLog(next, `Gotcha! ${next.wild.name} was caught!`);
      next.over = true;
      next.outcome = 'caught';
      return next;
    }
    pushLog(next, `Oh no! ${next.wild.name} broke free!`);
  } else {
    const runChance = Math.min(
      0.9,
      Math.max(0.25, 0.4 + (effectiveSpeed(next.player) - next.wild.speed) / 100),
    );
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
  const move = pickWildMove(state, rng);
  if (move) {
    actWithMove(state, state.wild, state.player, move, rng, `Wild ${state.wild.name}`, false);
    if (state.player.hp <= 0) {
      faintPlayer(state);
      return state;
    }
  }
  tickStatuses(state);
  return state;
}

export function expectedDamage(
  attacker: BattleCombatant,
  defender: BattleCombatant,
  move: BattleMove,
): number {
  const eff = moveEffectiveness(move.type, defender.types);
  const stab = attacker.types.includes(move.type) ? STAB_MULTIPLIER : 1;
  const base =
    Math.floor(
      Math.floor(
        Math.floor((2 * attacker.level) / 5 + 2) * move.power * effectiveAttack(attacker),
      ) /
        Math.max(1, effectiveDefense(defender)) /
        50,
    ) + 2;
  const critChance = move.highCrit ? HIGH_CRIT_CHANCE : CRIT_CHANCE;
  const critBoost = 1 + (CRIT_MULTIPLIER - 1) * critChance;
  return base * eff * stab * 0.925 * critBoost;
}

export function chooseAutoAction(state: BattleState, hasBalls: boolean): BattleAction {
  if (state.wildFainted) return hasBalls ? { kind: 'ball' } : { kind: 'run' };
  const ratio = state.wild.hp / state.wild.maxHp;
  if (ratio <= 0.35 && hasBalls) return { kind: 'ball' };
  let best = 0;
  let bestScore = -Infinity;
  state.player.moves.forEach((move, index) => {
    const damage = expectedDamage(state.player, state.wild, move);
    let score = damage;
    if (damage >= state.wild.hp) {
      score += state.wild.maxHp * ((move.priority ?? 0) > 0 ? 2 : 1);
    }
    const accDrop = move.targetStages?.accuracy ?? 0;
    if (accDrop < 0 && state.wild.stages.accuracy > MIN_STAGE) {
      score += state.wild.maxHp * 0.15;
    }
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
  const shiny = rollShiny(rng);
  return makeCombatant(speciesId, level, shiny);
}

export function battleRng(seed: number): Rng {
  return mulberry32(seed);
}
