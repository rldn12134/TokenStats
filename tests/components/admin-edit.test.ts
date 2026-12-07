import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EDIT_SECTIONS, editSectionHref, menuTransitionType, sectionFromSegment } from '@/components/admin/edit/editSections';
import { ProjectEditNav } from '@/components/admin/edit/ProjectEditNav';
import { GeneralSettings } from '@/components/admin/edit/GeneralSettings';
import { SaveBar } from '@/components/admin/edit/SaveBar';
import { deleteConfirmMatches, generalFormFor, generalPatch, isGeneralDirty, postSaveOutcome } from '@/components/admin/edit/generalForm';
import { DeleteProjectDialog } from '@/components/admin/DeleteProjectDialog';
import type { ProjectGroupInfo } from '@/shared/types';
import { withRouter } from '../helpers/router';

describe('프로젝트 수정 메뉴', () => {
  it('항목은 기본 정보, 공개 설정, 배너 순서다', () => {
    expect(EDIT_SECTIONS.map((section) => [section.key, section.label, section.segment])).toEqual([
      ['general', '기본 정보', null],
      ['visibility', '공개 설정', 'visibility'],
      ['banner', '배너', 'banner']
    ]);
  });

  it('항목 주소는 슬러그를 인코딩해 만든다', () => {
    expect(editSectionHref('a', 'general')).toBe('/admin/p/a');
    expect(editSectionHref('a', 'visibility')).toBe('/admin/p/a/visibility');
    expect(editSectionHref('a b', 'banner')).toBe('/admin/p/a%20b/banner');
  });

  it('경로 조각에서 항목을 구하고 모르는 값은 기본 정보로 본다', () => {
    expect(sectionFromSegment('visibility')).toBe('visibility');
    expect(sectionFromSegment('banner')).toBe('banner');
    expect(sectionFromSegment(null)).toBe('general');
    expect(sectionFromSegment('x')).toBe('general');
  });

  it('전환 종류는 메뉴에서 움직인 방향으로 정한다', () => {
    expect(menuTransitionType('general', 'banner')).toBe('admin-menu-down');
    expect(menuTransitionType('general', 'visibility')).toBe('admin-menu-down');
    expect(menuTransitionType('banner', 'visibility')).toBe('admin-menu-up');
    expect(menuTransitionType('visibility', 'general')).toBe('admin-menu-up');
    expect(menuTransitionType('banner', 'banner')).toBeNull();
  });

  it('현재 항목에만 aria-current를 달고 세 링크 주소를 갖는다', () => {
    const html = renderToStaticMarkup(createElement(ProjectEditNav, { slug: 'demo', active: 'visibility' }));
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/admin\/p\/demo\/visibility"|<a[^>]*href="\/admin\/p\/demo\/visibility"[^>]*aria-current="page"/);
    expect(html).toContain('href="/admin/p/demo"');
    expect(html).toContain('href="/admin/p/demo/banner"');
    expect(html).toContain('data-slot="project-edit-nav"');
  });
});

const project: ProjectGroupInfo = {
  id: 1,
  slug: 'demo',
  name: 'Demo',
  isPublic: true,
  listed: true,
  folders: [
    { key: 'a', label: 'A' },
    { key: 'b', label: 'B' }
  ],
  bannerConfig: {},
  detailVisibility: {} as ProjectGroupInfo['detailVisibility'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
  iconUpdatedAt: null
};

describe('기본 정보 폼', () => {
  it('프로젝트에서 폼을 만든다', () => {
    expect(generalFormFor(project)).toEqual({
      name: 'Demo',
      slug: 'demo',
      folders: { selected: ['a', 'b'], moveFrom: [] },
      icon: { kind: 'none' }
    });
  });

  it('처음 상태나 폴더 순서만 다르면 바뀐 것이 아니다', () => {
    const form = generalFormFor(project);
    expect(isGeneralDirty(form, project)).toBe(false);
    expect(isGeneralDirty({ ...form, folders: { selected: ['b', 'a'], moveFrom: [] } }, project)).toBe(false);
    expect(isGeneralDirty({ ...form, name: '  Demo  ', slug: ' demo ' }, project)).toBe(false);
  });

  it('이름, 주소, 폴더 집합, 옮기기, 아이콘이 다르면 바뀐 것이다', () => {
    const form = generalFormFor(project);
    expect(isGeneralDirty({ ...form, name: 'Other' }, project)).toBe(true);
    expect(isGeneralDirty({ ...form, slug: 'other' }, project)).toBe(true);
    expect(isGeneralDirty({ ...form, folders: { selected: ['a'], moveFrom: [] } }, project)).toBe(true);
    expect(isGeneralDirty({ ...form, folders: { selected: ['a', 'b'], moveFrom: [{ folder: 'a', from: 'x' }] } }, project)).toBe(true);
    expect(isGeneralDirty({ ...form, icon: { kind: 'file', file: new File(['x'], 'x.png') } }, project)).toBe(true);
    expect(isGeneralDirty({ ...form, icon: { kind: 'remove' } }, project)).toBe(true);
  });

  it('요청 본문에는 바뀐 칸만 담는다', () => {
    const form = generalFormFor(project);
    expect(generalPatch(form, project)).toEqual({});
    expect(generalPatch({ ...form, name: ' New ' }, project)).toEqual({ name: 'New' });
    expect(generalPatch({ ...form, slug: 'new' }, project)).toEqual({ slug: 'new' });
    expect(generalPatch({ ...form, folders: { selected: ['a', 'c'], moveFrom: [] } }, project)).toEqual({
      folders: ['a', 'c'],
      moveFrom: []
    });
    expect(
      generalPatch({ ...form, folders: { selected: ['a', 'b'], moveFrom: [{ folder: 'a', from: 'x' }] } }, project)
    ).toEqual({ folders: ['a', 'b'], moveFrom: [{ folder: 'a', from: 'x' }] });
  });

  it('삭제는 프로젝트 이름과 같게 입력해야 한다', () => {
    expect(deleteConfirmMatches('Demo', 'Demo')).toBe(true);
    expect(deleteConfirmMatches('  Demo ', 'Demo')).toBe(true);
    expect(deleteConfirmMatches('demo', 'Demo')).toBe(false);
    expect(deleteConfirmMatches('', 'Demo')).toBe(false);
  });
});

describe('저장 뒤 처리', () => {
  const base = { patched: true, previousSlug: 'demo', savedSlug: 'demo', iconFailure: null };

  it('주소가 같으면 새로 고치고 바뀌었으면 새 주소로 옮긴다', () => {
    expect(postSaveOutcome(base).navigation).toEqual({ kind: 'refresh' });
    expect(postSaveOutcome({ ...base, savedSlug: 'next' }).navigation).toEqual({ kind: 'replace', slug: 'next' });
  });

  it('이미지가 성공하면 안내가 없다', () => {
    expect(postSaveOutcome(base)).toMatchObject({ carry: null, show: null });
  });

  it('프로젝트 값이 바뀌었으면 이미지 실패 안내를 다시 만들어진 폼으로 넘긴다', () => {
    const message = '프로젝트는 저장했지만 대표 이미지를 바꾸지 못했습니다. 이미지는 512KB 이하여야 합니다';
    for (const savedSlug of ['demo', 'next']) {
      const outcome = postSaveOutcome({ ...base, savedSlug, iconFailure: '이미지는 512KB 이하여야 합니다' });
      expect(outcome.carry).toBe(message);
      expect(outcome.show).toBeNull();
      expect(outcome.navigation.kind).toBe(savedSlug === 'demo' ? 'refresh' : 'replace');
    }
  });

  it('이미지만 바꾸다 실패하면 폼이 남으므로 바로 보여준다', () => {
    const outcome = postSaveOutcome({ ...base, patched: false, iconFailure: '실패' });
    expect(outcome.show).toBe('프로젝트는 저장했지만 대표 이미지를 바꾸지 못했습니다. 실패');
    expect(outcome.carry).toBeNull();
  });
});

describe('저장 막대', () => {
  const noop = () => {};
  const bar = (props: Partial<Parameters<typeof SaveBar>[0]>) =>
    renderToStaticMarkup(
      createElement(SaveBar, { visible: true, pending: false, error: null, onReset: noop, onSave: noop, ...props })
    );

  it('숨기면 닫힘 상태이고 조작할 수 없다', () => {
    const html = bar({ visible: false });
    expect(html).toContain('data-state="closed"');
    expect(html).toContain('inert');
  });

  it('보이면 안내와 두 버튼을 보여준다', () => {
    const html = bar({});
    expect(html).toContain('data-slot="save-bar"');
    expect(html).toContain('data-state="open"');
    expect(html).not.toContain('inert');
    expect(html).toContain('저장하지 않은 변경사항이 있습니다');
    expect(html).toContain('되돌리기');
    expect(html).toContain('변경사항 저장');
  });

  it('저장 중에는 버튼을 막고, 오류는 막대에 보인다', () => {
    const html = bar({ pending: true, error: '저장하지 못했습니다' });
    expect(html).toContain('저장 중…');
    expect(html).toContain('disabled=""');
    expect(html).toContain('저장하지 못했습니다');
  });
});

describe('기본 정보 화면', () => {
  it('세 패널과 삭제 버튼을 그린다', () => {
    const html = renderToStaticMarkup(
      withRouter(createElement(GeneralSettings, { project, folders: [], todayKey: '2026-12-06' }))
    );
    expect(html).toContain('data-slot="general-settings"');
    for (const title of ['프로젝트', '소속 폴더', '위험 구역']) expect(html).toContain(title);
    expect(html).toContain('/p/');
    expect(html).toContain('프로젝트 삭제');
    expect(html).toContain('data-state="closed"');
  });
});

describe('삭제 확인 대화상자', () => {
  it('닫혀 있으면 아무것도 그리지 않는다', () => {
    const html = renderToStaticMarkup(
      createElement(DeleteProjectDialog, { project: null, onOpenChange: () => {}, onConfirm: () => {} })
    );
    expect(html).not.toContain('role="dialog"');
  });
});
