'use client';

import { ViewTransition, type ReactNode } from 'react';
import { LocalDateTime } from '@/components/LocalDateTime';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { ProjectIcon } from '@/components/ProjectIcon';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { activeDayCount } from '@/shared/contribution';
import { formatCost, formatDuration, formatFullNumber, formatTokens, type CurrencyCode } from '@/shared/formatters';
import { projectIconTransitionName, projectNameTransitionName } from '@/shared/transitionNames';
import { PERIOD_LABELS, type ProjectDetail } from '@/shared/types';

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 bg-panel px-5 py-3.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-2xl font-bold tracking-[-0.01em]">{value}</div>
      {sub && <div className="truncate text-xs text-faint">{sub}</div>}
    </div>
  );
}

/** 넓은 화면의 열 수. Tailwind가 소스에서 찾을 수 있게 클래스를 그대로 적는다. */
const STAT_COLUMNS: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4'
};

/** 상세 페이지 머리말: 대표 이미지, 이름, 공개 여부, 마지막 동기화와 수치(최대 4칸). */
export function ProjectHero({
  detail,
  todayKey,
  currency,
  intro
}: {
  detail: ProjectDetail;
  todayKey: string;
  currency: CurrencyCode;
  intro: boolean;
}) {
  const { costUsd, activeTimeMs, daily } = detail;
  const unpricedTokens = detail.unpricedTokens ?? 0;
  // 토큰 칸은 항상 있고, 나머지는 값이 있을 때만 더한다.
  const statCount = 1 + [costUsd, daily, activeTimeMs].filter((value) => value !== undefined).length;

  return (
    <section data-slot="panel" className="overflow-hidden rounded-[14px] border border-border bg-panel">
      <div className="flex items-center gap-4 p-5">
        <ViewTransition name={projectIconTransitionName(detail.slug)} share="morph" default="none">
          <ProjectIcon name={detail.name} slug={detail.slug} iconUpdatedAt={detail.iconUpdatedAt} size={52} />
        </ViewTransition>
        <div className="min-w-0">
          {/* 두 화면의 이름 상자가 글자 너비에 맞아야 이어지는 동안 찌그러지지 않는다. */}
          <ViewTransition name={projectNameTransitionName(detail.slug)} share="morph" default="none">
            <h1 className="w-fit max-w-full truncate text-[26px] leading-[1.2] font-bold tracking-[-0.02em]">{detail.name}</h1>
          </ViewTransition>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-[12.5px] text-muted-foreground">
            <Badge
              variant={detail.isPublic ? 'outline' : 'secondary'}
              className={cn(detail.isPublic && 'border-primary/30 bg-primary-soft text-primary-bright')}
            >
              {detail.isPublic ? '공개' : '비공개'}
            </Badge>
            {detail.updatedAt && (
              <span>
                <LocalDateTime value={detail.updatedAt} /> 동기화
              </span>
            )}
          </div>
        </div>
      </div>
      {/* 칸 사이 1px 간격에 비치는 배경을 구분선으로 쓴다. 좁은 화면에서 칸 수가 홀수면 마지막 칸이 두 열을 차지한다. */}
      <div
        className={cn(
          'grid grid-cols-2 gap-px border-t border-border bg-border [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1',
          STAT_COLUMNS[statCount]
        )}
      >
        <Stat
          label={`${PERIOD_LABELS[detail.period]} 토큰`}
          value={<AnimatedNumber value={detail.tokens} format={(n) => formatTokens(n)} animateOnMount={intro} className="text-primary-bright" />}
          sub={formatTokens(detail.tokens, 'full')}
        />
        {costUsd !== undefined && (
          <Stat
            label="비용"
            value={<AnimatedNumber value={costUsd} format={(n) => formatCost(n, currency)} animateOnMount={intro} />}
            sub={unpricedTokens > 0 ? `가격 정보 없는 토큰 ${formatTokens(unpricedTokens)}` : undefined}
          />
        )}
        {daily && (
          <Stat
            label="활동일"
            value={<AnimatedNumber value={activeDayCount(daily, todayKey)} format={(n) => formatFullNumber(n)} animateOnMount={intro} />}
            sub="최근 1년"
          />
        )}
        {activeTimeMs !== undefined && (
          <Stat
            label="활성 시간"
            value={
              activeTimeMs === null ? (
                formatDuration(null)
              ) : (
                <AnimatedNumber value={activeTimeMs} format={formatDuration} animateOnMount={intro} />
              )
            }
            sub={activeTimeMs === null ? '세션 시간 데이터 없음' : '세션 기반 추정치'}
          />
        )}
      </div>
    </section>
  );
}
