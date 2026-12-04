'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api } from './api';
import { formatTokens } from '@/shared/formatters';
import { slugify } from '@/shared/projectKey';
import type { DiscoveredFolder, ProjectGroupInfo } from '@/shared/types';

export type AdminProject = ProjectGroupInfo & { allTimeTokens: number; allTimeCostUsd: number };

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
      <section className="rounded-lg border border-edge bg-panel p-5">
        <h2 className="mb-4 font-semibold">프로젝트</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-dim">아직 프로젝트가 없습니다. 아래에서 폴더를 선택해 만들어 보세요.</p>
        ) : (
          <ul className="divide-y divide-edge">
            {projects.map((project) => (
              <li key={project.slug} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {project.name} <span className="text-xs text-dim">/{project.slug}</span>
                  </div>
                  <div className="mt-1 truncate text-xs text-dim">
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
                      className="accent-[#39d353]"
                    />
                    세부 정보 공개
                  </label>
                  <Link href={`/p/${project.slug}`} className="rounded-md border border-edge px-2 py-1 hover:border-brand">
                    보기
                  </Link>
                  <button
                    type="button"
                    onClick={() => onOpenBanner(project.slug)}
                    className="rounded-md border border-edge px-2 py-1 hover:border-brand"
                  >
                    배너
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(project)}
                    className="rounded-md border border-edge px-2 py-1 hover:border-brand"
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(project)}
                    className="rounded-md border border-edge px-2 py-1 text-red-400 hover:border-red-400"
                  >
                    삭제
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-edge bg-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">
            {editor.mode === 'create' ? '폴더로 프로젝트 만들기' : `“${editingSlug}” 수정`}
          </h2>
          {editor.mode === 'edit' && (
            <button type="button" onClick={resetEditor} className="text-sm text-dim hover:text-ink">
              수정 취소
            </button>
          )}
        </div>
        <p className="mb-4 text-sm text-dim">
          token-monitor는 작업 폴더 이름별로 프로젝트를 따로 집계합니다 (대소문자는 구분하지 않음). 이름을 바꿨거나 다시
          클론한 저장소처럼 같은 프로젝트에 속하는 폴더를 모두 선택하면 통계가 하나로 합쳐집니다.
        </p>

        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="프로젝트 이름"
            aria-label="프로젝트 이름"
            className="rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
            placeholder={`슬러그 (${slugify(name) || '자동'})`}
            aria-label="슬러그"
            className="rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              className="accent-[#39d353]"
            />
            세부 정보 공개
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="폴더 검색…"
            className="min-w-0 flex-1 rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-dim">
            <input type="checkbox" checked={showAssigned} onChange={(event) => setShowAssigned(event.target.checked)} />
            다른 프로젝트에 속한 폴더도 표시
          </label>
        </div>

        <div className="mt-3 max-h-96 overflow-y-auto rounded-md border border-edge">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-panel text-xs text-dim">
              <tr>
                <th className="w-8 px-3 py-2" />
                <th className="px-3 py-2 font-normal">폴더</th>
                <th className="px-3 py-2 text-right font-normal">전체 기간</th>
                <th className="px-3 py-2 text-right font-normal">최근 30일</th>
                <th className="px-3 py-2 font-normal">마지막 활동</th>
                <th className="px-3 py-2 font-normal">프로젝트</th>
              </tr>
            </thead>
            <tbody>
              {visibleFolders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-dim">
                    {folders.length === 0
                      ? '아직 발견된 폴더가 없습니다. 먼저 동기화를 실행하세요.'
                      : filter.trim()
                        ? '일치하는 폴더가 없습니다.'
                        : '모든 폴더가 이미 프로젝트에 속해 있습니다. 위의 체크박스로 표시할 수 있습니다.'}
                  </td>
                </tr>
              )}
              {visibleFolders.map((folder) => {
                const lockedBy = folder.groupSlug && folder.groupSlug !== editingSlug ? folder.groupSlug : null;
                return (
                  <tr key={folder.key} className="border-t border-edge">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selected.has(folder.key)}
                        disabled={Boolean(lockedBy)}
                        onChange={() => toggleFolder(folder.key)}
                        aria-label={`${folder.label} 선택`}
                        className="accent-[#39d353]"
                      />
                    </td>
                    <td className="px-3 py-2">
                      {folder.label}
                      {folder.label !== folder.key && <span className="ml-2 text-xs text-dim">{folder.key}</span>}
                    </td>
                    <td className="px-3 py-2 text-right">{formatTokens(folder.allTimeTokens)}</td>
                    <td className="px-3 py-2 text-right">{formatTokens(folder.last30Tokens)}</td>
                    <td className="px-3 py-2 text-dim">{folder.lastActiveDate ?? '—'}</td>
                    <td className="px-3 py-2 text-dim">{folder.groupSlug ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-sm text-dim">폴더 {selected.size}개 선택됨</span>
          <button
            type="button"
            onClick={save}
            disabled={pending || selected.size === 0 || !name.trim()}
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            {editor.mode === 'create' ? '프로젝트 만들기' : '변경사항 저장'}
          </button>
        </div>
      </section>
    </div>
  );
}
