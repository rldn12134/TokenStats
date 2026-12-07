import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AccentSwatches } from '@/components/admin/AccentSwatches';
import { BannerBuilder } from '@/components/admin/BannerBuilder';
import { BannerSection } from '@/components/admin/edit/BannerSection';
import { bannerPreviewPath } from '@/components/admin/bannerPreview';
import { AdminProjectsView } from '@/components/admin/AdminProjectsView';
import { AdminProjectCard } from '@/components/admin/AdminProjectCard';
import { CreateProjectForm } from '@/components/admin/CreateProjectDialog';
import { fieldForError } from '@/components/admin/projectErrors';
import { adminListState, filterAdminCards } from '@/components/admin/adminProjects';
import type { AdminProjectCardData, ProjectGroupInfo } from '@/shared/types';
import { SyncStatusBar } from '@/components/admin/SyncStatusBar';
import { validateIconFile } from '@/components/admin/IconField';
import type { SyncStatus } from '@/server/sync/hubWorker';
import { DEFAULT_DETAIL_VISIBILITY } from '@/shared/detailVisibility';
import { withRouter } from '../helpers/router';

function project(name: string, slug: string, labels: string[]): ProjectGroupInfo {
  return {
    id: slug.length,
    slug,
    name,
    isPublic: false,
    listed: true,
    folders: labels.map((label) => ({ key: label.toLowerCase(), label })),
    bannerConfig: {},
    detailVisibility: DEFAULT_DETAIL_VISIBILITY,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    iconUpdatedAt: null
  };
}

const TODAY = '2026-12-04';

function card(overrides: Partial<AdminProjectCardData> = {}): AdminProjectCardData {
  return {
    slug: 'app',
    name: 'App',
    iconUpdatedAt: null,
    tokens: 1234,
    costUsd: 1.5,
    topModel: null,
    daily: [{ date: TODAY, tokens: 1234 }],
    isPublic: false,
    listed: true,
    folderCount: 1,
    folderLabels: ['app'],
    ...overrides
  };
}

describe('관리자 화면', () => {
  it('프로젝트 카드를 이름, 슬러그, 폴더 라벨로 찾는다', () => {
    const projects = [
      card({ name: 'App', slug: 'app', folderLabels: ['app'] }),
      card({ name: 'Stats', slug: 'stats', folderLabels: ['TokenStats', 'token-stats-old'], folderCount: 2 })
    ];
    expect(filterAdminCards(projects, 'APP').map((p) => p.slug)).toEqual(['app']);
    expect(filterAdminCards(projects, 'old').map((p) => p.slug)).toEqual(['stats']);
    expect(filterAdminCards(projects, 'STATS').map((p) => p.slug)).toEqual(['stats']);
    expect(filterAdminCards(projects, '')).toBe(projects);
    expect(filterAdminCards(projects, '   ')).toBe(projects);
    expect(filterAdminCards(projects, '없는값')).toEqual([]);
  });

  it('관리자 카드는 관리자 상세로 잇고 공개 상태와 폴더 수를 배지로 보여준다', () => {
    const render = (overrides: Partial<AdminProjectCardData>) =>
      renderToStaticMarkup(createElement(AdminProjectCard, { project: card(overrides), todayKey: TODAY, index: 0, intro: false }));

    const hidden = render({ isPublic: true, listed: false, folderCount: 3 });
    expect(hidden).toContain('href="/admin/p/app"');
    expect(hidden).toContain('홈에서 숨김');
    expect(hidden).not.toContain('비공개');
    expect(hidden).toContain('폴더 3개');

    const priv = render({ isPublic: false, listed: false });
    expect(priv).toContain('비공개');
    expect(priv).not.toContain('홈에서 숨김');

    const shown = render({ isPublic: true, listed: true });
    expect(shown).not.toContain('비공개');
    expect(shown).not.toContain('홈에서 숨김');
    expect(shown).toContain('폴더 1개');
  });

  it('관리자 목록은 프로젝트 카드와 새 프로젝트 칸을 그린다', () => {
    const projects = [card({ slug: 'a', name: 'A' }), card({ slug: 'b', name: 'B' })];
    const html = renderToStaticMarkup(withRouter(createElement(AdminProjectsView, { projects, folders: [], todayKey: TODAY })));
    expect(html.match(/data-slot="project-card"/g)).toHaveLength(2);
    expect(html.match(/data-slot="new-project-card"/g)).toHaveLength(1);
    expect(html).toMatch(/프로젝트 <span[^>]*>2<\/span>/);
    expect(html).toContain('placeholder="이름·주소·폴더 검색"');
    expect(html).toContain('lg:grid-cols-3');
  });

  it('프로젝트가 없으면 카드 없이 새 프로젝트 칸과 안내를 보여준다', () => {
    const html = renderToStaticMarkup(withRouter(createElement(AdminProjectsView, { projects: [], folders: [], todayKey: TODAY })));
    expect(html).not.toContain('data-slot="project-card"');
    expect(html.match(/data-slot="new-project-card"/g)).toHaveLength(1);
    expect(html).toContain('Hub에서 동기화된 폴더를 묶어 첫 프로젝트를 만드세요');
    expect(html).toMatch(/<li class="[^"]*sm:col-span-2 lg:col-span-3[^"]*"><button[^>]*data-slot="new-project-card"[^>]*min-h-\[320px\]/);
  });

  it('프로젝트가 있으면 새 프로젝트 칸은 보통 크기다', () => {
    const html = renderToStaticMarkup(withRouter(createElement(AdminProjectsView, { projects: [card()], folders: [], todayKey: TODAY })));
    expect(html).not.toContain('col-span-3');
    expect(html).toContain('min-h-[236px]');
    expect(html).not.toContain('Hub에서 동기화된 폴더');
  });

  it('프로젝트가 하나도 없으면 검색어가 있어도 빈 상태이고, 있을 때만 검색 결과 없음이 된다', () => {
    expect(adminListState(0, 0)).toBe('empty');
    expect(adminListState(2, 0)).toBe('noMatch');
    expect(adminListState(2, 1)).toBe('list');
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

describe('배너 강조색 견본', () => {
  it('12개의 라디오 버튼 중 고른 색만 선택 상태로 그린다', () => {
    const html = renderToStaticMarkup(createElement(AccentSwatches, { value: 'teal', onValueChange: () => {} }));
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/role="radio"/g)).toHaveLength(12);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
    expect(html).toMatch(/<button[^>]*aria-checked="true"[^>]*aria-label="청록"[^>]*background-color:#2dd4bf/);
    // 탭 키로는 선택된 견본 하나에만 들어간다
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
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

describe('배너 생성기', () => {
  function builder(bannerConfig: ProjectGroupInfo['bannerConfig']): string {
    return renderToStaticMarkup(
      createElement(BannerBuilder, {
        project: { ...project('App', 'app', ['app']), bannerConfig },
        onSaved: () => {},
        publicBaseUrl: 'http://x'
      })
    );
  }
  /** 설정 라벨 바로 뒤의 입력이 비활성인지 본다. */
  const sliderDisabled = (html: string, label: string) =>
    new RegExp(`${label}[^<]*</span><input[^>]*disabled=""`).test(html);
  const checkboxDisabled = (html: string, label: string) =>
    new RegExp(`<input type="checkbox"[^>]*disabled=""[^>]*/>${label}<`).test(html);
  const CARD_NOTICE = '카드형은 모델을 폭에 맞는 만큼만(최대 3개) 보여줍니다';

  it('프로젝트 선택 없이 현재 프로젝트의 생성기만 그린다', () => {
    const html = builder({});
    expect(html).toContain('배너 생성기');
    expect(html).not.toContain('프로젝트 선택');
    expect(html).not.toContain('배너를 설정할 프로젝트를 선택하세요.');
    expect(html).toContain('http://x/embed/app.svg');
  });

  it('배너 화면은 라우터 안에서 같은 생성기를 그린다', () => {
    const html = renderToStaticMarkup(
      withRouter(createElement(BannerSection, { project: project('App', 'app', ['app']), publicBaseUrl: 'http://x' }))
    );
    expect(html).toContain('배너 생성기');
    expect(html).not.toContain('프로젝트 선택');
  });

  it('배너 모양과 모델 표시를 고르는 컨트롤이 있다', () => {
    const html = builder({ layout: 'card', modelMarker: 'color' });
    expect(html).toContain('aria-label="배너 모양"');
    expect(html).toContain('aria-label="모델 표시"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>카드형</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>전체형</);
    expect(html).toMatch(/aria-pressed="true"[^>]*>색</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>로고</);
  });

  it('카드형은 잔디 기간, 모델 순위, 모델별 토큰을 끄고 안내를 보여준다', () => {
    const html = builder({ layout: 'card' });
    expect(sliderDisabled(html, '잔디 기간')).toBe(true);
    expect(sliderDisabled(html, '표시할 모델 수')).toBe(false);
    expect(checkboxDisabled(html, '모델 순위')).toBe(true);
    expect(checkboxDisabled(html, '모델별 토큰')).toBe(true);
    expect(checkboxDisabled(html, '사용 모델')).toBe(false);
    expect(html).toContain(CARD_NOTICE);
  });

  it('전체형은 모든 설정을 쓸 수 있고 안내가 없다', () => {
    const html = builder({});
    expect(sliderDisabled(html, '잔디 기간')).toBe(false);
    expect(checkboxDisabled(html, '모델 순위')).toBe(false);
    expect(checkboxDisabled(html, '모델별 토큰')).toBe(false);
    expect(html).not.toContain(CARD_NOTICE);
  });

  it('미리보기 주소는 쿼리 뒤에 preview 값을 붙인 상대 주소다', () => {
    expect(bannerPreviewPath('my app', '', 5)).toBe('/embed/my%20app.svg?preview=5');
    expect(bannerPreviewPath('app', 'layout=card', 7)).toBe('/embed/app.svg?layout=card&preview=7');
  });

  it('하단 문구 입력 칸이 있고 저장값을 보여준다', () => {
    const html = builder({ footerText: '내 문구' });
    const match = html.match(/하단 문구[\s\S]*?(<input[^>]*>)/);
    expect(match).not.toBeNull();
    const input = match![1];
    expect(input).toMatch(/maxlength="60"/i);
    expect(input).toContain('value="내 문구"');
    // 빈 칸을 기본 문구로 착각하지 않게 자리 표시 글자는 기본 문구가 아니다.
    expect(input).toContain('placeholder="하단 문구 없음"');
    expect(html).toContain('비우면 하단 문구를 숨깁니다');
  });
});

describe('새 프로젝트 팝업', () => {
  it('오류 코드를 해당 입력칸으로 연결한다', () => {
    expect(fieldForError('invalid_name')).toBe('name');
    expect(fieldForError('invalid_slug')).toBe('slug');
    expect(fieldForError('slug_taken')).toBe('slug');
    expect(fieldForError('no_folders')).toBe('folders');
    expect(fieldForError('would_empty')).toBe('folders');
    expect(fieldForError('boom')).toBe('form');
    expect(fieldForError(undefined)).toBe('form');
  });

  it('본문은 이름 입력, 주소 미리보기, 합계를 그리고 폴더가 없으면 만들기를 막는다', () => {
    const html = renderToStaticMarkup(
      createElement(CreateProjectForm, { folders: [], todayKey: TODAY, onCreated: () => {}, onCancel: () => {} })
    );
    expect(html).toContain('이름');
    expect(html).toMatch(/<code[^>]*>\/…<\/code>/);
    expect(html).toMatch(/<button[^>]*aria-label="주소 직접 입력"/);
    expect(html).toContain('합계');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>프로젝트 만들기/);
    expect(html).toContain('취소');
  });

  it('폴더가 없으면 팝업 안에서 바로 동기화하게 안내한다', () => {
    const html = renderToStaticMarkup(
      createElement(CreateProjectForm, { folders: [], todayKey: TODAY, onCreated: () => {}, onCancel: () => {} })
    );
    expect(html).toContain('아직 동기화된 폴더가 없습니다.');
    expect(html).toContain('Hub에서 폴더를 불러오면 여기에 나타납니다.');
    expect(html).toMatch(/<button[^>]*>지금 동기화<\/button>/);
    expect(html).not.toContain('위의 ‘지금 동기화’');
  });
});
