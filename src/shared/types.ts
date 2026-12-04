export const PERIOD_KEYS = ['today', 'month', 'last30', 'allTime'] as const;
export type PeriodKey = (typeof PERIOD_KEYS)[number];

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: 'Today',
  month: 'This month',
  last30: 'Last 30 days',
  allTime: 'All time'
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
  costUsd: number;
}

export interface TokenComponents {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  reasoningTokens: number;
  /** Total tokens of the sessions these components were measured from. */
  measuredTokens: number;
}

export interface SessionSummary {
  deviceId: string;
  client: string;
  sessionId: string;
  folderLabel: string;
  totalTokens: number;
  costUsd: number;
  messageCount: number;
  activeTimeMs: number | null;
  startedAt: string | null;
  lastUsedAt: string | null;
  models: ModelUsage[];
}

export interface ProjectSummary {
  slug: string;
  name: string;
  isPublic: boolean;
  period: PeriodKey;
  tokens: number;
  costUsd: number;
  unpricedTokens: number;
  activeTimeMs: number | null;
  models: ModelUsage[];
  clients: ClientUsage[];
  /** Daily totals ending today (oldest first), used for the activity graph. */
  daily: DailyPoint[];
  updatedAt: string | null;
}

export interface FolderRef {
  key: string;
  label: string;
}

export interface PeriodTotals {
  tokens: number;
  costUsd: number;
}

export interface ProjectDetail extends ProjectSummary {
  periodTotals: Record<PeriodKey, PeriodTotals>;
  tokenComponents: TokenComponents;
  recentSessions: SessionSummary[];
  /** Daily points for the selected period, used for the trend chart. */
  trend: DailyPoint[];
  /** Only present for admins. */
  folders?: FolderRef[];
}

export interface DiscoveredFolder {
  key: string;
  label: string;
  allTimeTokens: number;
  last30Tokens: number;
  lastActiveDate: string | null;
  groupSlug: string | null;
}

export interface ProjectGroupInfo {
  id: number;
  slug: string;
  name: string;
  isPublic: boolean;
  folders: FolderRef[];
  bannerConfig: Partial<import('./bannerConfig').BannerConfig>;
  createdAt: string;
  updatedAt: string;
}
