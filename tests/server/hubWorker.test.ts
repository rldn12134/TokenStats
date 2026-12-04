import { describe, expect, it } from 'vitest';
import { createDb, getSyncState } from '@/server/db/client';
import { listDiscoveredFolders } from '@/server/projects/repository';
import { syncOnceFromHub, type SyncReport } from '@/server/sync/hubWorker';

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
    allTimeProjectRevisions: { dev1: 'p1' }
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
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

describe('syncOnceFromHub', () => {
  it('pulls stats, daily fixed ranges and all-time pages', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const report = await syncOnceFromHub(db, { url: 'http://hub', secret: 's3cret', fetch: hub.fetchImpl }, () => NOW);
    expect(report.ok).toBe(true);
    expect(report.fixedRangesSynced).toEqual(['dev1']);
    expect(report.allTimeSynced).toEqual(['dev1']);
    const folder = listDiscoveredFolders(db, '2026-12-04')[0];
    expect(folder).toMatchObject({ key: 'app', allTimeTokens: 99, last30Tokens: 15 });

    // Unchanged revisions are not fetched again.
    hub.calls.length = 0;
    const second = await syncOnceFromHub(db, { url: 'http://hub', secret: 's3cret', fetch: hub.fetchImpl }, () => NOW);
    expect(second.fixedRangesSynced).toEqual([]);
    expect(hub.calls).toEqual(['/api/stats']);
  });

  it('records failures', async () => {
    const db = createDb(':memory:');
    const hub = fakeHub();
    const report = await syncOnceFromHub(db, { url: 'http://hub', secret: 'wrong', fetch: hub.fetchImpl }, () => NOW);
    expect(report.ok).toBe(false);
    expect(report.error).toMatch(/401/);
    expect(getSyncState<SyncReport>(db, 'hub:lastSync')?.ok).toBe(false);
  });
});
