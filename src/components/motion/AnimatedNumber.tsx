'use client';

import { cn } from '@/lib/utils';
import { useCountUp } from './useCountUp';

type AnimatedNumberProps = {
  value: number;
  format: (n: number) => string;
  animateOnMount?: boolean;
  className?: string;
};

/**
 * 카운트업으로 움직이는 숫자. `title`에는 항상 최종 값이 담긴다.
 * 움직임이 끝나면(서버 렌더 포함) 값을 그대로 보여주고, 중간 프레임은 목표가 정수일 때만 반올림한다.
 */
export function AnimatedNumber({ value, format, animateOnMount, className }: AnimatedNumberProps) {
  const shown = useCountUp(value, { animateOnMount });

  const visible = shown === value ? value : Number.isInteger(value) ? Math.round(shown) : shown;

  return (
    <span className={cn('tabular-nums', className)} title={format(value)}>
      {format(visible)}
    </span>
  );
}
