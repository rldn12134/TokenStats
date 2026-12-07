import { describe, expect, it } from 'vitest';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ContributionGraph } from '@/components/charts/ContributionGraph';
import { MiniHeatmap } from '@/components/charts/MiniHeatmap';
import { ModelStackChart } from '@/components/charts/ModelStackChart';
import { RankingList } from '@/components/charts/RankingList';
import { TokenMixBar } from '@/components/charts/TokenMixBar';
import { formatPercent } from '@/shared/formatters';
import { buildHeatmapGrid, shiftDateKey } from '@/shared/heatmap';
import { modelColor, modelCssColor, TOKEN_KIND_COLORS } from '@/shared/modelColors';
import type { DailyPoint, ModelTrend, TokenComponents } from '@/shared/types';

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
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: '2026-12-01', onSelectDate: () => {} });

    expect(html.match(/data-date="/g)).toHaveLength(pastCells);
    expect(html.match(/role="button"/g)).toHaveLength(pastCells);
    expect(html.match(/tabindex="0"/g)).toHaveLength(pastCells);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/stroke-foreground/g)).toHaveLength(1);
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
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '3d', selectedDate: '2026-12-01', onSelectDate: () => {} });

    expect(html.match(/<g data-date="/g)).toHaveLength(pastCells);
    const groups = [...html.matchAll(/<g data-date="[^"]+"[^>]*>(.*?)<\/g>/g)];
    expect(groups.every((group) => group[1].match(/<polygon /g)?.length === 3)).toBe(true);
    // 칸의 면 세 개에 더해 선택 칸의 윗면 테두리를 하나 덧그린다.
    expect(html.match(/<polygon /g)).toHaveLength(pastCells * 3 + 1);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toContain('data-date="2026-12-01" data-level="5"');
    expect(html).not.toContain('data-date="2026-12-05"');
  });

  it('3D 잔디는 선택 칸의 테두리를 모든 막대 뒤에 다시 그려 앞 막대에 가려지지 않게 한다', () => {
    const props = { daily, todayKey: TODAY, mode: '3d' as const };
    const html = render(ContributionGraph, { ...props, selectedDate: '2026-12-01' });
    const afterBars = html.slice(html.lastIndexOf('</g>') + '</g>'.length);
    const overlay = afterBars.match(/<polygon [^>]*>/)?.[0] ?? '';
    const group = html.match(/<g data-date="2026-12-01"[^>]*>(.*?)<\/g>/)?.[1] ?? '';
    const top = [...group.matchAll(/points="([^"]+)"/g)].at(-1)?.[1];

    expect(overlay).toContain(`points="${top}"`);
    expect(overlay).toContain('fill="none"');
    expect(overlay).toContain('class="stroke-foreground"');
    expect(overlay).toContain('pointer-events="none"');

    const none = render(ContributionGraph, { ...props, selectedDate: null });
    expect(none.slice(none.lastIndexOf('</g>'))).not.toContain('<polygon');
    expect(none).not.toContain('stroke="#fff"');
  });

  it('2D 잔디는 마지막 줄과 열의 선택 테두리가 잘리지 않게 SVG 밖까지 그린다', () => {
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: TODAY });

    expect(html).toMatch(/<svg [^>]*class="[^"]*overflow-visible/);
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

  it('진입 연출 중에만 잔디 위에 가림막을 하나 둔다', () => {
    for (const mode of ['2d', '3d'] as const) {
      const props = { daily, todayKey: TODAY, mode, selectedDate: '2026-12-01' };
      const on = render(ContributionGraph, { ...props, intro: true });

      expect(on.match(/data-slot="reveal-mask"/g)).toHaveLength(1);
      // 상세에서는 새 화면이 나타나기 시작하는 150ms 뒤부터 걷는다.
      expect(on).toContain('animation-duration:900ms;animation-delay:150ms');
      // 칸과 선택 테두리에는 따로 애니메이션을 붙이지 않는다.
      expect(on).not.toContain('animate-cell-in');
      expect(on).not.toContain('animate-fade-in');
      expect(render(ContributionGraph, { ...props, intro: false })).not.toContain('reveal-mask');
    }
  });

  it('가림막은 가로 스크롤 안쪽에서 그래프 전체 너비를 덮고 클릭을 막지 않는다', () => {
    const html = render(ContributionGraph, { daily, todayKey: TODAY, mode: '2d', selectedDate: null, intro: true });

    // 좁은 화면에서 SVG가 넘치면 감싼 요소도 같이 넓어져야 보이는 영역이 덮인다.
    expect(html).toMatch(/class="[^"]*overflow-x-auto[^"]*"><div class="relative min-w-min"><svg /);
    // 가림막이 밖으로 밀려나도 스크롤 너비가 늘지 않게 바깥에서 잘라낸다.
    const mask = html.match(/<div [^>]*data-slot="reveal-mask"[^>]*>/)?.[0] ?? '';
    for (const text of ['aria-hidden="true"', 'pointer-events-none', 'absolute', 'overflow-hidden']) {
      expect(mask).toContain(text);
    }
    expect(html).toMatch(/class="[^"]*animate-reveal-mask[^"]*bg-panel/);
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
    expect(html).not.toContain('reveal-mask');
  });

  it('진입 연출 중에는 칸 대신 가림막 한 장만 움직인다', () => {
    const html = render(MiniHeatmap, { daily, todayKey: TODAY, intro: true });

    expect(html.match(/data-slot="reveal-mask"/g)).toHaveLength(1);
    expect(html).toContain('animation-duration:520ms;animation-delay:0ms');
    expect(html.match(/animate-/g)).toHaveLength(1);
    expect(html.match(/data-level="/g)).toHaveLength(16 * 7);
  });

  it('사용량이 전혀 없어도 NaN 없이 그린다', () => {
    const html = render(MiniHeatmap, { daily: empty, todayKey: TODAY });

    expect(html.match(/data-level="0"/g)).toHaveLength(16 * 7);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });
});

/** 2026-11-01부터 `days`일 동안 날마다 같은 값을 가진 모델별 추이. */
function trendOf(models: string[], values: number[], days = 30): ModelTrend {
  return {
    models,
    points: Array.from({ length: days }, (_, index) => ({ date: shiftDateKey('2026-11-01', index), values }))
  };
}

describe('ModelStackChart', () => {
  const trend = trendOf(['a', 'b', '기타'], [300, 200, 100]);

  it('누적 차트는 모델마다 층 하나를 그리고 범례를 붙인다', () => {
    const html = render(ModelStackChart, { trend });

    expect(html.match(/data-model=/g)).toHaveLength(3);
    for (const model of trend.models) {
      expect(html).toMatch(new RegExp(`<path data-model="${model}"[^>]* style="fill:${modelCssColor(model)}" fill-opacity="0.85"`));
    }
    expect(html).toContain('viewBox="0 0 1000 240"');
    expect(html).toContain('preserveAspectRatio="none"');
    expect(html.match(/stroke-width="1.5"/g)).toHaveLength(3);
    expect(html).toContain('>기타<');
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
    expect(html).not.toContain('role="tooltip"');
  });

  it('누적 차트 범례는 기타를 색 점으로, 제공사 모델을 아이콘으로 그린다', () => {
    const html = render(ModelStackChart, { trend: trendOf(['claude-opus-4', 'local-llm', '기타'], [300, 200, 100]) });
    const legend = html.match(/<ul .*?<\/ul>/)?.[0] ?? '';

    expect(legend.match(/data-provider="claude"/g)).toHaveLength(1);
    expect(legend.match(/data-provider="none"/g)).toHaveLength(2);
    expect(legend).toContain(`background:${modelColor('기타')}`);
  });

  it('누적 차트는 y축 눈금 4개와 x축 날짜 라벨 5개를 둔다', () => {
    const html = render(ModelStackChart, { trend, height: 300 });

    expect(html).toContain('viewBox="0 0 1000 300"');
    expect([...html.matchAll(/data-tick="y"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual(['0', '200', '400', '600']);
    expect([...html.matchAll(/data-tick="x"[^>]*>([^<]*)</g)].map((m) => m[1])).toEqual([
      '2026.11.01',
      '2026.11.08',
      '2026.11.16',
      '2026.11.23',
      '2026.11.30'
    ]);
  });

  it('좁은 화면에서는 날짜 라벨이 겹치지 않게 두 번째와 네 번째를 숨긴다', () => {
    const html = render(ModelStackChart, { trend });
    const hidden = [...html.matchAll(/<span data-tick="x" class="([^"]*)"/g)].map((m) =>
      m[1].includes('hidden sm:block')
    );

    expect(hidden).toEqual([false, true, false, true, false]);
    // 라벨이 3개뿐이면 겹치지 않으므로 숨기지 않는다.
    expect(render(ModelStackChart, { trend: trendOf(['a'], [100], 3) })).not.toContain('hidden sm:block');
  });

  it('누적 차트는 점이 하나뿐이어도 폭 전체에 그린다', () => {
    const html = render(ModelStackChart, { trend: trendOf(['a'], [100], 1) });

    expect(html).toMatch(/<path data-model="a" d="M0,[\d.]+L1000,[\d.]+L1000,[\d.]+L0,[\d.]+Z"/);
    expect(html.match(/data-tick="x"/g)).toHaveLength(1);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('누적 차트는 진입 연출 중에만 가림막을 걷어 왼쪽부터 드러난다', () => {
    const on = render(ModelStackChart, { trend, intro: true });

    expect(on.match(/data-slot="reveal-mask"/g)).toHaveLength(1);
    // 지연 150ms와 합쳐도 진입 구간(1200ms)이 끝나기 전에 다 걷힌다.
    expect(on).toContain('animation-duration:1000ms;animation-delay:150ms');
    expect(on).not.toContain('animate-reveal-x');
    expect(render(ModelStackChart, { trend })).not.toContain('reveal-mask');
  });

  it('누적 차트는 데이터가 없으면 빈 상태 문구를 보여준다', () => {
    for (const empty of [trendOf([], []), trendOf(['a', 'b'], [0, 0]), trendOf(['a'], [100], 0)]) {
      const html = render(ModelStackChart, { trend: empty });

      expect(html).toContain('이 기간의 모델 데이터가 없습니다.');
      expect(html).not.toContain('<svg');
      expect(html).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

const noTokens: TokenComponents = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  reasoningTokens: 0,
  measuredTokens: 0
};

describe('TokenMixBar', () => {
  const components: TokenComponents = {
    inputTokens: 100,
    outputTokens: 100,
    cacheReadTokens: 200,
    cacheWriteTokens: 0,
    reasoningTokens: 50,
    measuredTokens: 400
  };

  it('토큰 구성은 4가지만 비율에 넣고 추론은 값만 보여준다', () => {
    const html = render(TokenMixBar, { components });

    expect(html.match(/data-kind="/g)).toHaveLength(4);
    for (const kind of ['input', 'output', 'cacheRead', 'cacheWrite'] as const) {
      expect(html).toMatch(new RegExp(`data-kind="${kind}"[^>]*background:${TOKEN_KIND_COLORS[kind]}`));
    }
    expect(html).toContain(formatPercent(0.25));
    expect(html).toContain(formatPercent(0.5));
    for (const label of ['입력', '출력', '캐시 읽기', '캐시 쓰기', '추론']) expect(html).toContain(label);
    expect(html).toContain('>50<');
    expect(html).not.toContain(formatPercent(50 / 400));
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('토큰 구성은 진입 연출 중에만 막대가 자라난다', () => {
    expect(render(TokenMixBar, { components, intro: true })).toContain('animate-grow-x');
    expect(render(TokenMixBar, { components })).not.toContain('animate-grow-x');
  });

  it('토큰 구성은 세션 데이터가 없으면 빈 상태 문구다', () => {
    for (const empty of [noTokens, { ...noTokens, reasoningTokens: 50 }]) {
      const html = render(TokenMixBar, { components: empty });

      expect(html).toContain('이 기간의 세션 데이터가 없습니다.');
      expect(html).not.toContain('data-kind=');
      expect(html).not.toMatch(/NaN|Infinity|undefined/);
    }
  });
});

describe('RankingList', () => {
  const items = [
    { name: 'alpha', tokens: 3000, share: 0.75, color: '#ff7a45' },
    { name: 'beta', tokens: 1000, share: 0.25 }
  ];

  it('순위 목록은 번호와 비율을 보여주고 비면 안내 문구를 보여준다', () => {
    const html = render(RankingList, { items, emptyText: '데이터 없음' });

    expect([...html.matchAll(/data-rank="(\d+)"/g)].map((m) => m[1])).toEqual(['1', '2']);
    for (const text of ['alpha', 'beta', '3K', '1K', '75%', '25%']) expect(html).toContain(`>${text}<`);
    expect(html).not.toContain('데이터 없음');

    const empty = render(RankingList, { items: [], emptyText: '데이터 없음' });
    expect(empty).toContain('데이터 없음');
    expect(empty).not.toContain('<ol');
  });

  it('순위 목록은 표시가 있는 항목에 색 사각형 대신 그것을 그린다', () => {
    const marked = [{ name: 'alpha', tokens: 10, share: 1, color: '#ff7a45', mark: createElement('i', { 'data-mark': 'a' }) }];
    const html = render(RankingList, { items: marked, emptyText: '' });

    expect(html).toContain('<i data-mark="a"></i>');
    expect(html).not.toContain('rounded-[2px]');
    expect(html).toContain('width:100%;background:#ff7a45');
  });

  it('순위 목록의 막대는 1위를 가득 채우고 색이 없으면 강조색을 쓴다', () => {
    const html = render(RankingList, { items, emptyText: '' });

    expect(html).toContain('width:100%;background:#ff7a45');
    expect(html).toMatch(/width:33\.3+\d*%;background:var\(--color-primary\)/);
  });

  it('순위 목록은 토큰이 모두 0이어도 NaN 없이 빈 막대를 그린다', () => {
    const html = render(RankingList, { items: [{ name: 'alpha', tokens: 0, share: 0 }], emptyText: '' });

    expect(html).toContain('width:0%');
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('순위 목록은 진입 연출 중에만 막대가 자라난다', () => {
    expect(render(RankingList, { items, emptyText: '', intro: true }).match(/animate-grow-x/g)).toHaveLength(2);
    expect(render(RankingList, { items, emptyText: '' })).not.toContain('animate-grow-x');
  });
});
