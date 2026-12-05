'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useCallback, useState, ViewTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api } from './api';
import { parseAdminTab, type AdminProject, type AdminTab } from './adminTabs';
import { BannerBuilder } from './BannerBuilder';
import { refreshEditingSlug } from './editorForm';
import { ProjectEditorTab } from './ProjectEditorTab';
import { ProjectListTab } from './ProjectListTab';
import { SyncStatusBar } from './SyncStatusBar';
import type { SyncStatus } from '@/server/sync/hubWorker';
import type { DiscoveredFolder } from '@/shared/types';

export function AdminDashboard({
  publicBaseUrl,
  initialProjects,
  initialFolders,
  initialStatus,
  initialTab
}: {
  publicBaseUrl: string | null;
  initialProjects: AdminProject[];
  initialFolders: DiscoveredFolder[];
  initialStatus: SyncStatus;
  initialTab: AdminTab;
}) {
  const router = useRouter();
  // 서버에서 받은 초기 데이터로 바로 그려서, 로딩 후 레이아웃이 밀리지 않게 한다.
  const [projects, setProjects] = useState<AdminProject[]>(initialProjects);
  const [folders, setFolders] = useState<DiscoveredFolder[]>(initialFolders);
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editRequest, setEditRequest] = useState(0);
  const [bannerSlug, setBannerSlug] = useState<string | null>(initialProjects[0]?.slug ?? null);
  const [error, setError] = useState<string | null>(null);

  // `saved`가 있으면 방금 저장한 프로젝트를 아직 편집 중일 때만 새 슬러그로 옮긴다.
  const refresh = useCallback(async (saved?: { from: string | null; to: string }) => {
    try {
      const [projectData, folderData] = await Promise.all([
        api<{ projects: AdminProject[] }>('/api/admin/projects'),
        api<{ folders: DiscoveredFolder[] }>('/api/admin/folders')
      ]);
      const exists = (slug: string | null) => slug !== null && projectData.projects.some((p) => p.slug === slug);
      setProjects(projectData.projects);
      setFolders(folderData.folders);
      setBannerSlug((current) => (exists(current) ? current : (projectData.projects[0]?.slug ?? null)));
      // 수정 중이던 프로젝트가 사라지면 새 프로젝트 편집으로 돌린다.
      setEditingSlug((current) => refreshEditingSlug(current, exists, saved));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);
  const load = useCallback(() => refresh(), [refresh]);

  function changeTab(next: AdminTab) {
    // 전환(transition)으로 바꿔야 탭 내용이 교차 전환된다.
    startTransition(() => setTab(next));
    window.history.replaceState(null, '', `?tab=${next}`);
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  }

  function edit(slug: string | null) {
    setEditingSlug(slug);
    setEditRequest((n) => n + 1);
    changeTab('edit');
  }

  function openBanner(slug: string) {
    setBannerSlug(slug);
    changeTab('banner');
  }

  function saved(slug: string, previousSlug: string | null) {
    return refresh({ from: previousSlug, to: slug });
  }

  function cancelEdit() {
    // 폼 비우기도 같은 전환에 넣어, 이전 화면에는 비우기 전의 폼이 남게 한다.
    startTransition(() => {
      setEditingSlug(null);
      changeTab('projects');
    });
  }

  return (
    <div className="space-y-4">
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-[26px] font-bold tracking-tight">관리자</h1>
        <Button type="button" onClick={logout} variant="outline" size="sm">
          로그아웃
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <SyncStatusBar initial={initialStatus} onSynced={load} />
      <Tabs value={tab} onValueChange={(value) => changeTab(parseAdminTab(value))} className="pt-2">
        {/* 따로 이름을 줘 교차 전환 스냅숏에서 빼야 이전 밑줄이 겹쳐 보이지 않는다. */}
        {/* 탭 좌우 여백을 없애 첫 탭 글자가 위아래 내용의 왼쪽 가장자리와 맞게 하고, 간격은 gap으로 둔다. */}
        <TabsList className="gap-6" style={{ viewTransitionName: 'admin-tabs' }}>
          <TabsTrigger value="projects" className="px-0">
            프로젝트
            <span className="text-xs text-faint tabular-nums">{projects.length}</span>
          </TabsTrigger>
          <TabsTrigger value="edit" className="px-0">
            프로젝트 편집
          </TabsTrigger>
          <TabsTrigger value="banner" className="px-0">
            배너
          </TabsTrigger>
        </TabsList>
        <ViewTransition update="tab-swap" default="none">
          <div>
            <TabsContent value="projects" forceMount className="data-[state=inactive]:hidden">
              <ProjectListTab
                projects={projects}
                onChanged={load}
                onEdit={(slug) => edit(slug)}
                onCreate={() => edit(null)}
                onOpenBanner={openBanner}
              />
            </TabsContent>
            <TabsContent value="edit" forceMount className="data-[state=inactive]:hidden">
              <ProjectEditorTab
                projects={projects}
                folders={folders}
                editingSlug={editingSlug}
                editRequest={editRequest}
                onSaved={saved}
                onCancel={cancelEdit}
              />
            </TabsContent>
            <TabsContent value="banner" forceMount className="data-[state=inactive]:hidden">
              <BannerBuilder
                projects={projects}
                slug={bannerSlug}
                onSelect={setBannerSlug}
                onSaved={load}
                publicBaseUrl={publicBaseUrl}
              />
            </TabsContent>
          </div>
        </ViewTransition>
      </Tabs>
    </div>
  );
}
