'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { BannerBuilder } from './BannerBuilder';
import { ProjectGroupManager, type AdminProject } from './ProjectGroupManager';
import { SyncStatusPanel } from './SyncStatusPanel';
import type { DiscoveredFolder } from '@/shared/types';

export function AdminDashboard({ publicBaseUrl }: { publicBaseUrl: string | null }) {
  const router = useRouter();
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [folders, setFolders] = useState<DiscoveredFolder[]>([]);
  const [bannerSlug, setBannerSlug] = useState<string | null>(null);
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

  useEffect(() => {
    void load();
  }, [load]);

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
        <h1 className="text-2xl font-bold">Admin</h1>
        <button type="button" onClick={logout} className="text-sm text-dim hover:text-ink">
          Sign out
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <SyncStatusPanel onSynced={load} />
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
