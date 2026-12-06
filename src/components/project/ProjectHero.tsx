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
import { Concealed } from './visibilityEditor';

function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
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
  intro,
  morphNames = true
}: {
  detail: ProjectDetail;
  todayKey: string;
  currency: CurrencyCode;
  intro: boolean;
  /** 같은 화면의 다른 곳이 이미 아이콘과 이름의 전환 이름을 쓰면 끈다. */
  morphNames?: boolean;
}) {
  const { costUsd, activeTimeMs, daily } = detail;
  const unpricedTokens = detail.unpricedTokens ?? 0;
  // 토큰 칸은 항상 있고, 나머지는 값이 있을 때만 더한다.
  const statCount = 1 + [costUsd, daily, activeTimeMs].filter((value) => value !== undefined).length;
  const icon = <ProjectIcon name={detail.name} slug={detail.slug} iconUpdatedAt={detail.iconUpdatedAt} size={52} />;
  const name = <h1 className="w-fit max-w-full truncate text-[26px] leading-[1.2] font-bold tracking-[-0.02em]">{detail.name}</h1>;

  return (
    <section data-slot="panel" className="overflow-hidden rounded-[14px] border border-border bg-panel">
      <div className="flex items-center gap-4 p-5">
        {morphNames ? (
          <ViewTransition name={projectIconTransitionName(detail.slug)} share="morph" default="none">
            {icon}
          </ViewTransition>
        ) : (
          icon
        )}
        <div className="min-w-0">
          {/* 두 화면의 이름 상자가 글자 너비에 맞아야 이어지는 동안 찌그러지지 않는다. */}
          {morphNames ? (
            <ViewTransition name={projectNameTransitionName(detail.slug)} share="morph morph-text" default="none">
              {name}
            </ViewTransition>
          ) : (
            name
          )}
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
            value={
              <Concealed section="cost">
                <AnimatedNumber value={costUsd} format={(n) => formatCost(n, currency)} animateOnMount={intro} />
              </Concealed>
            }
            sub={
              unpricedTokens > 0 ? <Concealed section="cost">가격 정보 없는 토큰 {formatTokens(unpricedTokens)}</Concealed> : undefined
            }
          />
        )}
        {daily && (
          <Stat
            label="활동일"
            value={
              <Concealed section="daily">
                <AnimatedNumber value={activeDayCount(daily, todayKey)} format={(n) => formatFullNumber(n)} animateOnMount={intro} />
              </Concealed>
            }
            sub={<Concealed section="daily">최근 1년</Concealed>}
          />
        )}
        {activeTimeMs !== undefined && (
          <Stat
            label="활성 시간"
            value={
              <Concealed section="activeTime">
                {activeTimeMs === null ? (
                  formatDuration(null)
                ) : (
                  <AnimatedNumber value={activeTimeMs} format={formatDuration} animateOnMount={intro} />
                )}
              </Concealed>
            }
            sub={<Concealed section="activeTime">{activeTimeMs === null ? '세션 시간 데이터 없음' : '세션 기반 추정치'}</Concealed>}
          />
        )}
      </div>
    </section>
  );
}
