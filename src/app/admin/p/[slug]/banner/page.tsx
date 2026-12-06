import { notFound } from 'next/navigation';
import { BannerSection } from '@/components/admin/edit/BannerSection';
import { EditSectionTransition } from '@/components/admin/edit/EditSectionTransition';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getProjectGroup } from '@/server/projects/repository';

export const dynamic = 'force-dynamic';

export default async function ProjectBannerPage({ params }: { params: Promise<{ slug: string }> }) {
  // 레이아웃과 따로 요청될 수 있어, 데이터를 읽기 전에 여기서도 관리자인지 확인한다.
  if (!(await isAdminSession())) return null;
  const { slug } = await params;
  const group = getProjectGroup(getDb(), slug);
  if (!group) notFound();
  return (
    <EditSectionTransition>
      <BannerSection
        key={group.updatedAt}
        project={group}
        publicBaseUrl={process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '') ?? ''}
      />
    </EditSectionTransition>
  );
}
