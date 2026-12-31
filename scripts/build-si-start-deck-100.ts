#!/usr/bin/env tsx
/**
 * 소드&실드 「스타트 덱 100」(SI) 세트 마무리.
 *
 * 1) `collect -- --set si-start-deck-100 --search-text "스타트 덱 100" --asset-prefix SI`로 받은
 *    한국 공식 DB 카드(001~414 + 기본 에너지)에 V=RR, VMAX=RRR 레어도를 붙인다(공식 DB에 레어도 표기 없음).
 * 2) 한국 공식 DB에 없는 SR/UR 사양 8장(415~422)을 일본판 이미지로 보강한다.
 *    이름은 같은 카드의 한국 일반판 공식명, 번호는 나무위키 한국판 덱 리스트·일본 공식 DB.
 * 3) data/manual/si-start-deck-100-decks.json(덱별 핵심 카드)에서 덱마다 대표카드 1장을 골라
 *    start_deck 메타를 만든다. 101번 시크릿 덱은 핵심 카드 5장 전부.
 *
 *   pnpm --dir scripts build:si-start-deck-100
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = 'si-start-deck-100';
const SET_PATH = join(ROOT, 'data/sets', `${CODE}.json`);
const LEDGER_PATH = join(ROOT, 'data/manual', `${CODE}-decks.json`);
const TODAY = '2026-12-31';
const OFFICIAL_PREFIX = 'BS2022003';
const SECRET_PREFIX = 'JP2022SI';
const SPECIAL_DECK_NO = 101;
// 일본판 비공식 집계(1%) 차용. 한국판 101번 덱 확률은 비공개.
const SPECIAL_DECK_RATE = 0.01;

interface Card {
  card_num: string;
  number: number | null;
  name_ko: string | null;
  rarity: string | null;
  card_type: string | null;
  subtype: string | null;
  hp: number | null;
  type: string | null;
  image_url: string;
  [key: string]: unknown;
}

interface Ledger {
  decks: Record<string, { key_cards: Array<{ number: number; name: string; jp_price_jpy: number | null }>; source: string }>;
}

interface Secret {
  number: number;
  rarity: 'SR' | 'UR';
  regular: number;
  name_jp: string;
  image: string;
  imageSource: string;
}

const JP_IMG = 'https://www.pokemon-card.com/assets/images/card_images/large/SI';
const JP_DETAIL = 'https://www.pokemon-card.com/card-search/details.php/card';
const FA_IMG = 'https://makeshop-multi-images.akamaized.net/fullpokemon/itemimages';
const SECRETS: Secret[] = [
  { number: 415, rarity: 'SR', regular: 129, name_jp: 'ピカチュウV', image: `${JP_IMG}/041011_P_PIKACHIXYUUV.jpg`, imageSource: `${JP_DETAIL}/41011/regu/all` },
  { number: 416, rarity: 'SR', regular: 174, name_jp: 'グランブルV', image: `${JP_IMG}/041012_P_GURANBURUV.jpg`, imageSource: `${JP_DETAIL}/41012/regu/all` },
  { number: 417, rarity: 'SR', regular: 313, name_jp: 'ザマゼンタV', image: `${JP_IMG}/041013_P_ZAMAZENTAV.jpg`, imageSource: `${JP_DETAIL}/41013/regu/all` },
  { number: 418, rarity: 'SR', regular: 403, name_jp: 'ジュン', image: `${JP_IMG}/041014_T_JIXYUN.jpg`, imageSource: `${JP_DETAIL}/41014/regu/all` },
  { number: 419, rarity: 'SR', regular: 391, name_jp: 'マリィのプライド', image: `${JP_IMG}/041015_T_MARIINOPURAIDO.jpg`, imageSource: `${JP_DETAIL}/41015/regu/all` },
  // 일본 공식 DB에 UR 사양이 없어 FullAhead 상품 이미지(약 286×400)를 쓴다.
  { number: 420, rarity: 'UR', regular: 169, name_jp: 'ガラル フリーザーV', image: `${FA_IMG}/000000019285_qhvD1z6.jpg`, imageSource: 'https://pokemon-card-fullahead.com/shopdetail/000000019285/' },
  { number: 421, rarity: 'UR', regular: 217, name_jp: 'ガラル サンダーV', image: `${FA_IMG}/000000019286_IvTrDdk.jpg`, imageSource: 'https://pokemon-card-fullahead.com/shopdetail/000000019286/' },
  { number: 422, rarity: 'UR', regular: 254, name_jp: 'ガラル ファイヤーV', image: `${FA_IMG}/000000019287_Hi4yfP6.jpg`, imageSource: 'https://pokemon-card-fullahead.com/shopdetail/000000019287/' },
];

const RARITY_RANK: Record<string, number> = { UR: 4, SR: 3, RRR: 2, RR: 1 };

function officialRarity(card: Card): string | null {
  if (card.card_type !== '포켓몬' || !card.name_ko) return null;
  if (/ VMAX$/.test(card.name_ko)) return 'RRR';
  if (/ V$/.test(card.name_ko)) return 'RR';
  return null;
}

function cardNumFor(number: number): string {
  return number > 414 ? `${SECRET_PREFIX}${number}` : `${OFFICIAL_PREFIX}${String(number).padStart(3, '0')}`;
}

function main() {
  const set = JSON.parse(readFileSync(SET_PATH, 'utf8'));
  const ledger: Ledger = JSON.parse(readFileSync(LEDGER_PATH, 'utf8'));

  // 재실행해도 같은 결과가 나오도록 보강 카드를 먼저 뺀다.
  const official: Card[] = set.cards.filter((card: Card) => !card.card_num.startsWith(SECRET_PREFIX));
  for (const card of official) {
    if (card.card_num.startsWith(OFFICIAL_PREFIX)) card.rarity = officialRarity(card);
  }
  const byNumber = new Map(official.filter((card) => card.number !== null).map((card) => [card.number, card]));

  const secrets: Card[] = SECRETS.map((secret) => {
    const regular = byNumber.get(secret.regular);
    if (!regular?.name_ko) throw new Error(`regular print #${secret.regular} missing for #${secret.number}`);
    return {
      card_num: cardNumFor(secret.number),
      number: secret.number,
      name_ko: regular.name_ko,
      rarity: secret.rarity,
      card_type: regular.card_type,
      subtype: null,
      hp: regular.hp,
      type: regular.type,
      image_url: secret.image,
      _source: 'https://namu.wiki/w/소드&실드 스타트 덱 100/덱 리스트 (한국판 번호), 한국 공식 DB 미등록',
      _fetched_at: TODAY,
      _manual: true,
      _image_language: 'jp',
      _image_source: secret.imageSource,
      name_jp: secret.name_jp,
      _name_ko_source: `한국 공식 DB 일반판 ${regular.card_num}`,
    };
  });

  const cards = [...official, ...secrets].sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999));
  const byNum = new Map(cards.filter((card) => card.number !== null).map((card) => [card.number, card]));

  const pickRepresentative = (deckNo: number): string => {
    const keyCards = ledger.decks[deckNo]?.key_cards ?? [];
    const ranked = keyCards
      .map((key) => ({ key, card: byNum.get(key.number) }))
      .filter((entry): entry is { key: typeof entry.key; card: Card } => {
        if (!entry.card) throw new Error(`deck ${deckNo}: card #${entry.key.number} missing`);
        if (entry.card.name_ko !== entry.key.name) throw new Error(`deck ${deckNo}: #${entry.key.number} name ${entry.card.name_ko} != ${entry.key.name}`);
        return true;
      })
      .sort((a, b) =>
        (RARITY_RANK[b.card.rarity ?? ''] ?? 0) - (RARITY_RANK[a.card.rarity ?? ''] ?? 0)
        || (b.key.jp_price_jpy ?? 0) - (a.key.jp_price_jpy ?? 0)
        || a.key.number - b.key.number);
    if (ranked.length === 0) throw new Error(`deck ${deckNo}: no key cards`);
    return ranked[0].card.card_num;
  };

  const repCardNums = Array.from({ length: 100 }, (_, index) => pickRepresentative(index + 1));
  const specialRepCardNums = (ledger.decks[SPECIAL_DECK_NO]?.key_cards ?? []).map((key) => cardNumFor(key.number));

  set.cards = cards;
  set.fullahead_shop_code = 'si';
  // FullAhead는 미러(キラ)를 같은 번호로 팔아 최고가가 미러로 잡힌다. 미러는 시뮬하지 않으므로 뺀다.
  set.fullahead_exclude_mirror = true;
  set.start_deck = {
    deck_count: 101,
    special_deck_no: SPECIAL_DECK_NO,
    special_deck_rate: SPECIAL_DECK_RATE,
    rep_card_nums: repCardNums,
    special_rep_card_nums: specialRepCardNums,
    disclaimer_ko: '덱 구성은 한국판 덱 리스트·일본 공식 덱 리스트 기준이며, 대표카드는 덱의 최고 등급 카드입니다. 101번 시크릿 덱 확률(1%)은 일본판 비공식 집계를 빌린 추정치이고 미러 사양은 반영하지 않았습니다.',
    _source: '덱별 핵심 카드: data/manual/si-start-deck-100-decks.json(나무위키 한국판 덱 리스트 + 일본 공식 덱 리스트 이미지). 대표카드 = 등급(UR>SR>VMAX>V) → 일본 참고가 순. 101번 덱 1%는 일본판 비공식 집계 차용(한국판 비공개).',
    _estimated_at: TODAY,
  };
  set._notes = '소드&실드 스타트 덱 100. 한국 공식 DB(SI, BS2022003) 001~414 + 기본 에너지. 공식 DB에 레어도 표기가 없어 V=RR, VMAX=RRR로 붙였다. SR/UR 사양 415~422는 한국 공식 DB 미등록이라 일본판 이미지로 보강(이름은 한국 일반판 공식명). 101번 시크릿 덱 확률은 추정.';

  writeFileSync(SET_PATH, JSON.stringify(set, null, 2) + '\n', 'utf8');

  const rarityOf = (num: string) => byNum.get(Number(num.slice(-3)))?.rarity ?? 'null';
  const counts: Record<string, number> = {};
  for (const num of repCardNums) counts[rarityOf(num)] = (counts[rarityOf(num)] ?? 0) + 1;
  console.log(`cards=${cards.length} (official ${official.length} + secret ${secrets.length})`);
  console.log(`normal representatives by rarity: ${JSON.stringify(counts)}`);
  console.log(`special deck: ${specialRepCardNums.map((num) => byNum.get(Number(num.slice(-3)))?.name_ko).join(', ')}`);
}

main();
