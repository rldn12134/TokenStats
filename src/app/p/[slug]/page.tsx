import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { ProjectDetailView } from '@/components/ProjectDetailView';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getProjectDetail, getProjectGroup, todayKeyFor } from '@/server/projects/repository';
import { isPeriodKey } from '@/shared/types';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const group = getProjectGroup(getDb(), slug);
  if (!group?.isPublic) return { title: 'TokenStats' };
  return { title: `${group.name} · TokenStats` };
}

function PrivateProjectGate() {
  return (
    <div className="space-y-4 py-8">
      <LoginForm
        title="This project is private"
        hint="Its details are only visible to the administrator. Enter the admin password to continue."
      />
    </div>
  );
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = await searchParams;
  const db = getDb();
  const group = getProjectGroup(db, slug);
  if (!group) notFound();
  const isAdmin = await isAdminSession();
  if (!group.isPublic && !isAdmin) return <PrivateProjectGate />;

  const period = isPeriodKey(query.period) ? query.period : 'allTime';
  const todayKey = todayKeyFor();
  const detail = getProjectDetail(db, slug, period, { includeAdminFields: isAdmin, todayKey })!;
  return <ProjectDetailView initial={detail} todayKey={todayKey} isAdmin={isAdmin} />;
}
