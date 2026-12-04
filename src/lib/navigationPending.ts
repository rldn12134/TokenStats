/** 이동을 기다리는 링크를 모아 두는 전역 저장소. 진행 막대가 구독한다. */
const pendingIds = new Set<string>();
const listeners = new Set<() => void>();

export function setLinkPending(id: string, pending: boolean): void {
  if (pendingIds.has(id) === pending) return;

  if (pending) pendingIds.add(id);
  else pendingIds.delete(id);
  listeners.forEach((listener) => listener());
}

/** 링크가 사라질 때 부른다. 남은 항목 때문에 진행 막대가 멈춰 있지 않게 한다. */
export function clearLinkPending(id: string): void {
  setLinkPending(id, false);
}

/** 하나라도 대기 중이면 true다. */
export function isNavigationPending(): boolean {
  return pendingIds.size > 0;
}

export function subscribeNavigationPending(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
