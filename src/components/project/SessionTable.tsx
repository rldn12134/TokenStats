'use client';

import { LocalDateTime } from '@/components/LocalDateTime';
import { ModelMark } from '@/components/ModelMark';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatCost, formatDuration, formatTokens, type CurrencyCode } from '@/shared/formatters';
import type { SessionSummary } from '@/shared/types';
import { Concealed } from './visibilityEditor';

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
            {showClient && (
              <TableHead className="text-faint">
                <Concealed section="clients">클라이언트</Concealed>
              </TableHead>
            )}
            {showModel && (
              <TableHead className="text-faint">
                <Concealed section="models">모델</Concealed>
              </TableHead>
            )}
            {isAdmin && <TableHead className="text-faint">폴더</TableHead>}
            <TableHead className="text-right text-faint">메시지</TableHead>
            {showActiveTime && (
              <TableHead className="text-right text-faint">
                <Concealed section="activeTime">활성 시간</Concealed>
              </TableHead>
            )}
            <TableHead className="text-right text-faint">토큰</TableHead>
            {showCost && (
              <TableHead className="text-right text-faint">
                <Concealed section="cost">비용</Concealed>
              </TableHead>
            )}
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
                {showClient && (
                  <TableCell>
                    <Concealed section="clients">{session.client}</Concealed>
                  </TableCell>
                )}
                {showModel && (
                  <TableCell className="max-w-[14rem]">
                    <Concealed section="models">
                      {model ? (
                        <span className="flex min-w-0 items-center gap-2">
                          <ModelMark name={model} />
                          <span className="truncate" title={model}>
                            {model}
                          </span>
                        </span>
                      ) : (
                        '—'
                      )}
                    </Concealed>
                  </TableCell>
                )}
                {isAdmin && <TableCell>{session.folderLabel}</TableCell>}
                <TableCell className="text-right tabular-nums">{session.messageCount}</TableCell>
                {showActiveTime && (
                  <TableCell className="text-right tabular-nums">
                    <Concealed section="activeTime">{formatDuration(session.activeTimeMs ?? null)}</Concealed>
                  </TableCell>
                )}
                <TableCell className="text-right tabular-nums">{formatTokens(session.totalTokens)}</TableCell>
                {showCost && (
                  <TableCell className="text-right tabular-nums">
                    <Concealed section="cost">
                      {session.costUsd === undefined ? '—' : formatCost(session.costUsd, currency)}
                    </Concealed>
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
