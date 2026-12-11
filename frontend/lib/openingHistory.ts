import type { Card, SetMeta } from './types';
import {
  ALT_SR_NUMBER_RANGES,
  isAnniversary25Set,
  isMegaExpansionSet,
  isStarterSet,
} from './simulation/model';
import { getCardReferenceValueKrw } from './valueLuck';

export const SESSION_STORAGE_KEY = 'pokesim-kr-session-v1';
export const OPENING_HISTORY_USER_STORAGE_PREFIX = `${SESSION_STORAGE_KEY}:user:`;
export const OPENING_HISTORY_LOCAL_CHANGE_EVENT = 'pokesim:opening-history-change';
export const RECENT_OPENING_DETAIL_BOX_LIMIT = 20;
const MAX_OPENING_SESSION_STORAGE_BYTES = 1_500_000;
const MAX_RECENT_OPENING_DETAIL_CARDS = 3_000;
/** 개별 기록으로 남기는 최근 개봉 수. 그보다 오래된 기록은 세트·단위별 누적 기록으로 합친다. */
export const RECENT_OPENING_EVENT_LIMIT = 100;
/** 저장 공간이 부족할 때 개별로 남기는 최근 개봉 수. */
const QUOTA_RECENT_OPENING_EVENT_LIMIT = 20;

let activeOpeningOwnerId: string | null = null;

export type OpeningUnit = 'box' | 'pack';
export type OpeningSource = 'box-simulator' | 'vending-machine';

export interface OpeningEvent {
  id: string;
  createdAt: string;
  setCode: string;
  unit: OpeningUnit;
  source: OpeningSource;
  boxCount: number;
  packCount: number;
  cardCount: number;
  krw: number;
  rarityCounts: Record<string, number>;
  hitCards?: Card[];
  /** 저장 전용: hitCards가 중복 제거된 경우 같은 순서의 장수. 불러올 때 다시 펼친다. */
  hitCardCounts?: number[];
  /** 오래된 개봉 여러 건을 세트·단위별로 합친 누적 기록. */
  archived?: boolean;
}

export interface OpeningSession {
  boxes: number;
  packs: number;
  cost: number;
  cards: Card[];
  openingEvents: OpeningEvent[];
}

export const EMPTY_OPENING_SESSION: OpeningSession = {
  boxes: 0,
  packs: 0,
  cost: 0,
  cards: [],
  openingEvents: [],
};

function recentOpeningDetailCardCount(session: OpeningSession): number {
  if (session.openingEvents.length === 0) {
    return Math.min(session.cards.length, MAX_RECENT_OPENING_DETAIL_CARDS);
  }

  let boxCount = 0;
  let cardCount = 0;
  for (let index = session.openingEvents.length - 1; index >= 0; index -= 1) {
    if (boxCount >= RECENT_OPENING_DETAIL_BOX_LIMIT) break;
    const event = session.openingEvents[index];
    // 합친 누적 기록은 상세 카드를 보관하지 않는다.
    if (event.archived) break;
    boxCount += Math.max(0, event.boxCount);
    cardCount += Math.max(0, event.cardCount);
    if (cardCount >= MAX_RECENT_OPENING_DETAIL_CARDS) {
      return MAX_RECENT_OPENING_DETAIL_CARDS;
    }
  }

  return cardCount;
}

export function getRecentOpeningDetailCards(session: OpeningSession): Card[] {
  const cardCount = recentOpeningDetailCardCount(session);
  return cardCount > 0 ? session.cards.slice(-cardCount) : [];
}

export function hasRecentOpeningDetailCards(session: OpeningSession): boolean {
  return session.cards.length >= recentOpeningDetailCardCount(session);
}

function openingSessionStorageBytes(session: OpeningSession): number {
  const serialized = JSON.stringify(session);
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(serialized).byteLength;
  }
  return serialized.length;
}

function compactCardForOpeningHistory(card: Card): Card {
  return {
    card_num: card.card_num,
    number: card.number,
    name_ko: card.name_ko,
    rarity: card.rarity,
    card_type: card.card_type,
    subtype: null,
    hp: null,
    type: null,
    image_url: card.image_url,
    price_ref_krw: card.price_ref_krw ?? null,
    price_ref_jpy: card.price_ref_jpy ?? null,
    price_ref_usd: card.price_ref_usd ?? null,
    price_source: card.price_source ?? null,
    price_updated_at: card.price_updated_at ?? null,
    price_confidence: card.price_confidence ?? null,
    source_set_code: card.source_set_code,
    opening_set_code: card.opening_set_code,
  };
}

/** 개봉 기록의 힛카드는 표시·운 계산에 필요한 필드만 남긴다(가격 출처 URL 등 제외). */
function compactHitCardForStorage(card: Card): Card {
  const compact: Card = {
    card_num: card.card_num,
    number: card.number,
    name_ko: card.name_ko,
    rarity: card.rarity,
    card_type: card.card_type,
    subtype: null,
    hp: null,
    type: null,
    image_url: card.image_url,
  };
  if (card.collector_number) compact.collector_number = card.collector_number;
  if (card.price_ref_krw != null) compact.price_ref_krw = card.price_ref_krw;
  if (card.price_confidence != null) compact.price_confidence = card.price_confidence;
  if (card.source_set_code) compact.source_set_code = card.source_set_code;
  if (card.opening_set_code) compact.opening_set_code = card.opening_set_code;
  return compact;
}

function hitCardStorageKey(card: Card): string {
  return [
    card.card_num,
    card.price_ref_krw ?? '',
    card.price_confidence ?? '',
    card.source_set_code ?? '',
    card.opening_set_code ?? '',
  ].join('|');
}

function compactOpeningEventForStorage(input: OpeningEvent): OpeningEvent {
  // 이미 압축된 기록이 다시 들어와도 장수를 잃지 않도록 먼저 펼친다.
  const event = expandStoredOpeningEvent(input);
  if (!event.hitCards) return event;

  // 같은 카드는 한 번만 저장하고 장수를 따로 남긴다. 누적 기록에서 저장량이 카드 종류 수로 제한된다.
  const unique: Card[] = [];
  const counts: number[] = [];
  const indexByKey = new Map<string, number>();
  for (const card of event.hitCards) {
    const key = hitCardStorageKey(card);
    const index = indexByKey.get(key);
    if (index === undefined) {
      indexByKey.set(key, unique.length);
      unique.push(compactHitCardForStorage(card));
      counts.push(1);
    } else {
      counts[index] += 1;
    }
  }

  const { hitCardCounts: _previousCounts, ...rest } = event;
  void _previousCounts;
  return counts.some((count) => count > 1)
    ? { ...rest, hitCards: unique, hitCardCounts: counts }
    : { ...rest, hitCards: unique };
}

function expandStoredOpeningEvent(value: unknown): OpeningEvent {
  const event = value as OpeningEvent;
  if (!Array.isArray(event.hitCards) || !Array.isArray(event.hitCardCounts)) return event;
  if (event.hitCardCounts.length !== event.hitCards.length) {
    const { hitCardCounts: _ignored, ...rest } = event;
    void _ignored;
    return rest;
  }

  const hitCards: Card[] = [];
  event.hitCards.forEach((card, index) => {
    const count = Math.max(1, Math.floor(Number(event.hitCardCounts?.[index]) || 1));
    for (let i = 0; i < count; i += 1) hitCards.push(card);
  });
  const { hitCardCounts: _expanded, ...rest } = event;
  void _expanded;
  return { ...rest, hitCards };
}

function archiveGroupKey(event: OpeningEvent): string | null {
  // 스타트 덱은 개봉 단위 표시(특수 덱 수)에 쓰이므로 합치지 않는다.
  if (isStarterSet(event.setCode)) return null;
  return `${event.setCode}|${event.unit}|${event.source}`;
}

function mergeRarityCounts(target: Record<string, number>, source: Record<string, number>): void {
  for (const [rarity, count] of Object.entries(source ?? {})) {
    target[rarity] = (target[rarity] ?? 0) + (Number(count) || 0);
  }
}

/**
 * 최근 keepRecent건은 그대로 두고, 그보다 오래된 개봉 기록을 세트·단위·출처별 누적 기록 1건으로 합친다.
 * 박스/팩/카드 수, 금액, 레어도 수, 힛카드(장수 포함)는 모두 보존되므로 운 기록과 서버 보관 합계가 바뀌지 않는다.
 */
export function archiveOldOpeningEvents(
  events: OpeningEvent[],
  keepRecent = RECENT_OPENING_EVENT_LIMIT,
): OpeningEvent[] {
  const individual = events.filter((event) => !event.archived);
  const needsArchive = individual.length > keepRecent;
  if (!needsArchive) return events;

  const recentIds = new Set(individual.slice(-keepRecent).map((event) => event.id));
  const archives = new Map<string, OpeningEvent>();
  const kept: OpeningEvent[] = [];

  for (const event of events) {
    const key = archiveGroupKey(event);
    if (recentIds.has(event.id) || key === null) {
      kept.push(event);
      continue;
    }

    const existing = archives.get(key);
    if (!existing) {
      archives.set(key, {
        ...event,
        id: event.archived ? event.id : `archive-${event.id}`,
        archived: true,
        rarityCounts: { ...event.rarityCounts },
        hitCards: event.hitCards ? [...event.hitCards] : undefined,
      });
      continue;
    }

    existing.createdAt = event.createdAt > existing.createdAt ? event.createdAt : existing.createdAt;
    existing.boxCount += event.boxCount;
    existing.packCount += event.packCount;
    existing.cardCount += event.cardCount;
    existing.krw += event.krw;
    mergeRarityCounts(existing.rarityCounts, event.rarityCounts);
    if (event.hitCards) existing.hitCards = [...(existing.hitCards ?? []), ...event.hitCards];
  }

  return [...archives.values(), ...kept];
}

function compactOpeningSessionForStorage(
  session: OpeningSession,
  keepRecentCards = true,
  keepRecentEvents = RECENT_OPENING_EVENT_LIMIT,
): OpeningSession {
  return {
    ...session,
    cards: keepRecentCards
      ? getRecentOpeningDetailCards(session).map(compactCardForOpeningHistory)
      : [],
    openingEvents: archiveOldOpeningEvents(
      session.openingEvents.map(expandStoredOpeningEvent),
      keepRecentEvents,
    ).map(compactOpeningEventForStorage),
  };
}

function shouldCompactOpeningSession(session: OpeningSession): boolean {
  return session.cards.length > recentOpeningDetailCardCount(session)
    || session.openingEvents.filter((event) => !event.archived).length > RECENT_OPENING_EVENT_LIMIT
    || openingSessionStorageBytes(session) > MAX_OPENING_SESSION_STORAGE_BYTES;
}

function openingStorageKey(ownerId: string | null = activeOpeningOwnerId): string {
  return ownerId
    ? `${OPENING_HISTORY_USER_STORAGE_PREFIX}${encodeURIComponent(ownerId)}`
    : SESSION_STORAGE_KEY;
}

function notifyOpeningHistoryLocalChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPENING_HISTORY_LOCAL_CHANGE_EVENT));
}

export function setActiveOpeningOwner(ownerId: string | null): void {
  activeOpeningOwnerId = ownerId;
}

export function loadOpeningSession(ownerId: string | null = activeOpeningOwnerId): OpeningSession {
  if (typeof window === 'undefined') return EMPTY_OPENING_SESSION;

  try {
    const stored = window.localStorage.getItem(openingStorageKey(ownerId));
    return stored ? normalizeOpeningSession(JSON.parse(stored)) : EMPTY_OPENING_SESSION;
  } catch {
    return EMPTY_OPENING_SESSION;
  }
}

export function saveOpeningSession(
  session: OpeningSession,
  ownerId: string | null = activeOpeningOwnerId,
  options: { notify?: boolean } = {},
): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const storageKey = openingStorageKey(ownerId);
    let sessionToStore: OpeningSession = shouldCompactOpeningSession(session)
      ? compactOpeningSessionForStorage(session)
      : { ...session, openingEvents: session.openingEvents.map(compactOpeningEventForStorage) };
    // 합친 뒤에도 크면 개별 기록 수를 더 줄여 다른 기록(힛카드 도감)이 저장될 공간을 남긴다.
    if (openingSessionStorageBytes(sessionToStore) > MAX_OPENING_SESSION_STORAGE_BYTES) {
      sessionToStore = compactOpeningSessionForStorage(session, true, QUOTA_RECENT_OPENING_EVENT_LIMIT);
    }

    if (sessionToStore.cards.length === 0 && sessionToStore.openingEvents.length === 0) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, JSON.stringify(sessionToStore));
    }
    if (options.notify !== false) notifyOpeningHistoryLocalChange();
    return true;
  } catch {
    try {
      const storageKey = openingStorageKey(ownerId);
      const compactSession = compactOpeningSessionForStorage(
        session,
        false,
        QUOTA_RECENT_OPENING_EVENT_LIMIT,
      );
      if (compactSession.cards.length === 0 && compactSession.openingEvents.length === 0) {
        window.localStorage.removeItem(storageKey);
      } else {
        window.localStorage.setItem(storageKey, JSON.stringify(compactSession));
      }
      if (options.notify !== false) notifyOpeningHistoryLocalChange();
      return true;
    } catch {
      return false;
    }
  }
}

export function compactOpeningSessionStorageForQuota(
  ownerId: string | null = activeOpeningOwnerId,
): boolean {
  if (typeof window === 'undefined') return false;

  // 상세 카드가 이미 비어 있어도 오래된 개봉 기록을 합쳐 공간을 확보한다.
  // (예전에는 상세 카드가 없으면 아무것도 하지 않아, 누적 기록이 많으면 힛카드 도감 저장이 실패했다.)
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(openingStorageKey(ownerId));
  } catch {
    return false;
  }
  if (!stored) return false;

  const current = loadOpeningSession(ownerId);
  const compacted = compactOpeningSessionForStorage(current, false, QUOTA_RECENT_OPENING_EVENT_LIMIT);
  if (JSON.stringify(compacted).length >= stored.length) return false;
  return saveOpeningSession(compacted, ownerId, { notify: false });
}

export function getGuestOpeningSession(): OpeningSession {
  return loadOpeningSession(null);
}

export function clearGuestOpeningSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
  notifyOpeningHistoryLocalChange();
}

export function clearOwnerOpeningSession(ownerId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(OPENING_HISTORY_USER_STORAGE_PREFIX + encodeURIComponent(ownerId));
  notifyOpeningHistoryLocalChange();
}

function hasAlignedEventCards(session: OpeningSession): boolean {
  const eventCardCount = session.openingEvents.reduce(
    (sum, event) => sum + Math.max(0, event.cardCount),
    0,
  );
  return eventCardCount === session.cards.length;
}

function cardsForEvents(
  session: OpeningSession,
  includeEvent: (event: OpeningEvent) => boolean,
): Card[] | null {
  if (!hasAlignedEventCards(session)) return null;

  const cards: Card[] = [];
  let offset = 0;
  for (const event of session.openingEvents) {
    const nextOffset = offset + Math.max(0, event.cardCount);
    if (includeEvent(event)) cards.push(...session.cards.slice(offset, nextOffset));
    offset = nextOffset;
  }
  return cards;
}

function openingEventTotals(events: OpeningEvent[]) {
  return {
    boxes: events.reduce((sum, event) => sum + event.boxCount, 0),
    packs: events.reduce(
      (sum, event) => sum + (event.unit === 'pack' ? event.packCount : 0),
      0,
    ),
    cost: events.reduce((sum, event) => sum + event.krw, 0),
  };
}

export function removeOpeningSet(
  session: OpeningSession,
  setCode: string,
  setCardNums?: ReadonlySet<string>,
): OpeningSession {
  const openingEvents = session.openingEvents.filter((event) => event.setCode !== setCode);
  const filteredCards = cardsForEvents(session, (event) => event.setCode !== setCode);
  return {
    boxes: openingEvents.reduce((sum, event) => sum + event.boxCount, 0),
    packs: openingEvents.reduce(
      (sum, event) => sum + (event.unit === 'pack' ? event.packCount : 0),
      0,
    ),
    cost: openingEvents.reduce((sum, event) => sum + event.krw, 0),
    // Legacy and capped sessions may not preserve every card-to-event boundary.
    // The caller supplies the selected set's card numbers for a safe fallback.
    cards: filteredCards
      ?? (setCardNums
        ? session.cards.filter((card) => card.opening_set_code
          ? card.opening_set_code !== setCode
          : !setCardNums.has(card.card_num))
        : session.cards),
    openingEvents,
  };
}

export function mergeOpeningSessions(
  current: OpeningSession,
  pending: OpeningSession,
): OpeningSession {
  const eventIds = new Set(current.openingEvents.map((event) => event.id));
  const pendingEvents = pending.openingEvents.filter((event) => !eventIds.has(event.id));
  const currentEventTotals = openingEventTotals(current.openingEvents);
  const pendingEventTotals = openingEventTotals(pending.openingEvents);
  const currentLegacy = {
    boxes: Math.max(0, current.boxes - currentEventTotals.boxes),
    packs: Math.max(0, current.packs - currentEventTotals.packs),
    cost: Math.max(0, current.cost - currentEventTotals.cost),
  };
  const pendingLegacy = {
    boxes: Math.max(0, pending.boxes - pendingEventTotals.boxes),
    packs: Math.max(0, pending.packs - pendingEventTotals.packs),
    cost: Math.max(0, pending.cost - pendingEventTotals.cost),
  };
  const hasPendingLegacy = pendingLegacy.boxes > 0
    || pendingLegacy.packs > 0
    || pendingLegacy.cost > 0
    || (pending.openingEvents.length === 0 && pending.cards.length > 0);
  if (pendingEvents.length === 0 && !hasPendingLegacy) return current;

  const includesWholePendingSession = pendingEvents.length === pending.openingEvents.length;
  const pendingEventIds = new Set(pendingEvents.map((event) => event.id));
  const pendingCards = cardsForEvents(pending, (event) => pendingEventIds.has(event.id));
  const openingEvents = [...current.openingEvents, ...pendingEvents];
  const mergedEventTotals = openingEventTotals(openingEvents);
  return {
    boxes: mergedEventTotals.boxes + currentLegacy.boxes
      + (includesWholePendingSession ? pendingLegacy.boxes : 0),
    packs: mergedEventTotals.packs + currentLegacy.packs
      + (includesWholePendingSession ? pendingLegacy.packs : 0),
    cost: mergedEventTotals.cost + currentLegacy.cost
      + (includesWholePendingSession ? pendingLegacy.cost : 0),
    cards: [
      ...current.cards,
      ...(pendingCards ?? (includesWholePendingSession ? pending.cards : [])),
    ],
    openingEvents,
  };
}

export function mergeGuestOpeningIntoOwner(ownerId: string): OpeningSession {
  const merged = mergeOpeningSessions(loadOpeningSession(ownerId), getGuestOpeningSession());
  saveOpeningSession(merged, ownerId);
  return merged;
}

function createEventId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeOpeningSession(value: unknown): OpeningSession {
  if (!value || typeof value !== 'object') return EMPTY_OPENING_SESSION;

  const record = value as Partial<OpeningSession>;
  return {
    boxes: Number(record.boxes) || 0,
    packs: Number(record.packs) || 0,
    cost: Number(record.cost) || 0,
    cards: Array.isArray(record.cards) ? record.cards : [],
    openingEvents: Array.isArray(record.openingEvents)
      ? record.openingEvents.map(expandStoredOpeningEvent)
      : [],
  };
}

function isInRanges(number: number, ranges: Array<[number, number]> | undefined): boolean {
  return Boolean(ranges?.some(([start, end]) => number >= start && number <= end));
}

function isLowScoreUrSet(setCode?: string): boolean {
  return Boolean(
    setCode
      && !isStarterSet(setCode)
      && !isMegaExpansionSet(setCode)
      && !isAnniversary25Set(setCode),
  );
}

function openingCountKeyForCard(card: Card, setCode?: string): string {
  if (
    isLowScoreUrSet(setCode)
    && card.rarity === 'UR'
    && card.card_type !== '포켓몬'
  ) {
    return 'UR_LOW';
  }
  if (
    card.rarity === 'SR'
    && card.card_type === '포켓몬'
    && setCode
    && isInRanges(card.number, ALT_SR_NUMBER_RANGES[setCode])
  ) {
    return 'SR_ALT';
  }
  return card.rarity ?? 'UNKNOWN';
}

export function countRarities(cards: Card[], setCode?: string): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const card of cards) {
    const rarity = openingCountKeyForCard(card, setCode);
    counts[rarity] = (counts[rarity] ?? 0) + 1;
  }

  return counts;
}

export function getOpeningHitCards(cards: Card[], setMeta?: Pick<SetMeta, 'code' | 'type'>): Card[] {
  if (setMeta?.type === 'starter') return cards;

  return cards.filter((card) => getCardReferenceValueKrw(card, setMeta?.code) > 0);
}

export function createOpeningEvent({
  setMeta,
  unit,
  source,
  cards,
  boxCount,
  packCount,
  krw,
}: {
  setMeta: Pick<SetMeta, 'code' | 'type'>;
  unit: OpeningUnit;
  source: OpeningSource;
  cards: Card[];
  boxCount: number;
  packCount: number;
  krw: number;
}): OpeningEvent {
  return {
    id: createEventId(),
    createdAt: new Date().toISOString(),
    setCode: setMeta.code,
    unit,
    source,
    boxCount,
    packCount,
    cardCount: cards.length,
    krw,
    rarityCounts: countRarities(cards, setMeta.code),
    hitCards: getOpeningHitCards(cards, setMeta),
  };
}
