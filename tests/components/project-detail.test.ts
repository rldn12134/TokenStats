import { describe, expect, it } from 'vitest';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DayBreakdownPanel } from '@/components/project/DayBreakdownPanel';
import { ProjectDetailView } from '@/components/project/ProjectDetailView';
import { ProjectHero } from '@/components/project/ProjectHero';
import { SessionTable } from '@/components/project/SessionTable';
import { activeDayCount } from '@/shared/contribution';
import { formatTokens } from '@/shared/formatters';
import { shiftDateKey } from '@/shared/heatmap';
import { modelColor } from '@/shared/modelColors';
import type { DailyPoint, DayDetail, ProjectDetail, SessionSummary } from '@/shared/types';

const TODAY = '2026-12-04';

function render<P extends object>(component: FunctionComponent<P>, props: P): string {
  return renderToStaticMarkup(createElement(component, props));
}

function session(overrides: Partial<SessionSummary>): SessionSummary {
  return {
    deviceId: 'd1',
    client: 'claude',
    sessionId: 's1',
    folderLabel: 'app',
    totalTokens: 600,
    costUsd: 0.6,
    messageCount: 5,
    activeTimeMs: 600_000,
    startedAt: '2026-12-01T01:00:00.000Z',
    lastUsedAt: '2026-12-01T02:00:00.000Z',
    models: [{ model: 'claude-opus-4', tokens: 600, share: 1 }],
    ...overrides
  };
}

/** Task 5 테스트와 같은 값의 하루 상세 */
const day: DayDetail = {
  date: '2026-12-01',
  tokens: 1000,
  costUsd: 1,
  unpricedTokens: 100,
  messageCount: 8,
  tokenComponents: {
    inputTokens: 400,
    outputTokens: 300,
    cacheReadTokens: 250,
    cacheWriteTokens: 50,
    reasoningTokens: 30,
    measuredTokens: 1000
  },
  models: [
    { model: 'claude-opus-4', tokens: 600, share: 0.6 },
    { model: 'gpt-5', tokens: 400, share: 0.4 }
  ],
  clients: [
    { client: 'claude', tokens: 600, share: 0.6 },
    { client: 'codex', tokens: 400, share: 0.4 }
  ],
  sessions: [
    session({}),
    session({
      deviceId: 'd2',
      client: 'codex',
      sessionId: 's2',
      totalTokens: 400,
      costUsd: 0.4,
      messageCount: 3,
      models: [{ model: 'gpt-5', tokens: 400, share: 1 }]
    })
  ]
};

const dayProps = { day, date: '2026-12-01', loading: false, currency: 'USD' as const, isAdmin: false };

function dailyWith(usage: Record<string, number>): DailyPoint[] {
  const points: DailyPoint[] = [];
  for (let date = '2025-11-29'; date <= TODAY; date = shiftDateKey(date, 1)) {
    points.push({ date, tokens: usage[date] ?? 0, costUsd: 0 });
  }
  return points;
}

function detailWith(overrides: Partial<ProjectDetail>): ProjectDetail {
  const zero = { tokens: 0, costUsd: 0 };
  return {
    slug: 'app',
    name: 'App',
    isPublic: true,
    iconUpdatedAt: null,
    period: 'allTime',
    tokens: 0,
    costUsd: 0,
    unpricedTokens: 0,
    activeTimeMs: null,
    models: [],
    clients: [],
    daily: dailyWith({}),
    updatedAt: null,
    periodTotals: { today: zero, month: zero, last30: zero, allTime: zero },
    tokenComponents: {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      reasoningTokens: 0,
      measuredTokens: 0
    },
    recentSessions: [],
    trend: [],
    modelTrend: { models: [], points: [] },
    ...overrides
  };
}

/** 총 토큰만 공개한 프로젝트 */
const tokensOnly: ProjectDetail = {
  slug: 'app',
  name: 'App',
  isPublic: true,
  iconUpdatedAt: null,
  period: 'allTime',
  tokens: 1234,
  updatedAt: null,
  periodTotals: { today: { tokens: 0 }, month: { tokens: 0 }, last30: { tokens: 0 }, allTime: { tokens: 1234 } }
};

describe('프로젝트 상세', () => {
  it('하루 상세는 날짜 제목, 합계, 토큰 종류, 모델, 세션을 보여준다', () => {
    const html = render(DayBreakdownPanel, dayProps);

    expect(html).toContain('12월 1일 화요일');
    expect(html).toContain(formatTokens(1000));
    expect(html).toContain('캐시 읽기');
    expect(html).toContain('claude-opus-4');
    expect(html).toContain('메시지');
    expect(html).toContain('클라이언트');
    expect(html).toContain('codex');
    expect(html).not.toContain('이 날은 기록된 사용량이 없습니다');
    expect(html).not.toContain('NaN');
  });

  it('모델 순위는 제공사 아이콘을, 클라이언트 순위는 색 사각형을 그린다', () => {
    const detail = detailWith({ models: day.models, clients: day.clients });
    const views = [
      render(ProjectDetailView, { initial: detail, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false }),
      render(DayBreakdownPanel, dayProps)
    ];

    for (const html of views) {
      const lists = html.match(/<ol .*?<\/ol>/g) ?? [];
      expect(lists).toHaveLength(2);
      const [models, clients] = lists;
      expect(models).toContain('data-provider="claude"');
      expect(models).toContain('data-provider="openai"');
      expect(models).not.toContain('rounded-[2px]');
      expect(models).toContain(`width:100%;background:${modelColor('claude-opus-4')}`);
      expect(clients).not.toContain('data-provider');
      expect(clients.match(/rounded-\[2px\]/g)).toHaveLength(2);
    }
  });

  it('좁은 화면에서 추론 칸은 두 열을 차지해 빈 칸이 남지 않는다', () => {
    const html = render(DayBreakdownPanel, dayProps);

    expect(html).toMatch(/<div class="[^"]*col-span-2 sm:col-span-1[^"]*"[^>]*><div[^>]*>추론</);
    expect(html.match(/col-span-2/g)).toHaveLength(1);
  });

  it('기록 없는 날은 안내 문구를 보여준다', () => {
    const empty = render(DayBreakdownPanel, { ...dayProps, day: null, date: '2026-11-20' });
    expect(empty).toContain('11월 20일 금요일');
    expect(empty).toContain('이 날은 기록된 사용량이 없습니다');

    const zero = render(DayBreakdownPanel, {
      ...dayProps,
      date: '2026-11-20',
      day: {
        ...day,
        date: '2026-11-20',
        tokens: 0,
        costUsd: 0,
        unpricedTokens: 0,
        messageCount: 0,
        tokenComponents: { ...day.tokenComponents!, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, reasoningTokens: 0, measuredTokens: 0 },
        models: [],
        clients: [],
        sessions: []
      }
    });
    expect(zero).toContain('이 날은 기록된 사용량이 없습니다');
    expect(zero).not.toContain('NaN');
  });

  it('불러오기에 실패하면 사용량 없음 대신 실패 안내와 다시 시도 버튼을 보여준다', () => {
    // 이전 날(12월 1일) 데이터가 남아 있는 채로 11월 20일 요청이 실패한 상태
    const html = render(DayBreakdownPanel, {
      ...dayProps,
      date: '2026-11-20',
      error: '요청 실패 (500)',
      onRetry: () => {}
    });

    expect(html).toContain('11월 20일 금요일');
    expect(html).toContain('이 날의 데이터를 불러오지 못했습니다');
    expect(html).toContain('다시 시도');
    expect(html).not.toContain('이 날은 기록된 사용량이 없습니다');
    expect(html).not.toContain('claude-opus-4');
  });

  it('관리자가 아니면 세션 표에 폴더 열이 없다', () => {
    expect(render(DayBreakdownPanel, dayProps)).not.toContain('폴더');
    expect(render(DayBreakdownPanel, { ...dayProps, isAdmin: true })).toContain('폴더');
  });

  it('머리말 이름 상자는 아래 날짜 줄이 아니라 글자 너비에 맞춘다', () => {
    const html = render(ProjectHero, { detail: detailWith({}), todayKey: TODAY, currency: 'USD', intro: false });
    const classes = html.match(/<h1 class="([^"]*)"/)?.[1].split(' ');

    for (const name of ['w-fit', 'max-w-full', 'truncate']) expect(classes).toContain(name);
  });

  it('머리말은 활동일과 대표 이미지 대체 타일을 보여준다', () => {
    const detail = detailWith({
      tokens: 1_234_567,
      costUsd: 12.5,
      unpricedTokens: 100,
      daily: dailyWith({ '2026-12-01': 500, '2026-11-02': 300, '2025-11-29': 900 })
    });
    const count = activeDayCount(detail.daily!, TODAY);
    expect(count).toBe(2);

    const html = render(ProjectHero, { detail, todayKey: TODAY, currency: 'USD', intro: false });

    expect(html).toContain('App');
    expect(html).toContain('공개');
    expect(html).toContain('>A<');
    expect(html).toContain('활동일');
    expect(html).toContain(`>${count}<`);
    expect(html).toContain('최근 1년');
    expect(html).toContain(formatTokens(1_234_567, 'full'));
    expect(html).toContain('가격 정보 없는 토큰');
    expect(html).toContain('세션 시간 데이터 없음');
    expect(html).not.toContain('NaN');
  });

  it('사용량이 없는 프로젝트의 머리말에 NaN이 없다', () => {
    const html = render(ProjectHero, { detail: detailWith({ isPublic: false }), todayKey: TODAY, currency: 'KRW', intro: true });

    expect(html).toContain('비공개');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('가격 정보 없는 토큰');
  });

  it('머리말은 없는 값의 칸을 그리지 않고 남은 칸 수로 열을 정한다', () => {
    const { costUsd, unpricedTokens, activeTimeMs, ...rest } = detailWith({});
    const html = render(ProjectHero, { detail: rest, todayKey: TODAY, currency: 'USD', intro: false });

    expect(html).not.toContain('비용');
    expect(html).not.toContain('활성 시간');
    expect(html).toContain('활동일');
    expect(html).toContain('lg:grid-cols-2');
  });

  it('하루 상세는 없는 값의 칸, 순위, 세션 표를 그리지 않는다', () => {
    const minimal: DayDetail = { date: day.date, tokens: day.tokens };
    const html = render(DayBreakdownPanel, { ...dayProps, day: minimal, date: day.date, error: null, onRetry: () => {} });

    expect(html).toContain('총 토큰');
    for (const text of ['비용', '메시지', '추론', 'claude-opus-4', '이 날에 기록된 세션이 없습니다']) {
      expect(html).not.toContain(text);
    }
  });

  it('하루 상세는 순위가 하나만 있으면 두 열 격자를 쓰지 않는다', () => {
    const html = render(DayBreakdownPanel, { ...dayProps, day: { date: day.date, tokens: day.tokens, models: day.models } });

    expect(html).toContain('claude-opus-4');
    expect(html).not.toContain('클라이언트');
    expect(html).not.toContain('md:grid-cols-2');
  });

  it('세션 표는 첫 세션에 없는 필드의 열을 빼고, sessionId 없이도 행을 모두 그린다', () => {
    const bare = { totalTokens: 10, messageCount: 1, startedAt: null, lastUsedAt: '2026-12-01T02:00:00.000Z' };
    const html = render(SessionTable, { sessions: [bare, { ...bare, totalTokens: 20 }], currency: 'USD', isAdmin: false, emptyText: '' });

    for (const text of ['클라이언트', '모델', '활성 시간', '비용']) expect(html).not.toContain(text);
    expect(html).toContain('메시지');
    expect(html.match(/<tr/g)).toHaveLength(3); // 머리글 1 + 행 2
  });

  it('세션 표는 활성 시간이 null이면 열을 두고 —로 보여준다', () => {
    const html = render(SessionTable, { sessions: [session({ activeTimeMs: null })], currency: 'USD', isAdmin: false, emptyText: '' });

    expect(html).toContain('활성 시간');
    expect(html).toContain('>—<');
  });

  it('상세 화면은 총 토큰만 있는 공개 데이터로도 그려진다', () => {
    const html = render(ProjectDetailView, { initial: tokensOnly, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false });

    expect(html).toContain(formatTokens(1234));
    for (const text of ['화폐', '토큰 구성', '최근 세션', '클라이언트', '활동', '선택한 날']) expect(html).not.toContain(text);
  });

  it('상세 화면은 순위가 하나만 있으면 두 열 격자를 쓰지 않는다', () => {
    const initial: ProjectDetail = { ...tokensOnly, models: day.models };
    const html = render(ProjectDetailView, { initial, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false });

    expect(html).toContain('claude-opus-4');
    expect(html).not.toContain('클라이언트');
    expect(html).not.toContain('lg:grid-cols-2');
  });

  it('아래쪽 패널이 하나도 없으면 빈 묶음을 두지 않는다', () => {
    const renderView = (initial: ProjectDetail) =>
      render(ProjectDetailView, { initial, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false });
    const wrapper = 'class="space-y-4 transition-opacity';

    expect(renderView(tokensOnly)).not.toContain(wrapper);
    // 패널이 하나라도 있으면 묶음을 그린다.
    for (const panel of [{ modelTrend: { models: [], points: [] } }, { tokenComponents: day.tokenComponents }, { models: day.models }, { clients: day.clients }, { recentSessions: [] }]) {
      expect(renderView({ ...tokensOnly, ...panel })).toContain(wrapper);
    }
  });
  it('하루 상세가 꺼진 공개 상세는 하루 상세 패널과 안내 문구 없이 잔디만 그린다', () => {
    const points: DailyPoint[] = [{ date: TODAY, tokens: 500 }];
    const renderView = (initial: ProjectDetail) =>
      render(ProjectDetailView, { initial, initialDay: null, initialDate: TODAY, todayKey: TODAY, isAdmin: false });

    const hidden = renderView({ ...tokensOnly, daily: points, dayDetail: false });
    expect(hidden).toContain('aria-label="일별 토큰 사용량"');
    expect(hidden).toContain('적음');
    expect(hidden).not.toContain('날짜를 누르면');
    expect(hidden).not.toContain('선택한 날');
    // 누를 수 없는 칸은 버튼으로 알리지 않는다(손가락 커서, 탭 이동도 없음). 칸 안내 문구는 남는다.
    expect(hidden).not.toMatch(/data-date="[^"]*"[^>]*role="button"|role="button"[^>]*data-date=/);
    expect(hidden).toContain('500 토큰');
    expect(hidden).not.toContain('cursor-pointer');

    const shown = renderView({ ...tokensOnly, daily: points });
    expect(shown).toContain('날짜를 누르면');
    expect(shown).toContain('선택한 날');
    expect(shown).toMatch(/role="button"/);
    expect(shown).toContain('cursor-pointer');
  });
});
