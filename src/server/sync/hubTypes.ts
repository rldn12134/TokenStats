/** Loose shapes of the token-monitor Hub API responses we consume. */

export interface HubProjectRow {
  label?: string;
  tokens?: number;
  costUsd?: number;
  unpricedTokens?: number;
  clients?: Record<string, number>;
  models?: Record<string, number>;
}

export interface HubSessionRow {
  client?: string;
  sessionId?: string;
  totalTokens?: number;
  costUsd?: number;
  messageCount?: number;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
  timedDurationMs?: number;
  startedAt?: string;
  lastUsedAt?: string;
  projectId?: string;
  projectLabel?: string;
  models?: Record<string, number>;
  modelCosts?: Record<string, number>;
}

export interface HubPeriod {
  totalTokens?: number;
  projects?: Record<string, HubProjectRow>;
  sessions?: Record<string, HubSessionRow>;
}

export interface HubPeriodWindow {
  key?: string;
  endsAt?: string;
}

export interface HubDevice {
  deviceId: string;
  hostname?: string;
  updatedAt?: string;
  receivedAt?: string;
  stale?: boolean;
  allTimeProjectsOmitted?: boolean;
  allTimeProjectsIncomplete?: boolean;
  projectsEnabled?: boolean;
  periodWindows?: {
    timeZone?: string;
    today?: HubPeriodWindow;
    month?: HubPeriodWindow;
  };
  periods?: {
    today?: HubPeriod;
    month?: HubPeriod;
    allTime?: HubPeriod;
  };
}

export interface HubStats {
  updatedAt?: string;
  devices?: HubDevice[];
  periods?: Record<string, HubPeriod>;
  fixedRangeRevisions?: Record<string, string>;
  allTimeProjectRevisions?: Record<string, string>;
}

export interface HubFixedRangeIndex {
  revision: string;
  totalPages?: number;
  ranges: Record<
    string,
    {
      start: string;
      end: string;
      firstPage: number;
      pageCount: number;
      sessions: number;
      projects: number;
      totals?: Record<string, unknown>;
    }
  >;
}

/** `[rangeName, 'sessions' | 'projects', key, row]` */
export type HubFixedRangeRow = [string, string, string, Record<string, unknown>];
