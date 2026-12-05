'use client';

import { LocalDateTime } from '@/components/LocalDateTime';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCost, formatDuration, formatTokens, type CurrencyCode } from '@/shared/formatters';
import { modelColor } from '@/shared/modelColors';
import type { SessionSummary } from '@/shared/types';

/** 세션 목록 표. 폴더 열은 관리자에게만 보인다. */
export function SessionTable({
  sessions,
  currency,
  isAdmin,
  emptyText
}: {
  sessions: SessionSummary[];
  currency: CurrencyCode;
  isAdmin: boolean;
  emptyText: string;
}) {
  if (!sessions.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>;

  // 표 줄은 패널 양끝까지 채우고, 첫 열과 끝 열만 패널 여백(px-5)을 둬 글자가 제목·내용의 가장자리와 맞게 한다.
  return (
    <div className="-mx-5">
      <Table className="text-[13px] [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
        <TableHeader className="text-xs">
          <TableRow>
            <TableHead className="text-faint">마지막 사용</TableHead>
            <TableHead className="text-faint">클라이언트</TableHead>
            <TableHead className="text-faint">모델</TableHead>
            {isAdmin && <TableHead className="text-faint">폴더</TableHead>}
            <TableHead className="text-right text-faint">메시지</TableHead>
            <TableHead className="text-right text-faint">활성 시간</TableHead>
            <TableHead className="text-right text-faint">토큰</TableHead>
            <TableHead className="text-right text-faint">비용</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session) => {
            const model = session.models[0]?.model;
            return (
              <TableRow key={`${session.deviceId}:${session.client}:${session.sessionId}`}>
                <TableCell>
                  <LocalDateTime value={session.lastUsedAt} />
                </TableCell>
                <TableCell>{session.client}</TableCell>
                <TableCell className="max-w-[14rem]">
                  {model ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2 shrink-0 rounded-[2px]" style={{ background: modelColor(model) }} />
                      <span className="truncate" title={model}>
                        {model}
                      </span>
                    </span>
                  ) : (
                    '—'
                  )}
                </TableCell>
                {isAdmin && <TableCell>{session.folderLabel}</TableCell>}
                <TableCell className="text-right tabular-nums">{session.messageCount}</TableCell>
                <TableCell className="text-right tabular-nums">{formatDuration(session.activeTimeMs)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatTokens(session.totalTokens)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatCost(session.costUsd, currency)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
