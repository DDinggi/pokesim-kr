import type { StandardHighKey, StandardSvSetRate } from './types';
import type { StartDeckMeta } from '../types';

// Japanese public opening summary: A 1–2/box. Midpoint approximation, not measured 50%.
// https://shark-tcg.com/s4a-box-kaihu/ (edition unspecified; Korean rates unpublished)
export const SHINY_STAR_V_SECOND_A_RATE = 0.5;

export const PROBABILITY_META = {
  source: 'pokemon-infomation.com / altema.jp / snkrdunk',
  disclaimer:
    '봉입률은 커뮤니티 추정치입니다. 포켓몬코리아는 어떤 박스도 확정 봉입을 안내하지 않으며, 봉입 오류로 더 좋게/나쁘게 변동 가능합니다.',
  estimatedAt: '2026-08',
};

export const CELEBRATION_30_SET_CODE = 'm6a-30th-celebration';
// tcgTalk's 17 fully logged boxes, in source order: [RR, AR, REPRINT].
// Sample whole rows: independent marginals invent unobserved 5 RR + 5 AR boxes.
// Korean community opening reports: every one of three boxes had five RR, four
// AR, and two reprints. This is a provisional Korean-box model, not an official
// guarantee. https://cafe.naver.com/ca-fe/cafes/30418914/articles/832813
export const CELEBRATION_30_BOX_COUNTS = [[5, 4, 2]] as const;
export const CELEBRATION_30_HIGH_SLOT_COUNT = 1;
// TCGPro's 120-box opening summary, checked 2026-09-20: approximately 1 FUR per 6 boxes.
// https://www.tcgpro.co.jp/media/pokeka-30th-atari/30th-card-list/
// The source publishes a rounded rate, not the underlying FUR count.
export const CELEBRATION_30_FUR_BOX_RATE = 1 / 6;
// One RGB Mew was observed in one Japanese 120-box / 2,400-pack opening.
// Provisional estimate; no measured split between the three colors.
export const CELEBRATION_30_RGB_BOX_RATE = 1 / 120;
// User-selected simulation rule (2026-09-26), not a measured pull rate:
// RGB replaces the normal high slot, and a second non-RGB high slot is possible
// in 0.5% of boxes regardless of the base high rarity.
export const CELEBRATION_30_TWO_HIT_BOX_RATE = 0.005;
export const CELEBRATION_30_BASE_HIGH_WEIGHTS = {
  SAR: 1 - CELEBRATION_30_FUR_BOX_RATE - CELEBRATION_30_RGB_BOX_RATE,
  FUR: CELEBRATION_30_FUR_BOX_RATE,
  RGB: CELEBRATION_30_RGB_BOX_RATE,
};
export const CELEBRATION_30_NON_RGB_HIGH_WEIGHTS = {
  SAR: 1 - CELEBRATION_30_FUR_BOX_RATE / (1 - CELEBRATION_30_RGB_BOX_RATE),
  FUR: CELEBRATION_30_FUR_BOX_RATE / (1 - CELEBRATION_30_RGB_BOX_RATE),
};
export const CELEBRATION_30_BASE_HIT_PACKS = 9;

// Korean reports place exactly one SAR-or-FUR high slot in a box. Loose-pack
// patterns retain the Japanese composition as a shape-only fallback, while the
// SAR marginal is reduced by the FUR replacement rate.
const celebrationFurRetention = (CELEBRATION_30_FUR_BOX_RATE / 20) / (6 / 340);
const celebrationSarRetention = 1 - CELEBRATION_30_FUR_BOX_RATE;
export const CELEBRATION_30_PACK_PATTERNS: ReadonlyArray<{ rarities: readonly string[]; weight: number }> = [
  { rarities: [], weight: 185 + 5 * (1 - celebrationFurRetention) + 17 * (1 - celebrationSarRetention) - 8 - 16 / 3 + 2 / 3 },
  { rarities: ['RR'], weight: 48 },
  { rarities: ['AR'], weight: 31 + 16 / 3 },
  { rarities: ['AR', 'RR'], weight: 29 },
  { rarities: ['REPRINT'], weight: 23 + (1 - celebrationFurRetention) - 2 / 3 },
  { rarities: ['SAR'], weight: 13 * celebrationSarRetention },
  { rarities: ['RR', 'REPRINT'], weight: 8 },
  { rarities: ['FUR'], weight: 5 * celebrationFurRetention },
  { rarities: ['SAR', 'AR'], weight: 2 * celebrationSarRetention },
  { rarities: ['SAR', 'REPRINT'], weight: 2 * celebrationSarRetention },
  { rarities: ['AR', 'REPRINT'], weight: 1 },
  { rarities: ['FUR', 'REPRINT'], weight: celebrationFurRetention },
];

export const EXPANSION_MONSTER_WEIGHTS: Record<string, Record<string, number>> = {
  'm4-ninja-spinner': { SR: 70.7, SAR: 28, UR: 1.3 },
  'm5-abyss-eye': { SR: 71.1, SAR: 28, UR: 0.9 },
  'm6-storm-emerald': { SR: 72.6, SAR: 26, UR: 1.4 },
  // 일본 120박스 집계(SAR 32장=26.67%, MUR 2장=1.67%) 차용 잠정치. 단일 블로그 집계이며 페이지별 SAR 수가 불일치한다.
  'm7-wave-seeker': { SR: 71.66, SAR: 26.67, UR: 1.67 },
  'm-nihil-zero': { SR: 70.7, SAR: 28, UR: 1.3 },
  'm-inferno-x': { SR: 70.4, SAR: 28, UR: 1.6 },
  'm-mega-brave': { SR: 70.1, SAR: 28, UR: 1.9 },
  'm-mega-symphonia': { SR: 70.1, SAR: 28, UR: 1.9 },
};

export const EXPANSION_MONSTER_WEIGHTS_DEFAULT: Record<string, number> = {
  SR: 68,
  SAR: 30,
  UR: 2,
};

export const ACE_SPEC_SET_CODES = new Set([
  'sv5k-wild-force',
  'sv5m-cyber-judge',
  'sv5a-crimson-haze',
  'sv6-mask',
  'sv6a-night-wanderer',
  'sv7-stellar-miracle',
  'sv7a-paradise-dragona',
  'sv8-super-electric',
]);

const SV_SR_55_25: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 48.125, SR_TRAINER: 21.875, SAR: 20, UR: 10 },
  extraHighRate: 0.1,
  extraHighWeights: { SR_POKEMON: 68.75, SR_TRAINER: 31.25 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 15.83 },
};

const SV_SR_50_30: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 43.75, SR_TRAINER: 26.25, SAR: 20, UR: 10 },
  extraHighRate: 0.1,
  extraHighWeights: { SR_POKEMON: 62.5, SR_TRAINER: 37.5 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 83.53, RR: 16.47 },
};

const SV_SR_50_25: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 46.667, SR_TRAINER: 23.333, SAR: 20, UR: 10 },
  extraHighRate: 0.05,
  extraHighWeights: { SR_POKEMON: 66.667, SR_TRAINER: 33.333 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 83.53, RR: 16.47 },
};

const SV_SR_45_30: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 42, SR_TRAINER: 28, SAR: 20, UR: 10 },
  extraHighRate: 0.05,
  extraHighWeights: { SR_POKEMON: 60, SR_TRAINER: 40 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 83.53, RR: 16.47 },
};

const SV_SCARLET_EX: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 45, SR_TRAINER: 30, SAR: 15, UR: 10 },
  extraHighRate: 0.05,
  extraHighWeights: { SR_POKEMON: 60, SR_TRAINER: 40 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 83.53, RR: 16.47 },
};

const SV_SNOW_CLAY: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 52.5, SR_TRAINER: 17.5, SAR: 20, UR: 10 },
  extraHighRate: 0.1,
  extraHighWeights: { SR_POKEMON: 75, SR_TRAINER: 25 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 83.53, RR: 16.47 },
};

const SWSH_FILLER_WEIGHTS = { R: 84.17, RR: 10.93, RRR: 4.9 };
const SM_FILLER_WEIGHTS = { R: 86.67, RR: 13.33 };

function normalizeHighWeights(
  weights: Partial<Record<StandardHighKey, number>>,
): Partial<Record<StandardHighKey, number>> {
  const total = Object.values(weights).reduce((sum, value) => sum + (value ?? 0), 0);
  if (total <= 0) return weights;

  return Object.fromEntries(
    Object.entries(weights).map(([key, value]) => [key, ((value ?? 0) / total) * 100]),
  ) as Partial<Record<StandardHighKey, number>>;
}

const SWSH_PARADIGM_TRIGGER: StandardSvSetRate = {
  mandatoryHighWeights: {
    SR_POKEMON: 33.333,
    SR_ALT: 14.286,
    SR_TRAINER: 23.81,
    HR_POKEMON: 9.524,
    HR_TRAINER: 9.524,
    UR: 9.524,
  },
  extraHighRate: 0.1,
  extraHighWeights: {
    SR_POKEMON: 33.333,
    SR_ALT: 14.286,
    SR_TRAINER: 23.81,
    HR_POKEMON: 9.524,
    HR_TRAINER: 9.524,
    UR: 9.524,
  },
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_LOST_ABYSS: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 35,
    SR_ALT: 15,
    SR_TRAINER: 25,
    HR_POKEMON: 10,
    HR_TRAINER: 10,
    UR: 10,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 35,
    SR_ALT: 15,
    SR_TRAINER: 25,
    HR_POKEMON: 10,
    HR_TRAINER: 10,
    UR: 10,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_TIME_SPACE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 45,
    SR_ALT: 12,
    SR_TRAINER: 25,
    HR_POKEMON: 9,
    HR_TRAINER: 9,
    UR: 10,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 45,
    SR_ALT: 12,
    SR_TRAINER: 25,
    HR_POKEMON: 9,
    HR_TRAINER: 9,
    UR: 10,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_CHARACTER_SUBSET: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 40,
    SR_TRAINER: 25,
    CSR: 10,
    HR_POKEMON: 10,
    HR_TRAINER: 10,
    UR: 10,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 40,
    SR_TRAINER: 25,
    CSR: 10,
    HR_POKEMON: 10,
    HR_TRAINER: 10,
    UR: 10,
  }),
  arCount: 0,
  chrCount: 3,
  kCount: 1,
  boxSize: 20,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_STAR_BIRTH: StandardSvSetRate = {
  mandatoryHighWeights: {
    SR_POKEMON: 36,
    SR_ALT: 14,
    SR_TRAINER: 24,
    HR_POKEMON: 10,
    HR_TRAINER: 8,
    UR: 8,
  },
  extraHighRate: 0.1,
  extraHighWeights: {
    SR_POKEMON: 36,
    SR_ALT: 14,
    SR_TRAINER: 24,
    HR_POKEMON: 10,
    HR_TRAINER: 8,
    UR: 8,
  },
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 10.93, RRR: 4.9 },
};

const SWSH_FUSION_ARTS: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_ALT: 3,
    SR_TRAINER: 4,
    HR_POKEMON: 5,
    HR_TRAINER: 4,
    UR: 5,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_ALT: 3,
    SR_TRAINER: 4,
    HR_POKEMON: 5,
    HR_TRAINER: 4,
    UR: 5,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 10.93, RRR: 4.9 },
};

const SWSH_SKY_STREAM: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 5,
    SR_ALT: 4,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 4,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 5,
    SR_ALT: 4,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 4,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 10.93, RRR: 4.9 },
};

const SWSH_POKEMON_GO: StandardSvSetRate = {
  mandatoryHighWeights: {
    SR_POKEMON: 40,
    SR_ALT: 8,
    SR_TRAINER: 30,
    HR_POKEMON: 10,
    HR_TRAINER: 10,
    UR: 10,
  },
  extraHighRate: 0.15,
  extraHighWeights: {
    SR_POKEMON: 36,
    SR_ALT: 7,
    SR_TRAINER: 27,
    HR_POKEMON: 9,
    HR_TRAINER: 9,
    UR: 9,
    GRA: 25,
  },
  kCount: 1,
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 10.93, RRR: 4.9 },
};

const SWSH_BATTLE_REGION: StandardSvSetRate = {
  mandatoryHighWeights: {
    SR_POKEMON: 40,
    CSR: 10,
    SR_TRAINER: 25,
    HR_POKEMON: 10,
    HR_TRAINER: 8,
    UR: 7,
  },
  extraHighRate: 0.1,
  extraHighWeights: {
    SR_POKEMON: 40,
    CSR: 10,
    SR_TRAINER: 25,
    HR_POKEMON: 10,
    HR_TRAINER: 8,
    UR: 7,
  },
  kCount: 1,
  chrCount: 3,
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: { R: 84.17, RR: 10.93, RRR: 4.9 },
};

const SWSH_EEVEE_HEROES: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 30,
    SR_ALT: 30,
    SR_TRAINER: 15,
    HR_POKEMON: 15,
    HR_TRAINER: 10,
    UR: 10,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 30,
    SR_ALT: 30,
    SR_TRAINER: 15,
    HR_POKEMON: 15,
    HR_TRAINER: 10,
    UR: 10,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_SILVER_LANCE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 3,
    SR_TRAINER: 4,
    HR_POKEMON: 4,
    HR_TRAINER: 4,
    UR: 4,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 3,
    SR_TRAINER: 4,
    HR_POKEMON: 4,
    HR_TRAINER: 4,
    UR: 4,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S4_VOLT_TACKLE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 3,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 3,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S3A_LEGENDARY_HEARTBEAT: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_TRAINER: 3,
    HR_POKEMON: 3,
    HR_TRAINER: 3,
    UR: 3,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_TRAINER: 3,
    HR_POKEMON: 3,
    HR_TRAINER: 3,
    UR: 3,
  }),
  aCount: 1,
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S3_EARLY_V_SERIES: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_TRAINER: 2,
    HR_POKEMON: 4,
    HR_TRAINER: 2,
    UR: 3,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 8,
    SR_TRAINER: 2,
    HR_POKEMON: 4,
    HR_TRAINER: 2,
    UR: 3,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S2A_EXPLOSIVE_WALKER: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_TRAINER: 2,
    HR_POKEMON: 3,
    HR_TRAINER: 2,
    UR: 3,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_TRAINER: 2,
    HR_POKEMON: 3,
    HR_TRAINER: 2,
    UR: 3,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S1_BASE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 56.25,
    SR_TRAINER: 18.75,
    HR_POKEMON: 8.333,
    HR_TRAINER: 8.333,
    UR: 8.334,
  }),
  extraHighRate: 0,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 56.25,
    SR_TRAINER: 18.75,
    HR_POKEMON: 8.333,
    HR_TRAINER: 8.333,
    UR: 8.334,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.5,
  rrrBaseCount: 1,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_S1A_VMAX_RISING: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 12,
    HR_TRAINER: 8,
    UR: 10,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 12,
    HR_TRAINER: 8,
    UR: 10,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SM_DREAM_LEAGUE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 40,
    SR_TRAINER: 30,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 40,
    SR_TRAINER: 30,
    HR_POKEMON: 20,
    UR: 10,
  }),
  chrCount: 3,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM_ALTER_GENESIS: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 53.846,
    SR_TRAINER: 16.154,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 53.846,
    SR_TRAINER: 16.154,
    HR_POKEMON: 20,
    UR: 10,
  }),
  trCount: 1,
  trExtraRate: 1 / 12,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const DETECTIVE_PIKACHU: StandardSvSetRate = {
  mandatoryHighRate: 0,
  mandatoryHighWeights: {},
  extraHighRate: 0,
  extraHighWeights: {},
  arCount: 0,
  boxSize: 20,
  rrBaseCount: 2,
  rrExtraRate: 0.5,
  fillerWeights: { C: 75, U: 25 },
};

// XY6 일본 발매 당시 7박스 개봉/공개 근사 → 한국 30팩으로 기대값 환산.
// 0.5 high / 20 packs × 30 = 0.75. SR9포켓몬+SR2서포트+UR2는 카드 수 균등 폴백이다.
const XY6_EMERALD_BREAK: StandardSvSetRate = {
  mandatoryHighRate: 0.75,
  mandatoryHighWeights: normalizeHighWeights({ SR_POKEMON: 9, SR_TRAINER: 2, UR: 2 }),
  extraHighRate: 0,
  extraHighWeights: {},
  arCount: 0,
  boxSize: 30,
  rrBaseCount: 4,
  rrExtraRate: 0.5,
  fillerWeights: SM_FILLER_WEIGHTS,
};

// JP multi-box evidence: data/manual/new-four-jp-bulk-opening-evidence-20261109.json.
// Borrow box counts directly, without multiplying hits by KR30 / JP20.
// Count distributions are moment-constrained approximations, not observed histograms.
export function getStandardHighMean(rate: StandardSvSetRate): number {
  return rate.highCountDistribution
    ? rate.highCountDistribution.reduce((sum, probability, count) => sum + probability * count, 0)
    : (rate.mandatoryHighRate ?? 1);
}

// On counts3/4/5, find weights proportional to prior[i] * ratio**i
// with the requested mean. A uniform prior is the maximum-entropy solution.
function fitLegacyRrCounts(mean: number, prior: readonly [number, number, number]): number[] {
  const offset = mean - 3;
  const quadratic = (2 - offset) * prior[2];
  const linear = (1 - offset) * prior[1];
  const constant = offset * prior[0];
  const ratio = 2 * constant / (linear + Math.sqrt(linear ** 2 + 4 * quadratic * constant));
  const weights = [prior[0], prior[1] * ratio, prior[2] * ratio ** 2];
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return [0, 0, 0, ...weights.map(weight => weight / total)];
}

// High mean85/87; independent presence-only20 boxes had18 nonempty boxes.
// Assuming at most two high cards gives p2=mean-p(any). Labels within each slot
// use SR39:UR46 independently; simultaneous labels are not measured.
const xy7Double = 85 / 87 - 18 / 20;
const XY7_BANDIT_RING: StandardSvSetRate = {
  extraHighRate: 0, extraHighWeights: {}, arCount: 0, boxSize: 30,
  fillerWeights: SM_FILLER_WEIGHTS,
  mandatoryHighWeights: normalizeHighWeights({ SR_POKEMON: 39, UR: 46 }),
  highCountDistribution: [2 / 20, 18 / 20 - xy7Double, xy7Double],
  rrBaseCount: 3, rrExtraRate: 146 / 48 - 3,
  // RR5 exists, but its final frequency is unknown; this is a moment fit.
  rrCountDistribution: fitLegacyRrCounts(146 / 48, [1, 1, 1]),
  holoPackCount: 15,
};

// RR3/4/5 histogram1/4/3 is a pooled JP eight-box record (both XY8 sets).
// Exponential tilt preserves its support and matches each set's larger RR mean.
// It does not invent a separate measured per-set histogram.
const xy8Rate = (sr: number, ur: number, boxes: number, rrMean: number): StandardSvSetRate => ({
  extraHighRate: 0, extraHighWeights: {}, arCount: 0, boxSize: 30,
  fillerWeights: SM_FILLER_WEIGHTS,
  mandatoryHighRate: (sr + ur) / boxes,
  // Four Pokemon SR + one trainer SR: uniform within SR remains a fallback.
  mandatoryHighWeights: normalizeHighWeights({ SR_POKEMON: sr * 4 / 5, SR_TRAINER: sr / 5, UR: ur }),
  rrBaseCount: 4, rrExtraRate: rrMean - 4,
  rrCountDistribution: fitLegacyRrCounts(rrMean, [1, 4, 3]),
  holoPackCount: 15,
});
const XY8_BLUE_SHOCK = xy8Rate(8, 4, 30, 47 / 11);
const XY8_RED_FLASH = xy8Rate(12, 4, 32, 90 / 21);

// XY9-XY11: one JP opener (perappu-johokyoku.blog.jp 968478/968576/968671) reported
// six own boxes, all with RR+SR exactly4 (SR present in3/6, replacing one RR),
// and stated "RR or higher fixed at4 per box; SR+ about one per two boxes".
// High rate0.5 is that opener's statement, matching3/6 observed. No UR seen;
// SR:UR label weights borrow the pooled JP XY8 count20:8. KR30 / JP20 packs:
// box counts are borrowed without scaling. Not a KR manufacturing guarantee.
const lateXyBreakRate = (srPokemon: number, srTrainer: number): StandardSvSetRate => {
  const srTotal = srPokemon + srTrainer;
  return {
    extraHighRate: 0, extraHighWeights: {}, arCount: 0, boxSize: 30,
    fillerWeights: SM_FILLER_WEIGHTS,
    mandatoryHighRate: 0.5,
    mandatoryHighWeights: normalizeHighWeights({
      SR_POKEMON: 20 * srPokemon / srTotal,
      ...(srTrainer ? { SR_TRAINER: 20 * srTrainer / srTotal } : {}),
      UR: 8,
    }),
    rrBaseCount: 3, rrExtraRate: 0.5,
    rrPlusHighTotal: 4,
    holoPackCount: 15,
  };
};
const XY9_RAGE_BROKEN_HEAVENS = lateXyBreakRate(8, 0);
const XY10_AWAKENING_PSYCHIC_KING = lateXyBreakRate(8, 1);
const XY11_EXPLOSIVE_FIGHTER = lateXyBreakRate(3, 1);
const XY11_CRUEL_TRAITOR = lateXyBreakRate(3, 1);

// Conditional category shapes from the16 individually listed milhouse XY8 boxes:
// RR4: (normal,mega,BREAK)=(2,1,1)x10,(1,2,1)x1,(1,1,2)x1;
// RR5: (2,1,2)x4. RR3 category(1,1,1) is a minimal-shape approximation:
// the pooled eight-box histogram does not identify those individual cards.
export function getXy8RrCategoryMeans(rate: StandardSvSetRate) {
  const p = rate.rrCountDistribution ?? [];
  return {
    normal: (p[3] ?? 0) + (p[4] ?? 0) * 11 / 6 + (p[5] ?? 0) * 2,
    mega: (p[3] ?? 0) + (p[4] ?? 0) * 13 / 12 + (p[5] ?? 0),
    breakCards: (p[3] ?? 0) + (p[4] ?? 0) * 13 / 12 + (p[5] ?? 0) * 2,
  };
}

export function getStandardRrMean(rate: StandardSvSetRate): number {
  if (rate.rrPlusHighTotal !== undefined) return rate.rrPlusHighTotal - getStandardHighMean(rate);
  return rate.rrCountDistribution
    ? rate.rrCountDistribution.reduce((sum, probability, count) => sum + probability * count, 0)
    : rate.rrBaseCount + rate.rrExtraRate;
}

export const POKEKYUN_SET_CODE = 'cp3-pokekyun-collection';
export const POKEKYUN_BOX_SIZE = 20;
// JP-only16 reviewed20-pack boxes, RR78. KR4 boxes are a separate cross-check.
// Small clustered public sample; not an official rate or universal RR4-6 guarantee.
export const POKEKYUN_BOX_RR_COUNTS = [5, 4, 6, 5, 5, 4, 6, 5, 5, 4, 5, 5, 5, 5, 4, 5] as const;
export const POKEKYUN_RR_PER_BOX = POKEKYUN_BOX_RR_COUNTS.reduce<number>((sum, count) => sum + count, 0) / POKEKYUN_BOX_RR_COUNTS.length;
export const POKEKYUN_RR_PER_PACK = POKEKYUN_RR_PER_BOX / POKEKYUN_BOX_SIZE;
export const POKEKYUN_RR_SCORE_WEIGHT = 1;
const POKEKYUN_STANDARD: StandardSvSetRate = {
  // Analytic mean only. Actual box counts (including six RR) use pokekyun.ts.
  mandatoryHighRate: 0, mandatoryHighWeights: {}, extraHighRate: 0, extraHighWeights: {},
  arCount: 0, boxSize: POKEKYUN_BOX_SIZE,
  rrBaseCount: 4, rrExtraRate: POKEKYUN_RR_PER_BOX - 4,
  fillerWeights: { C: 100 },
};

const SM_TAG_BOLT: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 30,
    SR_ALT: 25,
    SR_TRAINER: 15,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 30,
    SR_ALT: 25,
    SR_TRAINER: 15,
    HR_POKEMON: 20,
    UR: 10,
  }),
  trCount: 1,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM_DARK_ORDER: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 46.667,
    SR_TRAINER: 23.333,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 46.667,
    SR_TRAINER: 23.333,
    HR_POKEMON: 20,
    UR: 10,
  }),
  prCount: 1,
  arCount: 0,
  boxSize: 20,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM7A_PLASMA_SPARK: StandardSvSetRate = {
  ...SM_DARK_ORDER,
};

const SM7B_FAIRY_RISE: StandardSvSetRate = {
  ...SM_DARK_ORDER,
};

const SM6A_DRAGON_STORM: StandardSvSetRate = {
  ...SM_DARK_ORDER,
};

const SM5PLUS_ULTRA_FORCE: StandardSvSetRate = {
  ...SM_DARK_ORDER,
};

export const GX_BATTLE_BOOST_HIGH_WEIGHTS: Record<string, number> = {
  SR_POKEMON: 35,
  SR_TRAINER: 35,
  HR_POKEMON: 20,
  UR: 10,
};

const SM5_ULTRA_SUN_MOON: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights(GX_BATTLE_BOOST_HIGH_WEIGHTS),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights(GX_BATTLE_BOOST_HIGH_WEIGHTS),
  prCount: 1,
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

// 2026-09-08 review: JP published estimate SR/HR/UR = 70/20/10.
// https://altema.jp/pokemoncard/kakuseinoyusha
// https://pokecanews.com/archives/3758 (5 boxes per set: one high + three RR).
// First-print fallback: reprint zero-hit boxes exist, but their frequency is unknown.
// Checklist counts split the SR category only; they do NOT set rarity odds.
const SM4_AWAKENED_ULTRADIMENSIONAL: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 56, SR_TRAINER: 14, HR_POKEMON: 20, UR: 10 },
  extraHighRate: 0,
  extraHighWeights: {},
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 0,
  fillerWeights: { R: 90, RR: 10 },
};

// SM3H/SM3N use the same 30-pack, one SR-or-higher Japanese first-print
// configuration. Use the adjacent SM4 70/20/10 estimate (not reprint measurements).
// The SR pool has four Pokemon and two trainers. See docs/sm-pull-rate-review.md.
const SM3_RAINBOW_DARKNESS: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 70 * 4 / 6, SR_TRAINER: 70 * 2 / 6, HR_POKEMON: 20, UR: 10 },
  extraHighRate: 0,
  extraHighWeights: {},
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 0,
  fillerWeights: { R: 90, RR: 10 },
};

// Pre-SM3 boxes do NOT guarantee SR+. SR 1/2–1/3 boxes is approximated
// by 1/2.5; HR 1/5 and UR 1/10 are adjacent-set estimates, not measurements.
// SM2 uses this early model provisionally; no invented two-hit/god-pack rate.
function earlySmRate(pokemonSr: number, trainerSr: number, enhanced = false): StandardSvSetRate {
  return {
    mandatoryHighRate: 0.7,
    // Conditional weights sum to 100; the separate 70% slot rate gives
    // unconditional box probabilities SR 40%, HR 20%, UR 10%.
    mandatoryHighWeights: { SR_POKEMON: 100 * 4 / 7 * pokemonSr / (pokemonSr + trainerSr), SR_TRAINER: 100 * 4 / 7 * trainerSr / (pokemonSr + trainerSr), HR_POKEMON: 100 * 2 / 7, UR: 100 / 7 },
    extraHighRate: 0,
    extraHighWeights: {},
    arCount: 0,
    ...(enhanced ? { boxSize: 20 } : {}),
    rrBaseCount: 3,
    rrExtraRate: enhanced ? 0 : 0.5,
    fillerWeights: { R: 100 },
  };
}
const SM1PLUS_EARLY: StandardSvSetRate = {
  ...earlySmRate(7, 0, true),
  mandatoryHighRate: 1 / 4.5 + 1 / 6 + 1 / 10,
  mandatoryHighWeights: { SR_POKEMON: 100 * (1 / 4.5) / (1 / 4.5 + 1 / 6 + 1 / 10), HR_POKEMON: 100 * (1 / 6) / (1 / 4.5 + 1 / 6 + 1 / 10), UR: 100 * (1 / 10) / (1 / 4.5 + 1 / 6 + 1 / 10) },
  rrExtraRate: 0.5,
};

// Japanese community estimate: one SR-or-higher per 10-pack box. All 17
// secret cards are weighted by checklist count (15 SR, 2 UR).
export const BEST_OF_XY_HIGH_WEIGHTS: Record<string, number> = { SR: 15, UR: 2 };

// Contemporary JP opening summaries: two Shining cards, 2-3 RR, and one
// SR+ per 1-2 boxes. Use the reciprocal interval midpoint (1/1.5), with uniform selection among
// the ten secret cards (4 Pokemon SR, 1 Trainer SR, 4 HR, 1 unmarked secret).
// RR 2/3 split is an explicit 50/50 range approximation, not a measured frequency.
// Secret-card equality remains a low-confidence assumption; HR expectation 0.267/box
// is within the contemporary estimate of one HR per 3-5 boxes.
const SM3PLUS_SHINING_LEGENDS: StandardSvSetRate = {
  mandatoryHighRate: 0,
  mandatoryHighWeights: {},
  extraHighRate: 2 / 3,
  extraHighWeights: { SR_POKEMON: 40, SR_TRAINER: 10, HR_POKEMON: 40, H_SECRET: 10 },
  hCount: 2,
  arCount: 0,
  boxSize: 20,
  rrBaseCount: 2,
  rrExtraRate: 0.5,
  fillerWeights: { R: 90, RR: 10 },
};

const SM8_BURST_IMPACT: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 43.75,
    SR_TRAINER: 26.25,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 43.75,
    SR_TRAINER: 26.25,
    HR_POKEMON: 20,
    UR: 10,
  }),
  prCount: 1,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM6_FORBIDDEN_LIGHT: StandardSvSetRate = {
  ...SM8_BURST_IMPACT,
  rrBaseCount: 4,
  rrExtraRate: 1 / 3,
};

const SM7_SKY_CHARISMA: StandardSvSetRate = {
  ...SM8_BURST_IMPACT,
};

const SM6B_CHAMPION_ROAD: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 38.182,
    SR_TRAINER: 31.818,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 38.182,
    SR_TRAINER: 31.818,
    HR_POKEMON: 20,
    UR: 10,
  }),
  arCount: 0,
  boxSize: 20,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM4PLUS_GX_BATTLE_BOOST_REMASTER: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights(GX_BATTLE_BOOST_HIGH_WEIGHTS),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights(GX_BATTLE_BOOST_HIGH_WEIGHTS),
  arCount: 0,
  boxSize: 20,
  rrBaseCount: 18,
  rrExtraRate: 0,
  fillerWeights: { R: 100 },
};

const SM10_TR_SERIES: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 20,
    UR: 10,
  }),
  trCount: 1,
  trExtraRate: 1 / 12,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM11_MIRACLE_TWIN: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 52.5,
    SR_TRAINER: 17.5,
    HR_POKEMON: 20,
    UR: 10,
  }),
  trCount: 1,
  trExtraRate: 1 / 12,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SM11A_REMIX_BOUT: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 70 * 7 / 9,
    SR_TRAINER: 70 * 2 / 9,
    HR_POKEMON: 20,
    UR: 10,
  }),
  extraHighRate: 1 / 12,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 70 * 7 / 9,
    SR_TRAINER: 70 * 2 / 9,
    HR_POKEMON: 20,
    UR: 10,
  }),
  trCount: 1,
  trExtraRate: 1 / 12,
  arCount: 0,
  rrBaseCount: 3,
  rrExtraRate: 1 / 3,
  fillerWeights: SM_FILLER_WEIGHTS,
};

const SWSH_SINGLE_RAPID_STRIKE: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 2,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 3,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 2,
    SR_TRAINER: 3,
    HR_POKEMON: 4,
    HR_TRAINER: 3,
    UR: 3,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

const SWSH_MATCHLESS_FIGHTERS: StandardSvSetRate = {
  mandatoryHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 4,
    SR_TRAINER: 4,
    HR_POKEMON: 4,
    HR_TRAINER: 4,
    UR: 4,
  }),
  extraHighRate: 0.1,
  extraHighWeights: normalizeHighWeights({
    SR_POKEMON: 6,
    SR_ALT: 4,
    SR_TRAINER: 4,
    HR_POKEMON: 4,
    HR_TRAINER: 4,
    UR: 4,
  }),
  arCount: 0,
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  rrrBaseCount: 2,
  rrrExtraRate: 0.1,
  fillerWeights: SWSH_FILLER_WEIGHTS,
};

export const ANNIVERSARY_25_SET_CODE = 's8a-25th-anniversary';
export const ANNIVERSARY_25_BOX_SIZE = 16;
export const ANNIVERSARY_25_BASE_RARITY = '25TH';
export const ANNIVERSARY_25_PROMO_RARITY = 'S8AP';
export const ANNIVERSARY_25_PROMO_INTERVAL = 4;
// 일본판 28박스의 V-UNION 19세트. 박스별 전체 분포는 미확인이다.
// RRR 2사건 및 V-UNION 최대 1세트는 기록에 맞춘 근사이며 공식 보장이 아니다.
export const ANNIVERSARY_25_UNION_BOX_RATE = 19 / 28;
// 한 카톤 SR18/UR5/RR77 집계의 주변 평균을 재현한다. 전체 모집단 확률은 미확인.
export const ANNIVERSARY_25_UR_BOX_RATE = 5 / 20;
export const ANNIVERSARY_25_SR_PER_BOX = 18 / 20;
// SR, UR, SR+UR, SR+SR 네 구성에서 위 두 평균을 만족하는 최대 엔트로피 해.
// 관측된 박스별 빈도가 아닌 공동 분포의 통계적 근사다. docs/s8a-25th-anniversary-review.md.
export const ANNIVERSARY_25_HIGH_PATTERNS = [
  { events: ['SR'], weight: 51 / 80 },
  { events: ['UR'], weight: 17 / 80 },
  { events: ['SR', 'UR'], weight: 3 / 80 },
  { events: ['SR', 'SR'], weight: 9 / 80 },
] as const;
export const ANNIVERSARY_25_RR_PER_BOX = 77 / 20;
export const ANNIVERSARY_25_PACK_EVENT_WEIGHTS: Record<string, number> = {
  '25TH': 1 - (ANNIVERSARY_25_RR_PER_BOX + 2 + ANNIVERSARY_25_SR_PER_BOX + ANNIVERSARY_25_UR_BOX_RATE) / ANNIVERSARY_25_BOX_SIZE,
  RR: ANNIVERSARY_25_RR_PER_BOX / ANNIVERSARY_25_BOX_SIZE,
  RRR: (2 - ANNIVERSARY_25_UNION_BOX_RATE) / ANNIVERSARY_25_BOX_SIZE,
  V_UNION: ANNIVERSARY_25_UNION_BOX_RATE / ANNIVERSARY_25_BOX_SIZE,
  SR: ANNIVERSARY_25_SR_PER_BOX / ANNIVERSARY_25_BOX_SIZE,
  UR: ANNIVERSARY_25_UR_BOX_RATE / ANNIVERSARY_25_BOX_SIZE,
};
export const ANNIVERSARY_25_LUCK_SCORE_WEIGHTS: Record<string, number> = {
  S8AP: 1,
  '25TH': 0,
  RR: 0.2,
  RRR: 1,
  SR: 0,
  UR: 3,
};

const SV_TRIPLET_BEAT: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 42, SR_TRAINER: 28, SAR: 20, UR: 10 },
  extraHighRate: 0.05,
  extraHighWeights: { SR_POKEMON: 60, SR_TRAINER: 40 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 84.68, RR: 15.32 },
};

const SV_151: StandardSvSetRate = {
  mandatoryHighWeights: { SR_POKEMON: 52.5, SR_TRAINER: 17.5, SAR: 20, UR: 10 },
  extraHighRate: 0.1,
  extraHighWeights: { SR_POKEMON: 75, SR_TRAINER: 25 },
  rrBaseCount: 4,
  rrExtraRate: 0.1,
  fillerWeights: { R: 78.73, RR: 21.27 },
};

export const STANDARD_SV_SET_RATES: Record<string, StandardSvSetRate> = {
  'sv1s-scarlet-ex': SV_SCARLET_EX,
  'sv1v-violet-ex': SV_SR_45_30,
  'sv1a-triplet': SV_TRIPLET_BEAT,
  'sv2p-snow-hazard': SV_SNOW_CLAY,
  'sv2d-clay-burst': SV_SNOW_CLAY,
  'sv2a-151': SV_151,
  'sv3-black-flame-ruler': SV_SR_50_25,
  'sv3a-raging-surf': SV_SR_45_30,
  'sv4k-ancient-roar': SV_SR_55_25,
  'sv4m-future-flash': SV_SR_55_25,
  'sv5k-wild-force': SV_SR_55_25,
  'sv5m-cyber-judge': SV_SR_55_25,
  'sv5a-crimson-haze': SV_SR_50_30,
  'sv6-mask': SV_SR_55_25,
  'sv6a-night-wanderer': SV_SR_50_30,
  'sv7-stellar-miracle': SV_SR_50_30,
  'sv7a-paradise-dragona': SV_SR_50_30,
  'sv8-super-electric': SV_SR_55_25,
  'sv9-battle-partners': {
    ...SV_SR_55_25,
    extraHighWeights: { SR_POKEMON: 68.75, SR_TRAINER: 31.25 },
  },
  'sv9a-blazing-arena': SV_SR_55_25,
  'sv10-glory': SV_SR_50_30,
  's12-paradigm-trigger': SWSH_PARADIGM_TRIGGER,
  's11a-incandescent-arcana': SWSH_CHARACTER_SUBSET,
  's11-lost-abyss': SWSH_LOST_ABYSS,
  's10b-pokemon-go': SWSH_POKEMON_GO,
  's10a-dark-phantasma': SWSH_CHARACTER_SUBSET,
  's10d-time-gazer': SWSH_TIME_SPACE,
  's10p-space-juggler': SWSH_TIME_SPACE,
  's9a-battle-region': SWSH_BATTLE_REGION,
  's9-star-birth': SWSH_STAR_BIRTH,
  's8-fusion-arts': SWSH_FUSION_ARTS,
  's7r-sky-stream': SWSH_SKY_STREAM,
  // Same-day sister set with the same 12 SR / 7 HR / 4 UR / 3 SA structure.
  's7d-skyscraping-perfect': SWSH_SKY_STREAM,
  's6a-eevee-heroes': SWSH_EEVEE_HEROES,
  's6h-silver-lance': SWSH_SILVER_LANCE,
  's6k-jet-black-spirit': SWSH_SILVER_LANCE,
  's5a-matchless-fighters': SWSH_MATCHLESS_FIGHTERS,
  's5i-single-strike-master': SWSH_SINGLE_RAPID_STRIKE,
  's5r-rapid-strike-master': SWSH_SINGLE_RAPID_STRIKE,
  's4-amazing-volt-tackle': SWSH_S4_VOLT_TACKLE,
  's3a-legendary-heartbeat': SWSH_S3A_LEGENDARY_HEARTBEAT,
  's3-infinity-zone': SWSH_S3_EARLY_V_SERIES,
  's2a-explosive-walker': SWSH_S2A_EXPLOSIVE_WALKER,
  's2-rebellion-crash': SWSH_S3_EARLY_V_SERIES,
  's1a-vmax-rising': SWSH_S1A_VMAX_RISING,
  's1w-sword': SWSH_S1_BASE,
  's1h-shield': SWSH_S1_BASE,
  'sm12-alter-genesis': SM_ALTER_GENESIS,
  'sm11b-dream-league': SM_DREAM_LEAGUE,
  'sm11a-remix-bout': SM11A_REMIX_BOUT,
  'sm11-miracle-twin': SM11_MIRACLE_TWIN,
  'smp2-detective-pikachu': DETECTIVE_PIKACHU,
  'xy6-emerald-break': XY6_EMERALD_BREAK,
  'xy7-bandit-ring': XY7_BANDIT_RING,
  'xy8-blue-shock': XY8_BLUE_SHOCK,
  'xy8-red-flash': XY8_RED_FLASH,
  'xy9-rage-broken-heavens': XY9_RAGE_BROKEN_HEAVENS,
  'xy10-awakening-psychic-king': XY10_AWAKENING_PSYCHIC_KING,
  'xy11-explosive-fighter': XY11_EXPLOSIVE_FIGHTER,
  'xy11-cruel-traitor': XY11_CRUEL_TRAITOR,
  'cp3-pokekyun-collection': POKEKYUN_STANDARD,
  'sm5s-ultra-sun': SM5_ULTRA_SUN_MOON,
  'sm3plus-shining-legends': SM3PLUS_SHINING_LEGENDS,
  'sm3h-rainbow-in-darkness': SM3_RAINBOW_DARKNESS,
  'sm3n-darkness-devours-light': SM3_RAINBOW_DARKNESS,
  'sm2plus-new-trials': earlySmRate(6, 2, true),
  'sm2k-alolan-sunlight': earlySmRate(4, 1),
  'sm2l-alolan-moonlight': earlySmRate(4, 1),
  'sm1plus-sun-moon': SM1PLUS_EARLY,
  'sm1s-sun-collection': earlySmRate(4, 2),
  'sm1m-moon-collection': earlySmRate(4, 2),
  'sm4s-awakened-heroes': SM4_AWAKENED_ULTRADIMENSIONAL,
  'sm4a-ultradimensional-beasts': SM4_AWAKENED_ULTRADIMENSIONAL,
  'sm5m-ultra-moon': SM5_ULTRA_SUN_MOON,
  'sm5plus-ultra-force': SM5PLUS_ULTRA_FORCE,
  'sm6-forbidden-light': SM6_FORBIDDEN_LIGHT,
  'sm6a-dragon-storm': SM6A_DRAGON_STORM,
  'sm6b-champion-road': SM6B_CHAMPION_ROAD,
  'sm7-sky-charisma': SM7_SKY_CHARISMA,
  'sm7a-plasma-spark': SM7A_PLASMA_SPARK,
  'sm7b-fairy-rise': SM7B_FAIRY_RISE,
  'sm4plus-gx-battle-boost-remaster': SM4PLUS_GX_BATTLE_BOOST_REMASTER,
  'sm8-burst-impact': SM8_BURST_IMPACT,
  'sm9-tag-bolt': SM_TAG_BOLT,
  'sm8a-dark-order': SM_DARK_ORDER,
  'sm9b-full-metal-wall': SM10_TR_SERIES,
  'sm9a-night-unison': SM10_TR_SERIES,
  'sm10b-sky-legend': SM10_TR_SERIES,
  'sm10a-gg-end': SM10_TR_SERIES,
  'sm10-double-blaze': SM10_TR_SERIES,
};

export const SV11_RR_COUNT = 4;
export const SV11_AR_COUNT = 4;
export const SV11_EXTRA_SR_RATE = 0.2;
export const SV11_OPTIONAL_TOP_WEIGHTS: Record<string, number> = {
  NONE: 70,
  SAR: 25,
  BWR: 5,
};

export const MEGA_EXTRA_SR_RATE = 0.1;
export const MEGA_RR_BASE_COUNT = 4;
export const MEGA_RR_EXTRA_RATE = 0.1;
export const MEGA_AR_COUNT = 3;

const MEGA_RR_EXTRA_RATES: Record<string, number> = {
  'm6-storm-emerald': 0,
  // 일본 120박스 집계의 RR 480장=박스당 정확히 4장
  'm7-wave-seeker': 0,
};

export function getMegaRrExtraRate(setCode?: string): number {
  if (!setCode) return MEGA_RR_EXTRA_RATE;
  return MEGA_RR_EXTRA_RATES[setCode] ?? MEGA_RR_EXTRA_RATE;
}

export const MEGA_MAIN_SR_NUMBER_RANGES: Record<string, Array<[number, number]>> = {
  'm4-ninja-spinner': [[96, 103], [108, 111]],
  'm5-abyss-eye': [[94, 101], [108, 111]],
  'm6-storm-emerald': [[89, 96], [100, 103]],
  // 포켓몬 SR 91~98 + 서포트 SR 101~103. 99·100·104~107은 비서포트 트레이너즈/에너지 SR 고정 슬롯.
  'm7-wave-seeker': [[91, 98], [101, 103]],
  'm-nihil-zero': [[93, 100], [105, 108]],
  'm-inferno-x': [[93, 100], [105, 107]],
  'm-mega-brave': [[76, 80], [85, 86]],
  'm-mega-symphonia': [[76, 80], [84, 85]],
  'm-dream-ex': [[219, 221]],
};

export const ALT_SR_NUMBER_RANGES: Record<string, Array<[number, number]>> = {
  'sm9-tag-bolt': [[97, 97], [99, 99], [101, 101], [103, 103], [105, 105]],
  's12-paradigm-trigger': [[107, 110]],
  's11-lost-abyss': [[104, 104], [106, 106], [109, 109], [111, 111]],
  's10b-pokemon-go': [[74, 76]],
  's10d-time-gazer': [[69, 69], [73, 73], [75, 75]],
  's10p-space-juggler': [[69, 69], [71, 71], [75, 75]],
  's9-star-birth': [[103, 103], [105, 105], [109, 109], [112, 112]],
  's8-fusion-arts': [[106, 106], [109, 109], [111, 111]],
  's7r-sky-stream': [[72, 72], [74, 74], [76, 76]],
  's7d-skyscraping-perfect': [[70, 70], [74, 74], [76, 76]],
  's6a-eevee-heroes': [[71, 71], [73, 73], [75, 75], [77, 77], [79, 79], [81, 81], [83, 83], [85, 85]],
  's6k-jet-black-spirit': [[74, 74], [76, 76], [79, 79]],
  's6h-silver-lance': [[73, 73], [75, 75], [79, 79]],
  's5a-matchless-fighters': [[74, 74], [76, 76], [78, 78], [80, 80]],
  's5r-rapid-strike-master': [[74, 74], [77, 77]],
  's5i-single-strike-master': [[75, 75], [77, 77]],
};

export const TERASTAL_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 60,
  SR: 22,
  SAR: 11,
  UR: 7,
};

export const SHINY_TREASURE_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 40,
  SR: 30,
  SAR: 10,
  UR: 10,
  AR: 10,
};

export const SHINY_STAR_V_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 50,
  SR: 40,
  UR: 10,
};

export const GX_ULTRA_SHINY_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 50,
  SR: 35,
  UR: 15,
};

// Contemporary opening summaries only establish a 1-2 PR range, so use its midpoint.
export const GX_ULTRA_SHINY_SECOND_PR_RATE = 0.5;

export const VSTAR_UNIVERSE_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 50,
  SAR: 20,
  SR: 20,
  UR: 10,
};

export const VMAX_CLIMAX_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 40,
  SR: 50,
  GRA: 10,
};

export const VMAX_CLIMAX_SR_GOD_PACK_RATE = 0.015;
export const VMAX_CLIMAX_CHR_CSR_GOD_PACK_RATE = 0.01;

export const TAG_ALL_STARS_MAIN_SLOT_WEIGHTS: Record<string, number> = {
  SR: 70,
  HR: 20,
  UR: 10,
};

export const TAG_ALL_STARS_GOD_PACK_PACK_RATE = 1 / 250;
export const TAG_ALL_STARS_GOD_PACK_RATE = 1 - (1 - TAG_ALL_STARS_GOD_PACK_PACK_RATE) ** 10;

export const VSTAR_UNIVERSE_AR_GOD_PACK_RATE = 0.015;
export const VSTAR_UNIVERSE_SAR_GOD_PACK_RATE = 0.0225;

export const MEGA_DREAM_EXTRA_SLOT_WEIGHTS: Record<string, number> = {
  NONE: 48.25,
  SR: 10,
  SAR: 40,
  UR: 1.75,
};

// PokéGet 1,000BOX(10,000 packs) opening aggregate: 14 AR1+MA5+SAR4 packs.
// Keep the observed box frequency and the exposed-pack frequency separate.
// Japanese observed estimate; official Japanese/Korean pull rates are unpublished.
export const MEGA_DREAM_GOD_PACK_PACK_RATE = 14 / 10_000;
export const MEGA_DREAM_GOD_PACK_RATE = 14 / 1_000;


/**
 * 스타트 덱 100 (MEGA 배틀 컬렉션, 소드&실드). 봉입률 모델이 아니라 "100여 개 덱 중
 * 1개 무작위" 제품이라 별도 starter 경로로 처리한다. MEGA판 코드는 'm'으로 시작하지만
 * MEGA 확장팩 모델이 아니다.
 */
export const STARTER_SET_CODES = new Set(['m-start-deck-100', 'si-start-deck-100']);

/** 특수 덱(101번, 대표 SAR 3장) 등장 확률(잠정 추정치 -- 실데이터 확보 시 갱신). */
export const STARTER_SPECIAL_DECK_RATE = 0.01;
/** 골드 001번 변형 덱(#766 MUR) 등장 확률(잠정 추정치 -- 실데이터 확보 시 갱신). */
export const STARTER_GOLD_DECK_RATE = 0.01;
/**
 * 일반 100개 덱은 같은 확률로 뽑힌다(대표카드 = RR 80 + AR 14 + SR 4 + SAR 2).
 * 특수 101번 덱: SAR 3장 / 골드 001번 변형: #766 MUR 1장. (둘 다 1% 잠정 추정)
 *
 * 운(가치 기반) 모델 기준선은 '평범한 AR/SR 뽑기'로 잡는다. SAR/특수/골드는 잭팟이라
 * 기대치에 넣지 않아야 평범한 뽑기가 mid 등급으로 나오고 잭팟이 서프라이즈가 된다.
 */
export const STARTER_NORMAL_POOL_SIZE = 100;
export const STARTER_NORMAL_RR_COUNT = 80;
export const STARTER_NORMAL_AR_COUNT = 14;
export const STARTER_NORMAL_SR_COUNT = 4;
export const STARTER_NORMAL_SAR_COUNT = 2;
export const STARTER_STANDARD_DECK_RATE = 1 - STARTER_SPECIAL_DECK_RATE - STARTER_GOLD_DECK_RATE;
export const STARTER_SPECIAL_SAR_COUNT = 3;
export const STARTER_AR_RATE = STARTER_STANDARD_DECK_RATE * (STARTER_NORMAL_AR_COUNT / STARTER_NORMAL_POOL_SIZE);
export const STARTER_SR_RATE = STARTER_STANDARD_DECK_RATE * (STARTER_NORMAL_SR_COUNT / STARTER_NORMAL_POOL_SIZE);
export const STARTER_STANDARD_SAR_RATE = STARTER_STANDARD_DECK_RATE * (STARTER_NORMAL_SAR_COUNT / STARTER_NORMAL_POOL_SIZE);
export const STARTER_UR_RATE = STARTER_GOLD_DECK_RATE;
export const STARTER_SAR_RATE = STARTER_STANDARD_SAR_RATE + STARTER_SPECIAL_DECK_RATE * STARTER_SPECIAL_SAR_COUNT;

export function isStarterSet(setCode?: string): boolean {
  return Boolean(setCode && STARTER_SET_CODES.has(setCode));
}

/** MEGA 스타트 덱(UR을 MUR로 취급). 소드&실드판 UR은 일반 UR이다. */
export function isMegaStarterSet(setCode?: string): boolean {
  return isStarterSet(setCode) && Boolean(setCode?.startsWith('m-'));
}

export interface StarterRates {
  /** 일반 덱 대표 AR 기대 장수(뽑기 1회당). */
  ar: number;
  sr: number;
  /** 일반 덱 대표 SAR(특수 덱 제외). */
  standardSar: number;
  /** UR/MUR 기대 장수(일반·특수·골드 덱 합). */
  top: number;
}

const MEGA_STARTER_RATES: StarterRates = {
  ar: STARTER_AR_RATE,
  sr: STARTER_SR_RATE,
  standardSar: STARTER_STANDARD_SAR_RATE,
  top: STARTER_UR_RATE,
};

/**
 * 세트의 start_deck 대표카드 구성에서 운 계산용 비율을 만든다.
 * 대표카드 정보가 없으면 MEGA판 상수(기존 값)를 쓴다.
 */
export function getStarterRates(
  set?: { cards?: Array<{ card_num: string; rarity: string | null }>; start_deck?: StartDeckMeta } | null,
): StarterRates {
  const meta = set?.start_deck;
  if (!meta || !set?.cards?.length || meta.rep_card_nums.length === 0) return MEGA_STARTER_RATES;
  const rarityByNum = new Map(set.cards.map((card) => [card.card_num, card.rarity]));
  const count = (nums: string[] | undefined, rarities: string[]) =>
    (nums ?? []).filter((num) => rarities.includes(rarityByNum.get(num) ?? '')).length;
  const specialRate = meta.special_deck_rate ?? 0;
  const goldRate = (meta.gold_rep_card_nums?.length ?? 0) > 0 ? (meta.gold_deck_rate ?? 0) : 0;
  const standardRate = 1 - specialRate - goldRate;
  const normalShare = (rarities: string[]) => standardRate * (count(meta.rep_card_nums, rarities) / meta.rep_card_nums.length);
  return {
    ar: normalShare(['AR']),
    sr: normalShare(['SR']),
    standardSar: normalShare(['SAR']),
    top: normalShare(['UR', 'MUR'])
      + specialRate * count(meta.special_rep_card_nums, ['UR', 'MUR'])
      + goldRate * count(meta.gold_rep_card_nums, ['UR', 'MUR']),
  };
}

export function isMegaExpansionSet(setCode?: string): boolean {
  return Boolean(setCode?.startsWith('m')) && !isStarterSet(setCode);
}

export function isSv11SpecialSet(setCode?: string): boolean {
  return setCode === 'sv11a-white-flare' || setCode === 'sv11b-black-bolt';
}

export function hasAceSpecSlot(setCode?: string): boolean {
  return Boolean(setCode && ACE_SPEC_SET_CODES.has(setCode));
}

export function isAnniversary25Set(setCode?: string): boolean {
  return setCode === ANNIVERSARY_25_SET_CODE;
}

export function getStandardSvSetRate(setCode?: string): StandardSvSetRate | undefined {
  return setCode ? STANDARD_SV_SET_RATES[setCode] : undefined;
}
