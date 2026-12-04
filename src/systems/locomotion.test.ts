import { describe, expect, it } from 'vitest';
import {
  createAgent,
  mulberry32,
  SCENE_ZONES,
  stepAgent,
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
    for (let i = 0; i < 30; i++) {
      stepAgent(agent, 'walker', SCENE_ZONES, DT, rng);
    }
    expect(agent.facing).toBe(-1);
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
