'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { SyncReport, SyncStatus } from '@/server/sync/hubWorker';

export function SyncStatusPanel({ onSynced }: { onSynced?: () => void }) {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await api<SyncStatus>('/api/admin/sync'));
    } catch (err) {
      setError(String(err));
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [load]);

  async function syncNow() {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ report: SyncReport; status: SyncStatus }>('/api/admin/sync', { method: 'POST' });
      setStatus(result.status);
      if (!result.report.ok) setError(result.report.error ?? 'Sync failed');
      onSynced?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  const last = status?.lastSync;
  return (
    <section className="rounded-lg border border-edge bg-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Hub sync</h2>
          <p className="mt-1 text-sm text-dim">
            {!status
              ? 'Loading…'
              : !status.configured
                ? 'HUB_URL is not configured.'
                : `${status.hubUrl} · ${status.streamConnected ? 'live stream connected' : 'polling'}`}
          </p>
        </div>
        <button
          type="button"
          onClick={syncNow}
          disabled={pending || !status?.configured}
          className="rounded-md border border-edge px-3 py-1.5 text-sm hover:border-brand disabled:opacity-50"
        >
          {pending ? 'Syncing…' : 'Sync now'}
        </button>
      </div>
      {last && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-dim">Last attempt</dt>
            <dd>{new Date(last.at).toLocaleString()}</dd>
          </div>
          <div>
            <dt className="text-dim">Result</dt>
            <dd className={last.ok ? 'text-brand' : 'text-red-400'}>{last.ok ? 'OK' : 'Failed'}</dd>
          </div>
          <div>
            <dt className="text-dim">Devices</dt>
            <dd>{last.devices}</dd>
          </div>
          <div>
            <dt className="text-dim">Last success</dt>
            <dd>{status?.lastSuccessAt ? new Date(status.lastSuccessAt).toLocaleString() : '—'}</dd>
          </div>
        </dl>
      )}
      {(error || (last && !last.ok && last.error)) && (
        <p className="mt-3 text-sm text-red-400">{error ?? last?.error}</p>
      )}
    </section>
  );
}
