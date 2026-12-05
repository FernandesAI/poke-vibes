import { describe, expect, it } from 'vitest';
import { SPECIES_SEED, SPRITE_SCALE, battleSpriteScale, locomotionOf, normalizeSpeciesName, resolveSpeciesQuery, speciesName, spriteScale } from './pokedex';
import { BASE_STATS, moveEffectiveness } from '../systems/battle';
import { KANTO_SEED } from './kanto';

describe('species seed integrity', () => {
  it('resolves every evolution target', () => {
    for (const seed of Object.values(SPECIES_SEED)) {
      if (!seed.evolvesTo) continue;
      expect(SPECIES_SEED[seed.evolvesTo.speciesId], `${seed.name} evolves into an unknown species`).toBeDefined();
      expect(seed.evolvesTo.level).toBeGreaterThan(0);
    }
  });

  it('gives every species battle base stats', () => {
    for (const id of Object.keys(SPECIES_SEED).map(Number)) {
      expect(BASE_STATS[id], `${speciesName(id)} is missing BASE_STATS`).toBeDefined();
    }
  });

  it('gives every species an explicit sprite scale', () => {
    for (const id of Object.keys(SPECIES_SEED).map(Number)) {
      expect(SPRITE_SCALE[id], `${speciesName(id)} is missing SPRITE_SCALE`).toBeDefined();
    }
    expect(spriteScale(99999)).toBe(1);
  });

  it('includes the full Voltorb line', () => {
    expect(speciesName(100)).toBe('Voltorb');
    expect(speciesName(101)).toBe('Electrode');
    expect(speciesName(10231)).toBe('Hisuian Voltorb');
    expect(speciesName(10232)).toBe('Hisuian Electrode');
    expect(SPECIES_SEED[100]?.evolvesTo).toEqual({ speciesId: 101, level: 30 });
    expect(SPECIES_SEED[10231]?.evolvesTo).toEqual({ speciesId: 10232, level: 30 });
    expect(SPECIES_SEED[101]?.types).toEqual(['electric']);
    expect(SPECIES_SEED[10231]?.types).toEqual(['electric', 'grass']);
    expect(locomotionOf(100)).toBe('hopper');
    expect(locomotionOf(10232)).toBe('hopper');
  });
});

describe('resolveSpeciesQuery', () => {
  it('accepts dex numbers with or without the hash', () => {
    expect(resolveSpeciesQuery('25')).toBe(25);
    expect(resolveSpeciesQuery('#1010')).toBe(1010);
    expect(resolveSpeciesQuery('0')).toBeNull();
    expect(resolveSpeciesQuery('99999')).toBeNull();
  });

  it('accepts names case-insensitively', () => {
    expect(resolveSpeciesQuery('pikachu')).toBe(25);
    expect(resolveSpeciesQuery('IRON LEAVES')).toBe(1010);
  });

  it('forgives punctuation and gender symbols', () => {
    expect(resolveSpeciesQuery('mr. mime')).toBe(122);
    expect(resolveSpeciesQuery("farfetch'd")).toBe(83);
    expect(resolveSpeciesQuery('nidoran-f')).toBe(29);
    expect(resolveSpeciesQuery('ho-oh')).toBe(250);
    expect(normalizeSpeciesName('Nidoran♀')).toBe('nidoranf');
  });

  it('rejects blanks and unknown names', () => {
    expect(resolveSpeciesQuery('')).toBeNull();
    expect(resolveSpeciesQuery('   ')).toBeNull();
    expect(resolveSpeciesQuery('missingno')).toBeNull();
  });
});

describe('battle sprite scale cap', () => {
  it('derives scales from canonical heights in meters', () => {
    expect(spriteScale(25)).toBe(0.77);
    expect(spriteScale(59)).toBe(1.22);
    expect(spriteScale(95)).toBe(1.45);
  });

  it('clamps giant species for battle display', () => {
    expect(spriteScale(208)).toBeGreaterThan(1.25);
    expect(battleSpriteScale(208)).toBe(1.25);
    expect(spriteScale(95)).toBeGreaterThan(1.25);
    expect(battleSpriteScale(95)).toBe(1.25);
  });

  it('keeps small and mid species at their canonical scale', () => {
    expect(battleSpriteScale(25)).toBe(spriteScale(25));
    expect(battleSpriteScale(6)).toBe(spriteScale(6));
    expect(battleSpriteScale(99999)).toBe(1);
  });
});

describe('kanto dex completion', () => {
  it('covers all 151 kanto species', () => {
    for (let id = 1; id <= 151; id += 1) {
      expect(SPECIES_SEED[id], `kanto species ${id} is missing`).toBeDefined();
      expect(Object.keys(KANTO_SEED).map(Number)).toContain(id);
    }
  });

  it('maps canonical kanto names', () => {
    expect(speciesName(25)).toBe('Pikachu');
    expect(speciesName(131)).toBe('Lapras');
    expect(speciesName(149)).toBe('Dragonite');
    expect(speciesName(29)).toMatch(/^Nidoran/);
    expect(speciesName(32)).toMatch(/^Nidoran/);
    expect(speciesName(83)).toBe("Farfetch'd");
    expect(speciesName(122)).toBe('Mr. Mime');
  });

  it('derives locomotion from type', () => {
    expect(locomotionOf(6)).toBe('flyer');
    expect(locomotionOf(9)).toBe('swimmer');
    expect(locomotionOf(94)).toBe('floater');
    expect(locomotionOf(1)).toBe('walker');
  });

  it('keeps the expanded type chart honest', () => {
    expect(moveEffectiveness('psychic', ['poison'])).toBe(2);
    expect(moveEffectiveness('ghost', ['normal'])).toBe(0);
    expect(moveEffectiveness('normal', ['ghost'])).toBe(0);
    expect(moveEffectiveness('ice', ['flying'])).toBe(2);
    expect(moveEffectiveness('water', ['rock'])).toBe(2);
    expect(moveEffectiveness('fighting', ['ghost'])).toBe(0);
    expect(moveEffectiveness('ground', ['flying'])).toBe(0);
    expect(moveEffectiveness('electric', ['ground'])).toBe(0);
    expect(moveEffectiveness('fire', ['water'])).toBe(0.5);
    expect(moveEffectiveness('dragon', ['dragon'])).toBe(2);
  });

  it('gives kanto evolutions level gates inside the dex', () => {
    expect(SPECIES_SEED[10]?.evolvesTo).toEqual({ speciesId: 11, level: 7 });
    expect(SPECIES_SEED[11]?.evolvesTo).toEqual({ speciesId: 12, level: 10 });
    expect(SPECIES_SEED[4]?.evolvesTo).toEqual({ speciesId: 5, level: 16 });
    expect(SPECIES_SEED[133]?.evolvesTo).toBeUndefined();
  });
});

describe('johto dex completion', () => {
  it('covers all 100 johto species', () => {
    for (let id = 152; id <= 251; id += 1) {
      expect(SPECIES_SEED[id], `johto species ${id} is missing`).toBeDefined();
    }
  });

  it('maps canonical johto names', () => {
    expect(speciesName(248)).toBe('Tyranitar');
    expect(speciesName(197)).toBe('Umbreon');
    expect(speciesName(249)).toBe('Lugia');
    expect(speciesName(245)).toBe('Suicune');
    expect(speciesName(250)).toBe('Ho-Oh');
    expect(speciesName(242)).toBe('Blissey');
  });

  it('keeps canonical typing for johto', () => {
    expect(SPECIES_SEED[197]?.types).toEqual(['dark']);
    expect(SPECIES_SEED[248]?.types).toEqual(['rock', 'dark']);
    expect(SPECIES_SEED[208]?.types).toEqual(['steel', 'ground']);
    expect(SPECIES_SEED[209]?.types).toEqual(['fairy']);
    expect(SPECIES_SEED[227]?.types).toEqual(['steel', 'flying']);
  });

  it('gives johto evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[152]?.evolvesTo).toEqual({ speciesId: 153, level: 16 });
    expect(SPECIES_SEED[246]?.evolvesTo).toEqual({ speciesId: 247, level: 30 });
    expect(SPECIES_SEED[247]?.evolvesTo).toEqual({ speciesId: 248, level: 55 });
    expect(locomotionOf(170)).toBe('swimmer');
    expect(locomotionOf(227)).toBe('flyer');
    expect(locomotionOf(200)).toBe('floater');
  });
});

describe('hoenn dex completion', () => {
  it('covers all 135 hoenn species', () => {
    for (let id = 252; id <= 386; id += 1) {
      expect(SPECIES_SEED[id], `hoenn species ${id} is missing`).toBeDefined();
    }
  });

  it('maps canonical hoenn names', () => {
    expect(speciesName(386)).toBe('Deoxys');
    expect(speciesName(376)).toBe('Metagross');
    expect(speciesName(359)).toBe('Absol');
    expect(speciesName(350)).toBe('Milotic');
    expect(speciesName(302)).toBe('Sableye');
  });

  it('keeps canonical typing for hoenn', () => {
    expect(SPECIES_SEED[359]?.types).toEqual(['dark']);
    expect(SPECIES_SEED[376]?.types).toEqual(['steel', 'psychic']);
    expect(SPECIES_SEED[306]?.types).toEqual(['steel', 'rock']);
    expect(SPECIES_SEED[303]?.types).toEqual(['steel', 'fairy']);
  });

  it('gives hoenn evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[252]?.evolvesTo).toEqual({ speciesId: 253, level: 16 });
    expect(SPECIES_SEED[372]?.evolvesTo).toEqual({ speciesId: 373, level: 50 });
    expect(locomotionOf(350)).toBe('swimmer');
    expect(locomotionOf(333)).toBe('flyer');
    expect(locomotionOf(355)).toBe('floater');
  });
});

describe('sinnoh dex completion', () => {
  it('covers all 107 sinnoh species', () => {
    for (let id = 387; id <= 493; id += 1) {
      expect(SPECIES_SEED[id], `sinnoh species ${id} is missing`).toBeDefined();
    }
  });

  it('maps canonical sinnoh names', () => {
    expect(speciesName(448)).toBe('Lucario');
    expect(speciesName(493)).toBe('Arceus');
    expect(speciesName(445)).toBe('Garchomp');
    expect(speciesName(474)).toBe('Porygon-Z');
    expect(speciesName(439)).toBe('Mime Jr.');
  });

  it('keeps canonical typing for sinnoh', () => {
    expect(SPECIES_SEED[461]?.types).toEqual(['dark', 'ice']);
    expect(SPECIES_SEED[462]?.types).toEqual(['electric', 'steel']);
    expect(SPECIES_SEED[479]?.types).toEqual(['electric', 'ghost']);
    expect(SPECIES_SEED[413]?.types).toEqual(['bug', 'grass']);
  });

  it('gives sinnoh evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[387]?.evolvesTo).toEqual({ speciesId: 388, level: 18 });
    expect(SPECIES_SEED[443]?.evolvesTo).toEqual({ speciesId: 444, level: 24 });
    expect(SPECIES_SEED[444]?.evolvesTo).toEqual({ speciesId: 445, level: 48 });
    expect(locomotionOf(458)).toBe('swimmer');
    expect(locomotionOf(441)).toBe('flyer');
    expect(locomotionOf(479)).toBe('floater');
  });
});

describe('unova dex completion', () => {
  it('covers all 156 unova species', () => {
    for (let id = 494; id <= 649; id += 1) {
      expect(SPECIES_SEED[id], `unova species ${id} is missing`).toBeDefined();
    }
  });

  it('maps canonical unova names', () => {
    expect(speciesName(649)).toBe('Genesect');
    expect(speciesName(637)).toBe('Volcarona');
    expect(speciesName(571)).toBe('Zoroark');
    expect(speciesName(508)).toBe('Stoutland');
    expect(speciesName(500)).toBe('Emboar');
  });

  it('keeps canonical typing for unova', () => {
    expect(SPECIES_SEED[635]?.types).toEqual(['dark', 'dragon']);
    expect(SPECIES_SEED[589]?.types).toEqual(['bug', 'steel']);
    expect(SPECIES_SEED[592]?.types).toEqual(['water', 'ghost']);
    expect(SPECIES_SEED[1026]).toBeUndefined();
  });

  it('gives unova evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[495]?.evolvesTo).toEqual({ speciesId: 496, level: 17 });
    expect(SPECIES_SEED[633]?.evolvesTo).toEqual({ speciesId: 634, level: 50 });
    expect(SPECIES_SEED[634]?.evolvesTo).toEqual({ speciesId: 635, level: 64 });
    expect(locomotionOf(592)).toBe('swimmer');
    expect(locomotionOf(580)).toBe('swimmer');
    expect(locomotionOf(627)).toBe('flyer');
    expect(locomotionOf(562)).toBe('floater');
  });
});

describe('kalos dex completion', () => {
  it('covers all 72 kalos species', () => {
    let count = 0;
    for (let id = 650; id <= 721; id += 1) {
      if (SPECIES_SEED[id]) count += 1;
    }
    expect(count).toBe(72);
    expect(SPECIES_SEED[1026]).toBeUndefined();
  });

  it('maps canonical kalos names', () => {
    expect(speciesName(658)).toBe('Greninja');
    expect(speciesName(669)).toBe('Flab\u00e9b\u00e9');
    expect(speciesName(681)).toBe('Aegislash');
    expect(speciesName(700)).toBe('Sylveon');
    expect(speciesName(719)).toBe('Diancie');
  });

  it('keeps canonical typing for kalos, fairy and steel included', () => {
    expect(SPECIES_SEED[700]?.types).toEqual(['fairy']);
    expect(SPECIES_SEED[707]?.types).toEqual(['steel', 'fairy']);
    expect(SPECIES_SEED[681]?.types).toEqual(['steel', 'ghost']);
    expect(SPECIES_SEED[719]?.types).toEqual(['rock', 'fairy']);
    expect(SPECIES_SEED[718]?.types).toEqual(['dragon', 'ground']);
  });

  it('gives kalos evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[650]?.evolvesTo).toEqual({ speciesId: 651, level: 16 });
    expect(SPECIES_SEED[653]?.evolvesTo).toEqual({ speciesId: 654, level: 16 });
    expect(SPECIES_SEED[656]?.evolvesTo).toEqual({ speciesId: 657, level: 16 });
    expect(SPECIES_SEED[679]?.evolvesTo).toEqual({ speciesId: 680, level: 35 });
    expect(SPECIES_SEED[714]?.evolvesTo).toEqual({ speciesId: 715, level: 48 });
    expect(locomotionOf(681)).toBe('floater');
    expect(locomotionOf(710)).toBe('floater');
    expect(locomotionOf(715)).toBe('flyer');
    expect(locomotionOf(692)).toBe('swimmer');
  });
});

describe('alola dex completion', () => {
  it('covers all 88 alola species', () => {
    let count = 0;
    for (let id = 722; id <= 809; id += 1) {
      if (SPECIES_SEED[id]) count += 1;
    }
    expect(count).toBe(88);
    expect(SPECIES_SEED[1026]).toBeUndefined();
  });

  it('maps canonical alola names', () => {
    expect(speciesName(724)).toBe('Decidueye');
    expect(speciesName(778)).toBe('Mimikyu');
    expect(speciesName(784)).toBe('Kommo-o');
    expect(speciesName(801)).toBe('Magearna');
    expect(speciesName(809)).toBe('Melmetal');
  });

  it('keeps canonical typing for alola', () => {
    expect(SPECIES_SEED[727]?.types).toEqual(['fire', 'dark']);
    expect(SPECIES_SEED[778]?.types).toEqual(['ghost', 'fairy']);
    expect(SPECIES_SEED[801]?.types).toEqual(['steel', 'fairy']);
    expect(SPECIES_SEED[809]?.types).toEqual(['steel']);
  });

  it('gives alola evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[722]?.evolvesTo).toEqual({ speciesId: 723, level: 17 });
    expect(SPECIES_SEED[723]?.evolvesTo).toEqual({ speciesId: 724, level: 36 });
    expect(SPECIES_SEED[725]?.evolvesTo).toEqual({ speciesId: 726, level: 17 });
    expect(SPECIES_SEED[790]?.evolvesTo).toEqual({ speciesId: 792, level: 53 });
    expect(locomotionOf(722)).toBe('flyer');
    expect(locomotionOf(778)).toBe('floater');
    expect(locomotionOf(746)).toBe('swimmer');
    expect(locomotionOf(734)).toBe('walker');
  });
});

describe('galar dex completion', () => {
  it('covers all 96 galar species', () => {
    let count = 0;
    for (let id = 810; id <= 905; id += 1) {
      if (SPECIES_SEED[id]) count += 1;
    }
    expect(count).toBe(96);
    expect(SPECIES_SEED[1026]).toBeUndefined();
  });

  it('maps canonical galar names', () => {
    expect(speciesName(812)).toBe('Rillaboom');
    expect(speciesName(855)).toBe('Polteageist');
    expect(speciesName(865)).toBe("Sirfetch'd");
    expect(speciesName(866)).toBe('Mr. Rime');
    expect(speciesName(887)).toBe('Dragapult');
  });

  it('keeps canonical typing for galar', () => {
    expect(SPECIES_SEED[887]?.types).toEqual(['dragon', 'ghost']);
    expect(SPECIES_SEED[888]?.types).toEqual(['fairy']);
    expect(SPECIES_SEED[890]?.types).toEqual(['poison', 'dragon']);
    expect(SPECIES_SEED[839]?.types).toEqual(['rock', 'fire']);
  });

  it('gives galar evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[810]?.evolvesTo).toEqual({ speciesId: 811, level: 16 });
    expect(SPECIES_SEED[885]?.evolvesTo).toEqual({ speciesId: 886, level: 50 });
    expect(SPECIES_SEED[886]?.evolvesTo).toEqual({ speciesId: 887, level: 60 });
    expect(locomotionOf(887)).toBe('floater');
    expect(locomotionOf(854)).toBe('floater');
    expect(locomotionOf(846)).toBe('swimmer');
    expect(locomotionOf(821)).toBe('flyer');
  });
});

describe('paldea dex completion', () => {
  it('covers all 120 paldea species', () => {
    let count = 0;
    for (let id = 906; id <= 1025; id += 1) {
      if (SPECIES_SEED[id]) count += 1;
    }
    expect(count).toBe(120);
    expect(SPECIES_SEED[1026]).toBeUndefined();
  });

  it('maps canonical paldea names', () => {
    expect(speciesName(908)).toBe('Meowscarada');
    expect(speciesName(1000)).toBe('Gholdengo');
    expect(speciesName(1001)).toBe('Wo-Chien');
    expect(speciesName(1002)).toBe('Chien-Pao');
    expect(speciesName(1003)).toBe('Ting-Lu');
    expect(speciesName(1004)).toBe('Chi-Yu');
    expect(speciesName(1025)).toBe('Pecharunt');
  });

  it('keeps canonical typing for paldea', () => {
    expect(SPECIES_SEED[908]?.types).toEqual(['grass', 'dark']);
    expect(SPECIES_SEED[979]?.types).toEqual(['fighting', 'ghost']);
    expect(SPECIES_SEED[998]?.types).toEqual(['dragon', 'ice']);
    expect(SPECIES_SEED[1000]?.types).toEqual(['steel', 'ghost']);
  });

  it('gives paldea evolutions level gates and locomotion', () => {
    expect(SPECIES_SEED[906]?.evolvesTo).toEqual({ speciesId: 907, level: 16 });
    expect(SPECIES_SEED[921]?.evolvesTo).toEqual({ speciesId: 922, level: 18 });
    expect(SPECIES_SEED[996]?.evolvesTo).toEqual({ speciesId: 997, level: 35 });
    expect(SPECIES_SEED[958]?.evolvesTo).toEqual({ speciesId: 959, level: 38 });
    expect(locomotionOf(979)).toBe('floater');
    expect(locomotionOf(1000)).toBe('floater');
    expect(locomotionOf(959)).toBe('walker');
  });
});
