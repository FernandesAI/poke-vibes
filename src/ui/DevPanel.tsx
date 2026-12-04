import { useRef, useState } from 'preact/hooks';
import { game } from '../game';
import { DEV_MODE } from '../dev';
import { DEV_BALL_GRANT, DEV_DOLLAR_GRANT } from '../systems/dev';
import type { SaveData } from '../save/save';

export function DevPanel({ save }: { save: SaveData }) {
  const panelRef = useRef<HTMLElement>(null);
  const dragOffset = useRef({ dx: 0, dy: 0 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  if (!DEV_MODE) return null;

  const startDrag = (e: PointerEvent) => {
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    dragOffset.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    const move = (ev: PointerEvent) => {
      setPos({
        x: Math.max(4, Math.min(window.innerWidth - rect.width - 4, ev.clientX - dragOffset.current.dx)),
        y: Math.max(4, Math.min(window.innerHeight - rect.height - 4, ev.clientY - dragOffset.current.dy)),
      });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <aside
      class="dev-panel"
      ref={panelRef}
      style={pos ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto' } : undefined}
    >
      <div class="dev-title" onPointerDown={startDrag}>
        DEV
      </div>
      <p>
        save v{save.version} · {save.residents.length} residents · {save.dex.caught.length} caught
      </p>
      <div class="dev-actions">
        <button onClick={() => game.devGrantResources()}>
          +{DEV_DOLLAR_GRANT}₽ · +{DEV_BALL_GRANT} balls
        </button>
        <button onClick={() => game.devLevelAll()}>Level all +1</button>
        <button onClick={() => game.devCareAll()}>Full care</button>
        <button onClick={() => game.startScout()}>Wild battle</button>
        <button onClick={() => game.devReset()}>Reset save</button>
      </div>
    </aside>
  );
}
