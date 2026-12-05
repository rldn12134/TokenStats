import type { ProjectCardData, ProjectSummary } from './types';

/**
 * 요약에서 홈 카드가 그리는 값만 골라 담는다. 클라이언트 컴포넌트에 넘긴 값은 응답에 그대로 실리므로
 * 필드를 펼쳐 복사하지 않고 하나씩 고른다.
 */
export function toProjectCardData(summary: ProjectSummary): ProjectCardData {
  return {
    slug: summary.slug,
    name: summary.name,
    iconUpdatedAt: summary.iconUpdatedAt,
    tokens: summary.tokens,
    costUsd: summary.costUsd,
    topModel: summary.models[0]?.model ?? null,
    daily: summary.daily.map(({ date, tokens }) => ({ date, tokens }))
  };
}
