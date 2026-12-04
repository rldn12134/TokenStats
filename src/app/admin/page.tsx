import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { LoginForm } from '@/components/LoginForm';
import { isAdminSession } from '@/server/auth/serverSession';
import { adminPasswordConfigured } from '@/server/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: '관리자 · TokenStats' };

export default async function AdminPage() {
  if (!(await isAdminSession())) {
    return (
      <div className="py-8">
        <LoginForm
          hint={
            adminPasswordConfigured()
              ? '프로젝트, 공개 설정, 배너를 관리합니다.'
              : '관리자 기능을 쓰려면 서버 환경 변수에 ADMIN_PASSWORD를 설정하세요.'
          }
        />
      </div>
    );
  }
  return <AdminDashboard publicBaseUrl={process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '') || null} />;
}
