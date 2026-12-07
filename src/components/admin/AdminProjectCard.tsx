import { Folder } from 'lucide-react';
import { ProjectCard } from '@/components/home/ProjectCard';
import { Badge } from '@/components/ui/badge';
import type { AdminProjectCardData } from '@/shared/types';
import { ProjectVisibilityBadge } from './ProjectVisibilityBadge';

/** 관리자 목록의 프로젝트 카드. 홈 카드에 공개 상태 배지를 달고 관리자 상세로 잇는다. */
export function AdminProjectCard({
  project,
  todayKey,
  index,
  intro
}: {
  project: AdminProjectCardData;
  todayKey: string;
  index: number;
  intro: boolean;
}) {
  return (
    <ProjectCard
      project={project}
      todayKey={todayKey}
      index={index}
      intro={intro}
      href={`/admin/p/${project.slug}`}
      badges={
        <>
          <ProjectVisibilityBadge isPublic={project.isPublic} listed={project.listed} />
          <Badge variant="outline">
            <Folder />
            폴더 {project.folderCount}개
          </Badge>
        </>
      }
    />
  );
}
