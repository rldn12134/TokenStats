'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Panel } from '@/components/project/Panel';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { DiscoveredFolder, ProjectGroupInfo } from '@/shared/types';
import { api, ApiError, removeIcon, uploadIcon } from '../api';
import { DeleteProjectDialog } from '../DeleteProjectDialog';
import { FolderPicker, FolderTotal } from '../FolderPicker';
import { selectedTotal } from '../folderPicker';
import { IconField } from '../IconField';
import { fieldForError, type ProjectErrorField } from '../projectErrors';
import { generalFormFor, generalPatch, isGeneralDirty, postSaveOutcome, type GeneralForm } from './generalForm';
import { SaveBar } from './SaveBar';

const iconErrorKey = (slug: string) => `tokenstats:icon-error:${slug}`;

/** 저장 뒤 새로 고침(또는 주소 이동)으로 폼이 다시 만들어져도 안내가 남도록 한 번만 읽을 값을 맡겨 둔다. */
function stashIconError(slug: string, message: string) {
  try {
    sessionStorage.setItem(iconErrorKey(slug), message);
  } catch {
    // 저장소를 쓸 수 없으면 안내만 놓친다.
  }
}

function takeIconError(slug: string): string | null {
  try {
    const message = sessionStorage.getItem(iconErrorKey(slug));
    if (message !== null) sessionStorage.removeItem(iconErrorKey(slug));
    return message;
  } catch {
    return null;
  }
}

type FieldErrors = Partial<Record<ProjectErrorField, string>>;

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1.5 text-xs text-destructive">
      {message}
    </p>
  ) : null;
}

/** 프로젝트 수정 ① 기본 정보. 바뀐 것이 있으면 아래에 저장 막대가 올라온다. */
export function GeneralSettings({
  project,
  folders,
  todayKey
}: {
  project: ProjectGroupInfo;
  folders: DiscoveredFolder[];
  todayKey: string;
}) {
  const router = useRouter();
  const ids = useId();
  const [form, setForm] = useState<GeneralForm>(() => generalFormFor(project));
  const [saving, setSaving] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [iconError, setIconError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // 서버에서 그린 마크업과 맞도록 마운트된 뒤에 읽는다.
  useEffect(() => {
    const carried = takeIconError(project.slug);
    if (carried) setIconError(carried);
  }, [project.slug]);

  const dirty = isGeneralDirty(form, project);
  const pending = saving || navigating;
  const projectUrl = `/api/admin/projects/${encodeURIComponent(project.slug)}`;

  function update(patch: Partial<GeneralForm>, field?: ProjectErrorField) {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => ({ ...current, form: undefined, ...(field ? { [field]: undefined } : {}) }));
  }

  function reset() {
    setForm(generalFormFor(project));
    setErrors({});
    setIconError(null);
  }

  async function save() {
    setSaving(true);
    setErrors({});
    setIconError(null);

    let saved = project;
    const patch = generalPatch(form, project);
    if (Object.keys(patch).length > 0) {
      try {
        saved = (await api<{ project: ProjectGroupInfo }>(projectUrl, { method: 'PATCH', body: JSON.stringify(patch) })).project;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setErrors({ [fieldForError(err instanceof ApiError ? err.code : undefined)]: message });
        setSaving(false);
        return;
      }
    }

    // 프로젝트는 이미 저장됐으므로, 이미지 처리만 실패하면 오류 문구만 보여준다.
    let failure: string | null = null;
    try {
      if (form.icon.kind === 'file') await uploadIcon(saved.slug, form.icon.file);
      else if (form.icon.kind === 'remove') await removeIcon(saved.slug);
    } catch (err) {
      failure = err instanceof Error ? err.message : String(err);
    }

    const outcome = postSaveOutcome({
      patched: Object.keys(patch).length > 0,
      previousSlug: project.slug,
      savedSlug: saved.slug,
      iconFailure: failure
    });
    if (outcome.carry) stashIconError(saved.slug, outcome.carry);
    if (outcome.show) setIconError(outcome.show);
    startNavigation(() => {
      if (outcome.navigation.kind === 'replace') router.replace(`/admin/p/${encodeURIComponent(outcome.navigation.slug)}`);
      else router.refresh();
    });
    setSaving(false);
  }

  async function remove() {
    setDeleteOpen(false);
    setDeleteError(null);
    try {
      await api(projectUrl, { method: 'DELETE' });
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err));
      return;
    }
    router.push('/admin');
  }

  const nameId = `${ids}-name`;
  const slugId = `${ids}-slug`;
  const labelClass = 'mb-1.5 block text-xs text-dim';

  return (
    <div data-slot="general-settings" className="space-y-4 pb-24">
      <Panel title="프로젝트" description="목록과 세부 페이지에 보이는 이름과 아이콘입니다.">
        <IconField
          name={form.name}
          slug={project.slug}
          iconUpdatedAt={project.iconUpdatedAt}
          pending={form.icon}
          onChange={(icon) => {
            update({ icon });
            setIconError(null);
          }}
          error={iconError}
        />
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor={nameId} className={labelClass}>
              이름
            </label>
            <Input
              id={nameId}
              value={form.name}
              onChange={(event) => update({ name: event.target.value }, 'name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? `${nameId}-error` : undefined}
            />
            <FieldError id={`${nameId}-error`} message={errors.name} />
          </div>
          <div>
            <label htmlFor={slugId} className={labelClass}>
              주소
            </label>
            <div
              className={cn(
                'flex items-center rounded-md border border-input shadow-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50',
                errors.slug && 'border-destructive'
              )}
            >
              <span className="pr-0.5 pl-3 text-sm text-faint">/p/</span>
              <Input
                id={slugId}
                value={form.slug}
                onChange={(event) => update({ slug: event.target.value.toLowerCase() }, 'slug')}
                aria-invalid={Boolean(errors.slug)}
                aria-describedby={errors.slug ? `${slugId}-error` : undefined}
                className="border-0 pl-0 shadow-none focus-visible:ring-0"
              />
            </div>
            <FieldError id={`${slugId}-error`} message={errors.slug} />
          </div>
        </div>
      </Panel>

      <Panel
        title="소속 폴더"
        description="고른 폴더의 사용량을 합쳐 이 프로젝트로 집계합니다."
        right={<FolderTotal tokens={selectedTotal(folders, form.folders.selected)} />}
      >
        <FolderPicker
          folders={folders}
          value={form.folders}
          onChange={(value) => update({ folders: value }, 'folders')}
          editingSlug={project.slug}
          todayKey={todayKey}
          listClassName="max-h-[26rem]"
        />
        <FieldError id={`${ids}-folders-error`} message={errors.folders} />
      </Panel>

      <Panel title="위험 구역" className="border-destructive/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold">프로젝트 삭제</p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">프로젝트를 지워도 사용 기록은 남고 폴더 연결만 사라집니다.</p>
            {deleteError && <p className="mt-1.5 text-xs text-destructive">{deleteError}</p>}
          </div>
          <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
            프로젝트 삭제
          </Button>
        </div>
      </Panel>

      <SaveBar visible={dirty} pending={pending} error={errors.form ?? null} onReset={reset} onSave={save} />
      <DeleteProjectDialog
        project={deleteOpen ? { slug: project.slug, name: project.name } : null}
        onOpenChange={setDeleteOpen}
        onConfirm={remove}
      />
    </div>
  );
}
