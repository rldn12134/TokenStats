import { describe, expect, it } from 'vitest';
import { createDb, getSyncState } from '@/server/db/client';
import { listDiscoveredFolders } from '@/server/projects/repository';
import { syncOnceFromHub, type SyncReport } from '@/server/sync/hubWorker';
import { getModelAliasSettings } from '@/server/sync/modelAliasSettings';

const NOW = Date.parse('2026-12-04T12:00:00Z');

function fakeHub(secret = 's3cret') {
  const calls: string[] = [];
  const stats = {
    devices: [
      {
        deviceId: 'dev1',
        periodWindows: { today: { key: '2026-12-04', endsAt: '2026-12-05T00:00:00Z' } },
        periods: { today: { projects: { app: { label: 'App', tokens: 10 } } }, allTime: { projects: {} } }
      }
    ],
    fixedRangeRevisions: { dev1: 'r1' },
    allTimeProjectRevisions: { dev1: 'p1' },
    syncSettingsRevisions: { modelAliases: 5, customPricing: 0 }
  };
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push(url.pathname + url.search);
    const auth = new Headers(init?.headers).get('authorization');
    if (auth !== `Bearer ${secret}`) return new Response('{"error":"unauthorized"}', { status: 401 });
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    if (url.pathname === '/api/stats') return json(stats);
    if (url.pathname === '/api/fixed-ranges') {
      if (!url.searchParams.has('page')) {
        return json({
          revision: 'r1',
          totalPages: 1,
          ranges: { '2026-12-03': { start: '2026-12-03', end: '2026-12-03', firstPage: 0, pageCount: 1, sessions: 0, projects: 1 } }
        });
      }
      return json({ rows: [['2026-12-03', 'projects', 'app', { label: 'app', tokens: 5 }]] });
    }
    if (url.pathname === '/api/all-time-projects') {
      if (!url.searchParams.has('page')) return json({ revision: 'p1', pageCount: 1 });
      return json({ rows: [['app', { label: 'App', tokens: 99 }]] });
    }
    if (url.pathname === '/api/sync/settings/modelAliases') {
      return json({
        ok: true,
        version: 1,
        revision: stats.syncSettingsRevisions.modelAliases,
        updatedAt: '2026-12-04T03:36:18.383Z',
        value: { modelAliases: { opus: 'claude-opus-5-5' }, modelAliasGrouping: 'duplicates' }
      });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

describe('syncOnceFromHub', () => {
  it('stats, 일별 fixed-range, 전체 기간 페이지를 가져온다', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const report = await syncOnceFromHub(db, { url: 'http://hub', secret: 's3cret', fetch: hub.fetchImpl }, () => NOW);
    expect(report.ok).toBe(true);
    expect(report.fixedRangesSynced).toEqual(['dev1']);
    expect(report.allTimeSynced).toEqual(['dev1']);
    const folder = listDiscoveredFolders(db, '2026-12-04')[0];
    expect(folder).toMatchObject({ key: 'app', allTimeTokens: 99, last30Tokens: 15 });

    // 리비전이 바뀌지 않았으면 다시 가져오지 않는다.
    hub.calls.length = 0;
    const second = await syncOnceFromHub(db, { url: 'http://hub', secret: 's3cret', fetch: hub.fetchImpl }, () => NOW);
    expect(second.fixedRangesSynced).toEqual([]);
    expect(hub.calls).toEqual(['/api/stats']);
  });

  it('공유된 모델 별칭을 리비전이 바뀔 때만 가져와 저장한다', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const config = { url: 'http://hub', secret: 's3cret', fetch: hub.fetchImpl };
    await syncOnceFromHub(db, config, () => NOW);
    expect(hub.calls).toContain('/api/sync/settings/modelAliases');
    expect(getModelAliasSettings(db)).toEqual({
      revision: 5,
      modelAliases: { opus: 'claude-opus-5-5' },
      modelAliasGrouping: 'duplicates'
    });

    hub.calls.length = 0;
    await syncOnceFromHub(db, config, () => NOW);
    expect(hub.calls).not.toContain('/api/sync/settings/modelAliases');
  });

  it('별칭 설정을 지원하지 않는 Hub에서도 동기화에 성공한다', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) =>
      String(input).includes('/api/sync/settings/')
        ? new Response('{"error":"not_found"}', { status: 404 })
        : hub.fetchImpl(input, init)) as typeof fetch;
    const report = await syncOnceFromHub(db, { url: 'http://hub', secret: 's3cret', fetch: fetchImpl }, () => NOW);
    expect(report.ok).toBe(true);
    expect(getModelAliasSettings(db)).toBeNull();
  });

  it('실패를 기록한다', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const report = await syncOnceFromHub(db, { url: 'http://hub', secret: 'wrong', fetch: hub.fetchImpl }, () => NOW);
    expect(report.ok).toBe(false);
    expect(report.error).toMatch(/401/);
    expect(getSyncState<SyncReport>(db, 'hub:lastSync')?.ok).toBe(false);
  });
});
