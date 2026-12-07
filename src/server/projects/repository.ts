import type { Db } from '../db/client';
import { getSyncState } from '../db/client';
import { normalizeBannerConfig, type BannerConfig } from '@/shared/bannerConfig';
import { DEFAULT_DETAIL_VISIBILITY, dayVisibility, normalizeDetailVisibility, type DetailVisibility } from '@/shared/detailVisibility';
import { shiftDateKey } from '@/shared/heatmap';
import { createModelAliasResolver, type ModelAliasResolver } from '@/shared/modelAliases';
import { toProjectCardData } from '@/shared/projectCard';
import { canonicalProjectKey, isValidSlug, slugify } from '@/shared/projectKey';
import { getModelAliasSettings } from '../sync/modelAliasSettings';
import {
  OTHER_MODEL_LABEL,
  PERIOD_KEYS,
  type AdminProjectCardData,
  type ClientUsage,
  type DailyPoint,
  type DayDetail,
  type DiscoveredFolder,
  type FolderMove,
  type FolderProject,
  type FolderRef,
  type ModelTrend,
  type ModelUsage,
  type PeriodKey,
  type PeriodTotals,
  type ProjectDetail,
  type ProjectGroupInfo,
  type ProjectSummary,
  type SessionSummary,
  type TokenComponents
} from '@/shared/types';

export class RepositoryError extends Error {
  constructor(
    public code:
      | 'invalid_name'
      | 'invalid_slug'
      | 'slug_taken'
      | 'no_folders'
      | 'would_empty'
      | 'not_found'
      | 'hidden'
      | 'invalid_date'
      | 'unsupported_image'
      | 'image_too_large',
    message: string,
    public details?: unknown
  ) {
    super(message);
  }
}

/** 활동 그래프용으로 반환하는 일별 기록 일수 (53주 + 여유분). */
export const HEATMAP_DAYS = 371;
const MAX_TREND_DAYS = 370;
const RECENT_SESSION_LIMIT = 20;
/** 모델별 추이에서 따로 보여주는 모델 수. 나머지는 '기타'로 묶는다. */
const TREND_MODEL_LIMIT = 5;

interface GroupRow {
  id: number;
  slug: string;
  name: string;
  is_public: number;
  listed: number;
  banner_config: string;
  detail_visibility: string;
  created_at: string;
  updated_at: string;
  icon_updated_at: string | null;
}

/** 대표 이미지의 갱신 시각까지 함께 읽는 프로젝트 조회문. */
const GROUP_SELECT = `SELECT g.*, i.updated_at AS icon_updated_at FROM project_groups g
  LEFT JOIN project_group_icons i ON i.group_id = g.id`;

function placeholders(count: number): string {
  return new Array(count).fill('?').join(', ');
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function addInto(target: Record<string, number>, source: Record<string, number>, resolve?: ModelAliasResolver): void {
  for (const [key, value] of Object.entries(source)) {
    const name = resolve ? resolve(key) : key;
    if (Number.isFinite(value) && value > 0) target[name] = (target[name] ?? 0) + value;
  }
}

/** DB에 저장된 모든 모델 이름. token-monitor처럼 전체 데이터를 기준으로 중복 표기를 추론한다. */
function knownModelIds(db: Db): string[] {
  return (
    db
      .prepare(
        `SELECT j.key AS model FROM raw_folder_periods, json_each(raw_folder_periods.models) j
         UNION SELECT j.key FROM raw_folder_daily, json_each(raw_folder_daily.models) j
         UNION SELECT j.key FROM raw_sessions, json_each(raw_sessions.models) j`
      )
      .all() as { model: string }[]
  ).map((row) => row.model);
}

/** Hub에 공유된 token-monitor 모델 별칭으로 모델 이름을 합치는 함수. */
function modelResolver(db: Db): ModelAliasResolver | undefined {
  const settings = getModelAliasSettings(db);
  if (!settings) return undefined;
  const grouping = settings.modelAliasGrouping;
  if (grouping === 'off' && !Object.keys(settings.modelAliases).length) return undefined;
  return createModelAliasResolver(settings.modelAliases, grouping === 'off' ? [] : knownModelIds(db), grouping);
}

function ranked<K extends 'model' | 'client'>(map: Record<string, number>, field: K) {
  const total = Object.values(map).reduce((sum, value) => sum + value, 0);
  return Object.entries(map)
    .filter(([, tokens]) => tokens > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([name, tokens]) => ({ [field]: name, tokens, share: total > 0 ? tokens / total : 0 })) as unknown as K extends 'model'
    ? ModelUsage[]
    : ClientUsage[];
}

/* ------------------------------------------------------------------ */
/* 날짜 유틸                                                           */
/* ------------------------------------------------------------------ */

export function todayKeyFor(timeZone: string | undefined = process.env.STATS_TIMEZONE, now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

interface DateRange {
  from: string | null;
  to: string;
}

function periodRange(period: PeriodKey, todayKey: string): DateRange {
  switch (period) {
    case 'today':
      return { from: todayKey, to: todayKey };
    case 'month':
      return { from: `${todayKey.slice(0, 7)}-01`, to: todayKey };
    case 'last30':
      return { from: shiftDateKey(todayKey, -29), to: todayKey };
    case 'allTime':
      return { from: null, to: todayKey };
  }
}

function rangeClause(range: DateRange, column = 'date'): { sql: string; params: string[] } {
  return range.from
    ? { sql: ` AND ${column} >= ? AND ${column} <= ?`, params: [range.from, range.to] }
    : { sql: ` AND ${column} <= ?`, params: [range.to] };
}

/* ------------------------------------------------------------------ */
/* 프로젝트 그룹                                                       */
/* ------------------------------------------------------------------ */

function folderLabels(db: Db, keys: string[]): Map<string, string> {
  const labels = new Map<string, string>();
  if (!keys.length) return labels;
  const sql = `SELECT folder_key AS key, MIN(label) AS label FROM (
      SELECT folder_key, label FROM raw_folder_periods WHERE folder_key IN (${placeholders(keys.length)})
      UNION ALL
      SELECT folder_key, label FROM raw_folder_daily WHERE folder_key IN (${placeholders(keys.length)})
    ) GROUP BY folder_key`;
  for (const row of db.prepare(sql).all(...keys, ...keys) as { key: string; label: string }[]) {
    labels.set(row.key, row.label);
  }
  return labels;
}

function groupFolders(db: Db, groupId: number): string[] {
  return (
    db.prepare('SELECT folder_key FROM project_group_folders WHERE group_id = ? ORDER BY folder_key').all(groupId) as {
      folder_key: string;
    }[]
  ).map((row) => row.folder_key);
}

function toGroupInfo(db: Db, row: GroupRow): ProjectGroupInfo {
  const keys = groupFolders(db, row.id);
  const labels = folderLabels(db, keys);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    isPublic: row.is_public === 1,
    listed: row.listed === 1,
    folders: keys.map((key) => ({ key, label: labels.get(key) ?? key })),
    bannerConfig: parseJson<Partial<BannerConfig>>(row.banner_config, {}),
    detailVisibility: normalizeDetailVisibility(parseJson(row.detail_visibility, {})),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    iconUpdatedAt: row.icon_updated_at
  };
}

function groupRow(db: Db, slug: string): GroupRow | undefined {
  return db.prepare(`${GROUP_SELECT} WHERE g.slug = ?`).get(slug) as GroupRow | undefined;
}

export function listProjectGroups(
  db: Db,
  options: { publicOnly?: boolean; listedOnly?: boolean } = {}
): ProjectGroupInfo[] {
  const conditions: string[] = [];
  if (options.publicOnly) conditions.push('g.is_public = 1');
  if (options.listedOnly) conditions.push('g.listed = 1');
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`${GROUP_SELECT} ${where} ORDER BY g.name COLLATE NOCASE`).all() as GroupRow[];
  return rows.map((row) => toGroupInfo(db, row));
}

export type AdminProjectInfo = ProjectGroupInfo & { allTimeTokens: number; allTimeCostUsd: number };

/** 관리자 화면용 프로젝트 목록 (전체 기간 합계 포함). */
export function listAdminProjects(db: Db): AdminProjectInfo[] {
  return listProjectGroups(db).map((group) => {
    const summary = buildSummary(db, group, 'allTime', { resolveModel: null });
    return { ...group, allTimeTokens: summary.tokens, allTimeCostUsd: summary.costUsd };
  });
}

/** 관리자 목록 카드용 데이터. 비공개 프로젝트까지 전체 기간 토큰 많은 순(같으면 이름순)이다. */
export function listAdminProjectCards(db: Db, todayKey: string): AdminProjectCardData[] {
  return listProjectGroups(db)
    .map((group) => ({
      ...toProjectCardData(getProjectSummary(db, group.slug, 'allTime', { todayKey })!),
      isPublic: group.isPublic,
      listed: group.listed,
      folderCount: group.folders.length,
      folderLabels: group.folders.map((folder) => folder.label)
    }))
    .sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name));
}

export function getProjectGroup(db: Db, slug: string): ProjectGroupInfo | null {
  const row = groupRow(db, slug);
  return row ? toGroupInfo(db, row) : null;
}

export function getBannerDefaults(group: ProjectGroupInfo): BannerConfig {
  return normalizeBannerConfig(group.bannerConfig);
}

export interface ProjectGroupInput {
  name: string;
  slug?: string;
  isPublic?: boolean;
  folders: string[];
  moveFrom?: FolderMove[];
  bannerConfig?: unknown;
  detailVisibility?: unknown;
}

function normalizeFolders(folders: unknown): string[] {
  if (!Array.isArray(folders)) return [];
  return [...new Set(folders.map((folder) => canonicalProjectKey(folder)).filter(Boolean))];
}

function setFolders(db: Db, groupId: number, folders: string[]): void {
  db.prepare('DELETE FROM project_group_folders WHERE group_id = ?').run(groupId);
  const insert = db.prepare('INSERT INTO project_group_folders (folder_key, group_id) VALUES (?, ?)');
  for (const folder of folders) insert.run(folder, groupId);
}

/** 다른 프로젝트에서 폴더를 가져온다. 그 프로젝트의 폴더가 0개가 되면 전체를 거절한다. */
function applyMoves(db: Db, targetGroupId: number, folders: string[], moves: FolderMove[] | undefined): void {
  if (!moves?.length) return;
  const final = new Set(folders);
  const bySource = new Map<number, { slug: string; folders: Set<string> }>();
  for (const move of moves) {
    const folder = canonicalProjectKey(move.folder);
    if (!final.has(folder)) continue;
    const source = groupRow(db, String(move.from ?? ''));
    if (!source || source.id === targetGroupId) continue;
    const owned = db
      .prepare('SELECT 1 FROM project_group_folders WHERE folder_key = ? AND group_id = ?')
      .get(folder, source.id);
    if (!owned) continue;
    const entry = bySource.get(source.id) ?? { slug: source.slug, folders: new Set<string>() };
    entry.folders.add(folder);
    bySource.set(source.id, entry);
  }
  const emptied: { project: string; folders: string[] }[] = [];
  for (const [id, entry] of bySource) {
    if (groupFolders(db, id).length - entry.folders.size <= 0) {
      emptied.push({ project: entry.slug, folders: [...entry.folders].sort() });
    }
  }
  if (emptied.length) {
    throw new RepositoryError(
      'would_empty',
      `${emptied.map((e) => `"${e.project}"`).join(', ')} 프로젝트의 폴더가 모두 빠지게 되어 옮길 수 없습니다`,
      emptied
    );
  }
  const remove = db.prepare('DELETE FROM project_group_folders WHERE folder_key = ? AND group_id = ?');
  for (const [id, entry] of bySource) for (const folder of entry.folders) remove.run(folder, id);
}

function validName(name: unknown): string {
  const value = String(name ?? '').trim();
  if (!value || value.length > 80) throw new RepositoryError('invalid_name', '이름은 1~80자여야 합니다');
  return value;
}

function validSlug(slug: unknown, name: string): string {
  const value = slug === undefined || slug === null || slug === '' ? slugify(name) : String(slug).trim().toLowerCase();
  if (!isValidSlug(value)) {
    throw new RepositoryError('invalid_slug', '슬러그는 영문 소문자, 숫자, 하이픈(-)만 사용할 수 있습니다 (최대 64자)');
  }
  return value;
}

export function createProjectGroup(db: Db, input: ProjectGroupInput, now = new Date().toISOString()): ProjectGroupInfo {
  const name = validName(input.name);
  const slug = validSlug(input.slug, name);
  const folders = normalizeFolders(input.folders);
  if (!folders.length) throw new RepositoryError('no_folders', '폴더를 하나 이상 선택하세요');
  return db.transaction(() => {
    if (groupRow(db, slug)) throw new RepositoryError('slug_taken', `"${slug}" 슬러그는 이미 사용 중입니다`);
    const config = normalizeBannerConfig(input.bannerConfig);
    const visibility = normalizeDetailVisibility(input.detailVisibility);
    const result = db
      .prepare(
        `INSERT INTO project_groups (slug, name, is_public, banner_config, detail_visibility, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(slug, name, input.isPublic ? 1 : 0, JSON.stringify(config), JSON.stringify(visibility), now, now);
    const groupId = Number(result.lastInsertRowid);
    setFolders(db, groupId, folders);
    applyMoves(db, groupId, folders, input.moveFrom);
    return getProjectGroup(db, slug)!;
  })();
}

export interface ProjectGroupPatch {
  name?: string;
  slug?: string;
  isPublic?: boolean;
  listed?: boolean;
  folders?: string[];
  moveFrom?: FolderMove[];
  bannerConfig?: unknown;
  detailVisibility?: unknown;
}

export function updateProjectGroup(
  db: Db,
  slug: string,
  patch: ProjectGroupPatch,
  now = new Date().toISOString()
): ProjectGroupInfo {
  return db.transaction(() => {
    const row = groupRow(db, slug);
    if (!row) throw new RepositoryError('not_found', '프로젝트를 찾을 수 없습니다');
    const name = patch.name !== undefined ? validName(patch.name) : row.name;
    const nextSlug = patch.slug !== undefined ? validSlug(patch.slug, name) : row.slug;
    if (nextSlug !== row.slug && groupRow(db, nextSlug)) {
      throw new RepositoryError('slug_taken', `"${nextSlug}" 슬러그는 이미 사용 중입니다`);
    }
    const isPublic = patch.isPublic !== undefined ? Boolean(patch.isPublic) : row.is_public === 1;
    const config =
      patch.bannerConfig !== undefined
        ? normalizeBannerConfig(patch.bannerConfig)
        : normalizeBannerConfig(parseJson(row.banner_config, {}));
    const currentVisibility = normalizeDetailVisibility(parseJson(row.detail_visibility, {}));
    const visibility =
      patch.detailVisibility !== undefined
        ? normalizeDetailVisibility(patch.detailVisibility, currentVisibility)
        : currentVisibility;
    if (patch.folders !== undefined) {
      const folders = normalizeFolders(patch.folders);
      if (!folders.length) throw new RepositoryError('no_folders', '폴더를 하나 이상 선택하세요');
      setFolders(db, row.id, folders);
      applyMoves(db, row.id, folders, patch.moveFrom);
    } else {
      applyMoves(db, row.id, groupFolders(db, row.id), patch.moveFrom);
    }
    const listed = patch.listed !== undefined ? Boolean(patch.listed) : row.listed === 1;
    db.prepare(
      `UPDATE project_groups SET slug = ?, name = ?, is_public = ?, listed = ?, banner_config = ?, detail_visibility = ?,
       updated_at = ? WHERE id = ?`
    ).run(nextSlug, name, isPublic ? 1 : 0, listed ? 1 : 0, JSON.stringify(config), JSON.stringify(visibility), now, row.id);
    return getProjectGroup(db, nextSlug)!;
  })();
}

export function deleteProjectGroup(db: Db, slug: string): boolean {
  return db.prepare('DELETE FROM project_groups WHERE slug = ?').run(slug).changes > 0;
}

/* ------------------------------------------------------------------ */
/* 발견된 폴더                                                         */
/* ------------------------------------------------------------------ */

export function listDiscoveredFolders(db: Db, todayKey = todayKeyFor()): DiscoveredFolder[] {
  const from30 = shiftDateKey(todayKey, -29);
  const rows = db
    .prepare(
      `WITH keys AS (
         SELECT folder_key, label FROM raw_folder_periods
         UNION ALL SELECT folder_key, label FROM raw_folder_daily
       ),
       all_time AS (
         SELECT folder_key, SUM(tokens) AS tokens FROM raw_folder_periods WHERE period = 'allTime' GROUP BY folder_key
       ),
       daily AS (
         SELECT folder_key,
                SUM(tokens) AS tokens,
                SUM(CASE WHEN date >= ? AND date <= ? THEN tokens ELSE 0 END) AS last30,
                MAX(CASE WHEN tokens > 0 THEN date END) AS last_date
         FROM raw_folder_daily GROUP BY folder_key
       )
       SELECT k.folder_key AS key, MIN(k.label) AS label,
              COALESCE(a.tokens, d.tokens, 0) AS all_time,
              COALESCE(d.last30, 0) AS last30,
              d.last_date AS last_date
       FROM keys k
       LEFT JOIN all_time a ON a.folder_key = k.folder_key
       LEFT JOIN daily d ON d.folder_key = k.folder_key
       GROUP BY k.folder_key
       ORDER BY all_time DESC, k.folder_key`
    )
    .all(from30, todayKey) as {
    key: string;
    label: string;
    all_time: number;
    last30: number;
    last_date: string | null;
  }[];
  const projects = new Map<string, FolderProject[]>();
  const owners = db
    .prepare(
      `SELECT f.folder_key, g.slug, g.name FROM project_group_folders f JOIN project_groups g ON g.id = f.group_id
       ORDER BY g.name COLLATE NOCASE`
    )
    .all() as { folder_key: string; slug: string; name: string }[];
  for (const owner of owners) {
    const list = projects.get(owner.folder_key) ?? [];
    list.push({ slug: owner.slug, name: owner.name });
    projects.set(owner.folder_key, list);
  }
  return rows.map((row) => ({
    key: row.key,
    label: row.label,
    allTimeTokens: row.all_time,
    last30Tokens: row.last30,
    lastActiveDate: row.last_date,
    projects: projects.get(row.key) ?? []
  }));
}

/* ------------------------------------------------------------------ */
/* 집계                                                                */
/* ------------------------------------------------------------------ */

interface UsageRow {
  tokens: number;
  cost_usd: number;
  unpriced_tokens: number;
  clients: string;
  models: string;
}

interface Aggregate {
  tokens: number;
  costUsd: number;
  unpricedTokens: number;
  clients: Record<string, number>;
  models: Record<string, number>;
  rows: number;
}

function aggregateRows(rows: UsageRow[]): Aggregate {
  const out: Aggregate = { tokens: 0, costUsd: 0, unpricedTokens: 0, clients: {}, models: {}, rows: rows.length };
  for (const row of rows) {
    out.tokens += row.tokens;
    out.costUsd += row.cost_usd;
    out.unpricedTokens += row.unpriced_tokens;
    addInto(out.clients, parseJson(row.clients, {}));
    addInto(out.models, parseJson(row.models, {}));
  }
  return out;
}

function aggregatePeriod(db: Db, folders: string[], period: PeriodKey, todayKey: string, nowIso: string): Aggregate {
  const empty: Aggregate = { tokens: 0, costUsd: 0, unpricedTokens: 0, clients: {}, models: {}, rows: 0 };
  if (!folders.length) return empty;
  const inList = placeholders(folders.length);
  if (period !== 'last30') {
    const rows = db
      .prepare(
        `SELECT tokens, cost_usd, unpriced_tokens, clients, models FROM raw_folder_periods
         WHERE period = ? AND folder_key IN (${inList}) AND (expires_at IS NULL OR expires_at > ?)`
      )
      .all(period, ...folders, nowIso) as UsageRow[];
    const fromPeriods = aggregateRows(rows);
    if (fromPeriods.rows > 0) return fromPeriods;
  }
  // 기간 합계가 없으면(그리고 최근 30일은 항상) 누적된 일별 데이터를 쓴다.
  const range = rangeClause(periodRange(period, todayKey));
  const rows = db
    .prepare(
      `SELECT tokens, cost_usd, unpriced_tokens, clients, models FROM raw_folder_daily
       WHERE folder_key IN (${inList})${range.sql}`
    )
    .all(...folders, ...range.params) as UsageRow[];
  return aggregateRows(rows);
}

function activeTime(db: Db, folders: string[], range: DateRange): number | null {
  if (!folders.length) return null;
  const clause = rangeClause(range);
  const row = db
    .prepare(
      `SELECT SUM(active_time_ms) AS total, COUNT(active_time_ms) AS measured FROM raw_sessions
       WHERE folder_key IN (${placeholders(folders.length)})${clause.sql}`
    )
    .get(...folders, ...clause.params) as { total: number | null; measured: number };
  return row.measured > 0 ? (row.total ?? 0) : null;
}

function dailySeries(db: Db, folders: string[], from: string, to: string): DailyPoint[] {
  const map = new Map<string, DailyPoint>();
  if (folders.length) {
    const rows = db
      .prepare(
        `SELECT date, SUM(tokens) AS tokens, SUM(cost_usd) AS cost FROM raw_folder_daily
         WHERE folder_key IN (${placeholders(folders.length)}) AND date >= ? AND date <= ?
         GROUP BY date`
      )
      .all(...folders, from, to) as { date: string; tokens: number; cost: number }[];
    for (const row of rows) map.set(row.date, { date: row.date, tokens: row.tokens, costUsd: row.cost });
  }
  const points: DailyPoint[] = [];
  for (let date = from; date <= to; date = shiftDateKey(date, 1)) {
    points.push(map.get(date) ?? { date, tokens: 0, costUsd: 0 });
  }
  return points;
}

function lastUpdated(db: Db): string | null {
  return getSyncState<string>(db, 'hub:lastStatsAt');
}

export interface SummaryOptions {
  todayKey?: string;
  now?: Date;
}

interface BuildOptions extends SummaryOptions {
  /** 이미 만든 별칭 해석기 (null이면 별칭 없음). 생략하면 DB 설정으로 만든다. */
  resolveModel?: ModelAliasResolver | null;
}

export function getProjectSummary(
  db: Db,
  slug: string,
  period: PeriodKey,
  options: SummaryOptions = {}
): ProjectSummary | null {
  const group = getProjectGroup(db, slug);
  if (!group) return null;
  return buildSummary(db, group, period, options);
}

function buildSummary(db: Db, group: ProjectGroupInfo, period: PeriodKey, options: BuildOptions): ProjectSummary {
  const now = options.now ?? new Date();
  const todayKey = options.todayKey ?? todayKeyFor(undefined, now);
  const folders = group.folders.map((f) => f.key);
  const usage = aggregatePeriod(db, folders, period, todayKey, now.toISOString());
  const resolve = options.resolveModel === undefined ? modelResolver(db) : options.resolveModel ?? undefined;
  const models: Record<string, number> = {};
  addInto(models, usage.models, resolve);
  return {
    slug: group.slug,
    name: group.name,
    isPublic: group.isPublic,
    iconUpdatedAt: group.iconUpdatedAt,
    period,
    tokens: usage.tokens,
    costUsd: usage.costUsd,
    unpricedTokens: usage.unpricedTokens,
    activeTimeMs: activeTime(db, folders, periodRange(period, todayKey)),
    models: ranked(models, 'model'),
    clients: ranked(usage.clients, 'client'),
    daily: dailySeries(db, folders, shiftDateKey(todayKey, -(HEATMAP_DAYS - 1)), todayKey),
    updatedAt: lastUpdated(db)
  };
}

interface SessionRow {
  device_id: string;
  session_key: string;
  client: string;
  session_id: string;
  folder_label: string;
  total_tokens: number;
  cost_usd: number;
  message_count: number;
  active_time_ms: number | null;
  measured: number;
  started_at: string | null;
  last_used_at: string | null;
  last_date: string;
  models: string;
}

function recentSessions(
  db: Db,
  folders: string[],
  range: DateRange,
  resolve: ModelAliasResolver | undefined
): SessionSummary[] {
  if (!folders.length) return [];
  const clause = rangeClause(range);
  const rows = db
    .prepare(
      `SELECT device_id, session_key, MAX(client) AS client, MAX(session_id) AS session_id,
              MIN(folder_label) AS folder_label, SUM(total_tokens) AS total_tokens, SUM(cost_usd) AS cost_usd,
              SUM(message_count) AS message_count, SUM(active_time_ms) AS active_time_ms,
              COUNT(active_time_ms) AS measured, MIN(started_at) AS started_at, MAX(last_used_at) AS last_used_at,
              MAX(date) AS last_date, json_group_array(models) AS models
       FROM raw_sessions
       WHERE folder_key IN (${placeholders(folders.length)})${clause.sql}
       GROUP BY device_id, session_key
       ORDER BY COALESCE(MAX(last_used_at), MAX(date)) DESC
       LIMIT ${RECENT_SESSION_LIMIT}`
    )
    .all(...folders, ...clause.params) as SessionRow[];
  return rows.map((row) => {
    const models: Record<string, number> = {};
    for (const entry of parseJson<string[]>(row.models, [])) addInto(models, parseJson(entry, {}), resolve);
    return {
      deviceId: row.device_id,
      client: row.client,
      sessionId: row.session_id,
      folderLabel: row.folder_label,
      totalTokens: row.total_tokens,
      costUsd: row.cost_usd,
      messageCount: row.message_count,
      activeTimeMs: row.measured > 0 ? row.active_time_ms : null,
      startedAt: row.started_at,
      lastUsedAt: row.last_used_at ?? row.last_date,
      models: ranked(models, 'model')
    };
  });
}

function tokenComponents(db: Db, folders: string[], range: DateRange): TokenComponents {
  const empty: TokenComponents = {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    measuredTokens: 0
  };
  if (!folders.length) return empty;
  const clause = rangeClause(range);
  const row = db
    .prepare(
      `SELECT SUM(input_tokens) AS input, SUM(output_tokens) AS output, SUM(cache_read_tokens) AS cache_read,
              SUM(cache_write_tokens) AS cache_write, SUM(reasoning_tokens) AS reasoning, SUM(total_tokens) AS total
       FROM raw_sessions WHERE folder_key IN (${placeholders(folders.length)})${clause.sql}`
    )
    .get(...folders, ...clause.params) as Record<string, number | null>;
  return {
    inputTokens: row.input ?? 0,
    outputTokens: row.output ?? 0,
    cacheReadTokens: row.cache_read ?? 0,
    cacheWriteTokens: row.cache_write ?? 0,
    reasoningTokens: row.reasoning ?? 0,
    measuredTokens: row.total ?? 0
  };
}

function trendRange(db: Db, folders: string[], period: PeriodKey, todayKey: string): { from: string; to: string } {
  if (period === 'month') return { from: `${todayKey.slice(0, 7)}-01`, to: todayKey };
  if (period === 'allTime' && folders.length) {
    const row = db
      .prepare(
        `SELECT MIN(date) AS first FROM raw_folder_daily WHERE folder_key IN (${placeholders(folders.length)}) AND tokens > 0`
      )
      .get(...folders) as { first: string | null };
    const floor = shiftDateKey(todayKey, -(MAX_TREND_DAYS - 1));
    const first = row.first && row.first > floor ? row.first : floor;
    const minimum = shiftDateKey(todayKey, -29);
    return { from: first < minimum ? first : minimum, to: todayKey };
  }
  return { from: shiftDateKey(todayKey, -29), to: todayKey };
}

/** 범위 합계 상위 모델과 나머지('기타')의 일별 토큰. 범위의 모든 날짜를 채운다. */
function modelTrend(
  db: Db,
  folders: string[],
  range: { from: string; to: string },
  resolve: ModelAliasResolver | undefined
): ModelTrend {
  const byDate = new Map<string, Record<string, number>>();
  const totals: Record<string, number> = {};
  if (folders.length) {
    const rows = db
      .prepare(
        `SELECT date, models FROM raw_folder_daily
         WHERE folder_key IN (${placeholders(folders.length)}) AND date >= ? AND date <= ?`
      )
      .all(...folders, range.from, range.to) as { date: string; models: string }[];
    for (const row of rows) {
      const usage = parseJson<Record<string, number>>(row.models, {});
      const day = byDate.get(row.date) ?? {};
      addInto(day, usage, resolve);
      byDate.set(row.date, day);
      addInto(totals, usage, resolve);
    }
  }
  const all = ranked(totals, 'model').map((usage) => usage.model);
  const top = all.slice(0, TREND_MODEL_LIMIT);
  const rest = all.slice(TREND_MODEL_LIMIT);
  const points: ModelTrend['points'] = [];
  for (let date = range.from; date <= range.to; date = shiftDateKey(date, 1)) {
    const day = byDate.get(date) ?? {};
    const values = top.map((model) => day[model] ?? 0);
    if (rest.length) values.push(rest.reduce((sum, model) => sum + (day[model] ?? 0), 0));
    points.push({ date, values });
  }
  return { models: rest.length ? [...top, OTHER_MODEL_LABEL] : top, points };
}

/* ------------------------------------------------------------------ */
/* 공개 응답 가리기                                                    */
/*                                                                     */
/* 가린 값은 빈 값이 아니라 키 자체를 뺀다. 요약 출력과 객체를 함께    */
/* 쓰므로 원본은 바꾸지 않고 항상 복사본에서 지운다.                   */
/* 꺼진 modelTrend, tokenComponents, recentSessions, 하루 상세의       */
/* sessions, messageCount는 애초에 계산해서 담지 않는다.               */
/* ------------------------------------------------------------------ */

/** 모델 추이는 날짜별 모델 데이터라서 두 항목이 모두 켜져 있어야 한다. */
function showsModelTrend(visibility: DetailVisibility): boolean {
  return visibility.models && visibility.daily;
}

function withoutCost<T extends { costUsd?: number }>(value: T): T {
  const copy = { ...value };
  delete copy.costUsd;
  return copy;
}

/** 세션 ID, 기기 ID, 폴더 이름은 설정과 관계없이 관리자에게만 보인다. */
function publicSession(session: SessionSummary, visibility: DetailVisibility): SessionSummary {
  const copy = { ...session };
  delete copy.sessionId;
  delete copy.deviceId;
  delete copy.folderLabel;
  if (!visibility.cost) delete copy.costUsd;
  if (!visibility.activeTime) delete copy.activeTimeMs;
  if (!visibility.models) delete copy.models;
  if (!visibility.clients) delete copy.client;
  return copy;
}

/** 상세와 하루 상세에 같은 이름으로 들어 있는 항목을 가린다. 인자를 직접 바꾸므로 새로 만든 복사본에만 호출한다. */
function hideSharedFields(
  target: Pick<ProjectDetail, 'costUsd' | 'unpricedTokens' | 'models' | 'clients'>,
  visibility: DetailVisibility
): void {
  if (!visibility.cost) {
    delete target.costUsd;
    delete target.unpricedTokens;
  }
  if (!visibility.models) delete target.models;
  if (!visibility.clients) delete target.clients;
}

/** `folders`는 관리자 응답에만 담으므로 여기서 지울 필요가 없다. */
function publicDetail(detail: ProjectDetail, visibility: DetailVisibility): ProjectDetail {
  const copy = { ...detail };
  hideSharedFields(copy, visibility);
  if (!visibility.activeTime) delete copy.activeTimeMs;
  if (!visibility.daily) {
    delete copy.daily;
    delete copy.trend;
  }
  if (!visibility.cost) {
    copy.periodTotals = Object.fromEntries(
      PERIOD_KEYS.map((key) => [key, withoutCost(copy.periodTotals[key])])
    ) as Record<PeriodKey, PeriodTotals>;
    if (copy.daily) copy.daily = copy.daily.map(withoutCost);
    if (copy.trend) copy.trend = copy.trend.map(withoutCost);
  }
  if (copy.recentSessions) copy.recentSessions = copy.recentSessions.map((s) => publicSession(s, visibility));
  // 잔디는 공개하고 하루 상세만 숨긴 경우, 공개 화면이 날짜 선택을 막도록 알린다.
  if (visibility.daily && !visibility.dayDetail) copy.dayDetail = false;
  return copy;
}

function publicDay(day: DayDetail, visibility: DetailVisibility): DayDetail {
  const copy = { ...day };
  hideSharedFields(copy, visibility);
  if (copy.sessions) copy.sessions = copy.sessions.map((s) => publicSession(s, visibility));
  return copy;
}

/* ------------------------------------------------------------------ */
/* 프로젝트 상세                                                       */
/* ------------------------------------------------------------------ */

export interface DetailOptions extends SummaryOptions {
  includeAdminFields?: boolean;
}

export function getProjectDetail(
  db: Db,
  slug: string,
  period: PeriodKey,
  options: DetailOptions = {}
): ProjectDetail | null {
  const group = getProjectGroup(db, slug);
  if (!group) return null;
  const now = options.now ?? new Date();
  const todayKey = options.todayKey ?? todayKeyFor(undefined, now);
  const resolve = modelResolver(db);
  const summary = buildSummary(db, group, period, { todayKey, now, resolveModel: resolve ?? null });
  const folders = group.folders.map((f) => f.key);
  const periodTotals = Object.fromEntries(
    PERIOD_KEYS.map((key) => {
      if (key === period) return [key, { tokens: summary.tokens, costUsd: summary.costUsd }];
      const usage = aggregatePeriod(db, folders, key, todayKey, now.toISOString());
      return [key, { tokens: usage.tokens, costUsd: usage.costUsd }];
    })
  ) as Record<PeriodKey, PeriodTotals>;
  const range = periodRange(period, todayKey);
  const trend = trendRange(db, folders, period, todayKey);
  // 관리자는 설정과 관계없이 모든 항목을 본다.
  const visibility = options.includeAdminFields ? DEFAULT_DETAIL_VISIBILITY : group.detailVisibility;
  const detail: ProjectDetail = {
    ...summary,
    periodTotals,
    trend: summary.daily.filter((point) => point.date >= trend.from && point.date <= trend.to)
  };
  if (visibility.tokenComponents) detail.tokenComponents = tokenComponents(db, folders, range);
  if (visibility.sessions) detail.recentSessions = recentSessions(db, folders, range, resolve);
  if (showsModelTrend(visibility)) detail.modelTrend = modelTrend(db, folders, trend, resolve);
  if (!options.includeAdminFields) return publicDetail(detail, visibility);
  detail.folders = group.folders as FolderRef[];
  return detail;
}

/* ------------------------------------------------------------------ */
/* 하루 상세                                                           */
/* ------------------------------------------------------------------ */

/** 실제로 있는 `YYYY-MM-DD` 날짜이고 활동 그래프 범위(오늘까지 HEATMAP_DAYS일) 안인지 확인한다. */
export function isValidDayKey(date: string, todayKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  // 2026-02-30처럼 없는 날짜는 다음 달로 넘어가므로 왕복 결과가 달라진다.
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;
  return date >= shiftDateKey(todayKey, -(HEATMAP_DAYS - 1)) && date <= todayKey;
}

function dayUsage(db: Db, folders: string[], date: string): Aggregate {
  if (!folders.length) return aggregateRows([]);
  const rows = db
    .prepare(
      `SELECT tokens, cost_usd, unpriced_tokens, clients, models FROM raw_folder_daily
       WHERE folder_key IN (${placeholders(folders.length)}) AND date = ?`
    )
    .all(...folders, date) as UsageRow[];
  return aggregateRows(rows);
}

function dayMessageCount(db: Db, folders: string[], date: string): number {
  if (!folders.length) return 0;
  const row = db
    .prepare(
      `SELECT SUM(message_count) AS total FROM raw_sessions
       WHERE folder_key IN (${placeholders(folders.length)}) AND date = ?`
    )
    .get(...folders, date) as { total: number | null };
  return row.total ?? 0;
}

export function getDayDetail(db: Db, slug: string, date: string, options: DetailOptions = {}): DayDetail | null {
  const group = getProjectGroup(db, slug);
  if (!group) return null;
  // 공개 하루 상세는 위쪽 항목과 하루 상세 항목이 모두 켜진 것만 담는다.
  const visibility = options.includeAdminFields ? DEFAULT_DETAIL_VISIBILITY : dayVisibility(group.detailVisibility);
  // 날짜 검사보다 먼저 거절한다.
  if (!visibility.daily) throw new RepositoryError('hidden', '일별 활동이 공개되지 않은 프로젝트입니다');
  const todayKey = options.todayKey ?? todayKeyFor(undefined, options.now);
  if (!isValidDayKey(date, todayKey)) {
    throw new RepositoryError('invalid_date', '날짜가 올바르지 않거나 범위를 벗어났습니다');
  }
  const folders = group.folders.map((f) => f.key);
  const resolve = modelResolver(db);
  const usage = dayUsage(db, folders, date);
  const models: Record<string, number> = {};
  addInto(models, usage.models, resolve);
  const range: DateRange = { from: date, to: date };
  const day: DayDetail = {
    date,
    tokens: usage.tokens,
    costUsd: usage.costUsd,
    unpricedTokens: usage.unpricedTokens,
    models: ranked(models, 'model'),
    clients: ranked(usage.clients, 'client')
  };
  if (visibility.tokenComponents) day.tokenComponents = tokenComponents(db, folders, range);
  if (visibility.sessions) {
    day.messageCount = dayMessageCount(db, folders, date);
    day.sessions = recentSessions(db, folders, range, resolve);
  }
  return options.includeAdminFields ? day : publicDay(day, visibility);
}
