import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/server/db/client';
import { computeSessionActiveTimeMs } from '@/server/sync/activeTime';
import {
  ingestHubAllTimeProjects,
  ingestHubDailyFixedRanges,
  ingestHubStatsSnapshot
} from '@/server/sync/hubIngestor';
import type { HubFixedRangeIndex, HubFixedRangeRow, HubStats } from '@/server/sync/hubTypes';
import {
  RepositoryError,
  createProjectGroup,
  deleteProjectGroup,
  getProjectDetail,
  getProjectSummary,
  listDiscoveredFolders,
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
  it('prefers measured duration', () => {
    expect(computeSessionActiveTimeMs({ timedDurationMs: 5000, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T05:00:00Z' })).toBe(5000);
  });

  it('caps the session span at 15 minutes per message', () => {
    expect(
      computeSessionActiveTimeMs({ messageCount: 2, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T05:00:00Z' })
    ).toBe(30 * 60_000);
    expect(
      computeSessionActiveTimeMs({ messageCount: 10, startedAt: '2026-01-01T00:00:00Z', lastUsedAt: '2026-01-01T00:20:00Z' })
    ).toBe(20 * 60_000);
  });

  it('returns null without data', () => {
    expect(computeSessionActiveTimeMs({})).toBeNull();
  });
});

describe('ingest + repository', () => {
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

  it('discovers folders case-insensitively', () => {
    const folders = listDiscoveredFolders(db, TODAY);
    const keys = folders.map((f) => f.key).sort();
    expect(keys).toEqual(['other', 'token-stats-old', 'tokenstats']);
    const main = folders.find((f) => f.key === 'tokenstats');
    expect(main?.label).toBe('TokenStats');
    expect(main?.allTimeTokens).toBe(9500);
    expect(main?.groupSlug).toBeNull();
  });

  it('groups folders into one project and aggregates every period', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['TokenStats', 'token-stats-old'], isPublic: true });
    const allTime = getProjectSummary(db, 'token-stats', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(allTime.tokens).toBe(9000 + 1000 + 500);
    expect(allTime.costUsd).toBeCloseTo(11.5);
    expect(allTime.models[0]).toMatchObject({ model: 'claude-sonnet-4', tokens: 9000 });

    const today = getProjectSummary(db, 'token-stats', 'today', { todayKey: TODAY, now: new Date(NOW) })!;
    // desktop's "today" window expired, so only the laptop's live value counts.
    expect(today.tokens).toBe(1000);
    expect(today.activeTimeMs).toBe(120_000);

    const month = getProjectSummary(db, 'token-stats', 'month', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(month.tokens).toBe(7000);

    const last30 = getProjectSummary(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    // live stats win over the fixed range for the current day
    expect(last30.tokens).toBe(300 + 200 + 1000);
    expect(last30.activeTimeMs).toBe(120_000 + 30 * 60_000);

    const dailyByDate = Object.fromEntries(allTime.daily.map((d) => [d.date, d.tokens]));
    expect(allTime.daily.at(-1)?.date).toBe(TODAY);
    expect(dailyByDate['2026-12-02']).toBe(300);
    expect(dailyByDate['2026-12-04']).toBe(1000);
  });

  it('applies grouping retroactively when folders are added later', () => {
    createProjectGroup(db, { name: 'Token Stats', slug: 'ts', folders: ['tokenstats'] });
    expect(getProjectSummary(db, 'ts', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(9500);
    updateProjectGroup(db, 'ts', { folders: ['tokenstats', 'TOKEN-STATS-OLD'] });
    expect(getProjectSummary(db, 'ts', 'allTime', { todayKey: TODAY, now: new Date(NOW) })!.tokens).toBe(10500);
  });

  it('rejects folders that already belong to another project', () => {
    createProjectGroup(db, { name: 'A', folders: ['tokenstats'] });
    expect(() => createProjectGroup(db, { name: 'B', folders: ['TokenStats'] })).toThrow(RepositoryError);
    expect(() => createProjectGroup(db, { name: 'A', folders: ['other'] })).toThrow(/already in use/);
  });

  it('returns detail with components, sessions and admin-only folders', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['tokenstats', 'token-stats-old'] });
    const publicDetail = getProjectDetail(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(publicDetail.folders).toBeUndefined();
    expect(publicDetail.tokenComponents).toMatchObject({ inputTokens: 100, outputTokens: 200, cacheReadTokens: 600 });
    expect(publicDetail.recentSessions.map((s) => s.sessionId)).toEqual(['s1', 's0']);
    expect(publicDetail.recentSessions.every((s) => s.folderLabel === '' && s.deviceId === '')).toBe(true);
    expect(publicDetail.periodTotals.allTime.tokens).toBe(10500);
    expect(publicDetail.trend).toHaveLength(30);

    const adminDetail = getProjectDetail(db, 'token-stats', 'last30', {
      todayKey: TODAY,
      now: new Date(NOW),
      includeAdminFields: true
    })!;
    expect(adminDetail.folders?.map((f) => f.key)).toEqual(['token-stats-old', 'tokenstats']);
  });

  it('keeps accumulated history when the fixed range window moves on', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['token-stats-old'] });
    ingestHubDailyFixedRanges(db, 'laptop', { revision: 'rev-2', ranges: {} }, [], { nowMs: NOW });
    const summary = getProjectSummary(db, 'token-stats', 'last30', { todayKey: TODAY, now: new Date(NOW) })!;
    expect(summary.tokens).toBe(300);
  });

  it('deletes groups without touching raw data', () => {
    createProjectGroup(db, { name: 'Token Stats', folders: ['tokenstats'] });
    expect(deleteProjectGroup(db, 'token-stats')).toBe(true);
    expect(getProjectSummary(db, 'token-stats', 'allTime')).toBeNull();
    expect(listDiscoveredFolders(db, TODAY)).toHaveLength(3);
  });
});
