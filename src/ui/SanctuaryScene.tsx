import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';
import { locomotionOf, speciesName } from '../data/pokedex';
import {
  bobOffset,
  createAgent,
  gaitBob,
  gaitFacing,
  gaitLegs,
  gaitSquash,
  gaitWaddle,
  mulberry32,
  SCENE_ZONES,
  stepAgent,
  type Agent,
  type LocomotionProfile,
} from '../systems/locomotion';

interface ResidentView {
  speciesId: number;
  level: number;
  shiny: boolean;
  profile: LocomotionProfile;
}

export function SanctuaryScene({ save }: { save: SaveData }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wrappersRef = useRef<(HTMLDivElement | null)[]>([]);
  const spritesRef = useRef<(HTMLImageElement | null)[]>([]);
  const legsRef = useRef<(HTMLImageElement | null)[]>([]);
  const shadowsRef = useRef<(HTMLSpanElement | null)[]>([]);
  const agentsRef = useRef<Agent[]>([]);
  const sizeRef = useRef({ width: 0, height: 0 });
  const [hour] = useState(() => new Date().getHours());
  const isNight = hour >= 20 || hour < 6;

  const residents: ResidentView[] = save.residents.map((r) => ({
    speciesId: r.speciesId,
    level: r.level,
    shiny: r.shiny,
    profile: locomotionOf(r.speciesId),
  }));
  const residentKey = residents.map((r) => `${r.speciesId}`).join(',');

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      sizeRef.current = { width: rect.width, height: rect.height };
    };
    measure();
    window.addEventListener('resize', measure);

    const rng = mulberry32(0x504b45 << (residents.length + 1));
    agentsRef.current = residents.map((r) => createAgent(r.profile, SCENE_ZONES, rng));

    const wasStepping: boolean[] = residents.map(() => false);
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { width, height } = sizeRef.current;
      const t = now / 1000;

      agentsRef.current.forEach((agent, i) => {
        const view = residents[i];
        if (!view) return;
        stepAgent(agent, view.profile, SCENE_ZONES, dt, rng);
        const wrapper = wrappersRef.current[i];
        const img = spritesRef.current[i];
        if (!wrapper || !img) return;
        const walker = view.profile === 'walker';
        const bob = walker ? gaitBob(agent) : bobOffset(view.profile, t);
        const px = Math.round((agent.x / 100) * width);
        const py = Math.round(((agent.y + bob) / 100) * height);
        const tilt = walker ? gaitWaddle(agent) : 0;
        wrapper.style.transform = `translate(${px}px, ${py}px) rotate(${tilt.toFixed(2)}deg)`;
        const breathe = agent.stepping && agent.mode === 'move' ? 1 : 1 + 0.012 * Math.sin(t * 2.1);
        if (walker) {
          const facing = gaitFacing(agent);
          const squash = gaitSquash(agent) * breathe;
          const widen = 1 + (1 - squash) * 0.5;
          const bodyTf = `scale(${(facing * widen).toFixed(3)}, ${squash.toFixed(3)})`;
          img.style.transform = bodyTf;
          const legs = legsRef.current[i];
          if (legs) {
            const leg = gaitLegs(agent);
            legs.style.transform = `${bodyTf} translateX(${(-leg.x).toFixed(2)}px) skewX(${leg.skew.toFixed(2)}deg)`;
          }
          const shadow = shadowsRef.current[i];
          if (shadow) {
            shadow.style.opacity = (0.3 + bob * 0.12).toFixed(3);
            shadow.style.transform = `scale(${(1 + bob * 0.08).toFixed(3)})`;
          }
          if (wasStepping[i] && !agent.stepping && agent.mode === 'move') {
            const kick = -agent.facing * (5 + Math.random() * 3);
            spawnDust(container, px, Math.round((agent.y / 100) * height), Math.round(kick));
          }
        } else {
          img.style.transform = `scale(${agent.facing}, ${breathe.toFixed(3)})`;
        }
        wasStepping[i] = agent.stepping;
        wrapper.classList.toggle('napping', agent.mode === 'nap');
        wrapper.classList.toggle('airborne', agent.mode === 'hop-air' || view.profile === 'flyer' || view.profile === 'floater');
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
    };
  }, [residentKey, residents.length]);

  if (residents.length === 0) {
    return (
      <div class={`scene ${isNight ? 'night' : 'day'}`}>
        <Pond />
        <p class="scene-empty">The sanctuary is quiet…</p>
      </div>
    );
  }

  return (
    <div class={`scene ${isNight ? 'night' : 'day'}`} ref={containerRef}>
      <div class="sun-moon" aria-hidden="true" />
      <Pond />
      {residents.map((resident, i) => (
        <div
          key={`${resident.speciesId}-${i}`}
          class={`resident profile-${resident.profile}`}
          ref={(el) => {
            wrappersRef.current[i] = el;
          }}
        >
          <img
            ref={(el) => {
              spritesRef.current[i] = el;
            }}
            src={spriteUrls.showdown(resident.speciesId)}
            alt={speciesName(resident.speciesId)}
            class={`${resident.profile === 'walker' ? 'body-layer ' : ''}${resident.shiny ? 'shiny' : ''}`}
          />
          {resident.profile === 'walker' && (
            <span
              class="foot-shadow"
              aria-hidden="true"
              ref={(el) => {
                shadowsRef.current[i] = el;
              }}
            />
          )}
          {resident.profile === 'walker' && (
            <img
              ref={(el) => {
                legsRef.current[i] = el;
              }}
              src={spriteUrls.showdown(resident.speciesId)}
              alt=""
              aria-hidden="true"
              class={`leg-layer ${resident.shiny ? 'shiny' : ''}`}
            />
          )}
          <span class="level-badge">Lv {resident.level}</span>
        </div>
      ))}
    </div>
  );
}

function spawnDust(container: HTMLElement, px: number, py: number, kick: number): void {
  const dust = document.createElement('div');
  dust.className = 'dust';
  dust.style.left = `${px}px`;
  dust.style.top = `${py}px`;
  dust.style.setProperty('--kick', `${kick}px`);
  container.appendChild(dust);
  window.setTimeout(() => dust.remove(), 600);
}

function Pond() {
  return <div class="pond" aria-hidden="true" />;
}
