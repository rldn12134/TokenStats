export type EditSectionKey = 'general' | 'visibility' | 'banner';

/** 프로젝트 수정 메뉴 항목. `segment`는 `/admin/p/<slug>/` 다음 경로 조각이고 null이면 기본 정보다. */
export const EDIT_SECTIONS: readonly { key: EditSectionKey; label: string; segment: string | null }[] = [
  { key: 'general', label: '기본 정보', segment: null },
  { key: 'visibility', label: '공개 설정', segment: 'visibility' },
  { key: 'banner', label: '배너', segment: 'banner' }
];

export function editSectionHref(slug: string, key: EditSectionKey): string {
  const segment = EDIT_SECTIONS.find((section) => section.key === key)?.segment;
  const base = `/admin/p/${encodeURIComponent(slug)}`;
  return segment ? `${base}/${segment}` : base;
}

export function sectionFromSegment(segment: string | null): EditSectionKey {
  return EDIT_SECTIONS.find((section) => section.segment === segment)?.key ?? 'general';
}

/** 메뉴에서 아래 항목으로 가면 'admin-menu-down', 위로 가면 'admin-menu-up'. 같은 항목이면 null. */
export function menuTransitionType(from: EditSectionKey, to: EditSectionKey): 'admin-menu-down' | 'admin-menu-up' | null {
  const fromIndex = EDIT_SECTIONS.findIndex((section) => section.key === from);
  const toIndex = EDIT_SECTIONS.findIndex((section) => section.key === to);
  if (toIndex === fromIndex) return null;
  return toIndex > fromIndex ? 'admin-menu-down' : 'admin-menu-up';
}
