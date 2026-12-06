import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AccentSwatches } from '@/components/admin/AccentSwatches';
import { BannerBuilder } from '@/components/admin/BannerBuilder';
import { bannerPreviewPath } from '@/components/admin/bannerPreview';
import { parseAdminTab, type AdminProject } from '@/components/admin/adminTabs';
import { AdminProjectCard } from '@/components/admin/AdminProjectCard';
import { filterAdminCards } from '@/components/admin/adminProjects';
import type { AdminProjectCardData } from '@/shared/types';
import { SyncStatusBar } from '@/components/admin/SyncStatusBar';
import { validateIconFile } from '@/components/admin/IconField';
import { DetailVisibilityFields } from '@/components/admin/DetailVisibilityFields';
import { editorRefillMode, formFor, refreshEditingSlug, resyncEditorForm, sameForm } from '@/components/admin/editorForm';
import type { SyncStatus } from '@/server/sync/hubWorker';
import { DEFAULT_DETAIL_VISIBILITY, DETAIL_SECTION_LABELS } from '@/shared/detailVisibility';

function project(name: string, slug: string, labels: string[]): AdminProject {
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
    iconUpdatedAt: null,
    allTimeTokens: 0,
    allTimeCostUsd: 0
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
  it('탭 값을 읽고 모르는 값은 프로젝트 탭으로 돌린다', () => {
    expect(parseAdminTab('projects')).toBe('projects');
    expect(parseAdminTab('edit')).toBe('edit');
    expect(parseAdminTab('banner')).toBe('banner');
    expect(parseAdminTab('x')).toBe('projects');
    expect(parseAdminTab(undefined)).toBe('projects');
    expect(parseAdminTab(['edit'])).toBe('projects');
  });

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

describe('프로젝트 편집 폼', () => {
  const a = { ...project('A', 'a', ['a-folder']), isPublic: true };

  it('같은 프로젝트라도 "수정"을 다시 누르면 폼을 새로 채운다', () => {
    expect(editorRefillMode({ slug: 'a', request: 1 }, { slug: 'a', request: 2 }, null)).toBe('reset');
    expect(editorRefillMode({ slug: 'a', request: 1 }, { slug: 'a', request: 1 }, null)).toBe('keep');
    expect(editorRefillMode({ slug: 'a', request: 1 }, { slug: 'b', request: 1 }, null)).toBe('reset');
  });

  it('직접 저장해서 대상이 바뀌면(생성, 슬러그 변경) 대기 중인 이미지와 문구를 남긴다', () => {
    // 새 프로젝트 생성
    expect(editorRefillMode({ slug: null, request: 1 }, { slug: 'new', request: 1 }, 'new')).toBe('afterSave');
    // 슬러그 변경
    expect(editorRefillMode({ slug: 'old', request: 1 }, { slug: 'renamed', request: 1 }, 'renamed')).toBe('afterSave');
    // 저장 중 다른 프로젝트를 고르면 새로 채운다
    expect(editorRefillMode({ slug: 'old', request: 1 }, { slug: 'other', request: 2 }, 'renamed')).toBe('reset');
  });

  it('목록에서 공개를 끄면 건드리지 않은 공개 값을 최신으로 맞추고, 고친 값은 남긴다', () => {
    const baseline = formFor(a);
    const latest = formFor({ ...a, isPublic: false });
    const untouched = resyncEditorForm(formFor(a), baseline, latest);
    expect(untouched.isPublic).toBe(false);

    const edited = { ...formFor(a), name: '새 이름', selected: new Set(['a-folder', 'b-folder']) };
    const synced = resyncEditorForm(edited, baseline, latest);
    expect(synced.isPublic).toBe(false);
    expect(synced.name).toBe('새 이름');
    expect([...synced.selected]).toEqual(['a-folder', 'b-folder']);

    const flipped = resyncEditorForm({ ...formFor(a), isPublic: false }, baseline, { ...latest, isPublic: true });
    expect(flipped.isPublic).toBe(false);
  });

  it('편집 폼은 공개 항목 설정을 채우고, 항목마다 건드리지 않은 값만 최신으로 맞춘다', () => {
    expect(formFor(null).detailVisibility).toEqual(DEFAULT_DETAIL_VISIBILITY);
    const baseline = formFor({ ...project('App', 'app', ['app']), detailVisibility: { ...DEFAULT_DETAIL_VISIBILITY, cost: false } });
    expect(baseline.detailVisibility.cost).toBe(false);
    const form = { ...baseline, detailVisibility: { ...baseline.detailVisibility, models: false } };
    const latest = { ...baseline, detailVisibility: { ...baseline.detailVisibility, cost: true, models: true, daily: false } };
    expect(resyncEditorForm(form, baseline, latest).detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, models: false, daily: false });
    expect(sameForm(baseline, form)).toBe(false);
    expect(sameForm(baseline, { ...baseline, detailVisibility: { ...baseline.detailVisibility } })).toBe(true);
  });

  it('저장 후 대상은 저장한 프로젝트일 때만 새 슬러그로 옮긴다', () => {
    const exists = (slug: string) => ['renamed', 'b', 'new'].includes(slug);
    expect(refreshEditingSlug('old', exists, { from: 'old', to: 'renamed' })).toBe('renamed');
    expect(refreshEditingSlug(null, exists, { from: null, to: 'new' })).toBe('new');
    // 저장 중 다른 "수정"을 골랐으면 그대로 둔다
    expect(refreshEditingSlug('b', exists, { from: 'old', to: 'renamed' })).toBe('b');
    expect(refreshEditingSlug('b', exists, { from: null, to: 'new' })).toBe('b');
    // 사라진 프로젝트는 새 프로젝트로 돌린다
    expect(refreshEditingSlug('gone', exists)).toBeNull();
    expect(refreshEditingSlug('b', exists)).toBe('b');
  });
});

describe('공개 항목 스위치', () => {
  it('7개 항목을 이름과 함께 보여주고, 공개가 꺼져 있으면 비활성이다', () => {
    const value = { ...DEFAULT_DETAIL_VISIBILITY, cost: false };
    const html = renderToStaticMarkup(createElement(DetailVisibilityFields, { value, disabled: true, onChange: () => {} }));
    for (const label of Object.values(DETAIL_SECTION_LABELS)) expect(html).toContain(label);
    expect(html.match(/role="switch"/g)).toHaveLength(7);
    expect(html.match(/aria-checked="false"/g)).toHaveLength(1);
    expect(html.match(/<button[^>]*role="switch"[^>]* disabled=""/g)).toHaveLength(7);
  });

  it('비활성이면 묶음, 제목, 항목 이름도 흐리게 보인다', () => {
    const value = { ...DEFAULT_DETAIL_VISIBILITY, cost: false };
    const html = renderToStaticMarkup(createElement(DetailVisibilityFields, { value, disabled: true, onChange: () => {} }));
    expect(html).toMatch(/<fieldset[^>]* disabled=""/);
    expect(html).toMatch(/<legend class="[^"]*text-muted-foreground/);
    expect(html.match(/<label class="[^"]*cursor-not-allowed[^"]*text-muted-foreground/g)).toHaveLength(7);
  });

  it('공개가 켜져 있으면 스위치를 쓸 수 있다', () => {
    const html = renderToStaticMarkup(
      createElement(DetailVisibilityFields, { value: DEFAULT_DETAIL_VISIBILITY, disabled: false, onChange: () => {} })
    );
    expect(html).not.toContain('disabled=""');
    expect(html).not.toMatch(/<legend class="[^"]*text-muted-foreground/);
    expect(html).not.toMatch(/<label class="[^"]*(cursor-not-allowed|text-muted-foreground)/);
    expect(html.match(/aria-checked="true"/g)).toHaveLength(7);
  });
});

describe('배너 생성기', () => {
  function builder(bannerConfig: AdminProject['bannerConfig']): string {
    return renderToStaticMarkup(
      createElement(BannerBuilder, {
        projects: [{ ...project('App', 'app', ['app']), bannerConfig }],
        slug: 'app',
        onSelect: () => {},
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
