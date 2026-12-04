# poke-vibes

A cozy, non-commercial idle browser game built with [PokéAPI](https://pokeapi.co). You are not a trainer on a journey — you are a **sanctuary keeper**. Pokémon wander, forage, nap, befriend each other and grow while you are away. Watch, chill, come back later.

**Design pillars**

1. Progression happens while you are away (offline catch-up via Web Worker).
2. Every click gives a small delight, never a requirement.
3. The Pokédex is the long-term goal — 1000+ species and shiny hunting.

## Roadmap

- **Phase 0 — Foundations (this milestone):** Vite + TypeScript + Preact scaffold, PokéAPI client with ETag caching + retry/backoff + stale fallback, sprite/cries registry, versioned save system (localStorage, autosave, export/import, migration), game clock with 1-min simulation resolution and offline catch-up, CI + GitHub Pages deploy.
- **Phase 1 — MVP loop (current):** starter selection (9 starters, gen 1–3), sanctuary scene with wandering/animated residents and day-night tint, berry forage plots, hunger/happiness/exp with level-ups, evolutions with Showdown reveal, Pokédex panel, save schema v2 with v1 migration.
- **Phase 2 — Collection:** biomes, visitor attraction, befriending, nursery, shiny hunting, abilities, weather.
- **Phase 3 — Watch/chill juice:** resident interactions, petting, photo mode, audio, decorations.
- **Phase 4 — Depth:** manual battles (with auto-assist for new players), ball economy, expeditions, gym gauntlets, prestige, generation rollout.

## Development

```bash
npm install
npm run dev        # dev server
npm test           # unit tests (vitest)
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm run build      # production build to dist/
```

Deploys automatically to GitHub Pages on every push to `main`.

## Legal

Fan-made, non-commercial project. Data and sprites courtesy of [PokéAPI](https://pokeapi.co) and the [PokeAPI/sprites](https://github.com/PokeAPI/sprites) project (incl. Smogon/Showdown community sprites). Pokémon and Pokémon character names are trademarks of Nintendo, Creatures Inc. and GAME FREAK Inc.
