import { describe, expect, it } from 'vitest';
import {
  IMPACT_LIFETIME_MS,
  impactEffect,
  INTRO_DURATION_MS,
  introTimeline,
  LUNGE_DURATION_MS,
  lungeClass,
  PROJECTILE_DURATION_MS,
  projectileFx,
  recoilClass,
  RECOIL_DURATION_MS,
  shakeClass,
  skyGradient,
  skyPalette,
  typeColor,
} from './cinematics';

describe('introTimeline', () => {
  it('orders the cinematic beats and ends at the intro duration', () => {
    const t = introTimeline();
    expect(t.wildAppearMs).toBeLessThan(t.ballThrowMs);
    expect(t.ballThrowMs).toBeLessThan(t.flashMs);
    expect(t.flashMs).toBeLessThan(t.allyAppearMs);
    expect(t.platesMs).toBeLessThan(t.readyMs);
    expect(t.readyMs).toBe(INTRO_DURATION_MS);
  });

  it('gives the player time to watch before controls unlock', () => {
    expect(INTRO_DURATION_MS).toBeGreaterThanOrEqual(2000);
    expect(IMPACT_LIFETIME_MS).toBeGreaterThan(500);
  });
});

describe('skyPalette', () => {
  it('matches the hour to dawn, day, dusk, and night', () => {
    expect(skyPalette(3).label).toBe('night');
    expect(skyPalette(6).label).toBe('dawn');
    expect(skyPalette(12).label).toBe('day');
    expect(skyPalette(18).label).toBe('dusk');
    expect(skyPalette(23).label).toBe('night');
  });

  it('keeps the day palette as the classic arena colors', () => {
    const day = skyPalette(12);
    expect(day.sky).toBe('#9ed8f0');
    expect(day.horizon).toBe('#c3e5f7');
    expect(day.ground).toBe('#a7d7a0');
  });

  it('renders a gradient that keeps the 40% horizon split', () => {
    const gradient = skyGradient(skyPalette(12));
    expect(gradient).toContain('#9ed8f0 0%');
    expect(gradient).toContain('#c3e5f7 40%');
    expect(gradient).toContain('#a7d7a0 40%');
  });

  it('shifts every band for night battles', () => {
    const night = skyPalette(23);
    const day = skyPalette(12);
    expect(night.sky).not.toBe(day.sky);
    expect(night.groundDeep).not.toBe(day.groundDeep);
  });
});

describe('impactEffect', () => {
  it('measures damage and scales magnitude by the hp fraction lost', () => {
    const effect = impactEffect(40, 30, false);
    expect(effect).toEqual({ kind: 'hit', magnitude: 0.65, damage: 10 });
  });

  it('marks crits and caps their magnitude', () => {
    const effect = impactEffect(40, 0, true);
    expect(effect?.kind).toBe('crit');
    expect(effect?.magnitude).toBe(1);
  });

  it('keeps small hits above the visible floor', () => {
    expect(impactEffect(100, 99, false)?.magnitude).toBeCloseTo(0.41);
  });

  it('ignores heals and no-damage updates', () => {
    expect(impactEffect(30, 40, false)).toBeNull();
    expect(impactEffect(30, 30, false)).toBeNull();
  });
});

describe('shakeClass', () => {
  it('shakes hard on crits and heavy blows', () => {
    expect(shakeClass(1, false)).toBe('shake-hard');
    expect(shakeClass(0.3, true)).toBe('shake-hard');
  });

  it('shakes softly on medium hits and not at all on grazes', () => {
    expect(shakeClass(0.3, false)).toBe('shake-soft');
    expect(shakeClass(0.1, false)).toBeNull();
  });
});

describe('lungeClass', () => {
  it('lunges the attacker toward its target', () => {
    expect(lungeClass('player')).toBe('lunge-ally');
    expect(lungeClass('wild')).toBe('lunge-foe');
  });

  it('resolves before the projectile lands', () => {
    expect(LUNGE_DURATION_MS).toBeLessThan(PROJECTILE_DURATION_MS);
  });
});

describe('recoilClass', () => {
  it('matches flinch intensity to the blow', () => {
    expect(recoilClass(1, false)).toBe('recoil-hard');
    expect(recoilClass(0.3, true)).toBe('recoil-hard');
    expect(recoilClass(0.3, false)).toBe('recoil-soft');
    expect(recoilClass(0.1, false)).toBeNull();
  });

  it('settles shortly after the lunge resolves', () => {
    expect(RECOIL_DURATION_MS).toBeGreaterThan(LUNGE_DURATION_MS);
  });
});

describe('typeColor', () => {
  it('maps every battle type to a vfx color', () => {
    expect(typeColor('fire')).toBe('#ff9d55');
    expect(typeColor('water')).toBe('#5aa7e8');
    expect(typeColor('electric')).toBe('#f7d94c');
  });

  it('falls back to a neutral flash for unknown types', () => {
    expect(typeColor('shadow')).toBe('#f4f6fb');
  });
});

describe('projectileFx', () => {
  it('gives each elemental type its own projectile shape', () => {
    expect(projectileFx('fire').shape).toBe('flame');
    expect(projectileFx('water').shape).toBe('jet');
    expect(projectileFx('grass').shape).toBe('leaf');
    expect(projectileFx('electric').shape).toBe('bolt');
    expect(projectileFx('poison').shape).toBe('blob');
    expect(projectileFx('flying').shape).toBe('gust');
    expect(projectileFx('ice').shape).toBe('shard');
    expect(projectileFx('psychic').shape).toBe('ring');
    expect(projectileFx('rock').shape).toBe('shard');
    expect(projectileFx('ghost').shape).toBe('wisp');
    expect(projectileFx('dragon').shape).toBe('blob');
    expect(projectileFx('ground').shape).toBe('shard');
  });

  it('colors projectiles from the move type', () => {
    expect(projectileFx('fire').color).toBe(typeColor('fire'));
    expect(projectileFx('ghost').color).toBe(typeColor('ghost'));
  });

  it('uses instant flashes with no trail for physical types', () => {
    for (const type of ['normal', 'fighting']) {
      const fx = projectileFx(type);
      expect(fx.shape).toBe('flash');
      expect(fx.trail).toBe(false);
    }
  });

  it('falls back to a flash for unknown types and keeps a cinematic beat', () => {
    expect(projectileFx('shadow').shape).toBe('flash');
    expect(PROJECTILE_DURATION_MS).toBeLessThan(IMPACT_LIFETIME_MS);
  });
});
