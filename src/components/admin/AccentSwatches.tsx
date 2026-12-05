import type { KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';
import { BANNER_ACCENTS, BANNER_ACCENT_KEYS, type BannerAccent } from '@/shared/bannerAccents';

const ARROW_STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** 배너 강조색 프리셋 중 하나를 고르는 색 견본 묶음. */
export function AccentSwatches({
  value,
  onValueChange
}: {
  value: BannerAccent;
  onValueChange: (value: BannerAccent) => void;
}) {
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = ARROW_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const count = BANNER_ACCENT_KEYS.length;
    const index = (BANNER_ACCENT_KEYS.indexOf(value) + step + count) % count;
    onValueChange(BANNER_ACCENT_KEYS[index]);
    event.currentTarget.querySelectorAll('button')[index]?.focus();
  }

  return (
    <div role="radiogroup" aria-label="강조 색" onKeyDown={move} className="flex flex-wrap gap-2">
      {BANNER_ACCENT_KEYS.map((key) => {
        const selected = key === value;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={BANNER_ACCENTS[key].label}
            title={BANNER_ACCENTS[key].label}
            tabIndex={selected ? 0 : -1}
            onClick={() => onValueChange(key)}
            style={{ backgroundColor: BANNER_ACCENTS[key].color }}
            className={cn(
              'size-6 cursor-pointer rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
              selected && 'outline-2 outline-offset-2 outline-foreground outline-solid'
            )}
          />
        );
      })}
    </div>
  );
}
