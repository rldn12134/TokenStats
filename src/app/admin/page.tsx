import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { LoginForm } from '@/components/LoginForm';
import { isAdminSession } from '@/server/auth/serverSession';
import { adminPasswordConfigured } from '@/server/auth/session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin · TokenStats' };

export default async function AdminPage() {
  if (!(await isAdminSession())) {
    return (
      <div className="py-8">
        <LoginForm
          hint={
            adminPasswordConfigured()
              ? 'Manage projects, visibility and banners.'
              : 'Set ADMIN_PASSWORD in the server environment to enable the admin area.'
          }
        />
      </div>
    );
  }
  return <AdminDashboard publicBaseUrl={process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '') || null} />;
}
