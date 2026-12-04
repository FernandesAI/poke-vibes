import { describe, expect, it } from 'vitest';
import {
  bobOffset,
  createAgent,
  FLAP_PERIOD,
  flapSquash,
  gaitBob,
  gaitFacing,
  gaitLegs,
  gaitSquash,
  mulberry32,
  SCENE_ZONES,
  stepAgent,
  WALK_BODY_NUDGE,
  WALK_BOB,
  WALK_LEG_SKEW,
  WALK_LEG_SLIDE,
  WALK_STRIDE,
  SWIM_BOB,
  WALK_STEP_SQUASH,
  WALK_TURN_DURATION,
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

  it('swimmer paddles in distance-locked strokes instead of gliding', () => {
    const rng = mulberry32(57);
    const agent = createAgent('swimmer', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: SCENE_ZONES.pond.cx - 6, y: SCENE_ZONES.pond.cy };
    agent.x = SCENE_ZONES.pond.cx + 6;
    agent.facing = -1;
    agent.stepT = 0;
    let strokes = 0;
    let prevLegDir: 1 | -1 = agent.legDir;
    let maxBob = 0;
    for (let i = 0; i < 60 * 6; i++) {
      if (agent.mode !== 'move') {
        agent.mode = 'move';
        agent.goal = { x: SCENE_ZONES.pond.cx - 6, y: SCENE_ZONES.pond.cy };
        agent.x = SCENE_ZONES.pond.cx + 6;
        agent.y = SCENE_ZONES.pond.cy;
        agent.stepping = true;
      }
      stepAgent(agent, 'swimmer', SCENE_ZONES, DT, mulberry32(59));
      if (agent.legDir !== prevLegDir) strokes++;
      prevLegDir = agent.legDir as 1 | -1;
      maxBob = Math.max(maxBob, Math.abs(gaitBob(agent)));
      expect(agent.strideAcc).toBeLessThan(agent.stride + 0.06);
    }
    expect(strokes).toBeGreaterThan(5);
    expect(maxBob).toBeGreaterThan(0);
    expect(maxBob).toBeLessThanOrEqual(SWIM_BOB + 1e-9);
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

  it('pivots through a narrow profile without ever inverting flat', () => {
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
    let sawNarrow = false;
    let sawSwap = false;
    for (let i = 0; i < 60; i++) {
      const before = agent.facing as 1 | -1;
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      const after = agent.facing as 1 | -1;
      if (after !== before) turned = true;
      const rendered = gaitFacing(agent);
      expect(Math.abs(rendered)).toBeGreaterThan(0.3);
      if (turned && Math.abs(rendered) < 0.5) sawNarrow = true;
      if (Math.abs(rendered) < 0.5 && Math.sign(rendered) !== before) sawSwap = true;
    }
    expect(turned).toBe(true);
    expect(sawNarrow).toBe(true);
    expect(sawSwap).toBe(true);
  });

  it('holds position while turning instead of sliding through the turn', () => {
    const rng = mulberry32(91);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 80;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.turnFrom = 1;
    agent.facing = -1;
    agent.stepping = true;
    agent.stepT = 0.2;
    agent.pauseT = 0;
    agent.turnT = WALK_TURN_DURATION;
    const startX = agent.x;
    let turned = false;
    while (agent.turnT > 0) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      turned = true;
      if (agent.turnT > 0) {
        expect(agent.x).toBe(startX);
        expect(agent.vx).toBe(0);
        expect(agent.vy).toBe(0);
      }
    }
    expect(turned).toBe(true);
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
  it('takes occasional curious pauses mid-walk, between 0.5s and 0.9s', () => {
    const rng = mulberry32(79);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    const pauses: number[] = [];
    for (let i = 0; i < 60 * 120; i++) {
      const wasStepping = agent.stepping;
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (wasStepping && !agent.stepping && agent.mode === 'move') {
        pauses.push(agent.pauseT);
      }
    }
    expect(pauses.length).toBeGreaterThan(0);
    for (const pause of pauses) {
      expect(pause).toBeGreaterThanOrEqual(0.5 - 1e-9);
      expect(pause).toBeLessThanOrEqual(0.9 + 1e-9);
    }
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
  it('walks at constant cruise speed while stepping and far from the goal', () => {
    const rng = mulberry32(17);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 40;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 90, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.pauseT = 0;
    const speeds: number[] = [];
    for (let i = 0; i < 40; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.stepping) speeds.push(Math.hypot(agent.vx, agent.vy));
    }
    expect(speeds.length).toBeGreaterThan(10);
    for (const speed of speeds) {
      expect(speed).toBeGreaterThan(6 * 0.99);
      expect(speed).toBeLessThan(6 * 1.01);
    }
  });

  it('locks leg flips to distance traveled, not the clock', () => {
    const rng = mulberry32(13);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: 90, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.pauseT = 0;
    const seen = new Set<number>();
    let flips = 0;
    let prevLegDir: 1 | -1 = agent.legDir;
    for (let i = 0; i < 60 * 10; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (!agent.stepping) {
        agent.stepping = true;
        agent.pauseT = 0;
        continue;
      }
      const legDir = agent.legDir as 1 | -1;
      if (legDir !== prevLegDir) flips++;
      seen.add(legDir);
      prevLegDir = legDir;
      expect(agent.strideAcc).toBeLessThan(WALK_STRIDE + 0.2);
    }
    expect(seen.has(1)).toBe(true);
    expect(seen.has(-1)).toBe(true);
    expect(flips).toBeGreaterThan(12);
    expect(flips).toBeLessThan(60);
  });

  it('paces the stride faster when moving quickly than when closing in', () => {
    const cruise = createAgent('walker', SCENE_ZONES, mulberry32(31));
    const closing = createAgent('walker', SCENE_ZONES, mulberry32(37));
    for (const agent of [cruise, closing]) {
      agent.mode = 'move';
      agent.stepping = true;
      agent.pauseT = 0;
      agent.stepT = 0;
    }
    let cruiseFlips = 0;
    let closingFlips = 0;
    let prevCruise: 1 | -1 = cruise.legDir;
    let prevClosing: 1 | -1 = closing.legDir;
    for (let i = 0; i < 60 * 6; i++) {
      cruise.goal = { x: 90, y: 60 };
      cruise.x = 40;
      cruise.facing = 1;
      cruise.turnT = 0;
      stepAgent(cruise, 'walker', SCENE_ZONES, DT, mulberry32(41));
      if (cruise.legDir !== prevCruise) cruiseFlips++;
      prevCruise = cruise.legDir as 1 | -1;

      closing.goal = { x: 3, y: 60 };
      closing.x = 4;
      closing.facing = -1;
      closing.turnT = 0;
      stepAgent(closing, 'walker', SCENE_ZONES, DT, mulberry32(43));
      if (closing.legDir !== prevClosing) closingFlips++;
      prevClosing = closing.legDir as 1 | -1;
    }
    expect(cruiseFlips).toBeGreaterThan(10);
    expect(closingFlips).toBeGreaterThan(3);
    expect(cruiseFlips).toBeGreaterThan(closingFlips * 1.5);
  });

  it('gaitBob peaks right after a pose flip and settles mid-step', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(19));
    agent.mode = 'idle';
    expect(gaitBob(agent)).toBe(0);
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    expect(gaitBob(agent)).toBe(0);
    agent.stepping = true;
    agent.strideAcc = 0;
    expect(gaitBob(agent)).toBeCloseTo(WALK_BOB, 5);
    agent.strideAcc = WALK_STRIDE / 2;
    expect(gaitBob(agent)).toBeCloseTo(0, 5);
    agent.strideAcc = WALK_STRIDE;
    expect(gaitBob(agent)).toBeCloseTo(WALK_BOB, 5);
  });

  it('gaitSquash compresses at the footfall and recovers mid-step', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(23));
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    expect(gaitSquash(agent)).toBe(1);
    agent.stepping = true;
    agent.strideAcc = 0;
    expect(gaitSquash(agent)).toBeCloseTo(1 - WALK_STEP_SQUASH, 5);
    agent.strideAcc = WALK_STRIDE / 2;
    expect(gaitSquash(agent)).toBe(1);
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

  it('slows down smoothly inside the settle radius near the goal', () => {
    const rng = mulberry32(61);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 12;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.pauseT = 0;
    let maxSpeed = 0;
    for (let i = 0; i < 30; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
      if (agent.stepping) maxSpeed = Math.max(maxSpeed, Math.hypot(agent.vx, agent.vy));
    }
    expect(maxSpeed).toBeLessThan(6 * 0.9);
  });
});

describe('gaitLegs', () => {
  it('is neutral when not moving or while idle', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(37));
    expect(gaitLegs(agent)).toEqual({ legsX: 0, bodyX: 0, skew: 0 });
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = false;
    agent.pauseT = 0.2;
    expect(gaitLegs(agent)).toEqual({ legsX: 0, bodyX: 0, skew: 0 });
  });

  it('alternates leg slide and skew per pose without mirroring the sprite', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(41));
    agent.mode = 'move';
    agent.goal = { x: 10, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.legDir = 1;
    expect(gaitLegs(agent)).toEqual({ legsX: WALK_LEG_SLIDE, bodyX: -WALK_BODY_NUDGE, skew: WALK_LEG_SKEW });
    agent.legDir = -1;
    expect(gaitLegs(agent)).toEqual({ legsX: -WALK_LEG_SLIDE, bodyX: WALK_BODY_NUDGE, skew: -WALK_LEG_SKEW });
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

describe('flapSquash', () => {
  it('is neutral for non-flyers', () => {
    for (const profile of ['walker', 'hopper', 'floater', 'swimmer'] as const) {
      expect(flapSquash(profile, 0.13)).toBe(1);
    }
  });

  it('oscillates at the flap period for flyers', () => {
    expect(flapSquash('flyer', 0)).toBe(1);
    expect(flapSquash('flyer', FLAP_PERIOD / 4)).toBeCloseTo(1.05, 5);
    expect(flapSquash('flyer', (3 * FLAP_PERIOD) / 4)).toBeCloseTo(0.95, 5);
    expect(flapSquash('flyer', FLAP_PERIOD)).toBeCloseTo(1, 5);
  });
});
