import type { AdminProjectInfo } from '@/server/projects/repository';

export type { AdminProjectInfo };
export type AdminProject = AdminProjectInfo;

/** 관리자 화면의 탭. URL `?tab=`에 남긴다. */
export const ADMIN_TABS = ['projects', 'edit', 'banner'] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

/** URL 값에서 탭을 읽는다. 모르는 값이면 프로젝트 탭이다. */
export function parseAdminTab(value: unknown): AdminTab {
  return typeof value === 'string' && (ADMIN_TABS as readonly string[]).includes(value) ? (value as AdminTab) : 'projects';
}

/** 이름, 슬러그, 폴더 라벨에서 대소문자 구분 없이 찾는다. 빈 검색어면 전체다. */
export function filterAdminProjects(projects: AdminProject[], query: string): AdminProject[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return projects;
  return projects.filter(
    (project) =>
      project.name.toLowerCase().includes(needle) ||
      project.slug.toLowerCase().includes(needle) ||
      project.folders.some((folder) => folder.label.toLowerCase().includes(needle))
  );
}
