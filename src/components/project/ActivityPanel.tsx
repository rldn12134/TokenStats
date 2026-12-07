'use client';

import { ContributionGraph } from '@/components/charts/ContributionGraph';
import { SegmentedControl } from '@/components/ui/segmented';
import { CONTRIBUTION_LEVELS, contributionColor } from '@/shared/contribution';
import type { DailyPoint } from '@/shared/types';
import { Panel } from './Panel';
import { Concealed } from './visibilityEditor';

type HeatmapMode = '2d' | '3d';

const MODE_OPTIONS: { value: HeatmapMode; label: string }[] = [
  { value: '2d', label: '2D' },
  { value: '3d', label: '3D' }
];

/** 최근 1년 잔디와 2D/3D 전환. 날짜를 누르면 하루 상세가 바뀐다. */
export function ActivityPanel({
  daily,
  todayKey,
  mode,
  onModeChange,
  selectedDate,
  onSelectDate,
  intro
}: {
  daily: DailyPoint[];
  todayKey: string;
  mode: HeatmapMode;
  onModeChange: (mode: HeatmapMode) => void;
  selectedDate: string;
  /** 없으면 날짜를 고를 수 없다(하루 상세가 공개되지 않은 경우). */
  onSelectDate?: (date: string) => void;
  intro: boolean;
}) {
  return (
    <Panel
      title="활동"
      description="최근 1년 동안의 일별 토큰 사용량"
      right={<SegmentedControl value={mode} options={MODE_OPTIONS} onValueChange={onModeChange} aria-label="잔디 보기 방식" />}
    >
      <ContributionGraph
        daily={daily}
        todayKey={todayKey}
        mode={mode}
        selectedDate={onSelectDate ? selectedDate : null}
        onSelectDate={onSelectDate}
        intro={intro}
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {onSelectDate ? (
          <span>
            <Concealed section="dayDetail">날짜를 누르면 아래에 그날 상세가 열립니다</Concealed>
          </span>
        ) : (
          <span />
        )}
        <span className="flex items-center gap-1" aria-hidden="true">
          적음
          {CONTRIBUTION_LEVELS.map((level) => (
            <i key={level} className="size-2.5 rounded-[2px]" style={{ background: contributionColor(level) }} />
          ))}
          많음
        </span>
      </div>
    </Panel>
  );
}
