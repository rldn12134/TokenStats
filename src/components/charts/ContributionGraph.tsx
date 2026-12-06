'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { RevealMask } from '@/components/motion/RevealMask';
import { buildContributionGrid, CONTRIBUTION_COLORS, type ContributionCell } from '@/shared/contribution';
import { formatDayTitle, formatTokens } from '@/shared/formatters';
import type { DailyPoint } from '@/shared/types';
import { cn } from '@/lib/utils';

type Mode = '2d' | '3d';

// 2D 배치
const CELL = 12;
const STEP = CELL + 3;
const LEFT = 24;
const TOP = 18;
const WEEKDAY_LABELS = [
  { row: 1, label: '월' },
  { row: 3, label: '수' },
  { row: 5, label: '금' }
];
const MONTH_LABEL_WIDTH = 22;

// 3D 배치: 낮은 각도에서 내려다보는 투영. u는 주 방향, v는 요일 방향이다.
const SIZE = 14;
const PAD = 12;
const MAX_HEIGHT = 70;
const U = { x: 0.92, y: 0.2 };
const V = { x: -0.42, y: 0.36 };

/** `#rrggbb` 색을 비율만큼 어둡게 한다. 3D 옆면에 쓴다. */
function shade(hex: string, factor: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  return `rgb(${channels.map((channel) => Math.round(channel * factor)).join(',')})`;
}

interface Hover {
  mode: Mode;
  date: string;
  tokens: number;
  /** 그래프 상자 기준 좌표(px) */
  x: number;
  y: number;
  /** 가로 위치 비율(0~1). 툴팁이 상자 밖으로 나가지 않게 맞춘다. */
  ratio: number;
}

type CellProps = ReturnType<typeof cellProps>;

function cellProps(
  cell: ContributionCell,
  selected: boolean,
  onSelect: ((date: string) => void) | undefined,
  onHover: (cell: ContributionCell, event: MouseEvent<SVGElement>) => void,
  onLeave: () => void
) {
  const base = {
    'data-date': cell.date,
    'data-level': cell.level,
    'aria-label': `${formatDayTitle(cell.date)} · ${formatTokens(cell.tokens)} 토큰`,
    onMouseEnter: (event: MouseEvent<SVGElement>) => onHover(cell, event),
    onMouseLeave: onLeave
  };
  // 날짜를 고를 수 없으면 버튼으로 알리지 않는다. 칸 안내(hover)는 그대로 둔다.
  if (!onSelect) return { ...base, role: 'img' };
  return {
    ...base,
    role: 'button',
    tabIndex: 0,
    'aria-pressed': selected,
    onClick: () => onSelect(cell.date),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      // Space가 페이지를 스크롤하지 않게 막는다.
      event.preventDefault();
      onSelect(cell.date);
    }
  };
}

interface GraphProps {
  grid: ReturnType<typeof buildContributionGrid>;
  selectedDate: string | null;
  propsFor: (cell: ContributionCell) => CellProps;
  /** 날짜를 고를 수 있을 때만 손가락 커서를 보인다. */
  selectable: boolean;
}

function FlatGraph({ grid, selectedDate, propsFor, selectable }: GraphProps) {
  const weekCount = grid.weeks.length;
  // 마지막 주에서 달이 바뀌어도 라벨이 잘리지 않게 폭을 넓힌다.
  const width = Math.max(
    LEFT + weekCount * STEP - (STEP - CELL),
    ...grid.months.map((month) => LEFT + month.week * STEP + MONTH_LABEL_WIDTH)
  );
  const height = TOP + 7 * STEP - (STEP - CELL);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      // 마지막 줄과 열의 선택·포커스 테두리가 SVG 경계에서 잘리지 않게 한다.
      className="block w-full overflow-visible"
      style={{ minWidth: width }}
      role="group"
      aria-label="일별 토큰 사용량"
    >
      <g fontSize={10} className="fill-[#5f6570]" aria-hidden="true">
        {grid.months.map((month) => (
          <text key={month.week} x={LEFT + month.week * STEP} y={10}>
            {month.label}
          </text>
        ))}
        {WEEKDAY_LABELS.map(({ row, label }) => (
          <text key={label} x={0} y={TOP + row * STEP + CELL - 2}>
            {label}
          </text>
        ))}
      </g>
      {grid.weeks.map((week, w) =>
        week.map((cell, d) => {
          if (cell.future) return null;
          const selected = cell.date === selectedDate;
          return (
            <rect
              key={cell.date}
              {...propsFor(cell)}
              x={LEFT + w * STEP}
              y={TOP + d * STEP}
              width={CELL}
              height={CELL}
              rx={2.5}
              fill={CONTRIBUTION_COLORS[cell.level]}
              stroke={selected ? '#fff' : undefined}
              strokeWidth={selected ? 1.6 : undefined}
              className={cn('outline-none focus-visible:stroke-primary-bright focus-visible:stroke-2', selectable && 'cursor-pointer')}
            />
          );
        })
      )}
    </svg>
  );
}

function SkylineGraph({ grid, selectedDate, propsFor, selectable }: GraphProps) {
  const weekCount = grid.weeks.length;
  const originX = PAD - 7 * SIZE * V.x;
  const originY = PAD + MAX_HEIGHT;
  const width = originX + weekCount * SIZE * U.x + PAD;
  const height = originY + (weekCount * U.y + 7 * V.y) * SIZE + PAD;
  const point = (u: number, v: number, lift: number) =>
    `${(originX + (u * U.x + v * V.x) * SIZE).toFixed(1)},${(originY + (u * U.y + v * V.y) * SIZE - lift).toFixed(1)}`;
  const face = (...points: string[]) => points.join(' ');
  /** 칸 하나의 막대 높이, 바닥 범위, 윗면 꼭짓점. */
  const bar = (cell: ContributionCell, w: number, d: number) => {
    const lift = cell.tokens > 0 ? 3 + Math.pow(cell.tokens / grid.maxTokens, 0.65) * MAX_HEIGHT : 0.8;
    const [left, right, back, front] = [w + 0.1, w + 0.9, d + 0.1, d + 0.9];
    const top = face(point(left, back, lift), point(right, back, lift), point(right, front, lift), point(left, front, lift));
    return { lift, left, right, back, front, top };
  };
  const selectedWeek = grid.weeks.findIndex((week) => week.some((cell) => !cell.future && cell.date === selectedDate));
  const selectedDay = selectedWeek < 0 ? -1 : grid.weeks[selectedWeek].findIndex((cell) => cell.date === selectedDate);
  return (
    <svg
      viewBox={`0 0 ${width.toFixed(0)} ${height.toFixed(0)}`}
      className="block w-full"
      style={{ minWidth: Math.round(width) }}
      role="group"
      aria-label="일별 토큰 사용량"
    >
      {/* 뒤쪽 요일 줄부터 그려야 앞의 막대가 뒤의 막대를 가린다. */}
      {[0, 1, 2, 3, 4, 5, 6].map((d) =>
        grid.weeks.map((week, w) => {
          const cell = week[d];
          if (cell.future) return null;
          const selected = cell.date === selectedDate;
          const { lift, left, right, back, front, top } = bar(cell, w, d);
          const color = CONTRIBUTION_COLORS[cell.level];
          return (
            <g
              key={cell.date}
              {...propsFor(cell)}
              className={cn(
                'outline-none [&:focus-visible>polygon:last-child]:stroke-primary-bright [&:focus-visible>polygon:last-child]:stroke-2',
                selectable && 'cursor-pointer'
              )}
            >
              <polygon
                points={face(point(left, front, lift), point(right, front, lift), point(right, front, 0), point(left, front, 0))}
                fill={shade(color, 0.55)}
              />
              <polygon
                points={face(point(right, back, lift), point(right, front, lift), point(right, front, 0), point(right, back, 0))}
                fill={shade(color, 0.75)}
              />
              <polygon
                points={top}
                fill={color}
                stroke={selected ? '#fff' : undefined}
                strokeWidth={selected ? 1 : undefined}
              />
            </g>
          );
        })
      )}
      {/* 선택 칸의 테두리가 앞쪽 막대에 가려지지 않게 모든 막대 위에 다시 그린다. */}
      {selectedWeek >= 0 && (
        <polygon
          points={bar(grid.weeks[selectedWeek][selectedDay], selectedWeek, selectedDay).top}
          fill="none"
          stroke="#fff"
          strokeWidth={1}
          pointerEvents="none"
          aria-hidden="true"
        />
      )}
    </svg>
  );
}

/** 일별 토큰 사용량 잔디. 날짜를 눌러 선택할 수 있다. */
export function ContributionGraph({
  daily,
  todayKey,
  mode,
  selectedDate,
  onSelectDate,
  intro = false,
  weeks = 53
}: {
  daily: DailyPoint[];
  todayKey: string;
  mode: Mode;
  selectedDate: string | null;
  onSelectDate?: (date: string) => void;
  intro?: boolean;
  weeks?: number;
}) {
  const [hover, setHover] = useState<Hover | null>(null);
  const grid = buildContributionGrid(daily, todayKey, weeks);
  const hideTooltip = () => setHover(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 좁은 화면에서도 최근 날짜(선택된 날)가 먼저 보이도록 처음에 오른쪽 끝으로 스크롤한다.
  // 넘치지 않는 화면에서는 아무 일도 일어나지 않는다.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, []);

  const showTooltip = (cell: ContributionCell, event: MouseEvent<SVGElement>) => {
    const box = event.currentTarget.closest('[data-slot="contribution-graph"]')?.getBoundingClientRect();
    if (!box || box.width <= 0) return;
    const target = event.currentTarget.getBoundingClientRect();
    const x = target.left + target.width / 2 - box.left;
    setHover({
      mode,
      date: cell.date,
      tokens: cell.tokens,
      x,
      y: target.top - box.top,
      ratio: Math.min(1, Math.max(0, x / box.width))
    });
  };

  const Graph = mode === '3d' ? SkylineGraph : FlatGraph;

  return (
    <div data-slot="contribution-graph" className="relative">
      {/* 좁은 화면에서는 가로로 스크롤한다. 스크롤하면 툴팁 위치가 어긋나므로 닫는다. */}
      <div ref={scrollRef} className="overflow-x-auto p-0.5" onScroll={hideTooltip}>
        {/* 좁은 화면에서 SVG가 넘치면 같이 넓어져야 가림막이 그래프 전체를 덮는다. */}
        <div className="relative min-w-min">
          <Graph
            grid={grid}
            selectedDate={selectedDate}
            propsFor={(cell) => cellProps(cell, cell.date === selectedDate, onSelectDate, showTooltip, hideTooltip)}
            selectable={Boolean(onSelectDate)}
          />
          {/* 마지막 줄과 열의 선택 테두리는 SVG 밖으로 조금 나가므로 여백(p-0.5)까지 덮는다. */}
          {/* 지연은 페이지 전환에서 새 화면이 나타나기 시작하는 시점(150ms)에 맞춘다. */}
          {intro && <RevealMask durationMs={900} delayMs={150} className="-inset-0.5" />}
        </div>
      </div>
      {/* 2D/3D를 바꾸면 칸의 mouseleave가 오지 않으므로 이전 모드의 툴팁은 그리지 않는다. */}
      {hover && hover.mode === mode && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 rounded-[10px] border border-line-strong bg-panel-2/95 px-3 py-2 text-xs whitespace-nowrap shadow-xl backdrop-blur"
          style={{ left: hover.x, top: hover.y, transform: `translate(${-hover.ratio * 100}%, calc(-100% - 6px))` }}
        >
          <div className="font-semibold">{formatDayTitle(hover.date)}</div>
          <div className="text-muted-foreground">{formatTokens(hover.tokens)} 토큰</div>
        </div>
      )}
    </div>
  );
}
