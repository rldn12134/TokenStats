import { describe, expect, it } from 'vitest';
import { createElement, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectCard } from '@/components/home/ProjectCard';
import { ProjectGrid, usePeriodChanged } from '@/components/home/ProjectGrid';
import { markAppHydrated, resetAppHydratedForTests } from '@/components/motion/useInitialLoad';
import { AdminProjectsView } from '@/components/admin/AdminProjectsView';
import { withRouter } from '../helpers/router';
import { SessionTable } from '@/components/project/SessionTable';
import { formatCost, formatTokens } from '@/shared/formatters';
import { shiftDateKey } from '@/shared/heatmap';
import { toProjectCardData } from '@/shared/projectCard';
import { modelColor } from '@/shared/modelColors';
import type { PeriodKey, ProjectCardData, ProjectSummary } from '@/shared/types';

const TODAY = '2026-12-04';
const USED: Record<string, number> = { '2026-12-04': 300, '2026-12-01': 200, '2026-11-20': 100 };

const summaryFixture: ProjectSummary = {
  slug: 'app',
  name: 'App',
  isPublic: true,
  iconUpdatedAt: null,
  period: 'allTime',
  tokens: 1_234_567,
  costUsd: 12.5,
  unpricedTokens: 0,
  activeTimeMs: null,
  models: [{ model: 'claude-opus-4', tokens: 10, share: 1 }],
  clients: [],
  daily: Array.from({ length: 371 }, (_, i) => {
    const date = shiftDateKey(TODAY, i - 370);
    return { date, tokens: USED[date] ?? 0, costUsd: 0 };
  }),
  updatedAt: null
};

const cardFixture = toProjectCardData(summaryFixture);

function renderCard(project: ProjectCardData, index = 0, intro = true): string {
  return renderToStaticMarkup(createElement(ProjectCard, { project, todayKey: TODAY, index, intro }));
}

describe('홈 카드 데이터', () => {
  it('카드가 그리는 값만 담는다', () => {
    const card = toProjectCardData({
      ...summaryFixture,
      models: [
        { model: 'claude-opus-4', tokens: 10, share: 0.9 },
        { model: 'gpt-5', tokens: 1, share: 0.1 }
      ],
      clients: [{ client: 'claude', tokens: 10, share: 1 }]
    });

    expect(Object.keys(card).sort()).toEqual(['costUsd', 'daily', 'iconUpdatedAt', 'name', 'slug', 'tokens', 'topModel']);
    expect(card).toMatchObject({ slug: 'app', name: 'App', iconUpdatedAt: null, tokens: 1_234_567, costUsd: 12.5 });
    expect(card.topModel).toBe('claude-opus-4');
    expect(card.daily).toHaveLength(summaryFixture.daily.length);
    for (const point of card.daily) expect(Object.keys(point)).toEqual(['date', 'tokens']);
    expect(card.daily.at(-1)).toEqual({ date: TODAY, tokens: 300 });
  });

  it('모델이 없으면 주요 모델은 null이다', () => {
    expect(toProjectCardData({ ...summaryFixture, models: [] }).topModel).toBeNull();
  });
});

describe('홈 프로젝트 카드', () => {
  it('이름 상자는 글자 너비에 맞춰 상세 머리말로 찌그러지지 않고 이어진다', () => {
    const classes = renderCard(cardFixture).match(/<h2 class="([^"]*)"/)?.[1].split(' ');

    for (const name of ['w-fit', 'max-w-full', 'truncate']) expect(classes).toContain(name);
  });

  it('카드는 상세 링크, 대체 타일, 토큰, 16주 잔디, 활동일, 주요 모델을 보여준다', () => {
    const html = renderCard(cardFixture);

    expect(html).toContain('href="/p/app"');
    expect(html).toContain('>/app<');
    expect(html).toContain('linear-gradient(135deg,var(--icon-tile-from),var(--icon-tile-to))');
    expect(html).toContain('width:48px');
    expect(html).toContain(formatTokens(summaryFixture.tokens));
    expect(html).toContain(formatCost(summaryFixture.costUsd));
    expect(html.match(/data-level="/g)).toHaveLength(16 * 7);
    expect(html).toContain('data-slot="reveal-mask"');
    expect(html).toContain('활동일');
    expect(html).toContain('>3일<');
    expect(html).toContain('claude-opus-4');
    expect(html).toContain(`fill:${modelColor('claude-opus-4')}`);
    expect(html).not.toContain('NaN');
  });

  it('세션 표와 홈 카드의 모델 표시가 아이콘이다', () => {
    const table = renderToStaticMarkup(
      createElement(SessionTable, {
        sessions: [
          {
            deviceId: 'd1',
            client: 'codex',
            sessionId: 's1',
            folderLabel: 'app',
            totalTokens: 1,
            costUsd: 0,
            messageCount: 1,
            activeTimeMs: 0,
            startedAt: '2026-12-01T01:00:00.000Z',
            lastUsedAt: '2026-12-01T02:00:00.000Z',
            models: [{ model: 'gpt-5', tokens: 1, share: 1 }]
          }
        ],
        currency: 'USD',
        isAdmin: false,
        emptyText: ''
      })
    );

    expect(table).toContain('data-provider="openai"');
    expect(table).not.toContain('rounded-[2px]');
    expect(renderCard(cardFixture)).toContain('data-provider="claude"');
  });

  it('주요 모델이 없으면 대시를 보여준다', () => {
    const html = renderCard({ ...cardFixture, tokens: 0, costUsd: 0, topModel: null, daily: [] });

    expect(html).toContain('>—<');
    expect(html).toContain('>0일<');
    expect(html).not.toContain('claude-opus-4');
    expect(html).not.toContain('NaN');
  });

  it('카드는 240ms 동안 순서대로 40ms씩 늦게 나타나고 지연은 다섯 번째부터 늘지 않는다', () => {
    const delayOf = (index: number) =>
      renderCard(cardFixture, index).match(/^<a[^>]*style="animation-delay:(\d+)ms;animation-duration:240ms"/)?.[1];

    expect(renderCard(cardFixture)).toMatch(/^<a[^>]*class="[^"]*animate-fade-up/);
    expect([0, 1, 4, 9].map(delayOf)).toEqual(['0', '40', '160', '160']);
  });

  it('진입 연출이 끝나면 카드와 잔디에 애니메이션을 붙이지 않는다', () => {
    const during = renderCard(cardFixture, 2, true);
    const after = renderCard(cardFixture, 2, false);

    expect(during).toContain('animate-fade-up');
    expect(during).toContain('data-slot="reveal-mask"');
    expect(after).not.toContain('reveal-mask');
    expect(after).not.toContain('animate-');
    expect(after).not.toContain('animation-');
    expect(after.match(/data-level="/g)).toHaveLength(16 * 7);
  });

  it('카드 목록은 서버 렌더에서 진입 연출을 켠 채 받은 순서대로 그린다', () => {
    const projects = [cardFixture, { ...cardFixture, slug: 'second' }];
    const html = renderToStaticMarkup(createElement(ProjectGrid, { projects, todayKey: TODAY, period: 'allTime' }));

    expect([...html.matchAll(/href="\/p\/([a-z]+)"/g)].map((match) => match[1])).toEqual(['app', 'second']);
    expect(html.match(/animate-fade-up/g)).toHaveLength(2);
    expect(html).toContain('animation-delay:40ms;animation-duration:240ms');
  });

  it('기간이 한 번이라도 바뀌면 처음 기간으로 돌아와도 바뀐 것으로 본다', () => {
    // 서버 렌더는 같은 컴포넌트의 렌더 중 상태 갱신을 처리하므로, 기간이 차례로 바뀌는 상황을 재현할 수 있다.
    function Probe({ periods }: { periods: PeriodKey[] }) {
      const [step, setStep] = useState(0);
      const changed = usePeriodChanged(periods[step]);
      if (step < periods.length - 1) setStep(step + 1);
      return createElement('span', null, `${periods[step]}/${changed}`);
    }
    const result = (periods: PeriodKey[]) => renderToStaticMarkup(createElement(Probe, { periods }));

    expect(result(['allTime'])).toBe('<span>allTime/false</span>');
    expect(result(['allTime', 'last30'])).toBe('<span>last30/true</span>');
    expect(result(['allTime', 'last30', 'allTime'])).toBe('<span>allTime/true</span>');
  });
});

describe('목록 카드 진입 연출', () => {
  const cards: ProjectCardData[] = [
    { ...cardFixture, slug: 'a', name: 'A' },
    { ...cardFixture, slug: 'b', name: 'B' }
  ];

  it('처음 페이지를 열 때만 카드가 차례로 올라오고, 앱 안에서 이동해 오면 제자리에 있다', () => {
    // 아이콘·이름이 이어져 들어오는 카드가 동시에 올라오면, 같은 크기 아이콘의 도착 위치가 어긋나 끝에서 튄다.
    resetAppHydratedForTests();
    try {
      const first = renderToStaticMarkup(createElement(ProjectGrid, { projects: cards, todayKey: TODAY, period: 'allTime' }));
      expect(first.match(/animate-fade-up/g)).toHaveLength(2);

      markAppHydrated();
      const later = renderToStaticMarkup(createElement(ProjectGrid, { projects: cards, todayKey: TODAY, period: 'allTime' }));
      expect(later).not.toContain('animate-fade-up');

      const admin = renderToStaticMarkup(
        withRouter(
          createElement(AdminProjectsView, {
            projects: cards.map((c) => ({ ...c, isPublic: true, listed: true, folderCount: 1, folderLabels: ['a'] })),
            folders: [],
            todayKey: TODAY
          })
        )
      );
      expect(admin).not.toContain('animate-fade-up');
    } finally {
      resetAppHydratedForTests();
    }
  });
});
