import type { SaveData } from '../save/save';
import { game } from '../game';
import { speciesName } from '../data/pokedex';
import { spriteUrls } from '../sprites/registry';
import { PARTY_MAX, partyLeadIndex } from '../systems/party';

export function PartyPanel({ save, onClose }: { save: SaveData; onClose: () => void }) {
  const leadIndex = partyLeadIndex(save.party, save.residents);

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal party" onClick={(e) => e.stopPropagation()}>
        <div class="modal-head">
          <h2>
            Battle party · {save.party.length}/{PARTY_MAX}
          </h2>
          <button class="close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p class="party-hint">
          Your first party member leads every wild encounter. Tap a friend to add or remove it.
        </p>
        {save.residents.length === 0 ? (
          <p class="party-hint">No residents yet — catch a wild visitor first.</p>
        ) : (
          <div class="party-grid">
            {save.residents.map((resident, i) => {
              const inParty = save.party.includes(i);
              const isLead = inParty && i === leadIndex;
              return (
                <button
                  key={`${resident.speciesId}-${resident.joinedAt}`}
                  class={`party-cell${inParty ? ' in-party' : ''}`}
                  onClick={() => game.togglePartyMember(i)}
                >
                  <img
                    src={spriteUrls.showdown(resident.speciesId)}
                    alt={speciesName(resident.speciesId)}
                    class={resident.shiny ? 'shiny' : ''}
                    loading="lazy"
                  />
                  <strong>{resident.nickname ?? speciesName(resident.speciesId)}</strong>
                  <span>Lv {resident.level}</span>
                  {isLead && <em class="party-lead">Battle lead</em>}
                  {!isLead && inParty && <em>In party</em>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
