import { RevealMask } from '@/components/motion/RevealMask';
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
    <div className="relative w-max">
      <div
        role="img"
        aria-label={`최근 ${weeks}주 활동`}
        data-slot="mini-heatmap"
        className="grid w-max grid-flow-col"
        style={{ gridTemplateRows: `repeat(7, ${CELL}px)`, gridAutoColumns: CELL, gap: GAP }}
      >
        {grid.weeks.map((week) =>
          week.map((cell) => (
            <span
              key={cell.date}
              data-level={cell.level}
              className="rounded-[2px]"
              style={{ background: cell.future ? 'transparent' : CONTRIBUTION_COLORS[cell.level] }}
            />
          ))
        )}
      </div>
      {intro && <RevealMask durationMs={520} />}
    </div>
  );
}
