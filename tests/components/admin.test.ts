import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { filterAdminProjects, parseAdminTab, type AdminProject } from '@/components/admin/adminTabs';
import { SyncStatusBar } from '@/components/admin/SyncStatusBar';
import { validateIconFile } from '@/components/admin/IconField';
import type { SyncStatus } from '@/server/sync/hubWorker';

function project(name: string, slug: string, labels: string[]): AdminProject {
  return {
    id: slug.length,
    slug,
    name,
    isPublic: false,
    folders: labels.map((label) => ({ key: label.toLowerCase(), label })),
    bannerConfig: {},
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    iconUpdatedAt: null,
    allTimeTokens: 0,
    allTimeCostUsd: 0
  };
}

describe('관리자 화면', () => {
  it('탭 값을 읽고 모르는 값은 프로젝트 탭으로 돌린다', () => {
    expect(parseAdminTab('projects')).toBe('projects');
    expect(parseAdminTab('edit')).toBe('edit');
    expect(parseAdminTab('banner')).toBe('banner');
    expect(parseAdminTab('x')).toBe('projects');
    expect(parseAdminTab(undefined)).toBe('projects');
    expect(parseAdminTab(['edit'])).toBe('projects');
  });

  it('프로젝트를 이름, 슬러그, 폴더 라벨로 찾는다', () => {
    const projects = [project('App', 'app', ['app']), project('Stats', 'stats', ['TokenStats', 'token-stats-old'])];
    expect(filterAdminProjects(projects, 'APP').map((p) => p.slug)).toEqual(['app']);
    expect(filterAdminProjects(projects, 'old').map((p) => p.slug)).toEqual(['stats']);
    expect(filterAdminProjects(projects, 'STATS').map((p) => p.slug)).toEqual(['stats']);
    expect(filterAdminProjects(projects, '')).toEqual(projects);
    expect(filterAdminProjects(projects, '   ')).toEqual(projects);
    expect(filterAdminProjects(projects, '없는값')).toEqual([]);
  });

  it('동기화 상태 줄은 Hub 미설정을 알려준다', () => {
    const initial: SyncStatus = {
      configured: false,
      hubUrl: null,
      streamConnected: false,
      lastSync: null,
      lastSuccessAt: null
    };
    const html = renderToStaticMarkup(createElement(SyncStatusBar, { initial }));
    expect(html).toContain('HUB_URL 미설정');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>지금 동기화<\/button>/);
  });

  it('동기화 상태 줄은 연결 상태, 기기 수, 마지막 결과를 보여준다', () => {
    const initial: SyncStatus = {
      configured: true,
      hubUrl: 'http://hub-host:17321',
      streamConnected: true,
      lastSync: {
        ok: true,
        at: '2026-12-04T04:16:00.000Z',
        durationMs: 120,
        devices: 3,
        fixedRangesSynced: [],
        allTimeSynced: []
      },
      lastSuccessAt: '2026-12-04T04:16:00.000Z'
    };
    const html = renderToStaticMarkup(createElement(SyncStatusBar, { initial }));
    expect(html).toContain('실시간 스트림 연결됨');
    expect(html).toContain('http://hub-host:17321');
    expect(html).toContain('3대');
    expect(html).toContain('성공');
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*>지금 동기화/);
  });
});

describe('대표 이미지 필드', () => {
  it('형식과 크기를 올리기 전에 검사한다', () => {
    expect(validateIconFile({ type: 'image/png', size: 524_288 })).toBeNull();
    expect(validateIconFile({ type: 'image/webp', size: 1 })).toBeNull();
    expect(validateIconFile({ type: 'image/png', size: 524_289 })).toBe('이미지는 512KB 이하여야 합니다');
    expect(validateIconFile({ type: 'image/svg+xml', size: 10 })).toBe('PNG, JPEG, WebP 이미지만 올릴 수 있습니다');
  });
});
