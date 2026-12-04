/** 프로젝트 대표 이미지의 최대 크기(512KB). */
export const MAX_ICON_BYTES = 524_288;

/** 받는 대표 이미지 형식. 스크립트를 담을 수 있는 SVG는 받지 않는다. */
export const ICON_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export type IconMime = (typeof ICON_MIME_TYPES)[number];

/** 대표 이미지 주소. 갱신 시각을 버전으로 붙여 캐시를 무효화한다. 이미지가 없으면 null. */
export function projectIconUrl(slug: string, iconUpdatedAt: string | null): string | null {
  if (!iconUpdatedAt) return null;
  return `/api/projects/${encodeURIComponent(slug)}/icon?v=${encodeURIComponent(iconUpdatedAt)}`;
}
