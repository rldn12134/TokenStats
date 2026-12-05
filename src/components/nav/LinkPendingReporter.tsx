'use client';

import { useLinkStatus } from 'next/link';
import { useEffect, useId } from 'react';
import { clearLinkPending, setLinkPending } from '@/lib/navigationPending';

/** `Link` 안에 두면 그 링크의 이동 대기 상태를 저장소에 알린다. 아무것도 그리지 않는다. */
export function LinkPendingReporter() {
  const { pending } = useLinkStatus();
  const id = useId();

  useEffect(() => {
    setLinkPending(id, pending);
  }, [id, pending]);

  useEffect(() => () => clearLinkPending(id), [id]);

  return null;
}
