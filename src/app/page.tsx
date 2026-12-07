import { ProjectGrid } from '@/components/home/ProjectGrid';
import { PageTransition } from '@/components/motion/PageTransition';
import { AppLink } from '@/components/nav/AppLink';
import { Card, CardContent } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented';
import { getDb } from '@/server/db/client';
import { getProjectSummary, listProjectGroups, todayKeyFor } from '@/server/projects/repository';
import { toProjectCardData } from '@/shared/projectCard';
import { PERIOD_LABELS } from '@/shared/types';

export const dynamic = 'force-dynamic';

const HOME_PERIODS = (['last30', 'allTime'] as const).map((value) => ({
  value,
  label: PERIOD_LABELS[value],
  href: `/?period=${value}`
}));

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const period = (await searchParams).period === 'last30' ? 'last30' : 'allTime';
  const db = getDb();
  const todayKey = todayKeyFor();
  const projects = listProjectGroups(db, { publicOnly: true, listedOnly: true })
    .map((group) => getProjectSummary(db, group.slug, period, { todayKey })!)
    .sort((a, b) => b.tokens - a.tokens)
    .map(toProjectCardData);

  return (
    <PageTransition>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-[-0.03em]">프로젝트</h1>
            <p className="mt-1 text-sm text-muted-foreground">token-monitor로 모은 프로젝트별 AI 토큰 사용량</p>
          </div>
          <SegmentedControl aria-label="기간" value={period} options={HOME_PERIODS} />
        </div>
        {projects.length === 0 ? (
          <Card>
            <CardContent className="pt-5 text-sm text-muted-foreground">
            아직 공개된 프로젝트가 없습니다. <AppLink href="/admin" className="underline">관리자 페이지</AppLink>에서 프로젝트를 만들어 보세요.
            </CardContent>
          </Card>
        ) : (
          <ProjectGrid projects={projects} todayKey={todayKey} period={period} />
        )}
      </div>
    </PageTransition>
  );
}
