'use client';

import { Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { slugify } from '@/shared/projectKey';
import type { DiscoveredFolder } from '@/shared/types';
import { api, ApiError } from './api';
import { FolderPicker, FolderTotal, type FolderPickerValue } from './FolderPicker';
import { selectedTotal } from './folderPicker';
import { fieldForError, type ProjectErrorField } from './projectErrors';
import { slugFieldState } from './slugField';

/** 폴더가 없을 때 팝업 안에서 바로 Hub 동기화를 돌리는 안내. 모달 뒤의 동기화 줄은 누를 수 없다. */
function EmptyFoldersHint({ onSynced }: { onSynced?: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function syncNow() {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ report: { ok: boolean; error?: string } }>('/api/admin/sync', { method: 'POST' });
      if (!result.report.ok) setError(result.report.error ?? '동기화에 실패했습니다');
      onSynced?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <div data-slot="empty-folders-hint" className="flex flex-col items-center gap-3 px-2 py-7 text-center">
      <p className="text-sm text-dim">
        아직 동기화된 폴더가 없습니다.
        <br />
        Hub에서 폴더를 불러오면 여기에 나타납니다.
      </p>
      <Button type="button" variant="outline" size="sm" onClick={syncNow} disabled={pending}>
        {pending ? '동기화 중…' : '지금 동기화'}
      </Button>
      <FieldError>{error ?? undefined}</FieldError>
    </div>
  );
}

const EMPTY_VALUE: FolderPickerValue = { selected: [], moveFrom: [] };

function FieldError({ children }: { children: string | undefined }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs text-destructive">
      {children}
    </p>
  );
}

/** 새 프로젝트 팝업의 본문. 이름·주소·폴더를 받아 만들고, 성공하면 새 슬러그를 알린다. */
export function CreateProjectForm({
  folders,
  todayKey,
  onCreated,
  onCancel,
  onSynced
}: {
  folders: DiscoveredFolder[];
  todayKey: string;
  onCreated: (slug: string) => void;
  onCancel: () => void;
  /** 팝업 안에서 동기화가 끝났을 때(폴더 목록을 다시 불러오라는 신호). */
  onSynced?: () => void;
}) {
  const nameId = useId();
  const [name, setName] = useState('');
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const [value, setValue] = useState<FolderPickerValue>(EMPTY_VALUE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ field: ProjectErrorField; message: string } | null>(null);

  const total = selectedTotal(folders, value.selected);
  const slug = slugFieldState(name, customSlug);
  const canSubmit = name.trim() !== '' && slug.valid && value.selected.length > 0 && !submitting;
  const errorFor = (field: ProjectErrorField) => (error?.field === field ? error.message : undefined);

  function changeFolders(next: FolderPickerValue) {
    // 이름이 비어 있을 때 첫 폴더를 고르면 그 라벨을 이름으로 쓴다.
    if (name.trim() === '' && value.selected.length === 0 && next.selected.length === 1) {
      setName(folders.find((folder) => folder.key === next.selected[0])?.label ?? '');
    }
    setValue(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const { project } = await api<{ project: { slug: string } }>('/api/admin/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          slug: customSlug?.trim() || undefined,
          folders: value.selected,
          moveFrom: value.moveFrom
        })
      });
      onCreated(project.slug);
    } catch (err) {
      const field = fieldForError(err instanceof ApiError ? err.code : undefined);
      setError({ field, message: err instanceof Error ? err.message : '프로젝트를 만들지 못했습니다' });
      if (field === 'slug' && customSlug === null) setCustomSlug(slugify(name));
      setSubmitting(false);
    }
  }

  return (
    <form data-slot="create-project-form" onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="grid gap-x-4 gap-y-3 border-b border-border px-6 pb-4 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={nameId} className="mb-1.5 block text-xs text-dim">
            이름
          </label>
          <Input
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="첫 폴더를 고르면 자동으로 채워집니다"
            aria-invalid={errorFor('name') ? true : undefined}
          />
          <FieldError>{errorFor('name')}</FieldError>
        </div>
        <div className="sm:pt-[22px]">
          {!slug.open ? (
            <div className="flex h-9 items-center gap-1.5 text-[13px] text-dim">
              주소
              <code className="rounded-md border border-border bg-panel-2 px-2 py-0.5 text-ink">/{slugify(name) || '…'}</code>
              <button
                type="button"
                aria-label="주소 직접 입력"
                onClick={() => setCustomSlug(slugify(name))}
                className="grid size-7 cursor-pointer place-items-center rounded-[7px] text-faint transition-colors outline-none hover:bg-panel-2 hover:text-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <Pencil className="size-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex h-9 items-center gap-1.5 text-[13px] text-dim sm:w-52">
              <span>/</span>
              <Input
                value={customSlug ?? ''}
                onChange={(event) => setCustomSlug(event.target.value.toLowerCase())}
                onBlur={() => {
                  // 이름에서 주소를 만들 수 없으면 비어 있어도 닫지 않는다.
                  if (customSlug !== null && customSlug.trim() === '' && !slug.needsAddress) setCustomSlug(null);
                }}
                placeholder="영문 소문자·숫자·-"
                aria-label="주소"
                aria-invalid={errorFor('slug') || slug.needsAddress ? true : undefined}
                autoFocus={customSlug !== null}
              />
            </div>
          )}
          {slug.open && slug.needsAddress && !errorFor('slug') && (
            <p className="mt-1.5 text-xs text-dim">이름에서 주소를 만들 수 없습니다. 영문 주소를 입력하세요.</p>
          )}
          <FieldError>{errorFor('slug')}</FieldError>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col px-6 pt-4 pb-3">
        <FolderPicker
          folders={folders}
          value={value}
          onChange={changeFolders}
          editingSlug={null}
          todayKey={todayKey}
          emptyHint={<EmptyFoldersHint onSynced={onSynced} />}
        />
        <FieldError>{errorFor('folders')}</FieldError>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-4">
        <div>
          <FolderTotal tokens={total} />
          <FieldError>{errorFor('form')}</FieldError>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            취소
          </Button>
          <Button type="submit" disabled={!canSubmit}>
            프로젝트 만들기
          </Button>
        </div>
      </div>
    </form>
  );
}

export function CreateProjectDialog({
  open,
  onOpenChange,
  folders,
  todayKey
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: DiscoveredFolder[];
  todayKey: string;
}) {
  const router = useRouter();
  // 열 때마다 새 폼이 되도록 열린 횟수를 key로 쓴다.
  const [opened, setOpened] = useState(open ? 1 : 0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpened((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>새 프로젝트</DialogTitle>
          <DialogDescription>폴더를 골라 프로젝트를 만듭니다. 아이콘과 공개 설정은 만든 뒤 정합니다.</DialogDescription>
        </DialogHeader>
        <CreateProjectForm
          key={opened}
          folders={folders}
          todayKey={todayKey}
          onCancel={() => onOpenChange(false)}
          onSynced={() => router.refresh()}
          onCreated={(slug) => {
            onOpenChange(false);
            router.push(`/admin/p/${slug}`);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
