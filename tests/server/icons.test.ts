import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_COOKIE, createSessionToken } from '@/server/auth/session';
import { createDb, type Db } from '@/server/db/client';
import { handleAdminDeleteProjectIcon, handleAdminPutProjectIcon, handleGetProjectIcon } from '@/server/http/handlers';
import { detectImageMime, getProjectIcon } from '@/server/projects/icons';
import {
  createProjectGroup,
  deleteProjectGroup,
  getProjectGroup,
  getProjectSummary,
  listProjectGroups,
  updateProjectGroup
} from '@/server/projects/repository';
import { MAX_ICON_BYTES, projectIconUrl } from '@/shared/projectIcon';

const ORIGINAL_ENV = { ...process.env };

const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);
const JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xe0, 0, 0);
const WEBP = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
const GIF = new TextEncoder().encode('GIF89a......');

function adminCookie(): string {
  return `${ADMIN_COOKIE}=${encodeURIComponent(createSessionToken())}`;
}

function request(method: string, options: { admin?: boolean; body?: Uint8Array; type?: string; query?: string } = {}) {
  const headers: Record<string, string> = {};
  if (options.admin) headers.cookie = adminCookie();
  if (options.type) headers['content-type'] = options.type;
  return new Request(`http://x/icon${options.query ?? ''}`, {
    method,
    headers,
    body: options.body as BodyInit | undefined
  });
}

function pngOfLength(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set(PNG);
  return bytes;
}

describe('프로젝트 대표 이미지', () => {
  let db: Db;

  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'hunter2';
    delete process.env.SESSION_SECRET;
    db = createDb(':memory:');
    createProjectGroup(db, { name: 'App', folders: ['app'], isPublic: true });
    createProjectGroup(db, { name: 'Secret', folders: ['secret'] });
  });
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  async function upload(slug: string, body: Uint8Array = PNG, type = 'image/png') {
    return handleAdminPutProjectIcon(db, slug, request('PUT', { admin: true, body, type }));
  }

  it('PNG, JPEG, WebP만 형식으로 인식한다', () => {
    expect(detectImageMime(PNG)).toBe('image/png');
    expect(detectImageMime(JPEG)).toBe('image/jpeg');
    expect(detectImageMime(WEBP)).toBe('image/webp');
    expect(detectImageMime(SVG)).toBeNull();
    expect(detectImageMime(GIF)).toBeNull();
    expect(detectImageMime(new Uint8Array(0))).toBeNull();
  });

  it('관리자가 올린 이미지를 저장하고 iconUpdatedAt을 채운다', async () => {
    expect(getProjectGroup(db, 'app')!.iconUpdatedAt).toBeNull();
    const response = await upload('app');
    expect(response.status).toBe(200);
    const { project } = await response.json();
    expect(typeof project.iconUpdatedAt).toBe('string');
    expect(getProjectGroup(db, 'app')!.iconUpdatedAt).toBe(project.iconUpdatedAt);
    expect(listProjectGroups(db).map((group) => group.iconUpdatedAt)).toEqual([project.iconUpdatedAt, null]);
    expect(getProjectSummary(db, 'app', 'allTime')!.iconUpdatedAt).toBe(project.iconUpdatedAt);
  });

  it('다시 올리면 기존 이미지를 덮어쓴다', async () => {
    await upload('app');
    expect((await upload('app', JPEG, 'image/jpeg')).status).toBe(200);
    expect(getProjectIcon(db, 'app')!.mime).toBe('image/jpeg');
    expect(db.prepare('SELECT COUNT(*) AS count FROM project_group_icons').get()).toEqual({ count: 1 });
  });

  it('형식을 속인 파일과 SVG는 415로 거부한다', async () => {
    expect((await upload('app', GIF, 'image/png')).status).toBe(415);
    expect((await upload('app', SVG, 'image/svg+xml')).status).toBe(415);
    expect(getProjectIcon(db, 'app')).toBeNull();
  });

  it('512KB를 넘으면 413, 딱 512KB는 허용한다', async () => {
    expect(MAX_ICON_BYTES).toBe(524_288);
    expect((await upload('app', pngOfLength(524_289))).status).toBe(413);
    expect((await upload('app', pngOfLength(524_288))).status).toBe(200);
  });

  it('관리자가 아니면 업로드와 삭제가 401이다', async () => {
    const put = await handleAdminPutProjectIcon(db, 'app', request('PUT', { body: PNG, type: 'image/png' }));
    expect(put.status).toBe(401);
    expect(handleAdminDeleteProjectIcon(db, 'app', request('DELETE')).status).toBe(401);
  });

  it('없는 프로젝트는 404다', async () => {
    expect((await upload('nope')).status).toBe(404);
    expect(handleGetProjectIcon(db, 'nope', request('GET', { admin: true })).status).toBe(404);
    expect(handleAdminDeleteProjectIcon(db, 'nope', request('DELETE', { admin: true })).status).toBe(404);
  });

  it('이미지가 없는 프로젝트의 이미지 요청은 404다', () => {
    expect(handleGetProjectIcon(db, 'app', request('GET')).status).toBe(404);
  });

  it('이미지 응답에 형식, nosniff, CSP 헤더를 붙인다', async () => {
    await upload('app');
    const response = handleGetProjectIcon(db, 'app', request('GET'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
  });

  it('v 값이 맞는 공개 이미지만 오래 캐시한다', async () => {
    await upload('app');
    const { updatedAt } = getProjectIcon(db, 'app')!;
    const cacheFor = (query: string) =>
      handleGetProjectIcon(db, 'app', request('GET', { query })).headers.get('cache-control');
    expect(cacheFor(`?v=${encodeURIComponent(updatedAt)}`)).toBe('public, max-age=31536000, immutable');
    expect(cacheFor('?v=old')).toBe('private, no-cache');
    expect(cacheFor('')).toBe('private, no-cache');
  });

  it('비공개 프로젝트 이미지는 관리자만 본다', async () => {
    await upload('secret');
    const query = `?v=${encodeURIComponent(getProjectIcon(db, 'secret')!.updatedAt)}`;
    expect(handleGetProjectIcon(db, 'secret', request('GET', { query })).status).toBe(403);
    const response = handleGetProjectIcon(db, 'secret', request('GET', { admin: true, query }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
  });

  it('프로젝트를 지우면 이미지도 지워진다', async () => {
    await upload('app');
    deleteProjectGroup(db, 'app');
    expect(db.prepare('SELECT COUNT(*) AS count FROM project_group_icons').get()).toEqual({ count: 0 });
  });

  it('슬러그를 바꿔도 이미지가 유지된다', async () => {
    await upload('app');
    updateProjectGroup(db, 'app', { slug: 'app2' });
    expect(getProjectIcon(db, 'app2')).not.toBeNull();
    expect(handleGetProjectIcon(db, 'app2', request('GET')).status).toBe(200);
  });

  it('DELETE로 이미지를 지우면 iconUpdatedAt이 null이 된다', async () => {
    await upload('app');
    const response = handleAdminDeleteProjectIcon(db, 'app', request('DELETE', { admin: true }));
    expect(response.status).toBe(200);
    expect((await response.json()).project.iconUpdatedAt).toBeNull();
    expect(getProjectIcon(db, 'app')).toBeNull();
    // 이미지가 없어도 삭제는 성공한다.
    expect(handleAdminDeleteProjectIcon(db, 'app', request('DELETE', { admin: true })).status).toBe(200);
  });

  it('이미지 주소는 슬러그와 갱신 시각을 인코딩하고, 이미지가 없으면 null이다', () => {
    expect(projectIconUrl('app', '2026-12-04T00:00:00.000Z')).toBe(
      '/api/projects/app/icon?v=2026-12-04T00%3A00%3A00.000Z'
    );
    expect(projectIconUrl('app', null)).toBeNull();
  });
});
