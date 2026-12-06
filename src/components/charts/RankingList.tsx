import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { formatPercent, formatTokens } from '@/shared/formatters';

/** 토큰 사용량 순위. `items`는 많은 순으로 받는다. */
export function RankingList({
  items,
  emptyText,
  intro = false
}: {
  /** `mark`가 있으면 이름 앞의 색 사각형 대신 그것을 그린다. 막대 색은 `color`를 따른다. */
  items: { name: string; tokens: number; share: number; color?: string; mark?: ReactNode }[];
  emptyText: string;
  intro?: boolean;
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  const max = Math.max(...items.map((item) => item.tokens));

  return (
    <ol className="space-y-3">
      {items.map((item, index) => {
        const color = item.color ?? 'var(--color-primary)';
        // 막대는 1위를 가득 채운 상대 길이다. 값이 있으면 최소 1%는 보인다.
        const width = item.tokens > 0 ? Math.max(1, (item.tokens / max) * 100) : 0;
        return (
          <li key={item.name} data-rank={index + 1}>
            <div className="flex items-center gap-2.5 text-[13px]">
              <span className="w-3.5 shrink-0 tabular-nums text-[#5f6570]">{index + 1}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {item.mark ?? <span className="size-2 shrink-0 rounded-[2px]" style={{ background: color }} />}
                <span className="truncate" title={item.name}>{item.name}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatTokens(item.tokens)}</span>
              <span className="w-12 shrink-0 text-right tabular-nums text-[#5f6570]">{formatPercent(item.share)}</span>
            </div>
            <div className="mt-1.5 ml-6 h-1 overflow-hidden rounded-sm bg-[#14171c]">
              <div
                className={cn('h-full rounded-sm', intro && 'animate-grow-x')}
                style={{ width: `${width}%`, background: color }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
