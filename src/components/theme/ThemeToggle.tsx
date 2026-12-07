'use client';

import { useSyncExternalStore } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { MonitorIcon, MoonIcon, SunIcon, type LucideIcon } from 'lucide-react';
import { Select, SelectContent, SelectItem } from '@/components/ui/select';
import { parseThemePreference, type ThemePreference } from '@/shared/theme';
import { readThemePreference, setThemePreference, subscribeTheme } from './themeStore';

export const THEME_OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; Icon: LucideIcon }> = [
  { value: 'system', label: '시스템', Icon: MonitorIcon },
  { value: 'light', label: '라이트', Icon: SunIcon },
  { value: 'dark', label: '다크', Icon: MoonIcon }
];

/** 서버 렌더와 하이드레이션 중에는 선택을 알 수 없으므로 시스템으로 그린다. */
const serverSnapshot = (): ThemePreference => 'system';

/** 머리글의 테마 선택 버튼. 아이콘이 현재 선택을 보여준다. */
export function ThemeToggle() {
  const preference = useSyncExternalStore(subscribeTheme, readThemePreference, serverSnapshot);
  const { Icon } = THEME_OPTIONS.find((option) => option.value === preference) ?? THEME_OPTIONS[0];

  return (
    <Select value={preference} onValueChange={(value) => setThemePreference(parseThemePreference(value))}>
      <SelectPrimitive.Trigger
        data-slot="theme-toggle"
        aria-label="테마 선택"
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-accent data-[state=open]:text-foreground"
      >
        <Icon className="size-4" aria-hidden="true" />
      </SelectPrimitive.Trigger>
      <SelectContent align="end">
        {THEME_OPTIONS.map(({ value, label, Icon: OptionIcon }) => (
          <SelectItem key={value} value={value}>
            {/* 항목 글자 상자 안에서 아이콘과 이름을 한 줄로 놓는다(svg는 기본이 block). */}
            <span className="flex items-center gap-2">
              <OptionIcon aria-hidden="true" />
              {label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
