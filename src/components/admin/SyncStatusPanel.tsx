'use client';

import { useCallback, useEffect, useState } from 'react';
import { LocalDateTime } from '@/components/LocalDateTime';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from './api';
import type { SyncReport, SyncStatus } from '@/server/sync/hubWorker';

export function SyncStatusPanel({ initial, onSynced }: { initial: SyncStatus; onSynced?: () => void }) {
  const [status, setStatus] = useState<SyncStatus | null>(initial);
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

  const last = status?.lastSync;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle>Hub 동기화</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {!status
              ? '불러오는 중…'
              : !status.configured
                ? 'HUB_URL이 설정되지 않았습니다.'
                : `${status.hubUrl} · ${status.streamConnected ? '실시간 스트림 연결됨' : '주기적 확인 중'}`}
          </p>
        </div>
        <Button type="button" onClick={syncNow} disabled={pending || !status?.configured} variant="outline">
          {pending ? '동기화 중…' : '지금 동기화'}
        </Button>
      </CardHeader>
      <CardContent>
        {last && (
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">마지막 시도</dt>
              <dd>
                <LocalDateTime value={last.at} />
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">결과</dt>
              <dd>
                <Badge variant={last.ok ? 'default' : 'destructive'}>{last.ok ? '성공' : '실패'}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">기기</dt>
              <dd>{last.devices}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">마지막 성공</dt>
              <dd>
                <LocalDateTime value={status?.lastSuccessAt} />
              </dd>
            </div>
          </dl>
        )}
        {(error || (last && !last.ok && last.error)) && (
          <p className="mt-3 text-sm text-destructive">{error ?? last?.error}</p>
        )}
      </CardContent>
    </Card>
  );
}
