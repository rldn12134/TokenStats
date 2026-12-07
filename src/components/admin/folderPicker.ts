import type { DiscoveredFolder, FolderMove, FolderProject } from '@/shared/types';

export interface FolderPickerValue {
  selected: string[];
  moveFrom: FolderMove[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 최근 활동 순(없으면 맨 뒤) → 전체 토큰 많은 순 → 키 순. */
function compareFolders(a: DiscoveredFolder, b: DiscoveredFolder): number {
  if (a.lastActiveDate !== b.lastActiveDate) {
    if (a.lastActiveDate === null) return 1;
    if (b.lastActiveDate === null) return -1;
    return a.lastActiveDate < b.lastActiveDate ? 1 : -1;
  }
  if (a.allTimeTokens !== b.allTimeTokens) return b.allTimeTokens - a.allTimeTokens;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

export function otherProjects(folder: DiscoveredFolder, editingSlug: string | null): FolderProject[] {
  return folder.projects.filter((project) => project.slug !== editingSlug);
}

/** 연결되지 않았거나 수정 중인 프로젝트에 이미 연결된 폴더는 `own`, 나머지는 `linked`. */
export function sectionFolders(
  folders: DiscoveredFolder[],
  query: string,
  editingSlug: string | null
): { own: DiscoveredFolder[]; linked: DiscoveredFolder[] } {
  const needle = query.trim().toLowerCase();
  const own: DiscoveredFolder[] = [];
  const linked: DiscoveredFolder[] = [];
  for (const folder of folders) {
    if (needle && !folder.label.toLowerCase().includes(needle) && !folder.key.toLowerCase().includes(needle)) continue;
    const isOwn = otherProjects(folder, editingSlug).length === 0 || folder.projects.some((p) => p.slug === editingSlug);
    (isOwn ? own : linked).push(folder);
  }
  return { own: own.sort(compareFolders), linked: linked.sort(compareFolders) };
}

/** 프로젝트 슬러그 → 동기화된 폴더 중 그 프로젝트에 연결된 폴더 수. */
export function projectFolderCounts(folders: DiscoveredFolder[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const folder of folders) {
    for (const project of folder.projects) counts[project.slug] = (counts[project.slug] ?? 0) + 1;
  }
  return counts;
}

/** `from`에는 폴더가 하나 이상 남아야 한다. 이미 옮기기로 고른 다른 폴더만 센다(이 폴더는 제외). */
export function canMoveFrom(
  value: FolderPickerValue,
  folder: string,
  from: string,
  counts: Record<string, number>
): boolean {
  const taken = value.moveFrom.filter((move) => move.from === from && move.folder !== folder).length;
  return (counts[from] ?? 0) - taken > 1;
}

export function toggleFolder(value: FolderPickerValue, key: string): FolderPickerValue {
  if (value.selected.includes(key)) {
    return {
      selected: value.selected.filter((k) => k !== key),
      moveFrom: value.moveFrom.filter((move) => move.folder !== key)
    };
  }
  return { selected: [...value.selected, key], moveFrom: value.moveFrom };
}

export function setMove(value: FolderPickerValue, folder: string, from: string, move: boolean): FolderPickerValue {
  const rest = value.moveFrom.filter((m) => !(m.folder === folder && m.from === from));
  return { selected: value.selected, moveFrom: move ? [...rest, { folder, from }] : rest };
}

export function selectedTotal(folders: DiscoveredFolder[], selected: string[]): number {
  const chosen = new Set(selected);
  return folders.reduce((sum, folder) => (chosen.has(folder.key) ? sum + folder.allTimeTokens : sum), 0);
}

export function relativeDay(date: string | null, todayKey: string): string {
  if (date === null) return '활동 없음';
  const days = Math.max(0, Math.floor((Date.parse(`${todayKey}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / DAY_MS));
  if (days === 0) return '오늘';
  if (days === 1) return '어제';
  if (days < 30) return `${days}일 전`;
  if (days < 365) return `${Math.floor(days / 30)}개월 전`;
  return `${Math.floor(days / 365)}년 전`;
}

/**
 * 렌더할 칩 키 목록. 빠진 칩은 나가는 애니메이션이 끝날 때까지 남겨 두고(`prevKeys`에서 이어받음),
 * 동작 줄이기에서는 바로 지운다. `leaving`은 나가는 애니메이션이 끝나 지워도 되는 키다.
 */
export function chipPresence(
  prevKeys: string[],
  nextKeys: string[],
  leaving: string[],
  reducedMotion: boolean
): string[] {
  if (reducedMotion) return nextKeys;
  const next = new Set(nextKeys);
  const done = new Set(leaving);
  const kept = prevKeys.filter((key) => next.has(key) || !done.has(key));
  return [...kept, ...nextKeys.filter((key) => !kept.includes(key))];
}
