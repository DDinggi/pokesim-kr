#!/usr/bin/env tsx
/**
 * 파동시커(M7) 일본판 기반 임시 세트 생성.
 * 한국 공식 DB 등록(2026-12-23 예정) 전 구조를 먼저 만들기 위한 스크립트.
 * - 번호·희귀도·이미지: yuyu-tei m07 (일본판)
 * - 한국어 이름: data/manual/m7-wave-seeker-ko-names.json (검증 상태 포함)
 * 한국 공식 카드가 등록되면 `collect --merge-by-number`로 한국 이름·이미지로 교체한다.
 *
 *   pnpm --dir scripts build:m7
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = 'm7-wave-seeker';
const TODAY = '2026-12-11';
const UA = 'Mozilla/5.0 (compatible; pokesim-kr-bot/1.0)';

interface NameRow { number: number; rarity_jp: string; name_ko: string; name_jp: string; status: string; note: string }

// 번호 구간으로 카드 종류를 정한다(일본판 구성: 74~78 U, 99~107 SR, 112~113 SAR 중 트레이너/에너지).
function cardType(n: number): '포켓몬' | '트레이너' | '에너지' {
  if ((n >= 74 && n <= 78) || (n >= 99 && n <= 104) || n === 112 || n === 113) return '트레이너';
  if (n >= 105 && n <= 107) return '에너지';
  return '포켓몬';
}

async function main() {
  const names: { cards: NameRow[] } = JSON.parse(readFileSync(join(ROOT, 'data/manual/m7-wave-seeker-ko-names.json'), 'utf8'));
  const html = await (await fetch('https://yuyu-tei.jp/sell/poc/s/m07', { headers: { 'User-Agent': UA } })).text();
  const re = /<img[^>]*src="(https:\/\/card\.yuyu-tei\.jp\/poc\/[^"]+\/(\d{5})\.jpg)"[^>]*alt="\s*(\d{3})\/\d+\s+([A-Z-]+)\s+([^"]+?)\s*"/g;
  const yy = new Map<string, { src: string; rarity: string; jp: string }>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) yy.set(`${Number(m[3])}|${m[4]}`, { src: m[1].replace('/100_140/', '/front/'), rarity: m[4], jp: m[5].trim() });

  const cards = names.cards.map((n) => {
    const y = yy.get(`${n.number}|${n.rarity_jp}`);
    if (!y) throw new Error(`yuyu-tei 미발견: ${n.number} ${n.rarity_jp}`);
    const rarity = y.rarity === 'MUR' ? 'UR' : y.rarity;
    const id = `JP2026M7${String(n.number).padStart(3, '0')}`;
    return {
      card_num: id, number: n.number, name_ko: n.name_ko, rarity,
      card_type: cardType(n.number), subtype: null, hp: null, type: null,
      image_url: `external/${CODE}/jp-${TODAY.replace(/-/g, '')}/${String(n.number).padStart(3, '0')}.jpg`,
      _source: 'https://yuyu-tei.jp/sell/poc/s/m07',
      _image_source_url: y.src,
      _fetched_at: TODAY, _manual: true, _jp_number: n.number, _image_language: 'jp',
      name_jp: y.jp, _name_ko_status: n.status, _name_ko_note: n.note,
    };
  });
  const rarities = ['C', 'U', 'R', 'RR', 'AR', 'SR', 'SAR', 'UR'];
  const out = {
    $schema: '../schemas/set.schema.json', code: CODE,
    name_ko: 'MEGA 확장팩 「파동시커」', name_en: null, name_jp: '拡張パック「ハドウシーカー」',
    series: 'MEGA', type: 'expansion', release_date: '2026-12-23',
    box_size: 30, pack_size: 5, box_price_krw: 45000, pack_price_krw: 1500,
    rarities, fullahead_shop_code: 'm7',
    _source: 'pokemoncard.co.kr/card/1004 (상품), yuyu-tei m07 (일본판 카드/이미지)',
    _fetched_at: TODAY,
    _notes: '한국 공식 DB 등록 전 일본판 기반 임시 구성. 한국 이름은 data/manual/m7-wave-seeker-ko-names.json의 검증 상태를 따른다. 12/23 이후 collect --merge-by-number로 한국 이름·이미지 교체 필요. 한국판 공식 봉입률은 비공개.',
    image_cdn_base: 'https://cards.image.pokemonkorea.co.kr/data/',
    box_guarantees: {
      rules: [
        { rarity: 'AR', min: 3, max: 3 },
        { rarity: 'RR', min: 4, max: 4 },
        { rarity: 'Non-support Trainer/Energy SR', kind: 'mega-fixed-sr', min: 1, max: 1 },
        { rarity: 'Pokemon/Support SR/SAR/MUR', kind: 'mega-main-high', min: 1, max: 2 },
      ],
      _source: '한국 공식 봉입률은 비공개. 일본판 120박스 개봉 집계(lifematome.blog Pokelog 시리즈: SAR 32장=26.67%, MUR 2장=1.67%, AR 3장·RR 4장 고정)를 차용한 잠정 추정치. 같은 출처의 다른 페이지는 SAR 24장 또는 약 6박스당 1장으로 서로 다르게 요약돼 불일치가 해소되지 않았다. 단일 출처·단일 개봉자이며 로트/재판 여부 불명. 추가 SR 10%·비서포트 SR 1장 고정은 기존 MEGA 모델(D-145/D-146)을 따른다. 한국판 박스 구성(30팩×5장, 45,000원)은 pokemoncard.co.kr/card/1004 공식 상품 페이지. 원장: data/manual/m7-wave-seeker-jp-opening-evidence-20261211.json',
      _sample_size: 120,
      _estimated_at: TODAY,
    },
    pack_slots: [], cards,
  };
  writeFileSync(join(ROOT, 'data/sets', `${CODE}.json`), JSON.stringify(out, null, 2) + '\n');
  const c: Record<string, number> = {}; cards.forEach((x) => (c[x.rarity] = (c[x.rarity] ?? 0) + 1));
  console.log(cards.length, c);
}
main().catch((e) => { console.error(e); process.exit(1); });
