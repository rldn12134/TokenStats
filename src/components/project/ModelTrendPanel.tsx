'use client';

import { ModelStackChart } from '@/components/charts/ModelStackChart';
import { SMOOTH_THRESHOLD_DAYS } from '@/shared/chartMath';
import { PERIOD_LABELS, type ModelTrend, type PeriodKey } from '@/shared/types';
import { Panel } from './Panel';

/**
 * 기간의 모델별 일별 토큰 누적 차트. 기간을 바꾸면 짧게 교차 전환한다.
 * `period`는 `trend`를 불러온 기간이어야 한다. `intro`는 첫 렌더에서만 true로 넘긴다.
 */
export function ModelTrendPanel({ trend, period, intro }: { trend: ModelTrend; period: PeriodKey; intro: boolean }) {
  // '오늘'도 차트는 최근 30일을 그린다.
  const rangeLabel = PERIOD_LABELS[period === 'today' ? 'last30' : period];
  const smoothed = trend.points.length > SMOOTH_THRESHOLD_DAYS;

  return (
    <Panel
      title="모델별 사용량 추이"
      description={`${rangeLabel} · ${smoothed ? '7일 평균을 모델별로 쌓아서 표시' : '일별 토큰을 모델별로 쌓아서 표시'}`}
    >
      {/* 연출 클래스를 나중에 붙이면 그때 다시 재생되므로, 교차 전환 클래스는 처음부터 둔다. */}
      <div key={period} className="animate-fade-in">
        <ModelStackChart trend={trend} intro={intro} />
      </div>
    </Panel>
  );
}
