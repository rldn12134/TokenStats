'use client';

import { useState } from 'react';
import { AppLink } from '@/components/nav/AppLink';
import { ProjectIcon } from '@/components/ProjectIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from './api';
import { filterAdminProjects, type AdminProject } from './adminTabs';
import { DeleteProjectDialog } from './DeleteProjectDialog';
import { formatTokens } from '@/shared/formatters';

/** 프로젝트 목록 탭. 검색, 공개 전환, 삭제와 다른 탭으로 가는 버튼을 둔다. */
export function ProjectListTab({
  projects,
  onChanged,
  onEdit,
  onCreate,
  onOpenBanner
}: {
  projects: AdminProject[];
  onChanged: () => Promise<void> | void;
  onEdit: (slug: string) => void;
  onCreate: () => void;
  onOpenBanner: (slug: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<AdminProject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const visible = filterAdminProjects(projects, query);

  async function run(action: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await action();
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  function togglePublic(project: AdminProject) {
    return run(() =>
      api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: !project.isPublic })
      })
    );
  }

  function remove(project: AdminProject) {
    setDeleting(null);
    return run(() => api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, { method: 'DELETE' }));
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="프로젝트 검색"
          aria-label="프로젝트 검색"
          className="w-full sm:w-72"
        />
        <Button type="button" onClick={onCreate}>
          새 프로젝트
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <section data-slot="panel" className="rounded-[14px] border border-border bg-panel px-5 pt-1.5 pb-3">
        {projects.length === 0 ? (
          <p className="pt-3.5 pb-2 text-sm text-muted-foreground">
            아직 프로젝트가 없습니다. 프로젝트 편집 탭에서 폴더를 선택해 만들어 보세요.
          </p>
        ) : visible.length === 0 ? (
          <p className="pt-3.5 pb-2 text-sm text-muted-foreground">일치하는 프로젝트가 없습니다.</p>
        ) : (
          <div className="-mx-5">
            {/* 표 줄은 패널 양끝까지 채우고, 첫 열과 끝 열만 패널 여백(px-5)을 둬 글자가 가장자리 여백에 맞게 한다. */}
            <Table className="[&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
              <TableHeader className="text-xs">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-faint">프로젝트</TableHead>
                  <TableHead className="text-faint">폴더</TableHead>
                  <TableHead className="text-right text-faint">전체 토큰</TableHead>
                  <TableHead className="text-faint">세부 정보 공개</TableHead>
                  <TableHead className="text-right text-faint">관리</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((project) => (
                  <TableRow key={project.slug}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProjectIcon name={project.name} slug={project.slug} iconUpdatedAt={project.iconUpdatedAt} size={32} />
                        <div className="min-w-0">
                          <div className="font-semibold">{project.name}</div>
                          <div className="text-xs text-faint">/{project.slug}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground">
                      {project.folders.map((f) => f.label).join(', ')}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatTokens(project.allTimeTokens)}</TableCell>
                    <TableCell>
                      <Switch
                        checked={project.isPublic}
                        onCheckedChange={() => togglePublic(project)}
                        disabled={pending}
                        aria-label={`${project.name} 세부 정보 공개`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        <Button asChild variant="outline" size="sm">
                          <AppLink href={`/p/${project.slug}`}>보기</AppLink>
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => onOpenBanner(project.slug)}>
                          배너
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => onEdit(project.slug)}>
                          수정
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeleting(project)}
                          disabled={pending}
                          className="text-destructive hover:text-destructive"
                        >
                          삭제
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <DeleteProjectDialog
        project={deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        onConfirm={remove}
      />
    </div>
  );
}
