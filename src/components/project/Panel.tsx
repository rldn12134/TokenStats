import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** 상세 페이지의 패널. 제목이나 오른쪽 요소가 있으면 머리말을 그린다. */
export function Panel({
  title,
  description,
  right,
  className,
  children
}: {
  title?: string;
  description?: string;
  right?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const hasHeader = title !== undefined || description !== undefined || right !== undefined;
  return (
    <section data-slot="panel" className={cn('min-w-0 rounded-[14px] border border-border bg-panel', className)}>
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-[18px]">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>}
          </div>
          {right}
        </div>
      )}
      <div className="px-5 pt-4 pb-5">{children}</div>
    </section>
  );
}
