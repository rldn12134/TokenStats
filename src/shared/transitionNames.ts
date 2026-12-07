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

/**
 * 아이콘·이름이 이어지는 이동(카드 ↔ 상세·수정 머리글)에 붙이는 전환 타입.
 * 이 이동에서는 새 화면이 미끄러지지 않고 페이드만 해서, 제자리로 이어지는 아이콘·이름과 주변 내용이 따로 움직이지 않는다.
 */
export const PROJECT_MORPH_TRANSITION = 'project-morph';
