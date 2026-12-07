'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RankingList } from '@/components/charts/RankingList';
import { ModelMark } from '@/components/ModelMark';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  formatCost,
  formatDayTitle,
  formatFullNumber,
  formatPercent,
  formatTokens,
  type CurrencyCode
} from '@/shared/formatters';
import { modelCssColor, TOKEN_KIND_COLORS } from '@/shared/modelColors';
import { tokenKindRows } from '@/shared/tokenKinds';
import type { DayDetail } from '@/shared/types';
import { SessionTable } from './SessionTable';
import { Concealed, DayVisibilityItem, DayVisibilityScope } from './visibilityEditor';

function SubLabel({ children }: { children: ReactNode }) {
  return <div className="mt-4 mb-2 text-xs text-muted-foreground">{children}</div>;
}

function CellBox({
  label,
  children,
  color,
  className
}: {
  label: string;
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <div
      className={cn('min-w-0 bg-panel px-3 py-2.5', className)}
      style={color ? { boxShadow: `inset 2px 0 0 ${color}` } : undefined}
    >
      <div className="text-xs text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

/** 합계 칸 수에 맞는 열 수. Tailwind가 소스에서 찾을 수 있게 클래스를 그대로 적는다. */
const TOTAL_COLUMNS: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3' };

function DayContent({ day, currency, isAdmin }: { day: DayDetail; currency: CurrencyCode; isAdmin: boolean }) {
  const { costUsd, messageCount, tokenComponents: components, models, clients, sessions } = day;
  const unpricedTokens = day.unpricedTokens ?? 0;
  const totalCount = 1 + [costUsd, messageCount].filter((value) => value !== undefined).length;
  // 비율은 토큰 구성 막대와 같은 규칙이다. 추론은 출력에 포함될 수 있어 값만 보여준다.
  const kinds = components && tokenKindRows(components);

  return (
    <>
      <div className={cn('grid gap-px overflow-hidden rounded-[10px] border border-border bg-border', TOTAL_COLUMNS[totalCount])}>
        <CellBox label="총 토큰">
          <div className="truncate text-lg font-bold tabular-nums" title={formatTokens(day.tokens, 'full')}>
            {formatTokens(day.tokens)}
          </div>
        </CellBox>
        {costUsd !== undefined && (
          <CellBox label="비용">
            <div className="truncate text-lg font-bold tabular-nums">
              <Concealed section="cost">{formatCost(costUsd, currency)}</Concealed>
            </div>
            {unpricedTokens > 0 && (
              <div className="truncate text-xs text-faint">
                <Concealed section="cost">가격 정보 없는 토큰 {formatTokens(unpricedTokens)}</Concealed>
              </div>
            )}
          </CellBox>
        )}
        {messageCount !== undefined && (
          <CellBox label="메시지">
            <div className="truncate text-lg font-bold tabular-nums">
              <Concealed section="sessions">{formatFullNumber(messageCount)}</Concealed>
            </div>
          </CellBox>
        )}
      </div>

      {components && kinds && (
        <DayVisibilityItem section="dayTokenComponents">
          <SubLabel>토큰 종류</SubLabel>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border bg-border sm:grid-cols-5">
            {kinds.rows.map((row) => (
              <CellBox key={row.kind} label={row.label} color={TOKEN_KIND_COLORS[row.kind]}>
                <div className="truncate text-[15px] font-bold tabular-nums">{formatTokens(row.tokens)}</div>
                {kinds.total > 0 && <div className="text-xs tabular-nums text-faint">{formatPercent(row.tokens / kinds.total)}</div>}
              </CellBox>
            ))}
            {/* 좁은 화면의 2열 배치에서 빈 칸이 남지 않게 마지막 칸은 두 열을 차지한다. */}
            <CellBox label="추론" color={TOKEN_KIND_COLORS.reasoning} className="col-span-2 sm:col-span-1">
              <div className="truncate text-[15px] font-bold tabular-nums">{formatTokens(components.reasoningTokens)}</div>
            </CellBox>
          </div>
        </DayVisibilityItem>
      )}

      {(models || clients) && (
        <div className={cn('grid gap-x-8', models && clients && 'md:grid-cols-2')}>
          {models && (
            <div className="min-w-0">
              <DayVisibilityItem section="dayModels">
                <SubLabel>모델</SubLabel>
                <RankingList
                  items={models.map((m) => ({
                    name: m.model,
                    tokens: m.tokens,
                    share: m.share,
                    color: modelCssColor(m.model),
                    mark: <ModelMark name={m.model} />
                  }))}
                  emptyText="이 날의 모델 데이터가 없습니다."
                />
              </DayVisibilityItem>
            </div>
          )}
          {clients && (
            <div className="min-w-0">
              <DayVisibilityItem section="dayClients">
                <SubLabel>클라이언트</SubLabel>
                <RankingList
                  items={clients.map((c) => ({ name: c.client, tokens: c.tokens, share: c.share }))}
                  emptyText="이 날의 클라이언트 데이터가 없습니다."
                />
              </DayVisibilityItem>
            </div>
          )}
        </div>
      )}

      {sessions && (
        <DayVisibilityItem section="daySessions">
          <SubLabel>세션</SubLabel>
          <SessionTable sessions={sessions} currency={currency} isAdmin={isAdmin} emptyText="이 날에 기록된 세션이 없습니다." />
        </DayVisibilityItem>
      )}
    </>
  );
}

/** 잔디에서 고른 날의 상세. 높이는 부드럽게 바뀌고 내용은 교차 전환된다. */
export function DayBreakdownPanel({
  day,
  date,
  loading,
  currency,
  isAdmin,
  error = null,
  onRetry
}: {
  day: DayDetail | null;
  date: string;
  loading: boolean;
  currency: CurrencyCode;
  isAdmin: boolean;
  /** 이 날짜를 불러오지 못했을 때의 오류. 있으면 사용량 없음 대신 실패 안내를 보여준다. */
  error?: string | null;
  onRetry?: () => void;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  // 측정 전(서버 렌더 포함)에는 높이를 정하지 않아 내용 높이를 그대로 따른다.
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setHeight(inner.offsetHeight));
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // 새 날짜를 불러오는 동안에는 이전 날의 제목과 내용을 함께 유지해 서로 어긋나지 않게 한다.
  const stale = day !== null && day.date !== date;
  const failed = error !== null && !loading;
  const shownDate = stale && loading ? day.date : date;
  const shown = stale && !loading ? null : day;
  const empty = shown === null || (shown.tokens === 0 && (shown.sessions?.length ?? 0) === 0);
  let body: ReactNode;
  if (failed) {
    body = (
      <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
        <p>이 날의 데이터를 불러오지 못했습니다</p>
        <p className="text-xs text-faint">{error}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            다시 시도
          </Button>
        )}
      </div>
    );
  } else if (empty) {
    body = <p className="py-6 text-center text-sm text-muted-foreground">이 날은 기록된 사용량이 없습니다</p>;
  } else {
    body = (
      <DayVisibilityScope>
        <DayContent day={shown} currency={currency} isAdmin={isAdmin} />
      </DayVisibilityScope>
    );
  }

  return (
    <section
      data-slot="panel"
      aria-busy={loading}
      className={cn('min-w-0 rounded-[14px] border border-border bg-panel transition-opacity', loading && 'opacity-60')}
    >
      <div
        className="overflow-hidden"
        style={{ height: height ?? undefined, transition: 'height 300ms cubic-bezier(0.2, 0.7, 0.2, 1)' }}
      >
        <div ref={innerRef} className="px-5 pt-[18px] pb-5">
          <div key={shownDate} className="animate-fade-in">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs text-muted-foreground">선택한 날</div>
                <h2 className="text-[17px] font-bold">{formatDayTitle(shownDate)}</h2>
              </div>
              <span className="text-xs text-muted-foreground">잔디에서 다른 날짜를 누르면 바뀝니다</span>
            </div>
            {body}
          </div>
        </div>
      </div>
    </section>
  );
}
