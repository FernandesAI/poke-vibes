import { useState } from 'preact/hooks';
import { SPECIES_SEED } from '../data/pokedex';
import type { SaveData } from '../save/save';
import { goIconUrl } from '../sprites/go';
import { spriteUrls } from '../sprites/registry';

export type DexArtSource = 'art' | 'go';

export function DexPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const [source, setSource] = useState<DexArtSource>('art');
  const species = Object.values(SPECIES_SEED);
  const caughtCount = save.dex.caught.length;

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal dex" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h2>Pokédex · {caughtCount} caught</h2>
          <button class="close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div class="dex-source">
          <button class={source === 'art' ? 'active' : ''} onClick={() => setSource('art')}>
            Pokédex art
          </button>
          <button class={source === 'go' ? 'active' : ''} onClick={() => setSource('go')}>
            Pokémon GO
          </button>
        </div>
        <div class="dex-grid">
          {species.map((s) => {
            const caught = save.dex.caught.includes(s.id);
            const seen = save.dex.seen.includes(s.id);
            if (!seen && !caught) {
              return (
                <div class="dex-cell unknown" key={s.id}>
                  <span>???</span>
                </div>
              );
            }
            const goUrl = goIconUrl(s.id, false);
            const src = source === 'go' && goUrl ? goUrl : spriteUrls.officialArtwork(s.id);
            return (
              <div class={`dex-cell${caught ? ' caught' : ' seen'}`} key={s.id}>
                <img src={src} alt={s.name} loading="lazy" />
                <span>
                  #{String(s.id).padStart(3, '0')} {caught ? s.name : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
