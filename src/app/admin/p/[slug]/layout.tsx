import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ProjectEditShell } from '@/components/admin/edit/ProjectEditShell';
import { PageTransition } from '@/components/motion/PageTransition';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getProjectGroup } from '@/server/projects/repository';

export default async function ProjectEditLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  // 상위 레이아웃이 로그인 화면을 그리지만 하위 레이아웃도 따로 실행되므로, 관리자가 아니면 프로젝트를 조회하지 않는다.
  if (!(await isAdminSession())) return null;
  const { slug } = await params;
  const group = getProjectGroup(getDb(), slug);
  if (!group) notFound();
  return (
    <PageTransition>
      <ProjectEditShell project={group}>{children}</ProjectEditShell>
    </PageTransition>
  );
}
