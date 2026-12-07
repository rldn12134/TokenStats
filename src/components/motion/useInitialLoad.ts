'use client';

import { useEffect, useState } from 'react';

let appHydrated = false;

/** 첫 화면의 하이드레이션이 끝났음을 표시한다. 이후 마운트되는 화면은 앱 안 이동으로 들어온 것이다. */
export function markAppHydrated(): void {
  appHydrated = true;
}

export function resetAppHydratedForTests(): void {
  appHydrated = false;
}

/**
 * 페이지를 처음 열어 렌더하는 중이면 true, 앱 안에서 이동해 마운트되면 false.
 * 서버 렌더와 하이드레이션 렌더는 모두 true라서 마크업이 어긋나지 않는다.
 */
export function useIsInitialLoad(): boolean {
  const [initial] = useState(() => !appHydrated);
  useEffect(markAppHydrated, []);
  return initial;
}
