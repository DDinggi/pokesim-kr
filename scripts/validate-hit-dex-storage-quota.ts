/**
 * 누적 개봉 기록이 localStorage 한도에 가까울 때도 힛카드 도감이 저장되는지 검증한다.
 *
 * 증상(2026-12 사용자 제보): 누적 박스가 많이 쌓이면 누적 기록을 지우기 전까지 도감에 기록이 안 됐다.
 * 원인: 개봉 기록이 박스마다 힛카드 전체 메타를 상한 없이 저장해 한도를 채웠고, 도감 저장 실패 시
 * 호출하는 압축은 상세 카드가 비어 있으면 아무것도 하지 않았다.
 *
 *   pnpm --dir scripts validate:hit-dex-quota
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import simulatorDefault from '../frontend/lib/simulator.ts';
import openingHistoryDefault from '../frontend/lib/openingHistory.ts';
import hitDexDefault from '../frontend/lib/hitDex.ts';
import recordBackupDefault from '../frontend/lib/recordBackup.ts';
import type { Card } from '../frontend/lib/types.ts';
import type { OpeningEvent, OpeningSession } from '../frontend/lib/openingHistory.ts';

const { simulateBox } = simulatorDefault as unknown as typeof import('../frontend/lib/simulator.ts');
const {
  SESSION_STORAGE_KEY,
  createOpeningEvent,
  loadOpeningSession,
  saveOpeningSession,
} = openingHistoryDefault as unknown as typeof import('../frontend/lib/openingHistory.ts');
const {
  HIT_DEX_STORAGE_KEY,
  addCardsToHitDex,
  loadHitDex,
} = hitDexDefault as unknown as typeof import('../frontend/lib/hitDex.ts');
const { buildRecordSourceSnapshot } = recordBackupDefault as unknown as typeof import('../frontend/lib/recordBackup.ts');

/** 브라우저처럼 전체 키+값 길이에 한도가 있는 저장소. */
class QuotaStorage implements Storage {
  private readonly values = new Map<string, string>();
  constructor(private readonly limitChars: number) {}
  get length() { return this.values.size; }
  usedChars() {
    let total = 0;
    for (const [key, value] of this.values) total += key.length + value.length;
    return total;
  }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return Array.from(this.values.keys())[index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) {
    const previous = this.values.get(key);
    const next = this.usedChars() - (previous ? key.length + previous.length : 0) + key.length + value.length;
    if (next > this.limitChars) {
      const error = new Error('QuotaExceededError');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.values.set(key, value);
  }
}

const QUOTA_CHARS = 5_000_000;
const storage = new QuotaStorage(QUOTA_CHARS);
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    localStorage: storage,
    sessionStorage: new QuotaStorage(QUOTA_CHARS),
    location: { hostname: 'test.local', search: '' },
    dispatchEvent: () => true,
  },
});
Object.defineProperty(globalThis, 'CustomEvent', {
  configurable: true,
  value: class { constructor(public type: string) {} },
});

const set = JSON.parse(readFileSync(new URL('../data/sets/m6-storm-emerald.json', import.meta.url), 'utf8'));
const setMeta = { code: set.code as string, name_ko: set.name_ko as string, type: set.type as string };

function openBox(index: number): { cards: Card[]; event: OpeningEvent } {
  const result = simulateBox(set.cards, set.box_size, set.type, set.pack_size, `quota-${index}`, set.code);
  const cards = result.packs.flatMap((pack) => pack.cards);
  const event = createOpeningEvent({
    setMeta, unit: 'box', source: 'box-simulator', cards,
    boxCount: 1, packCount: set.box_size, krw: set.box_price_krw,
  });
  return { cards, event: { ...event, id: `legacy-${index}` } };
}

// 1) 이전 버전이 저장하던 형식(힛카드 전체 메타, 상한 없는 개별 기록)으로 한도 직전까지 채운다.
const legacyEvents: OpeningEvent[] = [];
let legacyChars = SESSION_STORAGE_KEY.length + 200;
let legacyCost = 0;
for (let index = 0; ; index += 1) {
  const { event } = openBox(index);
  const eventChars = JSON.stringify(event).length + 1;
  if (legacyChars + eventChars > QUOTA_CHARS - 300) break;
  legacyEvents.push(event);
  legacyChars += eventChars;
  legacyCost += event.krw;
}
const legacy: OpeningSession = {
  boxes: legacyEvents.length, packs: 0, cost: legacyCost, cards: [], openingEvents: legacyEvents,
};
storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(legacy));
// 같은 출처의 다른 기록이 남은 공간을 쓰고 있는 상황: 여유를 100자만 남긴다.
const FILLER_KEY = 'pokesim-kr-other-record';
storage.setItem(FILLER_KEY, 'x'.repeat(QUOTA_CHARS - storage.usedChars() - FILLER_KEY.length - 100));
const legacyBoxes = legacy.boxes;
assert.ok(legacyBoxes > 500, `legacy history should hold hundreds of boxes (got ${legacyBoxes})`);

const before = buildRecordSourceSnapshot(null as unknown as string);
const usedBefore = storage.usedChars();

// 2) 그 상태에서 새로 뽑은 SAR이 도감에 저장되어야 한다(이전 코드는 여기서 실패).
const sar = set.cards.find((card: Card) => card.rarity === 'SAR') as Card;
assert.ok(sar, 'test set must have a SAR');
addCardsToHitDex([sar], setMeta);
const dex = loadHitDex();
assert.ok(
  dex.entries.some((entry) => entry.cardNum === sar.card_num),
  'hit dex must be saved even when opening history fills localStorage',
);
assert.ok(storage.getItem(HIT_DEX_STORAGE_KEY), 'hit dex key must exist');

// 3) 압축 후에도 운 기록/서버 보관 합계(박스 수·금액·레어도 수·힛카드 장수)는 그대로여야 한다.
const after = buildRecordSourceSnapshot(null as unknown as string);
assert.deepEqual(after.o, before.o, 'per-set opening aggregates must be preserved after compaction');
const compacted = loadOpeningSession(null);
assert.equal(compacted.boxes, legacyBoxes);
assert.equal(compacted.openingEvents.reduce((sum, event) => sum + event.boxCount, 0), legacyBoxes);
assert.ok(storage.usedChars() < usedBefore / 2, 'compaction must free a substantial amount of space');

// 4) 이후 계속 박스를 열어도 개봉 기록은 일정 크기 안에 머물고, 도감 저장이 계속 성공해야 한다.
let session = compacted;
for (let index = 0; index < 1_200; index += 1) {
  const { cards, event } = openBox(100_000 + index);
  session = {
    boxes: session.boxes + 1,
    packs: session.packs,
    cost: session.cost + event.krw,
    // 새로고침 후처럼 최근 상세 카드만 메모리에 둔다.
    cards: [...session.cards, ...cards].slice(-3_000),
    openingEvents: [...session.openingEvents, { ...event, id: `new-${index}` }],
  };
  assert.equal(saveOpeningSession(session, null, { notify: false }), true, `box ${index} history save`);
  addCardsToHitDex(cards, setMeta);
}
const sessionChars = (storage.getItem(SESSION_STORAGE_KEY) ?? '').length;
assert.ok(sessionChars < 1_600_000, `opening history must stay bounded (got ${sessionChars} chars)`);
assert.ok(storage.usedChars() < QUOTA_CHARS * 0.6, 'storage must keep free room for the hit dex');
const finalSession = loadOpeningSession(null);
assert.equal(finalSession.boxes, legacyBoxes + 1_200);
assert.equal(
  finalSession.openingEvents.reduce((sum, event) => sum + event.boxCount, 0),
  legacyBoxes + 1_200,
  'event box totals must equal the all-time box count',
);
const finalSnapshot = buildRecordSourceSnapshot(null as unknown as string);
const sarHits = Object.values(finalSnapshot.o[set.code]?.b?.h ?? {}).reduce((sum, count) => sum + count, 0);
assert.ok(sarHits > 0, 'hit card counts must remain available for value luck');

console.log(JSON.stringify({
  legacyBoxes,
  usedBeforeChars: usedBefore,
  afterDexSaveChars: storage.usedChars(),
  sessionChars,
  dexEntries: loadHitDex().entries.length,
  status: 'passed',
}));
