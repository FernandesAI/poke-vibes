import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';
import { locomotionOf, speciesName } from '../data/pokedex';
import { game } from '../game';
import {
  bobOffset,
  createAgent,
  flapSquash,
  gaitBob,
  gaitFacing,
  gaitLegs,
  gaitSquash,
  mulberry32,
  SCENE_ZONES,
  stepAgent,
  type Agent,
  type LocomotionProfile,
} from '../systems/locomotion';
import { updateSpriteView, type SpriteView } from '../systems/facing';
import { stepZoom, zoomLabel } from '../systems/zoom';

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
  const contentRef = useRef<HTMLDivElement>(null);
  const zoomBadgeRef = useRef<HTMLSpanElement>(null);
  const zoomRef = useRef(1);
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

    const applyZoom = () => {
      const content = contentRef.current;
      const badge = zoomBadgeRef.current;
      if (content) content.style.transform = `scale(${zoomRef.current})`;
      if (badge) badge.textContent = zoomLabel(zoomRef.current);
    };
    applyZoom();

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const next = stepZoom(zoomRef.current, e.deltaY);
      if (next === zoomRef.current) return;
      zoomRef.current = next;
      applyZoom();
    };
    container.addEventListener('wheel', onWheel, { passive: false });

    const rng = mulberry32(0x504b45 << (residents.length + 1));
    agentsRef.current = residents.map((r) => createAgent(r.profile, SCENE_ZONES, rng));

    for (const r of residents) {
      for (const spriteView of ['front', 'back'] as const) {
        const pre = new Image();
        pre.src = spriteUrls.showdownView(r.speciesId, r.shiny, spriteView);
      }
    }

    const spriteViews: SpriteView[] = residents.map(() => 'front');
    const viewAcc: number[] = residents.map(() => 0);
    const prevLegDir: number[] = residents.map(() => 1);
    const prevModes: string[] = residents.map(() => 'idle');
    const rippleT: number[] = residents.map(() => 0);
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
        const wasMode = prevModes[i];
        stepAgent(agent, view.profile, SCENE_ZONES, dt, rng);
        prevModes[i] = agent.mode;
        const viewState = updateSpriteView(
          spriteViews[i] ?? 'front',
          agent.vx,
          agent.vy,
          viewAcc[i] ?? 0,
          dt,
        );
        spriteViews[i] = viewState.view;
        viewAcc[i] = viewState.acc;
        const wantSrc = spriteUrls.showdownView(view.speciesId, view.shiny, viewState.view);
        const wrapper = wrappersRef.current[i];
        const img = spritesRef.current[i];
        if (!wrapper || !img) return;
        if (img.getAttribute('src') !== wantSrc) img.setAttribute('src', wantSrc);
        const walker = view.profile === 'walker';
        const bob = walker ? gaitBob(agent) : bobOffset(view.profile, t);
        const px = Math.round((agent.x / 100) * width);
        const py = Math.round(((agent.y + bob) / 100) * height);
        wrapper.style.transform = `translate(${px}px, ${py}px)`;
        const breathe = agent.stepping && agent.mode === 'move' ? 1 : 1 + 0.012 * Math.sin(t * 2.1);
        if (walker) {
          const facing = gaitFacing(agent);
          const squash = gaitSquash(agent) * breathe;
          const widen = 1 + (1 - squash) * 0.5;
          const leg = gaitLegs(agent);
          const bodyTf = `scale(${(facing * widen).toFixed(3)}, ${squash.toFixed(3)}) translateX(${leg.bodyX.toFixed(2)}px)`;
          img.style.transform = bodyTf;
          const legs = legsRef.current[i];
          const legsTf = `${bodyTf} translateX(${leg.legsX.toFixed(2)}px) skewX(${leg.skew.toFixed(2)}deg)`;
          if (legs) {
            legs.style.transform = legsTf;
          }
          if (legs && legs.getAttribute('src') !== wantSrc) legs.setAttribute('src', wantSrc);
          const shadow = shadowsRef.current[i];
          if (shadow) {
            shadow.style.opacity = (0.3 + bob * 0.12).toFixed(3);
            shadow.style.transform = `scale(${(1 + bob * 0.08).toFixed(3)})`;
          }
          if (agent.stepping && agent.mode === 'move' && prevLegDir[i] !== agent.legDir) {
            const kick = -agent.facing * (5 + Math.random() * 3);
            const content = contentRef.current;
            if (content) spawnDust(content, px, Math.round((agent.y / 100) * height), Math.round(kick));
          }
          prevLegDir[i] = agent.legDir;
        } else {
          const flap = flapSquash(view.profile, t);
          img.style.transform = `scale(${agent.facing}, ${(breathe * flap).toFixed(3)})`;
          const content = contentRef.current;
          if (content && view.profile === 'hopper' && wasMode === 'hop-air' && agent.mode !== 'hop-air') {
            spawnDust(content, px, Math.round((agent.y / 100) * height), 0, true);
          }
          if (content && view.profile === 'swimmer') {
            if (agent.mode === 'move') {
              const next = (rippleT[i] ?? 0) + dt;
              if (next >= 0.6) {
                rippleT[i] = 0;
                spawnRipple(content, px, Math.round((agent.y / 100) * height));
              } else {
                rippleT[i] = next;
              }
            } else {
              rippleT[i] = 0;
            }
          }
        }
        wrapper.classList.toggle('napping', agent.mode === 'nap');
        wrapper.classList.toggle('airborne', agent.mode === 'hop-air' || view.profile === 'flyer' || view.profile === 'floater');
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      container.removeEventListener('wheel', onWheel);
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

  const ballCount = Math.max(1, Math.min(8, Math.ceil(save.resources.pokeBalls / 5)));

  const gatherBalls = () => {
    const payout = game.clickBallPile();
    const content = contentRef.current;
    if (content) spawnFloater(content, `+${payout.gain}`, payout.lucky);
  };

  const petResident = (i: number) => {
    if (game.petResident(i) !== 'petted') return;
    const content = contentRef.current;
    const agent = agentsRef.current[i];
    if (!content || !agent) return;
    const { width, height } = sizeRef.current;
    spawnHearts(content, Math.round((agent.x / 100) * width), Math.round(((agent.y - 4) / 100) * height));
  };

  return (
    <div
      class={`scene ${isNight ? 'night' : 'day'}`}
      ref={containerRef}
      title="Scroll to zoom"
    >
      <div class="scene-content" ref={contentRef}>
        <div class="sun-moon" aria-hidden="true" />
        <Pond />
        <button class="ball-pile" aria-label="Gather Poké Balls" onClick={gatherBalls}>
          {Array.from({ length: ballCount }, (_, i) => (
            <span class="ball" key={i} aria-hidden="true" />
          ))}
        </button>
        {residents.map((resident, i) => (
        <div
          key={`${resident.speciesId}-${i}`}
          class={`resident profile-${resident.profile}`}
          title="Pet"
          onClick={() => petResident(i)}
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
      <span class="zoom-badge" ref={zoomBadgeRef} aria-hidden="true">
        ×1.0
      </span>
    </div>
  );
}

function spawnDust(container: HTMLElement, px: number, py: number, kick: number, soft = false): void {
  const dust = document.createElement('div');
  dust.className = soft ? 'dust soft' : 'dust';
  dust.style.left = `${px}px`;
  dust.style.top = `${py}px`;
  dust.style.setProperty('--kick', `${kick}px`);
  container.appendChild(dust);
  window.setTimeout(() => dust.remove(), 600);
}

function spawnRipple(container: HTMLElement, px: number, py: number): void {
  const ripple = document.createElement('div');
  ripple.className = 'ripple';
  ripple.style.left = `${px}px`;
  ripple.style.top = `${py}px`;
  container.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 900);
}

function spawnHearts(container: HTMLElement, px: number, py: number): void {
  for (let i = 0; i < 3; i++) {
    const heart = document.createElement('div');
    heart.className = 'heart-float';
    heart.textContent = '♥';
    heart.style.left = `${px + (i - 1) * 10}px`;
    heart.style.top = `${py}px`;
    heart.style.setProperty('--drift', `${(i - 1) * 8}px`);
    heart.style.animationDelay = `${i * 0.12}s`;
    container.appendChild(heart);
    window.setTimeout(() => heart.remove(), 1400);
  }
}

function spawnFloater(parent: HTMLElement, text: string, lucky: boolean): void {
  const floater = document.createElement('div');
  floater.className = lucky ? 'ball-float lucky' : 'ball-float';
  floater.textContent = lucky ? `Lucky find ${text}` : text;
  parent.appendChild(floater);
  window.setTimeout(() => floater.remove(), 800);
}

function Pond() {
  return <div class="pond" aria-hidden="true" />;
}
