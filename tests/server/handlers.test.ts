import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_COOKIE, createSessionToken, verifyAdminPassword, verifySessionToken } from '@/server/auth/session';
import { createDb, type Db } from '@/server/db/client';
import {
  handleAdminCreateProject,
  handleAdminListFolders,
  handleAdminUpdateProject,
  handleGetBannerSvg,
  handleGetProjectDayApi,
  handleGetProjectDetailApi,
  handleLogin,
  normalizeEmbedSlug
} from '@/server/http/handlers';
import { createProjectGroup, todayKeyFor, updateProjectGroup } from '@/server/projects/repository';
import { ingestHubStatsSnapshot } from '@/server/sync/hubIngestor';

const ORIGINAL_ENV = { ...process.env };

function adminCookie(): string {
  return `${ADMIN_COOKIE}=${encodeURIComponent(createSessionToken())}`;
}

describe('세션 토큰', () => {
  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'hunter2';
    delete process.env.SESSION_SECRET;
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('비밀번호를 검증한다', () => {
    expect(verifyAdminPassword('hunter2')).toBe(true);
    expect(verifyAdminPassword('hunter3')).toBe(false);
    expect(verifyAdminPassword(undefined)).toBe(false);
  });

  it('토큰을 서명하고 만료시킨다', () => {
    const token = createSessionToken(1000);
    expect(verifySessionToken(token, 2000)).toBe(true);
    expect(verifySessionToken(token, 1000 + 8 * 24 * 3600 * 1000)).toBe(false);
    expect(verifySessionToken(token.replace(/.$/, (c) => (c === 'a' ? 'b' : 'a')), 2000)).toBe(false);
    process.env.ADMIN_PASSWORD = 'changed';
    expect(verifySessionToken(token, 2000)).toBe(false);
  });

  it('비밀번호가 설정되지 않았으면 로그인을 거부한다', async () => {
    delete process.env.ADMIN_PASSWORD;
    const response = await handleLogin(
      new Request('http://x/api/auth/login', { method: 'POST', body: JSON.stringify({ password: '' }) })
    );
    expect(response.status).toBe(503);
  });

  it('로그인하면 HttpOnly 쿠키를 설정한다', async () => {
    const response = await handleLogin(
      new Request('http://x/api/auth/login', { method: 'POST', body: JSON.stringify({ password: 'hunter2' }) })
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/);
  });
});

describe('HTTP 핸들러', () => {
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

  it('임베드 슬러그에서 .svg를 제거한다', () => {
    expect(normalizeEmbedSlug('App.svg')).toBe('app');
  });

  it('비공개 프로젝트도 저장된 기본값과 쿼리 값으로 배너를 렌더링한다', async () => {
    const response = handleGetBannerSvg(db, 'app.svg', new Request('http://x/embed/app.svg?tokens=full'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toMatch(/image\/svg\+xml/);
    const svg = await response.text();
    expect(svg).toContain('4,321');
    expect(svg).toContain('₩1,380');
  });

  it('없는 프로젝트는 안내용 SVG를 반환한다', () => {
    expect(handleGetBannerSvg(db, 'nope', new Request('http://x/embed/nope')).status).toBe(404);
  });

  it('인증하지 않은 사용자에게 비공개 세부 정보를 숨긴다', async () => {
    const anon = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app'));
    expect(anon.status).toBe(403);
    const admin = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app', { headers: { cookie: adminCookie() } }));
    expect(admin.status).toBe(200);
    expect((await admin.json()).folders).toHaveLength(1);
  });

  it('공개 세부 정보는 폴더 목록 없이 보여준다', async () => {
    updateProjectGroup(db, 'app', { isPublic: true });
    const anon = handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app?period=allTime'));
    expect(anon.status).toBe(200);
    const body = await anon.json();
    expect(body.tokens).toBe(4321);
    expect(body.folders).toBeUndefined();
  });

  function dayRequest(slug: string, date: string, headers: Record<string, string> = {}) {
    return handleGetProjectDayApi(db, slug, date, new Request(`http://x/api/projects/${slug}/days/${date}`, { headers }));
  }

  it('하루 상세는 잘못된 날짜에 400, 없는 프로젝트에 404, 비공개에 403이다', async () => {
    updateProjectGroup(db, 'app', { isPublic: true });
    const invalid = dayRequest('app', 'abc');
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toBe('invalid_date');
    expect(dayRequest('nope', todayKeyFor()).status).toBe(404);
    expect(dayRequest('nope', 'abc').status).toBe(404);

    updateProjectGroup(db, 'app', { isPublic: false });
    expect(dayRequest('app', todayKeyFor()).status).toBe(403);
    expect(dayRequest('app', 'abc').status).toBe(403);
    expect(dayRequest('app', todayKeyFor(), { cookie: adminCookie() }).status).toBe(200);
  });

  it('하루 상세 응답에 날짜와 합계가 들어 있다', async () => {
    updateProjectGroup(db, 'app', { isPublic: true });
    const response = dayRequest('app', todayKeyFor());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.date).toBe(todayKeyFor());
    expect(body).toMatchObject({ tokens: expect.any(Number), costUsd: expect.any(Number) });
  });

  it('일별 활동이 꺼진 공개 프로젝트의 하루 상세는 403 hidden, 관리자는 200이다', async () => {
    updateProjectGroup(db, 'app', { isPublic: true, detailVisibility: { daily: false } });
    const anon = dayRequest('app', todayKeyFor());
    expect(anon.status).toBe(403);
    expect((await anon.json()).error).toBe('hidden');
    expect(dayRequest('app', 'abc').status).toBe(403);
    expect(dayRequest('app', todayKeyFor(), { cookie: adminCookie() }).status).toBe(200);
  });

  it('비용이 꺼진 공개 상세 API 응답에는 costUsd가 없다', async () => {
    updateProjectGroup(db, 'app', { isPublic: true, detailVisibility: { cost: false } });
    const text = await handleGetProjectDetailApi(db, 'app', new Request('http://x/api/projects/app')).text();
    expect(text).not.toContain('costUsd');
  });

  it('관리자 엔드포인트를 보호한다', async () => {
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

  it('관리자 생성·수정 API가 공개 항목 설정을 저장한다', async () => {
    const request = (method: string, url: string, body: unknown) =>
      new Request(url, { method, headers: { cookie: adminCookie() }, body: JSON.stringify(body) });
    const created = await handleAdminCreateProject(
      db,
      request('POST', 'http://x/api/admin/projects', { name: 'Other', folders: ['other'], detailVisibility: { cost: false } })
    );
    expect(created.status).toBe(201);
    expect((await created.json()).project.detailVisibility.cost).toBe(false);

    const kept = await handleAdminUpdateProject(
      db,
      'other',
      request('PATCH', 'http://x/api/admin/projects/other', { isPublic: true })
    );
    expect((await kept.json()).project.detailVisibility.cost).toBe(false);

    const merged = await handleAdminUpdateProject(
      db,
      'other',
      request('PATCH', 'http://x/api/admin/projects/other', { detailVisibility: { daily: false } })
    );
    expect((await merged.json()).project.detailVisibility).toMatchObject({ cost: false, daily: false, models: true });
  });
});
