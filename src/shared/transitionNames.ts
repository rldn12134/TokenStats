/** 슬러그를 CSS 식별자로 안전한 문자열로 바꾼다. */
function toIdentPart(slug: string): string {
  return slug.replace(/[^A-Za-z0-9_-]/g, '_');
}

/** 홈 카드와 상세 머리말의 대표 이미지를 이어 주는 view-transition 이름. 한 화면에 한 번만 써야 한다. */
export function projectIconTransitionName(slug: string): string {
  return `project-icon-${toIdentPart(slug)}`;
}

/** 홈 카드와 상세 머리말의 프로젝트 이름을 이어 주는 view-transition 이름. 한 화면에 한 번만 써야 한다. */
export function projectNameTransitionName(slug: string): string {
  return `project-name-${toIdentPart(slug)}`;
}
