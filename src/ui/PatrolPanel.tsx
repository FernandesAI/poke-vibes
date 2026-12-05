import { useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import { HABITATS } from '../systems/habitats';
import { speciesName } from '../data/pokedex';
import { animatedSpriteUrl, staticSpriteUrl } from '../sprites/fallback';
import { MAX_SQUAD_SIZE } from '../systems/hunts';
import { game } from '../game';
import { formatDuration } from './format';

const RESULT_LABEL = {
  captured: 'caught',
  defeated: 'worn out',
  overwhelmed: 'retreated',
} as const;

export function PatrolPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [draft, setDraft] = useState<number[]>([]);
  const [dispatchSlot, setDispatchSlot] = useState(0);
  const hunt = save.activeHunt;

  const beginEdit = (slot: number) => {
    setEditingSlot(slot);
    setDraft(save.huntSquads[slot] ?? []);
  };

  const toggleMember = (index: number) => {
    setDraft((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index);
      if (prev.length >= MAX_SQUAD_SIZE) return prev;
      return [...prev, index];
    });
  };

  const commitSquad = () => {
    if (editingSlot === null) return;
    game.saveHuntSquad(editingSlot, draft);
    setEditingSlot(null);
    setDraft([]);
  };

  const canDispatch = !hunt && (save.huntSquads[dispatchSlot]?.length ?? 0) > 0;

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal patrol" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h2>Ranger patrols</h2>
          <button class="close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <section class="patrol-section">
          <h3>Hunt duos</h3>
          <p class="patrol-hint">
            Preset up to {MAX_SQUAD_SIZE} Pokémon per duo — the trainer walks out with them and throws a ball
            whenever they wear a wild one down.
          </p>
          <div class="squad-row">
            {save.huntSquads.map((squad, slot) => (
              <div class={`squad-card${dispatchSlot === slot ? ' armed' : ''}`} key={slot}>
                <div class="squad-head">
                  <button class="slot-pick" onClick={() => setDispatchSlot(slot)} title="Send this duo next">
                    Duo {slot + 1}
                  </button>
                  <button class="slot-edit" onClick={() => beginEdit(slot)}>
                    Edit
                  </button>
                </div>
                <div class="squad-members">
                  {squad.length === 0 && <span class="squad-empty">Empty — tap Edit</span>}
                  {squad.map((index) => {
                    const resident = save.residents[index];
                    if (!resident) return null;
                    return (
                      <span class="squad-member" key={index}>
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
                        Lv {resident.level}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {editingSlot !== null && (
            <div class="squad-editor">
              <p class="patrol-hint">Pick up to {MAX_SQUAD_SIZE} for Duo {editingSlot + 1}.</p>
              <div class="squad-pick-grid">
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
                    <strong>{resident.nickname ?? speciesName(resident.speciesId)}</strong>
                    <span>Lv {resident.level}</span>
                  </button>
                ))}
              </div>
              <div class="squad-editor-actions">
                <button onClick={commitSquad} disabled={draft.length === 0}>
                  Save duo
                </button>
                <button onClick={() => setEditingSlot(null)}>Cancel</button>
              </div>
            </div>
          )}
        </section>

        {hunt ? (
          <section class="patrol-section">
            <h3>On patrol · {formatDuration(hunt.minutesLeft)} left</h3>
            <p class="patrol-hint">The trainer is walking the {hunt.habitatId} with your duo.</p>
            <div class="patrol-log">
              {hunt.log.length === 0 && <p class="patrol-hint">No encounters yet — the trail is quiet.</p>}
              {[...hunt.log].reverse().map((entry, i) => (
                <div class={`patrol-entry result-${entry.result}`} key={`${entry.speciesId}-${i}`}>
                  <img
                    src={animatedSpriteUrl(entry.speciesId, entry.shiny, 'front')}
                    onError={(e) => {
                      const el = e.target as HTMLImageElement;
                      const fallbackSrc = staticSpriteUrl(entry.speciesId, entry.shiny);
                      if (el.src !== fallbackSrc) el.src = fallbackSrc;
                    }}
                    alt={speciesName(entry.speciesId)}
                    class={entry.shiny ? 'shiny' : ''}
                    loading="lazy"
                  />
                  <span class="patrol-entry-name">
                    {entry.shiny ? '✨ ' : ''}
                    {speciesName(entry.speciesId)} · Lv {entry.level}
                  </span>
                  <span class="patrol-entry-result">{RESULT_LABEL[entry.result]}</span>
                </div>
              ))}
            </div>
            <button class="patrol-recall" onClick={() => game.recallHunt()}>
              Recall the patrol
            </button>
          </section>
        ) : (
          <section class="patrol-section">
            <h3>Pick a habitat</h3>
            <div class="habitat-grid">
              {HABITATS.map((habitat) => {
                const unlocked = save.dex.caught.length >= habitat.unlockCaught;
                return (
                  <div class={`habitat-card${unlocked ? '' : ' locked'}`} key={habitat.id}>
                    <strong>{habitat.name}</strong>
                    <span class="habitat-blurb">{habitat.blurb}</span>
                    <span class="habitat-meta">
                      Lv {habitat.levelMin}–{habitat.levelMax}
                      {unlocked ? '' : ` · locked`}
                    </span>
                    <button
                      disabled={!unlocked || !canDispatch}
                      onClick={() => game.startHunt(habitat.id, dispatchSlot)}
                    >
                      {unlocked ? `Send Duo ${dispatchSlot + 1}` : `Catch ${habitat.unlockCaught - save.dex.caught.length} more`}
                    </button>
                  </div>
                );
              })}
            </div>
            {!hunt && !canDispatch && (
              <p class="patrol-hint">Arm a duo first — pick a slot above and give it a member or two.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
