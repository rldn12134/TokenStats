'use client';

import { useState, type MouseEvent } from 'react';
import { ModelMark } from '@/components/ModelMark';
import { RevealMask } from '@/components/motion/RevealMask';
import { cn } from '@/lib/utils';
import { buildStackLayers, stackMax } from '@/shared/chartMath';
import { formatDayTitle, formatTokens } from '@/shared/formatters';
import type { ModelTrend } from '@/shared/types';

const WIDTH = 1000;
const PAD_TOP = 8;
/** 가장 높은 값 위에 남기는 여백 비율 */
const HEADROOM = 1.1;
const Y_TICKS = 4;
const X_LABELS = 5;
/** 툴팁 너비. 좁은 화면에서도 그래프 밖으로 나가지 않게 위치를 제한하는 데 쓴다. */
const TOOLTIP_WIDTH = '13.5rem';

/** 처음과 끝을 포함해 고르게 고른 점의 번호. 점이 적으면 그만큼만 돌려준다. */
function labelIndexes(count: number): number[] {
  return [...new Set(Array.from({ length: X_LABELS }, (_, i) => Math.round((i / (X_LABELS - 1)) * (count - 1))))];
}

/** 모델별 일별 토큰을 쌓은 영역 차트. 마우스를 올린 날의 값을 보여준다. */
export function ModelStackChart({
  trend,
  intro = false,
  height = 240
}: {
  trend: ModelTrend;
  intro?: boolean;
  height?: number;
}) {
  const [hover, setHover] = useState<{ trend: ModelTrend; index: number } | null>(null);
  const layers = buildStackLayers(trend);
  const peak = stackMax(layers);
  if (peak <= 0) return <p className="text-sm text-muted-foreground">이 기간의 모델 데이터가 없습니다.</p>;

  const count = trend.points.length;
  const xRatio = (index: number) => (count > 1 ? index / (count - 1) : 0.5);
  const y = (value: number) => height - (value / (peak * HEADROOM)) * (height - PAD_TOP);
  const point = (x: number, value: number) => `${Number((x * WIDTH).toFixed(1))},${Number(y(value).toFixed(1))}`;
  /** 한 층의 위 또는 아래 경계. 점이 하나뿐이면 폭 전체에 수평선을 긋는다. */
  const edge = (values: number[]) =>
    count > 1 ? values.map((value, index) => point(xRatio(index), value)) : [point(0, values[0]), point(1, values[0])];

  const ticks = Array.from({ length: Y_TICKS }, (_, i) => (peak * i) / (Y_TICKS - 1));
  // 기간이 바뀌면 이전 데이터의 위치는 버린다.
  const active = hover && hover.trend === trend ? hover.index : null;

  const xLabels = labelIndexes(count);

  const moveHover = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    setHover({ trend, index: Math.round(ratio * (count - 1)) });
  };

  const renderTooltip = (index: number) => {
    const { date, values } = trend.points[index];
    const percent = xRatio(index) * 100;
    // 안내선을 가리지 않도록 왼쪽 절반에서는 오른쪽에, 오른쪽 절반에서는 왼쪽에 둔다.
    const side = percent < 50 ? 'left' : 'right';
    const offset = percent < 50 ? percent : 100 - percent;
    return (
      <>
        <div className="pointer-events-none absolute inset-y-0 border-l border-dashed border-foreground/40" style={{ left: `${percent}%` }} />
        <div
          role="tooltip"
          className="pointer-events-none absolute top-1.5 z-10 rounded-[10px] border border-line-strong bg-panel-2/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur"
          style={{ width: TOOLTIP_WIDTH, [side]: `min(calc(${offset}% + 12px), calc(100% - ${TOOLTIP_WIDTH}))` }}
        >
          <div className="mb-1.5 font-semibold">{formatDayTitle(date)}</div>
          {layers.map((layer, i) => (
            <div key={layer.model} className="flex items-center justify-between gap-4 py-px text-muted-foreground">
              <span className="flex min-w-0 items-center gap-1.5">
                <ModelMark name={layer.model} />
                <span className="truncate">{layer.model}</span>
              </span>
              <span className="font-semibold tabular-nums text-foreground">{formatTokens(values[i] ?? 0)}</span>
            </div>
          ))}
          <div className="mt-1.5 flex justify-between gap-4 border-t border-line-strong pt-1.5">
            <span>합계</span>
            <span className="font-semibold tabular-nums">{formatTokens(values.reduce((sum, value) => sum + value, 0))}</span>
          </div>
        </div>
      </>
    );
  };

  return (
    <div data-slot="model-stack-chart">
      {/* SVG는 가로로 늘어나므로 글자가 찌그러지지 않게 축 라벨은 HTML로 둔다. */}
      <div className="flex gap-2 text-[10px] text-faint tabular-nums">
        <div className="relative w-11 shrink-0" style={{ height }} aria-hidden="true">
          {ticks.map((tick, i) => (
            <span key={i} data-tick="y" className="absolute right-0 -translate-y-1/2" style={{ top: y(tick) }}>
              {formatTokens(tick)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height }} onMouseMove={moveHover} onMouseLeave={() => setHover(null)}>
            <svg
              viewBox={`0 0 ${WIDTH} ${height}`}
              preserveAspectRatio="none"
              width="100%"
              height={height}
              className="block overflow-visible"
              role="img"
              aria-label="모델별 일별 토큰 사용량"
            >
              {ticks.map((tick, i) => (
                <line
                  key={i}
                  x1={0}
                  x2={WIDTH}
                  y1={y(tick)}
                  y2={y(tick)}
                  style={{ stroke: i === 0 ? 'var(--color-line-strong)' : 'var(--color-border)' }}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            <svg
              viewBox={`0 0 ${WIDTH} ${height}`}
              preserveAspectRatio="none"
              width="100%"
              height={height}
              className="absolute inset-0 block"
              aria-hidden="true"
            >
              {layers.map((layer) => {
                const top = edge(layer.points.map((p) => p.y1));
                const bottom = edge(layer.points.map((p) => p.y0)).reverse();
                return (
                  <g key={layer.model}>
                    <path data-model={layer.model} d={`M${[...top, ...bottom].join('L')}Z`} style={{ fill: layer.color }} fillOpacity={0.85} />
                    <path
                      d={`M${top.join('L')}`}
                      fill="none"
                      style={{ stroke: layer.color }}
                      strokeWidth={1.5}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                );
              })}
            </svg>
            {/* 맨 아래 선은 그래프 상자 밖으로 1px쯤 나가므로 그만큼 더 덮는다. */}
            {/* 새 화면이 나타나는 150ms 뒤에 시작해, 진입 구간(INTRO_MS)이 끝나기 전에 다 걷힌다. */}
            {intro && <RevealMask durationMs={1000} delayMs={150} className="-bottom-px" />}
            {active !== null && renderTooltip(active)}
          </div>
          <div className="relative mt-1.5 h-4">
            {xLabels.map((index, position) => {
              const ratio = xRatio(index);
              return (
                <span
                  key={index}
                  data-tick="x"
                  // 휴대전화 폭에는 날짜 5개가 다 들어가지 않아 두 번째와 네 번째를 숨긴다.
                  className={cn('absolute whitespace-nowrap', xLabels.length === X_LABELS && position % 2 === 1 && 'hidden sm:block')}
                  // 양 끝 라벨이 그래프 밖으로 나가지 않게 위치에 비례해 당긴다.
                  style={{ left: `${ratio * 100}%`, transform: `translateX(${-ratio * 100}%)` }}
                >
                  {trend.points[index].date.replaceAll('-', '.')}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {layers.map((layer) => (
          <li key={layer.model} className="flex min-w-0 items-center gap-1.5">
            <ModelMark name={layer.model} />
            <span className="truncate">{layer.model}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
