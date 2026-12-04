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
  maxX: 92,
  groundMinY: 35,
  groundMaxY: 80,
  skyMinY: 6,
  skyMaxY: 68,
  pond: { cx: 70, cy: 62, rx: 16, ry: 8 },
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
  plantD: number;
  stride: number;
  legDir: 1 | -1;
  swingD: number;
  stepsTaken: number;
  turnT: number;
  turnFrom: 1 | -1;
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

export const WALK_SWING_DURATION = 0.22;
export const WALK_SWING_BOOST = 0.9;
export const WALK_PLANT_MIN = 0.08;
export const WALK_PLANT_MAX = 0.18;
export const WALK_PLANT_SQUASH = 0.09;
export const WALK_LEG_SLIDE = 5;
export const WALK_LEG_SKEW = 14;
export const WALK_LEG_RECOVER = 0.06;
export const WALK_WADDLE_TILT = 7;
export const WALK_FORWARD_LEAN = 2;
export const WALK_WARMUP = 0.35;
export const WALK_ARRIVE_RADIUS = 6;
export const WALK_ARRIVE_MIN = 0.45;
export const WALK_TURN_DURATION = 0.14;
export const WALK_CURIOUS_CHANCE = 0.1;
export const WALK_CURIOUS_MIN = 0.6;
export const WALK_CURIOUS_MAX = 1.2;
export const IDLE_GLANCE_RATE = 0.15;
export const STROLL_CHANCE = 0.35;
export const STROLL_SPAN = 30;

export const HOP_GRAVITY = 40;
export const HOP_VY = 20;
export const HOP_MAX_VX = 10;
export const HOP_PAUSE = 0.45;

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

export function createAgent(profile: LocomotionProfile, zones: SceneZones, rng: Rng): Agent {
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
    plantD: 0,
    stride: 1,
    legDir: 1,
    swingD: WALK_SWING_DURATION,
    stepsTaken: 0,
    turnT: 0,
    turnFrom: 1,
  };
}

function beginNap(agent: Agent, profile: LocomotionProfile, rng: Rng): void {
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
  if (profile === 'walker' && rng() < STROLL_CHANCE) {
    const wanderY = zones.groundMinY + rng() * (zones.groundMaxY - zones.groundMinY);
    agent.goal = groundPoint(zones, agent.x + (rng() - 0.5) * STROLL_SPAN, wanderY);
  } else {
    agent.goal = pickGoal(profile, zones, rng);
  }
  if (profile === 'hopper') {
    agent.mode = 'hop-ground';
    agent.timer = HOP_PAUSE;
  } else {
    agent.mode = 'move';
  }
}

function arrive(agent: Agent, profile: LocomotionProfile, rng: Rng): void {
  agent.goal = null;
  agent.vx = 0;
  agent.vy = 0;
  agent.stepping = false;
  agent.stepT = 0;
  agent.pauseT = 0;
  agent.stepsTaken = 0;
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
    stepWalk(agent, goal, spec.maxSpeed, zones, dist, dt, rng);
    return;
  }

  const desiredVx = (dx / dist) * spec.maxSpeed;
  const desiredVy = (dy / dist) * spec.maxSpeed;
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
  } else if (profile === 'flyer' || profile === 'floater') {
    agent.x = clamp(agent.x, zones.minX, zones.maxX);
    agent.y = clamp(agent.y, zones.skyMinY - 2, zones.skyMaxY + 14);
  } else {
    const p = groundPoint(zones, agent.x, agent.y);
    agent.x = p.x;
    agent.y = p.y;
  }

  if (Math.abs(agent.vx) > 0.2) {
    agent.facing = agent.vx > 0 ? 1 : -1;
  }
}

function stepWalk(
  agent: Agent,
  goal: { x: number; y: number },
  maxSpeed: number,
  zones: SceneZones,
  distToGoal: number,
  dt: number,
  rng: Rng,
): void {
  if (!agent.stepping) {
    agent.vx = 0;
    agent.vy = 0;
    agent.pauseT -= dt;
    if (agent.pauseT <= 0) {
      agent.stepping = true;
      agent.stepT = 0;
      agent.stride = 0.85 + rng() * 0.3;
      agent.swingD = WALK_SWING_DURATION * (0.85 + rng() * 0.3);
      agent.stepsTaken += 1;
    }
    return;
  }

  agent.stepT += dt;
  if (agent.stepT >= agent.swingD) {
    agent.stepping = false;
    agent.vx = 0;
    agent.vy = 0;
    if (rng() < WALK_CURIOUS_CHANCE) {
      agent.plantD = WALK_CURIOUS_MIN + rng() * (WALK_CURIOUS_MAX - WALK_CURIOUS_MIN);
    } else {
      agent.plantD = WALK_PLANT_MIN + rng() * (WALK_PLANT_MAX - WALK_PLANT_MIN);
    }
    agent.pauseT = agent.plantD;
    agent.legDir = agent.legDir === 1 ? -1 : 1;
    if (rng() < 0.2) {
      setFacing(agent, agent.facing === 1 ? -1 : 1);
    }
    return;
  }

  const progress = agent.stepT / agent.swingD;
  const envelope = 0.5 + 0.5 * Math.sin(Math.PI * progress);
  const baseDir = Math.atan2(goal.y - agent.y, goal.x - agent.x);
  const sway = Math.sin(agent.stepT * 3.1) * 0.18;
  const approach = Math.min(1, Math.max(WALK_ARRIVE_MIN, distToGoal / WALK_ARRIVE_RADIUS));
  const warmup = Math.min(1, 0.5 + Math.max(0, agent.stepsTaken - 1) * WALK_WARMUP);
  const speed = maxSpeed * WALK_SWING_BOOST * envelope * agent.stride * approach * warmup;
  agent.vx = Math.cos(baseDir + sway) * speed;
  agent.vy = Math.sin(baseDir + sway) * speed;
  agent.x += agent.vx * dt;
  agent.y += agent.vy * dt;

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
  return agent.turnFrom * (1 - 2 * progress);
}

export function gaitBob(agent: Agent): number {
  if (agent.mode !== 'move' || !agent.stepping) return 0;
  const progress = agent.stepT / agent.swingD;
  if (progress <= 0 || progress >= 1) return 0;
  return -Math.sin(Math.PI * progress) * 0.6;
}

export function gaitWaddle(agent: Agent): number {
  if (agent.mode !== 'move' || !agent.stepping) return 0;
  const progress = agent.stepT / agent.swingD;
  if (progress <= 0 || progress >= 1) return 0;
  const rock = agent.legDir * WALK_WADDLE_TILT + agent.facing * WALK_FORWARD_LEAN;
  return rock * Math.sin(Math.PI * progress);
}

export function gaitSquash(agent: Agent): number {
  if (agent.mode !== 'move') return 1;
  if (agent.stepping) {
    const progress = Math.min(1, agent.stepT / agent.swingD);
    return 1 + 0.06 * Math.sin(Math.PI * progress);
  }
  const since = agent.plantD - agent.pauseT;
  if (since >= WALK_PLANT_SQUASH) return 1;
  return 1 - 0.12 * (1 - since / WALK_PLANT_SQUASH);
}

export function gaitLegs(agent: Agent): { x: number; skew: number } {
  if (agent.mode !== 'move') return { x: 0, skew: 0 };
  if (agent.stepping) {
    const progress = Math.min(1, agent.stepT / agent.swingD);
    return {
      x: WALK_LEG_SLIDE * progress,
      skew: agent.legDir * WALK_LEG_SKEW * Math.sin(Math.PI * progress),
    };
  }
  const since = agent.plantD - agent.pauseT;
  const recover = Math.max(0, 1 - since / WALK_LEG_RECOVER);
  return { x: WALK_LEG_SLIDE * recover, skew: 0 };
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
  const spec = PROFILE_SPECS[profile];

  switch (agent.mode) {
    case 'idle':
      agent.timer -= dt;
      if (rng() < IDLE_GLANCE_RATE * dt) {
        setFacing(agent, agent.facing === 1 ? -1 : 1);
      }
      if (agent.timer <= 0) {
        if (rng() < 0.35) {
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
        const airtime = (2 * HOP_VY) / HOP_GRAVITY;
        agent.vx = clamp(dx / airtime, -HOP_MAX_VX, HOP_MAX_VX);
        agent.vy = -HOP_VY;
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
      if (Math.abs(agent.vx) > 0.2) agent.facing = agent.vx > 0 ? 1 : -1;
      if (agent.vy > 0 && agent.y >= goal.y) {
        agent.y = goal.y;
        agent.vx = 0;
        agent.vy = 0;
        const dist = Math.hypot(goal.x - agent.x, goal.y - agent.y);
        if (dist < spec.arrivalRadius) {
          arrive(agent, profile, rng);
        } else {
          agent.mode = 'hop-ground';
          agent.timer = HOP_PAUSE;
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
