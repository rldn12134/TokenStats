import type { DailyPoint } from './types';

const DAY_MS = 86_400_000;

export interface HeatmapCell {
  date: string;
  tokens: number;
  costUsd: number;
  level: 0 | 1 | 2 | 3 | 4;
  /** `todayKey` 이후의 날. 빈 칸으로 표시한다. */
  future: boolean;
}

export interface HeatmapGrid {
  /** 주 단위 열(7칸, 일요일부터) */
  weeks: HeatmapCell[][];
  maxTokens: number;
  totalTokens: number;
  activeDays: number;
  /** 월 라벨 위치: 주 인덱스 -> 라벨 */
  months: { week: number; label: string }[];
}

const MONTHS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

export function shiftDateKey(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function levelFor(tokens: number, max: number): HeatmapCell['level'] {
  if (tokens <= 0 || max <= 0) return 0;
  const ratio = tokens / max;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

export function buildHeatmapGrid(daily: DailyPoint[], todayKey: string, weekCount: number): HeatmapGrid {
  const byDate = new Map(daily.map((point) => [point.date, point]));
  const todayDow = new Date(`${todayKey}T00:00:00Z`).getUTCDay();
  const start = shiftDateKey(todayKey, -((weekCount - 1) * 7 + todayDow));
  const cells: HeatmapCell[] = [];
  let maxTokens = 0;
  for (let i = 0; i < weekCount * 7; i += 1) {
    const date = shiftDateKey(start, i);
    const point = byDate.get(date);
    const tokens = point?.tokens ?? 0;
    if (date <= todayKey) maxTokens = Math.max(maxTokens, tokens);
    cells.push({ date, tokens, costUsd: point?.costUsd ?? 0, level: 0, future: date > todayKey });
  }
  let totalTokens = 0;
  let activeDays = 0;
  for (const cell of cells) {
    if (cell.future) continue;
    cell.level = levelFor(cell.tokens, maxTokens);
    totalTokens += cell.tokens;
    if (cell.tokens > 0) activeDays += 1;
  }
  const weeks: HeatmapCell[][] = [];
  for (let w = 0; w < weekCount; w += 1) weeks.push(cells.slice(w * 7, w * 7 + 7));
  const months: HeatmapGrid['months'] = [];
  let lastMonth = -1;
  weeks.forEach((week, index) => {
    const month = Number(week[0].date.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      if (index > 0 || Number(week[0].date.slice(8, 10)) <= 7) months.push({ week: index, label: MONTHS[month] });
      lastMonth = month;
    }
  });
  return { weeks, maxTokens, totalTokens, activeDays, months };
}
