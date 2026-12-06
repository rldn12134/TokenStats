import type { Db } from '../db/client';
import { getSyncState, setSyncState } from '../db/client';
import { HubClient, hubHeaders, type HubConfig } from './hubClient';
import { ingestHubAllTimeProjects, ingestHubDailyFixedRanges, ingestHubStatsSnapshot } from './hubIngestor';
import { getModelAliasSettings, normalizeModelAliasSettings, setModelAliasSettings } from './modelAliasSettings';

export interface SyncReport {
  ok: boolean;
  at: string;
  durationMs: number;
  devices: number;
  fixedRangesSynced: string[];
  allTimeSynced: string[];
  error?: string;
}

export interface SyncStatus {
  configured: boolean;
  hubUrl: string | null;
  streamConnected: boolean;
  lastSync: SyncReport | null;
  lastSuccessAt: string | null;
}

export const LAST_SYNC_KEY = 'hub:lastSync';
export const LAST_SUCCESS_KEY = 'hub:lastSuccessAt';

/** /api/stats와 변경된 fixed-range, 전체 기간 프로젝트 페이지를 DB로 가져온다. */
export async function syncOnceFromHub(db: Db, config: HubConfig, nowMs: () => number = Date.now): Promise<SyncReport> {
  const started = nowMs();
  const client = new HubClient(config);
  const report: SyncReport = {
    ok: false,
    at: new Date(started).toISOString(),
    durationMs: 0,
    devices: 0,
    fixedRangesSynced: [],
    allTimeSynced: []
  };
  try {
    const stats = await client.stats();
    const result = ingestHubStatsSnapshot(db, stats, nowMs());
    report.devices = result.devices.length;
    const liveDay = new Map(result.devices.map((d) => [d.deviceId, d.todayKey]));

    for (const [deviceId, revision] of Object.entries(result.fixedRangeRevisions)) {
      if (getSyncState<string>(db, `fixedRange:${deviceId}`) === revision) continue;
      const index = await client.fixedRangeIndex(deviceId);
      if (!index) continue;
      const pages = await client.fixedRangePages(deviceId, index);
      if (!pages) continue;
      ingestHubDailyFixedRanges(db, deviceId, index, pages, { liveDayKey: liveDay.get(deviceId) ?? null, nowMs: nowMs() });
      report.fixedRangesSynced.push(deviceId);
    }

    for (const [deviceId, revision] of Object.entries(result.allTimeProjectRevisions)) {
      if (getSyncState<string>(db, `allTimeProjects:${deviceId}`) === revision) continue;
      const projects = await client.allTimeProjects(deviceId, revision);
      if (!projects) continue;
      ingestHubAllTimeProjects(db, deviceId, revision, projects, nowMs());
      report.allTimeSynced.push(deviceId);
    }
    // 리비전을 알려 주지 않는 Hub이면 매번 확인한다.
    const aliasRevision = stats.syncSettingsRevisions?.modelAliases;
    if (aliasRevision === undefined || getModelAliasSettings(db)?.revision !== aliasRevision) {
      const doc = await client.modelAliasSettings();
      if (doc) setModelAliasSettings(db, normalizeModelAliasSettings(doc.revision, doc.value));
    }
    report.ok = true;
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error);
  }
  report.durationMs = nowMs() - started;
  setSyncState(db, LAST_SYNC_KEY, report);
  if (report.ok) setSyncState(db, LAST_SUCCESS_KEY, report.at);
  return report;
}

export interface HubSyncWorker {
  syncNow(): Promise<SyncReport>;
  stop(): void;
  readonly streamConnected: boolean;
}

export interface WorkerOptions {
  intervalMs?: number;
  /** 실시간 스트림 이벤트 후 동기화까지의 지연. 연속 이벤트를 하나로 묶는다. */
  debounceMs?: number;
  stream?: boolean;
  log?: Pick<Console, 'info' | 'warn' | 'error'>;
}

export function startHubSyncWorker(db: Db, config: HubConfig, options: WorkerOptions = {}): HubSyncWorker {
  const intervalMs = Math.max(5_000, options.intervalMs ?? 60_000);
  const debounceMs = options.debounceMs ?? 5_000;
  const log = options.log ?? console;
  const fetchImpl = config.fetch ?? fetch;
  let stopped = false;
  let inFlight: Promise<SyncReport> | null = null;
  let queued = false;
  let debounceTimer: NodeJS.Timeout | null = null;
  let streamConnected = false;
  let streamAbort: AbortController | null = null;
  let lastError: string | undefined;

  const runSync = (): Promise<SyncReport> => {
    if (inFlight) {
      queued = true;
      return inFlight;
    }
    inFlight = syncOnceFromHub(db, config)
      .then((report) => {
        if (!report.ok && report.error !== lastError) log.warn(`[tokenstats] Hub 동기화 실패: ${report.error}`);
        lastError = report.error;
        return report;
      })
      .finally(() => {
        inFlight = null;
        if (queued && !stopped) {
          queued = false;
          void runSync();
        }
      });
    return inFlight;
  };

  const scheduleSync = () => {
    if (stopped || debounceTimer) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void runSync();
    }, debounceMs);
    debounceTimer.unref?.();
  };

  const poll = setInterval(() => void runSync(), intervalMs);
  poll.unref?.();

  async function streamLoop() {
    let backoff = 2_000;
    while (!stopped) {
      streamAbort = new AbortController();
      try {
        const response = await fetchImpl(`${config.url}/api/stats/stream`, {
          headers: { ...hubHeaders(config), accept: 'text/event-stream' },
          signal: streamAbort.signal
        });
        if (!response.ok || !response.body) throw new Error(`스트림 응답 오류 (${response.status})`);
        streamConnected = true;
        backoff = 2_000;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // 이벤트 이름만 확인한다. stats 프레임이 오면 "변경됨"으로 본다.
          let newline: number;
          while ((newline = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, newline).trim();
            buffer = buffer.slice(newline + 1);
            if (line.startsWith('event:') && line.slice(6).trim() !== 'heartbeat') scheduleSync();
          }
          if (buffer.length > 1_000_000) buffer = '';
        }
      } catch (error) {
        if (!stopped && !(error instanceof Error && error.name === 'AbortError')) {
          log.warn(`[tokenstats] Hub 스트림 연결 끊김: ${error instanceof Error ? error.message : error}`);
        }
      }
      streamConnected = false;
      if (stopped) break;
      await new Promise((resolve) => setTimeout(resolve, backoff).unref?.());
      backoff = Math.min(backoff * 2, 60_000);
    }
  }

  void runSync();
  if (options.stream !== false) void streamLoop();

  return {
    syncNow: () => runSync(),
    stop() {
      stopped = true;
      clearInterval(poll);
      if (debounceTimer) clearTimeout(debounceTimer);
      streamAbort?.abort();
    },
    get streamConnected() {
      return streamConnected;
    }
  };
}

/* instrumentation과 API 라우트가 함께 쓰는 프로세스 전역 워커 핸들. */
const globalForWorker = globalThis as unknown as { __tokenStatsWorker?: HubSyncWorker };

export function setGlobalWorker(worker: HubSyncWorker | undefined): void {
  globalForWorker.__tokenStatsWorker = worker;
}

export function getGlobalWorker(): HubSyncWorker | undefined {
  return globalForWorker.__tokenStatsWorker;
}

export function getSyncStatus(db: Db, config: HubConfig | null): SyncStatus {
  return {
    configured: Boolean(config),
    hubUrl: config?.url ?? null,
    streamConnected: getGlobalWorker()?.streamConnected ?? false,
    lastSync: getSyncState<SyncReport>(db, LAST_SYNC_KEY),
    lastSuccessAt: getSyncState<string>(db, LAST_SUCCESS_KEY)
  };
}
