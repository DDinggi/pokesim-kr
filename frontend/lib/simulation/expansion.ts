import type { Card, PackResult } from '../types';
import type { RNG } from './random';
import { shuffle } from './random';
import {
  ANNIVERSARY_25_BASE_RARITY,
  ANNIVERSARY_25_BOX_SIZE,
  ANNIVERSARY_25_HIGH_PATTERNS,
  ANNIVERSARY_25_UNION_BOX_RATE,
  ANNIVERSARY_25_PACK_EVENT_WEIGHTS,
  ANNIVERSARY_25_PROMO_INTERVAL,
  ANNIVERSARY_25_PROMO_RARITY,
  CELEBRATION_30_BOX_COUNTS,
  CELEBRATION_30_PACK_PATTERNS,
  CELEBRATION_30_BASE_HIT_PACKS,
  CELEBRATION_30_BASE_HIGH_WEIGHTS,
  CELEBRATION_30_NON_RGB_HIGH_WEIGHTS,
  CELEBRATION_30_RGB_BOX_RATE,
  CELEBRATION_30_HIGH_SLOT_COUNT,
  CELEBRATION_30_SET_CODE,
  CELEBRATION_30_TWO_HIT_BOX_RATE,
  EXPANSION_MONSTER_WEIGHTS,
  EXPANSION_MONSTER_WEIGHTS_DEFAULT,
  ALT_SR_NUMBER_RANGES,
  MEGA_EXTRA_SR_RATE,
  MEGA_MAIN_SR_NUMBER_RANGES,
  MEGA_RR_BASE_COUNT,
  SV11_AR_COUNT,
  SV11_EXTRA_SR_RATE,
  SV11_OPTIONAL_TOP_WEIGHTS,
  SV11_RR_COUNT,
  getMegaRrExtraRate,
  getStandardSvSetRate,
  getStandardHighMean,
  getStandardRrMean,
  getXy8RrCategoryMeans,
  hasAceSpecSlot,
  isAnniversary25Set,
  isMegaExpansionSet,
  isSv11SpecialSet,
} from './model';
import { buildExpansionPack } from './pack-builders';
import {
  getRarityPools,
  pickWeightedHitPool,
  pickWeightedPool,
} from './pools';
import type { RarityPools } from './pools';
import type { BuildContext, StandardHighKey, StandardSvSetRate } from './types';
import { pickUniqueCard, UNIQUE_BOX_HIT_RARITIES } from './unique';
import { simulatePokekyunBox } from './pokekyun';
import { POKEKYUN_SET_CODE } from './model';

export function simulateExpansionBox(
  _allCards: Card[],
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  setCode?: string,
  packSize = 5,
): PackResult[] {
  if (setCode === POKEKYUN_SET_CODE) return simulatePokekyunBox(ctx, rng, boxSize, packSize);
  if (setCode === CELEBRATION_30_SET_CODE) {
    return simulate30thCelebrationBox(boxSize, ctx, rng, packSize);
  }

  if (isAnniversary25Set(setCode)) {
    const events: string[] = [];
    if (boxSize === ANNIVERSARY_25_BOX_SIZE) {
      const high = pickCelebrationPattern(ANNIVERSARY_25_HIGH_PATTERNS, rng);
      events.push(...high.events);
      // 추가 고레어가 RR 한 자리를 사용하는 근사: 카톤 RR77/20의 평균도 보존한다.
      events.push(...Array<string>(5 - high.events.length).fill('RR'));
      const union = rng() < ANNIVERSARY_25_UNION_BOX_RATE;
      events.push(union ? 'V_UNION' : 'RRR', 'RRR');
      events.push(...Array<string>(boxSize - events.length).fill(ANNIVERSARY_25_BASE_RARITY));
    } else {
      // 비표준 팩 수에는 16팩 박스 구성을 잘라 적용하지 않는다.
      events.push(...Array.from({ length: boxSize }, () => ctx.weightedPick(ANNIVERSARY_25_PACK_EVENT_WEIGHTS)));
    }
    const usedVmax = new Set<string>();
    const packs = shuffle(events, rng).map((event) => buildAnniversary25Pack(ctx, rng, packSize, event, usedVmax));
    const promoPool = ctx.byRarity[ANNIVERSARY_25_PROMO_RARITY] ?? [];
    for (let index = 0; index < Math.floor(boxSize / ANNIVERSARY_25_PROMO_INTERVAL); index++) {
      if (!promoPool.length) throw new Error('25주년 프로모 카드 풀이 비어 있습니다.');
      packs.push({ cards: [ctx.pick(promoPool)], is_bonus: true, source_set_name_ko: '25주년 프로모팩' });
    }
    return packs;
  }

  const slots = resolveUniqueExpansionSlots(ctx, buildExpansionBoxHitSlots(boxSize, ctx, rng, setCode));
  return shuffle(slots, rng).map((pool) => (
    setCode === 'smp2-detective-pikachu'
      ? buildDetectivePikachuPack(ctx, pool, packSize)
      : isEarlySmEnhancedSet(setCode)
        ? buildEarlySmEnhancedPack(ctx, pool, packSize)
      : setCode === 'sm5plus-ultra-force'
        ? buildUltraForcePack(ctx, pool, packSize)
        : setCode === 'sm6a-dragon-storm'
          ? buildDragonStormPack(ctx, pool, packSize)
          : setCode === 'sm9a-night-unison' || setCode === 'sm8a-dark-order'
            ? buildNightUnisonPack(ctx, pool, packSize)
            : setCode === 'sm3plus-shining-legends'
              ? buildShiningLegendsPack(ctx, pool, packSize)
              : buildExpansionPack(ctx, pool, packSize)
  ));
}

function pickCelebrationPattern<T extends { weight: number }>(patterns: readonly T[], rng: RNG): T {
  let roll = rng() * patterns.reduce((sum, pattern) => sum + pattern.weight, 0);
  return patterns.find((pattern) => (roll -= pattern.weight) < 0) ?? patterns[patterns.length - 1];
}

function celebration30Pools(ctx: BuildContext) {
  const base = ctx.byRarity.__null__ ?? [];
  return {
    pikachu: base.filter((card) => card.number != null && card.number >= 17 && card.number <= 46),
    energy: base.filter((card) => card.card_type === '에너지'),
    filler: base.filter((card) => (
      card.card_type !== '에너지'
      && !(card.number != null && card.number >= 17 && card.number <= 46)
    )),
  };
}

function build30thCelebrationPack(
  ctx: BuildContext,
  rng: RNG,
  hitPools: Card[][],
  packSize: number,
  usedCardNums?: Set<string>,
): PackResult {
  const { pikachu, energy, filler } = celebration30Pools(ctx);
  const cards: Card[] = [];
  if (pikachu.length) cards.push(ctx.pick(pikachu));
  if (energy.length) cards.push(ctx.pick(energy));
  for (const pool of hitPools.slice(0, Math.max(0, packSize - cards.length))) {
    const rarity = pool[0]?.rarity ?? '';
    const shouldAvoidBoxDuplicates = usedCardNums && ['AR', 'REPRINT', 'SAR', 'FUR', 'RGB'].includes(rarity);
    const card = shouldAvoidBoxDuplicates
      ? pickUniqueCard(ctx, pool, usedCardNums)
      : (pool.length ? ctx.pick(pool) : null);
    if (card) cards.push(card);
  }
  while (cards.length < packSize && filler.length) cards.push(ctx.pick(filler));
  return { cards: shuffle(cards, rng) };
}

export function simulate30thCelebrationBox(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  packSize = 6,
): PackResult[] {
  const hitPools: Card[][] = [];
  const add = (rarity: string, count: number) => {
    const pool = ctx.byRarity[rarity] ?? [];
    for (let index = 0; index < count; index++) hitPools.push(pool);
  };
  const [rr, ar, reprint] = CELEBRATION_30_BOX_COUNTS[Math.floor(rng() * CELEBRATION_30_BOX_COUNTS.length)];
  add('RR', rr);
  add('AR', ar);
  add('REPRINT', reprint);
  const baseHighRarity = ctx.weightedPick(CELEBRATION_30_BASE_HIGH_WEIGHTS);
  add(baseHighRarity, CELEBRATION_30_HIGH_SLOT_COUNT);
  if (rng() < CELEBRATION_30_TWO_HIT_BOX_RATE) {
    add(ctx.weightedPick(CELEBRATION_30_NON_RGB_HIGH_WEIGHTS), 1);
  }
  const targetHitPacks = CELEBRATION_30_BASE_HIT_PACKS;
  const packHits: Card[][][] = [];
  // Pair placement is an approximation constrained by observed combinations;
  // unlike loose packs, box counts and 9/10 hit-pack structure take priority.
  while (hitPools.length + packHits.length > targetHitPacks) {
    const available = CELEBRATION_30_PACK_PATTERNS.filter((pattern) => (
      pattern.rarities.length === 2 && pattern.rarities.every((rarity) => hitPools.some((pool) => pool[0]?.rarity === rarity))
    ));
    if (!available.length) throw new Error('M6a hit counts cannot be paired');
    const pair = pickCelebrationPattern(available, rng);
    packHits.push(pair.rarities.map((rarity) => hitPools.splice(hitPools.findIndex((pool) => pool[0]?.rarity === rarity), 1)[0]));
  }
  packHits.push(...hitPools.map((pool) => [pool]));
  while (packHits.length < boxSize) packHits.push([]);

  const usedCardNums = new Set<string>();
  return shuffle(packHits, rng).map((pools) => build30thCelebrationPack(ctx, rng, pools, packSize, usedCardNums));
}

export function buildSingle30thCelebrationPack(
  ctx: BuildContext,
  rng: RNG,
  packSize = 6,
): PackResult {
  const pattern = pickCelebrationPattern(CELEBRATION_30_PACK_PATTERNS, rng);
  const hitPools = pattern.rarities.map((rarity) => ctx.byRarity[rarity] ?? []);
  const highIndex = pattern.rarities.findIndex((rarity) => rarity === 'SAR' || rarity === 'FUR');
  if (highIndex >= 0) {
    // A loose pack has no box guarantee. Preserve the box model's high-slot
    // marginal by replacing a high slot with RGB, not adding RGB independently.
    if (rng() < CELEBRATION_30_RGB_BOX_RATE && ctx.byRarity.RGB?.length) {
      hitPools[highIndex] = ctx.byRarity.RGB;
    }
    if (rng() < CELEBRATION_30_TWO_HIT_BOX_RATE) {
      hitPools.push(ctx.byRarity[ctx.weightedPick(CELEBRATION_30_NON_RGB_HIGH_WEIGHTS)] ?? []);
    }
  }
  return build30thCelebrationPack(ctx, rng, hitPools, packSize);
}

export function buildAnniversary25Pack(
  ctx: BuildContext,
  rng: RNG,
  packSize = 5,
  forcedEvent?: string,
  usedVmax = new Set<string>(),
): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const anniversaryPool = byRarity[ANNIVERSARY_25_BASE_RARITY] ?? [];
  const unmarked = byRarity.__null__ ?? [];
  const baseCards = anniversaryPool.length ? anniversaryPool : unmarked;
  const isEnergy = (card: Card) => card.card_type === '에너지';
  const energyPool = baseCards.filter(isEnergy);
  const regularPool = baseCards.filter((card) => !isEnergy(card));
  const event = forcedEvent ?? ctx.weightedPick(ANNIVERSARY_25_PACK_EVENT_WEIGHTS);
  const nonEnergyCount = Math.max(0, packSize - (energyPool.length ? 1 : 0));
  const unionPool = (byRarity.RRR ?? []).filter((card) => card.number >= 25 && card.number <= 28);
  if (event === 'V_UNION') {
    const parts = [25, 26, 27, 28].map((number) => unionPool.find((card) => card.number === number));
    if (parts.some((card) => !card)) throw new Error('25주년 피카츄 V-UNION 네 조각이 모두 필요합니다.');
    cards.push(...parts as Card[]);
  } else if (event !== ANNIVERSARY_25_BASE_RARITY) {
    const eventPool = (byRarity[event] ?? []).filter((card) => !unionPool.includes(card));
    const hit = event === 'RRR' ? pickUniqueCard(ctx, eventPool, usedVmax) : eventPool.length ? pick(eventPool) : null;
    if (!hit) throw new Error(`25주년 ${event} 카드 풀이 비어 있습니다.`);
    cards.push(hit);
  }
  while (cards.length < nonEnergyCount && regularPool.length) cards.push(pick(regularPool));
  if (energyPool.length) cards.push(pick(energyPool));

  return { cards: shuffle(cards, rng) };
}

function buildExpansionBoxHitSlots(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  setCode?: string,
): Card[][] {
  const isMegaExpansion = isMegaExpansionSet(setCode);
  const isSv11Special = isSv11SpecialSet(setCode);
  const standardSetRate = getStandardSvSetRate(setCode);

  if (setCode === 'smp2-detective-pikachu') {
    return buildDetectivePikachuSlots(boxSize, ctx);
  }

  if (isMegaExpansion) {
    return buildMegaExpansionSlots(boxSize, ctx, rng, setCode);
  }

  if (isSv11Special) {
    return buildSv11SpecialSlots(boxSize, ctx, rng);
  }

  if (standardSetRate) {
    return buildStandardSvSlots(boxSize, ctx, rng, standardSetRate, setCode);
  }

  return buildFallbackExpansionSlots(boxSize, ctx, rng, setCode);
}

export function buildDetectivePikachuPack(
  ctx: BuildContext,
  hitPool: Card[],
  packSize = 5,
): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const regularC = (byRarity.C ?? []).filter((card) => card.subtype !== '미러');
  const regularU = (byRarity.U ?? []).filter((card) => card.subtype !== '미러');

  for (let i = 0; i < packSize - 2; i++) {
    if (regularC.length) cards.push(pick(regularC));
  }
  if (regularU.length) cards.push(pick(regularU));
  if (hitPool.length) cards.push(pick(hitPool));

  return { cards };
}

export function buildNightUnisonPack(
  ctx: BuildContext,
  hitPool: Card[],
  packSize = 8,
): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const regularC = (byRarity.C ?? []).filter((card) => card.subtype !== '미러');
  const regularU = (byRarity.U ?? []).filter((card) => card.subtype !== '미러');
  const mirrorPool = [
    ...(byRarity.C ?? []).filter((card) => card.subtype === '미러'),
    ...(byRarity.U ?? []).filter((card) => card.subtype === '미러'),
  ];

  for (let i = 0; i < packSize - 3; i++) {
    if (regularC.length) cards.push(pick(regularC));
  }
  if (regularU.length) cards.push(pick(regularU));
  if (mirrorPool.length) cards.push(pick(mirrorPool));
  if (hitPool.length) cards.push(pick(hitPool));

  return { cards };
}
function isBasicEnergyCard(card: Card): boolean {
  return card.card_type === '\uC5D0\uB108\uC9C0' && card.number == null;
}

export function isEarlySmEnhancedSet(setCode?: string): boolean {
  return setCode === 'sm1plus-sun-moon' || setCode === 'sm2plus-new-trials';
}

export function buildEarlySmEnhancedPack(ctx: BuildContext, hitPool: Card[], packSize = 8): PackResult {
  const unmarked = ctx.byRarity.__null__ ?? [];
  const regular = unmarked.filter(card => card.subtype !== '미러' && !isBasicEnergyCard(card));
  const mirror = unmarked.filter(card => card.subtype === '미러' && !isBasicEnergyCard(card));
  const energy = unmarked.filter(isBasicEnergyCard);
  // Korean SM1+ states one holo + one basic energy per eight-card pack.
  // GX/secret cards replace that holo, rather than creating a second holo.
  // SM2+ borrows this packing structure; its exact low-rarity collation is unknown.
  const holo = hitPool.some(card => card.rarity != null) ? hitPool : mirror;
  if (!regular.length || !mirror.length || !energy.length || !holo.length) throw new Error('Early SM enhanced pack pools are incomplete');
  const cards = Array.from({ length: packSize - 2 }, () => ctx.pick(regular));
  cards.push(ctx.pick(energy), ctx.pick(holo));
  return { cards };
}

export function buildShiningLegendsPack(ctx: BuildContext, hitPool: Card[], packSize = 8): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const uncommonPokemon = (byRarity.U ?? []).filter((card) => card.card_type === '포켓몬');
  const trainersAndSpecialEnergy = (byRarity.U ?? []).filter((card) => card.card_type !== '포켓몬');
  const basicEnergy = (byRarity.__null__ ?? []).filter(isBasicEnergyCard);
  // Korean product: the six-card JP structure plus two basic energies.
  for (let i = 0; i < packSize - 5; i++) cards.push(pick(byRarity.C ?? []));
  cards.push(pick(uncommonPokemon), pick(trainersAndSpecialEnergy));
  for (let i = 0; i < 2; i++) cards.push(pick(basicEnergy));
  cards.push(pick(hitPool));
  return { cards };
}

export function buildDragonStormPack(
  ctx: BuildContext,
  hitPool: Card[],
  packSize = 8,
): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const regularC = (byRarity.C ?? []).filter((card) => card.subtype !== '\uBBF8\uB7EC');
  const regularU = (byRarity.U ?? []).filter((card) => card.subtype !== '\uBBF8\uB7EC');
  const mirrorPool = [
    ...(byRarity.C ?? []).filter((card) => card.subtype === '\uBBF8\uB7EC'),
    ...(byRarity.U ?? []).filter((card) => card.subtype === '\uBBF8\uB7EC'),
  ];
  const energyPool = (byRarity.__null__ ?? []).filter(isBasicEnergyCard);

  for (let i = 0; i < Math.max(0, packSize - 4); i++) {
    if (regularC.length) cards.push(pick(regularC));
  }
  if (regularU.length) cards.push(pick(regularU));
  if (mirrorPool.length) cards.push(pick(mirrorPool));
  if (energyPool.length) cards.push(pick(energyPool));
  if (hitPool.length) cards.push(pick(hitPool));

  return { cards };
}

export function buildUltraForcePack(
  ctx: BuildContext,
  hitPool: Card[],
  packSize = 8,
): PackResult {
  const { byRarity, pick } = ctx;
  const cards: Card[] = [];
  const unmarked = byRarity.__null__ ?? [];
  const regularPool = unmarked.filter((card) => (
    card.subtype !== '\uBBF8\uB7EC' && !isBasicEnergyCard(card)
  ));
  const mirrorPool = unmarked.filter((card) => (
    card.subtype === '\uBBF8\uB7EC' && !isBasicEnergyCard(card)
  ));
  const energyPool = unmarked.filter(isBasicEnergyCard);

  for (let i = 0; i < Math.max(0, packSize - 3); i++) {
    if (regularPool.length) cards.push(pick(regularPool));
  }
  if (mirrorPool.length) cards.push(pick(mirrorPool));
  if (energyPool.length) cards.push(pick(energyPool));
  if (hitPool.length) cards.push(pick(hitPool));

  return { cards };
}

function buildDetectivePikachuSlots(
  boxSize: number,
  ctx: BuildContext,
): Card[][] {
  const { byRarity } = ctx;
  const slots: Card[][] = [];

  const holoPool = [
    ...(byRarity.C ?? []).filter((card) => card.subtype === '미러'),
    ...(byRarity.U ?? []).filter((card) => card.subtype === '미러'),
    ...(byRarity.RR ?? []),
  ];
  const holoSlots = Math.max(0, boxSize - slots.length);
  for (let i = 0; i < holoSlots; i++) {
    if (holoPool.length) slots.push(holoPool);
  }

  return slots;
}

function getStandardFillerPool(
  byRarity: Record<string, Card[]>,
  setCode?: string,
): Card[] {
  if (byRarity.R?.length) return byRarity.R;
  if (setCode === 'sm5plus-ultra-force' || isEarlySmEnhancedSet(setCode)) {
    return (byRarity.__null__ ?? []).filter((card) => (
      card.subtype !== '\uBBF8\uB7EC' && !isBasicEnergyCard(card)
    ));
  }
  return byRarity.RR ?? [];
}

function getXy8RrPools(byRarity: Record<string, Card[]>, setCode?: string) {
  if (setCode !== 'xy8-blue-shock' && setCode !== 'xy8-red-flash') return null;
  const rr = byRarity.RR ?? [];
  const normal = rr.filter(card => !card.name_ko?.includes('BREAK') && !card.name_ko?.startsWith('M'));
  const mega = rr.filter(card => card.name_ko?.startsWith('M'));
  const breakCards = rr.filter(card => card.name_ko?.includes('BREAK'));
  if (!normal.length || !mega.length || !breakCards.length) throw new Error(`${setCode}: incomplete EX/mega/BREAK pools`);
  return { normal, mega, breakCards };
}

function buildStandardSvSlots(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  rate: StandardSvSetRate,
  setCode?: string,
): Card[][] {
  const { byRarity } = ctx;
  const pools = getRarityPools(byRarity);
  const standardHighPools = getStandardHighPools(pools, setCode);
  const slots: Card[][] = [];

  const highCount = rate.highCountDistribution
    ? Number(ctx.weightedPick(Object.fromEntries(rate.highCountDistribution.map((probability, count) => [count, probability]))))
    : Number(rate.mandatoryHighRate === undefined || rng() < rate.mandatoryHighRate);
  for (let index = 0; index < highCount; index++) slots.push(pickWeightedPool(
    ctx, rate.mandatoryHighWeights, standardHighPools,
    pools.srAll.length ? pools.srAll : (byRarity.RR ?? []),
  ));

  if (hasAceSpecSlot(setCode) && byRarity.ACE?.length) slots.push(byRarity.ACE);
  const hPool = setCode === 'sm3plus-shining-legends'
    ? pools.hAll.filter((card) => card.number !== 82)
    : pools.hAll;
  for (let i = 0; i < (rate.hCount ?? 0); i++) {
    if (hPool.length) slots.push(hPool);
  }
  for (let i = 0; i < (rate.kCount ?? 0); i++) {
    if (pools.kAll.length) slots.push(pools.kAll);
  }
  for (let i = 0; i < (rate.chrCount ?? 0); i++) {
    if (pools.chrAll.length) slots.push(pools.chrAll);
  }
  for (let i = 0; i < (rate.trCount ?? 0); i++) {
    if (pools.trAll.length) slots.push(pools.trAll);
  }
  if (rng() < (rate.trExtraRate ?? 0) && pools.trAll.length) slots.push(pools.trAll);
  for (let i = 0; i < (rate.prCount ?? 0); i++) {
    if (byRarity.PR?.length) slots.push(byRarity.PR);
  }
  for (let i = 0; i < (rate.aCount ?? 0); i++) {
    if (pools.aPool.length) slots.push(pools.aPool);
  }
  for (let i = 0; i < (rate.arCount ?? 3); i++) slots.push(pools.arPool);

  if (rng() < rate.extraHighRate && pools.srAll.length) {
    slots.push(pickWeightedPool(ctx, rate.extraHighWeights, standardHighPools, pools.srAll));
  }

  const rrPool = byRarity.RR ?? byRarity.R ?? [];
  const rrCount = rate.rrPlusHighTotal !== undefined
    ? Math.max(0, rate.rrPlusHighTotal - highCount)
    : rate.rrCountDistribution
    ? Number(ctx.weightedPick(Object.fromEntries(rate.rrCountDistribution.map((probability, count) => [count, probability]))))
    : rate.rrBaseCount + (rng() < rate.rrExtraRate ? 1 : 0);
  const xy8 = getXy8RrPools(byRarity, setCode);
  if (xy8) {
    // JP conditional shapes; count means come from the multi-box evidence.
    // RR/high correlation and KR print collation are not established.
    let normalCount = rrCount === 3 ? 1 : 2;
    let megaCount = 1;
    let breakCount = rrCount === 5 ? 2 : 1;
    if (rrCount === 4) {
      const variant = rng() * 12;
      if (variant < 1) { normalCount--; megaCount++; }
      else if (variant < 2) { normalCount--; breakCount++; }
    }
    for (let index = 0; index < normalCount; index++) slots.push(xy8.normal);
    for (const card of shuffle(xy8.mega, rng).slice(0, megaCount)) slots.push([card]);
    for (const card of shuffle(xy8.breakCards, rng).slice(0, breakCount)) slots.push([card]);
  } else {
    for (let i = 0; i < rrCount; i++) slots.push(rrPool);
  }

  const rrrPool = byRarity.RRR ?? [];
  const rrrCount = (rate.rrrBaseCount ?? 0) + (rng() < (rate.rrrExtraRate ?? 0) ? 1 : 0);
  const shuffledRrrPool = shuffle(rrrPool, rng);
  const cycleDistinctRrr = setCode === 's1w-sword'
    || setCode === 's1h-shield'
    || setCode === 's1a-vmax-rising';
  for (let i = 0; i < rrrCount; i++) {
    if (cycleDistinctRrr && shuffledRrrPool.length) {
      slots.push([shuffledRrrPool[i % shuffledRrrPool.length]]);
    } else {
      slots.push(rrrPool);
    }
  }

  const rPool = getStandardFillerPool(byRarity, setCode);
  if (rate.holoPackCount !== undefined) {
    while (slots.length < rate.holoPackCount) slots.push(rPool);
    while (slots.length < boxSize) slots.push(byRarity.U ?? byRarity.C ?? []);
    return slots;
  }
  while (slots.length < boxSize) slots.push(rPool);

  return slots;
}

function buildSv11SpecialSlots(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
): Card[][] {
  const { byRarity } = ctx;
  const pools = getRarityPools(byRarity);
  const slots: Card[][] = [];

  if (pools.srAll.length) slots.push(pools.srAll);

  const optionalTop = ctx.weightedPick(SV11_OPTIONAL_TOP_WEIGHTS);
  if (optionalTop === 'SAR' && pools.sarAll.length) slots.push(pools.sarAll);
  if (optionalTop === 'BWR' && pools.bwrAll.length) slots.push(pools.bwrAll);

  if (rng() < SV11_EXTRA_SR_RATE && pools.srAll.length) slots.push(pools.srAll);

  for (let i = 0; i < SV11_AR_COUNT; i++) slots.push(pools.arPool);

  const rrPool = byRarity.RR ?? byRarity.R ?? [];
  for (let i = 0; i < SV11_RR_COUNT; i++) slots.push(rrPool);

  const rPool = byRarity.R ?? byRarity.RR ?? [];
  while (slots.length < boxSize) slots.push(rPool);

  return slots;
}

function buildMegaExpansionSlots(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  setCode?: string,
): Card[][] {
  const { byRarity } = ctx;
  const pools = getRarityPools(byRarity);
  const mainSrPool = getMegaMainSrPool(setCode, pools.srAll);
  const fixedSrPool = getMegaFixedSrPool(setCode, pools.srAll);
  const slots: Card[][] = [];
  const highPools: Record<string, Card[]> = {
    SR: mainSrPool,
    SAR: pools.sarAll,
    UR: pools.urPokemon.length ? pools.urPokemon : pools.urAll,
    BWR: pools.bwrPokemon.length ? pools.bwrPokemon : pools.bwrAll,
  };

  if (fixedSrPool.length) slots.push(fixedSrPool);

  const highWeights = (setCode ? EXPANSION_MONSTER_WEIGHTS[setCode] : null) ?? EXPANSION_MONSTER_WEIGHTS_DEFAULT;
  const mainHighFallback = mainSrPool.length
    ? mainSrPool
    : (pools.sarAll.length ? pools.sarAll : (pools.urPokemon.length ? pools.urPokemon : (byRarity.RR ?? [])));

  slots.push(pickWeightedPool(ctx, highWeights, highPools, mainHighFallback));
  slots.push(pools.arPool, pools.arPool, pools.arPool);

  if (rng() < MEGA_EXTRA_SR_RATE && mainSrPool.length) slots.push(mainSrPool);

  const rrPool = byRarity.RR ?? byRarity.R ?? [];
  const rrCount = MEGA_RR_BASE_COUNT + (rng() < getMegaRrExtraRate(setCode) ? 1 : 0);
  for (let i = 0; i < rrCount; i++) slots.push(rrPool);

  const rPool = byRarity.R ?? byRarity.RR ?? [];
  while (slots.length < boxSize) slots.push(rPool);

  return slots;
}

export function expansionPackHitPool(ctx: BuildContext, setCode?: string): Card[] {
  const { byRarity } = ctx;
  const pools = getRarityPools(byRarity);
  const isMegaExpansion = isMegaExpansionSet(setCode);
  const isSv11Special = isSv11SpecialSet(setCode);
  const standardSetRate = getStandardSvSetRate(setCode);
  const entries: { weight: number; pool: Card[] }[] = [];

  if (setCode === 'smp2-detective-pikachu') {
    entries.push({
      weight: 1250,
      pool: (byRarity.C ?? []).filter((card) => card.subtype === '미러'),
    });
    entries.push({
      weight: 500,
      pool: (byRarity.U ?? []).filter((card) => card.subtype === '미러'),
    });
    entries.push({ weight: 250, pool: byRarity.RR ?? [] });
    return pickWeightedHitPool(ctx, entries, byRarity.U ?? byRarity.C ?? []);
  }

  if (isMegaExpansion) {
    const highWeights = (setCode ? EXPANSION_MONSTER_WEIGHTS[setCode] : null) ?? EXPANSION_MONSTER_WEIGHTS_DEFAULT;
    const mainSrPool = getMegaMainSrPool(setCode, pools.srAll);
    const fixedSrPool = getMegaFixedSrPool(setCode, pools.srAll);
    const rrExpected = MEGA_RR_BASE_COUNT + getMegaRrExtraRate(setCode);
    const rSlots = 30 - 1 - 1 - 3 - MEGA_EXTRA_SR_RATE - rrExpected;
    entries.push({ weight: rSlots * 100, pool: byRarity.R ?? [] });
    entries.push({ weight: rrExpected * 100, pool: byRarity.RR ?? [] });
    entries.push({ weight: 300, pool: pools.arPool });
    entries.push({ weight: 100, pool: fixedSrPool });
    entries.push({ weight: highWeights.SR ?? 0, pool: mainSrPool });
    entries.push({ weight: highWeights.SAR ?? 0, pool: pools.sarAll });
    entries.push({ weight: highWeights.UR ?? 0, pool: pools.urPokemon.length ? pools.urPokemon : pools.urAll });
    entries.push({ weight: MEGA_EXTRA_SR_RATE * 100, pool: mainSrPool });
    return pickWeightedHitPool(ctx, entries, byRarity.R ?? []);
  }

  const defaultBoxSize = isSv11Special ? 20 : getStandardExpansionBoxSize(setCode);
  const aceCount = hasAceSpecSlot(setCode) && byRarity.ACE?.length ? 1 : 0;

  if (isSv11Special) {
    const optionalTopTotal = Object.values(SV11_OPTIONAL_TOP_WEIGHTS).reduce((a, b) => a + b, 0);
    const optionalSar = SV11_OPTIONAL_TOP_WEIGHTS.SAR / optionalTopTotal;
    const optionalBwr = SV11_OPTIONAL_TOP_WEIGHTS.BWR / optionalTopTotal;
    const rSlots = defaultBoxSize - 1 - SV11_EXTRA_SR_RATE - optionalSar - optionalBwr - SV11_AR_COUNT - SV11_RR_COUNT;

    entries.push({ weight: rSlots * 100, pool: byRarity.R ?? [] });
    entries.push({ weight: SV11_RR_COUNT * 100, pool: byRarity.RR ?? [] });
    entries.push({ weight: SV11_AR_COUNT * 100, pool: pools.arPool });
    entries.push({ weight: (1 + SV11_EXTRA_SR_RATE) * 100, pool: pools.srAll });
    entries.push({ weight: optionalSar * 100, pool: pools.sarAll });
    entries.push({ weight: optionalBwr * 100, pool: pools.bwrAll });
    return pickWeightedHitPool(ctx, entries, byRarity.R ?? []);
  }

  if (!standardSetRate) return fallbackExpansionPackHitPool(ctx, setCode);

  const boxSize = standardSetRate.boxSize ?? defaultBoxSize;
  const arCount = standardSetRate.arCount ?? 3;
  const aCount = standardSetRate.aCount ?? 0;
  const kCount = standardSetRate.kCount ?? 0;
  const chrCount = standardSetRate.chrCount ?? 0;
  const trCount = (standardSetRate.trCount ?? 0) + (standardSetRate.trExtraRate ?? 0);
  const prCount = standardSetRate.prCount ?? 0;
  const hCount = standardSetRate.hCount ?? 0;
  const mandatoryHighRate = getStandardHighMean(standardSetRate);
  const extraSrRate = standardSetRate.extraHighRate;
  const rrExpected = getStandardRrMean(standardSetRate);
  const rrrExpected = (standardSetRate.rrrBaseCount ?? 0) + (standardSetRate.rrrExtraRate ?? 0);
  const rSlots = boxSize - mandatoryHighRate - hCount - aceCount - kCount - chrCount - trCount - prCount - aCount - arCount - extraSrRate - rrExpected - rrrExpected;
  const fillerPool = getStandardFillerPool(byRarity, setCode);

  const nonHoloSlots = standardSetRate.holoPackCount === undefined ? 0 : boxSize - standardSetRate.holoPackCount;
  entries.push({ weight: (rSlots - nonHoloSlots) * 100, pool: fillerPool });
  if (nonHoloSlots > 0) entries.push({ weight: nonHoloSlots * 100, pool: byRarity.U ?? byRarity.C ?? [] });
  const xy8 = getXy8RrPools(byRarity, setCode);
  if (xy8) {
    const means = getXy8RrCategoryMeans(standardSetRate);
    entries.push({ weight: means.normal * 100, pool: xy8.normal }, { weight: means.mega * 100, pool: xy8.mega }, { weight: means.breakCards * 100, pool: xy8.breakCards });
  } else {
    entries.push({ weight: rrExpected * 100, pool: byRarity.RR ?? [] });
  }
  if (rrrExpected > 0) entries.push({ weight: rrrExpected * 100, pool: byRarity.RRR ?? [] });
  if (prCount > 0) entries.push({ weight: prCount * 100, pool: byRarity.PR ?? [] });
  if (hCount > 0) entries.push({
    weight: hCount * 100,
    pool: setCode === 'sm3plus-shining-legends'
      ? pools.hAll.filter((card) => card.number !== 82)
      : pools.hAll,
  });
  if (aceCount > 0) entries.push({ weight: aceCount * 100, pool: byRarity.ACE ?? [] });
  if (kCount > 0) entries.push({ weight: kCount * 100, pool: pools.kAll });
  if (chrCount > 0) entries.push({ weight: chrCount * 100, pool: pools.chrAll });
  if (trCount > 0) entries.push({ weight: trCount * 100, pool: pools.trAll });
  if (aCount > 0) entries.push({ weight: aCount * 100, pool: pools.aPool });
  if (arCount > 0) entries.push({ weight: arCount * 100, pool: pools.arPool });

  const standardHighPools = getStandardHighPools(pools, setCode);
  const combinedHighWeights: Partial<Record<StandardHighKey, number>> = Object.fromEntries(
    Object.entries(standardSetRate.mandatoryHighWeights).map(([key, weight]) => [key, weight * mandatoryHighRate]),
  );
  for (const [key, weight] of Object.entries(standardSetRate.extraHighWeights) as [StandardHighKey, number][]) {
    combinedHighWeights[key] = (combinedHighWeights[key] ?? 0) + extraSrRate * weight;
  }
  for (const [key, weight] of Object.entries(combinedHighWeights) as [StandardHighKey, number][]) {
    entries.push({ weight, pool: standardHighPools[key] ?? [] });
  }

  return pickWeightedHitPool(ctx, entries, fillerPool);
}

function buildFallbackExpansionSlots(
  boxSize: number,
  ctx: BuildContext,
  rng: RNG,
  setCode?: string,
): Card[][] {
  const { byRarity } = ctx;
  const fallbackRate: StandardSvSetRate = {
    mandatoryHighWeights: { SR_POKEMON: 48.125, SR_TRAINER: 21.875, SAR: 20, UR: 10 },
    extraHighRate: 0.1,
    extraHighWeights: { SR_POKEMON: 68.75, SR_TRAINER: 31.25 },
    rrBaseCount: 4,
    rrExtraRate: 0.1,
    fillerWeights: { R: 84.17, RR: 15.83 },
  };

  if (hasAceSpecSlot(setCode) && !byRarity.ACE?.length) {
    return buildStandardSvSlots(boxSize, ctx, rng, fallbackRate);
  }

  return buildStandardSvSlots(boxSize, ctx, rng, fallbackRate, setCode);
}

function fallbackExpansionPackHitPool(ctx: BuildContext, setCode?: string): Card[] {
  const { byRarity } = ctx;
  const pools = getRarityPools(byRarity);
  const entries: { weight: number; pool: Card[] }[] = [];
  const boxSize = getStandardExpansionBoxSize(setCode);
  const aceCount = hasAceSpecSlot(setCode) && byRarity.ACE?.length ? 1 : 0;
  const arCount = 3;
  const rrExpected = 4.1;
  const extraSrRate = 0.1;
  const rSlots = boxSize - 1 - aceCount - arCount - extraSrRate - rrExpected;

  entries.push({ weight: rSlots * 100, pool: byRarity.R ?? [] });
  entries.push({ weight: rrExpected * 100, pool: byRarity.RR ?? [] });
  if (aceCount > 0) entries.push({ weight: aceCount * 100, pool: byRarity.ACE ?? [] });
  entries.push({ weight: arCount * 100, pool: pools.arPool });
  entries.push({ weight: 55, pool: pools.srPokemon.length ? pools.srPokemon : pools.srAll });
  entries.push({ weight: 25, pool: pools.srTrainer.length ? pools.srTrainer : pools.srAll });
  entries.push({ weight: 20, pool: pools.sarAll });
  entries.push({ weight: 10, pool: pools.urAll });

  return pickWeightedHitPool(ctx, entries, byRarity.R ?? []);
}

function resolveUniqueExpansionSlots(ctx: BuildContext, slots: Card[][]): Card[][] {
  const usedCardNums = new Set<string>();

  return slots.map((pool) => {
    if (!isUniqueExpansionSlot(pool)) return pool;

    const card = pickUniqueCard(ctx, pool, usedCardNums);
    return card ? [card] : pool;
  });
}

function isUniqueExpansionSlot(pool: Card[]): boolean {
  return pool.length > 0
    && pool.every((card) => card.rarity !== null && UNIQUE_BOX_HIT_RARITIES.has(card.rarity));
}

function getMegaMainSrPool(setCode: string | undefined, srAll: Card[]): Card[] {
  const ranges = setCode ? MEGA_MAIN_SR_NUMBER_RANGES[setCode] : undefined;
  if (!ranges) return srAll;
  return srAll.filter((card) => isInRanges(card.number, ranges));
}

function getMegaFixedSrPool(setCode: string | undefined, srAll: Card[]): Card[] {
  const ranges = setCode ? MEGA_MAIN_SR_NUMBER_RANGES[setCode] : undefined;
  if (!ranges) return [];
  return srAll.filter((card) => !isInRanges(card.number, ranges));
}

function isInRanges(number: number, ranges: Array<[number, number]>): boolean {
  return ranges.some(([start, end]) => number >= start && number <= end);
}

function getStandardHighPools(pools: RarityPools, setCode?: string): Record<StandardHighKey, Card[]> {
  const altRanges = setCode ? ALT_SR_NUMBER_RANGES[setCode] : undefined;
  const srAlt = altRanges ? pools.srPokemon.filter((card) => isInRanges(card.number, altRanges)) : [];
  const srPokemon = altRanges
    ? pools.srPokemon.filter((card) => !isInRanges(card.number, altRanges))
    : pools.srPokemon;

  return {
    SR_POKEMON: srPokemon.length ? srPokemon : pools.srAll,
    H_SECRET: setCode === 'sm3plus-shining-legends'
      ? pools.hAll.filter((card) => card.number === 82)
      : [],
    SR_ALT: srAlt,
    SR_TRAINER: pools.srTrainer.length ? pools.srTrainer : pools.srAll,
    HR_POKEMON: pools.hrPokemon.length ? pools.hrPokemon : pools.hrAll,
    HR_TRAINER: pools.hrTrainer.length ? pools.hrTrainer : pools.hrAll,
    CSR: pools.csrPokemon.length ? pools.csrPokemon : pools.csrAll,
    SAR: pools.sarAll,
    UR: pools.urAll,
    GRA: pools.graAll,
    BWR: pools.bwrPokemon.length ? pools.bwrPokemon : pools.bwrAll,
  };
}

function getStandardExpansionBoxSize(setCode?: string): number {
  if (setCode === 'sv2a-151' || setCode === 's10b-pokemon-go' || setCode === 's9a-battle-region') return 20;
  return 30;
}
