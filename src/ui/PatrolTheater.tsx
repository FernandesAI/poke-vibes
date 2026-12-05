import { useEffect, useRef, useState } from 'preact/hooks';
import type { SaveData } from '../save/save';
import type { SimEvent } from '../systems/simulation';
import { speciesName } from '../data/pokedex';
import { animatedSpriteUrl, staticSpriteUrl } from '../sprites/fallback';
import { goItemUrl } from '../sprites/go';
import { habitatById } from '../systems/habitats';

export const THEATER_PLAY_MS = 5600;

type TheaterKind = 'capture' | 'defeat' | 'overwhelmed';

interface TheaterPlay {
  id: number;
  kind: TheaterKind;
  speciesId: number;
  shiny: boolean;
  habitatName: string;
  duo: { speciesId: number; shiny: boolean }[];
}

interface ActivePlay extends TheaterPlay {
  startedAt: number;
}

function duoFromSave(save: SaveData): { speciesId: number; shiny: boolean }[] {
  const hunt = save.activeHunt;
  if (!hunt) return [];
  return hunt.squad
    .map((index) => save.residents[index])
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map((r) => ({ speciesId: r.speciesId, shiny: r.shiny }))
    .slice(0, 2);
}

function describeEvent(event: SimEvent): { kind: TheaterKind; speciesId: number; shiny: boolean; habitatId: string } | null {
  if (event.type === 'hunt-capture') {
    return { kind: 'capture', speciesId: event.speciesId, shiny: event.shiny, habitatId: event.habitatId };
  }
  if (event.type === 'hunt-defeat') {
    return { kind: 'defeat', speciesId: event.speciesId, shiny: false, habitatId: event.habitatId };
  }
  if (event.type === 'hunt-overwhelmed') {
    return { kind: 'overwhelmed', speciesId: event.speciesId, shiny: false, habitatId: event.habitatId };
  }
  return null;
}

export function PatrolTheater({ save, events }: { save: SaveData; events: SimEvent[] }) {
  const [play, setPlay] = useState<ActivePlay | null>(null);
  const nextId = useRef(1);

  useEffect(() => {
    if (play) return;
    if (!save.activeHunt) return;
    for (let i = events.length - 1; i >= 0; i--) {
      const event = events[i];
      if (!event) continue;
      const described = describeEvent(event);
      if (!described) continue;
      const duo = duoFromSave(save);
      setPlay({
        id: nextId.current++,
        startedAt: Date.now(),
        ...described,
        habitatName: habitatById(described.habitatId)?.name ?? 'the wild',
        duo,
      });
      break;
    }
  }, [events, play, save]);

  useEffect(() => {
    if (!play) return;
    const timer = window.setTimeout(() => setPlay(null), THEATER_PLAY_MS);
    return () => window.clearTimeout(timer);
  }, [play]);

  if (!play) return null;

  const lead = play.duo[0];
  const partner = play.duo[1];

  return (
    <div class={`patrol-theater kind-${play.kind}`} aria-hidden="true">
      <span class="theater-habitat">{play.habitatName}</span>
      <div class="theater-stage">
        {lead && (
          <img
            class="theater-duo lead"
            src={animatedSpriteUrl(lead.speciesId, lead.shiny, 'back')}
            onError={(e) => {
              const el = e.target as HTMLImageElement;
              const fallbackSrc = staticSpriteUrl(lead.speciesId, lead.shiny);
              if (el.src !== fallbackSrc) el.src = fallbackSrc;
            }}
            alt=""
          />
        )}
        {partner && (
          <img
            class="theater-duo partner"
            src={animatedSpriteUrl(partner.speciesId, partner.shiny, 'back')}
            onError={(e) => {
              const el = e.target as HTMLImageElement;
              const fallbackSrc = staticSpriteUrl(partner.speciesId, partner.shiny);
              if (el.src !== fallbackSrc) el.src = fallbackSrc;
            }}
            alt=""
          />
        )}
        <img
          class="theater-wild"
          src={animatedSpriteUrl(play.speciesId, play.shiny, 'front')}
          onError={(e) => {
            const el = e.target as HTMLImageElement;
            const fallbackSrc = staticSpriteUrl(play.speciesId, play.shiny);
            if (el.src !== fallbackSrc) el.src = fallbackSrc;
          }}
          alt=""
        />
        <span class="theater-ball">
          <img src={goItemUrl('pokeball_sprite')} alt="" />
        </span>
        <span class="theater-flash" />
        <span class="theater-stars">
          <i />
          <i />
          <i />
        </span>
      </div>
      <p class="theater-caption">
        {play.kind === 'capture' && (
          <>
            The trainer hurls a ball — {play.shiny ? '✨ ' : ''}
            {speciesName(play.speciesId)} is caught!
          </>
        )}
        {play.kind === 'defeat' && <>The duo wears {speciesName(play.speciesId)} down, but no ball can spare it.</>}
        {play.kind === 'overwhelmed' && <>The patrol gets chased off by {speciesName(play.speciesId)}!</>}
      </p>
    </div>
  );
}
