import { AdminProjectsView } from '@/components/admin/AdminProjectsView';
import { PageTransition } from '@/components/motion/PageTransition';
import { getDb } from '@/server/db/client';
import { listAdminProjectCards, listDiscoveredFolders, todayKeyFor } from '@/server/projects/repository';

export const dynamic = 'force-dynamic';

export default function AdminPage() {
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
