'use client';

import { useEffect, useRef, useState } from 'react';
import { AppLink } from '@/components/nav/AppLink';
import { cn } from '@/lib/utils';
import { EDIT_SECTIONS, editSectionHref, menuTransitionType, type EditSectionKey } from './editSections';

type Box = { top: number; left: number; width: number; height: number; moved: boolean };

/** 프로젝트 수정 메뉴. 넓은 화면에서는 세로, 좁은 화면에서는 가로 줄이고 현재 항목 뒤의 강조가 항목 사이를 미끄러진다. */
export function ProjectEditNav({ slug, active }: { slug: string; active: EditSectionKey }) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const nav = ref.current;
    if (!nav) return;

    const measure = () => {
      const current = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      setBox((prev) => {
        if (!current) return null;
        const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = current;
        if (prev && prev.top === top && prev.left === left && prev.width === width && prev.height === height) return prev;
        // 처음 잰 위치에는 전환 없이 바로 놓는다.
        return { top, left, width, height, moved: prev !== null };
      });
    };

    const resize = new ResizeObserver(measure);
    resize.observe(nav);
    for (const child of nav.children) resize.observe(child);
    const mutation = new MutationObserver(measure);
    mutation.observe(nav, { subtree: true, attributeFilter: ['aria-current'] });
    measure();

    return () => {
      resize.disconnect();
      mutation.disconnect();
    };
  }, [active]);

  return (
    <nav
      ref={ref}
      data-slot="project-edit-nav"
      aria-label="프로젝트 수정 메뉴"
      className="relative -m-1 flex gap-1 overflow-x-auto p-1 lg:flex-col lg:overflow-visible"
      style={{ viewTransitionName: 'admin-project-nav' }}
    >
      <span
        aria-hidden="true"
        data-slot="project-edit-nav-indicator"
        className={cn(
          'pointer-events-none absolute top-0 left-0 rounded-md bg-panel-2',
          box?.moved && 'transition-[translate,width,height] duration-300 ease-[cubic-bezier(.2,.7,.2,1)]'
        )}
        style={box ? { width: box.width, height: box.height, translate: `${box.left}px ${box.top}px` } : { width: 0, height: 0 }}
      />
      {EDIT_SECTIONS.map((section) => {
        const type = menuTransitionType(active, section.key);
        return (
          <AppLink
            key={section.key}
            href={editSectionHref(slug, section.key)}
            aria-current={section.key === active ? 'page' : undefined}
            transitionTypes={type ? [type] : undefined}
            className={cn(
              'relative rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50',
              section.key === active && 'text-foreground'
            )}
          >
            {section.label}
          </AppLink>
        );
      })}
    </nav>
  );
}
