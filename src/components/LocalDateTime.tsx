'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * 서버와 브라우저의 시간대가 달라 생기는 하이드레이션 불일치를 피하기 위해,
 * 날짜·시간은 하이드레이션 이후 클라이언트(사용자 로컬 시간대)에서만 포맷한다.
 */
export function LocalDateTime({ value, fallback = '—' }: { value: string | null | undefined; fallback?: string }) {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  if (!value) return <>{fallback}</>;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return <>{value}</>;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return <>{value}</>;
  return <time dateTime={date.toISOString()}>{isClient ? date.toLocaleString('ko-KR') : ''}</time>;
}
