'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { SyncStatus } from '@/server/sync/hubWorker';
import { SyncStatusBar } from './SyncStatusBar';

/** 관리자 모든 화면의 공통 머리. 제목, 로그아웃, 동기화 상태 줄을 두고 그 아래에 화면을 놓는다. */
export function AdminChrome({ initialSync, children }: { initialSync: SyncStatus; children: ReactNode }) {
  const router = useRouter();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {/* 이동해도 머리는 그 자리에 남도록 따로 이름을 줘 교차 전환 스냅숏에서 뺀다. */}
      <div data-slot="admin-chrome" className="space-y-4" style={{ viewTransitionName: 'admin-chrome' }}>
        <div className="mt-2 flex items-center justify-between">
          <h1 className="text-[26px] font-bold tracking-tight">관리자</h1>
          <Button type="button" onClick={logout} variant="outline" size="sm">
            로그아웃
          </Button>
        </div>
        <SyncStatusBar initial={initialSync} onSynced={() => router.refresh()} />
      </div>
      {children}
    </div>
  );
}
