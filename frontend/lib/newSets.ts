const LATEST_SIM_SET_CODES = [
  'si-start-deck-100',
  'm7-wave-seeker',
] as const;

// 직전 공개 업데이트(2026-11-08): 최근 두 차례 업데이트만 NEW 탭에 모은다.
// 12/21 작업분(마천퍼펙트·XY9~XY11 5종)은 박스 이미지 준비 전까지 page.tsx 목록에서 빼 두었다.
const PREVIOUS_SIM_SET_CODES = [
  'cp3-pokekyun-collection',
  'xy8-red-flash',
  'xy8-blue-shock',
  'xy7-bandit-ring',
] as const;

export const NEW_SIM_SET_CODES = [
  ...LATEST_SIM_SET_CODES,
  ...PREVIOUS_SIM_SET_CODES,
] as const;

export const LATEST_SET_UPDATE_LABEL = 'NEW · 12/31';
export const LATEST_SET_UPDATE_TITLE = '파동시커 수정 · 스타트 덱 100 추가';
export const LATEST_SET_UPDATE_SETS = '파동시커 한국판 카드 반영 · 소드&실드 스타트 덱 100';
export const LATEST_SET_UPDATE_NOTE = '다들 올 한 해 고생하셨습니다. 내년에도 좋은일 많기를 기원하고 새해 복 많이 받으시길 바랍니다.';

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
