import { formatCost, formatTokens, type CurrencyCode } from '@/shared/formatters';
import type { DailyPoint } from '@/shared/types';

export function TrendChart({
  points,
  currency,
  accent = '#39d353'
}: {
  points: DailyPoint[];
  currency: CurrencyCode;
  accent?: string;
}) {
  const peak = Math.max(0, ...points.map((p) => p.tokens));
  const max = Math.max(1, peak);
  const height = 140;
  const barGap = points.length > 120 ? 0 : 2;
  const barWidth = Math.max(1, Math.floor(720 / Math.max(1, points.length)) - barGap);
  const width = points.length * (barWidth + barGap);
  if (!points.length) return <p className="text-sm text-dim">아직 일별 데이터가 없습니다.</p>;
  return (
    <div>
      <div className="overflow-x-auto">
        <svg width={width} height={height} role="img" aria-label="일별 토큰 추이">
          {points.map((point, i) => {
            const h = point.tokens > 0 ? Math.max(2, Math.round((point.tokens / max) * (height - 4))) : 0;
            return (
              <g key={point.date}>
                <rect x={i * (barWidth + barGap)} y={0} width={barWidth} height={height} fill="transparent">
                  <title>{`${point.date}: ${formatTokens(point.tokens, 'full')} 토큰 · ${formatCost(point.costUsd, currency)}`}</title>
                </rect>
                <rect
                  x={i * (barWidth + barGap)}
                  y={height - h}
                  width={barWidth}
                  height={h}
                  rx={1}
                  fill={accent}
                  pointerEvents="none"
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-1 flex justify-between text-xs text-dim">
        <span>{points[0].date}</span>
        <span>최고 {formatTokens(peak)}</span>
        <span>{points.at(-1)!.date}</span>
      </div>
    </div>
  );
}
