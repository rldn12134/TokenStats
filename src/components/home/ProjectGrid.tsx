'use client';

import { ProjectCard } from '@/components/home/ProjectCard';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import type { ProjectSummary } from '@/shared/types';

/**
 * 홈의 프로젝트 카드 목록. 기간을 바꿔 카드 순서가 달라지면 옮겨진 요소의 CSS 애니메이션이 다시 시작되므로,
 * 진입 연출은 첫 렌더 직후에만 켠다.
 */
export function ProjectGrid({ projects, todayKey }: { projects: ProjectSummary[]; todayKey: string }) {
  const intro = useIntroPhase();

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
