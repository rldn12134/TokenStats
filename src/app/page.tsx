import Link from 'next/link';
import { getDb } from '@/server/db/client';
import { getProjectSummary, listProjectGroups } from '@/server/projects/repository';
import { formatCost, formatTokens } from '@/shared/formatters';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = getDb();
  const projects = listProjectGroups(db, { publicOnly: true }).map((group) => getProjectSummary(db, group.slug, 'allTime')!);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">프로젝트</h1>
        <p className="mt-1 text-sm text-dim">token-monitor로 수집한 프로젝트별 AI 토큰 사용량입니다.</p>
      </div>
      {projects.length === 0 ? (
        <p className="rounded-lg border border-edge bg-panel p-6 text-sm text-dim">
          아직 공개된 프로젝트가 없습니다. <Link href="/admin" className="underline">관리자 페이지</Link>에서 프로젝트를 만들어 보세요.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <li key={project.slug}>
              <Link
                href={`/p/${project.slug}`}
                className="block rounded-lg border border-edge bg-panel p-5 transition hover:border-brand"
              >
                <div className="font-semibold">{project.name}</div>
                <div className="mt-3 flex gap-6 text-sm">
                  <div>
                    <div className="text-dim">토큰</div>
                    <div className="text-lg font-bold text-brand">{formatTokens(project.tokens)}</div>
                  </div>
                  <div>
                    <div className="text-dim">비용</div>
                    <div className="text-lg font-bold">{formatCost(project.costUsd)}</div>
                  </div>
                  {project.models[0] && (
                    <div className="min-w-0">
                      <div className="text-dim">주요 모델</div>
                      <div className="truncate text-lg font-bold">{project.models[0].model}</div>
                    </div>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
