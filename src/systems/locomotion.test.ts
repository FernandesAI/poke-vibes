import { describe, expect, it } from 'vitest';
import {
  createAgent,
  gaitBob,
  gaitFacing,
  gaitLegs,
  gaitSquash,
  gaitWaddle,
  mulberry32,
  SCENE_ZONES,
  stepAgent,
  WALK_SWING_DURATION,
  bobOffset,
  type Agent,
  type LocomotionProfile,
} from './locomotion';

const DT = 1 / 60;

function simulate(profile: LocomotionProfile, seconds: number, seed = 42): Agent {
  const rng = mulberry32(seed);
  const agent = createAgent(profile, SCENE_ZONES, rng);
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    stepAgent(agent, profile, SCENE_ZONES, DT, rng);
  }
  return agent;
}

describe('createAgent', () => {
  it('spawns ground profiles inside the ground band', () => {
    for (const profile of ['walker', 'hopper'] as LocomotionProfile[]) {
      const agent = createAgent(profile, SCENE_ZONES, mulberry32(7));
      expect(agent.y).toBeGreaterThanOrEqual(SCENE_ZONES.groundMinY);
      expect(agent.y).toBeLessThanOrEqual(SCENE_ZONES.groundMaxY);
    }
  });

  it('spawns swimmers inside the pond', () => {
    const agent = createAgent('swimmer', SCENE_ZONES, mulberry32(7));
    const dx = (agent.x - SCENE_ZONES.pond.cx) / SCENE_ZONES.pond.rx;
    const dy = (agent.y - SCENE_ZONES.pond.cy) / SCENE_ZONES.pond.ry;
    expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(0.9);
  });
});

describe('stepAgent over long runs', () => {
  it('walker stays in the ground band and scene bounds for 5 minutes', () => {
    const agent = simulate('walker', 300);
    expect(Number.isFinite(agent.x)).toBe(true);
    expect(Number.isFinite(agent.y)).toBe(true);
    expect(agent.y).toBeGreaterThanOrEqual(SCENE_ZONES.groundMinY - 0.001);
    expect(agent.y).toBeLessThanOrEqual(SCENE_ZONES.groundMaxY + 0.001);
    expect(agent.x).toBeGreaterThanOrEqual(SCENE_ZONES.minX - 0.001);
    expect(agent.x).toBeLessThanOrEqual(SCENE_ZONES.maxX + 0.001);
  });

  it('walker alternates between idle and movement and reaches goals', () => {
    const rng = mulberry32(99);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const seenModes = new Set<string>();
    let arrivedAfterMoving = false;
    for (let i = 0; i < 60 * 120; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      seenModes.add(agent.mode);
      if (agent.mode === 'idle' && agent.lastMode === 'move') arrivedAfterMoving = true;
    }
    expect(seenModes.has('move')).toBe(true);
    expect(seenModes.has('idle')).toBe(true);
    expect(arrivedAfterMoving).toBe(true);
  });

  it('swimmer never leaves the pond', () => {
    const rng = mulberry32(5);
    const agent = createAgent('swimmer', SCENE_ZONES, rng);
    for (let i = 0; i < 60 * 180; i++) {
      stepAgent(agent, 'swimmer', SCENE_ZONES, DT, rng);
      const dx = (agent.x - SCENE_ZONES.pond.cx) / SCENE_ZONES.pond.rx;
      const dy = (agent.y - SCENE_ZONES.pond.cy) / SCENE_ZONES.pond.ry;
      expect(Math.hypot(dx, dy)).toBeLessThanOrEqual(0.86);
    }
  });

  it('flyer explores the sky band and stays in scene bounds', () => {
    const rng = mulberry32(11);
    const agent = createAgent('flyer', SCENE_ZONES, rng);
    let minY = Infinity;
    for (let i = 0; i < 60 * 120; i++) {
      stepAgent(agent, 'flyer', SCENE_ZONES, DT, rng);
      minY = Math.min(minY, agent.y);
      expect(agent.x).toBeGreaterThanOrEqual(SCENE_ZONES.minX - 0.001);
      expect(agent.x).toBeLessThanOrEqual(SCENE_ZONES.maxX + 0.001);
      expect(agent.y).toBeGreaterThanOrEqual(SCENE_ZONES.skyMinY - 2.001);
      expect(agent.y).toBeLessThanOrEqual(SCENE_ZONES.skyMaxY + 14.001);
    }
    expect(minY).toBeLessThan(SCENE_ZONES.groundMinY);
  });

  it('hopper lands back on the ground between hops', () => {
    const rng = mulberry32(23);
    const agent = createAgent('hopper', SCENE_ZONES, rng);
    let landed = false;
    for (let i = 0; i < 60 * 60; i++) {
      stepAgent(agent, 'hopper', SCENE_ZONES, DT, rng);
      if (agent.mode !== 'hop-air') landed = true;
      expect(agent.y).toBeLessThanOrEqual(SCENE_ZONES.groundMaxY + 0.001);
    }
    expect(landed).toBe(true);
  });

  it('floater drifts slowly and never NaNs', () => {
    const agent = simulate('floater', 240, 3);
    expect(Number.isFinite(agent.x)).toBe(true);
    expect(Number.isFinite(agent.y)).toBe(true);
  });

  it('handles huge dt spikes without exploding', () => {
    const rng = mulberry32(77);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    for (let i = 0; i < 100; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, 5, rng);
    }
    expect(Number.isFinite(agent.x)).toBe(true);
    expect(Number.isFinite(agent.y)).toBe(true);
  });
});

describe('facing', () => {
  it('faces left when the goal is to the left', () => {
    const rng = mulberry32(31);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 80;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.vx = 0;
    agent.facing = 1;
    agent.stepping = true;
    agent.stepT = 0.2;
    agent.pauseT = 0;
    let sawLeft = false;
    for (let i = 0; i < 30; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      const facing = agent.facing as 1 | -1;
      if (facing === -1) sawLeft = true;
    }
    expect(sawLeft).toBe(true);
  });

  it('squashes through zero while turning instead of snapping', () => {
    const rng = mulberry32(71);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 80;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.vx = 0;
    agent.facing = 1;
    agent.stepping = true;
    agent.stepT = 0.2;
    agent.pauseT = 0;
    let turned = false;
    let sawSquash = false;
    for (let i = 0; i < 60; i++) {
      const before = agent.facing as 1 | -1;
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      const after = agent.facing as 1 | -1;
      if (after !== before) turned = true;
      if (turned && Math.abs(gaitFacing(agent)) < 0.99) sawSquash = true;
    }
    expect(turned).toBe(true);
    expect(sawSquash).toBe(true);
  });

  it('glances around while idle', () => {
    const rng = mulberry32(73);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'idle';
    agent.timer = 999;
    let flips = 0;
    let prev: 1 | -1 = agent.facing;
    for (let i = 0; i < 60 * 60; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      const facing = agent.facing as 1 | -1;
      if (facing !== prev) {
        flips++;
        prev = facing;
      }
    }
    expect(flips).toBeGreaterThan(2);
  });
});

describe('naturalism', () => {
  it('takes occasional curious long pauses mid-walk', () => {
    const rng = mulberry32(79);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const plantDs = new Set<number>();
    for (let i = 0; i < 60 * 90; i++) {
      const wasStepping = agent.stepping;
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (wasStepping && !agent.stepping && agent.mode === 'move') {
        plantDs.add(agent.plantD);
      }
    }
    expect([...plantDs].some((d) => d > 0.5)).toBe(true);
    expect([...plantDs].some((d) => d < 0.2)).toBe(true);
  });

  it('mixes short strolls with long treks when choosing goals', () => {
    const rng = mulberry32(83);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const shortGoals: number[] = [];
    const longGoals: number[] = [];
    let prevX = agent.x;
    for (let i = 0; i < 60 * 180; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.mode === 'move' && agent.lastMode !== 'move' && agent.goal) {
        const dist = Math.abs(agent.goal.x - prevX);
        if (dist < 22) shortGoals.push(dist);
        else longGoals.push(dist);
      }
      if (agent.mode === 'idle' && agent.lastMode === 'move') {
        prevX = agent.x;
      }
    }
    expect(shortGoals.length).toBeGreaterThan(0);
    expect(longGoals.length).toBeGreaterThan(0);
  });
});

describe('gait', () => {
  it('takes quick steps with brief plants and zero velocity while planted', () => {
    const rng = mulberry32(13);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    let swingFrames = 0;
    let plantFrames = 0;
    let footfalls = 0;
    for (let i = 0; i < 60 * 60; i++) {
      const wasStepping = agent.stepping;
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.mode !== 'move') continue;
      if (agent.stepping) {
        swingFrames++;
      } else {
        plantFrames++;
        expect(agent.vx).toBe(0);
        expect(agent.vy).toBe(0);
        if (wasStepping) footfalls++;
      }
    }
    expect(swingFrames).toBeGreaterThan(0);
    expect(plantFrames).toBeGreaterThan(0);
    expect(footfalls).toBeGreaterThan(50);
  });

  it('moves only during short swings and covers ground in pulses', () => {
    const rng = mulberry32(17);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.pauseT = 0;
    agent.stride = 1;
    agent.stepsTaken = 4;
    const startX = agent.x;
    const speeds: number[] = [];
    for (let i = 0; i < Math.ceil(WALK_SWING_DURATION / DT); i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      speeds.push(Math.hypot(agent.vx, agent.vy));
    }
    const peak = 6 * 0.9;
    expect(speeds[0]).toBeLessThan(peak * 0.75);
    expect(Math.max(...speeds)).toBeGreaterThan(peak * 0.95);
    expect(agent.stepping).toBe(false);
    expect(agent.vx).toBe(0);
    expect(Math.abs(agent.x - startX)).toBeGreaterThan(0.5);
  });

  it('gaitBob lifts only mid-swing', () => {
    const rng = mulberry32(19);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'idle';
    expect(gaitBob(agent)).toBe(0);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    expect(gaitBob(agent)).toBe(0);
    agent.stepping = true;
    agent.stepT = 0;
    expect(gaitBob(agent)).toBe(0);
    agent.stepT = WALK_SWING_DURATION / 2;
    expect(gaitBob(agent)).toBeCloseTo(-0.6, 5);
    agent.stepT = WALK_SWING_DURATION;
    expect(gaitBob(agent)).toBe(0);
  });

  it('gaitSquash stretches mid-swing and compresses on footfall', () => {
    const rng = mulberry32(23);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    expect(gaitSquash(agent)).toBe(1);
    agent.stepT = WALK_SWING_DURATION / 2;
    expect(gaitSquash(agent)).toBeCloseTo(1.06, 5);
    agent.stepping = false;
    agent.plantD = 0.15;
    agent.pauseT = 0.15;
    expect(gaitSquash(agent)).toBeCloseTo(0.88, 5);
    agent.pauseT = 0.11;
    expect(gaitSquash(agent)).toBeCloseTo(0.93333, 4);
    agent.pauseT = 0.05;
    expect(gaitSquash(agent)).toBe(1);
  });

  it('alternates leg direction on every footfall', () => {
    const rng = mulberry32(31);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 60; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      seen.add(agent.legDir);
    }
    expect(seen.has(1)).toBe(true);
    expect(seen.has(-1)).toBe(true);
  });

  it('walker still arrives at goals while stepping', () => {
    const rng = mulberry32(29);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    let arrived = false;
    for (let i = 0; i < 60 * 120; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.mode === 'idle' && agent.lastMode === 'move') arrived = true;
    }
    expect(arrived).toBe(true);
  });

  it('first steps after idle are slower, ramping to cruise', () => {
    const rng = mulberry32(59);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 40;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.stride = 1;
    agent.swingD = WALK_SWING_DURATION;
    agent.stepsTaken = 1;
    const first: number[] = [];
    for (let i = 0; i < Math.ceil(WALK_SWING_DURATION / DT); i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      first.push(Math.hypot(agent.vx, agent.vy));
    }
    agent.stepping = true;
    agent.stepT = 0;
    agent.stride = 1;
    agent.swingD = WALK_SWING_DURATION;
    agent.stepsTaken = 5;
    const warmed: number[] = [];
    for (let i = 0; i < Math.ceil(WALK_SWING_DURATION / DT); i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      warmed.push(Math.hypot(agent.vx, agent.vy));
    }
    expect(Math.max(...first)).toBeLessThan(6 * 0.9 * 0.85);
    expect(Math.max(...warmed)).toBeGreaterThan(6 * 0.9 * 0.95);
  });

  it('steps shrink as the walker nears its goal', () => {
    const rng = mulberry32(61);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 12;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.stride = 1;
    agent.stepsTaken = 5;
    agent.swingD = WALK_SWING_DURATION;
    const speeds: number[] = [];
    for (let i = 0; i < Math.ceil(WALK_SWING_DURATION / DT); i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      speeds.push(Math.hypot(agent.vx, agent.vy));
    }
    expect(Math.max(...speeds)).toBeLessThan(6 * 0.9 * 0.45 + 0.05);
  });

  it('step timing jitters so cadence is never metronomic', () => {
    const rng = mulberry32(67);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const swingDs = new Set<number>();
    let wasStepping = false;
    for (let i = 0; i < 60 * 60; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.mode !== 'move') continue;
      if (agent.stepping && !wasStepping) swingDs.add(agent.swingD);
      wasStepping = agent.stepping;
    }
    expect(swingDs.size).toBeGreaterThan(3);
  });
});

describe('gaitLegs', () => {
  it('is neutral when not moving or while idle', () => {
    const rng = mulberry32(37);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    expect(gaitLegs(agent)).toEqual({ x: 0, skew: 0 });
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    agent.plantD = 0.4;
    agent.pauseT = 0.2;
    expect(gaitLegs(agent)).toEqual({ x: 0, skew: 0 });
  });

  it('slides legs back through the swing with alternating skew', () => {
    const rng = mulberry32(41);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    expect(gaitLegs(agent)).toEqual({ x: 0, skew: 0 });
    agent.stepT = WALK_SWING_DURATION / 2;
    const mid = gaitLegs(agent);
    expect(mid.x).toBeCloseTo(2.5, 5);
    expect(mid.skew).toBeCloseTo(14, 5);
    agent.legDir = -1;
    expect(gaitLegs(agent).skew).toBeCloseTo(-14, 5);
    agent.stepT = WALK_SWING_DURATION;
    expect(gaitLegs(agent).x).toBeCloseTo(5, 5);
  });

  it('snaps legs back to neutral shortly after the footfall', () => {
    const rng = mulberry32(43);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    agent.plantD = 0.15;
    agent.pauseT = 0.15;
    expect(gaitLegs(agent).x).toBeCloseTo(5, 5);
    agent.pauseT = 0.12;
    expect(gaitLegs(agent).x).toBeCloseTo(2.5, 5);
    agent.pauseT = 0.05;
    expect(gaitLegs(agent).x).toBe(0);
  });
});

describe('gaitWaddle', () => {
  it('rocks the body only mid-swing, alternating direction per footfall', () => {
    const rng = mulberry32(47);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'idle';
    expect(gaitWaddle(agent)).toBe(0);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    expect(gaitWaddle(agent)).toBe(0);
    agent.stepping = true;
    agent.stepT = 0;
    expect(gaitWaddle(agent)).toBe(0);
    agent.facing = 1;
    agent.legDir = 1;
    agent.stepT = WALK_SWING_DURATION / 2;
    expect(gaitWaddle(agent)).toBeCloseTo(9, 5);
    agent.legDir = -1;
    expect(gaitWaddle(agent)).toBeCloseTo(-5, 5);
    agent.facing = -1;
    expect(gaitWaddle(agent)).toBeCloseTo(-9, 5);
    agent.stepT = WALK_SWING_DURATION;
    expect(gaitWaddle(agent)).toBe(0);
  });

  it('waddle and leg skew stay in phase within a swing', () => {
    const rng = mulberry32(53);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.legDir = 1;
    agent.stepT = WALK_SWING_DURATION / 4;
    const tilt = gaitWaddle(agent);
    const skew = gaitLegs(agent).skew;
    expect(tilt).toBeGreaterThan(0);
    expect(skew).toBeGreaterThan(0);
    expect(Math.sign(tilt)).toBe(Math.sign(skew));
  });
});

describe('bobOffset', () => {
  it('is zero for ground profiles', () => {
    expect(bobOffset('walker', 1.234)).toBe(0);
    expect(bobOffset('hopper', 4.56)).toBe(0);
  });

  it('oscillates for airborne profiles', () => {
    const a = bobOffset('flyer', 0);
    const b = bobOffset('flyer', 0.6);
    const c = bobOffset('flyer', 1.8);
    expect(a).toBe(0);
    expect(b).toBeCloseTo(2.2, 5);
    expect(c).toBeCloseTo(-2.2, 5);
  });
});
