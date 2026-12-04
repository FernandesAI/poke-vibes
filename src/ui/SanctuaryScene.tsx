import { useEffect, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';

const WANDER_INTERVAL_MS = 900;

interface Position {
  x: number;
  y: number;
  facing: 'left' | 'right';
  napping: boolean;
}

function randomPosition(): Position {
  return {
    x: 5 + Math.random() * 80,
    y: 35 + Math.random() * 45,
    facing: Math.random() > 0.5 ? 'right' : 'left',
    napping: Math.random() < 0.2,
  };
}

export function SanctuaryScene({ save }: { save: SaveData }) {
  const [positions, setPositions] = useState<Position[]>([]);
  const hour = new Date().getHours();
  const isNight = hour >= 20 || hour < 6;

  useEffect(() => {
    setPositions(save.residents.map(() => randomPosition()));
    if (save.residents.length === 0) return;
    const timer = setInterval(() => {
      setPositions((prev) => prev.map((p) => (Math.random() < 0.7 ? randomPosition() : p)));
    }, WANDER_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [save.residents.length]);

  return (
    <div class={`scene ${isNight ? 'night' : 'day'}`} role="img" aria-label="Sanctuary scene">
      <div class="sun-moon" aria-hidden="true" />
      {save.residents.map((resident, i) => {
        const pos = positions[i];
        if (!pos) return null;
        const shinyClass = resident.shiny ? ' shiny' : '';
        return (
          <div
            key={`${resident.speciesId}-${i}`}
            class={`resident${pos.napping ? ' napping' : ''}${shinyClass}`}
            style={{
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              transform: `scaleX(${pos.facing === 'right' ? 1 : -1})`,
            }}
          >
            <img src={spriteUrls.showdown(resident.speciesId)} alt="" />
            <span class="level-badge">Lv {resident.level}</span>
          </div>
        );
      })}
      {save.residents.length === 0 && <p class="scene-empty">The sanctuary is quiet…</p>}
    </div>
  );
}
