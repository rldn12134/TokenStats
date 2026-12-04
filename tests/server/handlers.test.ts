import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_COOKIE, createSessionToken, verifyAdminPassword, verifySessionToken } from '@/server/auth/session';
import { createDb, type Db } from '@/server/db/client';
import {
  handleAdminCreateProject,
  handleAdminListFolders,
  handleGetBannerSvg,
  handleGetProjectDetailApi,
  handleLogin,
  normalizeEmbedSlug
} from '@/server/http/handlers';
import { createProjectGroup, updateProjectGroup } from '@/server/projects/repository';
import { ingestHubStatsSnapshot } from '@/server/sync/hubIngestor';

const ORIGINAL_ENV = { ...process.env };

function adminCookie(): string {
  return `${ADMIN_COOKIE}=${encodeURIComponent(createSessionToken())}`;
}

describe('session tokens', () => {
  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'hunter2';
    delete process.env.SESSION_SECRET;
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('verifies passwords', () => {
    expect(verifyAdminPassword('hunter2')).toBe(true);
    expect(verifyAdminPassword('hunter3')).toBe(false);
    expect(verifyAdminPassword(undefined)).toBe(false);
  });

  it('signs and expires tokens', () => {
    const token = createSessionToken(1000);
    expect(verifySessionToken(token, 2000)).toBe(true);
    expect(verifySessionToken(token, 1000 + 8 * 24 * 3600 * 1000)).toBe(false);
    expect(verifySessionToken(token.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a')), 2000)).toBe(false);
    process.env.ADMIN_PASSWORD = 'changed';
    expect(verifySessionToken(token, 2000)).toBe(false);
  });

  it('rejects logins when the password is not configured', async () => {
    delete process.env.ADMIN_PASSWORD;
    const response = await handleLogin(
      new Request('http://x/api/auth/login', { method: 'POST', body: JSON.stringify({ password: '' }) })
    );
    expect(response.status).toBe(503);
  });

  it('sets an HttpOnly cookie on login', async () => {
    const response = await handleLogin(
      new Request('http://x/api/auth/login', { method: 'POST', body: JSON.stringify({ password: 'hunter2' }) })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/);
  });
});

describe('http handlers', () => {
  let db: Db;

  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'hunter2';
    db = createDb(':memory:');
    ingestHubStatsSnapshot(db, {
      devices: [
        {
          deviceId: 'd',
          periods: { allTime: { projects: { app: { label: 'App', tokens: 4321, costUsd: 1, models: { 'gpt-5': 4321 } } } } }
        }
      ]
    });
    createProjectGroup(db, { name: 'App', folders: ['app'], bannerConfig: { currency: 'KRW' } });
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('strips .svg from embed slugs', () => {
    expect(normalizeEmbedSlug('App.svg')).toBe('app');
  });

  it('renders banners for private projects with stored defaults and overrides', async () => {
    const response = handleGetBannerSvg(db, 'app.svg', new Request('http://x/embed/app.svg?tokens=full'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/image\/svg\+xml/);
    const svg = await response.text();
    expect(svg).toContain('4,321');
    expect(svg).toContain('₩1,380');
  });

  it('returns a placeholder svg for unknown projects', () => {
    expect(handleGetBannerSvg(db, 'nope', new Request('http://x/embed/nope')).status).toBe(404);
  });

  it('hides private detail from anonymous users', async () => {
    const anon = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app'));
    expect(anon.status).toBe(403);
    const admin = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app', { headers: { cookie: adminCookie() } }));
    expect(admin.status).toBe(200);
    expect((await admin.json()).folders).toHaveLength(1);
  });

  it('shows public detail without folders', async () => {
    updateProjectGroup(db, 'app', { isPublic: true });
    const anon = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app?period=allTime'));
    expect(anon.status).toBe(200);
    const body = await anon.json();
    expect(body.tokens).toBe(4321);
    expect(body.folders).toBeUndefined();
  });

  it('guards admin endpoints', async () => {
    expect(handleAdminListFolders(db, new Request('http://x/api/admin/folders')).status).toBe(401);
    const ok = handleAdminListFolders(db, new Request('http://x/api/admin/folders', { headers: { cookie: adminCookie() } }));
    expect(ok.status).toBe(200);
    const conflict = await handleAdminCreateProject(
      db,
      new Request('http://x/api/admin/projects', {
        method: 'POST',
        headers: { cookie: adminCookie() },
        body: JSON.stringify({ name: 'Other', folders: ['APP'] })
      })
    );
    expect(conflict.status).toBe(409);
  });
});
