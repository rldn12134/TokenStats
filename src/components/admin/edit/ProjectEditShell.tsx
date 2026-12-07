'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import { ViewTransition, type ReactNode } from 'react';
import { ProjectVisibilityBadge } from '@/components/admin/ProjectVisibilityBadge';
import { AppLink } from '@/components/nav/AppLink';
import { ProjectIcon } from '@/components/ProjectIcon';
import { projectIconTransitionName, projectNameTransitionName, PROJECT_MORPH_TRANSITION } from '@/shared/transitionNames';
import type { ProjectGroupInfo } from '@/shared/types';
import { ProjectEditNav } from './ProjectEditNav';
import { sectionFromSegment } from './editSections';

/** 프로젝트 수정 화면의 공통 틀. 머리글과 왼쪽 메뉴를 두고 선택한 항목의 페이지를 오른쪽에 놓는다. */
export function ProjectEditShell({ project, children }: { project: ProjectGroupInfo; children: ReactNode }) {
  const active = sectionFromSegment(useSelectedLayoutSegment());

  return (
    <div className="space-y-4 lg:space-y-6">
      <header
        data-slot="project-edit-header"
        className="space-y-4"
        style={{ viewTransitionName: 'admin-project-header' }}
      >
        <AppLink href="/admin" transitionTypes={[PROJECT_MORPH_TRANSITION]} className="inline-block text-sm text-muted-foreground transition-colors hover:text-foreground">
          ← 프로젝트 목록
        </AppLink>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <ViewTransition name={projectIconTransitionName(project.slug)} share="morph" default="none">
            <ProjectIcon name={project.name} slug={project.slug} iconUpdatedAt={project.iconUpdatedAt} size={48} />
          </ViewTransition>
          <div className="min-w-0 flex-1">
            {/* 두 화면의 이름 상자가 글자 너비에 맞아야 이어지는 동안 찌그러지지 않는다. */}
            <ViewTransition name={projectNameTransitionName(project.slug)} share="morph morph-text" default="none">
              <h1 className="w-fit max-w-full truncate text-[26px] leading-[1.2] font-bold tracking-[-0.02em]">{project.name}</h1>
            </ViewTransition>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
              <span>/{project.slug}</span>
              <ProjectVisibilityBadge isPublic={project.isPublic} listed={project.listed} />
            </div>
          </div>
          <a
            href={`/p/${encodeURIComponent(project.slug)}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            공개 페이지 보기 ↗
          </a>
        </div>
      </header>
      <div className="space-y-4 lg:grid lg:grid-cols-[13rem_1fr] lg:gap-6 lg:space-y-0">
        <ProjectEditNav slug={project.slug} active={active} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
