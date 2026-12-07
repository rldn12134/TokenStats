import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/server/db/client';
import { computeSessionActiveTimeMs } from '@/server/sync/activeTime';
import {
  ingestHubAllTimeProjects,
  ingestHubDailyFixedRanges,
  ingestHubStatsSnapshot
} from '@/server/sync/hubIngestor';
import type { HubFixedRangeIndex, HubFixedRangeRow, HubStats } from '@/server/sync/hubTypes';
import { setModelAliasSettings } from '@/server/sync/modelAliasSettings';
import {
  RepositoryError,
  createProjectGroup,
  deleteProjectGroup,
  getProjectDetail,
  getProjectGroup,
  getProjectSummary,
  listAdminProjectCards,
  listDiscoveredFolders,
  listProjectGroups,
  updateProjectGroup
} from '@/server/projects/repository';

const NOW = Date.parse('2026-12-04T12:00:00Z');
const TODAY = '2026-12-04';

function stats(): HubStats {
  return {
    devices: [
      {
        deviceId: 'laptop',
        hostname: 'laptop',
        periodWindows: {
          timeZone: 'UTC',
          today: { key: TODAY, endsAt: '2026-12-05T00:00:00Z' },
          month: { key: '2026-12', endsAt: '2027-01-01T00:00:00Z' }
        },
        periods: {
          today: {
            projects: {
              tokenstats: { label: 'TokenStats', tokens: 1000, costUsd: 1, clients: { claude: 1000 }, models: { 'claude-sonnet-4': 1000 } },
              other: { label: 'other', tokens: 50, costUsd: 0.05, clients: { codex: 50 }, models: { 'gpt-5': 50 } }
            },
            sessions: {
              'claude:s1': {
                client: 'claude',
                sessionId: 's1',
                totalTokens: 1000,
                costUsd: 1,
                messageCount: 4,
                inputTokens: 100,
                outputTokens: 200,
                cacheReadTokens: 600,
                cacheWriteTokens: 100,
                timedDurationMs: 120_000,
                startedAt: '2026-12-04T09:00:00Z',
                lastUsedAt: '2026-12-04T10:00:00Z',
                projectLabel: 'TokenStats',
                models: { 'claude-sonnet-4': 1000 }
              }
            }
          },
          month: {
            projects: {
              tokenstats: { label: 'TokenStats', tokens: 5000, costUsd: 5, clients: { claude: 5000 }, models: { 'claude-sonnet-4': 5000 } }
            }
          },
          allTime: {
            projects: {
              tokenstats: { label: 'TokenStats', tokens: 9000, costUsd: 9, clients: { claude: 9000 }, models: { 'claude-sonnet-4': 9000 } },
              'token-stats-old': { label: 'token-stats-old', tokens: 1000, costUsd: 2, clients: { codex: 1000 }, models: { 'gpt-5': 1000 } }
            }
          }
        }
      },
      {
        deviceId: 'desktop',
        periodWindows: {
          today: { key: '2026-12-03', endsAt: '2026-12-04T00:00:00Z' },
          month: { key: '2026-12', endsAt: '2027-01-01T00:00:00Z' }
        },
        periods: {
          today: { projects: { tokenstats: { label: 'tokenstats', tokens: 777 } } },
          month: { projects: { tokenstats: { label: 'tokenstats', tokens: 2000, costUsd: 1, models: { 'gpt-5': 2000 } } } },
          allTime: { projects: {} }
        }
      }
    ],
    fixedRangeRevisions: { laptop: 'rev-1' },
    allTimeProjectRevisions: { desktop: 'pages-1' }
  };
}

function fixedRanges(): { index: HubFixedRangeIndex; pages: HubFixedRangeRow[][] } {
  const ranges: HubFixedRangeIndex['ranges'] = {};
  for (const date of ['2026-12-02', '2026-12-03', TODAY]) {
    ranges[date] = { start: date, end: date, firstPage: 0, pageCount: 1, sessions: 1, projects: 1 };
  }
  return {
    index: { revision: 'rev-1', ranges },
    pages: [
      [
        ['2026-12-02', 'projects', 'token-stats-old', { label: 'token-stats-old', tokens: 300, costUsd: 0.3, models: { 'gpt-5': 300 } }],
        [
          '2026-12-02',
          'sessions',
          'codex:s0',
          {
            client: 'codex',
            sessionId: 's0',
            totalTokens: 300,
            messageCount: 2,
            startedAt: '2026-12-02T08:00:00Z',
            lastUsedAt: '2026-12-02T12:00:00Z',
            projectLabel: 'token-stats-old'
          }
        ],
        ['2026-12-03', 'projects', 'tokenstats', { label: 'TokenStats', tokens: 200, costUsd: 0.2 }],
        ['2026-12-04', 'projects', 'tokenstats', { label: 'TokenStats', tokens: 1 }]
      ]
    ]
  };
}

describe('computeSessionActiveTimeMs', () => {
  it('측정된 시간을 우선 사용한다', () => {
    expect(computeSessionActiveTimeMs({ timedDurationMs: 5000, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T05:00:00Z' })).toBe(5000);
  });

  it('세션 길이를 메시지당 15분으로 제한한다', () => {
    expect(
      computeSessionActiveTimeMs({ messageCount: 2, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T05:00:00Z' })
    ).toBe(30 * 60_000);
    expect(
      computeSessionActiveTimeMs({ messageCount: 10, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T00:20:00Z' })
    ).toBe(20 * 60_000);
  });

  it('데이터가 없으면 null을 반환한다', () => {
    expect(computeSessionActiveTimeMs({})).toBeNull();
  });
});

describe('수집 + 저장소', () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(':memory:');
    const result = ingestHubStatsSnapshot(db, stats(), NOW);
    const laptop = result.devices.find((d) => d.deviceId === 'laptop');
    expect(laptop?.todayKey).toBe(TODAY);
    expect(result.devices.find((d) => d.deviceId === 'desktop')?.todayKey).toBeNull();
    const { index, pages } = fixedRanges();
    ingestHubDailyFixedRanges(db, 'laptop', index, pages, { liveDayKey: laptop?.todayKey, nowMs: NOW });
    ingestHubAllTimeProjects(db, 'desktop', 'pages-1', { TokenStats: { label: 'TokenStats', tokens: 500, costUsd: 0.5 } }, NOW);
  });

  it('대소문자 구분 없이 폴더를 찾는다', () => {
    const folders = listDiscoveredFolders(db, TODAY);
    const keys = folders.map((f) => f.key).sort();
    expect(keys).toEqual(['other', 'token-stats-old', 'tokenstats']);
    const main = folders.find((f) => f.key === 'tokenstats');
    expect(main?.label).toBe('TokenStats');
    expect(main?.allTimeTokens).toBe(9500);
    expect(main?.projects).toEqual([]);
  });

  it('여러 폴더를 한 프로젝트로 묶고 모든 기간을 집계한다', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['TokenStats', 'token-stats-old'], isPublic: true });
    const allTime = getProjectSummary(db, 'token-stats', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(allTime.tokens).toBe(9000 + 1000 + 500);
    expect(allTime.costUsd).toBeCloseTo(11.5);
    expect(allTime.models[0]).toMatchObject({ model: 'claude-sonnet-4', tokens: 9000 });

    const today = getProjectSummary(db, 'token-stats', 'today', { todayKey: TODAY, now: new Date(NOW) })!;
    // desktop의 "오늘" 기간은 만료되었으므로 laptop의 실시간 값만 집계된다.
    expect(today.tokens).toBe(1000);
    expect(today.activeTimeMs).toBe(120_000);

    const month = getProjectSummary(db, 'token-stats', 'month', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(month.tokens).toBe(7000);

    const last30 = getProjectSummary(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    // 당일은 fixed-range보다 실시간 stats 값을 우선한다
    expect(last30.tokens).toBe(300 + 200 + 1000);
    expect(last30.activeTimeMs).toBe(120_000 + 30 * 60_000);

    const dailyByDate = Object.fromEntries(allTime.daily.map((d) => [d.date, d.tokens]));
    expect(allTime.daily.at(-1)?.date).toBe(TODAY);
    expect(dailyByDate['2026-12-02']).toBe(300);
    expect(dailyByDate['2026-12-04']).toBe(1000);
  });

  it('나중에 폴더를 추가해도 과거 데이터까지 합산한다', () => {
    createProjectGroup(db, { name: 'Token Stats', slug: 'ts', folders: ['tokenstats'] });
    expect(getProjectSummary(db, 'ts', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(9500);
    updateProjectGroup(db, 'ts', { folders: ['tokenstats', 'TOKEN-STATS-OLD'] });
    expect(getProjectSummary(db, 'ts', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(10500);
  });

  it('한 폴더를 여러 프로젝트에 넣을 수 있고 각각 전부 집계한다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats'] });
    createProjectGroup(db, { name: 'B', folders: ['TokenStats', 'other'] });
    expect(getProjectSummary(db, 'a', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(9500);
    expect(listDiscoveredFolders(db, TODAY).find((f) => f.key === 'tokenstats')?.projects)
      .toEqual([{ slug: 'a', name: 'A' }, { slug: 'b', name: 'B' }]);
    expect(() => createProjectGroup(db, { name: 'A', folders: ['other'] })).toThrow(/이미 사용 중/);
  });

  it('moveFrom으로 다른 프로젝트에서 폴더를 옮긴다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats', 'other'] });
    createProjectGroup(db, { name: 'B', folders: ['token-stats-old'], moveFrom: [{ folder: 'TokenStats', from: 'a' }] });
    // moveFrom은 최종 folders에 든 폴더만 받아들인다. 위 호출은 tokenstats가 folders에 없으므로 무시된다.
    expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other', 'tokenstats']);
    updateProjectGroup(db, 'b', { folders: ['token-stats-old', 'tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] });
    expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other']);
    expect(getProjectGroup(db, 'b')!.folders.map((f) => f.key)).toEqual(['token-stats-old', 'tokenstats']);
  });

  it('이미 가진 폴더도 moveFrom으로 다른 프로젝트에서 뺄 수 있다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats', 'other'] });
    createProjectGroup(db, { name: 'B', folders: ['tokenstats'] });
    updateProjectGroup(db, 'b', { folders: ['tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] });
    expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other']);
  });

  it('moveFrom만 보내도 현재 폴더 기준으로 옮긴다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats', 'other'] });
    createProjectGroup(db, { name: 'B', folders: ['tokenstats'] });
    updateProjectGroup(db, 'b', { moveFrom: [{ folder: 'tokenstats', from: 'a' }] });
    expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['other']);
  });

  it('옮겨서 폴더가 0개가 되면 전체를 거절한다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats'] });
    expect(() =>
      createProjectGroup(db, { name: 'B', folders: ['tokenstats'], moveFrom: [{ folder: 'tokenstats', from: 'a' }] })
    ).toThrow(expect.objectContaining({ code: 'would_empty', details: [{ project: 'a', folders: ['tokenstats'] }] }));
    expect(getProjectGroup(db, 'b')).toBeNull();
    expect(getProjectGroup(db, 'a')!.folders.map((f) => f.key)).toEqual(['tokenstats']);
  });

  it('listed는 기본으로 켜져 있고 홈 목록은 공개이면서 listed인 것만 고른다', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats'], isPublic: true });
    createProjectGroup(db, { name: 'B', folders: ['other'], isPublic: true });
    createProjectGroup(db, { name: 'C', folders: ['token-stats-old'] });
    expect(getProjectGroup(db, 'a')!.listed).toBe(true);
    updateProjectGroup(db, 'b', { listed: false });
    expect(listProjectGroups(db, { publicOnly: true, listedOnly: true }).map((g) => g.slug)).toEqual(['a']);
    updateProjectGroup(db, 'b', { isPublic: false });
    expect(getProjectGroup(db, 'b')!.listed).toBe(false); // 비공개로 바꿔도 listed 값은 그대로
  });

  it('관리자 카드는 비공개 프로젝트까지 토큰 많은 순(같으면 이름순)으로 담는다', () => {
    createProjectGroup(db, { name: 'Bee', folders: ['other'] });
    createProjectGroup(db, { name: 'Ant', folders: ['other'], isPublic: true });
    createProjectGroup(db, { name: 'Stats', folders: ['tokenstats', 'token-stats-old'], isPublic: true });
    updateProjectGroup(db, 'ant', { listed: false });
    const cards = listAdminProjectCards(db, TODAY);
    expect(cards.map((c) => c.slug)).toEqual(['stats', 'ant', 'bee']);
    expect(cards[0]).toMatchObject({
      name: 'Stats',
      tokens: 9000 + 1000 + 500,
      isPublic: true,
      listed: true,
      folderCount: 2,
      folderLabels: ['token-stats-old', 'TokenStats']
    });
    expect(cards[1]).toMatchObject({ isPublic: true, listed: false, folderCount: 1, folderLabels: ['other'] });
    expect(cards[2]).toMatchObject({ isPublic: false, listed: true });
    expect(cards[0].daily.at(-1)?.date).toBe(TODAY);
  });

  it('토큰 구성, 세션, 관리자 전용 폴더를 포함한 세부 정보를 반환한다', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['tokenstats', 'token-stats-old'] });
    const publicDetail = getProjectDetail(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(publicDetail.folders).toBeUndefined();
    expect(publicDetail.tokenComponents).toMatchObject({ inputTokens: 100, outputTokens: 200, cacheReadTokens: 600 });
    for (const session of publicDetail.recentSessions!) {
      expect(session).not.toHaveProperty('sessionId');
      expect(session).not.toHaveProperty('folderLabel');
      expect(session).not.toHaveProperty('deviceId');
    }
    expect(publicDetail.periodTotals.allTime.tokens).toBe(10500);
    expect(publicDetail.trend).toHaveLength(30);

    const adminDetail = getProjectDetail(db, 'token-stats', 'last30', {
      todayKey: TODAY,
      now: new Date(NOW),
      includeAdminFields: true
    })!;
    expect(adminDetail.folders?.map((f) => f.key)).toEqual(['token-stats-old', 'tokenstats']);
    expect(adminDetail.recentSessions!.map((s) => s.sessionId)).toEqual(['s1', 's0']);
    expect(publicDetail.recentSessions!.map((s) => s.totalTokens)).toEqual(adminDetail.recentSessions!.map((s) => s.totalTokens));
  });

  it('fixed-range 기간이 지나도 누적된 기록을 유지한다', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['token-stats-old'] });
    ingestHubDailyFixedRanges(db, 'laptop', { revision: 'rev-2', ranges: {} }, [], { nowMs: NOW });
    const summary = getProjectSummary(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(summary.tokens).toBe(300);
  });

  it('Hub에서 받은 모델 별칭으로 모델을 합쳐서 보여준다', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['tokenstats', 'token-stats-old'] });
    setModelAliasSettings(db, {
      revision: 1,
      modelAliases: { 'claude-sonnet-4': 'Sonnet', 'GPT-5': 'Sonnet' },
      modelAliasGrouping: 'off'
    });
    const allTime = getProjectSummary(db, 'token-stats', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(allTime.models).toEqual([{ model: 'Sonnet', tokens: 10000, share: 1 }]);
    const detail = getProjectDetail(db, 'token-stats', 'today', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(detail.recentSessions![0].models).toEqual([{ model: 'Sonnet', tokens: 1000, share: 1 }]);
  });

  it('원본 데이터는 그대로 두고 그룹만 삭제한다', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['tokenstats'] });
    expect(deleteProjectGroup(db, 'token-stats')).toBe(true);
    expect(getProjectSummary(db, 'token-stats', 'allTime')).toBeNull();
    expect(listDiscoveredFolders(db, TODAY)).toHaveLength(3);
  });
});
