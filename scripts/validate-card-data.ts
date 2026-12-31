#!/usr/bin/env tsx

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const DATA_SETS_DIR = join(REPO_ROOT, "data", "sets");
const PUBLIC_SETS_DIR = join(REPO_ROOT, "frontend", "public", "sets");
const SETS_INDEX = join(REPO_ROOT, "data", "sets-index.json");

const KNOWN_RARITIES = new Set([
  "C",
  "U",
  "R",
  "RR",
  "RRR",
  "S",
  "A",
  "25TH",
  "S8AP",
  "K",
  "PR",
  "CHR",
  "TR",
  "ACE",
  "AR",
  "CHR",
  "SR",
  "SSR",
  "CSR",
  "HR",
  "H",
  "SAR",
  "MA",
  "UR",
  "GRA",
  "BWR",
  "FUR",
  "RGB",
  "REPRINT",
]);
const HIGH_RARITIES = new Set(["RGB", "RRR", "S", "A", "25TH", "S8AP", "K", "PR", "CHR", "TR", "ACE", "AR", "REPRINT", "SR", "SSR", "CSR", "HR", "H", "SAR", "MA", "UR", "GRA", "BWR", "FUR"]);
const START_DECK_100_REP_NUMBERS = [
  85, 204, 437, 146, 68, 18, 151, 94, 185, 204,
  3, 470, 380, 374, 169, 192, 746, 208, 750, 68,
  290, 82, 205, 259, 764, 437, 227, 284, 370, 351,
  42, 765, 113, 753, 287, 129, 747, 68, 147, 755,
  756, 297, 154, 126, 758, 380, 82, 425, 312, 71,
  77, 512, 353, 227, 744, 169, 429, 77, 749, 36,
  364, 394, 237, 759, 192, 378, 38, 514, 82, 754,
  64, 227, 132, 751, 192, 478, 752, 282, 222, 757,
  486, 85, 743, 203, 44, 284, 380, 583, 748, 113,
  208, 22, 745, 18, 760, 149, 284, 77, 126, 233,
];
const START_DECK_100_SPECIAL_REP_NUMBERS = [761, 762, 763];
const START_DECK_100_GOLD_REP_NUMBERS = [766];
const START_DECK_100_AR_NUMBERS = Array.from({ length: 14 }, (_, index) => 743 + index);
const START_DECK_100_NORMAL_RARITY_COUNTS: Record<string, number> = {
  RR: 80,
  AR: 14,
  SR: 4,
  SAR: 2,
};

interface CardEntry {
  card_num?: string;
  number?: number | null;
  name_ko?: string | null;
  rarity?: string | null;
  card_type?: string | null;
  subtype?: string | null;
  image_url?: string | null;
}

interface SetJson {
  code?: string;
  name_ko?: string;
  series?: string;
  type?: string;
  rarities?: string[];
  cards?: CardEntry[];
  start_deck?: StartDeckMeta;
  box_size?: number;
  bundle_components?: Array<{ set_code?: string; pack_count?: number }>;
}

interface StartDeckMeta {
  deck_count?: number;
  special_deck_no?: number;
  special_deck_rate?: number;
  gold_deck_no?: number;
  gold_deck_rate?: number;
  rep_card_nums?: string[];
  special_rep_card_nums?: string[];
  gold_rep_card_nums?: string[];
}

interface SetsIndex {
  active_sets?: string[];
  planned_sets?: string[];
}

type Level = "error" | "warn" | "info";

interface Finding {
  level: Level;
  set: string;
  message: string;
}

const argv = process.argv.slice(2);
const targetSet = readArg("--set");
const jsonOutput = argv.includes("--json");
const strict = argv.includes("--strict");

const findings: Finding[] = [];
const ALLOWED_EXTERNAL_IMAGE_PREFIXES = [
  "https://www.pokemon-card.com/assets/images/card_images/",
  "https://primary.jwwb.nl/public/",
];

main();

function main() {
  const index = readJson<SetsIndex>(SETS_INDEX);
  const activeSets = new Set(index.active_sets ?? []);
  const plannedSets = new Set(index.planned_sets ?? []);
  const files = readdirSync(DATA_SETS_DIR)
    .filter((file) => file.endsWith(".json"))
    .filter((file) => !targetSet || file === `${targetSet}.json`)
    .sort();

  for (const file of files) {
    validateSet(file, activeSets, plannedSets);
  }

  for (const setCode of activeSets) {
    const filePath = join(DATA_SETS_DIR, `${setCode}.json`);
    if (!existsSync(filePath)) {
      add("error", setCode, "active_sets에 있지만 data/sets 파일이 없습니다.");
    }
  }

  if (jsonOutput) {
    console.log(JSON.stringify(findings, null, 2));
  } else {
    printFindings(findings);
  }

  const hasError = findings.some((finding) => finding.level === "error");
  const hasWarning = findings.some((finding) => finding.level === "warn");

  if (hasError || (strict && hasWarning)) {
    process.exitCode = 1;
  }
}

function validateSet(file: string, activeSets: Set<string>, plannedSets: Set<string>) {
  const filePath = join(DATA_SETS_DIR, file);
  const setCode = file.replace(/\.json$/, "");
  const set = readJson<SetJson>(filePath);
  const cards = set.cards ?? [];
  const isActive = activeSets.has(setCode);
  const isPlanned = plannedSets.has(setCode);
  const rarityCounts = countBy(cards, (card) => card.rarity ?? "__null__");
  const highCount = cards.filter((card) => card.rarity && HIGH_RARITIES.has(card.rarity)).length;
  const isBundle = set.type === "bundle";
  const isReviewedPokekyun = setCode === 'cp3-pokekyun-collection'
    && cards.length === 32 && rarityCounts.C === 13 && rarityCounts.U === 12 && rarityCounts.RR === 7
    && Array.from({ length: 32 }, (_, index) => index + 1).every(number => cards.some(card => card.number === number))
    && cards.filter(card => card.rarity === 'RR').every(card => [6, 7, 10, 19, 20, 25, 26].includes(card.number ?? -1));
  if (setCode === 'cp3-pokekyun-collection' && !isReviewedPokekyun) {
    add('error', setCode, '한국 공식 CP3 구성(C13/U12/RR7, RR 006/007/010/019/020/025/026, SR0)과 다릅니다.');
  }
  const isReviewedDetectiveKorean = setCode === "smp2-detective-pikachu"
    && cards.length === 45
    && rarityCounts.C === 30 && rarityCounts.U === 12 && rarityCounts.RR === 3
    && cards.filter((card) => card.subtype === '미러').length === 21
    && cards.filter((card) => card.subtype !== '미러').length === 24
    && Array.from({ length: 24 }, (_, index) => index + 1).every((number) => (
      cards.some((card) => card.number === number && card.subtype !== '미러')
    ))
    && cards.every((card) => typeof card.number === 'number' && card.number >= 1 && card.number <= 24
      && ['C', 'U', 'RR'].includes(card.rarity ?? ''));

  if (setCode === 'smp2-detective-pikachu' && !isReviewedDetectiveKorean) {
    add('error', setCode, '검토된 한국판 구성(기본 24종 + C/U 미러 21종, C30/U12/RR3, SR0)과 다릅니다. 일본 전용 요시다 경위 SR 및 구성 변경을 재검토하세요.');
  }

  if (set.code !== setCode) {
    add("error", setCode, `code 필드(${set.code ?? "없음"})가 파일명과 다릅니다.`);
  }

  if (isActive && cards.length === 0 && !isBundle) {
    add("error", setCode, "active_sets에 있는데 cards가 비어 있습니다.");
  } else if (!isActive && cards.length === 0 && !isBundle) {
    add("info", setCode, "placeholder 세트입니다. active_sets에 넣기 전 카드 수집이 필요합니다.");
  }

  // 스타트 덱(starter)은 카드에 rarity 표기가 없는 구축 덱 제품이라 고레어/UR 검사를 건너뛴다.
  const isStarter = set.type === "starter";

  if (!isStarter && !isBundle && cards.length > 0 && highCount === 0) {
    if (isReviewedPokekyun) {
      add('info', setCode, '한국 공식 CP3 32종(C13/U12/RR7)을 확인했습니다. 피카츄와 풀아트 EX도 RR이며 SR/UR은 없습니다.');
    } else if (isReviewedDetectiveKorean) {
      add('info', setCode, '한국판 공식 24종 + C/U 미러 21종 구성을 확인했습니다. 일본 전용 SR은 한국판 풀에 포함하지 않습니다.');
    } else {
      const level: Level = isActive ? "warn" : "info";
      add(level, setCode, "AR/SR/SAR/UR/BWR 등 고레어 카드가 하나도 없습니다.");
    }
  }

  if (!isStarter && !isBundle && isMegaSet(set, setCode) && setCode !== "m6a-30th-celebration" && cards.length > 0 && !rarityCounts.UR) {
    add("warn", setCode, "MEGA 세트인데 UR(MUR 정규화) 카드가 없습니다. MUR 누락 가능성이 큽니다.");
  }

  if ((setCode === "sv11a-white-flare" || setCode === "sv11b-black-bolt") && rarityCounts.BWR !== 1) {
    add("warn", setCode, `BWR 기대값은 1장인데 현재 ${rarityCounts.BWR ?? 0}장입니다.`);
  }

  for (const rarity of Object.keys(rarityCounts)) {
    if (rarity !== "__null__" && !KNOWN_RARITIES.has(rarity)) {
      add("warn", setCode, `알 수 없는 rarity '${rarity}'가 있습니다.`);
    }
  }

  const nullCount = rarityCounts.__null__ ?? 0;
  // Korean early enhanced packs intentionally omit C/U/R labels on both
  // ordinary and mirror cards. Accept only the reviewed complete structure,
  // not an arbitrary majority of missing rarities. See early-six review.
  const earlyUnmarkedCount = ({ 'sm1plus-sun-moon': 44, 'sm2plus-new-trials': 43 } as Record<string, number>)[setCode];
  const reviewedEarlyUnmarked = earlyUnmarkedCount !== undefined
    && set.type === 'enhanced'
    && cards.filter(card => card.rarity == null && card.subtype === '미러').length === earlyUnmarkedCount
    && cards.filter(card => card.rarity == null && card.number != null && card.subtype !== '미러').length === earlyUnmarkedCount
    && cards.filter(card => card.rarity == null && card.number == null && card.card_type === '에너지').length === 9
    && nullCount === earlyUnmarkedCount * 2 + 9;
  if (reviewedEarlyUnmarked) add('info', setCode, `검토된 초기 강화팩 구성: 일반 ${earlyUnmarkedCount} + 미러 ${earlyUnmarkedCount} + 기본 에너지 9 (인쇄 rarity 없음).`);
  if (cards.length > 0 && nullCount / cards.length > 0.5 && !reviewedEarlyUnmarked && set.type !== "hi-class" && !isStarter && setCode !== "s8a-25th-anniversary" && setCode !== "m6a-30th-celebration") {
    add("warn", setCode, `rarity null이 ${nullCount}/${cards.length}장입니다. 의도된 병렬/리버스 카드인지 확인이 필요합니다.`);
  }

  validateDuplicates(setCode, cards);
  validateNumberContinuity(setCode, cards);
  validateKoreanNames(setCode, cards);
  validateImages(setCode, cards);
  validateImageNumberAlignment(setCode, cards);
  validateStartDeck(setCode, set, cards);
  validateBundle(setCode, set);
  validatePublicCopy(setCode, filePath);

  if (!isActive && !isPlanned && cards.length > 0 && set.type !== "promo") {
    add("info", setCode, "카드 데이터는 있지만 sets-index의 active/planned 어디에도 없습니다.");
  }
}

function validateBundle(setCode: string, set: SetJson) {
  if (set.type !== "bundle") return;
  const components = set.bundle_components ?? [];
  if (components.length === 0) {
    add("error", setCode, "bundle 상품인데 bundle_components가 없습니다.");
    return;
  }

  const seen = new Set<string>();
  let totalPacks = 0;
  for (const component of components) {
    const sourceCode = component.set_code?.trim();
    const packCount = component.pack_count;
    if (!sourceCode) {
      add("error", setCode, "bundle component의 set_code가 비어 있습니다.");
      continue;
    }
    if (seen.has(sourceCode)) add("error", setCode, `bundle component 중복: ${sourceCode}`);
    seen.add(sourceCode);
    if (!Number.isInteger(packCount) || (packCount ?? 0) <= 0) {
      add("error", setCode, `${sourceCode} pack_count가 올바르지 않습니다.`);
      continue;
    }
    totalPacks += packCount as number;
    if (!existsSync(join(DATA_SETS_DIR, `${sourceCode}.json`))) {
      add("error", setCode, `구성 세트 파일이 없습니다: ${sourceCode}`);
    }
  }

  if (totalPacks !== set.box_size) {
    add("error", setCode, `bundle 팩 합계 ${totalPacks}가 box_size ${set.box_size ?? "없음"}와 다릅니다.`);
  }
}

function validateKoreanNames(setCode: string, cards: CardEntry[]) {
  const japaneseCharacters = /[\u3040-\u30ff\uff66-\uff9f]/;
  for (const card of cards) {
    const name = card.name_ko?.trim();
    if (!name) continue;
    if (/\?{2,}|\uFFFD/.test(name)) {
      add("error", setCode, `${card.card_num ?? card.number ?? "unknown"} name_ko is masked or corrupted: ${name}`);
    }
    if (japaneseCharacters.test(name)) {
      add("error", setCode, `${card.card_num ?? card.number ?? "unknown"} name_ko contains Japanese text: ${name}`);
    }
  }
}

function validateDuplicates(setCode: string, cards: CardEntry[]) {
  const cardNums = countBy(cards, (card) => card.card_num ?? "__missing__");
  const duplicateCardNums = Object.entries(cardNums).filter(([, count]) => count > 1);

  if (duplicateCardNums.length > 0) {
    add(
      "error",
      setCode,
      `중복 card_num: ${duplicateCardNums.slice(0, 8).map(([key, count]) => `${key}x${count}`).join(", ")}`,
    );
  }

  const numbers = countBy(cards.filter((card) => Number.isInteger(card.number)), (card) => String(card.number));
  const duplicateNumbers = Object.entries(numbers).filter(([, count]) => count > 1);

  if (duplicateNumbers.length > 0) {
    add(
      "info",
      setCode,
      `중복 number가 있습니다: ${duplicateNumbers.slice(0, 10).map(([key, count]) => `${key}x${count}`).join(", ")}${duplicateNumbers.length > 10 ? " ..." : ""}`,
    );
  }
}

function validateNumberContinuity(setCode: string, cards: CardEntry[]) {
  const numbers = cards
    .map((card) => card.number)
    .filter((number): number is number => Number.isInteger(number))
    .sort((a, b) => a - b);

  if (numbers.length === 0) return;

  const unique = new Set(numbers);
  const min = numbers[0];
  const max = numbers[numbers.length - 1];
  const missing: number[] = [];

  for (let number = min; number <= max; number += 1) {
    if (!unique.has(number)) {
      missing.push(number);
    }
  }

  const unexpectedMissing = missing.filter((number) => !getAllowedMissingNumbers(setCode).has(number));

  if (unexpectedMissing.length > 0) {
    add(
      "warn",
      setCode,
      `number가 연속되지 않습니다. 누락 범위 예: ${compactNumbers(unexpectedMissing.slice(0, 30))}${unexpectedMissing.length > 30 ? " ..." : ""}`,
    );
  }
}

function getAllowedMissingNumbers(setCode: string): Set<number> {
  if (setCode === "s8b-vmax-climax") {
    return new Set([57, 58, 59, 226, 227, 228, 229]);
  }

  return new Set();
}

function getAllowedImageNumberMismatchCardNums(setCode: string): Set<string> {
  if (
    setCode === "sm4plus-gx-battle-boost"
    || setCode === "sm4plus-gx-battle-boost-remaster"
  ) {
    // Pokemon Korea's SM4+ image filenames preserve the original DB asset ids for these cards.
    const prefix = setCode === "sm4plus-gx-battle-boost"
      ? "BS2017013"
      : "BS2018011";
    return new Set([
      38,
      88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101,
      103, 104, 105, 106, 107, 108, 109,
      112, 113,
    ].map((number) => `${prefix}${String(number).padStart(3, "0")}`));
  }

  return new Set();
}

function validateImages(setCode: string, cards: CardEntry[]) {
  for (const card of cards) {
    if (!card.image_url) {
      add("warn", setCode, `${card.card_num ?? card.number ?? "unknown"} image_url이 없습니다.`);
      continue;
    }

    if (
      /^https?:\/\//.test(card.image_url) &&
      !ALLOWED_EXTERNAL_IMAGE_PREFIXES.some((prefix) => card.image_url?.startsWith(prefix))
    ) {
      add("warn", setCode, `${card.card_num ?? card.number ?? "unknown"} image_url이 외부 절대 URL입니다.`);
    }
  }
}

function validateImageNumberAlignment(setCode: string, cards: CardEntry[]) {
  const allowedMismatchCardNums = getAllowedImageNumberMismatchCardNums(setCode);

  for (const card of cards) {
    if (card.subtype === "미러") continue;
    if (!Number.isInteger(card.number) || !card.image_url?.includes("wmimages/")) continue;

    const imageNumber = card.image_url.match(/_(\d+)(?:_\d+)?(?:_m)?\.[a-z0-9]+$/i)?.[1];
    if (imageNumber && Number(imageNumber) !== card.number) {
      // Korean SM3+ prints swap Super Scoop Up / Great Ball relative to the
      // official asset/DB identifiers. Verified detail pages and card scans:
      // pokemoncard.co.kr/cards/detail/BS2017010062 (061), ...0061 (062).
      if (setCode === 'sm3plus-shining-legends' && (
        (card.card_num === 'BS2017010062' && card.number === 61 && card.name_ko === '수퍼 포켓몬 회수' && Number(imageNumber) === 62)
        || (card.card_num === 'BS2017010061' && card.number === 62 && card.name_ko === '수퍼볼' && Number(imageNumber) === 61)
      )) continue;
      if (card.card_num && allowedMismatchCardNums.has(card.card_num)) continue;

      add(
        "warn",
        setCode,
        `${card.card_num ?? card.number ?? "unknown"} image number ${imageNumber} does not match card number ${card.number}.`,
      );
    }
  }
}

function validateStartDeck(setCode: string, set: SetJson, cards: CardEntry[]) {
  if (set.type !== "starter") return;

  const meta = set.start_deck;
  if (!meta) {
    add("error", setCode, "starter set is missing start_deck metadata.");
    return;
  }

  const byCardNum = new Map(cards.filter((card) => card.card_num).map((card) => [card.card_num, card]));
  const byNumber = new Map(cards.filter((card) => Number.isInteger(card.number)).map((card) => [card.number, card]));
  const repCardNums = meta.rep_card_nums ?? [];
  const specialRepCardNums = meta.special_rep_card_nums ?? [];
  const goldRepCardNums = meta.gold_rep_card_nums ?? [];

  for (const cardNum of [...repCardNums, ...specialRepCardNums, ...goldRepCardNums]) {
    if (!byCardNum.has(cardNum)) {
      add("error", setCode, `start_deck references missing card_num ${cardNum}.`);
    }
  }

  const duplicatedRepCardNums = Object.entries(countBy(repCardNums, (cardNum) => cardNum)).filter(([, count]) => count > 1);
  if (duplicatedRepCardNums.length > 0) {
    add("info", setCode, `start_deck representative cards repeat: ${duplicatedRepCardNums.slice(0, 8).map(([key, count]) => `${key}x${count}`).join(", ")}`);
  }

  if (setCode === "si-start-deck-100") {
    validateSwshStartDeck(setCode, meta, byCardNum);
    return;
  }

  if (setCode !== "m-start-deck-100") return;

  if (meta.deck_count !== 102) {
    add("error", setCode, `expected deck_count 102, got ${meta.deck_count ?? "missing"}.`);
  }

  if (meta.special_deck_no !== 101) {
    add("error", setCode, `expected special_deck_no 101, got ${meta.special_deck_no ?? "missing"}.`);
  }

  if (meta.gold_deck_no !== 1) {
    add("error", setCode, `expected gold_deck_no 1, got ${meta.gold_deck_no ?? "missing"}.`);
  }

  if (repCardNums.length !== START_DECK_100_REP_NUMBERS.length) {
    add("error", setCode, `expected ${START_DECK_100_REP_NUMBERS.length} normal deck representatives, got ${repCardNums.length}.`);
  }

  START_DECK_100_REP_NUMBERS.forEach((expectedNumber, index) => {
    const card = byCardNum.get(repCardNums[index]);
    if (card && card.number !== expectedNumber) {
      add("error", setCode, `Deck No.${String(index + 1).padStart(3, "0")} representative should be #${expectedNumber}, got #${card.number}.`);
    }

    if (!byNumber.has(expectedNumber)) {
      add("error", setCode, `expected representative card #${expectedNumber} is missing from cards.`);
    }
  });

  for (const expectedNumber of START_DECK_100_AR_NUMBERS) {
    const card = byNumber.get(expectedNumber);
    if (card && card.rarity !== "AR") {
      add("error", setCode, `expected Start Deck 100 card #${expectedNumber} to be AR, got ${card.rarity ?? "missing"}.`);
    }
  }


  const normalRarityCounts = countBy(
    repCardNums,
    (cardNum) => byCardNum.get(cardNum)?.rarity ?? "missing",
  );
  for (const [rarity, expectedCount] of Object.entries(START_DECK_100_NORMAL_RARITY_COUNTS)) {
    if ((normalRarityCounts[rarity] ?? 0) !== expectedCount) {
      add("error", setCode, `expected ${expectedCount} ${rarity} representatives, got ${normalRarityCounts[rarity] ?? 0}.`);
    }
  }
  const specialNumbers = specialRepCardNums.map((cardNum) => byCardNum.get(cardNum)?.number);
  if (specialNumbers.join(",") !== START_DECK_100_SPECIAL_REP_NUMBERS.join(",")) {
    add("error", setCode, `Deck No.101 representatives should be #${START_DECK_100_SPECIAL_REP_NUMBERS.join(",")}, got #${specialNumbers.join(",")}.`);
  }

  const goldNumbers = goldRepCardNums.map((cardNum) => byCardNum.get(cardNum)?.number);
  if (goldNumbers.join(",") !== START_DECK_100_GOLD_REP_NUMBERS.join(",")) {
    add("error", setCode, `Gold Deck No.001 representatives should be #${START_DECK_100_GOLD_REP_NUMBERS.join(",")}, got #${goldNumbers.join(",")}.`);
  }
}

// 소드&실드 스타트 덱 100: 일반 100덱 대표카드는 V/VMAX/SR, 101번 시크릿 덱은 SR 2장(용식·마리의 프라이드) + UR 3장(가라르 새).
function validateSwshStartDeck(setCode: string, meta: StartDeckMeta, byCardNum: Map<string | undefined, CardEntry>) {
  if (meta.deck_count !== 101 || meta.special_deck_no !== 101) {
    add("error", setCode, `expected deck_count 101 / special_deck_no 101, got ${meta.deck_count} / ${meta.special_deck_no}.`);
  }
  if ((meta.gold_rep_card_nums ?? []).length > 0) {
    add("error", setCode, "SWSH Start Deck 100 has no gold deck.");
  }
  const reps = meta.rep_card_nums ?? [];
  if (reps.length !== 100) add("error", setCode, `expected 100 normal deck representatives, got ${reps.length}.`);
  reps.forEach((cardNum, index) => {
    const rarity = byCardNum.get(cardNum)?.rarity;
    if (!rarity || !["RR", "RRR", "SR"].includes(rarity)) {
      add("error", setCode, `Deck No.${String(index + 1).padStart(3, "0")} representative ${cardNum} should be RR/RRR/SR, got ${rarity ?? "missing"}.`);
    }
  });
  const special = (meta.special_rep_card_nums ?? []).map((cardNum) => byCardNum.get(cardNum));
  const specialNumbers = special.map((card) => card?.number).join(",");
  if (specialNumbers !== "418,419,420,421,422") {
    add("error", setCode, `Deck No.101 representatives should be #418~422, got #${specialNumbers}.`);
  }
  const specialRarities = special.map((card) => card?.rarity).join(",");
  if (specialRarities !== "SR,SR,UR,UR,UR") {
    add("error", setCode, `Deck No.101 rarities should be SR,SR,UR,UR,UR, got ${specialRarities}.`);
  }
}

function validatePublicCopy(setCode: string, dataFilePath: string) {
  const publicPath = join(PUBLIC_SETS_DIR, `${setCode}.json`);

  if (!existsSync(publicPath)) {
    add("error", setCode, "frontend/public/sets 복사본이 없습니다.");
    return;
  }

  if (readFileSync(dataFilePath, "utf8") !== readFileSync(publicPath, "utf8")) {
    add("error", setCode, "data/sets와 frontend/public/sets 내용이 다릅니다. pnpm sync가 필요합니다.");
  }
}

function isMegaSet(set: SetJson, setCode: string) {
  return set.series === "MEGA" || setCode.startsWith("m-") || /^m\d+-/.test(setCode);
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }

  return counts;
}

function compactNumbers(numbers: number[]) {
  return numbers.join(",");
}

function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function add(level: Level, set: string, message: string) {
  findings.push({ level, set, message });
}

function printFindings(items: Finding[]) {
  if (items.length === 0) {
    console.log("Card data validation passed.");
    return;
  }

  const rank: Record<Level, number> = { error: 0, warn: 1, info: 2 };
  const sorted = [...items].sort((a, b) => rank[a.level] - rank[b.level] || a.set.localeCompare(b.set));

  for (const finding of sorted) {
    console.log(`[${finding.level}] ${finding.set}: ${finding.message}`);
  }

  const errors = items.filter((item) => item.level === "error").length;
  const warnings = items.filter((item) => item.level === "warn").length;
  const info = items.filter((item) => item.level === "info").length;

  console.log(`\nsummary: ${errors} errors, ${warnings} warnings, ${info} info`);
}

function readArg(name: string) {
  const index = argv.indexOf(name);
  return index === -1 ? undefined : argv[index + 1];
}
