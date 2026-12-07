import { modelCssColor } from './modelColors';
import type { ModelTrend } from './types';

/** 점이 이보다 많으면 7일 평균으로 그린다. */
export const SMOOTH_THRESHOLD_DAYS = 60;
const SMOOTH_WINDOW_DAYS = 7;

export interface StackLayer {
  model: string;
  color: string;
  points: { date: string; y0: number; y1: number }[];
}

/** 뒤쪽 이동 평균. 앞부분은 있는 값만으로 평균을 낸다. */
export function smoothSeries(values: number[], window: number): number[] {
  return values.map((_, index) => {
    const slice = values.slice(Math.max(0, index - window + 1), index + 1);
    return slice.reduce((sum, value) => sum + value, 0) / slice.length;
  });
}

/** `trend.models` 순서대로 아래부터 쌓은 층을 만든다. */
export function buildStackLayers(trend: ModelTrend): StackLayer[] {
  const smooth = trend.points.length > SMOOTH_THRESHOLD_DAYS;
  const base = trend.points.map(() => 0);
  return trend.models.map((model, modelIndex) => {
    const raw = trend.points.map((point) => point.values[modelIndex] ?? 0);
    const values = smooth ? smoothSeries(raw, SMOOTH_WINDOW_DAYS) : raw;
    const points = trend.points.map(({ date }, index) => {
      const y0 = base[index];
      base[index] = y0 + values[index];
      return { date, y0, y1: base[index] };
    });
    return { model, color: modelCssColor(model), points };
  });
}

/** 모든 층에서 가장 높은 값. 층이나 점이 없으면 0. */
export function stackMax(layers: StackLayer[]): number {
  return layers.reduce((max, layer) => layer.points.reduce((m, point) => Math.max(m, point.y1), max), 0);
}
