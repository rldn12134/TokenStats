import { cn } from '@/lib/utils';
import { buildContributionGrid, CONTRIBUTION_COLORS } from '@/shared/contribution';
import type { DailyPoint } from '@/shared/types';

const CELL = 8;
const GAP = 2;

/** 홈 카드에 붙는 작은 잔디. 서버 컴포넌트에서도 쓸 수 있다. */
export function MiniHeatmap({
  daily,
  todayKey,
  weeks = 16,
  intro = false
}: {
  daily: DailyPoint[];
  todayKey: string;
  weeks?: number;
  intro?: boolean;
}) {
  const grid = buildContributionGrid(daily, todayKey, weeks);
  return (
    <div
      role="img"
      aria-label={`최근 ${weeks}주 활동`}
      data-slot="mini-heatmap"
      className="grid w-max grid-flow-col"
      style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, gridAutoColumns: CELL, gap: GAP }}
    >
      {grid.weeks.map((week, w) =>
        week.map((cell) => (
          <span
            key={cell.date}
            data-level={cell.level}
            className={cn('rounded-[2px]', intro && 'animate-cell-in')}
            style={{
              background: cell.future ? 'transparent' : CONTRIBUTION_COLORS[cell.level],
              animationDelay: intro ? `${w * 18}ms` : undefined
            }}
          />
        ))
      )}
    </div>
  );
}
