import { notFound } from 'next/navigation';
import { EditSectionTransition } from '@/components/admin/edit/EditSectionTransition';
import { GeneralSettings } from '@/components/admin/edit/GeneralSettings';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getProjectGroup, listDiscoveredFolders, todayKeyFor } from '@/server/projects/repository';

export const dynamic = 'force-dynamic';

export default async function ProjectGeneralPage({ params }: { params: Promise<{ slug: string }> }) {
  // 레이아웃과 따로 요청될 수 있어, 데이터를 읽기 전에 여기서도 관리자인지 확인한다.
  if (!(await isAdminSession())) return null;
  const { slug } = await params;
  const db = getDb();
  const group = getProjectGroup(db, slug);
  if (!group) notFound();
  const todayKey = todayKeyFor();
  return (
    <EditSectionTransition>
      <GeneralSettings
        key={`${group.updatedAt}:${group.iconUpdatedAt}`}
        project={group}
        folders={listDiscoveredFolders(db, todayKey)}
        todayKey={todayKey}
      />
    </EditSectionTransition>
  );
}
