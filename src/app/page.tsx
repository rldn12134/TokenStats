import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getDb } from '@/server/db/client';
import { getProjectSummary, listProjectGroups } from '@/server/projects/repository';
import { formatCost, formatTokens } from '@/shared/formatters';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = getDb();
  const projects = listProjectGroups(db, { publicOnly: true }).map((group) => getProjectSummary(db, group.slug, 'allTime')!);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Badge variant="secondary">토큰 관측</Badge>
        <h1 className="text-3xl font-bold tracking-tight">프로젝트</h1>
        <p className="text-sm text-muted-foreground">token-monitor로 수집한 프로젝트별 AI 토큰 사용량입니다.</p>
      </div>
      {projects.length === 0 ? (
        <Card>
          <CardContent className="pt-5 text-sm text-muted-foreground">
          아직 공개된 프로젝트가 없습니다. <Link href="/admin" className="underline">관리자 페이지</Link>에서 프로젝트를 만들어 보세요.
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.slug}>
              <Link
                href={`/p/${project.slug}`}
                className="block rounded-xl outline-none transition focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Card className="h-full transition-colors hover:border-primary/70 hover:bg-card/90">
                  <CardHeader>
                    <CardTitle>{project.name}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <div className="text-muted-foreground">토큰</div>
                        <div className="text-xl font-bold text-primary">{formatTokens(project.tokens)}</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">비용</div>
                        <div className="text-xl font-bold">{formatCost(project.costUsd)}</div>
                      </div>
                      {project.models[0] && (
                        <div className="col-span-2 min-w-0">
                          <div className="text-muted-foreground">주요 모델</div>
                          <div className="truncate text-base font-semibold">{project.models[0].model}</div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
