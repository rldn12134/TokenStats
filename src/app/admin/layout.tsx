import type { ReactNode } from 'react';
import { AdminChrome } from '@/components/admin/AdminChrome';
import { LoginForm } from '@/components/LoginForm';
import { PageTransition } from '@/components/motion/PageTransition';
import { isAdminSession } from '@/server/auth/serverSession';
import { adminPasswordConfigured } from '@/server/auth/session';
import { getDb } from '@/server/db/client';
import { hubConfigFromEnv } from '@/server/sync/hubClient';
import { getSyncStatus } from '@/server/sync/hubWorker';

export const dynamic = 'force-dynamic';
export const metadata = { title: '관리자 · TokenStats' };

export default async function AdminLayout({ children }: { children: ReactNode }) {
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
  return (
    <PageTransition>
      <AdminChrome initialSync={getSyncStatus(getDb(), hubConfigFromEnv())}>{children}</AdminChrome>
    </PageTransition>
  );
}
