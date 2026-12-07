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

export function iconFailureMessage(failure: string): string {
  return `프로젝트는 저장했지만 대표 이미지를 바꾸지 못했습니다. ${failure}`;
}

export interface PostSaveOutcome {
  navigation: { kind: 'replace'; slug: string } | { kind: 'refresh' };
  /** 새로 고침으로 폼이 다시 만들어진 뒤에 보여줄 안내. 폼이 그대로 남으면 null. */
  carry: string | null;
  /** 지금 바로 보여줄 안내. 폼이 다시 만들어지면 null. */
  show: string | null;
}

/**
 * 저장 뒤의 이동과 이미지 실패 안내를 정한다. 프로젝트 값이 바뀌었으면(`patched`) `updatedAt`이 달라져
 * 폼이 다시 만들어지므로 안내를 넘겨 주고, 그렇지 않으면 폼이 남으므로 바로 보여준다.
 */
export function postSaveOutcome(args: {
  patched: boolean;
  previousSlug: string;
  savedSlug: string;
  iconFailure: string | null;
}): PostSaveOutcome {
  const message = args.iconFailure === null ? null : iconFailureMessage(args.iconFailure);
  return {
    navigation: args.savedSlug !== args.previousSlug ? { kind: 'replace', slug: args.savedSlug } : { kind: 'refresh' },
    carry: args.patched ? message : null,
    show: args.patched ? null : message
  };
}
