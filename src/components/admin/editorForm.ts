import { DEFAULT_DETAIL_VISIBILITY, DETAIL_SECTIONS, type DetailVisibility } from '@/shared/detailVisibility';
import type { AdminProject } from './adminTabs';

/** 프로젝트 편집기의 입력값. */
export type EditorForm = {
  selected: Set<string>;
  name: string;
  slug: string;
  isPublic: boolean;
  detailVisibility: DetailVisibility;
};

/** 프로젝트의 현재 값으로 폼을 채운다. null이면 빈 새 프로젝트 폼이다. */
export function formFor(project: AdminProject | null): EditorForm {
  return {
    selected: new Set(project?.folders.map((f) => f.key) ?? []),
    name: project?.name ?? '',
    slug: project?.slug ?? '',
    isPublic: project?.isPublic ?? false,
    detailVisibility: project?.detailVisibility ?? DEFAULT_DETAIL_VISIBILITY
  };
}

function sameSet(a: Set<string>, b: Set<string>): boolean {
  return a.size === b.size && [...a].every((key) => b.has(key));
}

function sameVisibility(a: DetailVisibility, b: DetailVisibility): boolean {
  return DETAIL_SECTIONS.every((section) => a[section] === b[section]);
}

export function sameForm(a: EditorForm, b: EditorForm): boolean {
  return (
    a.name === b.name &&
    a.slug === b.slug &&
    a.isPublic === b.isPublic &&
    sameSet(a.selected, b.selected) &&
    sameVisibility(a.detailVisibility, b.detailVisibility)
  );
}

function resyncVisibility(form: DetailVisibility, baseline: DetailVisibility, latest: DetailVisibility): DetailVisibility {
  const result = { ...form };
  for (const section of DETAIL_SECTIONS) {
    if (form[section] === baseline[section]) result[section] = latest[section];
  }
  return result;
}

/**
 * 편집 중인 프로젝트 값이 밖에서 바뀌었을 때(목록에서 공개 전환 등) 폼을 맞춘다.
 * 사용자가 건드리지 않은 항목(`baseline`과 같은 값)만 `latest`로 바꾸고, 고친 항목은 남긴다.
 */
export function resyncEditorForm(form: EditorForm, baseline: EditorForm, latest: EditorForm): EditorForm {
  return {
    name: form.name === baseline.name ? latest.name : form.name,
    slug: form.slug === baseline.slug ? latest.slug : form.slug,
    isPublic: form.isPublic === baseline.isPublic ? latest.isPublic : form.isPublic,
    selected: sameSet(form.selected, baseline.selected) ? new Set(latest.selected) : form.selected,
    detailVisibility: resyncVisibility(form.detailVisibility, baseline.detailVisibility, latest.detailVisibility)
  };
}

/** 폼을 마지막으로 채운 대상. `request`는 "수정"이나 "새 프로젝트"를 누를 때마다 늘어난다. */
export type EditorTarget = { slug: string | null; request: number };

/**
 * 대상이 바뀌었을 때 폼을 어떻게 할지 정한다.
 * - `reset`: 새로 채우고 대기 중인 이미지와 문구를 지운다.
 * - `afterSave`: 직접 저장해서 대상이 바뀌었다(생성, 슬러그 변경). 새로 채우되 이미지와 문구는 남긴다.
 * - `keep`: 그대로 둔다.
 */
export function editorRefillMode(
  filled: EditorTarget,
  next: EditorTarget,
  savedSlug: string | null
): 'reset' | 'afterSave' | 'keep' {
  if (filled.request !== next.request) return 'reset';
  if (filled.slug === next.slug) return 'keep';
  return next.slug !== null && next.slug === savedSlug ? 'afterSave' : 'reset';
}

/**
 * 목록을 다시 읽은 뒤의 편집 대상. 방금 저장한 프로젝트를 아직 편집 중이면 새 슬러그로 옮기고,
 * 사라진 프로젝트면 새 프로젝트(null)로 돌린다.
 */
export function refreshEditingSlug(
  current: string | null,
  exists: (slug: string) => boolean,
  saved?: { from: string | null; to: string }
): string | null {
  if (saved && current === saved.from) return saved.to;
  return current !== null && exists(current) ? current : null;
}
