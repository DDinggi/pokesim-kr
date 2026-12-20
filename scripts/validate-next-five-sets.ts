/** Regression samples test the implementation, not real-world pull rates. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import simulatorDefault from '../frontend/lib/simulator.ts';
import newSetsDefault from '../frontend/lib/newSets.ts';
import modelDefault from '../frontend/lib/simulation/model.ts';
import luckDefault from '../frontend/lib/luck.ts';
import type { SetMeta } from '../frontend/lib/types.ts';

const { simulateBox, simulatePack } = simulatorDefault as unknown as typeof import('../frontend/lib/simulator.ts');
const { NEW_SIM_SET_CODES, sortNewSimSetsFirst } = newSetsDefault as unknown as typeof import('../frontend/lib/newSets.ts');
const { getStandardSvSetRate, getStandardHighMean, getStandardRrMean } = modelDefault as unknown as typeof import('../frontend/lib/simulation/model.ts');
const { summarizeLuckEvent } = luckDefault as unknown as typeof import('../frontend/lib/luck.ts');

const root = resolve(import.meta.dirname, '..');
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');
const close = (a: number, b: number, tolerance: number, label = '') => assert.ok(Math.abs(a - b) < tolerance, `${label} ${a} != ${b} +/- ${tolerance}`);
const BOXES = 3000;
const PACKS = 40000;

const xyCodes = ['xy9-rage-broken-heavens', 'xy10-awakening-psychic-king', 'xy11-explosive-fighter', 'xy11-cruel-traitor'] as const;
const expected: Record<string, { cards: number; product: number; boxPrice: number }> = {
  's7d-skyscraping-perfect': { cards: 90, product: 380, boxPrice: 30000 },
  'xy9-rage-broken-heavens': { cards: 89, product: 62, boxPrice: 15000 },
  'xy10-awakening-psychic-king': { cards: 88, product: 65, boxPrice: 15000 },
  'xy11-explosive-fighter': { cards: 59, product: 83, boxPrice: 15000 },
  'xy11-cruel-traitor': { cards: 59, product: 83, boxPrice: 15000 },
};

const index = JSON.parse(read('data/sets-index.json'));
const page = read('frontend/app/page.tsx');
assert.deepEqual(sortNewSimSetsFirst([{ code: 'xy8-red-flash' }, { code: 'm7-wave-seeker' }, { code: 'xy9-rage-broken-heavens' }]).map(s => s.code),
  ['xy9-rage-broken-heavens', 'm7-wave-seeker', 'xy8-red-flash']);

for (const [code, spec] of Object.entries(expected)) {
  const source = read(`data/sets/${code}.json`);
  assert.equal(source, read(`frontend/public/sets/${code}.json`), `${code}: public copy out of sync`);
  const set = JSON.parse(source) as SetMeta & { box_guarantees: { _source: string } };
  assert.equal(set.cards.length, spec.cards, `${code}: card count`);
  assert.equal(new Set(set.cards.map(c => c.card_num)).size, set.cards.length);
  assert.deepEqual(set.cards.map(c => c.number).sort((a, b) => (a ?? 0) - (b ?? 0)), Array.from({ length: spec.cards }, (_, i) => i + 1));
  assert.ok(set.cards.every(c => c.name_ko && !/\?|[぀-ヿ]/.test(c.name_ko)), `${code}: broken or Japanese name`);
  assert.equal(set.box_size, 30); assert.equal(set.pack_size, 5); assert.equal(set.box_price_krw, spec.boxPrice);
  assert.ok(set.box_guarantees._source.includes(`pokemoncard.co.kr/card/${spec.product}`));
  assert.ok(index.active_sets.includes(code));
  assert.ok(NEW_SIM_SET_CODES.includes(code as never));
  assert.ok(existsSync(resolve(root, `frontend/public/boxes/${code}.png`)), `${code}: box image`);
  assert.ok(existsSync(resolve(root, `frontend/public/boxes/thumbs/${code}.webp`)), `${code}: box thumbnail`);
  const high = set.cards.filter(c => ['SR', 'HR', 'UR'].includes(c.rarity ?? ''));
  assert.ok(high.every(c => (c.price_ref_krw ?? 0) > 0 && c.price_confidence === 'source'), `${code}: unpriced high card`);
  assert.ok(set.luck_value_ref, `${code}: luck_value_ref missing`);

  const rate = getStandardSvSetRate(code)!;
  assert.ok(rate, `${code}: no standard rate`);
  const isXy = (xyCodes as readonly string[]).includes(code);
  const highKeys = isXy ? ['SR', 'UR'] : ['SR', 'HR', 'UR'];
  const seenBox = new Set<string>(), seenPack = new Set<string>();
  let highTotal = 0, rrTotal = 0, observed = 0, expectedScore = 0;
  for (let i = 0; i < BOXES; i++) {
    const seed = `next-five-box-${code}-${i}`;
    const box = simulateBox(set.cards, 30, set.type, 5, seed, code);
    assert.equal(box.packs.length, 30);
    const cards = box.packs.flatMap(p => { assert.equal(p.cards.length, 5); return p.cards; });
    const highCount = cards.filter(c => highKeys.includes(c.rarity ?? '')).length;
    const rrCount = cards.filter(c => c.rarity === 'RR').length;
    if (isXy) {
      assert.ok(highCount <= 1);
      assert.equal(rrCount + highCount, 4, `${code}: RR+SR/UR must be 4`);
      assert.equal(cards.filter(c => ['R', 'RR', 'SR', 'UR'].includes(c.rarity ?? '')).length, 15);
    } else {
      assert.ok(highCount >= 1 && highCount <= 2);
    }
    highTotal += highCount; rrTotal += rrCount;
    cards.forEach(c => seenBox.add(c.card_num));
    const summary = summarizeLuckEvent(cards, { setCode: code, boxes: 1, packs: 0, boxSize: 30, topPerBox: 0, sarPerBox: 0 }, set);
    observed += summary.observedScore!; expectedScore += summary.expectedScore!;
    if (i === 0) close(summary.scoreDistribution!.reduce((n, v) => n + v.probability, 0), 1, 1e-9, `${code} dist`);
    if (i < 3) assert.deepEqual(box, simulateBox(set.cards, 30, set.type, 5, seed, code), `${code}: seed replay`);
  }
  close(highTotal / BOXES, getStandardHighMean(rate) + rate.extraHighRate, 0.05, `${code} high`);
  close(rrTotal / BOXES, getStandardRrMean(rate), 0.08, `${code} rr`);
  close(observed / BOXES, expectedScore / BOXES, 0.1, `${code} luck`);
  let packHigh = 0;
  for (let i = 0; i < PACKS; i++) {
    const { pack } = simulatePack(set.cards, set.type, 5, `next-five-pack-${code}-${i}`, code);
    assert.equal(pack.cards.length, 5);
    for (const c of pack.cards) {
      seenPack.add(c.card_num);
      if (highKeys.includes(c.rarity ?? '')) packHigh++;
    }
  }
  close(packHigh / PACKS * 30, highTotal / BOXES, 0.1, `${code} pack high`);
  for (const c of set.cards) {
    assert.ok(seenBox.has(c.card_num), `${code}: unreachable in box ${c.number} ${c.name_ko}`);
    assert.ok(seenPack.has(c.card_num), `${code}: unreachable in pack ${c.number} ${c.name_ko}`);
  }
  assert.ok(page.includes(`/public/sets/${code}.json`), `${code}: not imported in page.tsx`);
  console.log(`${code}: ${set.cards.length} cards, high/box ${(highTotal / BOXES).toFixed(3)}, RR/box ${(rrTotal / BOXES).toFixed(3)}, ${BOXES} boxes / ${PACKS} packs reachable`);
}
