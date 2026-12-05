/** 서버가 그린 실제 배너를 미리보기로 받아올 상대 주소. `preview` 값으로 캐시를 피한다. */
export function bannerPreviewPath(slug: string, query: string, stamp: number): string {
  return `/embed/${encodeURIComponent(slug)}.svg?${query ? `${query}&` : ''}preview=${stamp}`;
}
