export const LEGENDARY_IDS: readonly number[] = [
  144, 145, 146, 150,
  243, 244, 245, 249, 250,
  377, 378, 379, 380, 381, 382, 383, 384,
  480, 481, 482, 483, 484, 485, 486, 487, 488,
  638, 639, 640, 641, 642, 643, 644, 645, 646,
  716, 717, 718,
  772, 773, 785, 786, 787, 788, 789, 790, 791, 792, 800,
  888, 889, 890, 891, 892, 894, 895, 896, 897, 898, 905,
  1001, 1002, 1003, 1004, 1007, 1008,
  1014, 1015, 1016, 1017, 1024,
];

export const MYTHICAL_IDS: readonly number[] = [
  151,
  251,
  385, 386,
  490, 491, 492, 493,
  647, 648, 649,
  719, 720, 721,
  801, 802, 807, 808, 809,
  893,
  1025,
];

export const ULTRA_BEAST_IDS: readonly number[] = [
  793, 794, 795, 796, 797, 798, 799,
  803, 804, 805, 806,
];

export const PARADOX_IDS: readonly number[] = [
  984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995,
  1005, 1006, 1009, 1010,
  1020, 1021, 1022, 1023,
];

export const LEGENDARY_QUALITY_IDS: readonly number[] = [
  ...LEGENDARY_IDS,
  ...MYTHICAL_IDS,
  ...ULTRA_BEAST_IDS,
];

const LEGENDARY_SET = new Set<number>(LEGENDARY_IDS);
const MYTHICAL_SET = new Set<number>(MYTHICAL_IDS);
const ULTRA_BEAST_SET = new Set<number>(ULTRA_BEAST_IDS);
const PARADOX_SET = new Set<number>(PARADOX_IDS);
const LEGENDARY_QUALITY_SET = new Set<number>(LEGENDARY_QUALITY_IDS);

export type CanonClassification = 'legendary' | 'mythical' | 'ultra-beast' | 'paradox' | 'standard';

export function canonClassification(speciesId: number): CanonClassification {
  if (MYTHICAL_SET.has(speciesId)) return 'mythical';
  if (ULTRA_BEAST_SET.has(speciesId)) return 'ultra-beast';
  if (LEGENDARY_SET.has(speciesId)) return 'legendary';
  if (PARADOX_SET.has(speciesId)) return 'paradox';
  return 'standard';
}

const CLASSIFICATION_LABELS: Record<CanonClassification, string> = {
  legendary: 'Legendary',
  mythical: 'Mythical',
  'ultra-beast': 'Ultra Beast',
  paradox: 'Paradox',
  standard: 'Standard',
};

export function canonClassificationLabel(speciesId: number): string {
  return CLASSIFICATION_LABELS[canonClassification(speciesId)];
}

export function isLegendaryQuality(speciesId: number): boolean {
  return LEGENDARY_QUALITY_SET.has(speciesId);
}
