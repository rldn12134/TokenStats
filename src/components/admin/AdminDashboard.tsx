'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from './api';
import { BannerBuilder } from './BannerBuilder';
import { ProjectGroupManager, type AdminProject } from './ProjectGroupManager';
import { SyncStatusPanel } from './SyncStatusPanel';
import type { SyncStatus } from '@/server/sync/hubWorker';
import type { DiscoveredFolder } from '@/shared/types';

export function AdminDashboard({
  publicBaseUrl,
  initialProjects,
  initialFolders,
  initialStatus
}: {
  publicBaseUrl: string | null;
  initialProjects: AdminProject[];
  initialFolders: DiscoveredFolder[];
  initialStatus: SyncStatus;
}) {
  const router = useRouter();
  // 서버에서 받은 초기 데이터로 바로 그려서, 로딩 후 레이아웃이 밀리지 않게 한다.
  const [projects, setProjects] = useState<AdminProject[]>(initialProjects);
  const [folders, setFolders] = useState<DiscoveredFolder[]>(initialFolders);
  const [bannerSlug, setBannerSlug] = useState<string | null>(initialProjects[0]?.slug ?? null);
  const [error, setError] = useState<string | null>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const [projectData, folderData] = await Promise.all([
        api<{ projects: AdminProject[] }>('/api/admin/projects'),
        api<{ folders: DiscoveredFolder[] }>('/api/admin/folders')
      ]);
      setProjects(projectData.projects);
      setFolders(folderData.folders);
      setBannerSlug((current) =>
        current && projectData.projects.some((p) => p.slug === current) ? current : (projectData.projects[0]?.slug ?? null)
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  }

  function openBanner(slug: string) {
    setBannerSlug(slug);
    bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">관리자</h1>
        <Button type="button" onClick={logout} variant="ghost" size="sm">
          로그아웃
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <SyncStatusPanel initial={initialStatus} onSynced={load} />
      <ProjectGroupManager projects={projects} folders={folders} onChanged={load} onOpenBanner={openBanner} />
      <div ref={bannerRef}>
        <BannerBuilder
          projects={projects}
          slug={bannerSlug}
          onSelect={setBannerSlug}
          onSaved={load}
          publicBaseUrl={publicBaseUrl}
        />
      </div>
    </div>
  );
}
