'use client';

import { cn } from '@/lib/utils';
import { useCountUp } from './useCountUp';

type AnimatedNumberProps = {
  value: number;
  format: (n: number) => string;
  animateOnMount?: boolean;
  className?: string;
};

/** 카운트업으로 움직이는 숫자. `title`에는 항상 최종 값이 담긴다. */
export function AnimatedNumber({ value, format, animateOnMount, className }: AnimatedNumberProps) {
  const shown = useCountUp(value, { animateOnMount });

  return (
    <span className={cn('tabular-nums', className)} title={format(value)}>
      {format(Math.round(shown))}
    </span>
  );
}
