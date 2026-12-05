export const DETAIL_SECTIONS = ['cost', 'activeTime', 'models', 'clients', 'tokenComponents', 'daily', 'sessions'] as const;
export type DetailSection = (typeof DETAIL_SECTIONS)[number];

export const DETAIL_SECTION_LABELS: Record<DetailSection, string> = {
  cost: '비용',
  activeTime: '활동 시간',
  models: '모델',
  clients: '클라이언트',
  tokenComponents: '토큰 구성',
  daily: '일별 활동',
  sessions: '세션 목록'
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
  sessions: true
};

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
