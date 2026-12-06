'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { DETAIL_SECTION_LABELS, type DetailSection, type DetailVisibility } from '@/shared/detailVisibility';

export interface VisibilityEditorValue {
  visibility: DetailVisibility;
  onToggle: (section: DetailSection) => void;
}

/** 공개 설정 화면의 미리보기에서만 값이 있다. 실제 공개 페이지에는 없어서 아래 래퍼들이 아무것도 더하지 않는다. */
export const VisibilityEditorContext = createContext<VisibilityEditorValue | null>(null);

const HIDDEN_TEXT = '공개 페이지에서 숨겨짐';

/** 패널 단위 섹션. 위에 이름과 눈 토글을 두고, 숨겨지면 내용을 흐리고 빗금 덮개를 씌운다. */
export function VisibilitySection({
  sections,
  toggle,
  hint,
  children
}: {
  /** 이 중 하나라도 꺼지면 공개 페이지에서 사라진다. */
  sections: DetailSection[];
  toggle?: DetailSection;
  hint?: string;
  children?: ReactNode;
}) {
  const editor = useContext(VisibilityEditorContext);
  if (!editor) return <>{children}</>;

  const hidden = sections.some((section) => !editor.visibility[section]);
  const label = toggle ? DETAIL_SECTION_LABELS[toggle] : sections.map((section) => DETAIL_SECTION_LABELS[section]).join(' · ');
  const on = toggle ? editor.visibility[toggle] : false;

  return (
    <div data-slot="visibility-section" data-hidden={hidden} className="group/visibility min-w-0">
      <div className="mx-0.5 mb-2 flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] text-dim">
        <span className="flex min-w-0 items-center gap-2">
          <b className="font-semibold text-foreground">{label}</b>
          {!toggle && hint && <span>· {hint}</span>}
        </span>
        {toggle && (
          <button
            type="button"
            aria-pressed={on}
            aria-label={`${DETAIL_SECTION_LABELS[toggle]} ${on ? '공개' : '비공개'}`}
            onClick={() => editor.onToggle(toggle)}
            className={cn(
              'inline-flex h-7 items-center gap-1.5 rounded-full border px-[11px] text-[12.5px] font-medium transition-[background-color,color,border-color,scale] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.96]',
              on ? 'border-primary/35 bg-primary-soft text-primary-bright' : 'border-line-strong bg-transparent text-faint'
            )}
          >
            {on ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
            {on ? '공개' : '비공개'}
          </button>
        )}
      </div>
      <div className="relative">
        <div className="space-y-4 transition-[opacity,filter] duration-250 group-data-[hidden=true]/visibility:opacity-35 group-data-[hidden=true]/visibility:saturate-[0.3]">
          {children}
        </div>
        {/* 덮개는 항상 두고 투명도만 바꿔 나타나고 사라질 때 페이드되게 한다. */}
        <div
          data-slot="visibility-overlay"
          aria-hidden={!hidden}
          className="pointer-events-none absolute inset-0 grid place-items-center rounded-[14px] border border-dashed border-line-strong opacity-0 transition-opacity duration-250 group-data-[hidden=true]/visibility:opacity-100"
        >
          <div className="grid justify-items-center gap-0.5 rounded-[10px] border border-line-strong bg-background/90 px-4 py-2 text-[13px] font-semibold">
            <span className="flex items-center gap-1.5">
              <EyeOff className="size-3.5" aria-hidden />
              {HIDDEN_TEXT}
            </span>
            {hint && <small className="text-xs font-normal text-dim">{hint}</small>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 여러 곳에 흩어진 값. 꺼지면 인라인 값은 흐림과 줄 그음, 블록은 흐림과 빗금으로 바뀐다. */
export function Concealed({ section, block = false, children }: { section: DetailSection; block?: boolean; children?: ReactNode }) {
  const editor = useContext(VisibilityEditorContext);
  if (!editor || editor.visibility[section]) return <>{children}</>;

  if (!block) {
    return (
      <span data-slot="hidden-value" title={HIDDEN_TEXT} className="line-through decoration-faint decoration-[1.5px] opacity-35">
        {children}
      </span>
    );
  }
  return (
    <div data-slot="hidden-value" title={HIDDEN_TEXT} className="relative animate-fade-in">
      <div className="opacity-25">{children}</div>
      <div
        data-slot="hidden-value-overlay"
        aria-hidden
        className="@container pointer-events-none absolute -inset-1 flex items-center justify-center gap-1.5 overflow-hidden rounded-[10px] border border-dashed border-line-strong px-2 text-dim"
      >
        {/* 화폐 선택처럼 좁은 곳에서는 글자가 덮개 밖으로 넘치므로 아이콘만 보이고, 글자는 title로 남긴다. */}
        <EyeOff className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden min-w-0 truncate text-xs @min-[9rem]:block">{HIDDEN_TEXT}</span>
      </div>
    </div>
  );
}
