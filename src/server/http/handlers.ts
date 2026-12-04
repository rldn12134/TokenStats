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
import {
  RepositoryError,
  createProjectGroup,
  deleteProjectGroup,
  getBannerDefaults,
  getProjectDetail,
  getProjectGroup,
  getProjectSummary,
  listDiscoveredFolders,
  listProjectGroups,
  updateProjectGroup
} from '../projects/repository';
import { hubConfigFromEnv } from '../sync/hubClient';
import { getGlobalWorker, getSyncStatus, syncOnceFromHub } from '../sync/hubWorker';
import { parseBannerQuery } from '@/shared/bannerConfig';
import { renderBannerSvg, renderMessageSvg } from '@/shared/bannerSvg';
import { isPeriodKey, type PeriodKey } from '@/shared/types';

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });
}

function errorResponse(error: unknown): Response {
  if (error instanceof RepositoryError) {
    const status = error.code === 'not_found' ? 404 : error.code === 'slug_taken' || error.code === 'folder_conflict' ? 409 : 400;
    return json({ error: error.code, message: error.message, details: error.details }, status);
  }
  console.error('[tokenstats] request failed', error);
  return json({ error: 'internal_error' }, 500);
}

function periodParam(url: URL, fallback: PeriodKey): PeriodKey {
  const value = url.searchParams.get('period');
  return isPeriodKey(value) ? value : fallback;
}

/** `/embed/<slug>` or `/embed/<slug>.svg` */
export function normalizeEmbedSlug(raw: string): string {
  return decodeURIComponent(raw).replace(/\.svg$/i, '').toLowerCase();
}

const SVG_HEADERS = {
  'content-type': 'image/svg+xml; charset=utf-8',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'"
};

/** Banners are embeddable regardless of the detail page visibility. */
export function handleGetBannerSvg(db: Db, rawSlug: string, request: Request): Response {
  const url = new URL(request.url);
  const group = getProjectGroup(db, normalizeEmbedSlug(rawSlug));
  if (!group) {
    return new Response(renderMessageSvg('Project not found'), {
      status: 404,
      headers: { ...SVG_HEADERS, 'cache-control': 'no-store' }
    });
  }
  const config = parseBannerQuery(url.searchParams, getBannerDefaults(group));
  const summary = getProjectSummary(db, group.slug, config.period)!;
  return new Response(renderBannerSvg(summary, config), {
    status: 200,
    headers: { ...SVG_HEADERS, 'cache-control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=600' }
  });
}

export function handleGetProjectDetailApi(db: Db, slug: string, request: Request): Response {
  const url = new URL(request.url);
  const admin = isAdminRequest(request);
  const group = getProjectGroup(db, slug);
  if (!group) return json({ error: 'not_found' }, 404);
  if (!group.isPublic && !admin) return json({ error: 'private' }, 403);
  const detail = getProjectDetail(db, slug, periodParam(url, 'allTime'), { includeAdminFields: admin });
  return json(detail);
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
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
/* Admin                                                               */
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
  const projects = listProjectGroups(db).map((group) => {
    const summary = getProjectSummary(db, group.slug, 'allTime')!;
    return { ...group, allTimeTokens: summary.tokens, allTimeCostUsd: summary.costUsd };
  });
  return json({ projects });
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
      bannerConfig: body.bannerConfig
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
      folders: Array.isArray(body.folders) ? body.folders.map(String) : undefined,
      bannerConfig: body.bannerConfig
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
