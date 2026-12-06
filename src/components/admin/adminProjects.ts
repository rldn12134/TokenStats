import type { AdminProjectCardData } from '@/shared/types';

/** 이름, 슬러그, 폴더 라벨에서 대소문자 구분 없이 찾는다. 빈 검색어면 원본 그대로다. */
export function filterAdminCards(projects: AdminProjectCardData[], query: string): AdminProjectCardData[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return projects;
  return projects.filter(
    (project) =>
      project.name.toLowerCase().includes(needle) ||
      project.slug.toLowerCase().includes(needle) ||
      project.folderLabels.some((label) => label.toLowerCase().includes(needle))
  );
}

/** 목록 화면의 상태. 프로젝트가 하나도 없으면 검색어와 상관없이 `empty`, 검색 결과만 비면 `noMatch`다. */
export function adminListState(total: number, visible: number): 'empty' | 'noMatch' | 'list' {
  if (total === 0) return 'empty';
  return visible === 0 ? 'noMatch' : 'list';
}
