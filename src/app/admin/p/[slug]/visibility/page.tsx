import { notFound } from 'next/navigation';
import { EditSectionTransition } from '@/components/admin/edit/EditSectionTransition';
import { VisibilitySettings } from '@/components/admin/edit/VisibilitySettings';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getDayDetail, getProjectDetail, getProjectGroup, todayKeyFor } from '@/server/projects/repository';
import { latestActiveDate } from '@/shared/contribution';

export const dynamic = 'force-dynamic';

export default async function ProjectVisibilityPage({ params }: { params: Promise<{ slug: string }> }) {
  // 레이아웃과 따로 요청될 수 있어, 데이터를 읽기 전에 여기서도 관리자인지 확인한다.
  if (!(await isAdminSession())) return null;
  const { slug } = await params;
  const db = getDb();
  const group = getProjectGroup(db, slug);
  if (!group) notFound();
  const todayKey = todayKeyFor();
  // 꺼 둔 섹션도 흐리게 보여야 하므로 관리자용 전체 데이터로 그린다.
  const detail = getProjectDetail(db, slug, 'allTime', { includeAdminFields: true, todayKey })!;
  const { daily } = detail;
  const date = (daily && latestActiveDate(daily)) ?? todayKey;
  const day = daily ? getDayDetail(db, slug, date, { includeAdminFields: true, todayKey }) : null;
  return (
    <EditSectionTransition>
      <VisibilitySettings project={group} detail={detail} day={day} date={date} todayKey={todayKey} />
    </EditSectionTransition>
  );
}
