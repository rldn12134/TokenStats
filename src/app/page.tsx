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
        <h1 className="text-2xl font-bold">Projects</h1>
        <p className="mt-1 text-sm text-dim">AI token usage per project, collected by token-monitor.</p>
      </div>
      {projects.length === 0 ? (
        <p className="rounded-lg border border-edge bg-panel p-6 text-sm text-dim">
          No public projects yet. Create one from the <Link href="/admin" className="underline">admin page</Link>.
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
                    <div className="text-dim">Tokens</div>
                    <div className="text-lg font-bold text-brand">{formatTokens(project.tokens)}</div>
                  </div>
                  <div>
                    <div className="text-dim">Cost</div>
                    <div className="text-lg font-bold">{formatCost(project.costUsd)}</div>
                  </div>
                  {project.models[0] && (
                    <div className="min-w-0">
                      <div className="text-dim">Top model</div>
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
