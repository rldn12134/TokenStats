/**
 * 공개 설정 토글의 저장 상태. 키마다 서버가 마지막으로 확인한 값과 가장 최근 변경 번호를 둔다.
 * 같은 키를 연달아 바꾸면 늦게 끝난 앞 요청의 결과가 화면을 덮지 않게 한다.
 */
export interface SaveTracker<K extends string> {
  confirmed: Record<K, boolean>;
  latest: Partial<Record<K, number>>;
  next: number;
}

export function createSaveTracker<K extends string>(confirmed: Record<K, boolean>): SaveTracker<K> {
  return { confirmed: { ...confirmed }, latest: {}, next: 1 };
}

/** 변경을 시작한다. 돌려준 번호를 `settleChange`에 넘긴다. */
export function beginChange<K extends string>(tracker: SaveTracker<K>, key: K): number {
  const id = tracker.next++;
  tracker.latest[key] = id;
  return id;
}

/**
 * 요청이 끝났을 때 호출한다. 화면에 보여야 할 값을 돌려주고, 바꿀 필요가 없으면 null이다.
 * 같은 키의 더 새 변경이 아직 남아 있으면 화면은 그 변경의 값을 유지한다.
 */
export function settleChange<K extends string>(
  tracker: SaveTracker<K>,
  key: K,
  id: number,
  value: boolean,
  ok: boolean
): boolean | null {
  if (ok) tracker.confirmed[key] = value;
  if (tracker.latest[key] !== id) return null;
  delete tracker.latest[key];
  return ok ? value : tracker.confirmed[key];
}
