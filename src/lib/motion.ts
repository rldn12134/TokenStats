/** 첫 렌더의 진입 연출 길이. */
export const INTRO_MS = 1200;
/** 숫자가 0부터 올라가는 시간. */
export const COUNT_UP_MS = 900;
/** 값이 바뀔 때 이어서 움직이는 시간. */
export const VALUE_CHANGE_MS = 500;

export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** `from`에서 `to`로 ease-out 보간한 값. 시간이 다 지나면 정확히 `to`. */
export function tweenValue(from: number, to: number, elapsedMs: number, durationMs: number): number {
  const progress = durationMs > 0 ? Math.min(1, Math.max(0, elapsedMs / durationMs)) : 1;
  if (progress === 1) return to;
  return from + (to - from) * easeOutCubic(progress);
}
