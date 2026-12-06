import { describe, expect, it } from 'vitest';
import { tweenValue } from '@/lib/motion';
import { buildStackLayers, smoothSeries, stackMax } from '@/shared/chartMath';
import { activeDayCount, contributionLevel, latestActiveDate } from '@/shared/contribution';
import { formatDayTitle } from '@/shared/formatters';
import { MODEL_PALETTE, modelColor } from '@/shared/modelColors';
import { OTHER_MODEL_LABEL } from '@/shared/types';

describe('모델 색', () => {
  it('같은 이름은 항상 같은 색이고 팔레트 안의 색이다', () => {
    expect(modelColor('local-llm')).toBe(modelColor('local-llm'));
    expect(MODEL_PALETTE).toContain(modelColor('local-llm'));
  });
  it("'기타'는 전용 색이다", () => expect(modelColor(OTHER_MODEL_LABEL)).toBe('#8a7dff'));
  it('이름이 다르면 색이 갈린다', () =>
    expect(new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((name) => modelColor(name))).size).toBeGreaterThan(1));
});
describe('잔디 단계', () => {
  it('비율에 따라 0~5단계를 고른다', () => {
    expect(contributionLevel(0, 100)).toBe(0);
    expect(contributionLevel(5, 0)).toBe(0);
    expect(contributionLevel(1, 100)).toBe(1);
    expect(contributionLevel(21, 100)).toBe(2);
    expect(contributionLevel(80, 100)).toBe(4);
    expect(contributionLevel(81, 100)).toBe(5);
    expect(contributionLevel(100, 100)).toBe(5);
  });
  it('최근 365일 중 사용한 날만 센다', () => {
    const daily = [
      { date: '2025-12-04', tokens: 7, costUsd: 0 }, // 365일 전: 제외
      { date: '2025-12-05', tokens: 5, costUsd: 0 }, // 364일 전: 포함
      { date: '2026-12-01', tokens: 0, costUsd: 0 },
      { date: '2026-12-04', tokens: 10, costUsd: 0 }
    ];
    expect(activeDayCount(daily, '2026-12-04')).toBe(2);
    expect(latestActiveDate(daily)).toBe('2026-12-04');
    expect(latestActiveDate([{ date: '2026-12-01', tokens: 0, costUsd: 0 }])).toBeNull();
  });
});
describe('누적 차트 계산', () => {
  it('뒤쪽 이동 평균을 만든다', () => {
    const out = smoothSeries([7, 0, 0, 0, 0, 0, 0, 7], 7);
    [7, 3.5, 7 / 3, 1.75, 1.4, 7 / 6, 1, 1].forEach((v, i) => expect(out[i]).toBeCloseTo(v));
  });
  it('모델 층을 아래부터 쌓고 0만 있어도 NaN이 없다', () => {
    const layers = buildStackLayers({
      models: ['a', 'b'],
      points: [
        { date: 'd1', values: [1, 2] },
        { date: 'd2', values: [3, 4] },
        { date: 'd3', values: [0, 0] }
      ]
    });
    expect(layers.map((l) => l.model)).toEqual(['a', 'b']);
    expect(layers[1].points[1]).toEqual({ date: 'd2', y0: 3, y1: 7 });
    expect(layers.flatMap((l) => l.points).every((p) => Number.isFinite(p.y0) && Number.isFinite(p.y1))).toBe(true);
    expect(stackMax(layers)).toBe(7);
  });
  it('60일이 넘으면 7일 평균으로 부드럽게 만든다', () => {
    const points = Array.from({ length: 61 }, (_, i) => ({ date: `d${i}`, values: [i === 60 ? 70 : 0] }));
    expect(buildStackLayers({ models: ['a'], points })[0].points[60].y1).toBeCloseTo(10);
  });
});
describe('모션', () => {
  it('ease-out으로 값을 이어 바꾸고 끝나면 목표값이다', () => {
    expect(tweenValue(0, 100, 0, 900)).toBe(0);
    expect(tweenValue(0, 100, 450, 900)).toBeCloseTo(87.5);
    expect(tweenValue(0, 100, 900, 900)).toBe(100);
    expect(tweenValue(40, 10, 5000, 500)).toBe(10);
  });
});
it('날짜 제목을 한국어로 만든다', () => expect(formatDayTitle('2026-12-01')).toBe('12월 1일 화요일'));
