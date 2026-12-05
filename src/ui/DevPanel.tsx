import { useRef, useState } from 'preact/hooks';
import { game } from '../game';
import { DEV_MODE } from '../dev';
import { DEV_BALL_GRANT, DEV_DOLLAR_GRANT } from '../systems/dev';
import { DEFAULT_SHINY_RATE, getShinyRate } from '../systems/shiny';
import { dexTotalSpecies } from './dexFilters';
import { speciesName, resolveSpeciesQuery } from '../data/pokedex';
import type { SaveData } from '../save/save';

export function DevPanel({ save }: { save: SaveData }) {
  const panelRef = useRef<HTMLElement>(null);
  const dragOffset = useRef({ dx: 0, dy: 0 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [summonId, setSummonId] = useState('25');
  const [summonLevel, setSummonLevel] = useState('10');
  const [summonShiny, setSummonShiny] = useState(false);
  const [addId, setAddId] = useState('1');
  const [addLevel, setAddLevel] = useState('5');
  const [addShiny, setAddShiny] = useState(false);
  const [levelTarget, setLevelTarget] = useState('50');
  const [shinyRate, setShinyRate] = useState(String(Math.round(getShinyRate() * 100)));
  const [notice, setNotice] = useState('');

  if (!DEV_MODE) return null;

  if (!open) {
    return (
      <button class="dev-chip" onClick={() => setOpen(true)} title="Open DEV tools">
        DEV
      </button>
    );
  }

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2200);
  };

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

  const summonResolved = resolveSpeciesQuery(summonId);
  const addResolved = resolveSpeciesQuery(addId);

  const summon = () => {
    if (!summonResolved) {
      flash(`Unknown species "${summonId}"`);
      return;
    }
    const ok = game.startWildEncounter(summonResolved, Number(summonLevel) || 1, summonShiny);
    flash(ok ? `A wild ${speciesName(summonResolved)} appeared!` : 'Summon failed (no party or battle active)');
  };

  const addResident = () => {
    if (!addResolved) {
      flash(`Unknown species "${addId}"`);
      return;
    }
    const ok = game.devAddResident(addResolved, Number(addLevel) || 1, addShiny);
    flash(ok ? `${speciesName(addResolved)} joined the sanctuary` : `Unknown species #${addId}`);
  };

  return (
    <aside
      class="dev-panel"
      ref={panelRef}
      style={pos ? { left: `${pos.x}px`, top: `${pos.y}px`, right: 'auto' } : undefined}
    >
      <div class="dev-title" onPointerDown={startDrag}>
        DEV
        <button class="dev-close" onClick={() => setOpen(false)} aria-label="Close DEV tools">
          ×
        </button>
      </div>
      <p>
        save v{save.version} · {save.residents.length} residents · {save.dex.caught.length}/{dexTotalSpecies()} caught
      </p>
      <div class="dev-actions">
        <button onClick={() => game.devGrantResources()}>
          +{DEV_DOLLAR_GRANT}₽ · +{DEV_BALL_GRANT} balls
        </button>
        <button onClick={() => game.devLevelAll()}>Level all +1</button>
        <button onClick={() => game.devCareAll()}>Full care</button>
        <button onClick={() => game.startScout()}>Wild battle</button>
        <button onClick={() => game.devUnlockDex()}>Unlock all pokedex</button>
        <button onClick={() => { game.devQueueShiny(); flash('Next encounter will be shiny'); }}>Next wild ✨</button>
        <button onClick={() => { game.devGrantPity(); flash('Legendary pity armed — next wild is guaranteed'); }}>Legendary pity</button>
        <button onClick={() => game.devReset()}>Reset save</button>
      </div>
      <div class="dev-section">
        <label>Time skip</label>
        <div class="dev-row">
          <button onClick={() => game.devAdvanceTime(15)}>+15m</button>
          <button onClick={() => game.devAdvanceTime(60)}>+1h</button>
          <button onClick={() => game.devAdvanceTime(480)}>+8h</button>
        </div>
      </div>
      <div class="dev-section">
        <label>Summon wild battle (number or name)</label>
        <div class="dev-row">
          <input
            class="dev-input"
            type="text"
            value={summonId}
            onInput={(e) => setSummonId((e.target as HTMLInputElement).value)}
            aria-label="Summon species number or name"
          />
          <input
            class="dev-input dev-input-sm"
            type="number"
            min="1"
            max="100"
            value={summonLevel}
            onInput={(e) => setSummonLevel((e.target as HTMLInputElement).value)}
            aria-label="Summon level"
          />
          <label class="dev-check">
            <input
              type="checkbox"
              checked={summonShiny}
              onChange={(e) => setSummonShiny((e.target as HTMLInputElement).checked)}
            />
            ✨
          </label>
          <button disabled={!summonResolved} onClick={summon}>Go</button>
        </div>
        <span class="dev-hint">{summonResolved ? speciesName(summonResolved) : 'Type a dex number or name'}</span>
      </div>
      <div class="dev-section">
        <label>Add resident (number or name)</label>
        <div class="dev-row">
          <input
            class="dev-input"
            type="text"
            value={addId}
            onInput={(e) => setAddId((e.target as HTMLInputElement).value)}
            aria-label="Resident species number or name"
          />
          <input
            class="dev-input dev-input-sm"
            type="number"
            min="1"
            max="100"
            value={addLevel}
            onInput={(e) => setAddLevel((e.target as HTMLInputElement).value)}
            aria-label="Resident level"
          />
          <label class="dev-check">
            <input
              type="checkbox"
              checked={addShiny}
              onChange={(e) => setAddShiny((e.target as HTMLInputElement).checked)}
            />
            ✨
          </label>
          <button disabled={!addResolved} onClick={addResident}>Add</button>
        </div>
        <span class="dev-hint">{addResolved ? speciesName(addResolved) : 'Type a dex number or name'}</span>
      </div>
      <div class="dev-section">
        <label>Level all to</label>
        <div class="dev-row">
          <input
            class="dev-input dev-input-sm"
            type="number"
            min="1"
            max="100"
            value={levelTarget}
            onInput={(e) => setLevelTarget((e.target as HTMLInputElement).value)}
            aria-label="Level target"
          />
          <button onClick={() => game.devLevelAllTo(Number(levelTarget))}>Set</button>
        </div>
      </div>
      <div class="dev-section">
        <label>Shiny rate: {shinyRate}%</label>
        <div class="dev-row">
          <input
            class="dev-range"
            type="range"
            min="0"
            max="100"
            step="1"
            value={shinyRate}
            onInput={(e) => {
              const pct = (e.target as HTMLInputElement).value;
              setShinyRate(pct);
              game.devSetShinyRate(Number(pct));
            }}
            aria-label="Shiny rate percent"
          />
          <button onClick={() => { setShinyRate(String(Math.round(DEFAULT_SHINY_RATE * 100))); game.devSetShinyRate(Math.round(DEFAULT_SHINY_RATE * 100)); }}>
            1%
          </button>
        </div>
      </div>
      {notice && <p class="dev-notice">{notice}</p>}
    </aside>
  );
}
