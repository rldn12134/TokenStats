import { AdminProjectsView } from '@/components/admin/AdminProjectsView';
import { PageTransition } from '@/components/motion/PageTransition';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { listAdminProjectCards, listDiscoveredFolders, todayKeyFor } from '@/server/projects/repository';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  // 레이아웃은 이동할 때 다시 실행되지 않고 페이지만 따로 요청될 수도 있어, 데이터를 읽기 전에 여기서도 확인한다.
  if (!(await isAdminSession())) return null;
  const db = getDb();
  const todayKey = todayKeyFor();
  return (
    <PageTransition>
      <AdminProjectsView
        projects={listAdminProjectCards(db, todayKey)}
        folders={listDiscoveredFolders(db, todayKey)}
        todayKey={todayKey}
      />
    </PageTransition>
  );
}
