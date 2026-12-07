export const PERIOD_KEYS = ['today', 'month', 'last30', 'allTime'] as const;
export type PeriodKey = (typeof PERIOD_KEYS)[number];

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: '오늘',
  month: '이번 달',
  last30: '최근 30일',
  allTime: '전체 기간'
};

export function isPeriodKey(value: unknown): value is PeriodKey {
  return typeof value === 'string' && (PERIOD_KEYS as readonly string[]).includes(value);
}

export interface ModelUsage {
  model: string;
  tokens: number;
  share: number;
}

export interface ClientUsage {
  client: string;
  tokens: number;
  share: number;
}

export interface DailyPoint {
  date: string;
  tokens: number;
  costUsd?: number;
}

export interface TokenComponents {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  /** 구성 비율을 계산한 세션들의 총 토큰 수. */
  measuredTokens: number;
}

/** 선택 필드는 공개 설정에서 가릴 수 있다. 값이 없으면 화면에 그리지 않는다. */
export interface SessionSummary {
  deviceId?: string;
  client?: string;
  sessionId?: string;
  folderLabel?: string;
  totalTokens: number;
  costUsd?: number;
  messageCount: number;
  activeTimeMs?: number | null;
  startedAt: string | null;
  lastUsedAt: string | null;
  models?: ModelUsage[];
}

export interface ProjectSummary {
  slug: string;
  name: string;
  isPublic: boolean;
  /** 대표 이미지를 바꾼 시각. 이미지가 없으면 null. */
  iconUpdatedAt: string | null;
  period: PeriodKey;
  tokens: number;
  costUsd: number;
  unpricedTokens: number;
  activeTimeMs: number | null;
  models: ModelUsage[];
  clients: ClientUsage[];
  /** 오늘까지의 일별 합계(오래된 순). 활동 그래프에 사용. */
  daily: DailyPoint[];
  updatedAt: string | null;
}

/** 홈 카드가 그리는 값만 담은 프로젝트 데이터. `toProjectCardData`로 만든다. */
export interface ProjectCardData {
  slug: string;
  name: string;
  iconUpdatedAt: string | null;
  tokens: number;
  costUsd: number;
  /** 토큰이 가장 많은 모델. 모델이 없으면 null. */
  topModel: string | null;
  daily: Pick<DailyPoint, 'date' | 'tokens'>[];
}

/** 관리자 목록 카드가 그리는 값. 홈 카드 값에 공개 상태와 폴더 정보를 더한다. */
export type AdminProjectCardData = ProjectCardData & {
  isPublic: boolean;
  listed: boolean;
  folderCount: number;
  folderLabels: string[];
};

/** 상위 모델에 들지 못한 모델들을 묶는 이름. */
export const OTHER_MODEL_LABEL = '기타';

export interface ModelTrend {
  /** 누적 차트에 아래부터 쌓는 순서. */
  models: string[];
  /** `values`는 `models`와 같은 순서의 토큰 수. */
  points: { date: string; values: number[] }[];
}

/** 선택 필드는 공개 설정에서 가릴 수 있다. */
export interface DayDetail {
  date: string;
  tokens: number;
  costUsd?: number;
  unpricedTokens?: number;
  messageCount?: number;
  tokenComponents?: TokenComponents;
  models?: ModelUsage[];
  clients?: ClientUsage[];
  sessions?: SessionSummary[];
}

export interface FolderRef {
  key: string;
  label: string;
}

export interface PeriodTotals {
  tokens: number;
  costUsd?: number;
}

/** 세부 페이지에서 가릴 수 있는 요약 필드. */
type HideableSummaryKey = 'costUsd' | 'unpricedTokens' | 'activeTimeMs' | 'models' | 'clients' | 'daily';

/** 세부 페이지 데이터. 선택 필드는 공개 설정에서 가릴 수 있다. */
export interface ProjectDetail extends Omit<ProjectSummary, HideableSummaryKey> {
  costUsd?: number;
  unpricedTokens?: number;
  activeTimeMs?: number | null;
  models?: ModelUsage[];
  clients?: ClientUsage[];
  /** 오늘까지의 일별 합계(오래된 순). 활동 그래프에 사용. */
  daily?: DailyPoint[];
  periodTotals: Record<PeriodKey, PeriodTotals>;
  tokenComponents?: TokenComponents;
  recentSessions?: SessionSummary[];
  /** 선택한 기간의 일별 데이터. 추이 차트에 사용. */
  trend?: DailyPoint[];
  /** `trend`와 같은 날짜 범위의 모델별 일별 추이. 누적 차트에 사용. */
  modelTrend?: ModelTrend;
  /** 관리자에게만 포함됨. */
  folders?: FolderRef[];
  /** 공개 응답에서 잔디는 공개인데 하루 상세가 꺼졌을 때만 false로 담는다. 관리자 응답에는 없다. */
  dayDetail?: false;
}

export interface FolderMove {
  folder: string;
  /** 폴더를 가져올 프로젝트의 슬러그. */
  from: string;
}

export interface FolderProject {
  slug: string;
  name: string;
}

export interface DiscoveredFolder {
  key: string;
  label: string;
  allTimeTokens: number;
  last30Tokens: number;
  lastActiveDate: string | null;
  /** 이 폴더를 가진 프로젝트들 (이름순). */
  projects: FolderProject[];
}

export interface ProjectGroupInfo {
  id: number;
  slug: string;
  name: string;
  isPublic: boolean;
  /** 홈 목록에 보일지 여부. 공개 프로젝트에만 의미가 있다. */
  listed: boolean;
  folders: FolderRef[];
  bannerConfig: Partial<import('./bannerConfig').BannerConfig>;
  detailVisibility: import('./detailVisibility').DetailVisibility;
  createdAt: string;
  updatedAt: string;
  /** 대표 이미지를 바꾼 시각. 이미지가 없으면 null. */
  iconUpdatedAt: string | null;
}
