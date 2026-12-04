import { describe, expect, it } from 'vitest';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContributionGraph } from '@/components/charts/ContributionGraph';
import { MiniHeatmap } from '@/components/charts/MiniHeatmap';
import { buildHeatmapGrid, shiftDateKey } from '@/shared/heatmap';
import type { DailyPoint } from '@/shared/types';

const TODAY = '2026-12-04';

/** 2025-11-29부터 오늘까지의 일별 데이터. 지정한 날만 토큰이 있다. */
function dailyWith(usage: Record<string, number>): DailyPoint[] {
  const points: DailyPoint[] = [];
  for (let date = '2025-11-29'; date <= TODAY; date = shiftDateKey(date, 1)) {
    points.push({ date, tokens: usage[date] ?? 0, costUsd: 0 });
  }
  return points;
}

const daily = dailyWith({ '2026-12-01': 500 });
const empty = dailyWith({});
const pastCells = buildHeatmapGrid(daily, TODAY, 53)
  .weeks.flat()
  .filter((cell) => !cell.future).length;

function render<P extends object>(component: FunctionComponent<P>, props: P): string {
  return renderToStaticMarkup(createElement(component, props));
}

/** 해당 날짜 칸(`<g>`) 윗면의 가장 높은 점. 값이 작을수록 화면 위쪽이다. */
function barTop(html: string, date: string): number {
  const group = html.match(new RegExp(`<g data-date="${date}"[^>]*>(.*?)</g>`))?.[1] ?? '';
  const points = [...group.matchAll(/points="([^"]+)"/g)].at(-1)?.[1] ?? '';
  return Math.min(...points.split(' ').map((point) => Number(point.split(',')[1])));
}

describe('ContributionGraph', () => {
  it('2D 잔디는 지나간 날마다 선택 가능한 칸을 그리고 선택 칸을 하나 표시한다', () => {
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: '2026-12-01' });

    expect(html.match(/data-date="/g)).toHaveLength(pastCells);
    expect(html.match(/role="button"/g)).toHaveLength(pastCells);
    expect(html.match(/tabindex="0"/g)).toHaveLength(pastCells);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/stroke="#fff"/g)).toHaveLength(1);
    expect(html).toContain('data-date="2026-12-01" data-level="5"');
    expect(html).toContain('aria-label="12월 1일 화요일 · 500 토큰"');
    expect(html).not.toContain('data-date="2026-12-05"');
    expect(html).toContain('>12월</text>');
  });

  it('2D 잔디의 칸은 12px이고 15px 간격으로 놓인다', () => {
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: null });

    expect(html).toMatch(/<rect data-date="2025-11-30"[^>]* x="24" y="18" width="12" height="12" rx="2.5"/);
    expect(html).toMatch(/<rect data-date="2025-12-08"[^>]* x="39" y="33"/);
    expect(html).not.toContain('aria-pressed="true"');
  });

  it('3D 잔디는 칸마다 면 세 개를 그린다', () => {
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '3d', selectedDate: '2026-12-01' });

    expect(html.match(/<g data-date="/g)).toHaveLength(pastCells);
    expect(html.match(/<polygon /g)).toHaveLength(pastCells * 3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/stroke="#fff"/g)).toHaveLength(1);
    expect(html).toContain('data-date="2026-12-01" data-level="5"');
    expect(html).not.toContain('data-date="2026-12-05"');
  });

  it('3D 잔디의 높이는 토큰에 비례해 커진다', () => {
    // 칸 위치의 영향을 빼기 위해 사용량이 없는 잔디의 같은 날과 윗면 위치를 비교한다.
    const props = { todayKey: TODAY, mode: '3d' as const, selectedDate: null };
    const flat = render(ContributionGraph, { ...props, daily: empty });
    const used = render(ContributionGraph, { ...props, daily: dailyWith({ '2026-12-01': 500, '2026-12-02': 100 }) });
    const rise = (date: string) => barTop(flat, date) - barTop(used, date);

    expect(rise('2026-12-02')).toBeGreaterThan(0);
    expect(rise('2026-12-01')).toBeGreaterThan(rise('2026-12-02'));
    expect(rise('2026-11-30')).toBe(0);
  });

  it('진입 연출 중에만 칸 애니메이션 클래스를 붙인다', () => {
    for (const mode of ['2d', '3d'] as const) {
      const props = { daily, todayKey: TODAY, mode, selectedDate: null };
      const intro = render(ContributionGraph, { ...props, intro: true });

      expect(intro.match(/animate-cell-in/g)).toHaveLength(pastCells);
      expect(intro).toContain('animation-delay:0ms');
      expect(intro).toContain(`animation-delay:${(52 / 53) * 600}ms`);
      expect(render(ContributionGraph, props)).not.toContain('animate-cell-in');
    }
  });

  it('사용량이 전혀 없어도 NaN 없이 모든 칸을 0단계로 그린다', () => {
    for (const mode of ['2d', '3d'] as const) {
      for (const points of [empty, []]) {
        const html = render(ContributionGraph, { daily: points, todayKey: TODAY, mode, selectedDate: null });

        expect(html.match(/data-level="0"/g)).toHaveLength(pastCells);
        expect(html).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });
});

describe('MiniHeatmap', () => {
  it('홈 작은 잔디는 16주 칸을 그린다', () => {
    const html = render(MiniHeatmap, { daily, todayKey: TODAY });

    expect(html.match(/data-level="/g)).toHaveLength(16 * 7);
    expect(html.match(/data-level="5"/g)).toHaveLength(1);
    // 오늘(금요일) 뒤의 토요일은 투명 칸이다.
    expect(html.match(/background:transparent/g)).toHaveLength(1);
    expect(html).not.toContain('animate-cell-in');
  });

  it('진입 연출 중에는 주마다 18ms씩 늦게 나타난다', () => {
    const html = render(MiniHeatmap, { daily, todayKey: TODAY, intro: true });

    expect(html).toContain('animate-cell-in');
    expect(html).toContain('animation-delay:0ms');
    expect(html).toContain(`animation-delay:${15 * 18}ms`);
  });

  it('사용량이 전혀 없어도 NaN 없이 그린다', () => {
    const html = render(MiniHeatmap, { daily: empty, todayKey: TODAY });

    expect(html.match(/data-level="0"/g)).toHaveLength(16 * 7);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });
});
