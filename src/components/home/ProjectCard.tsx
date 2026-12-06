import { ViewTransition, type ReactNode } from 'react';
import { MiniHeatmap } from '@/components/charts/MiniHeatmap';
import { ModelMark } from '@/components/ModelMark';
import { AppLink } from '@/components/nav/AppLink';
import { ProjectIcon } from '@/components/ProjectIcon';
import { cn } from '@/lib/utils';
import { activeDayCount } from '@/shared/contribution';
import { formatCost, formatTokens } from '@/shared/formatters';
import { PROJECT_MORPH_TRANSITION, projectIconTransitionName, projectNameTransitionName } from '@/shared/transitionNames';
import type { ProjectCardData } from '@/shared/types';

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 truncate text-[15px] font-bold tabular-nums">{children}</div>
    </div>
  );
}

/** 프로젝트 카드. 카드 전체가 상세 페이지 링크다. 관리자 목록은 `href`와 `badges`로 같은 카드를 쓴다. */
export function ProjectCard({
  project,
  todayKey,
  index,
  intro,
  href = `/p/${project.slug}`,
  badges
}: {
  project: ProjectCardData;
  todayKey: string;
  index: number;
  intro: boolean;
  href?: string;
  badges?: ReactNode;
}) {
  const { topModel } = project;

  // 진입 연출은 마지막 카드(지연 160ms)까지 0.4초 안에 끝나도록 길이를 줄인다.
  return (
    <AppLink
      href={href}
      transitionTypes={[PROJECT_MORPH_TRANSITION]}
      data-slot="project-card"
      className={cn(
        'flex h-full flex-col rounded-[14px] border border-border bg-panel p-5 outline-none transition-[translate,border-color] duration-150 hover:-translate-y-0.5 hover:border-line-strong focus-visible:ring-[3px] focus-visible:ring-ring/50',
        intro && 'animate-fade-up'
      )}
      style={intro ? { animationDelay: `${Math.min(index, 4) * 40}ms`, animationDuration: '240ms' } : undefined}
    >
      <div className="flex items-center gap-3.5">
        <ViewTransition name={projectIconTransitionName(project.slug)} share="morph" default="none">
          <ProjectIcon name={project.name} slug={project.slug} iconUpdatedAt={project.iconUpdatedAt} size={48} />
        </ViewTransition>
        <div className="min-w-0">
          {/* 두 화면의 이름 상자가 글자 너비에 맞아야 이어지는 동안 찌그러지지 않는다. */}
          <ViewTransition name={projectNameTransitionName(project.slug)} share="morph morph-text" default="none">
            <h2 className="w-fit max-w-full truncate text-base font-semibold">{project.name}</h2>
          </ViewTransition>
          <div className="truncate text-xs text-faint">/{project.slug}</div>
        </div>
      </div>
      {badges ? <div className="mt-1.5 flex flex-wrap gap-1.5">{badges}</div> : null}
      {/* 카드가 좁으면 잔디가 다음 줄 오른쪽으로 내려간다. */}
      <div className="mt-4.5 flex flex-wrap items-end justify-between gap-x-5 gap-y-3">
        <div className="text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums">
          {formatTokens(project.tokens)}
          <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">토큰</span>
        </div>
        <div className="ml-auto max-w-full overflow-hidden">
          <MiniHeatmap daily={project.daily} todayKey={todayKey} weeks={16} intro={intro} />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_1fr_1.4fr] gap-3 border-t border-border pt-3.5">
        <Stat label="비용">{formatCost(project.costUsd)}</Stat>
        <Stat label="활동일">{`${activeDayCount(project.daily, todayKey)}일`}</Stat>
        <Stat label="주요 모델">
          {topModel ? (
            <span className="flex items-center gap-2" title={topModel}>
              <ModelMark name={topModel} />
              <span className="truncate">{topModel}</span>
            </span>
          ) : (
            '—'
          )}
        </Stat>
      </div>
    </AppLink>
  );
}
