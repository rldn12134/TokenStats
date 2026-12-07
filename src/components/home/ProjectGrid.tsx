'use client';

import { useState, ViewTransition } from 'react';
import { ProjectCard } from '@/components/home/ProjectCard';
import { useIsInitialLoad } from '@/components/motion/useInitialLoad';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import type { PeriodKey, ProjectCardData } from '@/shared/types';

/** 처음 렌더한 뒤 기간이 한 번이라도 바뀌었으면 true. 처음 기간으로 돌아와도 유지한다. */
export function usePeriodChanged(period: PeriodKey): boolean {
  const [initialPeriod] = useState(period);
  const [changed, setChanged] = useState(false);
  if (!changed && period !== initialPeriod) setChanged(true);
  return changed;
}

/**
 * 홈의 프로젝트 카드 목록. 기간을 바꿔 카드 순서가 달라지면 옮겨진 요소의 CSS 애니메이션이 다시 시작되므로,
 * 진입 연출은 첫 렌더 직후, 기간을 바꾸기 전에만 켠다.
 */
export function ProjectGrid({
  projects,
  todayKey,
  period
}: {
  projects: ProjectCardData[];
  todayKey: string;
  period: PeriodKey;
}) {
  const introPhase = useIntroPhase();
  const initialLoad = useIsInitialLoad();
  const periodChanged = usePeriodChanged(period);
  // 앱 안에서 이동해 오면 페이지 전환이 화면을 들여오므로 카드는 제자리에 둔다.
  // 이어져 들어오는 아이콘·이름의 도착 위치가 카드와 함께 움직이지 않게 하기 위해서이기도 하다.
  const intro = introPhase && initialLoad && !periodChanged;

  // 기간이 바뀌면 목록만 교차 전환한다. 카드의 이어짐 이름이 짝을 이뤄 카드가 새 순서 자리로 옮겨 간다.
  return (
    <ViewTransition key={period} enter="fade-swap" exit="fade-swap" default="none">
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {projects.map((project, index) => (
          <li key={project.slug} className="min-w-0">
            <ProjectCard project={project} todayKey={todayKey} index={index} intro={intro} />
          </li>
        ))}
      </ul>
    </ViewTransition>
  );
}
