import type { Db } from '../db/client';
import { setSyncState } from '../db/client';
import { canonicalProjectKey } from '@/shared/projectKey';
import { computeSessionActiveTimeMs } from './activeTime';
import type {
  HubDevice,
  HubFixedRangeIndex,
  HubFixedRangeRow,
  HubProjectRow,
  HubSessionRow,
  HubStats
} from './hubTypes';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function int(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
}

function real(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : 0;
}

function numberMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object') return out;
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const tokens = int(raw);
    if (key && tokens > 0) out[key] = tokens;
  }
  return out;
}

function isoOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

function isExpired(endsAt: string | undefined, nowMs: number): boolean {
  if (!endsAt) return false;
  const ms = Date.parse(endsAt);
  return Number.isFinite(ms) && ms <= nowMs;
}

interface ProjectEntry {
  key: string;
  label: string;
  row: HubProjectRow;
}

function projectEntries(projects: Record<string, HubProjectRow> | undefined): ProjectEntry[] {
  if (!projects || typeof projects !== 'object') return [];
  const merged = new Map<string, ProjectEntry>();
  for (const [rawKey, row] of Object.entries(projects)) {
    if (!row || typeof row !== 'object') continue;
    const label = String(row.label || rawKey).trim();
    const key = canonicalProjectKey(rawKey || label);
    if (!key) continue;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { key, label, row });
      continue;
    }
    // Two raw keys collapsed to one canonical key: sum them.
    const clients = numberMap(existing.row.clients);
    for (const [client, tokens] of Object.entries(numberMap(row.clients))) clients[client] = (clients[client] ?? 0) + tokens;
    const models = numberMap(existing.row.models);
    for (const [model, tokens] of Object.entries(numberMap(row.models))) models[model] = (models[model] ?? 0) + tokens;
    existing.row = {
      label: existing.label < label ? existing.label : label,
      tokens: int(existing.row.tokens) + int(row.tokens),
      costUsd: real(existing.row.costUsd) + real(row.costUsd),
      unpricedTokens: int(existing.row.unpricedTokens) + int(row.unpricedTokens),
      clients,
      models
    };
    existing.label = existing.row.label ?? existing.label;
  }
  return [...merged.values()];
}

function replacePeriodRows(
  db: Db,
  deviceId: string,
  period: 'today' | 'month' | 'allTime',
  projects: Record<string, HubProjectRow> | undefined,
  expiresAt: string | null,
  now: string
): void {
  db.prepare('DELETE FROM raw_folder_periods WHERE device_id = ? AND period = ?').run(deviceId, period);
  const insert = db.prepare(
    `INSERT INTO raw_folder_periods
       (device_id, period, folder_key, label, tokens, cost_usd, unpriced_tokens, clients, models, expires_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const { key, label, row } of projectEntries(projects)) {
    insert.run(
      deviceId,
      period,
      key,
      label,
      int(row.tokens),
      real(row.costUsd),
      int(row.unpricedTokens),
      JSON.stringify(numberMap(row.clients)),
      JSON.stringify(numberMap(row.models)),
      expiresAt,
      now
    );
  }
}

function replaceDailyRows(
  db: Db,
  deviceId: string,
  date: string,
  projects: Record<string, HubProjectRow> | undefined,
  sessions: Record<string, HubSessionRow> | undefined,
  source: 'stats' | 'fixed',
  now: string
): void {
  db.prepare('DELETE FROM raw_folder_daily WHERE device_id = ? AND date = ?').run(deviceId, date);
  const insertDaily = db.prepare(
    `INSERT INTO raw_folder_daily
       (device_id, date, folder_key, label, tokens, cost_usd, unpriced_tokens, clients, models, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const { key, label, row } of projectEntries(projects)) {
    insertDaily.run(
      deviceId,
      date,
      key,
      label,
      int(row.tokens),
      real(row.costUsd),
      int(row.unpricedTokens),
      JSON.stringify(numberMap(row.clients)),
      JSON.stringify(numberMap(row.models)),
      source,
      now
    );
  }
  replaceSessionRows(db, deviceId, date, sessions, source, now);
}

function replaceSessionRows(
  db: Db,
  deviceId: string,
  date: string,
  sessions: Record<string, HubSessionRow> | undefined,
  source: 'stats' | 'fixed',
  now: string
): void {
  db.prepare('DELETE FROM raw_sessions WHERE device_id = ? AND date = ?').run(deviceId, date);
  if (!sessions || typeof sessions !== 'object') return;
  const insert = db.prepare(
    `INSERT OR REPLACE INTO raw_sessions
       (device_id, date, session_key, client, session_id, folder_key, folder_label, total_tokens, cost_usd,
        message_count, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens,
        timed_duration_ms, active_time_ms, started_at, last_used_at, models, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const [sessionKey, session] of Object.entries(sessions)) {
    if (!session || typeof session !== 'object') continue;
    const folderLabel = String(session.projectLabel || '').trim();
    const folderKey = canonicalProjectKey(folderLabel);
    if (!folderKey) continue;
    const client = String(session.client || sessionKey.split(':')[0] || 'unknown');
    const sessionId = String(session.sessionId || sessionKey.slice(client.length + 1) || sessionKey);
    insert.run(
      deviceId,
      date,
      sessionKey,
      client,
      sessionId,
      folderKey,
      folderLabel,
      int(session.totalTokens),
      real(session.costUsd),
      int(session.messageCount),
      int(session.inputTokens),
      int(session.outputTokens),
      int(session.cacheReadTokens),
      int(session.cacheWriteTokens),
      int(session.reasoningTokens),
      int(session.timedDurationMs),
      computeSessionActiveTimeMs(session),
      isoOrNull(session.startedAt),
      isoOrNull(session.lastUsedAt),
      JSON.stringify(numberMap(session.models)),
      source,
      now
    );
  }
}

export interface DeviceSyncInfo {
  deviceId: string;
  hostname: string | null;
  timeZone: string | null;
  /** The device's current local day, if its "today" window has not expired. */
  todayKey: string | null;
}

export interface StatsIngestResult {
  devices: DeviceSyncInfo[];
  fixedRangeRevisions: Record<string, string>;
  allTimeProjectRevisions: Record<string, string>;
}

function ingestDevice(
  db: Db,
  device: HubDevice,
  stats: HubStats,
  nowMs: number,
  now: string
): DeviceSyncInfo {
  const deviceId = device.deviceId;
  const windows = device.periodWindows ?? {};
  const todayExpired = isExpired(windows.today?.endsAt, nowMs);
  const monthExpired = isExpired(windows.month?.endsAt, nowMs);
  const periods = device.periods ?? {};

  replacePeriodRows(db, deviceId, 'today', todayExpired ? {} : periods.today?.projects, windows.today?.endsAt ?? null, now);
  replacePeriodRows(db, deviceId, 'month', monthExpired ? {} : periods.month?.projects, windows.month?.endsAt ?? null, now);

  // All-time projects can be published as separate pages; those own the data when present.
  const pagedAllTime = Boolean(stats.allTimeProjectRevisions?.[deviceId]);
  const allTimeProjects = periods.allTime?.projects;
  const allTimeUsable = allTimeProjects && Object.keys(allTimeProjects).length > 0;
  if (!pagedAllTime && (allTimeUsable || device.allTimeProjectsOmitted !== true)) {
    replacePeriodRows(db, deviceId, 'allTime', allTimeProjects, null, now);
  }

  const todayKey = windows.today?.key && DATE_RE.test(windows.today.key) ? windows.today.key : null;
  if (todayKey && !todayExpired) {
    replaceDailyRows(db, deviceId, todayKey, periods.today?.projects, periods.today?.sessions, 'stats', now);
  }

  const info: DeviceSyncInfo = {
    deviceId,
    hostname: device.hostname ?? null,
    timeZone: windows.timeZone ?? null,
    todayKey: todayKey && !todayExpired ? todayKey : null
  };
  setSyncState(db, `device:${deviceId}`, { ...info, updatedAt: device.updatedAt ?? null }, now);
  return info;
}

/** Store per-device today/month/allTime folder totals and today's daily slice. */
export function ingestHubStatsSnapshot(db: Db, stats: HubStats, nowMs: number = Date.now()): StatsIngestResult {
  const now = new Date(nowMs).toISOString();
  const devices: DeviceSyncInfo[] = [];
  db.transaction(() => {
    for (const device of stats.devices ?? []) {
      if (!device || typeof device.deviceId !== 'string' || !device.deviceId) continue;
      devices.push(ingestDevice(db, device, stats, nowMs, now));
    }
    setSyncState(db, 'hub:lastStatsAt', now, now);
  })();
  return {
    devices,
    fixedRangeRevisions: stats.fixedRangeRevisions ?? {},
    allTimeProjectRevisions: stats.allTimeProjectRevisions ?? {}
  };
}

/**
 * Store one device's 31 daily fixed-range slices. Days on or after `liveDayKey`
 * are skipped because the live stats snapshot is fresher for those.
 */
export function ingestHubDailyFixedRanges(
  db: Db,
  deviceId: string,
  index: HubFixedRangeIndex,
  pages: HubFixedRangeRow[][],
  options: { liveDayKey?: string | null; nowMs?: number } = {}
): number {
  const now = new Date(options.nowMs ?? Date.now()).toISOString();
  const byDate = new Map<string, { projects: Record<string, HubProjectRow>; sessions: Record<string, HubSessionRow> }>();
  for (const name of Object.keys(index.ranges ?? {})) {
    if (DATE_RE.test(name)) byDate.set(name, { projects: {}, sessions: {} });
  }
  for (const page of pages) {
    for (const row of page ?? []) {
      if (!Array.isArray(row) || row.length !== 4) continue;
      const [name, kind, key, value] = row;
      const bucket = byDate.get(name);
      if (!bucket || !value || typeof value !== 'object') continue;
      if (kind === 'projects') bucket.projects[key] = value as HubProjectRow;
      else if (kind === 'sessions') bucket.sessions[key] = value as HubSessionRow;
    }
  }
  let stored = 0;
  db.transaction(() => {
    for (const [date, bucket] of byDate) {
      if (options.liveDayKey && date >= options.liveDayKey) continue;
      replaceDailyRows(db, deviceId, date, bucket.projects, bucket.sessions, 'fixed', now);
      stored += 1;
    }
    setSyncState(db, `fixedRange:${deviceId}`, index.revision, now);
  })();
  return stored;
}

/** Replace one device's all-time folder totals from the paged project snapshot. */
export function ingestHubAllTimeProjects(
  db: Db,
  deviceId: string,
  revision: string,
  projects: Record<string, HubProjectRow>,
  nowMs: number = Date.now()
): void {
  const now = new Date(nowMs).toISOString();
  db.transaction(() => {
    replacePeriodRows(db, deviceId, 'allTime', projects, null, now);
    setSyncState(db, `allTimeProjects:${deviceId}`, revision, now);
  })();
}
