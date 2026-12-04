'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { api } from './api';
import { formatTokens } from '@/shared/formatters';
import { slugify } from '@/shared/projectKey';
import type { AdminProjectInfo } from '@/server/projects/repository';
import type { DiscoveredFolder } from '@/shared/types';

export type AdminProject = AdminProjectInfo;

type Editor = { mode: 'create' } | { mode: 'edit'; slug: string };

export function ProjectGroupManager({
  projects,
  folders,
  onChanged,
  onOpenBanner
}: {
  projects: AdminProject[];
  folders: DiscoveredFolder[];
  onChanged: () => Promise<void> | void;
  onOpenBanner: (slug: string) => void;
}) {
  const [editor, setEditor] = useState<Editor>({ mode: 'create' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [filter, setFilter] = useState('');
  const [showAssigned, setShowAssigned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const editingSlug = editor.mode === 'edit' ? editor.slug : null;

  const visibleFolders = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return folders.filter((folder) => {
      if (needle && !folder.key.includes(needle) && !folder.label.toLowerCase().includes(needle)) return false;
      if (!showAssigned && folder.groupSlug && folder.groupSlug !== editingSlug && !selected.has(folder.key)) return false;
      return true;
    });
  }, [folders, filter, showAssigned, editingSlug, selected]);

  function resetEditor() {
    setEditor({ mode: 'create' });
    setSelected(new Set());
    setName('');
    setSlug('');
    setIsPublic(false);
    setError(null);
  }

  function startEdit(project: AdminProject) {
    setEditor({ mode: 'edit', slug: project.slug });
    setSelected(new Set(project.folders.map((f) => f.key)));
    setName(project.name);
    setSlug(project.slug);
    setIsPublic(project.isPublic);
    setError(null);
  }

  function toggleFolder(key: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    if (editor.mode === 'create' && !name) {
      const folder = folders.find((f) => f.key === key);
      if (folder) setName(folder.label);
    }
  }

  async function run(action: () => Promise<unknown>) {
    setPending(true);
    setError(null);
    try {
      await action();
      await onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setPending(false);
    }
  }

  async function save() {
    const body = JSON.stringify({ name, slug: slug || undefined, isPublic, folders: [...selected] });
    const ok = await run(() =>
      editor.mode === 'create'
        ? api('/api/admin/projects', { method: 'POST', body })
        : api(`/api/admin/projects/${encodeURIComponent(editor.slug)}`, { method: 'PATCH', body })
    );
    if (ok) resetEditor();
  }

  async function togglePublic(project: AdminProject) {
    await run(() =>
      api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: !project.isPublic })
      })
    );
  }

  async function remove(project: AdminProject) {
    if (!window.confirm(`"${project.name}" 프로젝트를 삭제할까요? 사용량 데이터는 유지되고, 폴더는 미지정 상태가 됩니다.`)) return;
    await run(() => api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, { method: 'DELETE' }));
    if (editingSlug === project.slug) resetEditor();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>프로젝트</CardTitle>
        </CardHeader>
        <CardContent>
        {projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">아직 프로젝트가 없습니다. 아래에서 폴더를 선택해 만들어 보세요.</p>
        ) : (
          <ul className="divide-y divide-border">
            {projects.map((project) => (
              <li key={project.slug} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {project.name} <span className="text-xs text-muted-foreground">/{project.slug}</span>
                  </div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">
                    {formatTokens(project.allTimeTokens)} 토큰 · {project.folders.map((f) => f.label).join(', ')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={project.isPublic}
                      onChange={() => togglePublic(project)}
                      disabled={pending}
                      className="accent-primary"
                    />
                    세부 정보 공개
                  </label>
                  <Button asChild variant="outline" size="sm">
                  <Link href={`/p/${project.slug}`}>
                    보기
                  </Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onOpenBanner(project.slug)}
                    variant="outline"
                    size="sm"
                  >
                    배너
                  </Button>
                  <Button
                    type="button"
                    onClick={() => startEdit(project)}
                    variant="outline"
                    size="sm"
                  >
                    수정
                  </Button>
                  <Button
                    type="button"
                    onClick={() => remove(project)}
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                  >
                    삭제
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>
            {editor.mode === 'create' ? '폴더로 프로젝트 만들기' : `“${editingSlug}” 수정`}
          </CardTitle>
          {editor.mode === 'edit' && (
            <Button type="button" onClick={resetEditor} variant="ghost" size="sm">
              수정 취소
            </Button>
          )}
        </CardHeader>
        <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          token-monitor는 작업 폴더 이름별로 프로젝트를 따로 집계합니다 (대소문자는 구분하지 않음). 이름을 바꿨거나 다시
          클론한 저장소처럼 같은 프로젝트에 속하는 폴더를 모두 선택하면 통계가 하나로 합쳐집니다.
        </p>

        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="프로젝트 이름"
            aria-label="프로젝트 이름"
          />
          <Input
            value={slug}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
            placeholder={`슬러그 (${slugify(name) || '자동'})`}
            aria-label="슬러그"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              className="accent-primary"
            />
            세부 정보 공개
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="폴더 검색…"
            className="min-w-0 flex-1"
          />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={showAssigned} onChange={(event) => setShowAssigned(event.target.checked)} />
            다른 프로젝트에 속한 폴더도 표시
          </label>
        </div>

        <div className="mt-3 max-h-96 overflow-y-auto rounded-md border border-border">
          <Table>
            <TableHeader className="sticky top-0 bg-card text-xs">
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>폴더</TableHead>
                <TableHead className="text-right">전체 기간</TableHead>
                <TableHead className="text-right">최근 30일</TableHead>
                <TableHead>마지막 활동</TableHead>
                <TableHead>프로젝트</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleFolders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    {folders.length === 0
                      ? '아직 발견된 폴더가 없습니다. 먼저 동기화를 실행하세요.'
                      : filter.trim()
                        ? '일치하는 폴더가 없습니다.'
                        : '모든 폴더가 이미 프로젝트에 속해 있습니다. 위의 체크박스로 표시할 수 있습니다.'}
                  </TableCell>
                </TableRow>
              )}
              {visibleFolders.map((folder) => {
                const lockedBy = folder.groupSlug && folder.groupSlug !== editingSlug ? folder.groupSlug : null;
                return (
                  <TableRow key={folder.key}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selected.has(folder.key)}
                        disabled={Boolean(lockedBy)}
                        onChange={() => toggleFolder(folder.key)}
                        aria-label={`${folder.label} 선택`}
                        className="accent-primary"
                      />
                    </TableCell>
                    <TableCell>
                      {folder.label}
                      {folder.label !== folder.key && <span className="ml-2 text-xs text-muted-foreground">{folder.key}</span>}
                    </TableCell>
                    <TableCell className="text-right">{formatTokens(folder.allTimeTokens)}</TableCell>
                    <TableCell className="text-right">{formatTokens(folder.last30Tokens)}</TableCell>
                    <TableCell className="text-muted-foreground">{folder.lastActiveDate ?? '—'}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {folder.groupSlug ? <Badge variant="secondary">{folder.groupSlug}</Badge> : '—'}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">폴더 {selected.size}개 선택됨</span>
          <Button
            type="button"
            onClick={save}
            disabled={pending || selected.size === 0 || !name.trim()}
          >
            {editor.mode === 'create' ? '프로젝트 만들기' : '변경사항 저장'}
          </Button>
        </div>
        </CardContent>
      </Card>
    </div>
  );
}
