import type { Card } from '../types';

export interface BuildContext {
  byRarity: Record<string, Card[]>;
  pick: <T>(arr: T[]) => T;
  weightedPick: (weights: Record<string, number>) => string;
}

export interface HiClassHitSlot {
  rarity: string;
  pool?: Card[];
  card?: Card;
  uniqueGroup?: string;
}

export type StandardHighKey =
  | 'H_SECRET'
  | 'SR_POKEMON'
  | 'SR_ALT'
  | 'SR_TRAINER'
  | 'CSR'
  | 'HR_POKEMON'
  | 'HR_TRAINER'
  | 'CSR'
  | 'SAR'
  | 'UR'
  | 'GRA'
  | 'BWR';

export interface StandardSvSetRate {
  /** Count -> probability; overrides mandatoryHighRate / rrBaseCount + rrExtraRate.
   * Old-era moment fits, not manufacturing guarantees. */
  highCountDistribution?: readonly number[];
  rrCountDistribution?: readonly number[];
  /** Fixed RR + SR/UR total per box: each high card replaces one RR slot.
   * Overrides rrCountDistribution / rrBaseCount (late XY BREAK opener reports). */
  rrPlusHighTotal?: number;
  /** Defaults to one guaranteed high slot; older enhanced sets can omit it. */
  mandatoryHighRate?: number;
  hCount?: number;
  mandatoryHighWeights: Partial<Record<StandardHighKey, number>>;
  extraHighRate: number;
  extraHighWeights: Partial<Record<StandardHighKey, number>>;
  kCount?: number;
  aCount?: number;
  chrCount?: number;
  trCount?: number;
  trExtraRate?: number;
  prCount?: number;
  arCount?: number;
  boxSize?: number;
  /** R-or-higher packs per box; remaining packs have an uncommon final slot. */
  holoPackCount?: number;
  rrBaseCount: number;
  rrExtraRate: number;
  rrrBaseCount?: number;
  rrrExtraRate?: number;
  fillerWeights: Record<string, number>;
}
