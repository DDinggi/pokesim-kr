'use client';

import { memo, useState, useCallback, useEffect, useRef, type ReactNode } from 'react';
import Image from 'next/image';
import type { Card, SetMeta, BoxResult, PackResult } from '../lib/types';
import { simulateBox, simulateBundle, simulatePack, PROBABILITY_META } from '../lib/simulator';
import { ANNIVERSARY_25_PROMO_INTERVAL, isAnniversary25Set } from '../lib/simulation/model';
import { getBundleSummary, isBundleSet } from '../lib/bundle';
import { getBoxImageSrc } from '../lib/boxImages';
import {
  createLuckOpening,
  summarizeLuckEvent,
} from '../lib/luck';
import { CardModal } from './CardModal';
import { trackSim, trackUserEvent } from '../lib/statsTracker';
import {
  getPortraitCardImageClassName,
  CARD_IMAGES_ENABLED,
  CARD_IMAGE_ORIGINAL_FALLBACK_ENABLED,
  preloadCardImages,
  resolveCardImageUrl,
} from '../lib/images';
import {
  CARD_GLOW,
  FILTER_RARITY_ORDER,
  HIT_RARITIES,
  RARE_RARITIES,
  RARITY_BADGE,
  RARITY_TEXT_COLOR,
  getHitCounts,
  getRarityCounts,
  isPremiumSparkleRarity,
  premiumSparkleVariant,
  rarityLabel,
  sortRarityKeys,
  sortByRarity,
} from '../lib/rarity';
import {
  createOpeningEvent,
  EMPTY_OPENING_SESSION,
  loadOpeningSession,
  saveOpeningSession,
  type OpeningSession,
} from '../lib/openingHistory';
import { addCardsToHitDex } from '../lib/hitDex';
import { BundlePackList } from './BundlePackList';

const REVEAL_STAGGER_MS = 140;
const REVEAL_BASE_MS = 600;
const HIT_HOLD_MS = 1200;
const NORMAL_HOLD_MS = 600;
const BETWEEN_MS = 1800;

function loadStoredSession(): Session {
  return loadOpeningSession();
}

function addOpeningCardsToHitDex(cards: Card[], setMeta: SetMeta): void {
  if (!isBundleSet(setMeta)) {
    addCardsToHitDex(cards, setMeta);
    return;
  }

  for (const component of setMeta.resolved_bundle_components ?? []) {
    const sourceCards = cards.filter((card) => card.source_set_code === component.set.code);
    if (sourceCards.length > 0) addCardsToHitDex(sourceCards, component.set);
  }
}

type Mode = 'box-auto' | 'box-manual' | 'box-instant' | 'pack';
type OpenLuckMode = 'box' | 'pack';
type Phase = 'idle' | 'reveal' | 'done';

type Session = OpeningSession;

const EMPTY_SESSION: Session = EMPTY_OPENING_SESSION;

const CardTile = memo(function CardTile({
  card,
  size = 'md',
  onClick,
  priority = false,
  premiumSparkle = false,
}: {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  priority?: boolean;
  premiumSparkle?: boolean;
}) {
  const glow = card.rarity ? (CARD_GLOW[card.rarity] ?? '') : '';
  const [errored, setErrored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [useOriginal, setUseOriginal] = useState(false);
  const Wrapper = onClick ? 'button' : 'div';
  const showImage = CARD_IMAGES_ENABLED && !!card.image_url && !errored;
  const premiumSparkleRarity = premiumSparkle && showImage && loaded ? premiumSparkleVariant(card.rarity, card) : null;
  const sizesAttr =
    size === 'sm'
      ? '(max-width: 640px) 12vw, (max-width: 1024px) 8vw, 100px'
      : '(max-width: 640px) 20vw, (max-width: 1024px) 15vw, 200px';
  return (
    <Wrapper
      onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
      className={`card-image-frame relative aspect-[5/7] rounded-lg overflow-hidden block w-full bg-gray-800 select-none ${premiumSparkleRarity ? `premium-hit-card premium-hit-card--${premiumSparkleRarity}` : ''} ${glow} ${onClick ? 'cursor-pointer hover:scale-105 active:scale-95 transition-transform' : ''}`}
      data-watermark={showImage ? 'pokesim.kr' : undefined}
    >
      {!showImage ? (
        <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 flex flex-col items-center justify-center p-2 text-center">
          <span className="text-[10px] text-gray-400 leading-tight">
            {card.name_ko ?? card.card_num}
          </span>
          {card.rarity && <span className="text-[9px] text-gray-500 mt-1">{card.rarity}</span>}
        </div>
      ) : (
        <>
          {!loaded && (
            <div className="absolute inset-0 bg-gray-800 animate-pulse" />
          )}
          <Image
            src={resolveCardImageUrl(card.image_url, useOriginal ? {} : { size: 256 })}
            alt={card.name_ko ?? card.card_num}
            fill
            sizes={sizesAttr}
            className={getPortraitCardImageClassName(card)}
            priority={priority}
            loading={priority ? 'eager' : 'lazy'}
            unoptimized
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onLoad={() => setLoaded(true)}
            onError={() => {
              if (!useOriginal && CARD_IMAGE_ORIGINAL_FALLBACK_ENABLED) {
                setUseOriginal(true);
                setLoaded(false);
              } else {
                setErrored(true);
              }
            }}
          />
          {premiumSparkleRarity && (
            <span
              className={`premium-hit-sparkle premium-hit-sparkle--${premiumSparkleRarity}`}
              aria-hidden="true"
            >
              <span className="premium-hit-sparkle__dust" />
            </span>
          )}
        </>
      )}
      {size !== 'sm' && card.rarity && (
        <span
          className={`absolute bottom-1 right-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${RARITY_BADGE[card.rarity] ?? 'bg-gray-600 text-white'} z-10`}
        >
          {rarityLabel(card.rarity, card)}
        </span>
      )}
    </Wrapper>
  );
});

// Closed galleries must not create thousands of images/effect layers in React.
function LazyGallery({ children, summary, className, defaultOpen = false }: {
  children: ReactNode;
  summary: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <details className={className} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      {summary}
      {open ? children : null}
    </details>
  );
}

function CardBack() {
  return (
    <div className="aspect-[5/7] rounded-lg bg-gradient-to-br from-blue-800 via-indigo-800 to-purple-800 flex items-center justify-center shadow-md ring-1 ring-white/10">
      <span className="text-white/30 text-4xl font-black select-none">?</span>
    </div>
  );
}

function packCountLabel(packs: PackResult[], showBonus = false): string {
  const bonusCount = packs.filter((pack) => pack.is_bonus).length;
  return bonusCount > 0 || showBonus
    ? `본팩 ${packs.length - bonusCount}팩 + 프로모 ${bonusCount}팩`
    : `${packs.length}팩`;
}

function PackProgress({ result, packIdx, onClick }: {
  result: BoxResult;
  packIdx: number;
  onClick?: () => void;
}) {
  const pack = result.packs[packIdx];
  const bonusCount = result.packs.filter((item) => item.is_bonus).length;
  const sameKind = (item: PackResult) => !!item.is_bonus === !!pack.is_bonus;
  const current = result.packs.slice(0, packIdx + 1).filter(sameKind).length;
  const total = result.packs.filter(sameKind).length;
  const progress = ((packIdx + 1) / result.packs.length) * 100;

  return (
    <div className="text-center" onClick={onClick}>
      <p className="text-2xl font-bold tabular-nums">
        {bonusCount > 0 ? `${pack.is_bonus ? '프로모' : '본팩'} ` : ''}{current} / {total} 팩
      </p>
      {bonusCount > 0 && <p className="mt-1 text-xs text-gray-500">{packCountLabel(result.packs)}</p>}
      {(pack.source_set_name_ko || pack.is_bonus) && (
        <p className={`mt-1 text-xs font-bold ${pack.is_bonus ? 'text-amber-300' : 'text-cyan-300'}`}>
          {pack.source_set_name_ko ?? '프로모팩'}
        </p>
      )}
      <div className="mt-2 w-64 h-2 bg-gray-800 rounded-full overflow-hidden mx-auto">
        <div className="h-full bg-red-500 rounded-full" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

function RareHistory({
  result,
  upToPackIdx,
  onCardClick,
}: {
  result: BoxResult;
  upToPackIdx: number;
  onCardClick: (c: Card) => void;
}) {
  const openedPacks = result.packs.slice(0, upToPackIdx);
  const seen = openedPacks.flatMap((p) => p.cards);
  const rares = seen.filter((c) => c.rarity && RARE_RARITIES.has(c.rarity));
  if (rares.length === 0 && upToPackIdx === 0) return null;
  return (
    <div className="w-full max-w-4xl mx-auto px-2 mt-4">
      <p className="text-xs text-gray-500 mb-2 tracking-wide">
        지금까지 {packCountLabel(openedPacks, result.packs.some((pack) => pack.is_bonus))} 깠음 · 레어 {rares.length}장
      </p>
      {rares.length > 0 ? (
        <div className="grid grid-cols-8 sm:grid-cols-10 md:grid-cols-12 gap-2">
          {rares.map((c, i) => (
            <CardTile
              key={i}
              card={c}
              size="sm"
              onClick={() => onCardClick(c)}
              premiumSparkle={isPremiumSparkleRarity(c.rarity, c)}
            />
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-gray-700">아직 RR 이상 카드 없음</p>
      )}
    </div>
  );
}

function SessionBar({ session, onReset }: { session: Session; onReset: () => void }) {
  const total = session.boxes + session.packs;
  if (total === 0) return null;
  const hits = getHitCounts(session.cards);
  const handleReset = () => {
    if (window.confirm('지금까지 깐 카드 기록을 모두 초기화할까요?')) onReset();
  };
  return (
    <div className="w-full max-w-2xl mx-auto px-4 py-2.5 flex items-start justify-between gap-3 text-[11px] text-gray-400 bg-gray-900/50 rounded-lg ring-1 ring-white/5">
      <span className="min-w-0">
        지금까지 깐 카드: 박스 <span className="text-white font-bold">{session.boxes}</span>
        {' · '}팩 <span className="text-white font-bold">{session.packs}</span>
        {' · '}<span className="text-white font-bold tabular-nums">{session.cost.toLocaleString()}원</span>
        {hits.map(({ rarity, count, sample }) => (
          <span key={rarity} className={RARITY_TEXT_COLOR[rarity]}>
            {' · '}{rarityLabel(rarity, sample)} <span className="font-bold">{count}</span>장
          </span>
        ))}
      </span>
      <button
        onClick={handleReset}
        className="text-gray-500 hover:text-red-400 transition-colors text-[10px] underline-offset-2 hover:underline shrink-0"
      >
        리셋
      </button>
    </div>
  );
}

function PokeballSpinner({ className = '' }: { className?: string }) {
  return (
    <div className={`pokeball-spin ${className}`}>
      <div className="relative w-full h-full rounded-full ring-4 ring-gray-900 overflow-hidden bg-white shadow-2xl">
        <div className="absolute top-0 left-0 right-0 h-1/2 bg-red-500" />
        <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-2 bg-gray-900" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-[3px] border-gray-900 z-10" />
      </div>
    </div>
  );
}

function TransitionScreen({
  label,
  sublabel,
  gifIndex,
  onSkip,
  skipLabel,
}: {
  label: string;
  sublabel?: string;
  gifIndex: number;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const gifSrc = gifIndex % 2 === 0 ? '/loading.gif' : '/loading2.gif';
  const [failedGifSrc, setFailedGifSrc] = useState<string | null>(null);
  const imgErr = failedGifSrc === gifSrc;
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-72px)] gap-6 select-none px-4">
      <div className="relative w-32 h-32 sm:w-40 sm:h-40">
        {!imgErr ? (
          <Image
            key={gifSrc}
            src={gifSrc}
            alt=""
            fill
            sizes="160px"
            className="object-contain"
            onError={() => setFailedGifSrc(gifSrc)}
            unoptimized
          />
        ) : (
          <PokeballSpinner className="w-full h-full" />
        )}
      </div>
      <p className="text-base font-bold text-gray-300 animate-pulse">{label}</p>
      {sublabel && <p className="text-xs text-gray-500 tabular-nums">{sublabel}</p>}
      {onSkip && (
        <button
          onClick={onSkip}
          className="text-[11px] text-gray-600 hover:text-gray-300 transition-colors underline-offset-2 hover:underline"
        >
          {skipLabel ?? '바로 →'}
        </button>
      )}
    </div>
  );
}

function IdleScreen({
  meta,
  session,
  onStartBox,
  onResetSession,
}: {
  meta: SetMeta;
  session: Session;
  onStartBox: (mode: 'box-auto' | 'box-manual' | 'box-instant') => void;
  onResetSession: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const bundleSummary = isBundleSet(meta) ? getBundleSummary(meta) : null;
  const bonusPackCount = isAnniversary25Set(meta.code) ? Math.floor(meta.box_size / ANNIVERSARY_25_PROMO_INTERVAL) : 0;
  const boxPackLabel = bonusPackCount > 0 ? `본팩 ${meta.box_size}팩 + 프로모 ${bonusPackCount}팩` : `${meta.box_size}팩`;
  return (
    <div className="flex flex-col items-center min-h-[calc(100vh-72px)] px-4 py-8 gap-6">
      <div className="text-center max-w-xl flex flex-col items-center">
        {!imgErr && (
          <div className="relative w-52 h-64 sm:w-64 sm:h-80 mb-4">
            <Image
              src={getBoxImageSrc(meta.code)}
              alt={meta.name_ko}
              fill
              sizes="280px"
              className="object-contain drop-shadow-[0_20px_40px_rgba(0,0,0,0.7)]"
              onError={() => setImgErr(true)}
              priority
            />
          </div>
        )}
        <p className="text-2xl sm:text-3xl font-black mb-1 tracking-tight break-keep">{meta.name_ko}</p>
        <p className="text-gray-500 text-xs">
          {bundleSummary
            ? `${bundleSummary.componentCount}종${bundleSummary.uniformPackCount === null ? '' : ` 각 ${bundleSummary.uniformPackCount}팩`} · 총 ${bundleSummary.totalPacks}팩 · ${bundleSummary.totalCards}장 · 스페셜 세트`
            : `${meta.cards.length}종 · ${bonusPackCount > 0 ? `본팩 ${meta.box_size}팩×${meta.pack_size}장 + 프로모 ${bonusPackCount}팩×1장` : `${meta.box_size}팩 · ${meta.pack_size}장/팩`} · ${meta.type === 'hi-class' ? '하이클래스' : '확장팩'}`}
        </p>
        {bonusPackCount > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-amber-200">
            프로모팩은 별도 증정품이며, 이 시뮬에서는 {bonusPackCount}팩을 함께 개봉합니다.
          </p>
        )}
        {bundleSummary && (
          <BundlePackList
            set={meta}
            className="mt-2 max-w-lg justify-center gap-x-3 gap-y-0.5 text-[11px] leading-5 text-gray-500"
          />
        )}
      </div>

      <SessionBar session={session} onReset={onResetSession} />

      <section className="w-full max-w-2xl">
        <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3 px-1">
          {isBundleSet(meta) ? '스페셜 세트 개봉' : '박스깡'} · ₩{meta.box_price_krw.toLocaleString()}
        </h3>
        <div className="grid grid-cols-1 gap-3">
          <button
            onClick={() => onStartBox('box-instant')}
            className="py-8 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-700 hover:from-orange-400 hover:to-orange-600 active:scale-95 transition font-bold text-lg shadow-xl shadow-orange-900/40 flex flex-col gap-1"
          >
            즉시 개봉
            <span className="text-[11px] font-normal text-orange-100/90">{boxPackLabel} 전체 결과 한 번에 보기</span>
          </button>
        </div>
      </section>

      <p className="text-[11px] text-gray-600 text-center max-w-md leading-relaxed mt-2">
        ⓘ {PROBABILITY_META.disclaimer}
        <br />
        출처: {PROBABILITY_META.source}
      </p>
    </div>
  );
}

function AutoBoxReveal({
  result,
  packIdx,
  onAdvance,
  onSkip,
  onCardClick,
}: {
  result: BoxResult;
  packIdx: number;
  onAdvance: () => void;
  onSkip: () => void;
  onCardClick: (c: Card) => void;
}) {
  const pack = result.packs[packIdx];
  const total = result.packs.length;
  const isLast = packIdx + 1 >= total;
  const hitCard = sortByRarity(pack.cards)[0];
  const hitIdx = pack.cards.indexOf(hitCard);
  const isRareHit = hitCard?.rarity ? HIT_RARITIES.has(hitCard.rarity) : false;

  return (
      <div className="flex flex-col items-center gap-5 px-4 py-6 min-h-[calc(100vh-72px)] select-none">
        <PackProgress result={result} packIdx={packIdx} onClick={onAdvance} />

        {isRareHit ? (
          <p
            key={`hit-${packIdx}`}
            className="text-base font-bold text-amber-300 animate-pulse h-6"
          >
            ✨ {rarityLabel(hitCard.rarity!, hitCard)} 당첨!
          </p>
        ) : (
          <p className="h-6" />
        )}

        <div
          key={`pack-${packIdx}`}
          className={`relative grid gap-3 sm:gap-4 w-full mx-auto cursor-pointer ${pack.is_bonus ? 'grid-cols-1 max-w-[180px]' : 'grid-cols-5 max-w-4xl'}`}
          onClick={onAdvance}
        >
          {pack.cards.map((card, i) => {
            const isHit = !!card.rarity && HIT_RARITIES.has(card.rarity);
            const isPremiumHit = isPremiumSparkleRarity(card.rarity, card);
            // 프리미엄(SAR/MUR/BWR/CSR)은 카드 본체를 정적으로 두고 sparkle 오버레이로만 표현
            const useHitBurst = isHit && !isPremiumHit;
            const delay = i * REVEAL_STAGGER_MS + (i === hitIdx ? 200 : 0);
            return (
              <div key={i} onClick={(e) => e.stopPropagation()} className="relative">
                {useHitBurst && (
                  <div
                    className="absolute inset-0 burst-rays rounded-lg pointer-events-none z-0"
                    style={{ animationDelay: `${delay + 400}ms` }}
                  />
                )}
                <div
                  className={`relative z-10 rounded-lg ${useHitBurst ? 'card-reveal-hit' : 'card-reveal'}`}
                  style={{ animationDelay: `${delay}ms` }}
                >
                  <CardTile
                    card={card}
                    size="lg"
                    onClick={() => onCardClick(card)}
                    priority
                    premiumSparkle={isPremiumHit}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <RareHistory result={result} upToPackIdx={packIdx} onCardClick={onCardClick} />

        <div className="flex flex-col items-center gap-2 mt-auto pt-2">
          <p className="text-xs text-gray-500">화면 클릭 · 스페이스바로 다음 팩</p>
          <div className="flex gap-2">
            <button
              onClick={onSkip}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
            >
              전체 결과 바로 보기 →
            </button>
          </div>
          {isLast && (
            <button
              onClick={onAdvance}
              className="px-8 py-3 bg-gray-700 hover:bg-gray-600 rounded-xl font-bold"
            >
              결과 보기 →
            </button>
          )}
        </div>
      </div>
  );
}

function ManualBoxReveal({
  result,
  packIdx,
  flippedSet,
  onFlip,
  onAdvance,
  onSkip,
  onCardClick,
}: {
  result: BoxResult;
  packIdx: number;
  flippedSet: Set<number>;
  onFlip: (i: number) => void;
  onAdvance: () => void;
  onSkip: () => void;
  onCardClick: (c: Card) => void;
}) {
  const pack = result.packs[packIdx];
  const total = result.packs.length;
  const isLast = packIdx + 1 >= total;
  const allFlipped = flippedSet.size === pack.cards.length;
  const remaining = pack.cards.length - flippedSet.size;
  const nextIdx = allFlipped ? -1 : pack.cards.findIndex((_, i) => !flippedSet.has(i));

  return (
    <div className="flex flex-col items-center gap-5 px-4 py-6 min-h-[calc(100vh-72px)] select-none">
      <PackProgress result={result} packIdx={packIdx} />

      <div className={`grid gap-3 sm:gap-4 w-full mx-auto ${pack.is_bonus ? 'grid-cols-1 max-w-[180px]' : 'grid-cols-5 max-w-4xl'}`}>
        {pack.cards.map((card, i) =>
          flippedSet.has(i) ? (
            <CardTile
              key={i}
              card={card}
              size="lg"
              onClick={() => onCardClick(card)}
              premiumSparkle={isPremiumSparkleRarity(card.rarity, card)}
            />
          ) : (
            <div
              key={i}
              className="aspect-[5/7] rounded-lg border-2 border-dashed border-gray-800/70 bg-gray-900/30"
            />
          ),
        )}
      </div>

      {!allFlipped && nextIdx !== -1 && (
        <button
          onClick={() => onFlip(nextIdx)}
          className="w-44 sm:w-52 cursor-pointer hover:scale-105 active:scale-95 transition-transform"
        >
          <CardBack />
          <p className="text-xs text-gray-400 mt-2 text-center">
            남은 {remaining}장 · 클릭해서 까기
          </p>
        </button>
      )}
      {allFlipped && (
        <button
          onClick={onAdvance}
          className="w-44 sm:w-52 px-6 py-5 rounded-xl bg-gradient-to-br from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 active:scale-95 transition font-bold text-base shadow-xl shadow-red-900/40 animate-pulse"
        >
          {isLast ? '결과 보기 →' : '다음 팩 →'}
        </button>
      )}

      <RareHistory result={result} upToPackIdx={packIdx} onCardClick={onCardClick} />

      <div className="flex flex-col items-center gap-2 mt-auto pt-2">
        <button
          onClick={onSkip}
          className="text-xs text-gray-500 hover:text-gray-300 transition-colors"
        >
          전체 결과 바로 보기 →
        </button>
        <p className="text-[10px] text-gray-600">스페이스바/엔터 = 다음 카드</p>
      </div>
    </div>
  );
}

function SummaryGrid({ summary, meta }: { summary: Record<string, number>; meta: SetMeta }) {
  const rarities = sortRarityKeys(
    Object.keys(summary).filter((r) => r !== '?' && r !== '__null__' && (summary[r] ?? 0) > 0),
    meta,
  );

  return (
    <div className="flex flex-wrap gap-2">
      {rarities.map((r) => {
        const count = summary[r];
        return (
          <div
            key={r}
            className={`px-3 py-1.5 rounded-lg text-sm font-bold ${RARITY_BADGE[r] ?? 'bg-gray-600 text-white'}`}
          >
            {rarityLabel(r, meta)} ×{count}
          </div>
        );
      })}
    </div>
  );
}

function CollectionGrid({
  cards,
  onCardClick,
}: {
  cards: Card[];
  onCardClick: (c: Card) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(100);
  const sorted = sortByRarity(cards);
  return (
    <>
      <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-9 lg:grid-cols-11 gap-1.5">
        {sorted.slice(0, visibleCount).map((card, i) => (
          <CardTile
            key={`${card.card_num}-${i}`}
            card={card}
            size="sm"
            onClick={() => onCardClick(card)}
            premiumSparkle={isPremiumSparkleRarity(card.rarity, card)}
          />
        ))}
      </div>
      {visibleCount < sorted.length && (
        <button className="mt-3 rounded-lg bg-gray-800 px-4 py-2 text-sm" onClick={() => setVisibleCount((count) => count + 100)}>
          카드 더 보기 ({visibleCount}/{sorted.length})
        </button>
      )}
    </>
  );
}

function CelebrationPikachuResult({ cards, onCardClick }: { cards: Card[]; onCardClick: (card: Card) => void }) {
  const collected = new Map<number, { card: Card; count: number }>();
  for (const card of cards) {
    if (card.number < 17 || card.number > 46) continue;
    const current = collected.get(card.number);
    collected.set(card.number, { card, count: (current?.count ?? 0) + 1 });
  }
  const entries = [...collected.values()].sort((a, b) => a.card.number - b.card.number);
  if (entries.length === 0) return null;

  return (
    <LazyGallery className="mt-5 rounded-xl bg-amber-300/5 p-4 ring-1 ring-amber-200/20" summary={
      <summary className="cursor-pointer text-sm font-bold text-amber-100">
        이번 박스 피카츄 보기 · {entries.length}종 / {entries.reduce((sum, item) => sum + item.count, 0)}장
      </summary>
      }>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
        {entries.map(({ card, count }) => (
          <div key={card.card_num}>
            <CardTile card={card} size="sm" onClick={() => onCardClick(card)} />
            <p className="mt-1 text-center text-xs font-bold text-amber-100">
              {String(card.number - 16).padStart(2, '0')} · ×{count}
            </p>
          </div>
        ))}
      </div>
    </LazyGallery>
  );
}

function RarityFilteredGrid({
  cards,
  onCardClick,
  bonusCards,
}: {
  cards: Card[];
  onCardClick: (c: Card) => void;
  bonusCards?: Set<Card>;
}) {
  const counts = getRarityCounts(cards);
  const available = sortRarityKeys(
    FILTER_RARITY_ORDER.filter((r) => (counts[r] ?? 0) > 0),
    cards.find((card) => card.rarity),
  );
  const [selected, setSelected] = useState<Set<string>>(() => new Set(available));

  const toggle = (r: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(r)) next.delete(r);
      else next.add(r);
      return next;
    });

  const filtered = cards.filter((c) => c.rarity && selected.has(c.rarity));
  const sorted = sortByRarity(filtered);

  if (available.length === 0) {
    return <p className="text-xs text-gray-600">레어 카드 없음</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {available.map((r) => {
          const isOn = selected.has(r);
          return (
            <button
              key={r}
              onClick={() => toggle(r)}
              className={`px-3 py-1.5 rounded-lg text-sm font-bold transition active:scale-95 ${
                isOn
                  ? (RARITY_BADGE[r] ?? 'bg-gray-600 text-white')
                  : 'bg-gray-800 text-gray-500 ring-1 ring-gray-700'
              }`}
            >
              {rarityLabel(r, cards.find((card) => card.rarity === r))} ×{counts[r]}
            </button>
          );
        })}
      </div>
      {sorted.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
          {sorted.map((card, i) => (
            <div key={i}>
              {!!bonusCards?.size && (
                <p className={`mb-2 text-center text-[10px] font-bold text-amber-200 ${bonusCards.has(card) ? '' : 'invisible'}`} aria-hidden={!bonusCards.has(card)}>
                  프로모팩
                </p>
              )}
              <CardTile
                card={card}
                size="lg"
                onClick={() => onCardClick(card)}
                premiumSparkle={isPremiumSparkleRarity(card.rarity, card)}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-600 py-6 text-center">선택된 등급 없음 — 위 토글을 눌러보세요</p>
      )}
    </div>
  );
}

function SessionByBox({
  session,
  onCardClick,
}: {
  session: Session;
  onCardClick: (c: Card) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(5);
  // 박스 단위 개봉 이벤트를 박스별로(최신 박스가 위) 나눠서 보여준다.
  // 오래된 기록을 합친 누적 기록은 박스 한 개로 보이지 않도록 목록에서 빼고 번호만 이어 붙인다.
  const boxEvents = session.openingEvents.filter((event) => event.unit === 'box');
  const archivedBoxCount = boxEvents
    .filter((event) => event.archived)
    .reduce((sum, event) => sum + event.boxCount, 0);
  const boxRows = boxEvents
    .filter((event) => !event.archived)
    .map((event, index) => ({ event, boxNo: archivedBoxCount + index + 1 }))
    .reverse();

  if (boxRows.length === 0) return null;

  return (
    <div className="space-y-3">
      {boxRows.slice(0, visibleCount).map(({ event, boxNo }) => {
        const hitCards = event.hitCards ?? [];
        const rares = sortByRarity(hitCards.filter((c) => c.rarity && RARE_RARITIES.has(c.rarity)));
        return (
          <div key={event.id} className="rounded-lg bg-gray-900/40 ring-1 ring-white/5 p-3">
            <p className="text-[11px] font-bold text-gray-400 mb-2">
              박스 #{boxNo} · {event.krw.toLocaleString()}원
              {getHitCounts(hitCards).map(({ rarity, count, sample }) => (
                <span key={rarity} className={RARITY_TEXT_COLOR[rarity]}>
                  {' · '}{rarityLabel(rarity, sample)} {count}
                </span>
              ))}
            </p>
            {rares.length > 0 ? (
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                {rares.map((c, i) => (
                  <CardTile
                    key={i}
                    card={c}
                    size="sm"
                    onClick={() => onCardClick(c)}
                    premiumSparkle={isPremiumSparkleRarity(c.rarity, c)}
                  />
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-gray-600">RR 이상 없음</p>
            )}
          </div>
        );
      })}
      {visibleCount < boxRows.length && (
        <button className="rounded-lg bg-gray-800 px-4 py-2 text-sm" onClick={() => setVisibleCount((count) => count + 5)}>
          이전 박스 더 보기 ({visibleCount}/{boxRows.length})
        </button>
      )}
    </div>
  );
}

function BoxDoneScreen({
  result,
  meta,
  session,
  onRedo,
  onOpenLuck,
  onOpenHitDex,
  onChangeSet,
  onCardClick,
  onResetSession,
}: {
  result: BoxResult;
  meta: SetMeta;
  session: Session;
  onRedo: () => void;
  onOpenLuck: (mode: OpenLuckMode) => void;
  onOpenHitDex: () => void;
  onChangeSet: () => void;
  onCardClick: (c: Card) => void;
  onResetSession: () => void;
}) {
  const allCards = result.packs.flatMap((p) => p.cards);
  const rares = allCards.filter((c) => c.rarity && RARE_RARITIES.has(c.rarity));
  const bonusPacks = result.packs.filter((pack) => pack.is_bonus);
  const bonusCards = new Set(bonusPacks.flatMap((pack) => pack.cards));

  return (
    <div className="px-4 py-6 max-w-6xl mx-auto">
      <div className="mb-6">
        <h2 className="text-3xl font-black tracking-tight">{isBundleSet(meta) ? '스페셜 세트 결과' : '박스깡 결과'}</h2>
        <p className="text-gray-400 text-sm mt-1">
          {meta.name_ko} · ₩{meta.box_price_krw.toLocaleString()} · {isBundleSet(meta) || bonusPacks.length > 0 ? `${packCountLabel(result.packs)} · ` : ''}{allCards.length}장
        </p>
      </div>

      <div className="mb-6">
        <SummaryGrid summary={result.summary} meta={meta} />
      </div>

      <section className="mb-8">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">
          ✨ 이번 박스 레어 ({rares.length}장) — 등급 토글로 필터
        </h3>
        <RarityFilteredGrid key={result.seed} cards={allCards} bonusCards={bonusCards} onCardClick={onCardClick} />
        {meta.code === 'm6a-30th-celebration' && (
          <CelebrationPikachuResult key={result.seed} cards={allCards} onCardClick={onCardClick} />
        )}
        <LazyGallery className="mt-3" summary={
          <summary className="cursor-pointer text-[10px] text-gray-700 hover:text-gray-500 select-none w-fit">
            전체 {allCards.length}장 보기 (커먼/언커먼 포함)
          </summary>
          }>
          <div className="mt-3">
            <CollectionGrid cards={allCards} onCardClick={onCardClick} />
          </div>
        </LazyGallery>
      </section>

      {/* 액션 버튼 */}
      <div className="mb-5 flex flex-wrap justify-center gap-3">
        <button
          onClick={onRedo}
          className="px-10 py-3 bg-gradient-to-br from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 active:scale-95 rounded-xl font-bold transition shadow-lg shadow-red-900/40"
        >
          {isBundleSet(meta) ? '한 세트 더 깡!' : '한 박스 더 깡!'}
        </button>
        <button
          onClick={() => onOpenLuck('box')}
          className="px-6 py-3 bg-amber-500/90 text-gray-950 hover:bg-amber-400 active:scale-95 rounded-xl font-black transition shadow-lg shadow-amber-950/20"
        >
          내 운 보러가기
        </button>
        <button
          onClick={onOpenHitDex}
          className="rounded-xl bg-cyan-400/90 px-6 py-3 font-black text-gray-950 shadow-lg shadow-cyan-950/20 transition hover:bg-cyan-300 active:scale-95"
        >
          힛카드 기록 보러가기
        </button>
        <button
          onClick={onChangeSet}
          className="px-6 py-3 bg-gray-800 hover:bg-gray-700 active:scale-95 rounded-xl font-bold transition"
        >
          ← 다른 박스 선택
        </button>
      </div>

      {(session.boxes > 0 || session.packs > 0) && (
        <LazyGallery className="mb-8 pt-6 border-t border-white/5" defaultOpen={session.boxes <= 1} summary={
          <summary className="cursor-pointer list-none flex items-start justify-between gap-3 text-xs font-bold text-gray-400 tracking-wider hover:text-gray-200">
            <span>
              🗂 지금까지 깐 카드 — 박스 {session.boxes} · 팩 {session.packs} ·{' '}
              {session.cost.toLocaleString()}원
              {getHitCounts(session.cards).map(({ rarity, count, sample }) => (
                <span key={rarity} className={RARITY_TEXT_COLOR[rarity]}>
                  {' · '}{rarityLabel(rarity, sample)} {count}장
                </span>
              ))}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (window.confirm('지금까지 깐 카드 기록을 모두 초기화할까요?\n힛카드 기록은 유지됩니다.')) onResetSession();
              }}
              className="ml-4 shrink-0 normal-case font-normal text-gray-500 hover:text-red-400 transition-colors underline-offset-2 hover:underline tracking-normal"
            >
              초기화
            </button>
          </summary>
          }>
          <div className="mt-3">
            <SessionByBox session={session} onCardClick={onCardClick} />
            <LazyGallery className="text-xs text-gray-500 mt-4" summary={
              <summary className="cursor-pointer hover:text-gray-300">
                누적 전체 {session.cards.length}장 보기 (박스 합산)
              </summary>
              }>
              <div className="mt-3">
                <CollectionGrid cards={session.cards} onCardClick={onCardClick} />
              </div>
            </LazyGallery>
          </div>
        </LazyGallery>
      )}

      <p className="text-[11px] text-gray-600 text-center mt-6">ⓘ {PROBABILITY_META.disclaimer}</p>
      <p className="text-[10px] text-gray-700 text-center mt-1 font-mono break-all">
        seed: {result.seed}
      </p>
    </div>
  );
}

function PackDoneScreen({
  pack,
  seed,
  meta,
  session,
  onRedo,
  onOpenLuck,
  onOpenHitDex,
  onChangeSet,
  onCardClick,
}: {
  pack: PackResult;
  seed: string;
  meta: SetMeta;
  session: Session;
  onRedo: () => void;
  onOpenLuck: (mode: OpenLuckMode) => void;
  onOpenHitDex: () => void;
  onChangeSet: () => void;
  onCardClick: (c: Card) => void;
}) {
  const hitCard = sortByRarity(pack.cards)[0];
  const isRareHit = hitCard?.rarity ? HIT_RARITIES.has(hitCard.rarity) : false;
  const sessionRares = sortByRarity(session.cards.filter((c) => c.rarity && RARE_RARITIES.has(c.rarity)));

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto flex flex-col items-center gap-6">
      <div className="text-center">
        <h2 className="text-3xl font-black tracking-tight">일반 낱팩 1팩</h2>
        <p className="text-gray-400 text-sm mt-1">
          {meta.name_ko} · ₩{meta.pack_price_krw.toLocaleString()} · {pack.cards.length}장
        </p>
      </div>

      {isRareHit && (
        <p className="text-base font-bold text-amber-300 animate-pulse">
          ✨ {rarityLabel(hitCard.rarity!, hitCard)} 당첨!
        </p>
      )}

      <div className="grid grid-cols-5 gap-3 sm:gap-4 w-full">
        {pack.cards.map((card, i) => (
          <CardTile
            key={i}
            card={card}
            size="lg"
            onClick={() => onCardClick(card)}
            premiumSparkle={isPremiumSparkleRarity(card.rarity, card)}
          />
        ))}
      </div>

      {(session.boxes > 0 || session.packs > 0) && (
        <section className="w-full pt-4 border-t border-white/5">
          <h3 className="text-xs font-bold text-gray-400 tracking-wider mb-3">
            🗂 지금까지 깐 카드 — 박스 {session.boxes} · 팩 {session.packs} ·{' '}
            {session.cost.toLocaleString()}원
            {getHitCounts(session.cards).map(({ rarity, count, sample }) => (
              <span key={rarity} className={RARITY_TEXT_COLOR[rarity]}>
                {' · '}{rarityLabel(rarity, sample)} {count}장
              </span>
            ))}
          </h3>
          {sessionRares.length > 0 && (
            <CollectionGrid cards={sessionRares} onCardClick={onCardClick} />
          )}
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-3 mt-4">
        <button
          onClick={onRedo}
          className="px-10 py-3 bg-gradient-to-br from-blue-600 to-indigo-700 hover:from-blue-500 hover:to-indigo-600 active:scale-95 rounded-xl font-bold transition shadow-lg shadow-blue-900/40"
        >
          1팩 더!
        </button>
        <button
          onClick={() => onOpenLuck('pack')}
          className="px-6 py-3 bg-amber-500/90 text-gray-950 hover:bg-amber-400 active:scale-95 rounded-xl font-black transition shadow-lg shadow-amber-950/20"
        >
          내 운 보러가기
        </button>
        <button
          onClick={onOpenHitDex}
          className="rounded-xl bg-cyan-400/90 px-6 py-3 font-black text-gray-950 shadow-lg shadow-cyan-950/20 transition hover:bg-cyan-300 active:scale-95"
        >
          힛카드 기록 보러가기
        </button>
        <button
          onClick={onChangeSet}
          className="px-6 py-3 bg-gray-800 hover:bg-gray-700 active:scale-95 rounded-xl font-bold transition"
        >
          ← 다른 박스 선택
        </button>
      </div>

      <p className="text-[11px] text-gray-600 text-center">
        ⓘ 자판기 모드는 박스 보장룰이 없습니다
      </p>
      <p className="text-[10px] text-gray-700 text-center font-mono break-all">seed: {seed}</p>
    </div>
  );
}

export function BoxSimulator({
  setMeta,
  onChangeSet,
  onOpenLuck,
  onOpenHitDex,
  accountBar,
}: {
  setMeta: SetMeta;
  onChangeSet: () => void;
  onOpenLuck: (mode: OpenLuckMode) => void;
  onOpenHitDex: () => void;
  accountBar?: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [mode, setMode] = useState<Mode | null>(null);
  const [boxResult, setBoxResult] = useState<BoxResult | null>(null);
  const [packResult, setPackResult] = useState<{ pack: PackResult; seed: string } | null>(null);
  const [packIdx, setPackIdx] = useState(0);
  const [flippedSet, setFlippedSet] = useState<Set<number>>(new Set());
  const [session, setSession] = useState<Session>(EMPTY_SESSION);
  const [modalCard, setModalCard] = useState<Card | null>(null);
  // "한 박스 더 깡!" 클릭 시 트랜지션 — 그 외엔 null
  const [pendingBoxRedo, setPendingBoxRedo] = useState<'box-auto' | 'box-manual' | 'box-instant' | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const manualPacksRecorded = useRef<Set<number>>(new Set());

  // 마운트 1회 — 세션을 localStorage에서 복구
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSession(loadStoredSession());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // 세션 변경 → localStorage 저장 (hydrate 끝나기 전엔 덮어쓰지 않음)
  useEffect(() => {
    if (!hydrated) return;
    saveOpeningSession(session);
  }, [session, hydrated]);

  // 세트 변경 시 시뮬 상태만 리셋 (세션은 유지 — 사용자가 직접 리셋)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPhase('idle');
      setMode(null);
      setBoxResult(null);
      setPackResult(null);
      setPackIdx(0);
      setFlippedSet(new Set());
      setPendingBoxRedo(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [setMeta.code]);

  const resetSession = useCallback(() => {
    setSession(EMPTY_SESSION);
  }, []);

  const openCardModal = useCallback(
    (card: Card) => {
      trackUserEvent({
        eventName: 'open_card_modal',
        setCode: setMeta.code,
        mode: mode === 'pack' ? 'pack' : 'box',
        rarity: card.rarity ?? null,
      });
      setModalCard(card);
    },
    [mode, setMeta.code],
  );

  const startBox = useCallback(
    (m: 'box-auto' | 'box-manual' | 'box-instant') => {
      manualPacksRecorded.current = new Set();
      const result = isBundleSet(setMeta)
        ? simulateBundle(setMeta)
        : simulateBox(setMeta.cards, setMeta.box_size, setMeta.type, setMeta.pack_size, undefined, setMeta.code);
      setBoxResult(result);
      setMode(m);
      setPackIdx(0);
      setFlippedSet(new Set());
      setPendingBoxRedo(null);
      setPhase(m === 'box-instant' ? 'done' : 'reveal');
      // 박스 전체 카드 이미지 미리 로딩 — 팩 펼칠 때 이미 캐시됨
      if (CARD_IMAGES_ENABLED) {
        const urls = result.packs
          .flatMap((p) => p.cards)
          .filter((c) => c.image_url)
          .map((c) => c.image_url!);
        preloadCardImages(urls, { limit: 18 });
      }
    },
    [setMeta],
  );

  // "한 박스 더 깡!" — 트랜지션 띄우고 BETWEEN_MS 후 새 박스 시작
  const triggerBoxRedo = useCallback((m: 'box-auto' | 'box-manual' | 'box-instant') => {
    trackUserEvent({ eventName: 'open_again', setCode: setMeta.code, mode: 'box' });
    setPendingBoxRedo(m);
  }, [setMeta.code]);

  useEffect(() => {
    if (!pendingBoxRedo) return;
    const target = pendingBoxRedo;
    const t = setTimeout(() => {
      startBox(target);
    }, BETWEEN_MS);
    return () => clearTimeout(t);
  }, [pendingBoxRedo, startBox]);

  const startPack = useCallback(() => {
    if (isBundleSet(setMeta)) return;
    const result = simulatePack(setMeta.cards, setMeta.type, setMeta.pack_size, undefined, setMeta.code);
    setPackResult(result);
    setMode('pack');
    setPhase('done');
  }, [setMeta]);

  // phase 가 done 으로 진입할 때 1회 세션 누적 + Supabase 트래킹
  useEffect(() => {
    if (phase !== 'done') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (mode === 'pack' && packResult) {
        const opening = createLuckOpening(setMeta, { packs: 1 });
        const event = createOpeningEvent({
          setMeta,
          unit: 'pack',
          source: 'box-simulator',
          cards: packResult.pack.cards,
          boxCount: 0,
          packCount: 1,
          krw: setMeta.pack_price_krw,
        });
        addOpeningCardsToHitDex(packResult.pack.cards, setMeta);
        setSession((s) => ({
          ...s,
          packs: s.packs + 1,
          cost: s.cost + setMeta.pack_price_krw,
          cards: [...s.cards, ...packResult.pack.cards],
          openingEvents: [...s.openingEvents, event],
        }));
        trackSim({ setCode: setMeta.code, mode: 'pack', boxCount: 0, packCount: 1, krw: setMeta.pack_price_krw, luck: summarizeLuckEvent(packResult.pack.cards, opening, setMeta) });
      } else if (mode === 'box-manual' && boxResult) {
        // 카드는 advancePack에서 팩별로 이미 누적됨; skip(전체결과 바로보기) 시 미기록 팩 보완
        const all = boxResult.packs.flatMap((p) => p.cards);
        const skipped = boxResult.packs.flatMap((p, i) =>
          manualPacksRecorded.current.has(i) ? [] : p.cards,
        );
        const opening = createLuckOpening(setMeta, { boxes: 1 });
        const event = createOpeningEvent({
          setMeta,
          unit: 'box',
          source: 'box-simulator',
          cards: all,
          boxCount: 1,
          packCount: setMeta.box_size,
          krw: setMeta.box_price_krw,
        });
        boxResult.packs.forEach((_, i) => manualPacksRecorded.current.add(i));
        addOpeningCardsToHitDex(skipped, setMeta);
        setSession((s) => ({
          ...s,
          boxes: s.boxes + 1,
          cost: s.cost + setMeta.box_price_krw,
          ...(skipped.length > 0 && { cards: [...s.cards, ...skipped] }),
          openingEvents: [...s.openingEvents, event],
        }));
        trackSim({ setCode: setMeta.code, mode: 'box', boxCount: 1, packCount: setMeta.box_size, krw: setMeta.box_price_krw, luck: summarizeLuckEvent(all, opening, setMeta) });
      } else if (mode && mode !== 'pack' && boxResult) {
        const all = boxResult.packs.flatMap((p) => p.cards);
        const opening = createLuckOpening(setMeta, { boxes: 1 });
        const event = createOpeningEvent({
          setMeta,
          unit: 'box',
          source: 'box-simulator',
          cards: all,
          boxCount: 1,
          packCount: setMeta.box_size,
          krw: setMeta.box_price_krw,
        });
        addOpeningCardsToHitDex(all, setMeta);
        setSession((s) => ({
          ...s,
          boxes: s.boxes + 1,
          cost: s.cost + setMeta.box_price_krw,
          cards: [...s.cards, ...all],
          openingEvents: [...s.openingEvents, event],
        }));
        trackSim({ setCode: setMeta.code, mode: 'box', boxCount: 1, packCount: setMeta.box_size, krw: setMeta.box_price_krw, luck: summarizeLuckEvent(all, opening, setMeta) });
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, boxResult?.seed, packResult?.seed]);

  // 다음 팩으로 즉시 이동. 마지막 팩이면 결과 화면으로.
  // 수동 모드: 팩 완료 시마다 즉시 카드 세션 누적
  const advancePack = useCallback(() => {
    if (!boxResult) return;
    if (mode === 'box-manual' && !manualPacksRecorded.current.has(packIdx)) {
      manualPacksRecorded.current.add(packIdx);
      const packCards = boxResult.packs[packIdx].cards;
      addOpeningCardsToHitDex(packCards, setMeta);
      setSession((s) => ({ ...s, cards: [...s.cards, ...packCards] }));
    }
    if (packIdx + 1 >= boxResult.packs.length) {
      setPhase('done');
    } else {
      setPackIdx(packIdx + 1);
      setFlippedSet(new Set());
    }
  }, [boxResult, packIdx, mode, setMeta]);

  const flipCard = useCallback((i: number) => {
    setFlippedSet((s) => {
      if (s.has(i)) return s;
      const next = new Set(s);
      next.add(i);
      return next;
    });
  }, []);

  const skipToDone = useCallback(() => {
    setPhase('done');
    setFlippedSet(new Set());
  }, []);

  // 자동 모드 — stagger reveal 끝난 뒤 hold 후 다음 팩(또는 결과)
  useEffect(() => {
    if (phase !== 'reveal' || mode !== 'box-auto' || !boxResult) return;
    const total = boxResult.packs.length;
    const pack = boxResult.packs[packIdx];
    if (!pack) return;
    const hitIdx = pack.cards.length - 1;
    const hitCard = sortByRarity(pack.cards)[0];
    const isRareHit = hitCard?.rarity ? HIT_RARITIES.has(hitCard.rarity) : false;
    const revealEnd = hitIdx * REVEAL_STAGGER_MS + (isRareHit ? 200 : 0) + REVEAL_BASE_MS;
    const hold = isRareHit ? HIT_HOLD_MS : NORMAL_HOLD_MS;
    const t = setTimeout(() => {
      if (packIdx + 1 >= total) {
        setPhase('done');
      } else {
        setPackIdx(packIdx + 1);
        setFlippedSet(new Set());
      }
    }, revealEnd + hold);
    return () => clearTimeout(t);
  }, [phase, mode, packIdx, boxResult]);

  // 키보드 — 박스 모드 (자동/수동 공통)
  useEffect(() => {
    if (phase !== 'reveal' || (mode !== 'box-auto' && mode !== 'box-manual') || !boxResult) return;
    const h = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'ArrowRight' && e.code !== 'Enter') return;
      e.preventDefault();
      if (mode === 'box-manual') {
        const pack = boxResult.packs[packIdx];
        const ni = pack.cards.findIndex((_, i) => !flippedSet.has(i));
        if (ni !== -1) {
          flipCard(ni);
          return;
        }
      }
      advancePack();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [phase, mode, boxResult, packIdx, flippedSet, flipCard, advancePack]);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="shrink-0 border-b border-gray-800/80 px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <button
            onClick={onChangeSet}
            className="shrink-0 text-xs text-gray-400 hover:text-white transition-colors px-2 py-1 rounded hover:bg-white/5"
          >
            ← 세트 선택
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight truncate">PokéSim KR</h1>
            <p className="text-xs text-gray-400 mt-1 truncate">{setMeta.name_ko}</p>
          </div>
        </div>
        <div className="flex w-full shrink-0 items-center justify-end gap-3 sm:ml-auto sm:w-auto">
            {accountBar}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 박스 재시작 트랜지션 — 다른 화면 모두 덮음 */}
        {pendingBoxRedo ? (
          <TransitionScreen
            label="새 박스 까는 중..."
            sublabel={`박스 #${session.boxes + 1} 준비 중`}
            gifIndex={session.boxes}
          />
        ) : (
          <>
            {phase === 'idle' && (
              <IdleScreen
                meta={setMeta}
                session={session}
                onStartBox={startBox}
                onResetSession={resetSession}
              />
            )}

            {phase === 'reveal' && boxResult && mode === 'box-auto' && (
              <AutoBoxReveal
                result={boxResult}
                packIdx={packIdx}
                onAdvance={advancePack}
                onSkip={skipToDone}
                onCardClick={openCardModal}
              />
            )}

            {phase === 'reveal' && boxResult && mode === 'box-manual' && (
              <ManualBoxReveal
                result={boxResult}
                packIdx={packIdx}
                flippedSet={flippedSet}
                onFlip={flipCard}
                onAdvance={advancePack}
                onSkip={skipToDone}
                onCardClick={openCardModal}
              />
            )}

            {phase === 'done' && boxResult && mode && mode !== 'pack' && (
              <BoxDoneScreen
                result={boxResult}
                meta={setMeta}
                session={session}
                onRedo={() => triggerBoxRedo(mode)}
                onOpenLuck={onOpenLuck}
                onOpenHitDex={onOpenHitDex}
                onChangeSet={onChangeSet}
                onCardClick={openCardModal}
                onResetSession={resetSession}
              />
            )}

            {phase === 'done' && packResult && mode === 'pack' && (
              <PackDoneScreen
                pack={packResult.pack}
                seed={packResult.seed}
                meta={setMeta}
                session={session}
                onRedo={() => {
                  trackUserEvent({ eventName: 'open_again', setCode: setMeta.code, mode: 'pack' });
                  startPack();
                }}
                onOpenLuck={onOpenLuck}
                onOpenHitDex={onOpenHitDex}
                onChangeSet={onChangeSet}
                onCardClick={openCardModal}
              />
            )}
          </>
        )}
      </main>

      {modalCard && <CardModal card={modalCard} onClose={() => setModalCard(null)} />}
    </div>
  );
}
