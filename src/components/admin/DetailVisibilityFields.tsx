'use client';

import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { DETAIL_SECTIONS, DETAIL_SECTION_LABELS, type DetailVisibility } from '@/shared/detailVisibility';

/** 공개 세부 페이지에 보여줄 항목을 고르는 스위치 묶음. `disabled`여도 값은 그대로 둔다. */
export function DetailVisibilityFields({
  value,
  disabled,
  onChange
}: {
  value: DetailVisibility;
  disabled: boolean;
  onChange: (next: DetailVisibility) => void;
}) {
  return (
    <fieldset className="mt-4" disabled={disabled}>
      <legend className={cn('text-sm font-medium', disabled && 'text-muted-foreground')}>공개 항목</legend>
      <p className="mt-1 text-xs text-muted-foreground">끈 항목은 공개 세부 페이지 응답에서 제외됩니다. 관리자는 모두 볼 수 있습니다.</p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
        {DETAIL_SECTIONS.map((section) => (
          <label key={section} className={cn('flex items-center gap-2 text-sm', disabled && 'cursor-not-allowed text-muted-foreground')}>
            <Switch
              checked={value[section]}
              disabled={disabled}
              onCheckedChange={(checked) => onChange({ ...value, [section]: checked })}
            />
            {DETAIL_SECTION_LABELS[section]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
