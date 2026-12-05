import Link from 'next/link';
import type { ComponentProps } from 'react';
import { LinkPendingReporter } from './LinkPendingReporter';

/** 앱 내부 링크. `next/link`와 같고, 이동을 기다리는 동안 진행 막대가 보인다. */
export function AppLink({ children, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link {...props}>
      {children}
      <LinkPendingReporter />
    </Link>
  );
}
