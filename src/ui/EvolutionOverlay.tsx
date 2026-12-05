import { useEffect, useState } from 'preact/hooks';
import { speciesName } from '../data/pokedex';
import { animatedSpriteUrl, staticSpriteUrl } from '../sprites/fallback';

export function EvolutionOverlay({
  fromSpecies,
  toSpecies,
  onDone,
}: {
  fromSpecies: number;
  toSpecies: number;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<'flash' | 'reveal'>('flash');

  useEffect(() => {
    const t = setTimeout(() => setPhase('reveal'), 1800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (phase !== 'reveal') return;
    const t = setTimeout(onDone, 4000);
    return () => clearTimeout(t);
  }, [phase, onDone]);

  return (
    <div class={`evolution-overlay ${phase}`}>
      {phase === 'flash' ? (
        <div class="evolution-flash" aria-hidden="true" />
      ) : (
        <div class="evolution-reveal">
          <img
            src={animatedSpriteUrl(toSpecies, false, 'front')}
            alt={speciesName(toSpecies)}
            onError={(e) => {
              const el = e.target as HTMLImageElement;
              const fallbackSrc = staticSpriteUrl(toSpecies, false);
              if (el.src !== fallbackSrc) el.src = fallbackSrc;
            }}
          />
          <p>
            Congratulations! Your {speciesName(fromSpecies)} evolved into{' '}
            <strong>{speciesName(toSpecies)}</strong>!
          </p>
        </div>
      )}
    </div>
  );
}
