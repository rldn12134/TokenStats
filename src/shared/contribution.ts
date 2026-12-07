import { buildHeatmapGrid, shiftDateKey, type HeatmapGrid } from './heatmap';
import type { DailyPoint } from './types';

/** 잔디 단계. 0은 사용 없음. */
export const CONTRIBUTION_LEVELS = [0, 1, 2, 3, 4, 5] as const;

/** 단계 색. 테마마다 값이 다른 CSS 변수(globals.css의 --contrib-N)라서 style로 넣는다. */
export function contributionColor(level: number): string {
  return `var(--contrib-${level})`;
}

/** 3D 막대 옆면처럼 단계 색을 비율(%)만큼만 남기고 어둡게 한 색. */
export function contributionSideColor(level: number, percent: number): string {
  return `color-mix(in srgb, var(--contrib-${level}) ${percent}%, black)`;
}

export function contributionLevel(tokens: number, max: number): 0 | 1 | 2 | 3 | 4 | 5 {
  if (tokens <= 0 || max <= 0) return 0;
  const ratio = tokens / max;
  if (ratio > 0.8) return 5;
  if (ratio > 0.6) return 4;
  if (ratio > 0.4) return 3;
  if (ratio > 0.2) return 2;
  return 1;
}

export interface ContributionCell {
  date: string;
  tokens: number;
  level: ReturnType<typeof contributionLevel>;
  future: boolean;
}

/** 잔디의 주·월 배치는 `buildHeatmapGrid`를 따르고, 단계만 6단계로 다시 계산한다. */
export function buildContributionGrid(
  daily: DailyPoint[],
  todayKey: string,
  weekCount: number
): { weeks: ContributionCell[][]; maxTokens: number; months: HeatmapGrid['months'] } {
  const { weeks, maxTokens, months } = buildHeatmapGrid(daily, todayKey, weekCount);
  return {
    weeks: weeks.map((week) =>
      week.map(({ date, tokens, future }) => ({
        date,
        tokens,
        future,
        level: future ? 0 : contributionLevel(tokens, maxTokens)
      }))
    ),
    maxTokens,
    months
  };
}

/** 오늘을 포함한 최근 365일 중 토큰을 사용한 날의 수. */
export function activeDayCount(daily: DailyPoint[], todayKey: string): number {
  const from = shiftDateKey(todayKey, -364);
  return daily.filter((point) => point.date >= from && point.date <= todayKey && point.tokens > 0).length;
}

export function latestActiveDate(daily: DailyPoint[]): string | null {
  let latest: string | null = null;
  for (const point of daily) {
    if (point.tokens > 0 && (latest === null || point.date > latest)) latest = point.date;
  }
  return latest;
}
