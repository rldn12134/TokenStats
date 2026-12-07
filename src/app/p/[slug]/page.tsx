import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { PageTransition } from '@/components/motion/PageTransition';
import { ProjectDetailView } from '@/components/project/ProjectDetailView';
import { isAdminSession } from '@/server/auth/serverSession';
import { getDb } from '@/server/db/client';
import { getDayDetail, getProjectDetail, getProjectGroup, todayKeyFor } from '@/server/projects/repository';
import { latestActiveDate } from '@/shared/contribution';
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
        title="비공개 프로젝트입니다"
        hint="세부 정보는 관리자만 볼 수 있습니다. 계속하려면 관리자 비밀번호를 입력하세요."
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
  if (!group.isPublic && !isAdmin) {
    return (
      <PageTransition>
        <PrivateProjectGate />
      </PageTransition>
    );
  }

  const period = isPeriodKey(query.period) ? query.period : 'allTime';
  const todayKey = todayKeyFor();
  const detail = getProjectDetail(db, slug, period, { includeAdminFields: isAdmin, todayKey })!;
  // 처음에는 가장 최근에 활동한 날을 고른다. 활동이 없으면 오늘이다.
  // 일별 활동이 공개되지 않았으면 하루 상세는 부르지 않는다.
  const { daily } = detail;
  const initialDate = (daily && latestActiveDate(daily)) ?? todayKey;
  const initialDay = daily && detail.dayDetail !== false ? getDayDetail(db, slug, initialDate, { includeAdminFields: isAdmin, todayKey }) : null;
  return (
    <PageTransition>
      <ProjectDetailView
        initial={detail}
        initialDay={initialDay}
        initialDate={initialDate}
        todayKey={todayKey}
        isAdmin={isAdmin}
      />
    </PageTransition>
  );
}
