'use client';

import { useState } from 'react';
import { ProjectCard } from '@/components/home/ProjectCard';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import type { PeriodKey, ProjectSummary } from '@/shared/types';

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
  projects: ProjectSummary[];
  todayKey: string;
  period: PeriodKey;
}) {
  const introPhase = useIntroPhase();
  const periodChanged = usePeriodChanged(period);
  const intro = introPhase && !periodChanged;

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {projects.map((project, index) => (
        <li key={project.slug} className="min-w-0">
          <ProjectCard project={project} todayKey={todayKey} index={index} intro={intro} />
        </li>
      ))}
    </ul>
  );
}
