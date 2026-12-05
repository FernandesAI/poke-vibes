import { describe, expect, it } from 'vitest';
import {

  bobOffset,
  createAgent,
  FLAP_PERIOD,
  flapSquash,
  gaitBob,
  gaitBank,
  gaitFacing,
  gaitLegs,
  gaitSquash,
  FLYER_BANK_MAX,
  FLYER_BANK_RATE,
  HOP_MAX_VX,
  HOP_PAUSE_MAX,
  HOP_PAUSE_MIN,
  HOP_STRETCH_MAX,
  HOP_VX_JITTER_MAX,
  HOP_VY_MAX,
  HOP_VY_MIN,
  hopperStretch,
  mulberry32,
  gaitMicro,
  gaitMicroPose,
  gaitMicroSquash,
  MICRO_SIT_MAX,
  MICRO_SIT_MIN,
  MICRO_DURATION_MAX,
  MICRO_DURATION_MIN,
  MICRO_GRAZE_MAX,
  MICRO_GRAZE_MIN,
  SCENE_ZONES,
  SPEED_JITTER_MAX,
  SPEED_JITTER_MIN,
  stepAgent,
  WALK_ACCEL_START,
  WALK_ACCEL_TIME,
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
import { movementPersonality } from './personality';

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
      agent.x = SCENE_ZONES.pond.cx + 6;
      agent.y = SCENE_ZONES.pond.cy;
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
    agent.speedJitter = 1;
    agent.moveT = WALK_ACCEL_TIME;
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

  it('eases into a walk when resuming movement', () => {
    const rng = mulberry32(17);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.x = 40;
    agent.y = 60;
    agent.mode = 'move';
    agent.goal = { x: 90, y: 60 };
    agent.stepping = true;
    agent.stepT = 0;
    agent.moveT = 0;
    agent.pauseT = 0;
    agent.speedJitter = 1;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
    const early = Math.hypot(agent.vx, agent.vy);
    expect(early).toBeGreaterThan(6 * WALK_ACCEL_START * 0.9);
    expect(early).toBeLessThan(6 * 0.8);
    agent.moveT = WALK_ACCEL_TIME + 1;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
    expect(Math.hypot(agent.vx, agent.vy)).toBeGreaterThan(6 * 0.99);
  });

  it('gives each agent an individual cruise speed', () => {
    for (const seed of [3, 5, 7, 11]) {
      const agent = createAgent('flyer', SCENE_ZONES, mulberry32(seed));
      expect(agent.speedJitter).toBeGreaterThanOrEqual(SPEED_JITTER_MIN);
      expect(agent.speedJitter).toBeLessThanOrEqual(SPEED_JITTER_MAX);
    }
    const a = createAgent('flyer', SCENE_ZONES, mulberry32(3));
    const b = createAgent('flyer', SCENE_ZONES, mulberry32(9));
    expect(a.speedJitter).not.toBe(b.speedJitter);
  });

  it('eases speed when closing on a goal and cruises when far away', () => {
    const rng = mulberry32(11);
    const near = createAgent('flyer', SCENE_ZONES, rng);
    const far = createAgent('flyer', SCENE_ZONES, mulberry32(13));
    for (const agent of [near, far]) agent.speedJitter = 1;
    for (let i = 0; i < 60 * 3; i++) {
      near.mode = 'move';
      near.goal = { x: SCENE_ZONES.pond.cx, y: SCENE_ZONES.pond.cy };
      near.x = SCENE_ZONES.pond.cx - 8;
      near.y = SCENE_ZONES.pond.cy;
      far.mode = 'move';
      far.goal = { x: SCENE_ZONES.pond.cx, y: SCENE_ZONES.pond.cy };
      far.x = SCENE_ZONES.pond.cx - 40;
      far.y = SCENE_ZONES.pond.cy;
      stepAgent(near, 'flyer', SCENE_ZONES, DT, mulberry32(21));
      stepAgent(far, 'flyer', SCENE_ZONES, DT, mulberry32(23));
    }
    expect(Math.abs(near.vx)).toBeLessThan(11 * 0.85);
    expect(Math.abs(near.vx)).toBeGreaterThan(11 * 0.4);
    expect(Math.abs(far.vx)).toBeGreaterThan(11 * 0.95);
  });

  it('banks flyers into their turns and leaves walkers level', () => {
    const flyer = createAgent('flyer', SCENE_ZONES, mulberry32(5));
    flyer.vx = 4;
    expect(gaitBank(flyer)).toBeCloseTo(4 * FLYER_BANK_RATE, 5);
    flyer.vx = 40;
    expect(gaitBank(flyer)).toBe(FLYER_BANK_MAX);
    flyer.vx = -40;
    expect(gaitBank(flyer)).toBe(-FLYER_BANK_MAX);
    const walker = createAgent('walker', SCENE_ZONES, mulberry32(7));
    walker.vx = 4;
    expect(gaitBank(walker)).toBe(0);
  });

  it('gives non-walkers an eased turn instead of an instant flip', () => {
    const rng = mulberry32(15);
    const agent = createAgent('swimmer', SCENE_ZONES, rng);
    agent.mode = 'move';
    agent.goal = { x: SCENE_ZONES.pond.cx + 8, y: SCENE_ZONES.pond.cy };
    agent.x = SCENE_ZONES.pond.cx;
    agent.y = SCENE_ZONES.pond.cy;
    agent.facing = -1 as 1 | -1;
    agent.vx = -1;
    let turned = false;
    for (let i = 0; i < 60; i++) {
      const before = agent.facing;
      stepAgent(agent, 'swimmer', SCENE_ZONES, DT, rng);
      agent.x = SCENE_ZONES.pond.cx;
      agent.y = SCENE_ZONES.pond.cy;
      if (before === -1 && agent.facing === 1) {
        turned = true;
        break;
      }
    }
    expect(turned).toBe(true);
    expect(agent.turnT).toBeGreaterThan(0);
    expect(gaitFacing(agent)).toBeLessThan(1);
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

  it('paces the stride briskly while cruising and settles once arrived', () => {
    const cruise = createAgent('walker', SCENE_ZONES, mulberry32(31));
    const arrived = createAgent('walker', SCENE_ZONES, mulberry32(37));
    for (const agent of [cruise, arrived]) {
      agent.mode = 'move';
      agent.stepping = true;
      agent.pauseT = 0;
      agent.stepT = 0;
    }
    let cruiseFlips = 0;
    let arrivedFlips = 0;
    let prevCruise: 1 | -1 = cruise.legDir;
    let prevArrived: 1 | -1 = arrived.legDir;
    for (let i = 0; i < 60 * 6; i++) {
      cruise.goal = { x: 90, y: 60 };
      cruise.x = 40;
      cruise.y = 60;
      cruise.facing = 1;
      cruise.turnT = 0;
      stepAgent(cruise, 'walker', SCENE_ZONES, DT, mulberry32(41));
      if (cruise.legDir !== prevCruise) cruiseFlips++;
      prevCruise = cruise.legDir as 1 | -1;

      arrived.goal = { x: 3, y: 60 };
      arrived.x = 4;
      arrived.y = 60;
      arrived.facing = -1;
      arrived.turnT = 0;
      stepAgent(arrived, 'walker', SCENE_ZONES, DT, mulberry32(43));
      if (arrived.legDir !== prevArrived) arrivedFlips++;
      prevArrived = arrived.legDir as 1 | -1;
    }
    expect(cruiseFlips).toBeGreaterThan(10);
    expect(cruiseFlips).toBeGreaterThan(arrivedFlips);
    expect(arrived.mode).toBe('idle');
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

describe('hopper variable impulse', () => {
  const DT = 1 / 60;

  function launchWith(rng: () => number) {
    const agent = createAgent('hopper', SCENE_ZONES, rng);
    for (let i = 0; i < 60 * 30; i++) {
      stepAgent(agent, 'hopper', SCENE_ZONES, DT, rng);
      if (agent.mode === 'hop-air') break;
    }
    return agent;
  }

  it('launches hops within the randomized impulse bounds', () => {
    const agent = launchWith(mulberry32(101));
    expect(agent.mode).toBe('hop-air');
    expect(agent.vy).toBeLessThanOrEqual(-HOP_VY_MIN + 0.001);
    expect(agent.vy).toBeGreaterThanOrEqual(-HOP_VY_MAX - 0.001);
    expect(Math.abs(agent.vx)).toBeLessThanOrEqual(HOP_MAX_VX * HOP_VX_JITTER_MAX + 0.001);
  });

  it('varies hop strength between launches', () => {
    const a = launchWith(mulberry32(202)).vy;
    const b = launchWith(mulberry32(303)).vy;
    expect(a).not.toBe(b);
  });

  it('randomizes ground pause between hops', () => {
    const agent = launchWith(mulberry32(404));
    const rng = mulberry32(405);
    let paused = false;
    for (let i = 0; i < 60 * 30; i++) {
      stepAgent(agent, 'hopper', SCENE_ZONES, DT, rng);
      if (agent.mode === 'hop-ground' && agent.timer > 0) {
        paused = true;
        expect(agent.timer).toBeGreaterThanOrEqual(HOP_PAUSE_MIN - 0.001);
        expect(agent.timer).toBeLessThanOrEqual(HOP_PAUSE_MAX + 0.001);
        break;
      }
    }
    expect(paused).toBe(true);
  });

  it('stretches on rise and squashes on fall, clamped', () => {
    const rng = mulberry32(505);
    const agent = createAgent('hopper', SCENE_ZONES, rng);
    agent.profile = 'hopper';
    agent.mode = 'hop-air';
    agent.vy = -10;
    expect(hopperStretch(agent)).toBeCloseTo(1.08, 5);
    agent.vy = 10;
    expect(hopperStretch(agent)).toBeCloseTo(0.92, 5);
    agent.vy = -40;
    expect(hopperStretch(agent)).toBeCloseTo(1 + HOP_STRETCH_MAX, 5);
    agent.vy = 40;
    expect(hopperStretch(agent)).toBeCloseTo(1 - HOP_STRETCH_MAX, 5);
    agent.mode = 'idle';
    expect(hopperStretch(agent)).toBe(1);
  });
});

describe('species personality wiring', () => {
  const DT = 1 / 60;

  function queueRng(values: number[]): () => number {
    let i = 0;
    return () => {
      const v = values[Math.min(i, values.length - 1)];
      i += 1;
      return v ?? 0.99;
    };
  }

  it('adopts the species personality when one is provided', () => {
    const personality = movementPersonality(25);
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(31), personality);
    expect(agent.speedJitter).toBe(personality.tempo);
    expect(agent.stride).toBeCloseTo(WALK_STRIDE * personality.strideScale);
    expect(agent.napBias).toBe(personality.napBias);
    expect(agent.lookExtra).toBe(personality.lookExtra);
    expect(agent.sitBias).toBe(personality.sitBias);
  });

  it('keeps random jitter and neutral biases without a personality', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(32));
    expect(agent.napBias).toBe(1);
    expect(agent.lookExtra).toBe(0);
    expect(agent.sitBias).toBe(0);
    expect(agent.stride).toBe(WALK_STRIDE);
  });

  it('naps less often for low-nap personalities', () => {
    const sleepy = createAgent('walker', SCENE_ZONES, mulberry32(33), { tempo: 1, strideScale: 1, napBias: 0, lookExtra: 0, sitBias: 0 });
    sleepy.mode = 'idle';
    sleepy.timer = DT / 2;
    stepAgent(sleepy, 'walker', SCENE_ZONES, DT, () => 0.34);
    expect(sleepy.mode).not.toBe('nap');

    const calm = createAgent('walker', SCENE_ZONES, mulberry32(34), { tempo: 1, strideScale: 1, napBias: 1, lookExtra: 0, sitBias: 0 });
    calm.mode = 'idle';
    calm.timer = DT / 2;
    stepAgent(calm, 'walker', SCENE_ZONES, DT, () => 0.34);
    expect(calm.mode).toBe('nap');
  });

  it('look-heavy personalities glance more without breaking the base mix', () => {
    const curious = createAgent('walker', SCENE_ZONES, mulberry32(35), { tempo: 1, strideScale: 1, napBias: 1, lookExtra: 0.9, sitBias: 0 });
    curious.mode = 'idle';
    curious.timer = 999;
    stepAgent(curious, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.1, 0.5]));
    expect(curious.micro).toBe('look');
  });

  it('skips the extra glance roll when lookExtra is zero', () => {
    const plain = createAgent('walker', SCENE_ZONES, mulberry32(36));
    plain.mode = 'idle';
    plain.timer = 999;
    stepAgent(plain, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.6, 0.5]));
    expect(plain.micro).toBe('graze');
  });

  it('sits down for grounded profiles with a sit bias', () => {
    const sitter = createAgent('walker', SCENE_ZONES, mulberry32(37), { tempo: 1, strideScale: 1, napBias: 1, lookExtra: 0, sitBias: 0.5 });
    sitter.mode = 'idle';
    sitter.timer = 999;
    stepAgent(sitter, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.9, 0.05, 0.5]));
    expect(sitter.micro).toBe('sit');
    expect(sitter.microDur).toBeGreaterThanOrEqual(MICRO_SIT_MIN - 0.001);
    expect(sitter.microDur).toBeLessThanOrEqual(MICRO_SIT_MAX + 0.001);
    expect(sitter.microT).toBe(sitter.microDur);
  });

  it('never sits without a sit bias and keeps the legacy look path', () => {
    const plain = createAgent('walker', SCENE_ZONES, mulberry32(38));
    plain.mode = 'idle';
    plain.timer = 999;
    stepAgent(plain, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.9, 0.5]));
    expect(plain.micro).toBe('look');
  });

  it('resists sitting when the roll fails and falls back to looking', () => {
    const picky = createAgent('walker', SCENE_ZONES, mulberry32(39), { tempo: 1, strideScale: 1, napBias: 1, lookExtra: 0, sitBias: 0.5 });
    picky.mode = 'idle';
    picky.timer = 999;
    stepAgent(picky, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.9, 0.9, 0.5]));
    expect(picky.micro).toBe('look');
  });

  it('squashes the body smoothly across a sit and restores it at the edges', () => {
    const sitter = createAgent('walker', SCENE_ZONES, mulberry32(40), { tempo: 1, strideScale: 1, napBias: 1, lookExtra: 0, sitBias: 0.5 });
    sitter.mode = 'idle';
    sitter.micro = 'sit';
    sitter.microDur = 2;
    sitter.microT = 1;
    const mid = gaitMicroSquash(sitter);
    expect(mid).toBeLessThan(1);
    expect(mid).toBeGreaterThan(1 - 0.13);

    sitter.microT = 0.01;
    expect(gaitMicroSquash(sitter)).toBeCloseTo(1, 1);

    sitter.microT = 0;
    sitter.micro = null;
    expect(gaitMicroSquash(sitter)).toBe(1);
  });
});

describe('idle micro-behaviors', () => {
  const DT = 1 / 60;
  const always = () => 0;

  it('starts a peck for grounded profiles while idle', () => {
    for (const profile of ['walker', 'hopper'] as const) {
      const rng = mulberry32(11);
      const agent = createAgent(profile, SCENE_ZONES, rng);
      agent.mode = 'idle';
      agent.timer = 999;
      stepAgent(agent, profile, SCENE_ZONES, DT, always);
      expect(agent.micro).toBe('peck');
      expect(agent.microT).toBeGreaterThanOrEqual(MICRO_DURATION_MIN - 0.001);
      expect(agent.microT).toBeLessThanOrEqual(MICRO_DURATION_MAX + 0.001);
    }
  });

  it('never pecks for airborne profiles', () => {
    for (const profile of ['flyer', 'floater', 'swimmer'] as const) {
      const rng = mulberry32(12);
      const agent = createAgent(profile, SCENE_ZONES, rng);
      agent.mode = 'idle';
      agent.timer = 999;
      stepAgent(agent, profile, SCENE_ZONES, DT, always);
      expect(agent.micro).toBeNull();
    }
  });

  it('decays the peck and clears it when done', () => {
    const rng = mulberry32(13);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    agent.mode = 'idle';
    agent.timer = 999;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, always);
    expect(agent.micro).toBe('peck');
    for (let i = 0; i < 60 * 2; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, () => 0.99);
    }
    expect(agent.micro).toBeNull();
    expect(agent.microT).toBe(0);
  });

  it('gaitMicro rises and falls inside the peck window', () => {
    const rng = mulberry32(14);
    const agent = createAgent('walker', SCENE_ZONES, rng);
    expect(gaitMicro(agent)).toBe(0);
    agent.micro = 'peck';
    agent.microDur = 0.6;
    agent.microT = 0.6;
    expect(gaitMicro(agent)).toBeCloseTo(0, 5);
    agent.microT = 0.3;
    expect(gaitMicro(agent)).toBeCloseTo(1, 5);
    agent.microT = 0.15;
    expect(gaitMicro(agent)).toBeCloseTo(Math.sin(Math.PI * 0.75), 5);
    agent.microT = 0;
    expect(gaitMicro(agent)).toBe(0);
  });
});

describe('micro variants: graze and look', () => {
  const DT = 1 / 60;

  function queueRng(values: number[]): () => number {
    let i = 0;
    return () => {
      const v = values[Math.min(i, values.length - 1)];
      i += 1;
      return v ?? 0.99;
    };
  }

  it('starts a graze with the longer duration', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(21));
    agent.mode = 'idle';
    agent.timer = 999;
    agent.facing = 1;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.6, 0.5]));
    expect(agent.micro).toBe('graze');
    expect(agent.microDur).toBeGreaterThanOrEqual(MICRO_GRAZE_MIN - 0.001);
    expect(agent.microDur).toBeLessThanOrEqual(MICRO_GRAZE_MAX + 0.001);
  });

  it('starts a look-around and flips facing immediately', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(22));
    agent.mode = 'idle';
    agent.timer = 999;
    agent.facing = 1;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.9, 0.5]));
    expect(agent.micro).toBe('look');
    expect(agent.facing).toBe(-1);
    expect(gaitMicroPose(agent)).toEqual({ rot: 0, dip: 0 });
  });

  it('flips back at the midpoint of a look', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(23));
    agent.mode = 'idle';
    agent.timer = 999;
    agent.facing = 1;
    stepAgent(agent, 'walker', SCENE_ZONES, DT, queueRng([0.99, 0, 0.9, 0.5]));
    expect(agent.facing).toBe(-1);
    const half = agent.microDur / 2 + DT / 2;
    stepAgent(agent, 'walker', SCENE_ZONES, half, () => 0.99);
    expect(agent.micro).toBe('look');
    expect(agent.facing).toBe(1);
  });

  it('graze poses dip deeper than pecks', () => {
    const agent = createAgent('walker', SCENE_ZONES, mulberry32(24));
    agent.mode = 'idle';
    agent.micro = 'peck';
    agent.microDur = 0.6;
    agent.microT = 0.3;
    const peck = gaitMicroPose(agent);
    agent.micro = 'graze';
    agent.microT = 0.3;
    const graze = gaitMicroPose(agent);
    expect(Math.abs(graze.rot)).toBeGreaterThan(Math.abs(peck.rot));
    expect(graze.dip).toBeGreaterThan(peck.dip);
  });
});
