import { useEffect, useRef, useState } from 'preact/hooks';
import { berryById } from '../data/berries';
import { speciesName } from '../data/pokedex';
import { habitatById } from '../systems/habitats';
import type { SimEvent } from '../systems/simulation';

export const TOAST_LIFETIME_MS = 3200;

interface ToastItem {
  id: number;
  cls: string;
  text: string;
}

function describe(event: SimEvent, id: number): ToastItem {
  if (event.type === 'harvest') {
    const seed = berryById(event.berry);
    return { id, cls: 'toast', text: `🫐 ${seed?.name ?? event.berry} harvested!` };
  }
  if (event.type === 'level-up') {
    return { id, cls: 'toast level', text: `⬆️ Level ${event.level}!` };
  }
  if (event.type === 'evolution') {
    return {
      id,
      cls: 'toast evolve',
      text: `✨ ${speciesName(event.fromSpecies)} evolved into ${speciesName(event.toSpecies)}!`,
    };
  }
  if (event.type === 'hunt-capture') {
    const habitat = habitatById(event.habitatId);
    return {
      id,
      cls: 'toast capture',
      text: `🎯 ${event.shiny ? '✨ ' : ''}Caught ${speciesName(event.speciesId)} in ${habitat?.name ?? 'the wild'}!`,
    };
  }
  if (event.type === 'hunt-defeat') {
    return { id, cls: 'toast', text: `⚔️ Wild ${speciesName(event.speciesId)} worn out — no ball to spare` };
  }
  if (event.type === 'hunt-overwhelmed') {
    return { id, cls: 'toast', text: `💨 The patrol retreated from ${speciesName(event.speciesId)}!` };
  }
  if (event.type === 'hunt-return') {
    return { id, cls: 'toast', text: `🏕️ Patrol returned · ${event.captures} caught · ${event.defeats} worn out` };
  }
  return { id, cls: 'toast', text: '🍽️ Yum!' };
}

export function Toasts({ events }: { events: SimEvent[] }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const seen = useRef(new Set<SimEvent>());
  const nextId = useRef(1);

  useEffect(() => {
    const fresh: ToastItem[] = [];
    for (const event of events) {
      if (seen.current.has(event)) continue;
      seen.current.add(event);
      fresh.push(describe(event, nextId.current++));
    }
    if (fresh.length === 0) return;
    setToasts((prev) => [...prev, ...fresh].slice(-4));
    for (const item of fresh) {
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, TOAST_LIFETIME_MS);
    }
  }, [events]);

  return (
    <div class="toasts" aria-live="polite">
      {toasts.map((toast) => (
        <div class={toast.cls} key={toast.id}>
          {toast.text}
        </div>
      ))}
    </div>
  );
}
