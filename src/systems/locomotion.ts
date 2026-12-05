import type { MovementPersonality } from './personality';

export type LocomotionProfile = 'walker' | 'hopper' | 'flyer' | 'floater' | 'swimmer';

export interface PondZone {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface SceneZones {
  minX: number;
  maxX: number;
  groundMinY: number;
  groundMaxY: number;
  skyMinY: number;
  skyMaxY: number;
  pond: PondZone;
}

export const SCENE_ZONES: SceneZones = {
  minX: 4,
  maxX: 96,
  groundMinY: 30,
  groundMaxY: 94,
  skyMinY: 5,
  skyMaxY: 72,
  pond: { cx: 74, cy: 64, rx: 16, ry: 8 },
};

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type AgentMode = 'idle' | 'move' | 'nap' | 'hop-ground' | 'hop-air';

export interface Agent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  mode: AgentMode;
  goal: { x: number; y: number } | null;
  timer: number;
  lastMode: AgentMode;
  stepping: boolean;
  stepT: number;
  pauseT: number;
  legDir: 1 | -1;
  turnT: number;
  turnFrom: 1 | -1;
  profile: LocomotionProfile;
  stride: number;
  strideAcc: number;
  moveT: number;
  speedJitter: number;
  micro: 'peck' | 'graze' | 'look' | 'sit' | null;
  microT: number;
  microDur: number;
  napBias: number;
  lookExtra: number;
  sitBias: number;
}

interface ProfileSpec {
  maxSpeed: number;
  maxForce: number;
  idleMin: number;
  idleMax: number;
  arrivalRadius: number;
  bobAmp: number;
  bobPeriod: number;
}

export const PROFILE_SPECS: Record<LocomotionProfile, ProfileSpec> = {
  walker: { maxSpeed: 6, maxForce: 14, idleMin: 1.5, idleMax: 5, arrivalRadius: 3, bobAmp: 0, bobPeriod: 0 },
  hopper: { maxSpeed: 9, maxForce: 0, idleMin: 1, idleMax: 3.5, arrivalRadius: 3, bobAmp: 0, bobPeriod: 0 },
  flyer: { maxSpeed: 11, maxForce: 9, idleMin: 2, idleMax: 6, arrivalRadius: 5, bobAmp: 2.2, bobPeriod: 2.4 },
  floater: { maxSpeed: 2.5, maxForce: 3, idleMin: 2, idleMax: 6, arrivalRadius: 4, bobAmp: 1.6, bobPeriod: 3.2 },
  swimmer: { maxSpeed: 3.2, maxForce: 5, idleMin: 2, idleMax: 6, arrivalRadius: 3, bobAmp: 0.5, bobPeriod: 2.8 },
};

export const WALK_MIN_STEP_PERIOD = 0.18;
export const WALK_STRIDE = 2.4;
export const SWIM_STRIDE = 2;
export const SWIM_BOB = 0.55;
export const WALK_LEG_SLIDE = 2;
export const WALK_LEG_SKEW = 4;
export const WALK_BODY_NUDGE = 1.2;
export const WALK_TURN_NARROW = 0.35;
export const WALK_BOB = 1.6;
export const WALK_STEP_SQUASH = 0.08;
export const WALK_SETTLE_RADIUS = 3;
export const WALK_SETTLE_MIN = 0.55;
export const WALK_ACCEL_TIME = 0.28;
export const WALK_ACCEL_START = 0.35;
export const ARRIVE_EASE_RADIUS = 16;
export const SPEED_JITTER_MIN = 0.85;
export const SPEED_JITTER_MAX = 1.15;
export const FLYER_BANK_RATE = 1.1;
export const FLYER_BANK_MAX = 8;
export const WALK_TURN_DURATION = 0.12;
export const WALK_CURIOUS_CHANCE = 0.06;
export const WALK_CURIOUS_MIN = 0.5;
export const WALK_CURIOUS_MAX = 0.9;
export const IDLE_GLANCE_RATE = 0.15;
export const STROLL_CHANCE = 0.35;
export const STROLL_SPAN = 30;
export const MICRO_CHANCE = 0.1;
export const MICRO_DURATION_MIN = 0.4;
export const MICRO_DURATION_MAX = 0.9;
export const MICRO_PECK_ROT = 8;
export const MICRO_PECK_DIP = 2.5;
export const MICRO_GRAZE_MIN = 1.2;
export const MICRO_GRAZE_MAX = 2;
export const MICRO_GRAZE_ROT = 12;
export const MICRO_GRAZE_DIP = 3.5;
export const MICRO_LOOK_DURATION = 0.7;
export const MICRO_SIT_MIN = 1.5;
export const MICRO_SIT_MAX = 3;
export const MICRO_SIT_SQUASH = 0.12;

export const HOP_GRAVITY = 40;
export const HOP_VY_MIN = 16;
export const HOP_VY_MAX = 24;
export const HOP_MAX_VX = 10;
export const HOP_PAUSE_MIN = 0.3;
export const HOP_PAUSE_MAX = 0.7;
export const HOP_VX_JITTER_MIN = 0.9;
export const HOP_VX_JITTER_MAX = 1.1;
export const HOP_STRETCH_MAX = 0.12;
export const HOP_STRETCH_RATE = 0.008;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function groundPoint(zones: SceneZones, x: number, y: number): { x: number; y: number } {
  return { x: clamp(x, zones.minX, zones.maxX), y: clamp(y, zones.groundMinY, zones.groundMaxY) };
}

function pondPoint(zones: SceneZones, x: number, y: number): { x: number; y: number } {
  const dx = (x - zones.pond.cx) / zones.pond.rx;
  const dy = (y - zones.pond.cy) / zones.pond.ry;
  const dist = Math.hypot(dx, dy);
  if (dist <= 0.85) return { x, y };
  const scale = 0.85 / dist;
  return { x: zones.pond.cx + dx * zones.pond.rx * scale, y: zones.pond.cy + dy * zones.pond.ry * scale };
}

export function pickGoal(profile: LocomotionProfile, zones: SceneZones, rng: Rng): { x: number; y: number } {
  const wanderX = zones.minX + rng() * (zones.maxX - zones.minX);
  if (profile === 'flyer') {
    return { x: wanderX, y: zones.skyMinY + rng() * (zones.skyMaxY - zones.skyMinY) };
  }
  if (profile === 'floater') {
    return { x: wanderX, y: 12 + rng() * 60 };
  }
  if (profile === 'swimmer') {
    const angle = rng() * Math.PI * 2;
    const radius = Math.sqrt(rng()) * 0.85;
    return {
      x: zones.pond.cx + Math.cos(angle) * zones.pond.rx * radius,
      y: zones.pond.cy + Math.sin(angle) * zones.pond.ry * radius,
    };
  }
  return groundPoint(zones, wanderX, zones.groundMinY + rng() * (zones.groundMaxY - zones.groundMinY));
}

export function createAgent(
  profile: LocomotionProfile,
  zones: SceneZones,
  rng: Rng,
  personality?: MovementPersonality,
): Agent {
  const start =
    profile === 'swimmer'
      ? pondPoint(zones, zones.pond.cx, zones.pond.cy)
      : groundPoint(zones, zones.minX + rng() * (zones.maxX - zones.minX), zones.groundMinY + rng() * (zones.groundMaxY - zones.groundMinY));
  const spec = PROFILE_SPECS[profile];
  return {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    facing: 1,
    mode: 'idle',
    goal: null,
    timer: spec.idleMin + rng() * (spec.idleMax - spec.idleMin),
    lastMode: 'idle',
    stepping: false,
    stepT: 0,
    pauseT: 0,
    legDir: 1,
    turnT: 0,
    turnFrom: 1,
    profile,
    stride: (profile === 'swimmer' ? SWIM_STRIDE : WALK_STRIDE) * (personality ? personality.strideScale : 1),
    strideAcc: 0,
    moveT: 0,
    speedJitter: personality ? personality.tempo : SPEED_JITTER_MIN + rng() * (SPEED_JITTER_MAX - SPEED_JITTER_MIN),
    micro: null,
    microT: 0,
    microDur: 1,
    napBias: personality ? personality.napBias : 1,
    lookExtra: personality ? personality.lookExtra : 0,
    sitBias: personality ? personality.sitBias : 0,
  };
}

function hopPause(rng: Rng): number {
  return HOP_PAUSE_MIN + rng() * (HOP_PAUSE_MAX - HOP_PAUSE_MIN);
}

function beginNap(agent: Agent, profile: LocomotionProfile, rng: Rng): void {
  agent.micro = null;
  agent.microT = 0;
  if (profile === 'flyer' || profile === 'floater' || profile === 'swimmer') {
    agent.mode = 'idle';
    agent.timer = PROFILE_SPECS[profile].idleMin + rng() * 2;
    return;
  }
  agent.mode = 'nap';
  agent.timer = 3 + rng() * 4;
}

function setFacing(agent: Agent, dir: 1 | -1): void {
  if (dir === agent.facing) return;
  agent.turnFrom = agent.facing;
  agent.facing = dir;
  agent.turnT = WALK_TURN_DURATION;
}

function startMove(agent: Agent, profile: LocomotionProfile, zones: SceneZones, rng: Rng): void {
  agent.micro = null;
  agent.microT = 0;
  if (profile === 'walker' && rng() < STROLL_CHANCE) {
    const wanderY = zones.groundMinY + rng() * (zones.groundMaxY - zones.groundMinY);
    agent.goal = groundPoint(zones, agent.x + (rng() - 0.5) * STROLL_SPAN, wanderY);
  } else {
    agent.goal = pickGoal(profile, zones, rng);
  }
  if (profile === 'hopper') {
    agent.mode = 'hop-ground';
    agent.timer = hopPause(rng);
  } else {
    agent.mode = 'move';
  }
  agent.moveT = 0;
}

function arrive(agent: Agent, profile: LocomotionProfile, rng: Rng): void {
  agent.micro = null;
  agent.microT = 0;
  agent.goal = null;
  agent.vx = 0;
  agent.vy = 0;
  agent.stepping = false;
  agent.stepT = 0;
  agent.pauseT = 0;
  agent.strideAcc = 0;
  agent.timer = PROFILE_SPECS[profile].idleMin + rng() * (PROFILE_SPECS[profile].idleMax - PROFILE_SPECS[profile].idleMin);
  agent.mode = 'idle';
}

function steer(agent: Agent, profile: LocomotionProfile, zones: SceneZones, dt: number, rng: Rng): void {
  const spec = PROFILE_SPECS[profile];
  const goal = agent.goal;
  if (!goal) return;
  const dx = goal.x - agent.x;
  const dy = goal.y - agent.y;
  const dist = Math.hypot(dx, dy);
  if (dist < spec.arrivalRadius) {
    arrive(agent, profile, rng);
    return;
  }
  if (profile === 'walker') {
    stepWalk(agent, goal, spec.maxSpeed, zones, dt, rng);
    return;
  }

  const ease = Math.min(1, dist / ARRIVE_EASE_RADIUS);
  const speed = spec.maxSpeed * agent.speedJitter * ease;
  const desiredVx = (dx / dist) * speed;
  const desiredVy = (dy / dist) * speed;
  const forceX = desiredVx - agent.vx;
  const forceY = desiredVy - agent.vy;
  const forceMag = Math.hypot(forceX, forceY);
  const maxDelta = spec.maxForce * dt;
  const scale = forceMag > maxDelta && forceMag > 0 ? maxDelta / forceMag : 1;
  agent.vx += forceX * scale;
  agent.vy += forceY * scale;

  agent.x += agent.vx * dt;
  agent.y += agent.vy * dt;

  if (profile === 'swimmer') {
    const p = pondPoint(zones, agent.x, agent.y);
    agent.x = p.x;
    agent.y = p.y;
    agent.stepT += dt;
    agent.strideAcc += Math.hypot(agent.vx, agent.vy) * dt;
    if (agent.strideAcc >= agent.stride && agent.stepT >= WALK_MIN_STEP_PERIOD) {
      agent.strideAcc = 0;
      agent.stepT = 0;
      agent.legDir = agent.legDir === 1 ? -1 : 1;
    }
  } else if (profile === 'flyer' || profile === 'floater') {
    agent.x = clamp(agent.x, zones.minX, zones.maxX);
    agent.y = clamp(agent.y, zones.skyMinY - 2, zones.skyMaxY + 14);
  } else {
    const p = groundPoint(zones, agent.x, agent.y);
    agent.x = p.x;
    agent.y = p.y;
  }

  if (Math.abs(agent.vx) > 0.2) {
    setFacing(agent, agent.vx > 0 ? 1 : -1);
  }
}

function stepWalk(
  agent: Agent,
  goal: { x: number; y: number },
  maxSpeed: number,
  zones: SceneZones,
  dt: number,
  rng: Rng,
): void {
  if (agent.turnT > 0) {
    agent.vx = 0;
    agent.vy = 0;
    return;
  }
  if (!agent.stepping) {
    agent.vx = 0;
    agent.vy = 0;
    agent.pauseT -= dt;
    if (agent.pauseT <= 0) {
      agent.stepping = true;
      agent.stepT = 0;
      agent.strideAcc = 0;
      agent.moveT = 0;
    }
    return;
  }

  agent.stepT += dt;
  agent.moveT += dt;

  const dx = goal.x - agent.x;
  const dy = goal.y - agent.y;
  const dist = Math.hypot(dx, dy);
  const settle = Math.min(1, Math.max(WALK_SETTLE_MIN, dist / WALK_SETTLE_RADIUS));
  const accel = WALK_ACCEL_START + (1 - WALK_ACCEL_START) * Math.min(1, agent.moveT / WALK_ACCEL_TIME);
  const speed = maxSpeed * settle * agent.speedJitter * accel;
  agent.vx = (dx / dist) * speed;
  agent.vy = (dy / dist) * speed;
  agent.x += agent.vx * dt;
  agent.y += agent.vy * dt;
  agent.strideAcc += speed * dt;
  if (agent.strideAcc >= agent.stride && agent.stepT >= WALK_MIN_STEP_PERIOD) {
    agent.strideAcc = 0;
    agent.stepT = 0;
    agent.legDir = agent.legDir === 1 ? -1 : 1;
    if (rng() < WALK_CURIOUS_CHANCE) {
      agent.stepping = false;
      agent.vx = 0;
      agent.vy = 0;
      agent.pauseT = WALK_CURIOUS_MIN + rng() * (WALK_CURIOUS_MAX - WALK_CURIOUS_MIN);
      if (rng() < 0.2) {
        setFacing(agent, agent.facing === 1 ? -1 : 1);
      }
      return;
    }
  }

  const p = groundPoint(zones, agent.x, agent.y);
  agent.x = p.x;
  agent.y = p.y;

  if (Math.abs(agent.vx) > 0.2) {
    setFacing(agent, agent.vx > 0 ? 1 : -1);
  }
}

export function gaitFacing(agent: Agent): number {
  if (agent.turnT <= 0) return agent.facing;
  const progress = Math.min(1, 1 - agent.turnT / WALK_TURN_DURATION);
  const narrow = 1 - (1 - WALK_TURN_NARROW) * Math.sin(Math.PI * progress);
  return (progress < 0.5 ? agent.turnFrom : agent.facing) * narrow;
}

function stridePhase(agent: Agent): number {
  return Math.min(1, agent.strideAcc / Math.max(0.001, agent.stride));
}

export function gaitBob(agent: Agent): number {
  if (agent.profile === 'swimmer') {
    if (agent.mode !== 'move') return 0;
    return SWIM_BOB * Math.sin(2 * Math.PI * stridePhase(agent));
  }
  if (agent.mode !== 'move' || !agent.stepping) return 0;
  return WALK_BOB * (1 - Math.sin(Math.PI * stridePhase(agent)));
}

export function gaitSquash(agent: Agent): number {
  if (agent.mode !== 'move' || !agent.stepping) return 1;
  const phase = stridePhase(agent);
  const toStep = Math.min(phase, 1 - phase);
  return 1 - WALK_STEP_SQUASH * Math.max(0, 1 - toStep / 0.1);
}

export function gaitMicroSquash(agent: Agent): number {
  if (agent.micro !== 'sit' || agent.microT <= 0 || agent.mode === 'nap') return 1;
  const progress = 1 - agent.microT / Math.max(0.001, agent.microDur);
  return 1 - MICRO_SIT_SQUASH * Math.sin(Math.PI * Math.min(1, Math.max(0, progress)));
}

export function gaitMicro(agent: Agent): number {
  if ((agent.micro !== 'peck' && agent.micro !== 'graze') || agent.microT <= 0 || agent.mode === 'nap') return 0;
  const progress = 1 - agent.microT / Math.max(0.001, agent.microDur);
  return Math.sin(Math.PI * Math.min(1, Math.max(0, progress)));
}

export function gaitMicroPose(agent: Agent): { rot: number; dip: number } {
  const amp = gaitMicro(agent);
  if (amp <= 0) return { rot: 0, dip: 0 };
  const depth = agent.micro === 'graze' ? MICRO_GRAZE_ROT : MICRO_PECK_ROT;
  const dipAmp = agent.micro === 'graze' ? MICRO_GRAZE_DIP : MICRO_PECK_DIP;
  return { rot: agent.facing * amp * depth, dip: amp * dipAmp };
}

export function hopperStretch(agent: Agent): number {
  if (agent.profile !== 'hopper' || agent.mode !== 'hop-air') return 1;
  return 1 + clamp(-agent.vy * HOP_STRETCH_RATE, -HOP_STRETCH_MAX, HOP_STRETCH_MAX);
}

export function gaitBank(agent: Agent): number {
  if (agent.profile !== 'flyer') return 0;
  return clamp(agent.vx * FLYER_BANK_RATE, -FLYER_BANK_MAX, FLYER_BANK_MAX);
}

export function gaitLegs(agent: Agent): { legsX: number; bodyX: number; skew: number } {
  if (agent.mode !== 'move' || (agent.profile === 'walker' && !agent.stepping)) return { legsX: 0, bodyX: 0, skew: 0 };
  return {
    legsX: agent.legDir * WALK_LEG_SLIDE,
    bodyX: -agent.legDir * WALK_BODY_NUDGE,
    skew: agent.legDir * WALK_LEG_SKEW,
  };
}

export function stepAgent(
  agent: Agent,
  profile: LocomotionProfile,
  zones: SceneZones,
  dt: number,
  rng: Rng,
): void {
  agent.lastMode = agent.mode;
  agent.turnT = Math.max(0, agent.turnT - dt);
  const prevMicroT = agent.microT;
  agent.microT = Math.max(0, agent.microT - dt);
  if (agent.microT === 0) {
    agent.micro = null;
  } else if (agent.micro === 'look' && prevMicroT > agent.microDur / 2 && agent.microT <= agent.microDur / 2) {
    setFacing(agent, agent.facing === 1 ? -1 : 1);
  }
  const spec = PROFILE_SPECS[profile];

  switch (agent.mode) {
    case 'idle':
      agent.timer -= dt;
      if (rng() < IDLE_GLANCE_RATE * dt) {
        setFacing(agent, agent.facing === 1 ? -1 : 1);
      }
      if (agent.microT <= 0 && (profile === 'walker' || profile === 'hopper') && rng() < MICRO_CHANCE * dt) {
        const extra = agent.lookExtra > 0 ? rng() : 0;
        if (extra > 0 && extra < agent.lookExtra) {
          agent.micro = 'look';
          agent.microDur = MICRO_LOOK_DURATION;
          setFacing(agent, agent.facing === 1 ? -1 : 1);
          agent.microT = agent.microDur;
          break;
        }
        const kindRoll = rng();
        if (kindRoll < 0.45) {
          agent.micro = 'peck';
          agent.microDur = MICRO_DURATION_MIN + rng() * (MICRO_DURATION_MAX - MICRO_DURATION_MIN);
        } else if (kindRoll < 0.8) {
          agent.micro = 'graze';
          agent.microDur = MICRO_GRAZE_MIN + rng() * (MICRO_GRAZE_MAX - MICRO_GRAZE_MIN);
        } else {
          const canSit = (profile === 'walker' || profile === 'hopper') && agent.sitBias > 0;
          if (canSit && rng() < agent.sitBias) {
            agent.micro = 'sit';
            agent.microDur = MICRO_SIT_MIN + rng() * (MICRO_SIT_MAX - MICRO_SIT_MIN);
          } else {
            agent.micro = 'look';
            agent.microDur = MICRO_LOOK_DURATION;
            setFacing(agent, agent.facing === 1 ? -1 : 1);
          }
        }
        agent.microT = agent.microDur;
      }
      if (agent.timer <= 0) {
          if (rng() < 0.35 * agent.napBias) {
          beginNap(agent, profile, rng);
        } else {
          startMove(agent, profile, zones, rng);
        }
      }
      break;
    case 'nap':
      agent.timer -= dt;
      if (agent.timer <= 0) {
        agent.mode = 'idle';
        agent.timer = spec.idleMin + rng() * (spec.idleMax - spec.idleMin);
      }
      break;
    case 'move':
      steer(agent, profile, zones, dt, rng);
      break;
    case 'hop-ground':
      agent.timer -= dt;
      if (agent.timer <= 0 && agent.goal) {
        const dx = agent.goal.x - agent.x;
        const dy = agent.goal.y - agent.y;
        const dist = Math.hypot(dx, dy);
        if (dist < spec.arrivalRadius) {
          arrive(agent, profile, rng);
          break;
        }
        const vy = HOP_VY_MIN + rng() * (HOP_VY_MAX - HOP_VY_MIN);
        const airtime = (2 * vy) / HOP_GRAVITY;
        const vxJitter = HOP_VX_JITTER_MIN + rng() * (HOP_VX_JITTER_MAX - HOP_VX_JITTER_MIN);
        agent.vx = clamp(dx / airtime, -HOP_MAX_VX, HOP_MAX_VX) * vxJitter;
        agent.vy = -vy;
        agent.mode = 'hop-air';
      }
      break;
    case 'hop-air': {
      const goal = agent.goal;
      if (!goal) {
        agent.mode = 'idle';
        break;
      }
      agent.vy += HOP_GRAVITY * dt;
      agent.x += agent.vx * dt;
      agent.y += agent.vy * dt;
      if (Math.abs(agent.vx) > 0.2) setFacing(agent, agent.vx > 0 ? 1 : -1);
      if (agent.vy > 0 && agent.y >= goal.y) {
        agent.y = goal.y;
        agent.vx = 0;
        agent.vy = 0;
        const dist = Math.hypot(goal.x - agent.x, goal.y - agent.y);
        if (dist < spec.arrivalRadius) {
          arrive(agent, profile, rng);
        } else {
          agent.mode = 'hop-ground';
          agent.timer = hopPause(rng);
        }
      }
      break;
    }
  }
}

export function bobOffset(profile: LocomotionProfile, timeSec: number): number {
  const spec = PROFILE_SPECS[profile];
  if (spec.bobAmp === 0) return 0;
  return Math.sin((timeSec * Math.PI * 2) / spec.bobPeriod) * spec.bobAmp;
}

export const FLAP_PERIOD = 0.5;
export const FLAP_AMPLITUDE = 0.05;

export function flapSquash(profile: LocomotionProfile, timeSec: number): number {
  if (profile !== 'flyer') return 1;
  return 1 + FLAP_AMPLITUDE * Math.sin((timeSec * Math.PI * 2) / FLAP_PERIOD);
}
