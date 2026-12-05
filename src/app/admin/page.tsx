import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { parseAdminTab } from '@/components/admin/adminTabs';
import { LoginForm } from '@/components/LoginForm';
import { PageTransition } from '@/components/motion/PageTransition';
import { isAdminSession } from '@/server/auth/serverSession';
import { adminPasswordConfigured } from '@/server/auth/session';
import { getDb } from '@/server/db/client';
import { listAdminProjects, listDiscoveredFolders } from '@/server/projects/repository';
import { hubConfigFromEnv } from '@/server/sync/hubClient';
import { getSyncStatus } from '@/server/sync/hubWorker';

export const dynamic = 'force-dynamic';
export const metadata = { title: '관리자 · TokenStats' };

export default async function AdminPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  if (!(await isAdminSession())) {
    return (
      <PageTransition>
        <div className="py-8">
          <LoginForm
            hint={
              adminPasswordConfigured()
                ? '프로젝트, 공개 설정, 배너를 관리합니다.'
                : '관리자 기능을 쓰려면 서버 환경 변수에 ADMIN_PASSWORD를 설정하세요.'
            }
          />
        </div>
      </PageTransition>
    );
  }
  const db = getDb();
  return (
    <PageTransition>
      <AdminDashboard
        publicBaseUrl={process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '') || null}
        initialProjects={listAdminProjects(db)}
        initialFolders={listDiscoveredFolders(db)}
        initialStatus={getSyncStatus(db, hubConfigFromEnv())}
        initialTab={parseAdminTab((await searchParams).tab)}
      />
    </PageTransition>
  );
}
