'use client';

import { useCallback, useEffect, useState } from 'react';
import { LocalDateTime } from '@/components/LocalDateTime';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { api } from './api';
import type { SyncReport, SyncStatus } from '@/server/sync/hubWorker';

function Cell({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col justify-center border-border px-5 py-3.5', className)}>
      <div className="text-xs text-muted-foreground">{label}</div>
      {children}
    </div>
  );
}

/** 관리자 화면 맨 위의 Hub 동기화 상태 줄. 15초마다 상태를 다시 읽는다. */
export function SyncStatusBar({ initial, onSynced }: { initial: SyncStatus; onSynced?: () => void }) {
  const [status, setStatus] = useState<SyncStatus>(initial);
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
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [load]);

  async function syncNow() {
    setPending(true);
    setError(null);
    try {
      const result = await api<{ report: SyncReport; status: SyncStatus }>('/api/admin/sync', { method: 'POST' });
      setStatus(result.status);
      if (!result.report.ok) setError(result.report.error ?? '동기화에 실패했습니다');
      onSynced?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(false);
    }
  }

  const last = status.lastSync;
  const state = !status.configured ? 'off' : status.streamConnected ? 'live' : 'polling';
  const stateText = { off: 'HUB_URL 미설정', live: '실시간 스트림 연결됨', polling: '주기적 확인 중' }[state];
  const message = error ?? (last && !last.ok ? last.error : null);

  return (
    <div className="space-y-2">
      {/* 칸을 줄 높이만큼 늘려 세로 구분선이 위아래 끝까지 닿게 하고, 내용은 칸 안에서 가운데에 둔다. */}
      <section
        data-slot="sync-status-bar"
        className="grid grid-cols-2 rounded-[14px] border border-border bg-panel sm:grid-cols-[1.4fr_1.4fr_0.8fr_1fr_auto] sm:[&>*+*]:border-l"
      >
        <Cell label="Hub" className="col-span-2 border-b sm:col-span-1 sm:border-b-0">
          <div className="flex items-center gap-2 font-semibold">
            <i
              aria-hidden="true"
              className={cn(
                'size-2 shrink-0 rounded-full',
                state === 'live' && 'bg-success shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-success)_15%,transparent)]',
                state === 'polling' && 'bg-[#f2b23e] shadow-[0_0_0_4px_rgba(242,178,62,0.15)]',
                state === 'off' && 'bg-faint'
              )}
            />
            {stateText}
          </div>
          <div className="truncate text-xs text-faint">{status.hubUrl ?? '—'}</div>
        </Cell>
        <Cell label="마지막 동기화">
          <div className="text-[17px] font-bold tabular-nums">
            <LocalDateTime value={last?.at} />
          </div>
          {last && !last.ok && (
            <div className="truncate text-xs text-faint">
              마지막 성공 <LocalDateTime value={status.lastSuccessAt} />
            </div>
          )}
        </Cell>
        <Cell label="기기" className="border-l">
          <div className="text-[17px] font-bold tabular-nums">{last ? `${last.devices}대` : '—'}</div>
        </Cell>
        <Cell label="마지막 결과" className="border-t sm:border-t-0">
          <div className="mt-0.5">
            {last ? (
              <Badge
                variant="outline"
                className={
                  last.ok
                    ? 'border-success/30 bg-success/10 text-success'
                    : 'border-destructive/30 bg-destructive/10 text-destructive'
                }
              >
                {last.ok ? '성공' : '실패'}
              </Badge>
            ) : (
              <span className="text-[17px] font-bold">—</span>
            )}
          </div>
        </Cell>
        <div className="flex items-center border-t border-l border-border px-5 py-3.5 sm:border-t-0">
          <Button type="button" onClick={syncNow} disabled={pending || !status.configured} className="w-full sm:w-auto">
            {pending ? '동기화 중…' : '지금 동기화'}
          </Button>
        </div>
      </section>
      {message && <p className="text-sm text-destructive">{message}</p>}
    </div>
  );
}
