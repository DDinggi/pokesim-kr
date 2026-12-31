import { App } from '../components/App';
import type { SetMeta } from '../lib/types';
import { resolveBundleSet } from '../lib/bundle';

// 세트 JSON을 정적 import — 빌드 타임에 RSC payload로 인라인되어
// Cloudflare Workers 런타임에 fs 의존성이 남지 않도록 한다.
// (readFileSync 사용 시 unenv가 fs를 polyfill하지 못해 500 발생)
import sv11bBlackBolt from '../public/sets/sv11b-black-bolt.json';
import sv11aWhiteFlare from '../public/sets/sv11a-white-flare.json';
import sv10Glory from '../public/sets/sv10-glory.json';
import sv9aBlazingArena from '../public/sets/sv9a-blazing-arena.json';
import sv9BattlePartners from '../public/sets/sv9-battle-partners.json';
import sv8aTerastalFesta from '../public/sets/sv8a-terastal-festa.json';
import sv8SuperElectric from '../public/sets/sv8-super-electric.json';
import sv7aParadiseDragona from '../public/sets/sv7a-paradise-dragona.json';
import sv7StellarMiracle from '../public/sets/sv7-stellar-miracle.json';
import sv6aNightWanderer from '../public/sets/sv6a-night-wanderer.json';
import sv6Mask from '../public/sets/sv6-mask.json';
import sv5aCrimsonHaze from '../public/sets/sv5a-crimson-haze.json';
import sv5mCyberJudge from '../public/sets/sv5m-cyber-judge.json';
import sv5kWildForce from '../public/sets/sv5k-wild-force.json';
import sv4aShinyTreasureEx from '../public/sets/sv4a-shiny-treasure-ex.json';
import sv4mFutureFlash from '../public/sets/sv4m-future-flash.json';
import sv4kAncientRoar from '../public/sets/sv4k-ancient-roar.json';
import sv3aRagingSurf from '../public/sets/sv3a-raging-surf.json';
import sv3BlackFlameRuler from '../public/sets/sv3-black-flame-ruler.json';
import sv2a151 from '../public/sets/sv2a-151.json';
import sv2pSnowHazard from '../public/sets/sv2p-snow-hazard.json';
import sv2dClayBurst from '../public/sets/sv2d-clay-burst.json';
import sv1aTriplet from '../public/sets/sv1a-triplet.json';
import sv1vVioletEx from '../public/sets/sv1v-violet-ex.json';
import sv1sScarletEx from '../public/sets/sv1s-scarlet-ex.json';
import s12aVstarUniverse from '../public/sets/s12a-vstar-universe.json';
import s12ParadigmTrigger from '../public/sets/s12-paradigm-trigger.json';
import s11aIncandescentArcana from '../public/sets/s11a-incandescent-arcana.json';
import s11LostAbyss from '../public/sets/s11-lost-abyss.json';
import s10bPokemonGo from '../public/sets/s10b-pokemon-go.json';
import s10aDarkPhantasma from '../public/sets/s10a-dark-phantasma.json';
import s10dTimeGazer from '../public/sets/s10d-time-gazer.json';
import s10pSpaceJuggler from '../public/sets/s10p-space-juggler.json';
import siStartDeck100 from '../public/sets/si-start-deck-100.json';
import s9aBattleRegion from '../public/sets/s9a-battle-region.json';
import s9StarBirth from '../public/sets/s9-star-birth.json';
import s8bVmaxClimax from '../public/sets/s8b-vmax-climax.json';
import s8a25thAnniversary from '../public/sets/s8a-25th-anniversary.json';
import s8FusionArts from '../public/sets/s8-fusion-arts.json';
import s7rSkyStream from '../public/sets/s7r-sky-stream.json';
import s6aEeveeHeroes from '../public/sets/s6a-eevee-heroes.json';
import s6hSilverLance from '../public/sets/s6h-silver-lance.json';
import s6kJetBlackSpirit from '../public/sets/s6k-jet-black-spirit.json';
import s5aMatchlessFighters from '../public/sets/s5a-matchless-fighters.json';
import s5iSingleStrikeMaster from '../public/sets/s5i-single-strike-master.json';
import s5rRapidStrikeMaster from '../public/sets/s5r-rapid-strike-master.json';
import s4aShinyStarV from '../public/sets/s4a-shiny-star-v.json';
import s4AmazingVoltTackle from '../public/sets/s4-amazing-volt-tackle.json';
import s3aLegendaryHeartbeat from '../public/sets/s3a-legendary-heartbeat.json';
import s3InfinityZone from '../public/sets/s3-infinity-zone.json';
import s2aExplosiveWalker from '../public/sets/s2a-explosive-walker.json';
import s2RebellionCrash from '../public/sets/s2-rebellion-crash.json';
import s1aVmaxRising from '../public/sets/s1a-vmax-rising.json';
import s1wSword from '../public/sets/s1w-sword.json';
import s1hShield from '../public/sets/s1h-shield.json';
import sm12aTagTeamGxTagAllStars from '../public/sets/sm12a-tag-team-gx-tag-all-stars.json';
import sm12AlterGenesis from '../public/sets/sm12-alter-genesis.json';
import sm11bDreamLeague from '../public/sets/sm11b-dream-league.json';
import sm11aRemixBout from '../public/sets/sm11a-remix-bout.json';
import sm11MiracleTwin from '../public/sets/sm11-miracle-twin.json';
import sm8BurstImpact from '../public/sets/sm8-burst-impact.json';
import sm7bFairyRise from '../public/sets/sm7b-fairy-rise.json';
import sm7aPlasmaSpark from '../public/sets/sm7a-plasma-spark.json';
import sm7SkyCharisma from '../public/sets/sm7-sky-charisma.json';
import sm6bChampionRoad from '../public/sets/sm6b-champion-road.json';
import sm6aDragonStorm from '../public/sets/sm6a-dragon-storm.json';
import sm6ForbiddenLight from '../public/sets/sm6-forbidden-light.json';
import sm5plusUltraForce from '../public/sets/sm5plus-ultra-force.json';
import sm5sUltraSun from '../public/sets/sm5s-ultra-sun.json';
import sm5mUltraMoon from '../public/sets/sm5m-ultra-moon.json';
import sm4plusGxBattleBoost from '../public/sets/sm4plus-gx-battle-boost.json';
import sm3plusShiningLegends from '../public/sets/sm3plus-shining-legends.json';
import sm4sAwakenedHeroes from '../public/sets/sm4s-awakened-heroes.json';
import sm4aUltradimensionalBeasts from '../public/sets/sm4a-ultradimensional-beasts.json';
import smxyBestOfXy from '../public/sets/smxy-best-of-xy.json';
import sm3hRainbowInDarkness from '../public/sets/sm3h-rainbow-in-darkness.json';
import sm3nDarknessDevoursLight from '../public/sets/sm3n-darkness-devours-light.json';
import sm2plusNewTrials from '../public/sets/sm2plus-new-trials.json';
import sm2kAlolanSunlight from '../public/sets/sm2k-alolan-sunlight.json';
import sm2lAlolanMoonlight from '../public/sets/sm2l-alolan-moonlight.json';
import sm1plusSunMoon from '../public/sets/sm1plus-sun-moon.json';
import sm1sSunCollection from '../public/sets/sm1s-sun-collection.json';
import sm1mMoonCollection from '../public/sets/sm1m-moon-collection.json';
import sm4plusGxBattleBoostRemaster from '../public/sets/sm4plus-gx-battle-boost-remaster.json';
import sm9TagBolt from '../public/sets/sm9-tag-bolt.json';
import sm8aDarkOrder from '../public/sets/sm8a-dark-order.json';
import sm9bFullMetalWall from '../public/sets/sm9b-full-metal-wall.json';
import sm9aNightUnison from '../public/sets/sm9a-night-unison.json';
import sm10bSkyLegend from '../public/sets/sm10b-sky-legend.json';
import sm10aGgEnd from '../public/sets/sm10a-gg-end.json';
import sm10DoubleBlaze from '../public/sets/sm10-double-blaze.json';
import smp2DetectivePikachu from '../public/sets/smp2-detective-pikachu.json';
import sm8bGxUltraShiny from '../public/sets/sm8b-gx-ultra-shiny.json';
import xy6EmeraldBreak from '../public/sets/xy6-emerald-break.json';
import xy7BanditRing from '../public/sets/xy7-bandit-ring.json';
import xy8BlueShock from '../public/sets/xy8-blue-shock.json';
import xy8RedFlash from '../public/sets/xy8-red-flash.json';
import cp3PokekyunCollection from '../public/sets/cp3-pokekyun-collection.json';
import mStartDeck100 from '../public/sets/m-start-deck-100.json';
import m4NinjaSpinner from '../public/sets/m4-ninja-spinner.json';
import m5AbyssEye from '../public/sets/m5-abyss-eye.json';
import m6StormEmerald from '../public/sets/m6-storm-emerald.json';
import m7WaveSeeker from '../public/sets/m7-wave-seeker.json';
import s7dSkyscrapingPerfect from '../public/sets/s7d-skyscraping-perfect.json';
import xy9RageBrokenHeavens from '../public/sets/xy9-rage-broken-heavens.json';
import xy10AwakeningPsychicKing from '../public/sets/xy10-awakening-psychic-king.json';
import xy11ExplosiveFighter from '../public/sets/xy11-explosive-fighter.json';
import xy11CruelTraitor from '../public/sets/xy11-cruel-traitor.json';
import m6a30thCelebration from '../public/sets/m6a-30th-celebration.json';
import mNihilZero from '../public/sets/m-nihil-zero.json';
import mDreamEx from '../public/sets/m-dream-ex.json';
import mInfernoX from '../public/sets/m-inferno-x.json';
import mMegaBrave from '../public/sets/m-mega-brave.json';
import mMegaSymphonia from '../public/sets/m-mega-symphonia.json';
import mMagikarpSpecialSetRaw from '../public/sets/m-magikarp-special-set.json';

const magikarpBundleSources = [
  mMegaBrave,
  mMegaSymphonia,
  mInfernoX,
  mNihilZero,
  m4NinjaSpinner,
  m5AbyssEye,
  mDreamEx,
] as SetMeta[];
const mMagikarpSpecialSet = resolveBundleSet(
  mMagikarpSpecialSetRaw as SetMeta,
  magikarpBundleSources,
);

const sets: SetMeta[] = [
  // MEGA 시리즈
  m6a30thCelebration,
  m7WaveSeeker, m4NinjaSpinner, m5AbyssEye, m6StormEmerald, mNihilZero, mDreamEx, mInfernoX, mMegaBrave, mMegaSymphonia,
  mStartDeck100,
  mMagikarpSpecialSet,
  // SV 시리즈
  sv11bBlackBolt, sv11aWhiteFlare, sv10Glory, sv9aBlazingArena,
  sv9BattlePartners, sv8aTerastalFesta, sv8SuperElectric,
  sv7aParadiseDragona, sv7StellarMiracle,
  sv6aNightWanderer, sv6Mask,
  sv5aCrimsonHaze, sv5mCyberJudge, sv5kWildForce,
  sv4aShinyTreasureEx, sv4mFutureFlash, sv4kAncientRoar,
  sv3aRagingSurf, sv3BlackFlameRuler,
  sv2a151, sv2pSnowHazard, sv2dClayBurst,
  sv1aTriplet, sv1vVioletEx, sv1sScarletEx,
  s12aVstarUniverse, s12ParadigmTrigger,
  s11aIncandescentArcana, s11LostAbyss, s10bPokemonGo,
  s10aDarkPhantasma, s10dTimeGazer, s10pSpaceJuggler, siStartDeck100,
  s9aBattleRegion, s9StarBirth, s8bVmaxClimax, s8a25thAnniversary,
  s8FusionArts, s7dSkyscrapingPerfect, s7rSkyStream, s6aEeveeHeroes, s6hSilverLance,
  s6kJetBlackSpirit, s5aMatchlessFighters,
  s5iSingleStrikeMaster, s5rRapidStrikeMaster,
  s4aShinyStarV, s4AmazingVoltTackle,
  s3aLegendaryHeartbeat, s3InfinityZone,
  s2aExplosiveWalker, s2RebellionCrash,
  s1aVmaxRising, s1wSword, s1hShield,
  sm12aTagTeamGxTagAllStars, sm12AlterGenesis, sm11bDreamLeague,
  sm11aRemixBout, sm11MiracleTwin,
  sm8BurstImpact, sm7bFairyRise, sm7aPlasmaSpark, sm7SkyCharisma, sm6bChampionRoad,
  sm6aDragonStorm, sm6ForbiddenLight, sm5plusUltraForce,
  sm5sUltraSun, sm5mUltraMoon, sm4plusGxBattleBoost,
  sm3plusShiningLegends, sm4sAwakenedHeroes, sm4aUltradimensionalBeasts,
  smxyBestOfXy, sm3hRainbowInDarkness, sm3nDarknessDevoursLight,
  sm2plusNewTrials, sm2kAlolanSunlight, sm2lAlolanMoonlight,
  sm1plusSunMoon, sm1sSunCollection, sm1mMoonCollection,
  sm4plusGxBattleBoostRemaster,
  sm9TagBolt, sm8aDarkOrder, sm9bFullMetalWall, sm9aNightUnison, sm10bSkyLegend, sm10aGgEnd,
  sm10DoubleBlaze, smp2DetectivePikachu, sm8bGxUltraShiny,
  // XY 시리즈
  xy11ExplosiveFighter,
  xy11CruelTraitor,
  cp3PokekyunCollection,
  xy10AwakeningPsychicKing,
  xy9RageBrokenHeavens,
  xy8RedFlash,
  xy8BlueShock,
  xy7BanditRing,
  xy6EmeraldBreak,
] as SetMeta[];

export default function Home() {
  return <App sets={sets} />;
}
