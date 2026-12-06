import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EDIT_SECTIONS, editSectionHref, menuTransitionType, sectionFromSegment } from '@/components/admin/edit/editSections';
import { ProjectEditNav } from '@/components/admin/edit/ProjectEditNav';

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
