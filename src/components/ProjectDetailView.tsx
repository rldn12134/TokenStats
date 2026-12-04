'use client';

import { useEffect, useRef, useState } from 'react';
import { ActivityHeatmap } from './ActivityHeatmap';
import { LocalDateTime } from './LocalDateTime';
import { TrendChart } from './TrendChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  CURRENCY_CODES,
  formatCost,
  formatDuration,
  formatPercent,
  formatTokens,
  type CurrencyCode
} from '@/shared/formatters';
import { PERIOD_KEYS, PERIOD_LABELS, type PeriodKey, type ProjectDetail } from '@/shared/types';

function StatCard({
  label,
  value,
  sub,
  accent,
  small
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
  small?: boolean;
}) {
  return (
    <Card className="min-w-0">
      <CardContent className="p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        title={value}
        className={`mt-1 truncate font-bold ${small ? 'text-lg leading-8' : 'text-2xl'} ${accent ? 'text-primary' : ''}`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <Card className="p-0">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>{title}</CardTitle>
        {right}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Breakdown({ items }: { items: { name: string; tokens: number; share: number }[] }) {
    if (!items.length) return <p className="text-sm text-muted-foreground">이 기간의 데이터가 없습니다.</p>;
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="mr-2 text-muted-foreground">#{index + 1}</span>
              {item.name}
            </span>
            <span className="shrink-0 text-muted-foreground">
              {formatTokens(item.tokens)} · {formatPercent(item.share)}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-muted">
            <div className="h-1.5 rounded bg-primary" style={{ width: `${Math.max(1, item.share * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ProjectDetailView({
  initial,
  todayKey,
  isAdmin
}: {
  initial: ProjectDetail;
  todayKey: string;
  isAdmin: boolean;
}) {
  const [detail, setDetail] = useState(initial);
  const [period, setPeriod] = useState<PeriodKey>(initial.period);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const saved = window.localStorage.getItem('tokenstats:currency');
    if (saved && (CURRENCY_CODES as string[]).includes(saved)) setCurrency(saved as CurrencyCode);
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/projects/${encodeURIComponent(initial.slug)}?period=${period}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`요청 실패 (${response.status})`);
        setDetail((await response.json()) as ProjectDetail);
      })
      .catch((err: unknown) => {
        if (!(err instanceof DOMException && err.name === 'AbortError')) setError(String(err));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [period, initial.slug]);

  function changeCurrency(value: CurrencyCode) {
    setCurrency(value);
    window.localStorage.setItem('tokenstats:currency', value);
  }

  const components = detail.tokenComponents;
  const componentRows = [
    { name: '입력', tokens: components.inputTokens, color: '#39d353' },
    { name: '출력', tokens: components.outputTokens, color: '#58a6ff' },
    { name: '캐시 읽기', tokens: components.cacheReadTokens, color: '#bc8cff' },
    { name: '캐시 쓰기', tokens: components.cacheWriteTokens, color: '#f0883e' }
  ];
  const componentTotal = componentRows.reduce((sum, row) => sum + row.tokens, 0);
  const topModel = detail.models[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant={detail.isPublic ? 'default' : 'secondary'}>{detail.isPublic ? '공개' : '비공개'}</Badge>
            <span className="text-xs text-muted-foreground">프로젝트</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{detail.name}</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {detail.updatedAt && (
              <>
                <LocalDateTime value={detail.updatedAt} /> 동기화
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-md border border-border bg-card p-1 text-sm">
            {PERIOD_KEYS.map((key) => (
              <Button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                variant={period === key ? 'default' : 'ghost'}
                size="sm"
              >
                {PERIOD_LABELS[key]}
              </Button>
            ))}
          </div>
          <Select value={currency} onValueChange={(value) => changeCurrency(value as CurrencyCode)}>
            <SelectTrigger aria-label="화폐">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCY_CODES.map((code) => (
                <SelectItem key={code} value={code}>
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${loading ? 'opacity-60' : ''}`}>
        <StatCard label="토큰" value={formatTokens(detail.tokens)} sub={formatTokens(detail.tokens, 'full')} accent />
        <StatCard
          label="비용"
          value={formatCost(detail.costUsd, currency)}
          sub={detail.unpricedTokens > 0 ? `가격 정보 없는 토큰 ${formatTokens(detail.unpricedTokens)}` : undefined}
        />
        <StatCard
          label="활성 시간"
          value={formatDuration(detail.activeTimeMs)}
          sub={detail.activeTimeMs === null ? '세션 시간 데이터 없음' : '세션 기반 추정치'}
        />
        <StatCard
          label="주요 모델"
          value={topModel ? topModel.model : '—'}
          small
          sub={topModel ? `전체 토큰의 ${formatPercent(topModel.share)}` : undefined}
        />
      </div>

      <Section title="활동">
        <ActivityHeatmap daily={detail.daily} todayKey={todayKey} />
      </Section>

      <Section title={`일별 추이 · ${PERIOD_LABELS[period === 'today' ? 'last30' : period]}`}>
        <TrendChart points={detail.trend} currency={currency} />
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="모델">
          <Breakdown items={detail.models.map((m) => ({ name: m.model, tokens: m.tokens, share: m.share }))} />
        </Section>
        <Section title="클라이언트">
          <Breakdown items={detail.clients.map((c) => ({ name: c.client, tokens: c.tokens, share: c.share }))} />
        </Section>
      </div>

      <Section
        title="토큰 구성"
        right={<span className="text-xs text-muted-foreground">세션 데이터 {formatTokens(components.measuredTokens)} 토큰 기준</span>}
      >
        {componentTotal === 0 ? (
          <p className="text-sm text-muted-foreground">이 기간의 세션 데이터가 없습니다.</p>
        ) : (
          <>
            <div className="flex h-3 overflow-hidden rounded">
              {componentRows.map((row) => (
                <div
                  key={row.name}
                  title={row.name}
                  style={{ width: `${(row.tokens / componentTotal) * 100}%`, background: row.color }}
                />
              ))}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
              {componentRows.map((row) => (
                <div key={row.name}>
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: row.color }} />
                    {row.name}
                  </dt>
                  <dd className="font-semibold">
                    {formatTokens(row.tokens)}{' '}
                    <span className="text-xs font-normal text-muted-foreground">{formatPercent(row.tokens / componentTotal)}</span>
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-muted-foreground">추론</dt>
                <dd className="font-semibold">{formatTokens(components.reasoningTokens)}</dd>
              </div>
            </dl>
          </>
        )}
      </Section>

      <Section title="최근 세션">
        {detail.recentSessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">이 기간에 기록된 세션이 없습니다.</p>
        ) : (
            <Table>
              <TableHeader className="text-xs">
                <TableRow>
                  <TableHead>마지막 사용</TableHead>
                  <TableHead>클라이언트</TableHead>
                  <TableHead>모델</TableHead>
                  {isAdmin && <TableHead>폴더</TableHead>}
                  <TableHead className="text-right">메시지</TableHead>
                  <TableHead className="text-right">활성 시간</TableHead>
                  <TableHead className="text-right">토큰</TableHead>
                  <TableHead className="text-right">비용</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.recentSessions.map((session) => (
                  <TableRow key={`${session.deviceId}:${session.client}:${session.sessionId}`}>
                    <TableCell><LocalDateTime value={session.lastUsedAt} /></TableCell>
                    <TableCell>{session.client}</TableCell>
                    <TableCell className="max-w-[14rem] truncate">{session.models[0]?.model ?? '—'}</TableCell>
                    {isAdmin && <TableCell>{session.folderLabel}</TableCell>}
                    <TableCell className="text-right">{session.messageCount}</TableCell>
                    <TableCell className="text-right">{formatDuration(session.activeTimeMs)}</TableCell>
                    <TableCell className="text-right">{formatTokens(session.totalTokens)}</TableCell>
                    <TableCell className="text-right">{formatCost(session.costUsd, currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        )}
      </Section>

      {isAdmin && detail.folders && (
        <Section title="원본 폴더 (관리자 전용)">
          <ul className="flex flex-wrap gap-2 text-sm">
            {detail.folders.map((folder) => (
              <li key={folder.key} className="rounded border border-border px-2 py-1">
                {folder.label}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="기간별 합계">
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {PERIOD_KEYS.map((key) => (
            <div key={key}>
              <dt className="text-muted-foreground">{PERIOD_LABELS[key]}</dt>
              <dd className="font-semibold">
                {formatTokens(detail.periodTotals[key].tokens)}{' '}
                <span className="text-xs font-normal text-muted-foreground">{formatCost(detail.periodTotals[key].costUsd, currency)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
