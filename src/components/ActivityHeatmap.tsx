import { formatTokens } from '@/shared/formatters';
import { buildHeatmapGrid } from '@/shared/heatmap';
import type { DailyPoint } from '@/shared/types';

const OPACITY = [0, 0.3, 0.5, 0.75, 1];
const CELL = 11;
const GAP = 3;
const EMPTY = '#2d333b';

export function ActivityHeatmap({
  daily,
  todayKey,
  weeks = 53,
  accent = '#39d353'
}: {
  daily: DailyPoint[];
  todayKey: string;
  weeks?: number;
  accent?: string;
}) {
  const grid = buildHeatmapGrid(daily, todayKey, weeks);
  const step = CELL + GAP;
  const width = weeks * step;
  const height = 16 + 7 * step;
  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[640px]"
        role="img"
        aria-label="일별 활동"
        data-testid="activity-heatmap"
      >
        {grid.months.map((month) => (
          <text key={`${month.week}-${month.label}`} x={month.week * step} y={10} fontSize={10} fill="#8b949e">
            {month.label}
          </text>
        ))}
        {grid.weeks.map((week, w) =>
          week.map((day, d) =>
            day.future ? null : (
              <rect
                key={day.date}
                x={w * step}
                y={16 + d * step}
                width={CELL}
                height={CELL}
                rx={2}
                fill={day.level === 0 ? EMPTY : accent}
                fillOpacity={day.level === 0 ? 1 : OPACITY[day.level]}
              >
                <title>{`${day.date}: ${formatTokens(day.tokens, 'full')} 토큰`}</title>
              </rect>
            )
          )
        )}
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs text-dim">
        <span>
          활동 {grid.activeDays}일 · {formatTokens(grid.totalTokens)} 토큰
        </span>
        <span className="flex items-center gap-1">
          적음
          {OPACITY.map((opacity, level) => (
            <span
              key={level}
              className="inline-block h-[10px] w-[10px] rounded-sm"
              style={{ background: level === 0 ? EMPTY : accent, opacity: level === 0 ? 1 : opacity }}
            />
          ))}
          많음
        </span>
      </div>
    </div>
  );
}
