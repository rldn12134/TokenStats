import type { Db } from '../db/client';
import {
  clearLoginFailures,
  clearSessionCookie,
  createSessionToken,
  isAdminRequest,
  loginRateLimited,
  recordLoginFailure,
  sessionCookie,
  verifyAdminPassword
} from '../auth/session';
import { bannerFontCss } from '../banner/bannerFont';
import { bannerIconDataUri } from '../banner/iconDataUri';
import { deleteProjectIcon, getProjectIcon, setProjectIcon } from '../projects/icons';
import {
  RepositoryError,
  createProjectGroup,
  deleteProjectGroup,
  getBannerDefaults,
  getDayDetail,
  getProjectDetail,
  getProjectGroup,
  getProjectSummary,
  listDiscoveredFolders,
  listAdminProjects,
  todayKeyFor,
  updateProjectGroup
} from '../projects/repository';
import { hubConfigFromEnv } from '../sync/hubClient';
import { getGlobalWorker, getSyncStatus, syncOnceFromHub } from '../sync/hubWorker';
import { parseBannerQuery } from '@/shared/bannerConfig';
import { renderBannerSvg, renderMessageSvg } from '@/shared/bannerSvg';
import { isPeriodKey, type FolderMove, type PeriodKey, type ProjectGroupInfo } from '@/shared/types';

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}

const ERROR_STATUS: Partial<Record<RepositoryError['code'], number>> = {
  hidden: 403,
  not_found: 404,
  slug_taken: 409,
  would_empty: 409,
  image_too_large: 413,
  unsupported_image: 415
};

function errorResponse(error: unknown): Response {
  if (error instanceof RepositoryError) {
    return json({ error: error.code, message: error.message, details: error.details }, ERROR_STATUS[error.code] ?? 400);
  }
  console.error('[tokenstats] 요청 처리 실패', error);
  return json({ error: 'internal_error' }, 500);
}

function periodParam(url: URL, fallback: PeriodKey): PeriodKey {
  const value = url.searchParams.get('period');
  return isPeriodKey(value) ? value : fallback;
}

/** `/embed/<slug>` 또는 `/embed/<slug>.svg` */
export function normalizeEmbedSlug(raw: string): string {
  return decodeURIComponent(raw).replace(/\.svg$/i, '').toLowerCase();
}

const SVG_HEADERS = {
  'content-type': 'image/svg+xml; charset=utf-8',
  'x-content-type-options': 'nosniff',
  // 대표 이미지와 글꼴은 SVG 안의 data: 주소만 허용한다.
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:"
};

/**
 * 배너는 세부 정보 공개 여부와 관계없이 항상 임베드할 수 있다.
 * 글꼴을 넣지 못한 배너(동시 작업 상한·실패)는 GitHub camo나 CDN이 붙잡아 두지 않게 캐시를 막는다.
 */
export async function handleGetBannerSvg(
  db: Db,
  rawSlug: string,
  request: Request,
  fontCssFor: (svg: string) => Promise<string> = bannerFontCss
): Promise<Response> {
  const url = new URL(request.url);
  const group = getProjectGroup(db, normalizeEmbedSlug(rawSlug));
  if (!group) {
    return new Response(renderMessageSvg('프로젝트를 찾을 수 없습니다'), {
      status: 404,
      headers: { ...SVG_HEADERS, 'cache-control': 'no-store' }
    });
  }
  const config = parseBannerQuery(url.searchParams, getBannerDefaults(group));
  const summary = getProjectSummary(db, group.slug, config.period)!;
  const icon = await bannerIconDataUri(db, group.slug, summary.iconUpdatedAt);
  // 두 번 그리는 사이에 날짜가 바뀌어 쓰인 글자가 달라지지 않게 오늘 날짜를 한 번만 정한다.
  const todayKey = summary.daily.at(-1)?.date ?? new Date().toISOString().slice(0, 10);
  const options = { iconHref: icon?.href, iconVerified: icon?.verified, todayKey };
  // 한 번 그려 쓰인 글자를 모으고, 그 글자만 자른 글꼴을 넣어 다시 그린다.
  const first = renderBannerSvg(summary, config, options);
  const fontCss = await fontCssFor(first);
  const svg = fontCss ? renderBannerSvg(summary, config, { ...options, fontCss }) : first;
  return new Response(svg, {
    status: 200,
    headers: {
      ...SVG_HEADERS,
      'cache-control': fontCss ? 'public, max-age=300, s-maxage=300, stale-while-revalidate=600' : 'no-store'
    }
  });
}

/** 프로젝트 세부 데이터의 접근 규칙: 없으면 404, 비공개인데 관리자가 아니면 403. */
function viewableProject(db: Db, slug: string, request: Request): { group: ProjectGroupInfo; admin: boolean } | Response {
  const group = getProjectGroup(db, slug);
  if (!group) return json({ error: 'not_found' }, 404);
  const admin = isAdminRequest(request);
  if (!group.isPublic && !admin) return json({ error: 'private' }, 403);
  return { group, admin };
}

export function handleGetProjectDetailApi(db: Db, slug: string, request: Request): Response {
  const url = new URL(request.url);
  const access = viewableProject(db, slug, request);
  if (access instanceof Response) return access;
  const { admin } = access;
  const detail = getProjectDetail(db, slug, periodParam(url, 'allTime'), { includeAdminFields: admin });
  return json(detail);
}

export function handleGetProjectDayApi(db: Db, slug: string, date: string, request: Request): Response {
  const access = viewableProject(db, slug, request);
  if (access instanceof Response) return access;
  try {
    return json(getDayDetail(db, slug, date, { todayKey: todayKeyFor(), includeAdminFields: access.admin }));
  } catch (error) {
    return errorResponse(error);
  }
}

export function handleGetProjectIcon(db: Db, slug: string, request: Request): Response {
  const access = viewableProject(db, slug, request);
  if (access instanceof Response) return access;
  const { group } = access;
  const icon = getProjectIcon(db, slug);
  if (!icon) return json({ error: 'not_found' }, 404);
  // 주소의 버전이 현재 이미지와 같을 때만 내용이 바뀌지 않는다고 볼 수 있다.
  const immutable = group.isPublic && new URL(request.url).searchParams.get('v') === icon.updatedAt;
  return new Response(new Uint8Array(icon.data), {
    status: 200,
    headers: {
      'content-type': icon.mime,
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
      'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'private, no-cache'
    }
  });
}

/* ------------------------------------------------------------------ */
/* 인증                                                                */
/* ------------------------------------------------------------------ */

function clientKey(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local';
}

export async function handleLogin(request: Request): Promise<Response> {
  if (!process.env.ADMIN_PASSWORD) return json({ error: 'admin_password_not_configured' }, 503);
  const key = clientKey(request);
  if (loginRateLimited(key)) return json({ error: 'too_many_attempts' }, 429);
  let password: unknown;
  try {
    password = ((await request.json()) as { password?: unknown }).password;
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
  if (!verifyAdminPassword(password)) {
    recordLoginFailure(key);
    return json({ error: 'invalid_password' }, 401);
  }
  clearLoginFailures(key);
  const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(createSessionToken(), secure) });
}

export function handleLogout(): Response {
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() });
}

/* ------------------------------------------------------------------ */
/* 관리자                                                              */
/* ------------------------------------------------------------------ */

function requireAdmin(request: Request): Response | null {
  return isAdminRequest(request) ? null : json({ error: 'unauthorized' }, 401);
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'invalid_body' }, 400);
    return body as Record<string, unknown>;
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }
}

export function handleAdminListProjects(db: Db, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  return json({ projects: listAdminProjects(db) });
}

function parseMoves(value: unknown): FolderMove[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const moves: FolderMove[] = [];
  for (const item of value) {
    const move = item as { folder?: unknown; from?: unknown } | null;
    if (move && typeof move.folder === 'string' && typeof move.from === 'string') {
      moves.push({ folder: move.folder, from: move.from });
    }
  }
  return moves;
}

export async function handleAdminCreateProject(db: Db, request: Request): Promise<Response> {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  try {
    const group = createProjectGroup(db, {
      name: String(body.name ?? ''),
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      isPublic: body.isPublic === true,
      folders: Array.isArray(body.folders) ? body.folders.map(String) : [],
      moveFrom: parseMoves(body.moveFrom),
      bannerConfig: body.bannerConfig,
      detailVisibility: body.detailVisibility
    });
    return json({ project: group }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function handleAdminUpdateProject(db: Db, slug: string, request: Request): Promise<Response> {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  try {
    const group = updateProjectGroup(db, slug, {
      name: typeof body.name === 'string' ? body.name : undefined,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      isPublic: typeof body.isPublic === 'boolean' ? body.isPublic : undefined,
      listed: typeof body.listed === 'boolean' ? body.listed : undefined,
      folders: Array.isArray(body.folders) ? body.folders.map(String) : undefined,
      moveFrom: parseMoves(body.moveFrom),
      bannerConfig: body.bannerConfig,
      detailVisibility: body.detailVisibility
    });
    return json({ project: group });
  } catch (error) {
    return errorResponse(error);
  }
}

export function handleAdminGetProject(db: Db, slug: string, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const group = getProjectGroup(db, slug);
  return group ? json({ project: group }) : json({ error: 'not_found' }, 404);
}

export function handleAdminDeleteProject(db: Db, slug: string, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  return deleteProjectGroup(db, slug) ? json({ ok: true }) : json({ error: 'not_found' }, 404);
}

export async function handleAdminPutProjectIcon(db: Db, slug: string, request: Request): Promise<Response> {
  const denied = requireAdmin(request);
  if (denied) return denied;
  // 형식은 content-type 헤더가 아니라 파일 내용으로 판별한다.
  const bytes = new Uint8Array(await request.arrayBuffer());
  try {
    return json({ project: setProjectIcon(db, slug, bytes) });
  } catch (error) {
    return errorResponse(error);
  }
}

export function handleAdminDeleteProjectIcon(db: Db, slug: string, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  try {
    return json({ project: deleteProjectIcon(db, slug) });
  } catch (error) {
    return errorResponse(error);
  }
}

export function handleAdminListFolders(db: Db, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  return json({ folders: listDiscoveredFolders(db) });
}

export function handleAdminSyncStatus(db: Db, request: Request): Response {
  const denied = requireAdmin(request);
  if (denied) return denied;
  return json(getSyncStatus(db, hubConfigFromEnv()));
}

export async function handleAdminSyncNow(db: Db, request: Request): Promise<Response> {
  const denied = requireAdmin(request);
  if (denied) return denied;
  const config = hubConfigFromEnv();
  if (!config) return json({ error: 'hub_not_configured' }, 503);
  const worker = getGlobalWorker();
  const report = worker ? await worker.syncNow() : await syncOnceFromHub(db, config);
  return json({ report, status: getSyncStatus(db, config) }, report.ok ? 200 : 502);
}
