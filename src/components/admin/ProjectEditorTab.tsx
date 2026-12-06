'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Panel } from '@/components/project/Panel';
import { api, removeIcon, uploadIcon } from './api';
import type { AdminProject } from './adminTabs';
import { DetailVisibilityFields } from './DetailVisibilityFields';
import { editorRefillMode, formFor, resyncEditorForm, sameForm, type EditorForm, type EditorTarget } from './editorForm';
import { IconField, type PendingIcon } from './IconField';
import { formatTokens } from '@/shared/formatters';
import { slugify } from '@/shared/projectKey';
import type { DiscoveredFolder, ProjectGroupInfo } from '@/shared/types';

/** 폴더를 골라 프로젝트를 만들거나 고치는 탭. `editingSlug`가 null이면 새 프로젝트다. */
export function ProjectEditorTab({
  projects,
  folders,
  editingSlug,
  editRequest,
  onSaved,
  onCancel
}: {
  projects: AdminProject[];
  folders: DiscoveredFolder[];
  editingSlug: string | null;
  /** "수정"이나 "새 프로젝트"를 누를 때마다 늘어나는 값. 같은 프로젝트라도 폼을 새로 채운다. */
  editRequest: number;
  onSaved: (slug: string, previousSlug: string | null) => Promise<void> | void;
  onCancel: () => void;
}) {
  const editing = editingSlug ? (projects.find((p) => p.slug === editingSlug) ?? null) : null;
  const [form, setForm] = useState<EditorForm>(() => formFor(editing));
  // 폼을 채울 때 쓴 프로젝트 값. 밖에서 값이 바뀌면 건드리지 않은 항목만 맞춘다.
  const [baseline, setBaseline] = useState<EditorForm>(() => formFor(editing));
  const [icon, setIcon] = useState<PendingIcon>({ kind: 'none' });
  const [filter, setFilter] = useState('');
  const [showAssigned, setShowAssigned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [iconError, setIconError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // 폼을 마지막으로 채운 대상과, 방금 저장해서 바뀐 대상을 기억한다.
  const [filled, setFilled] = useState<EditorTarget>({ slug: editingSlug, request: editRequest });
  const [savedSlug, setSavedSlug] = useState<string | null>(null);

  const latest = formFor(editing);
  const mode = editorRefillMode(filled, { slug: editingSlug, request: editRequest }, savedSlug);
  if (mode !== 'keep') {
    // 다른 프로젝트를 고르거나 "수정"을 다시 누르면 그 프로젝트의 현재 값으로 다시 채운다.
    setFilled({ slug: editingSlug, request: editRequest });
    setForm(latest);
    setBaseline(latest);
    setSavedSlug(null);
    // 직접 저장해서 대상이 바뀐 경우(생성, 슬러그 변경)에는 대기 중인 이미지와 저장 결과 문구를 남긴다.
    if (mode === 'reset') {
      setIcon({ kind: 'none' });
      setError(null);
      setIconError(null);
      setNotice(null);
    }
  } else if (!sameForm(latest, baseline)) {
    // 목록에서 공개를 바꾸는 등 편집 중인 프로젝트 값이 바뀌었다.
    setForm(resyncEditorForm(form, baseline, latest));
    setBaseline(latest);
  }

  const { selected, name, slug, isPublic, detailVisibility } = form;
  const isCreate = editingSlug === null;

  const visibleFolders = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return folders.filter((folder) => {
      if (needle && !folder.key.includes(needle) && !folder.label.toLowerCase().includes(needle)) return false;
      if (!showAssigned && folder.projects[0]?.slug && folder.projects[0]?.slug !== editingSlug && !selected.has(folder.key)) return false;
      return true;
    });
  }, [folders, filter, showAssigned, editingSlug, selected]);

  function update(patch: Partial<EditorForm>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function toggleFolder(key: string) {
    setForm((current) => {
      const next = new Set(current.selected);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      let nextName = current.name;
      if (isCreate && !current.name) {
        const folder = folders.find((f) => f.key === key);
        if (folder) nextName = folder.label;
      }
      return { ...current, selected: next, name: nextName };
    });
  }

  async function save() {
    setPending(true);
    setError(null);
    setIconError(null);
    setNotice(null);
    const body = JSON.stringify({ name, slug: slug || undefined, isPublic, folders: [...selected], detailVisibility });
    let saved: ProjectGroupInfo;
    try {
      const result = await (editingSlug === null
        ? api<{ project: ProjectGroupInfo }>('/api/admin/projects', { method: 'POST', body })
        : api<{ project: ProjectGroupInfo }>(`/api/admin/projects/${encodeURIComponent(editingSlug)}`, {
            method: 'PATCH',
            body
          }));
      saved = result.project;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPending(false);
      return;
    }

    // 프로젝트는 이미 저장됐으므로, 이미지 처리만 실패하면 오류 문구만 보여준다.
    let failure: string | null = null;
    try {
      if (icon.kind === 'file') await uploadIcon(saved.slug, icon.file);
      else if (icon.kind === 'remove') await removeIcon(saved.slug);
    } catch (err) {
      failure = err instanceof Error ? err.message : String(err);
    }

    setSavedSlug(saved.slug);
    if (!failure) setIcon({ kind: 'none' });
    try {
      await onSaved(saved.slug, editingSlug);
    } finally {
      setPending(false);
    }
    if (failure) setIconError(`프로젝트는 저장했지만 대표 이미지를 바꾸지 못했습니다. ${failure}`);
    else setNotice(isCreate ? '프로젝트를 만들었습니다.' : '변경사항을 저장했습니다.');
  }

  return (
    <Panel
      title={isCreate ? '폴더로 프로젝트 만들기' : `“${editingSlug}” 수정`}
      description="token-monitor는 작업 폴더 이름별로 프로젝트를 따로 집계합니다 (대소문자는 구분하지 않음). 이름을 바꿨거나 다시 클론한 저장소처럼 같은 프로젝트에 속하는 폴더를 모두 선택하면 통계가 하나로 합쳐집니다."
      right={
        !isCreate && (
          <Button type="button" onClick={onCancel} variant="ghost" size="sm">
            수정 취소
          </Button>
        )
      }
    >
      <IconField
        key={editingSlug ?? ''}
        name={name}
        slug={editing?.slug ?? null}
        iconUpdatedAt={editing?.iconUpdatedAt ?? null}
        pending={icon}
        onChange={(next) => {
          setIcon(next);
          setIconError(null);
        }}
        error={iconError}
      />

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Input value={name} onChange={(event) => update({ name: event.target.value })} placeholder="프로젝트 이름" aria-label="프로젝트 이름" />
        <Input
          value={slug}
          onChange={(event) => update({ slug: event.target.value.toLowerCase() })}
          placeholder={`슬러그 (${slugify(name) || '자동'})`}
          aria-label="슬러그"
        />
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={isPublic} onCheckedChange={(checked) => update({ isPublic: checked })} />
          세부 정보 공개
        </label>
      </div>

      <DetailVisibilityFields value={detailVisibility} disabled={!isPublic} onChange={(next) => update({ detailVisibility: next })} />

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="폴더 검색…" className="min-w-0 flex-1" />
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={showAssigned}
            onChange={(event) => setShowAssigned(event.target.checked)}
            className="accent-primary"
          />
          다른 프로젝트에 속한 폴더도 표시
        </label>
      </div>

      <div className="mt-3 max-h-96 overflow-y-auto rounded-md border border-border">
        <Table>
          <TableHeader className="sticky top-0 bg-panel-2 text-xs">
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
              const lockedBy = folder.projects[0]?.slug && folder.projects[0]?.slug !== editingSlug ? folder.projects[0]?.slug : null;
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
                  <TableCell className="text-right tabular-nums">{formatTokens(folder.allTimeTokens)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatTokens(folder.last30Tokens)}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{folder.lastActiveDate ?? '—'}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {folder.projects[0]?.slug ? <Badge variant="secondary">{folder.projects[0]?.slug}</Badge> : '—'}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      {notice && <p className="mt-3 text-sm text-muted-foreground">{notice}</p>}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">폴더 {selected.size}개 선택됨</span>
        <Button type="button" onClick={save} disabled={pending || selected.size === 0 || !name.trim()}>
          {isCreate ? '프로젝트 만들기' : '변경사항 저장'}
        </Button>
      </div>
    </Panel>
  );
}
