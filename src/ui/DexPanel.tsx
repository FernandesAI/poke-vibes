import { useMemo, useState } from 'preact/hooks';
import { SPECIES_SEED } from '../data/pokedex';
import { canonClassification, canonClassificationLabel } from '../data/legendaries';
import type { SaveData } from '../save/save';
import { goIconUrl } from '../sprites/go';
import { spriteUrls } from '../sprites/registry';
import { dexPageCount, dexPageLabel, dexPageSlice, dexSearchMatches, dexTotalSpecies, GEN_RANGES, genProgress, inGenRange } from './dexFilters';

export type DexArtSource = 'art' | 'go';

export function DexPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const [source, setSource] = useState<DexArtSource>('art');
  const [gen, setGen] = useState(-1);
  const [caughtOnly, setCaughtOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState('');
  const species = Object.values(SPECIES_SEED);
  const caughtCount = save.dex.caught.length;

  const filtered = useMemo(() => {
    return species.filter((s) => {
      if (gen >= 0 && !inGenRange(s.id, gen)) return false;
      const caught = save.dex.caught.includes(s.id);
      if (caughtOnly && !caught) return false;
      if (!dexSearchMatches(s.name, s.id, query)) return false;
      return true;
    });
  }, [gen, caughtOnly, caughtCount, query]);

  const pages = dexPageCount(filtered.length);
  const visible = dexPageSlice(filtered, page);

  const pickGen = (index: number) => {
    setGen(index);
    setPage(0);
  };

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal dex" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h2>Pokédex · {caughtCount} caught</h2>
          <button class="close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div class="dex-search">
          <input
            type="search"
            placeholder="Search name or #id"
            value={query}
            onInput={(e) => { setQuery((e.target as HTMLInputElement).value); setPage(0); }}
            aria-label="Search pokedex"
          />
        </div>
        <div class="dex-source">
          <button class={source === 'art' ? 'active' : ''} onClick={() => setSource('art')}>
            Pokédex art
          </button>
          <button class={source === 'go' ? 'active' : ''} onClick={() => setSource('go')}>
            Pokémon GO
          </button>
        </div>
        <div class="dex-gen-row">
          <button class={gen === -1 ? 'active' : ''} onClick={() => pickGen(-1)}>
            All <span class="dex-gen-count">{caughtCount}/{dexTotalSpecies()}</span>
          </button>
          {GEN_RANGES.map((range, i) => {
            const prog = genProgress(save.dex.caught, i);
            return (
              <button key={range.name} class={gen === i ? 'active' : ''} onClick={() => pickGen(i)}>
                {range.name} <span class="dex-gen-count">{prog.caught}/{prog.total}</span>
              </button>
            );
          })}
          <button class={caughtOnly ? 'active caught-filter' : 'caught-filter'} onClick={() => { setCaughtOnly((c) => !c); setPage(0); }}>
            ✓ Caught
          </button>
        </div>
        <div class="dex-grid">
          {visible.map((s) => {
            const caught = save.dex.caught.includes(s.id);
            const seen = save.dex.seen.includes(s.id);
            if (!seen && !caught) {
              return (
                <div class="dex-cell unknown" key={s.id}>
                  <span>???</span>
                </div>
              );
            }
            const shiny = save.dex.shiny.includes(s.id);
            const classification = canonClassification(s.id);
            const goUrl = goIconUrl(s.id, shiny);
            const src = source === 'go' && goUrl ? goUrl : spriteUrls.officialArtwork(s.id);
            const fallbackSrc = spriteUrls.officialArtwork(s.id);
            return (
              <div class={`dex-cell${caught ? ' caught' : ' seen'}`} key={s.id}>
                {caught && shiny && (
                  <span class="dex-shiny" aria-label="Shiny" title="Shiny">
                    ✨
                  </span>
                )}
                <img
                  src={src}
                  alt={s.name}
                  loading="lazy"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    if (img.src !== fallbackSrc) img.src = fallbackSrc;
                  }}
                />
                <span>
                  #{String(s.id).padStart(3, '0')} {caught ? s.name : '—'}
                </span>
                {classification !== 'standard' && (
                  <span class={`dex-tier tier-${classification}`} title={canonClassificationLabel(s.id)}>
                    {canonClassificationLabel(s.id)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        <div class="dex-pagination">
          <button disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label="Previous page">
            ‹ Prev
          </button>
          <span>
            {dexPageLabel(page, filtered.length)} · page {Math.min(page + 1, pages)}/{pages}
          </span>
          <button disabled={page >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} aria-label="Next page">
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}
