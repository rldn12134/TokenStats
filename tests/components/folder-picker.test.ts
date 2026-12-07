import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FolderPicker, FolderTotal } from '@/components/admin/FolderPicker';
import {
  canMoveFrom,
  chipPresence,
  otherProjects,
  projectFolderCounts,
  relativeDay,
  sectionFolders,
  selectedTotal,
  setMove,
  toggleFolder,
  type FolderPickerValue
} from '@/components/admin/folderPicker';
import type { DiscoveredFolder, FolderProject } from '@/shared/types';

const BLOG: FolderProject = { slug: 'blog', name: 'blog' };
const SHOP: FolderProject = { slug: 'shop', name: 'shop' };

function folder(key: string, overrides: Partial<DiscoveredFolder> = {}): DiscoveredFolder {
  return {
    key,
    label: key,
    allTimeTokens: 1000,
    last30Tokens: 100,
    lastActiveDate: '2026-12-01',
    projects: [],
    ...overrides
  };
}

const empty: FolderPickerValue = { selected: [], moveFrom: [] };

describe('sectionFolders', () => {
  const folders = [
    folder('free-old', { lastActiveDate: '2026-11-01' }),
    folder('free-new', { lastActiveDate: '2026-12-05' }),
    folder('free-none', { lastActiveDate: null, allTimeTokens: 99999 }),
    folder('free-big', { lastActiveDate: '2026-11-01', allTimeTokens: 5000 }),
    folder('free-a', { lastActiveDate: '2026-11-01' }),
    folder('mine', { projects: [{ slug: 'edit', name: 'edit' }, BLOG] }),
    folder('theirs', { projects: [BLOG] })
  ];

  it('연결되지 않은 폴더와 수정 중인 프로젝트의 폴더를 위쪽 구역에 둔다', () => {
    const { own, linked } = sectionFolders(folders, '', 'edit');
    expect(own.map((f) => f.key)).toContain('mine');
    expect(own.map((f) => f.key)).not.toContain('theirs');
    expect(linked.map((f) => f.key)).toEqual(['theirs']);
  });

  it('새 프로젝트(editingSlug null)에서는 연결된 폴더가 모두 아래 구역이다', () => {
    const { own, linked } = sectionFolders(folders, '', null);
    expect(own.map((f) => f.key)).not.toContain('mine');
    expect(linked.map((f) => f.key).sort()).toEqual(['mine', 'theirs']);
  });

  it('최근 활동 → 전체 토큰 → 키 순으로 정렬하고 활동 없음은 맨 뒤', () => {
    const { own } = sectionFolders(folders, '', 'edit');
    expect(own.map((f) => f.key)).toEqual(['free-new', 'mine', 'free-big', 'free-a', 'free-old', 'free-none']);
  });

  it('라벨과 키를 대소문자 무시로 부분 일치 검색한다', () => {
    const list = [folder('my-app', { label: 'My App' }), folder('other', { label: 'Other' })];
    expect(sectionFolders(list, 'MY a', null).own.map((f) => f.key)).toEqual(['my-app']);
    expect(sectionFolders(list, 'APP', null).own.map((f) => f.key)).toEqual(['my-app']);
    expect(sectionFolders(list, 'oth', null).own.map((f) => f.key)).toEqual(['other']);
    expect(sectionFolders(list, 'zzz', null)).toEqual({ own: [], linked: [] });
  });
});

describe('otherProjects / projectFolderCounts', () => {
  it('수정 중인 프로젝트를 뺀 연결 프로젝트를 돌려준다', () => {
    const f = folder('x', { projects: [BLOG, SHOP] });
    expect(otherProjects(f, 'blog')).toEqual([SHOP]);
    expect(otherProjects(f, null)).toEqual([BLOG, SHOP]);
  });

  it('프로젝트별 폴더 수를 센다', () => {
    const counts = projectFolderCounts([
      folder('a', { projects: [BLOG] }),
      folder('b', { projects: [BLOG, SHOP] }),
      folder('c')
    ]);
    expect(counts).toEqual({ blog: 2, shop: 1 });
  });
});

describe('canMoveFrom', () => {
  it('프로젝트의 유일한 폴더는 옮길 수 없다', () => {
    expect(canMoveFrom(empty, 'legacy', 'blog', { blog: 1 })).toBe(false);
  });

  it('폴더가 둘이면 하나는 옮길 수 있고, 하나를 이미 옮기면 나머지는 옮길 수 없다', () => {
    const counts = { blog: 2 };
    expect(canMoveFrom(empty, 'a', 'blog', counts)).toBe(true);
    const moved = setMove(empty, 'a', 'blog', true);
    expect(canMoveFrom(moved, 'b', 'blog', counts)).toBe(false);
    expect(canMoveFrom(moved, 'a', 'blog', counts)).toBe(true);
  });
});

describe('toggleFolder / setMove / selectedTotal', () => {
  it('폴더를 빼면 그 폴더의 옮기기도 지운다', () => {
    const value: FolderPickerValue = {
      selected: ['a', 'b'],
      moveFrom: [
        { folder: 'a', from: 'blog' },
        { folder: 'b', from: 'shop' }
      ]
    };
    expect(toggleFolder(value, 'a')).toEqual({ selected: ['b'], moveFrom: [{ folder: 'b', from: 'shop' }] });
    expect(toggleFolder(empty, 'a')).toEqual({ selected: ['a'], moveFrom: [] });
  });

  it('setMove는 같은 폴더·프로젝트 쌍을 중복 없이 넣고 뺀다', () => {
    const on = setMove(setMove(empty, 'a', 'blog', true), 'a', 'blog', true);
    expect(on.moveFrom).toEqual([{ folder: 'a', from: 'blog' }]);
    expect(setMove(on, 'a', 'blog', false).moveFrom).toEqual([]);
  });

  it('선택한 폴더의 전체 토큰 합계를 구한다', () => {
    const list = [folder('a', { allTimeTokens: 10 }), folder('b', { allTimeTokens: 20 }), folder('c', { allTimeTokens: 40 })];
    expect(selectedTotal(list, ['a', 'c'])).toBe(50);
    expect(selectedTotal(list, [])).toBe(0);
  });
});

describe('relativeDay', () => {
  const today = '2026-12-06';
  const ago = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

  it('경계값', () => {
    expect(relativeDay(ago(0), today)).toBe('오늘');
    expect(relativeDay(ago(1), today)).toBe('어제');
    expect(relativeDay(ago(2), today)).toBe('2일 전');
    expect(relativeDay(ago(29), today)).toBe('29일 전');
    expect(relativeDay(ago(30), today)).toBe('1개월 전');
    expect(relativeDay(ago(364), today)).toBe('12개월 전');
    expect(relativeDay(ago(365), today)).toBe('1년 전');
    expect(relativeDay(ago(800), today)).toBe('2년 전');
    expect(relativeDay(null, today)).toBe('활동 없음');
  });
});

describe('chipPresence', () => {
  it('동작 줄이기에서는 빠진 칩을 바로 지운다', () => {
    expect(chipPresence(['a', 'b'], ['a'], [], true)).toEqual(['a']);
    expect(chipPresence(['a', 'b'], ['a'], [], false)).toEqual(['a', 'b']);
  });

  it('나가는 애니메이션이 끝난 칩은 지우고 새 칩은 뒤에 붙인다', () => {
    expect(chipPresence(['a', 'b'], ['a'], ['b'], false)).toEqual(['a']);
    expect(chipPresence(['a', 'b'], ['a', 'c'], [], false)).toEqual(['a', 'b', 'c']);
    expect(chipPresence(['a', 'b'], ['a', 'b'], ['b'], false)).toEqual(['a', 'b']);
  });
});

describe('FolderPicker 마크업', () => {
  const folders = [
    folder('my-app'),
    folder('blog-notes', { label: 'Blog Notes' }),
    folder('legacy', { allTimeTokens: 1_200_000, projects: [BLOG] })
  ];
  const render = (props: Partial<Parameters<typeof FolderPicker>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(FolderPicker, {
        folders,
        value: { selected: ['legacy'], moveFrom: [] },
        onChange: () => {},
        editingSlug: null,
        todayKey: '2026-12-06',
        ...props
      })
    );

  it('다른 프로젝트에 연결된 선택 폴더에 옮기기 선택지를 보여준다', () => {
    const html = render();
    expect(html).toContain('다른 프로젝트에 연결됨');
    expect(html).toMatch(/role="checkbox"[^>]*aria-checked="true"/);
    expect(html).toContain('blog의 유일한 폴더라 옮길 수 없습니다');
    const moveButton = html.match(/<button[^>]*>blog에서 옮기기<\/button>/)?.[0] ?? '';
    expect(moveButton).not.toBe('');
    expect(moveButton).toMatch(/\sdisabled(=""|\s|>)/);
    expect(html).toContain('aria-label="blog 처리"');
  });

  it('선택하지 않은 행의 옮기기 영역은 접혀 있고 inert다', () => {
    const html = render({ value: empty });
    expect(html).toContain('grid-rows-[0fr]');
    expect(html).toContain('inert');
    expect(html).not.toContain('grid-rows-[1fr]');
  });

  it('선택한 폴더가 칩으로 나온다', () => {
    const html = render();
    expect(html).toContain('aria-label="legacy 빼기"');
  });

  it('라벨과 키가 다르면 키를 덧붙이고 상대 시간을 보여준다', () => {
    const html = render({ value: empty });
    expect(html).toContain('Blog Notes');
    expect(html).toContain('blog-notes');
    expect(html).toContain('5일 전');
  });

  it('폴더가 하나도 없으면 안내한다', () => {
    const html = render({ folders: [], value: empty });
    expect(html).toContain('아직 동기화된 폴더가 없습니다');
    expect(html).toContain('위의 ‘지금 동기화’');
  });

  it('emptyHint를 주면 기본 안내 대신 그것을 보여준다', () => {
    const html = render({ folders: [], value: empty, emptyHint: createElement('p', null, '직접 만든 안내') });
    expect(html).toContain('직접 만든 안내');
    expect(html).not.toContain('위의 ‘지금 동기화’');
  });

  it('합계를 보여준다', () => {
    expect(renderToStaticMarkup(createElement(FolderTotal, { tokens: 2_000_000 }))).toMatch(/합계.*2(\.0)?M.*토큰/);
  });
});
