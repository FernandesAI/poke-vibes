import { useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { HUNT_DUO_SLOTS, HUNT_DUO_SIZE } from '../systems/hunt';
import { HABITATS, habitatById, habitatUnlocked } from '../systems/habitats';
import { LEGENDARY_PITY_MINUTES, pityDue } from '../systems/pity';
import { speciesName } from '../data/pokedex';
import { animatedSpriteUrl, staticSpriteUrl } from '../sprites/fallback';
import { game } from '../game';

export function HuntDock({ save }: { save: SaveData }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<number[]>([]);

  const beginEdit = (slot: number) => {
    setEditing(slot);
    setDraft(save.huntDuos[slot] ?? []);
  };

  const toggleMember = (index: number) => {
    setDraft((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index);
      if (prev.length >= HUNT_DUO_SIZE) return prev;
      return [...prev, index];
    });
  };

  const commit = () => {
    if (editing === null) return;
    game.setHuntDuo(editing, draft);
    setEditing(null);
    setDraft([]);
  };

  return (
    <div class="hunt-dock" onClick={(e) => e.stopPropagation()}>
      <span class="dock-title">Hunt</span>
      <span class="dock-route-name">{habitatById(save.huntRoute)?.name ?? 'Sunlit Meadow'}</span>
      <div class="dock-routes">
        {HABITATS.map((habitat) => {
          const unlocked = habitatUnlocked(habitat, save.dex.caught.length);
          const selected = save.huntRoute === habitat.id;
          return (
            <button
              key={habitat.id}
              class={`dock-route${selected ? ' active' : ''}`}
              disabled={!unlocked}
              title={unlocked ? habitat.blurb : `Locked — catch ${habitat.unlockCaught} species to unlock`}
              onClick={() => game.setHuntRoute(habitat.id)}
            >
              {habitat.name}
            </button>
          );
        })}
      </div>
      {Array.from({ length: HUNT_DUO_SLOTS }, (_, slot) => {
        const duo = save.huntDuos[slot] ?? [];
        const active = slot === save.activeDuoSlot && duo.length > 0;
        return (
          <div class={`dock-slot${active ? ' active' : ''}${duo.length === 0 ? ' empty' : ''}`} key={slot}>
            <button class="dock-slot-pick" onClick={() => game.activateHuntDuo(slot)} title={active ? 'Active duo' : 'Send this duo out'}>
              {duo.length === 0 ? (
                <span class="dock-empty">+</span>
              ) : (
                duo.map((index) => {
                  const resident = save.residents[index];
                  if (!resident) return null;
                  return (
                    <img
                      key={index}
                      src={animatedSpriteUrl(resident.speciesId, resident.shiny, 'front')}
                      onError={(e) => {
                        const el = e.target as HTMLImageElement;
                        const fallbackSrc = staticSpriteUrl(resident.speciesId, resident.shiny);
                        if (el.src !== fallbackSrc) el.src = fallbackSrc;
                      }}
                      alt={speciesName(resident.speciesId)}
                      class={resident.shiny ? 'shiny' : ''}
                      loading="lazy"
                    />
                  );
                })
              )}
            </button>
            <button class="dock-slot-edit" onClick={() => beginEdit(slot)} title="Edit duo" aria-label={`Edit duo ${slot + 1}`}>
              ✎
            </button>
          </div>
        );
      })}

      {editing !== null && (
        <div class="dock-editor">
          <p class="dock-editor-hint">Pick up to {HUNT_DUO_SIZE} for Duo {editing + 1}</p>
          <div class="dock-editor-grid">
            {save.residents.map((resident, index) => (
              <button
                key={`${resident.speciesId}-${index}`}
                class={`party-cell${draft.includes(index) ? ' in-party' : ''}`}
                onClick={() => toggleMember(index)}
              >
                <img
                  src={animatedSpriteUrl(resident.speciesId, resident.shiny, 'front')}
                  onError={(e) => {
                    const el = e.target as HTMLImageElement;
                    const fallbackSrc = staticSpriteUrl(resident.speciesId, resident.shiny);
                    if (el.src !== fallbackSrc) el.src = fallbackSrc;
                  }}
                  alt={speciesName(resident.speciesId)}
                  class={resident.shiny ? 'shiny' : ''}
                  loading="lazy"
                />
                <span>Lv {resident.level}</span>
              </button>
            ))}
          </div>
          <div class="dock-editor-actions">
            <button onClick={commit} disabled={draft.length === 0}>
              Save
            </button>
            <button onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div class={`dock-pity${pityDue(save) ? ' due' : ''}`} title="Hunt with your duo for one hour without a Legendary catch and the next encounter is a guaranteed Legendary">
        <span class="dock-pity-label">
          {pityDue(save)
            ? 'Legendary guaranteed!'
            : `Legendary guarantee ${save.huntPityMinutes}/${LEGENDARY_PITY_MINUTES} min`}
        </span>
        <div class="dock-pity-bar">
          <span style={{ width: `${Math.min(100, (save.huntPityMinutes / LEGENDARY_PITY_MINUTES) * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}
