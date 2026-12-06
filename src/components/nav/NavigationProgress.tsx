'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { isNavigationPending, subscribeNavigationPending } from '@/lib/navigationPending';

/** 이보다 빨리 끝나는 이동에서는 막대를 보이지 않는다. */
const SHOW_DELAY_MS = 120;
/** 끝까지 차는 200ms와 사라지는 200ms. `globals.css`의 `done` 전환 시간과 맞춘다. */
const DONE_MS = 400;

type ProgressState = 'idle' | 'waiting' | 'loading' | 'done';

function nextState(state: ProgressState, pending: boolean): ProgressState {
  if (pending) return state === 'loading' ? 'loading' : 'waiting';
  if (state === 'loading') return 'done';
  return state === 'waiting' ? 'idle' : state;
}

/** 머리글 아래의 이동 진행 막대. 모양과 움직임은 `data-state`에 따라 `globals.css`가 정한다. */
export function NavigationProgress() {
  const pending = useSyncExternalStore(subscribeNavigationPending, isNavigationPending, () => false);
  const [state, setState] = useState<ProgressState>('idle');

  // 대기 상태에 따른 전이는 렌더 중에 바로 반영하고, 시간이 지나야 하는 전이만 effect에 둔다.
  const next = nextState(state, pending);
  if (next !== state) setState(next);

  useEffect(() => {
    if (state !== 'waiting' && state !== 'done') return;

    const timer = setTimeout(
      () => setState(state === 'waiting' ? 'loading' : 'idle'),
      state === 'waiting' ? SHOW_DELAY_MS : DONE_MS
    );
    return () => clearTimeout(timer);
  }, [state]);

  return <div aria-hidden="true" data-slot="navigation-progress" data-state={state} />;
}
