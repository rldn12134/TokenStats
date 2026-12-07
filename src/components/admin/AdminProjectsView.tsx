'use client';

import { Plus, Search } from 'lucide-react';
import { startTransition, useState, ViewTransition } from 'react';
import { useIsInitialLoad } from '@/components/motion/useInitialLoad';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { AdminProjectCardData, DiscoveredFolder } from '@/shared/types';
import { AdminProjectCard } from './AdminProjectCard';
import { adminListState, filterAdminCards } from './adminProjects';
import { CreateProjectDialog } from './CreateProjectDialog';

/** 관리자 프로젝트 목록. 검색하는 툴바와 카드 그리드, 마지막 칸의 새 프로젝트 카드로 이뤄진다. */
export function AdminProjectsView({
  projects,
  folders,
  todayKey
}: {
  projects: AdminProjectCardData[];
  folders: DiscoveredFolder[];
  todayKey: string;
}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [searched, setSearched] = useState(false);
  const introPhase = useIntroPhase();
  const initialLoad = useIsInitialLoad();
  // 수정 페이지에서 돌아오면 아이콘·이름이 카드로 이어져 들어오므로 카드는 제자리에 둔다(ProjectGrid와 같다).
  const intro = introPhase && initialLoad && !searched;
  const visible = filterAdminCards(projects, filter);

  function changeQuery(value: string) {
    setQuery(value);
    setSearched(true);
    // 전환(transition)으로 거르는 값을 바꿔야 목록이 교차 전환된다.
    startTransition(() => setFilter(value));
  }

  const state = adminListState(projects.length, visible.length);
  const showNewCard = state === 'empty' || filter.trim() === '';

  return (
    <div data-slot="admin-projects" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5 pt-2">
        <h2 className="mr-auto text-lg font-bold tracking-tight">
          프로젝트 <span className="ml-1 font-medium text-faint tabular-nums">{projects.length}</span>
        </h2>
        <div className="relative order-3 w-full sm:order-none sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <Input
            type="search"
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            placeholder="이름·주소·폴더 검색"
            aria-label="프로젝트 검색"
            className="pl-9"
          />
        </div>
        <Button type="button" onClick={() => setCreating(true)}>
          <Plus />새 프로젝트
        </Button>
      </div>
      {state === 'empty' && (
        <p className="text-sm text-muted-foreground">Hub에서 동기화된 폴더를 묶어 첫 프로젝트를 만드세요</p>
      )}
      <ViewTransition update="fade-swap" default="none">
        {state === 'noMatch' ? (
          <p className="py-12 text-center text-muted-foreground">‘{filter.trim()}’와 일치하는 프로젝트가 없습니다</p>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((project, index) => (
              <li key={project.slug} className="min-w-0">
                <AdminProjectCard project={project} todayKey={todayKey} index={index} intro={intro} />
              </li>
            ))}
            {showNewCard && (
              <li className={cn('min-w-0', state === 'empty' && 'sm:col-span-2 lg:col-span-3')}>
                <button
                  type="button"
                  data-slot="new-project-card"
                  onClick={() => setCreating(true)}
                  style={intro ? { animationDelay: `${Math.min(visible.length, 4) * 40}ms`, animationDuration: '240ms' } : undefined}
                  className={cn(
                    'group flex h-full w-full flex-col items-center justify-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed border-line-strong text-muted-foreground transition-colors outline-none hover:border-primary hover:bg-primary/5 hover:text-primary-bright focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    state === 'empty' ? 'min-h-[320px]' : 'min-h-[236px]',
                    intro && 'animate-fade-up'
                  )}
                >
                  <span className="grid size-10 place-items-center rounded-xl border border-current transition-transform duration-300 group-hover:rotate-90">
                    <Plus className="size-5" />
                  </span>
                  <b className="text-sm font-semibold">새 프로젝트</b>
                  <span className="text-xs text-faint">폴더를 골라 바로 만듭니다</span>
                </button>
              </li>
            )}
          </ul>
        )}
      </ViewTransition>
      <CreateProjectDialog open={creating} onOpenChange={setCreating} folders={folders} todayKey={todayKey} />
    </div>
  );
}
