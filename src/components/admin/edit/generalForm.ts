import type { FolderMove, ProjectGroupInfo } from '@/shared/types';
import type { FolderPickerValue } from '../folderPicker';
import type { PendingIcon } from '../IconField';

export interface GeneralForm {
  name: string;
  slug: string;
  folders: FolderPickerValue;
  icon: PendingIcon;
}

export function generalFormFor(project: ProjectGroupInfo): GeneralForm {
  return {
    name: project.name,
    slug: project.slug,
    folders: { selected: project.folders.map((folder) => folder.key), moveFrom: [] },
    icon: { kind: 'none' }
  };
}

function foldersChanged(form: GeneralForm, project: ProjectGroupInfo): boolean {
  const current = new Set(project.folders.map((folder) => folder.key));
  const next = new Set(form.folders.selected);
  return current.size !== next.size || [...next].some((key) => !current.has(key));
}

export function isGeneralDirty(form: GeneralForm, project: ProjectGroupInfo): boolean {
  return (
    form.name.trim() !== project.name ||
    form.slug.trim() !== project.slug ||
    foldersChanged(form, project) ||
    form.folders.moveFrom.length > 0 ||
    form.icon.kind !== 'none'
  );
}

/** 바뀐 칸만 담은 PATCH 본문. 폴더가 바뀌거나 옮길 폴더가 있으면 `folders`와 `moveFrom`을 함께 보낸다. */
export function generalPatch(
  form: GeneralForm,
  project: ProjectGroupInfo
): { name?: string; slug?: string; folders?: string[]; moveFrom?: FolderMove[] } {
  const patch: { name?: string; slug?: string; folders?: string[]; moveFrom?: FolderMove[] } = {};
  if (form.name.trim() !== project.name) patch.name = form.name.trim();
  if (form.slug.trim() !== project.slug) patch.slug = form.slug.trim();
  if (foldersChanged(form, project) || form.folders.moveFrom.length > 0) {
    patch.folders = form.folders.selected;
    patch.moveFrom = form.folders.moveFrom;
  }
  return patch;
}

export function deleteConfirmMatches(input: string, name: string): boolean {
  return input.trim() === name;
}
