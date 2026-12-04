import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';
import { locomotionOf, speciesName } from '../data/pokedex';
import {
  bobOffset,
  createAgent,
  gaitBob,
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
        const bob = view.profile === 'walker' ? gaitBob(agent) : bobOffset(view.profile, t);
        const px = (agent.x / 100) * width;
        const py = ((agent.y + bob) / 100) * height;
        wrapper.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
        img.style.transform = `scaleX(${agent.facing})`;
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
            class={resident.shiny ? 'shiny' : ''}
          />
          <span class="level-badge">Lv {resident.level}</span>
        </div>
      ))}
    </div>
  );
}

function Pond() {
  return <div class="pond" aria-hidden="true" />;
}
