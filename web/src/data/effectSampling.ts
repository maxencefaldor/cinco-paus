import type { EffectCategory } from './types';

/**
 * Exact Cinco Paus v1.10 Effect Sampling constraints and 1,000,000-Wand slot priors.
 * Mirrors `crates/cinco-core/src/effect.rs` and `crates/cinco-core/src/step.rs` bit-for-bit.
 */

export const UNIQUE_CAP_1_IDS: readonly number[] = [4, 9, 24, 25, 27, 32, 33, 46, 47, 49];
export const UNIQUE_CAP_1_SET: ReadonlySet<number> = new Set(UNIQUE_CAP_1_IDS);

export const K6_ECONOMY_IDS: readonly number[] = [18, 24, 36, 37, 38, 39];
export const K6_ECONOMY_SET: ReadonlySet<number> = new Set(K6_ECONOMY_IDS);

export const GOLDEN_UNLOCK_IDS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 26, 28, 29, 33, 48, 49,
];
export const GOLDEN_UNLOCK_SET: ReadonlySet<number> = new Set(GOLDEN_UNLOCK_IDS);

export const FREE_FLOATING_IDS: readonly number[] = [2, 16, 17, 19, 30, 32, 34, 45];
export const FREE_FLOATING_SET: ReadonlySet<number> = new Set(FREE_FLOATING_IDS);

/** Exact v1.10 directed HardBan(earlier -> later) adjacency list (207 directed edges). */
export const HARDBAN_AFTER: Readonly<Record<number, readonly number[]>> = {
  0: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28],
  1: [21, 27],
  3: [21],
  4: [5, 6, 7, 8, 9, 11, 12, 13, 14, 25, 28],
  5: [25, 28],
  6: [0],
  7: [25, 28],
  8: [25, 28],
  9: [25, 28],
  10: [4, 25, 28],
  11: [25, 28],
  12: [5, 25, 28, 43],
  13: [5, 25, 28],
  14: [5, 25, 28],
  15: [3, 20, 24],
  18: [24, 36, 37, 38, 39],
  20: [3, 15],
  21: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 24, 25, 26, 27, 28, 35, 48, 49],
  22: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49],
  23: [0, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 49],
  24: [18, 25, 26, 36, 37, 38, 39],
  25: [23],
  26: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 48, 49],
  27: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22, 23, 24, 25, 26, 28, 35, 48, 49],
  31: [38],
  33: [21, 27],
  35: [24],
  36: [18, 21, 23, 24, 27, 35, 37, 38, 39],
  37: [18, 21, 23, 24, 27, 35, 36, 38, 39],
  38: [18, 24, 35, 36, 37, 39],
  39: [18, 24, 35, 36, 37, 38],
  40: [42],
  41: [42],
  42: [40, 41],
  43: [12],
  44: [29],
  46: [47],
  48: [0, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 25, 28, 49],
  49: [25, 28],
};

/** Exact v1.10 directed SoftBan(earlier -> later) adjacency list (44 directed edges, 1/3x weight). */
export const SOFTBAN_AFTER: Readonly<Record<number, readonly number[]>> = {
  3: [33],
  5: [11, 15],
  6: [12, 13, 14, 22],
  11: [5, 16],
  15: [5],
  16: [11],
  20: [36, 37],
  21: [23], // shadowed by HARDBAN_AFTER[21]
  22: [6],
  23: [11, 21, 24, 27, 28, 35, 48],
  24: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22, 23, 48],
  27: [23], // shadowed by HARDBAN_AFTER[27]
  28: [24],
  33: [3],
  35: [11],
  36: [20],
  37: [20],
  48: [23],
};

function transposeAdjacency(
  source: Readonly<Record<number, readonly number[]>>,
): Readonly<Record<number, readonly number[]>> {
  const rev: Record<number, number[]> = {};
  for (const [uStr, vs] of Object.entries(source)) {
    const u = Number(uStr);
    for (const v of vs) {
      if (!rev[v]) rev[v] = [];
      rev[v].push(u);
    }
  }
  for (const list of Object.values(rev)) {
    list.sort((a, b) => a - b);
  }
  return rev;
}

export const HARDBAN_BEFORE: Readonly<Record<number, readonly number[]>> =
  transposeAdjacency(HARDBAN_AFTER);
export const SOFTBAN_BEFORE: Readonly<Record<number, readonly number[]>> =
  transposeAdjacency(SOFTBAN_AFTER);

export function getCrossWandCap(id: number): 1 | 2 | 3 {
  if (id === 0) return 3;
  if (UNIQUE_CAP_1_SET.has(id)) return 1;
  return 2;
}

export function hasHardBan(earlier: number, later: number): boolean {
  return (HARDBAN_AFTER[earlier] ?? []).includes(later);
}

export function hasSoftBan(earlier: number, later: number): boolean {
  return (SOFTBAN_AFTER[earlier] ?? []).includes(later);
}

export type PairRelation = 'self' | 'mutual-hard' | 'oneway-hard' | 'soft' | 'legal';

export function getPairRelation(earlier: number, later: number): PairRelation {
  if (earlier === later) return 'self';
  const ab = hasHardBan(earlier, later);
  const ba = hasHardBan(later, earlier);
  if (ab && ba) return 'mutual-hard';
  if (ab) return 'oneway-hard';
  if (hasSoftBan(earlier, later)) return 'soft';
  return 'legal';
}

export interface SamplingGroupDef {
  readonly key: EffectCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly color: string;
  readonly effectIds: readonly number[];
  readonly roleSummary: string;
}

/**
 * Nine gameplay categories aligned directly with the Effect Sampling ban structure.
 * Ordering within and across groups exposes the combat precedence staircase and K6 square.
 */
export const SAMPLING_GROUPS: readonly SamplingGroupDef[] = [
  {
    key: 'Displacers',
    label: 'Displacers',
    shortLabel: 'Disp.',
    color: '#4338ca',
    effectIds: [21, 27],
    roleSummary: 'Mutually exclusive; each bans all 22 direct killers, Status, Duplicate, and Collection below it.',
  },
  {
    key: 'Status',
    label: 'Status',
    shortLabel: 'Status',
    color: '#7c3aed',
    effectIds: [22, 26, 23, 6, 25],
    roleSummary: 'Sleep, Toxic, and Polymorph ban Direct Damage and Conditional Killers below; Drain is heavily top-loaded.',
  },
  {
    key: 'Direct Damage',
    label: 'Direct Damage',
    shortLabel: 'Direct',
    color: '#b91c1c',
    effectIds: [48, 0, 4],
    roleSummary: 'Bans Conditional Killers, Drain, and The Mirror below (Expensive Kill also bans Attack and Password).',
  },
  {
    key: 'Conditional Killers',
    label: 'Conditional Killers',
    shortLabel: 'Cond. Kill',
    color: '#c2410c',
    effectIds: [5, 7, 8, 9, 10, 11, 12, 13, 14, 49],
    roleSummary: 'Banned below Displacers, Disablers, and Direct Damage; each bans Drain and The Mirror below (top-heavy).',
  },
  {
    key: 'Area Damage',
    label: 'Area Damage',
    shortLabel: 'Area',
    color: '#be185d',
    effectIds: [1, 33, 3, 28, 29, 2],
    roleSummary: 'Fire, Thorns, and Explosion ban Displacers below; The Mirror is banned below killers; Additional never sits in slot 0.',
  },
  {
    key: 'Economy',
    label: 'Economy',
    shortLabel: 'Econ. K6',
    color: '#0369a1',
    effectIds: [18, 24, 36, 37, 38, 39],
    roleSummary: 'Exact K6 mutual-exclusion clique: at most one Economy Effect can appear on any Wand.',
  },
  {
    key: 'Beam Modifier',
    label: 'Beam Modifiers',
    shortLabel: 'Beam',
    color: '#b45309',
    effectIds: [40, 41, 42, 43],
    roleSummary: 'Reflection is mutually exclusive with Penetration and Wrap; Short Beam is mutually exclusive with Odd and Even.',
  },
  {
    key: 'Terrain',
    label: 'Terrain',
    shortLabel: 'Terrain',
    color: '#15803d',
    effectIds: [15, 20, 35, 31, 30, 32],
    roleSummary: 'New Shrimp and Teleport are mutually exclusive and ban Explosion below; Demolition bans The Pillar below.',
  },
  {
    key: 'Utility',
    label: 'Utility',
    shortLabel: 'Utility',
    color: '#1d4ed8',
    effectIds: [44, 46, 47, 16, 17, 19, 34, 45],
    roleSummary: 'Mostly free-floating (zero HardBans), climbing steadily toward slots 3 and 4; Instant bans Additional; Identify bans Forget.',
  },
];

export const GROUPED_EFFECT_ORDER: readonly number[] = SAMPLING_GROUPS.flatMap((g) => g.effectIds);

export function getGroupForEffect(id: number): SamplingGroupDef {
  return SAMPLING_GROUPS.find((g) => g.effectIds.includes(id)) ?? SAMPLING_GROUPS[0];
}

export interface SlotPriorEntry {
  /** Exact slot probabilities [S0, S1, S2, S3, S4] in percent (single-Game prior over 1,000,000 Wands; Streak Game 5+ for Drain #25). */
  readonly slots: readonly [number, number, number, number, number];
  /** Total probability (%) of appearing anywhere on one active Wand. */
  readonly wand: number;
  /** Mean slot index (0.00 = top, 4.00 = bottom; 2.00 = balanced). */
  readonly mean: number;
  /** True only for Drain (#25), whose numbers reflect Streak Game 5+ (0.00% in Games 1–4). */
  readonly streakOnly?: boolean;
}

/** Empirical slot distributions computed directly from `cinco-core` (1,000,000 active Wands; 200,000 Streak 5+ Wands for Drain). */
export const SLOT_PRIORS: Readonly<Record<number, SlotPriorEntry>> = {
  0: { slots: [2.22, 1.92, 1.68, 1.49, 1.3], wand: 8.61, mean: 1.74 },
  1: { slots: [2.06, 2.34, 2.61, 2.85, 3.2], wand: 13.06, mean: 2.21 },
  2: { slots: [2.1, 2.3, 2.61, 2.89, 3.23], wand: 13.13, mean: 2.22 },
  3: { slots: [2.2, 2.28, 2.42, 2.42, 2.46], wand: 11.78, mean: 2.06 },
  4: { slots: [1.85, 1.58, 1.39, 1.27, 1.13], wand: 7.22, mean: 1.76 },
  5: { slots: [2.16, 1.57, 1.23, 0.93, 0.68], wand: 6.58, mean: 1.45 },
  6: { slots: [2.11, 2.0, 1.82, 1.74, 1.63], wand: 9.3, mean: 1.87 },
  7: { slots: [2.16, 1.84, 1.57, 1.35, 1.18], wand: 8.09, mean: 1.7 },
  8: { slots: [2.18, 1.83, 1.59, 1.4, 1.17], wand: 8.17, mean: 1.7 },
  9: { slots: [1.9, 1.58, 1.36, 1.17, 1.02], wand: 7.03, mean: 1.69 },
  10: { slots: [2.21, 1.86, 1.65, 1.44, 1.26], wand: 8.42, mean: 1.72 },
  11: { slots: [2.16, 1.75, 1.44, 1.23, 1.03], wand: 7.61, mean: 1.64 },
  12: { slots: [2.15, 1.75, 1.43, 1.17, 0.96], wand: 7.46, mean: 1.61 },
  13: { slots: [2.18, 1.8, 1.53, 1.27, 1.06], wand: 7.84, mean: 1.65 },
  14: { slots: [2.17, 1.81, 1.56, 1.26, 1.09], wand: 7.91, mean: 1.66 },
  15: { slots: [2.14, 2.29, 2.47, 2.57, 2.73], wand: 12.21, mean: 2.12 },
  16: { slots: [2.2, 2.36, 2.58, 2.83, 3.05], wand: 13.01, mean: 2.17 },
  17: { slots: [2.12, 2.39, 2.66, 2.86, 3.24], wand: 13.25, mean: 2.21 },
  18: { slots: [2.17, 2.12, 2.0, 1.89, 1.79], wand: 9.97, mean: 1.9 },
  19: { slots: [2.15, 2.34, 2.65, 2.9, 3.27], wand: 13.3, mean: 2.21 },
  20: { slots: [2.12, 2.23, 2.34, 2.44, 2.51], wand: 11.64, mean: 2.09 },
  21: { slots: [2.19, 2.03, 1.83, 1.72, 1.55], wand: 9.32, mean: 1.83 },
  22: { slots: [2.2, 2.18, 2.18, 2.19, 2.26], wand: 11.01, mean: 2.01 },
  23: { slots: [2.17, 2.01, 1.9, 1.82, 1.82], wand: 9.73, mean: 1.91 },
  24: { slots: [1.87, 1.55, 1.27, 1.03, 0.83], wand: 6.56, mean: 1.6 },
  25: { slots: [1.89, 1.32, 1.02, 0.8, 0.67], wand: 5.7, mean: 1.48, streakOnly: true },
  26: { slots: [2.16, 2.15, 2.19, 2.27, 2.36], wand: 11.13, mean: 2.05 },
  27: { slots: [1.8, 1.69, 1.62, 1.52, 1.41], wand: 8.04, mean: 1.88 },
  28: { slots: [2.2, 1.56, 1.18, 0.91, 0.73], wand: 6.58, mean: 1.45 },
  29: { slots: [0.0, 2.36, 2.61, 2.81, 3.0], wand: 10.78, mean: 2.6 },
  30: { slots: [2.11, 2.37, 2.67, 2.9, 3.24], wand: 13.3, mean: 2.21 },
  31: { slots: [2.13, 2.4, 2.67, 2.94, 3.27], wand: 13.4, mean: 2.21 },
  32: { slots: [1.67, 1.86, 2.08, 2.28, 2.52], wand: 10.4, mean: 2.2 },
  33: { slots: [1.67, 1.85, 1.99, 2.18, 2.36], wand: 10.05, mean: 2.17 },
  34: { slots: [2.13, 2.32, 2.61, 2.9, 3.15], wand: 13.1, mean: 2.2 },
  35: { slots: [2.13, 1.94, 1.81, 1.65, 1.52], wand: 9.05, mean: 1.83 },
  36: { slots: [2.12, 2.09, 1.96, 1.82, 1.67], wand: 9.65, mean: 1.88 },
  37: { slots: [2.15, 2.09, 1.95, 1.76, 1.68], wand: 9.64, mean: 1.87 },
  38: { slots: [2.18, 2.07, 1.93, 1.75, 1.59], wand: 9.52, mean: 1.84 },
  39: { slots: [2.16, 2.09, 2.03, 1.91, 0.0], wand: 8.2, mean: 1.45 },
  40: { slots: [2.15, 2.34, 2.54, 2.69, 2.9], wand: 12.62, mean: 2.15 },
  41: { slots: [2.17, 2.37, 2.54, 2.66, 2.89], wand: 12.63, mean: 2.14 },
  42: { slots: [2.14, 2.32, 2.47, 2.55, 2.62], wand: 12.11, mean: 2.1 },
  43: { slots: [2.13, 2.35, 2.56, 2.82, 3.06], wand: 12.92, mean: 2.18 },
  44: { slots: [2.16, 2.35, 2.62, 2.94, 3.28], wand: 13.35, mean: 2.21 },
  45: { slots: [2.12, 2.34, 2.63, 2.92, 3.29], wand: 13.3, mean: 2.22 },
  46: { slots: [1.69, 1.83, 2.1, 2.29, 2.55], wand: 10.46, mean: 2.21 },
  47: { slots: [1.69, 1.86, 2.02, 2.19, 2.37], wand: 10.14, mean: 2.17 },
  48: { slots: [2.18, 2.02, 1.88, 1.79, 1.73], wand: 9.6, mean: 1.88 },
  49: { slots: [1.82, 1.68, 1.56, 1.45, 1.32], wand: 7.83, mean: 1.84 },
};
