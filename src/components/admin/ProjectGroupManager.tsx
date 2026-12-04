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
    if (!window.confirm(`Delete project "${project.name}"? Usage data is kept and folders become unassigned.`)) return;
    await run(() => api(`/api/admin/projects/${encodeURIComponent(project.slug)}`, { method: 'DELETE' }));
    if (editingSlug === project.slug) resetEditor();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-edge bg-panel p-5">
        <h2 className="mb-4 font-semibold">Projects</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-dim">No projects yet. Select folders below to create one.</p>
        ) : (
          <ul className="divide-y divide-edge">
            {projects.map((project) => (
              <li key={project.slug} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {project.name} <span className="text-xs text-dim">/{project.slug}</span>
                  </div>
                  <div className="mt-1 truncate text-xs text-dim">
                    {formatTokens(project.allTimeTokens)} tokens · {project.folders.map((f) => f.label).join(', ')}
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
                    Public details
                  </label>
                  <Link href={`/p/${project.slug}`} className="rounded-md border border-edge px-2 py-1 hover:border-brand">
                    View
                  </Link>
                  <button
                    type="button"
                    onClick={() => onOpenBanner(project.slug)}
                    className="rounded-md border border-edge px-2 py-1 hover:border-brand"
                  >
                    Banner
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(project)}
                    className="rounded-md border border-edge px-2 py-1 hover:border-brand"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(project)}
                    className="rounded-md border border-edge px-2 py-1 text-red-400 hover:border-red-400"
                  >
                    Delete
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
            {editor.mode === 'create' ? 'Create a project from folders' : `Edit “${editingSlug}”`}
          </h2>
          {editor.mode === 'edit' && (
            <button type="button" onClick={resetEditor} className="text-sm text-dim hover:text-ink">
              Cancel editing
            </button>
          )}
        </div>
        <p className="mb-4 text-sm text-dim">
          token-monitor tracks each working folder separately (case-insensitively). Select every folder that belongs to
          the same project — e.g. a renamed or re-cloned repository — to merge their statistics.
        </p>

        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Project name"
            className="rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value.toLowerCase())}
            placeholder={`Slug (${slugify(name) || 'auto'})`}
            className="rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setIsPublic(event.target.checked)}
              className="accent-[#39d353]"
            />
            Public details
          </label>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter folders…"
            className="min-w-0 flex-1 rounded-md border border-edge bg-canvas px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-dim">
            <input type="checkbox" checked={showAssigned} onChange={(event) => setShowAssigned(event.target.checked)} />
            Show folders assigned to other projects
          </label>
        </div>

        <div className="mt-3 max-h-96 overflow-y-auto rounded-md border border-edge">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-panel text-xs text-dim">
              <tr>
                <th className="w-8 px-3 py-2" />
                <th className="px-3 py-2 font-normal">Folder</th>
                <th className="px-3 py-2 text-right font-normal">All time</th>
                <th className="px-3 py-2 text-right font-normal">Last 30d</th>
                <th className="px-3 py-2 font-normal">Last active</th>
                <th className="px-3 py-2 font-normal">Project</th>
              </tr>
            </thead>
            <tbody>
              {visibleFolders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-dim">
                    {folders.length === 0 ? 'No folders discovered yet. Run a sync first.' : 'No matching folders.'}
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
                        aria-label={`Select ${folder.label}`}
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
          <span className="text-sm text-dim">{selected.size} folder(s) selected</span>
          <button
            type="button"
            onClick={save}
            disabled={pending || selected.size === 0 || !name.trim()}
            className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
          >
            {editor.mode === 'create' ? 'Create project' : 'Save changes'}
          </button>
        </div>
      </section>
    </div>
  );
}
