export const DETAIL_SECTIONS = [
  'cost',
  'activeTime',
  'models',
  'clients',
  'tokenComponents',
  'daily',
  'sessions',
  // 하루 상세 전용. 위쪽 항목보다 더 숨기는 쪽으로만 동작한다(dayVisibility 참고).
  'dayDetail',
  'dayTokenComponents',
  'dayModels',
  'dayClients',
  'daySessions'
] as const;
export type DetailSection = (typeof DETAIL_SECTIONS)[number];

export const DETAIL_SECTION_LABELS: Record<DetailSection, string> = {
  cost: '비용',
  activeTime: '활동 시간',
  models: '모델',
  clients: '클라이언트',
  tokenComponents: '토큰 구성',
  daily: '일별 활동',
  sessions: '세션 목록',
  dayDetail: '하루 상세',
  dayTokenComponents: '하루 상세 · 토큰 종류',
  dayModels: '하루 상세 · 모델',
  dayClients: '하루 상세 · 클라이언트',
  daySessions: '하루 상세 · 세션'
};

/** 공개 세부 페이지에 항목별로 표시할지 여부. */
export type DetailVisibility = Record<DetailSection, boolean>;

export const DEFAULT_DETAIL_VISIBILITY: DetailVisibility = {
  cost: true,
  activeTime: true,
  models: true,
  clients: true,
  tokenComponents: true,
  daily: true,
  sessions: true,
  dayDetail: true,
  dayTokenComponents: true,
  dayModels: true,
  dayClients: true,
  daySessions: true
};

/** 하루 상세 안에서 따로 켜고 끄는 부분. */
export type DaySubSection = 'dayTokenComponents' | 'dayModels' | 'dayClients' | 'daySessions';

/** 하루 상세의 각 부분이 따르는 위쪽(기간 전체) 항목. */
export const DAY_SECTION_PARENT: Record<DaySubSection, DetailSection> = {
  dayTokenComponents: 'tokenComponents',
  dayModels: 'models',
  dayClients: 'clients',
  daySessions: 'sessions'
};

/**
 * 하루 상세에 실제로 적용할 값. 위쪽 항목과 하루 상세 항목이 모두 켜져야 켜진다.
 * 서버의 하루 상세 응답과 공개 설정 미리보기가 같이 쓴다.
 */
export function dayVisibility(v: DetailVisibility): DetailVisibility {
  return {
    ...v,
    daily: v.daily && v.dayDetail,
    tokenComponents: v.tokenComponents && v.dayTokenComponents,
    models: v.models && v.dayModels,
    clients: v.clients && v.dayClients,
    sessions: v.sessions && v.daySessions
  };
}

function isSection(value: string): value is DetailSection {
  return (DETAIL_SECTIONS as readonly string[]).includes(value);
}

/**
 * 신뢰할 수 없는 부분 설정(저장된 JSON, 요청 본문 등)을 기본 설정 위에 합친다.
 * 알 수 없는 키와 boolean이 아닌 값은 무시한다.
 */
export function normalizeDetailVisibility(input: unknown, base: DetailVisibility = DEFAULT_DETAIL_VISIBILITY): DetailVisibility {
  const result = { ...base };
  if (input && typeof input === 'object') {
    for (const [key, value] of Object.entries(input)) {
      if (isSection(key) && typeof value === 'boolean') result[key] = value;
    }
  }
  return result;
}
