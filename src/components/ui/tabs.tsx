'use client';

import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn('flex flex-col gap-4', className)} {...props} />;
}

function TabsList({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn('relative flex items-center gap-1 border-b border-border', className)}
      {...props}
    >
      {children}
      <TabsIndicator />
    </TabsPrimitive.List>
  );
}

/** 선택된 탭의 위치와 너비를 재서 그 아래로 밑줄을 옮긴다. */
function TabsIndicator() {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [box, setBox] = React.useState<{ left: number; width: number; moved: boolean } | null>(null);

  React.useEffect(() => {
    const list = ref.current?.parentElement;
    if (!list) return;

    const measure = () => {
      const active = list.querySelector<HTMLElement>(':scope > [data-slot="tabs-trigger"][data-state="active"]');
      setBox((prev) => {
        if (!active) return null;
        const { offsetLeft: left, offsetWidth: width } = active;
        if (prev && prev.left === left && prev.width === width) return prev;
        // 처음 잰 위치에는 전환 없이 바로 놓는다.
        return { left, width, moved: prev !== null };
      });
    };

    const resize = new ResizeObserver(measure);
    const observeSizes = () => {
      resize.observe(list);
      for (const child of list.children) resize.observe(child);
    };
    const mutation = new MutationObserver(() => {
      observeSizes();
      measure();
    });

    observeSizes();
    mutation.observe(list, { subtree: true, childList: true, attributeFilter: ['data-state'] });
    measure();

    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, []);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-slot="tabs-indicator"
      className={cn(
        'pointer-events-none absolute -bottom-px left-0 h-0.5 rounded-full bg-primary',
        box?.moved && 'transition-[translate,width] duration-300 ease-[cubic-bezier(.2,.7,.2,1)]'
      )}
      style={box ? { width: box.width, translate: `${box.left}px 0` } : { width: 0 }}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn('outline-none', className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
