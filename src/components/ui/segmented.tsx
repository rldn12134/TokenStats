import { AppLink } from '@/components/nav/AppLink';
import { cn } from '@/lib/utils';

const itemClassName =
  'rounded-md px-[11px] py-[5px] text-[12.5px] font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=on]:bg-[#1a1d24] data-[state=on]:text-foreground data-[state=on]:ring-1 data-[state=on]:ring-line-strong data-[state=on]:ring-inset data-[state=on]:focus-visible:ring-[3px] data-[state=on]:focus-visible:ring-ring/50';

/**
 * 여러 선택지 중 하나를 고르는 컨트롤.
 * `href`가 있는 선택지는 링크가 되므로 서버 컴포넌트에서도 쓸 수 있다.
 */
function SegmentedControl<T extends string>({
  value,
  options,
  onValueChange,
  'aria-label': ariaLabel,
  className
}: {
  value: T;
  options: { value: T; label: string; href?: string }[];
  onValueChange?: (v: T) => void;
  'aria-label': string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-slot="segmented"
      className={cn('inline-flex max-w-full gap-0.5 overflow-x-auto rounded-[9px] border border-border bg-panel-2 p-[3px]', className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        // 서버 컴포넌트에서는 DOM 요소에 이벤트 처리기를 넘길 수 없다.
        const onClick = onValueChange ? () => onValueChange(option.value) : undefined;
        const shared = {
          'data-slot': 'segmented-item',
          'data-state': selected ? 'on' : 'off',
          className: itemClassName,
          onClick
        };

        return option.href !== undefined ? (
          <AppLink key={option.value} href={option.href} aria-current={selected ? 'true' : undefined} {...shared}>
            {option.label}
          </AppLink>
        ) : (
          <button key={option.value} type="button" aria-pressed={selected} {...shared}>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export { SegmentedControl };
