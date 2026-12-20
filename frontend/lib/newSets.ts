const LATEST_SIM_SET_CODES = [
  's7d-skyscraping-perfect',
  'xy11-explosive-fighter',
  'xy11-cruel-traitor',
  'xy10-awakening-psychic-king',
  'xy9-rage-broken-heavens',
] as const;

// 직전 업데이트(2026-12-11): 최근 두 차례 업데이트만 NEW 탭에 모은다.
const PREVIOUS_SIM_SET_CODES = [
  'm7-wave-seeker',
] as const;

export const NEW_SIM_SET_CODES = [
  ...LATEST_SIM_SET_CODES,
  ...PREVIOUS_SIM_SET_CODES,
] as const;

export const LATEST_SET_UPDATE_LABEL = 'NEW · 12/21';
export const LATEST_SET_UPDATE_TITLE = '신규 세트 5종 추가';
export const LATEST_SET_UPDATE_SETS = '마천퍼펙트 · 타오르는 투사 · 냉혹한 반역자 · 초능력의 제왕 · 천공의 분노';

const NEW_SIM_SET_CODE_SET = new Set<string>(NEW_SIM_SET_CODES);
const LATEST_SIM_SET_CODE_SET = new Set<string>(LATEST_SIM_SET_CODES);

export function isNewSimSet(code: string): boolean {
  return NEW_SIM_SET_CODE_SET.has(code)
    || (code === 's8a-25th-anniversary-special' && NEW_SIM_SET_CODE_SET.has('s8a-25th-anniversary'));
}

/** Show the latest update first, then the preceding update and existing sets. */
export function sortNewSimSetsFirst<T extends { code: string }>(sets: T[]): T[] {
  const rank = (code: string) => {
    const canonical = code === 's8a-25th-anniversary-special' ? 's8a-25th-anniversary' : code;
    return LATEST_SIM_SET_CODE_SET.has(canonical) ? 0 : NEW_SIM_SET_CODE_SET.has(canonical) ? 1 : 2;
  };
  return [...sets].sort((a, b) => rank(a.code) - rank(b.code));
}
