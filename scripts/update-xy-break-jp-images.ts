#!/usr/bin/env tsx
/**
 * XY9~XY11 4세트의 카드 이미지를 일본 공식 카드 DB 고해상도 렌더링으로 교체한다.
 *
 * 한국 공식 CDN은 이 세트들을 206×288로만 제공해 512 변형이 흐리다. 예전 pokemonkorea.co.kr
 * 이미지(140×195)·TCGdex 한국어판(썬&문부터)에서도 더 큰 한국판 이미지를 찾지 못해(2026-12-23),
 * 일본 공식 DB(748×1044, BREAK는 가로 이미지)를 사용한다. 카드 텍스트는 일본어가 된다.
 *
 * - 대응 원장: data/manual/xy-break-jp-official-images-20261223.json (일본 번호 → 카드 ID)
 * - 한국판 트레이너 일부는 인쇄 번호 순서가 일본과 달라(예: 한국 066/078 메가캐처 = 일본 068),
 *   NUMBER_OVERRIDES로 카드 이름 기준 일본 번호에 대응한다.
 * - 일본 DB에 없는 UR(각 세트 마지막 번호)은 기존 이미지를 유지한다.
 * - 기존 한국 이미지 키는 _official_image_key에 보존하고, 저장된 개봉 기록용 별칭을
 *   frontend/lib/card-image-replacements.json에 추가한다.
 *
 *   pnpm --dir scripts exec tsx update-xy-break-jp-images.ts [--dry-run]
 * 이후: migrate-to-r2 --set <code> → optimize:images --set <code> → sync
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATE = '20261223';
const dryRun = process.argv.includes('--dry-run');

/** 한국 번호 → 같은 카드의 일본 번호 (한국 인쇄 번호와 일본 번호가 다른 트레이너). */
const NUMBER_OVERRIDES: Record<string, Record<number, number>> = {
  'xy9-rage-broken-heavens': { 73: 74, 74: 73 }, // 투혼의 샅바=闘魂のまわし, 파열벌룬=炸裂バルーン
  'xy10-awakening-psychic-king': {
    66: 68, // 메가캐처=メガキャッチャー
    68: 66, // 화석채굴키트=化石採掘キット
    69: 70, // 껍질화석 투구=こうらの化石 カブト
    70: 71, // 비밀의호박 프테라=ひみつのコハク プテラ
    71: 69, // 조개화석 암나이트=かいの化石 オムナイト
    72: 73, // 비튼스푼=ねじれたスプーン
    73: 72, // 에너지파우치=エネルギーポーチ
  },
  'xy11-explosive-fighter': { 49: 50, 50: 51, 51: 49 }, // 스페셜차지, 욕심쟁이주사위, 방패의화석 방패톱스
  'xy11-cruel-traitor': { 49: 50, 50: 51, 51: 49 }, // 스페셜차지, 욕심쟁이주사위, 발톱화석 아노딥스
};

interface ManifestEntry { id: number; name_jp?: string; image: string }
interface Manifest { sets: Record<string, Record<string, ManifestEntry>> }
interface SetCard {
  number: number;
  name_ko: string | null;
  image_url: string;
  [key: string]: unknown;
}

const manifest = JSON.parse(
  readFileSync(join(ROOT, 'data/manual/xy-break-jp-official-images-20261223.json'), 'utf8'),
) as Manifest;
const aliasPath = join(ROOT, 'frontend/lib/card-image-replacements.json');
const aliases = JSON.parse(readFileSync(aliasPath, 'utf8')) as Record<string, string>;

for (const [code, byJpNumber] of Object.entries(manifest.sets)) {
  const path = join(ROOT, 'data/sets', `${code}.json`);
  const set = JSON.parse(readFileSync(path, 'utf8')) as { cards: SetCard[] };
  const overrides = NUMBER_OVERRIDES[code] ?? {};
  let replaced = 0;
  const kept: string[] = [];

  for (const card of set.cards) {
    const jpNumber = overrides[card.number] ?? card.number;
    const source = byJpNumber[String(jpNumber)];
    if (!source) {
      kept.push(`${card.number} ${card.name_ko}`);
      continue;
    }
    const newKey = `external/${code}/jp-official-${DATE}/${String(card.number).padStart(3, '0')}.jpg`;
    if (card.image_url !== newKey) {
      if (card.image_url.startsWith('wmimages/')) {
        card._official_image_key ??= card.image_url;
        aliases[card.image_url] = newKey;
      }
      card.image_url = newKey;
    }
    card._image_source_url = source.image;
    card._image_source = `https://www.pokemon-card.com/card-search/details.php/card/${source.id}/regu/all`;
    card._image_language = 'ja';
    if (jpNumber !== card.number) card._image_jp_number = jpNumber;
    replaced += 1;
  }

  console.log(JSON.stringify({ code, replaced, kept }));
  if (!dryRun) writeFileSync(path, JSON.stringify(set, null, 2) + '\n');
}

if (!dryRun) writeFileSync(aliasPath, JSON.stringify(aliases, null, 2) + '\n');
