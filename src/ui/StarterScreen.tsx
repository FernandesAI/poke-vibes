import { STARTER_IDS, SPECIES_SEED } from '../data/pokedex';
import { spriteUrls } from '../sprites/registry';
import { game } from '../game';

export function StarterScreen() {
  return (
    <div>
      <header>
        <h1>poke-vibes</h1>
        <p>Choose your first friend. It will live in the sanctuary — no battles required, ever.</p>
      </header>
      <div class="starter-grid">
        {STARTER_IDS.map((id) => {
          const seed = SPECIES_SEED[id];
          if (!seed) return null;
          return (
            <button
              key={id}
              class="starter-card"
              onClick={() => game.selectStarter(id)}
              aria-label={`Choose ${seed.name}`}
            >
              <img src={spriteUrls.officialArtwork(id)} alt={seed.name} loading="lazy" />
              <strong>{seed.name}</strong>
              <span class="types">{seed.types.join(' / ')}</span>
            </button>
          );
        })}
      </div>
      <footer>
        <p>
          Fan-made, non-commercial idle game. Data and sprites courtesy of{' '}
          <a href="https://pokeapi.co" target="_blank" rel="noreferrer">PokéAPI</a> and the{' '}
          <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noreferrer">PokeAPI/sprites</a>{' '}
          project. Pokémon and Pokémon character names are trademarks of Nintendo, Creatures Inc.
          and GAME FREAK Inc.
        </p>
      </footer>
    </div>
  );
}
