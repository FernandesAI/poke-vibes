import { SPECIES_SEED } from '../data/pokedex';
import type { SaveData } from '../save/save';
import { spriteUrls } from '../sprites/registry';

export function DexPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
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
            return (
              <div class={`dex-cell${caught ? ' caught' : ' seen'}`} key={s.id}>
                <img src={spriteUrls.officialArtwork(s.id)} alt={s.name} loading="lazy" />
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
