'use client';

import { LocalDateTime } from '@/components/LocalDateTime';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCost, formatDuration, formatTokens, type CurrencyCode } from '@/shared/formatters';
import { modelColor } from '@/shared/modelColors';
import type { SessionSummary } from '@/shared/types';

/** 세션 목록 표. 폴더 열은 관리자에게만 보이고, 데이터에 없는 필드의 열은 뺀다. */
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

  // 한 응답의 세션은 모두 같은 필드를 가지므로 첫 세션으로 열을 정한다.
  const first = sessions[0];
  const showClient = first.client !== undefined;
  const showModel = first.models !== undefined;
  const showActiveTime = first.activeTimeMs !== undefined;
  const showCost = first.costUsd !== undefined;

  // 표 줄은 패널 양끝까지 채우고, 첫 열과 끝 열만 패널 여백(px-5)을 둬 글자가 제목·내용의 가장자리와 맞게 한다.
  return (
    <div className="-mx-5">
      <Table className="text-[13px] [&_tr>*:first-child]:pl-5 [&_tr>*:last-child]:pr-5">
        <TableHeader className="text-xs">
          <TableRow>
            <TableHead className="text-faint">마지막 사용</TableHead>
            {showClient && <TableHead className="text-faint">클라이언트</TableHead>}
            {showModel && <TableHead className="text-faint">모델</TableHead>}
            {isAdmin && <TableHead className="text-faint">폴더</TableHead>}
            <TableHead className="text-right text-faint">메시지</TableHead>
            {showActiveTime && <TableHead className="text-right text-faint">활성 시간</TableHead>}
            <TableHead className="text-right text-faint">토큰</TableHead>
            {showCost && <TableHead className="text-right text-faint">비용</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sessions.map((session, index) => {
            const model = session.models?.[0]?.model;
            // 세션 ID가 가려진 목록은 순서를 key로 쓴다.
            const key = session.sessionId ? `${session.deviceId}:${session.client}:${session.sessionId}` : index;
            return (
              <TableRow key={key}>
                <TableCell>
                  <LocalDateTime value={session.lastUsedAt} />
                </TableCell>
                {showClient && <TableCell>{session.client}</TableCell>}
                {showModel && (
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
                )}
                {isAdmin && <TableCell>{session.folderLabel}</TableCell>}
                <TableCell className="text-right tabular-nums">{session.messageCount}</TableCell>
                {showActiveTime && (
                  <TableCell className="text-right tabular-nums">{formatDuration(session.activeTimeMs ?? null)}</TableCell>
                )}
                <TableCell className="text-right tabular-nums">{formatTokens(session.totalTokens)}</TableCell>
                {showCost && (
                  <TableCell className="text-right tabular-nums">
                    {session.costUsd === undefined ? '—' : formatCost(session.costUsd, currency)}
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
