#!/usr/bin/env tsx
/**
 * 파동시커(M7) 임시 일본판 이미지를 워터마크 없는 출처로 교체한다.
 *
 * - 기본 001~078: 일본 공식 카드 DB(pokemon-card.com) 렌더링 이미지(868×1212)
 * - AR/SR/SAR/MUR 079~114: 일본 공식 DB에 아직 없어 FullAhead 상품 이미지(약 286×400)를 사용한다.
 *   해상도가 낮으므로 한국 공식 이미지가 등록되면 교체한다.
 * 기존 yuyu-tei 이미지는 판매처 워터마크가 있고 홀로 스캔이 어두워 사용하지 않는다.
 *
 *   pnpm --dir scripts exec tsx update-m7-wave-seeker-images.ts [--dry-run]
 * 이후: migrate-to-r2 → optimize:images → sync
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = 'm7-wave-seeker';
const DATE = '20261211';
const UA = 'Mozilla/5.0';
const dryRun = process.argv.includes('--dry-run');
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface SetCard {
  number: number;
  rarity: string | null;
  image_url: string;
  price_source?: string | null;
  _image_source_url?: string;
  _image_source?: string;
  [key: string]: unknown;
}

async function officialBaseImages(): Promise<Map<number, { url: string; id: number }>> {
  const result = new Map<number, { url: string; id: number }>();
  let miss = 0;
  for (let id = 50850; id <= 51060 && miss < 25; id += 1) {
    const response = await fetch(`https://www.pokemon-card.com/card-search/details.php/card/${id}/regu/all`, { headers: { 'User-Agent': UA } });
    const html = await response.text();
    const image = html.match(/card_images\/large\/(M7\/[^"]+)/)?.[1];
    const number = html.match(/(\d{3})&nbsp;\/&nbsp;078/)?.[1];
    if (!image || !number) { miss += 1; continue; }
    miss = 0;
    result.set(Number(number), { url: `https://www.pokemon-card.com/assets/images/card_images/large/${image}`, id });
    await sleep(250);
  }
  return result;
}

async function fullaheadImage(shopUrl: string): Promise<string | null> {
  const productId = shopUrl.match(/shopdetail\/(\d+)\//)?.[1];
  if (!productId) return null;
  const html = await (await fetch(shopUrl, { headers: { 'User-Agent': UA } })).text();
  const re = new RegExp(`https://makeshop-multi-images\\.akamaized\\.net/fullpokemon/itemimages/${productId}_[A-Za-z0-9]+\\.jpg`);
  return html.match(re)?.[0] ?? null;
}

async function main() {
  const path = join(ROOT, 'data/sets', `${CODE}.json`);
  const set = JSON.parse(readFileSync(path, 'utf8')) as { cards: SetCard[] };
  const official = await officialBaseImages();
  let base = 0;
  let high = 0;
  const failed: number[] = [];

  for (const card of set.cards) {
    const padded = String(card.number).padStart(3, '0');
    if (card.number <= 78) {
      const source = official.get(card.number);
      if (!source) { failed.push(card.number); continue; }
      card._image_source_url = source.url;
      card._image_source = `https://www.pokemon-card.com/card-search/details.php/card/${source.id}/regu/all`;
      card.image_url = `external/${CODE}/jp-official-${DATE}/${padded}.jpg`;
      base += 1;
      continue;
    }

    const shopUrl = card.price_source?.match(/https:\/\/pokemon-card-fullahead\.com\/shopdetail\/[^;\s]+/)?.[0];
    const image = shopUrl ? await fullaheadImage(shopUrl) : null;
    await sleep(400);
    if (!image) { failed.push(card.number); continue; }
    card._image_source_url = image;
    card._image_source = shopUrl;
    card.image_url = `external/${CODE}/fullahead-${DATE}/${padded}.jpg`;
    high += 1;
  }

  console.log(JSON.stringify({ base, high, failed }));
  if (failed.length > 0) throw new Error(`이미지 출처를 찾지 못한 카드: ${failed.join(',')}`);
  if (!dryRun) writeFileSync(path, JSON.stringify(set, null, 2) + '\n');
}

main().catch((error) => { console.error(error); process.exit(1); });
