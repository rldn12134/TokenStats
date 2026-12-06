'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { COUNT_UP_MS, VALUE_CHANGE_MS, tweenValue } from '@/lib/motion';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * `target`까지 부드럽게 움직이는 숫자. 서버 렌더와 첫 클라이언트 렌더는 `target`이다.
 * `animateOnMount`면 마운트 때 0부터 올라가고, 이후 값이 바뀌면 보이는 값에서 이어서 움직인다.
 */
export function useCountUp(target: number, options?: { animateOnMount?: boolean }): number {
  const animateOnMount = options?.animateOnMount ?? false;
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(target);
  const shownRef = useRef(animateOnMount ? 0 : target);
  const mountTargetRef = useRef(target);
  const changedRef = useRef(false);

  // 화면에 그리기 전에 시작값을 반영해, 클라이언트에서 새로 마운트할 때 최종 값이 잠깐 비치지 않게 한다.
  useLayoutEffect(() => {
    if (target !== mountTargetRef.current) changedRef.current = true;

    const show = (next: number) => {
      shownRef.current = next;
      setValue(next);
    };

    const from = shownRef.current;
    if (reduced || from === target) {
      show(target);
      return;
    }

    const duration = animateOnMount && !changedRef.current ? COUNT_UP_MS : VALUE_CHANGE_MS;
    const startedAt = performance.now();
    show(from);
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = now - startedAt;
      show(tweenValue(from, target, elapsed, duration));
      if (elapsed < duration) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, reduced, animateOnMount]);

  return reduced ? target : value;
}
