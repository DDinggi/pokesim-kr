# 마천퍼펙트·XY9·XY10·XY11 2종 추가 검토 (2026-12-21)

[pokemoncard.co.kr 확장팩 목록](https://pokemoncard.co.kr/card/category/info1) 순서에서 아직 추가하지 않은
상품 중, 한국판 일반 박스 구성(30팩×5장)이 공식 페이지로 확인되는 5박스를 추가했다.

| 세트 | 코드 | 한국 상품 | 박스 / 팩 | 카드 |
|---|---|---|---|---|
| 소드&실드 「마천퍼펙트」 | `s7d-skyscraping-perfect` | [card/380](https://pokemoncard.co.kr/card/380) | 30팩×5장 · 30,000원 / 1,000원 | 한국 79 + 일본 보강 11 = 90 |
| XY BREAK 「천공의 분노」 | `xy9-rage-broken-heavens` | [card/62](https://pokemoncard.co.kr/card/62) | 30팩×5장 · 15,000원 / 500원 | 한국 88 + 일본 보강 1 = 89 |
| XY BREAK 「초능력의 제왕」 | `xy10-awakening-psychic-king` | [card/65](https://pokemoncard.co.kr/card/65) | 30팩×5장 · 15,000원 / 500원 | 한국 87 + 일본 보강 1 = 88 |
| XY BREAK 「타오르는 투사」 | `xy11-explosive-fighter` | [card/83](https://pokemoncard.co.kr/card/83) | 30팩×5장 · 15,000원 / 500원 | 한국 58 + 일본 보강 1 = 59 |
| XY BREAK 「냉혹한 반역자」 | `xy11-cruel-traitor` | [card/83](https://pokemoncard.co.kr/card/83) | 30팩×5장 · 15,000원 / 500원 | 한국 58 + 일본 보강 1 = 59 |

이번에 제외한 상품과 이유:

- GX 울트라샤이니 ULTIMATE, XY BREAK 스페셜 에디션팩 1·2: 한국 전용 특수 상품이고 봉입 근거를 찾지 못했다.
- 프리미엄 챔피언팩(CP4)·환상·전설 드림 컬렉션(CP5)·BASE PACK 20th(CP6): 일본과 팩/박스 구성이 달라 이전에 제외한 상품이다([M7 검토표](m7-wave-seeker-review.md)).

## 카드 데이터

- 한국 공식 DB(`collect`)에서 기본 카드와 공식 SR을 한국 이름·이미지로 수집했다.
- `audit:coverage`로 일본판 FullAhead 전체 번호와 대조해, 한국 DB에 없는 시크릿 15장을 한국 정식명으로 보강했다
  ([manifest](../data/manual/next-five-secrets-20261221.json)). 이름은 같은 세트의 기본 카드에서 가져왔다
  (예: フルフェイスガード → `풀 페이스 가드` #62, 結晶の洞窟 → `결정동굴` #66).
  - 마천퍼펙트: HR 7장(#80~86), UR 4장(#87~90)
  - 천공의 분노 UR 갸라도스 EX #89, 초능력의 제왕 UR 후딘 EX #88, 타오르는 투사 UR 볼케니온 EX #59, 냉혹한 반역자 UR 가디안 EX #59
- 보강 카드의 이미지는 일본판(FullAhead 상품 사진)이다. 한국판 실물 이미지가 아니다.

### XY9~XY11 이미지 교체 (2026-12-23)

- 한국 공식 CDN은 XY9~XY11을 206×288로만 제공해 512 변형이 흐렸다(마천퍼펙트는 548×765라 유지).
  예전 pokemonkorea.co.kr 카드 이미지는 140×195, TCGdex 한국어판은 썬&문부터라 더 큰 한국판 이미지를 찾지 못했다.
- 그래서 4세트 291장을 일본 공식 카드 DB 렌더링(748×1044, BREAK는 가로)으로 교체했다. **카드 텍스트가 일본어다.**
  대응 원장은 [xy-break-jp-official-images-20261223.json](../data/manual/xy-break-jp-official-images-20261223.json),
  적용은 `scripts/update-xy-break-jp-images.ts`. 기존 한국 키는 `_official_image_key`에 남기고 저장된 개봉 기록용 별칭을 추가했다.
- 한국판 트레이너 일부는 인쇄 번호 순서가 일본과 다르다(예: 한국 066/078 메가캐처 = 일본 068). 이 카드들은 번호가 아니라
  카드 이름으로 대응했다(`_image_jp_number`): XY9 73·74, XY10 66·68~73, XY11 두 세트 49~51.
- 일본 공식 DB에 없는 UR 4장(각 세트 마지막 번호)은 기존 FullAhead 이미지를 유지한다.
- 한국 번호와 일본 번호가 모든 세트에서 1:1로 같았다. 시세 대응 카드는 일본판 상품명과 전부 대조했다.

## 시세

FullAhead 일본판 판매가 × 9.5 × 0.65(기존 파이프라인). 한국 실거래가가 아니다.
XY 세트는 출시 10년이 지나 일본 단품가가 높다(예: 초능력의 제왕 블래키 EX SR 약 307만 원).
XY11 두 세트는 FullAhead 상품 코드 `xy11`을 공유해 `fullahead_category_code`(`xy11-01`/`xy11-02`)로 분리했다.

## 봉입 모델

### 마천퍼펙트

같은 날 발매된 자매 세트 창공스트림(S7R)과 SR 12·HR 7·UR 4·SA 3장 구성이 같다.
창공스트림 모델(RR 4~5, RRR 2~3, SR/HR/UR 1~2장, SA 가중)을 그대로 차용했다. SA 번호는 #70·#74·#76이다.
한국 공식 봉입률은 비공개이며 마천퍼펙트만의 다박스 실측은 확보하지 않았다.

### XY9·XY10·XY11

[근거 원장](../data/manual/next-five-opening-evidence-20261221.json). 한 일본 개봉자(perappu-johokyoku.blog.jp)가 쓴
글 세 편([XY9](https://perappu-johokyoku.blog.jp/archives/968478.html), [XY10](https://perappu-johokyoku.blog.jp/archives/968576.html),
[XY11](https://perappu-johokyoku.blog.jp/archives/968671.html))의 일본판 6박스를 확인했다.

| 세트 | 박스 | RR | SR | 합계 |
|---|---:|---|---|---|
| 천공의 분노 | 2 | 3, 3 | 1, 1 | 4, 4 |
| 초능력의 제왕 | 2 | 4, 4 | 0, 0 | 4, 4 |
| 냉혹한 반역자 | 1 | 3 | 1 | 4 |
| 타오르는 투사 | 1 | 4 | 0 | 4 |

6박스 모두 RR+SR 합계가 4장이었고, SR이 있는 박스는 RR이 3장이었다. 개봉자는 XY9 글에서
"RR 이상은 1박스 4장 고정, SR 이상은 2박스에 1장"이라고 적었다. 이를 다음처럼 모델링했다.

- 고레어(SR/UR) 0장 50% / 1장 50%. 1장이면 RR 3장, 0장이면 RR 4장(`rrPlusHighTotal: 4`).
- SR:UR 비중은 이 6박스에서 UR이 나오지 않아 인접 XY8 일본판 62박스 합계 SR 20·UR 8을 차용했다.
  등급 안에서는 카드별 균등. XY10·XY11의 서포트 SR은 수록 장수 비율로 포켓몬 SR과 나눴다.
- RR 안의 EX/M EX/BREAK 구분은 하지 않고 RR 풀에서 고르게 뽑는다(같은 RR 중복 허용, D-127).
- 일반 카드 배열과 R 이상 15팩은 기존 XY 근사를 유지했다.
- 한국 30팩 / 일본 20팩: 장수를 1.5배로 늘리지 않고 박스당 장수를 그대로 차용했다(XY7/XY8과 같은 원칙).

한계:

- 단일 개봉자 6박스의 소표본이다. 50%는 개봉자의 기술값이며 관측 3/6과 일치할 뿐 정밀한 추정이 아니다.
- RR+고레어 4장 고정은 6박스 모두에서 관측됐지만 제조 보장으로 확인된 규칙은 아니다.
  XY8에서는 RR 3~5장이 관측됐으므로 XY9 이후 구조가 달라졌다는 개봉자 진술에 의존한다.
- Elite Fourum·PokeBeach의 일본판 다박스 스레드는 이번 작업 환경에서 접속이 차단돼 집계하지 못했다.
  접속 가능할 때 XY7/XY8처럼 다박스 집계로 재검토한다.
- 확률 모음 사이트의 "SR 8박스에 1장", "UR 약 0.5%" 등은 출처·분모가 없고 서로 모순돼 채택하지 않았다.

## 박스 이미지

한국판 닫힌 박스 사진을 아직 확보하지 못했다. tcgbox.co.kr 사진은 워터마크가 있어 쓰지 않았고,
KREAM은 작업 환경에서 접속되지 않았다. 공식 사이트 이미지는 팩 사진뿐이다.
박스 이미지를 넣기 전에는 배포하지 않는다.

## 검증

- `validate:data --strict`, `validate:luck --strict`, `validate:value-luck`: 5세트 통과.
- `validate:box-guarantees --trials 1000`: 5세트 통과. (기존 창공스트림은 규칙명이 `SR`로만 적혀 있어
  같은 검사에서 실패한다. 이번 범위 밖이라 고치지 않았다. 마천퍼펙트는 `SR/HR/UR`로 적었다.)
- `pnpm --dir scripts exec tsx validate-next-five-sets.ts`: 세트별 3,000박스·40,000팩. 전 카드 도달성,
  RR+고레어 4장, 기대 장수, 낱팩 환산, 시드 재현, 운 분포 정합을 검사한다.
- 이 검사는 코드가 가정한 확률을 재현하는지 보는 것이며 실물 봉입률 검증이 아니다.
