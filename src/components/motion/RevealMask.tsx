import { cn } from '@/lib/utils';

/**
 * 진입 연출용 가림막. 패널색 판이 왼쪽에서 오른쪽으로 걷히며 아래 내용을 드러낸다.
 * `transform`만 움직여 hydration 중에도 끊기지 않는다. 부모는 `relative`이고 배경이 패널색이어야 한다.
 * 서버 컴포넌트에서도 쓰도록 훅을 쓰지 않는다. 동작 줄이기에서는 CSS가 통째로 숨긴다.
 */
export function RevealMask({
  durationMs,
  delayMs = 0,
  className
}: {
  durationMs: number;
  delayMs?: number;
  className?: string;
}) {
  return (
    // 밖으로 밀려난 판이 보이거나 스크롤 너비를 늘리지 않게 바깥에서 잘라낸다.
    <div data-slot="reveal-mask" aria-hidden="true" className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div
        className="absolute inset-0 animate-reveal-mask bg-panel"
        style={{ animationDuration: `${durationMs}ms`, animationDelay: `${delayMs}ms` }}
      >
        {/* 걷히는 가장자리를 부드럽게 한다. 폭은 keyframes의 48px와 같아야 한다. */}
        <div className="absolute inset-y-0 right-full w-12 bg-linear-to-l from-panel to-transparent" />
      </div>
    </div>
  );
}
