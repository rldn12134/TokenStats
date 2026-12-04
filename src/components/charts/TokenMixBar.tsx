import { cn } from '@/lib/utils';
import { formatPercent, formatTokens } from '@/shared/formatters';
import { TOKEN_KIND_COLORS } from '@/shared/modelColors';
import type { TokenComponents } from '@/shared/types';

function LegendItem({ label, color, tokens, share }: { label: string; color: string; tokens: number; share?: number }) {
  return (
    <div className="px-3.5 py-0.5" style={{ boxShadow: `inset 2px 0 0 ${color}` }}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-[17px] font-bold tabular-nums">{formatTokens(tokens)}</dd>
      {share !== undefined && <dd className="text-xs tabular-nums text-[#5f6570]">{formatPercent(share)}</dd>}
    </div>
  );
}

/** 토큰 종류별 구성. 추론 토큰은 두 번 세지 않도록 막대와 비율에서 빼고 값만 보여준다. */
export function TokenMixBar({ components, intro = false }: { components: TokenComponents; intro?: boolean }) {
  const kinds = [
    { kind: 'input', label: '입력', tokens: components.inputTokens },
    { kind: 'output', label: '출력', tokens: components.outputTokens },
    { kind: 'cacheRead', label: '캐시 읽기', tokens: components.cacheReadTokens },
    { kind: 'cacheWrite', label: '캐시 쓰기', tokens: components.cacheWriteTokens }
  ] as const;
  const total = kinds.reduce((sum, row) => sum + row.tokens, 0);
  if (total <= 0) return <p className="text-sm text-muted-foreground">이 기간의 세션 데이터가 없습니다.</p>;

  return (
    <div>
      <div className={cn('flex h-2.5 gap-0.5 overflow-hidden rounded-[5px]', intro && 'animate-grow-x')}>
        {kinds.map((row) => (
          <div
            key={row.kind}
            data-kind={row.kind}
            title={row.label}
            style={{
              flex: `${row.tokens} 1 0`,
              // 아주 작은 값도 보이게 하고, 0인 칸은 간격까지 없앤다.
              minWidth: 3,
              display: row.tokens > 0 ? undefined : 'none',
              background: TOKEN_KIND_COLORS[row.kind]
            }}
          />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-y-3 sm:grid-cols-5">
        {kinds.map((row) => (
          <LegendItem
            key={row.kind}
            label={row.label}
            color={TOKEN_KIND_COLORS[row.kind]}
            tokens={row.tokens}
            share={row.tokens / total}
          />
        ))}
        <LegendItem label="추론" color={TOKEN_KIND_COLORS.reasoning} tokens={components.reasoningTokens} />
      </dl>
    </div>
  );
}
