import { berryById } from '../data/berries';
import { speciesName } from '../data/pokedex';
import type { SimEvent } from '../systems/simulation';

export function Toasts({ events }: { events: SimEvent[] }) {
  const recent = events.slice(-4);
  return (
    <div class="toasts" aria-live="polite">
      {recent.map((event, i) => {
        if (event.type === 'harvest') {
          const seed = berryById(event.berry);
          return (
            <div class="toast" key={`h-${i}`}>
              🫐 {seed?.name ?? event.berry} harvested!
            </div>
          );
        }
        if (event.type === 'level-up') {
          return (
            <div class="toast level" key={`l-${i}`}>
              ⬆️ Level {event.level}!
            </div>
          );
        }
        if (event.type === 'evolution') {
          return (
            <div class="toast evolve" key={`e-${i}`}>
              ✨ {speciesName(event.fromSpecies)} evolved into {speciesName(event.toSpecies)}!
            </div>
          );
        }
        return (
          <div class="toast" key={`eat-${i}`}>
            🍽️ Yum!
          </div>
        );
      })}
    </div>
  );
}
