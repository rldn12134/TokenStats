import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VisibilitySettings } from '@/components/admin/edit/VisibilitySettings';
import { ActivityPanel } from '@/components/project/ActivityPanel';
import { DayBreakdownPanel } from '@/components/project/DayBreakdownPanel';
import { ProjectHero } from '@/components/project/ProjectHero';
import { SessionTable } from '@/components/project/SessionTable';
import { Concealed, DayVisibilityItem, DayVisibilityScope, VisibilityEditorContext, VisibilitySection } from '@/components/project/visibilityEditor';
import { DEFAULT_DETAIL_VISIBILITY, type DaySubSection, type DetailVisibility } from '@/shared/detailVisibility';
import type { DayDetail, ProjectDetail, ProjectGroupInfo, SessionSummary } from '@/shared/types';
import { withRouter } from '../helpers/router';

function inEditor(visibility: Partial<DetailVisibility>, element: ReactNode): string {
  return renderToStaticMarkup(
    createElement(
      VisibilityEditorContext.Provider,
      { value: { visibility: { ...DEFAULT_DETAIL_VISIBILITY, ...visibility }, onToggle() {} } },
      element
    )
  );
}

const session: SessionSummary = {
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
  models: [{ model: 'claude-opus-4', tokens: 600, share: 1 }]
};

describe('공개 설정 편집 래퍼', () => {
  it('컨텍스트가 없으면 감싸기는 아무것도 더하지 않는다', () => {
    const plain = renderToStaticMarkup(createElement('p', null, '내용'));
    expect(
      renderToStaticMarkup(createElement(VisibilitySection, { sections: ['models'], toggle: 'models' }, createElement('p', null, '내용')))
    ).toBe(plain);
    expect(renderToStaticMarkup(createElement(Concealed, { section: 'cost' }, createElement('p', null, '내용')))).toBe(plain);
    expect(renderToStaticMarkup(createElement(Concealed, { section: 'cost', block: true }, createElement('p', null, '내용')))).toBe(plain);
  });

  it('켜진 섹션은 공개 토글을 보여주고 덮개는 숨겨 둔다', () => {
    const html = inEditor({}, createElement(VisibilitySection, { sections: ['models'], toggle: 'models' }, createElement('p', null, '내용')));
    expect(html).toContain('data-slot="visibility-section"');
    expect(html).toContain('data-hidden="false"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>[\s\S]*공개/);
    expect(html).not.toContain('비공개');
  });

  it('꺼진 섹션은 덮개와 비공개 토글을 보여준다', () => {
    const html = inEditor(
      { models: false },
      createElement(VisibilitySection, { sections: ['models'], toggle: 'models' }, createElement('p', null, '내용'))
    );
    expect(html).toContain('data-hidden="true"');
    expect(html).toContain('data-slot="visibility-overlay"');
    expect(html).toContain('공개 페이지에서 숨겨짐');
    expect(html).toMatch(/aria-pressed="false"[^>]*>[\s\S]*비공개/);
  });

  it('모델 추세는 일별 활동이 꺼져도 덮인다', () => {
    const hint = '모델과 일별 활동이 모두 공개되어야 표시됩니다';
    const html = inEditor(
      { daily: false },
      createElement(VisibilitySection, { sections: ['models', 'daily'], hint }, createElement('p', null, '추세'))
    );
    expect(html).toContain('data-hidden="true"');
    expect(html).toContain('data-slot="visibility-overlay"');
    expect(html).toContain(hint);
    expect(html).not.toContain('aria-pressed');
  });

  it('꺼진 값은 숨김 표시로 감싼다', () => {
    expect(inEditor({ cost: false }, createElement(Concealed, { section: 'cost' }, '$1.00'))).toMatch(
      /<span data-slot="hidden-value"[^>]*title="공개 페이지에서 숨겨짐"[^>]*>\$1\.00<\/span>/
    );
    expect(inEditor({ cost: true }, createElement(Concealed, { section: 'cost' }, '$1.00'))).toBe('$1.00');
  });

  it('좁은 블록(화폐 선택 등)에서는 숨김 안내 글자가 덮개 밖으로 넘치지 않고 아이콘만 남는다', () => {
    const html = inEditor({ cost: false }, createElement(Concealed, { section: 'cost', block: true }, 'USD'));
    const overlay = html.match(/<div data-slot="hidden-value-overlay"[^>]*>[\s\S]*<\/div>/)?.[0] ?? '';
    // 덮개 너비를 기준으로 글자를 보일지 정한다.
    expect(overlay).toMatch(/class="[^"]*@container/);
    // 아이콘은 항상 보이고, 글자는 덮개가 충분히 넓을 때만 보인다.
    expect(overlay).toMatch(/<svg[^>]*lucide-eye-off/);
    expect(overlay).toMatch(/<span class="[^"]*hidden[^"]*@min-\[9rem\]:block[^"]*"[^>]*>공개 페이지에서 숨겨짐<\/span>/);
    // 넓은 덮개에서도 글자가 덮개보다 넓어지지 않는다.
    expect(overlay).toMatch(/<span class="[^"]*min-w-0[^"]*truncate/);
    expect(inEditor({ models: false }, createElement(Concealed, { section: 'models', block: true }, '목록'))).toMatch(
      /^<div data-slot="hidden-value"/
    );
  });

  it('세션 표는 비용이 꺼지면 비용 칸을 숨김 표시한다', () => {
    const html = inEditor(
      { cost: false },
      createElement(SessionTable, { sessions: [session], currency: 'USD', isAdmin: false, emptyText: '없음' })
    );
    expect(html).toContain('data-slot="hidden-value"');
    expect(html).toMatch(/data-slot="hidden-value"[^>]*>비용</);
    expect(html).not.toContain('폴더');
  });

  it('하루 상세는 세션이 꺼지면 메시지 칸과 세션 목록을 숨김 표시한다', () => {
    const day: DayDetail = { date: '2026-12-01', tokens: 600, costUsd: 0.6, messageCount: 5, sessions: [session] };
    const html = inEditor(
      { sessions: false },
      createElement(DayBreakdownPanel, { day, date: '2026-12-01', loading: false, currency: 'USD', isAdmin: false })
    );
    expect(html.match(/data-slot="hidden-value"/g)).toHaveLength(2);
  });

  it('컨텍스트가 없으면 하루 상세 래퍼는 아무것도 더하지 않는다', () => {
    const plain = renderToStaticMarkup(createElement('p', null, '내용'));
    expect(renderToStaticMarkup(createElement(DayVisibilityScope, null, createElement('p', null, '내용')))).toBe(plain);
    expect(renderToStaticMarkup(createElement(DayVisibilityItem, { section: 'daySessions' }, createElement('p', null, '내용')))).toBe(plain);
  });

  it.each<[DaySubSection, keyof DetailVisibility, string]>([
    ['dayTokenComponents', 'tokenComponents', '토큰 구성 패널이 꺼져 있어 숨겨짐'],
    ['dayModels', 'models', '모델 패널이 꺼져 있어 숨겨짐'],
    ['dayClients', 'clients', '클라이언트 패널이 꺼져 있어 숨겨짐'],
    ['daySessions', 'sessions', '세션 목록 패널이 꺼져 있어 숨겨짐']
  ])('하루 상세 %s는 위쪽 패널이 꺼지면 토글이 비활성이고 이유를 보여준다', (section, parent, reason) => {
    const html = inEditor({ [parent]: false }, createElement(DayVisibilityItem, { section }, '목록'));
    expect(html).toContain('data-slot="day-visibility-item"');
    expect(html).toMatch(/<button[^>]*disabled=""/);
    expect(html).toContain(reason);
    // 화면 낭독기에서도 왜 누를 수 없는지 들린다.
    const id = html.match(/<button[^>]*aria-describedby="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}">${reason}<`);
    expect(html).toContain('data-slot="hidden-value-overlay"');
  });

  it('하루 상세 항목만 끄면 그 부분만 덮이고 토글은 누를 수 있다', () => {
    const html = inEditor({ dayModels: false }, createElement(DayVisibilityItem, { section: 'dayModels' }, '목록'));
    expect(html).toContain('data-slot="hidden-value-overlay"');
    expect(html).toMatch(/<button[^>]*aria-pressed="false"/);
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
    expect(html).not.toContain('패널이 꺼져 있어 숨겨짐');

    const on = inEditor({}, createElement(DayVisibilityItem, { section: 'dayModels' }, '목록'));
    expect(on).toMatch(/<button[^>]*aria-pressed="true"/);
    expect(on).not.toContain('data-slot="hidden-value-overlay"');
  });

  it('하루 상세 안 세션 표는 하루 상세 클라이언트가 꺼지면 클라이언트 칸을 숨김 표시한다', () => {
    const table = createElement(SessionTable, { sessions: [session], currency: 'USD', isAdmin: false, emptyText: '없음' });
    expect(inEditor({ dayClients: false }, createElement(DayVisibilityScope, null, table))).toMatch(
      /data-slot="hidden-value"[^>]*>클라이언트</
    );
    expect(inEditor({ dayClients: false }, table)).not.toContain('data-slot="hidden-value"');
  });

  it('하루 상세 패널은 하루 상세 세션만 꺼도 메시지 칸과 세션 목록을 숨김 표시한다', () => {
    const day: DayDetail = { date: '2026-12-01', tokens: 600, costUsd: 0.6, messageCount: 5, sessions: [session] };
    const html = inEditor(
      { daySessions: false },
      createElement(DayBreakdownPanel, { day, date: '2026-12-01', loading: false, currency: 'USD', isAdmin: false })
    );
    expect(html).toMatch(/data-slot="hidden-value"[^>]*>5</);
    expect(html).toContain('data-slot="day-visibility-item"');
    expect(html).toMatch(/aria-pressed="false"/);
  });

  it('하루 상세를 끄면 미리보기의 잔디 안내 문구도 숨김 표시한다', () => {
    const panel = createElement(ActivityPanel, {
      daily: [{ date: '2026-12-01', tokens: 10 }],
      todayKey: '2026-12-04',
      mode: '2d',
      onModeChange() {},
      selectedDate: '2026-12-01',
      onSelectDate() {},
      intro: false
    });
    expect(inEditor({ dayDetail: false }, panel)).toMatch(/data-slot="hidden-value"[^>]*>날짜를 누르면/);
    expect(inEditor({}, panel)).not.toContain('data-slot="hidden-value"');
  });

  it('머리말은 이름 전환을 끌 수 있다', () => {
    const detail = {
      slug: 'app',
      name: '앱',
      isPublic: true,
      period: 'allTime',
      tokens: 10,
      costUsd: 1,
      activeTimeMs: 1000,
      iconUpdatedAt: null,
      updatedAt: null
    } as unknown as ProjectDetail;
    const props = { detail, todayKey: '2026-12-04', currency: 'USD' as const, intro: false };
    // 정적 마크업에는 ViewTransition이 흔적을 남기지 않으므로 소스로 확인한다.
    const hero = readFileSync('src/components/project/ProjectHero.tsx', 'utf8');
    expect(hero).toMatch(/morphNames\s*=\s*true/);
    expect(hero).toMatch(/\{morphNames \? \(\s*<ViewTransition name=\{projectIconTransitionName/);
    expect(hero).toMatch(/\{morphNames \? \(\s*<ViewTransition name=\{projectNameTransitionName/);
    // 이름 전환은 morphNames 분기 안에만 있다.
    expect(hero.match(/<ViewTransition/g)).toHaveLength(2);
    expect(readFileSync('src/components/project/ProjectDetailView.tsx', 'utf8')).toContain('morphNames={heroMorphNames}');
    expect(readFileSync('src/components/admin/edit/VisibilitySettings.tsx', 'utf8')).toContain('heroMorphNames={false}');
    expect(renderToStaticMarkup(createElement(ProjectHero, { ...props, morphNames: false }))).toContain('앱');
    const hidden = inEditor({ cost: false, activeTime: false }, createElement(ProjectHero, { ...props, morphNames: false }));
    // 비용 값(부제 없음) 하나와 활성 시간 값·부제 둘
    expect(hidden.match(/data-slot="hidden-value"/g)).toHaveLength(3);
  });
});

describe('공개 설정 화면', () => {
  const detail: ProjectDetail = {
    slug: 'demo',
    name: 'Demo',
    isPublic: false,
    iconUpdatedAt: null,
    period: 'allTime',
    tokens: 600,
    costUsd: 0.6,
    unpricedTokens: 0,
    activeTimeMs: 600_000,
    models: [{ model: 'claude-opus-4', tokens: 600, share: 1 }],
    clients: [{ client: 'claude', tokens: 600, share: 1 }],
    daily: [{ date: '2026-12-01', tokens: 600, costUsd: 0.6 }],
    updatedAt: null,
    periodTotals: {
      today: { tokens: 0 },
      month: { tokens: 600 },
      last30: { tokens: 600 },
      allTime: { tokens: 600 }
    },
    recentSessions: [session],
    folders: [{ key: 'a', label: '비밀 폴더' }]
  };
  const project: ProjectGroupInfo = {
    id: 1,
    slug: 'demo',
    name: 'Demo',
    isPublic: false,
    listed: true,
    folders: [{ key: 'a', label: '비밀 폴더' }],
    bannerConfig: {},
    detailVisibility: { ...DEFAULT_DETAIL_VISIBILITY, clients: false },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    iconUpdatedAt: null
  };
  const html = renderToStaticMarkup(
    withRouter(createElement(VisibilitySettings, { project, detail, day: null, date: '2026-12-01', todayKey: '2026-12-04' }))
  );

  it('미리보기는 활동과 하루 상세를 두 섹션으로 나눈다', () => {
    const withDaily = renderToStaticMarkup(
      withRouter(
        createElement(VisibilitySettings, {
          project,
          detail: { ...detail, daily: [{ date: '2026-12-01', tokens: 10 }] },
          day: null,
          date: '2026-12-01',
          todayKey: '2026-12-04'
        })
      )
    );
    expect(withDaily).toMatch(/<b[^>]*>일별 활동<\/b>/);
    expect(withDaily).toMatch(/<b[^>]*>하루 상세<\/b>/);
  });

  it('비공개면 안내를 띄우고 미리보기를 흐리며 홈 목록 스위치를 끈다', () => {
    expect(html).toContain('세부 페이지가 비공개입니다. 아래 항목 설정은 공개로 바꿀 때 적용됩니다.');
    expect(html).toMatch(/data-slot="visibility-preview" class="[^"]*opacity-60/);
    expect(html).toMatch(/<button[^>]*role="switch"[^>]*aria-checked="true"[^>]*disabled=""/);
  });

  it('미리보기는 방문자 화면처럼 관리자 전용 정보를 빼고 꺼진 섹션을 덮는다', () => {
    expect(html).not.toContain('비밀 폴더');
    expect(html).not.toContain('원본 폴더');
    expect(html).toMatch(/aria-pressed="false"[^>]*>[\s\S]*비공개/);
    expect(html).toContain('data-hidden="true"');
  });
});
