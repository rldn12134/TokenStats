'use client';

import { useEffect, useRef, useState } from 'react';
import { ActivityHeatmap } from './ActivityHeatmap';
import { TrendChart } from './TrendChart';
import {
  CURRENCY_CODES,
  formatCost,
  formatDuration,
  formatPercent,
  formatTokens,
  type CurrencyCode
} from '@/shared/formatters';
import { PERIOD_KEYS, PERIOD_LABELS, type PeriodKey, type ProjectDetail } from '@/shared/types';

function Card({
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
    <div className="min-w-0 rounded-lg border border-edge bg-panel p-4">
      <div className="text-xs text-dim">{label}</div>
      <div
        title={value}
        className={`mt-1 truncate font-bold ${small ? 'text-lg leading-8' : 'text-2xl'} ${accent ? 'text-brand' : ''}`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-dim">{sub}</div>}
    </div>
  );
}

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-edge bg-panel p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Breakdown({ items }: { items: { name: string; tokens: number; share: number }[] }) {
  if (!items.length) return <p className="text-sm text-dim">이 기간의 데이터가 없습니다.</p>;
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.name}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="mr-2 text-dim">#{index + 1}</span>
              {item.name}
            </span>
            <span className="shrink-0 text-dim">
              {formatTokens(item.tokens)} · {formatPercent(item.share)}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-edge/60">
            <div className="h-1.5 rounded bg-brand" style={{ width: `${Math.max(1, item.share * 100)}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR');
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
          <h1 className="text-2xl font-bold">{detail.name}</h1>
          <p className="mt-1 text-xs text-dim">
            {detail.isPublic ? '공개' : '비공개'} 프로젝트
            {detail.updatedAt ? ` · ${formatDateTime(detail.updatedAt)} 동기화` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-md border border-edge text-sm">
            {PERIOD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`px-3 py-1.5 ${period === key ? 'bg-brand font-semibold text-black' : 'hover:bg-panel'}`}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>
          <select
            value={currency}
            onChange={(event) => changeCurrency(event.target.value as CurrencyCode)}
            className="rounded-md border border-edge bg-canvas px-2 py-1.5 text-sm"
            aria-label="화폐"
          >
            {CURRENCY_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${loading ? 'opacity-60' : ''}`}>
        <Card label="토큰" value={formatTokens(detail.tokens)} sub={formatTokens(detail.tokens, 'full')} accent />
        <Card
          label="비용"
          value={formatCost(detail.costUsd, currency)}
          sub={detail.unpricedTokens > 0 ? `가격 정보 없는 토큰 ${formatTokens(detail.unpricedTokens)}` : undefined}
        />
        <Card
          label="활성 시간"
          value={formatDuration(detail.activeTimeMs)}
          sub={detail.activeTimeMs === null ? '세션 시간 데이터 없음' : '세션 기반 추정치'}
        />
        <Card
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
        right={<span className="text-xs text-dim">세션 데이터 {formatTokens(components.measuredTokens)} 토큰 기준</span>}
      >
        {componentTotal === 0 ? (
          <p className="text-sm text-dim">이 기간의 세션 데이터가 없습니다.</p>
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
                  <dt className="flex items-center gap-1.5 text-dim">
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: row.color }} />
                    {row.name}
                  </dt>
                  <dd className="font-semibold">
                    {formatTokens(row.tokens)}{' '}
                    <span className="text-xs font-normal text-dim">{formatPercent(row.tokens / componentTotal)}</span>
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-dim">추론</dt>
                <dd className="font-semibold">{formatTokens(components.reasoningTokens)}</dd>
              </div>
            </dl>
          </>
        )}
      </Section>

      <Section title="최근 세션">
        {detail.recentSessions.length === 0 ? (
          <p className="text-sm text-dim">이 기간에 기록된 세션이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-dim">
                <tr>
                  <th className="py-2 pr-4 font-normal">마지막 사용</th>
                  <th className="py-2 pr-4 font-normal">클라이언트</th>
                  <th className="py-2 pr-4 font-normal">모델</th>
                  {isAdmin && <th className="py-2 pr-4 font-normal">폴더</th>}
                  <th className="py-2 pr-4 text-right font-normal">메시지</th>
                  <th className="py-2 pr-4 text-right font-normal">활성 시간</th>
                  <th className="py-2 pr-4 text-right font-normal">토큰</th>
                  <th className="py-2 text-right font-normal">비용</th>
                </tr>
              </thead>
              <tbody>
                {detail.recentSessions.map((session) => (
                  <tr key={`${session.deviceId}:${session.client}:${session.sessionId}`} className="border-t border-edge">
                    <td className="py-2 pr-4 whitespace-nowrap">{formatDateTime(session.lastUsedAt)}</td>
                    <td className="py-2 pr-4">{session.client}</td>
                    <td className="max-w-[14rem] truncate py-2 pr-4">{session.models[0]?.model ?? '—'}</td>
                    {isAdmin && <td className="py-2 pr-4">{session.folderLabel}</td>}
                    <td className="py-2 pr-4 text-right">{session.messageCount}</td>
                    <td className="py-2 pr-4 text-right">{formatDuration(session.activeTimeMs)}</td>
                    <td className="py-2 pr-4 text-right">{formatTokens(session.totalTokens)}</td>
                    <td className="py-2 text-right">{formatCost(session.costUsd, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {isAdmin && detail.folders && (
        <Section title="원본 폴더 (관리자 전용)">
          <ul className="flex flex-wrap gap-2 text-sm">
            {detail.folders.map((folder) => (
              <li key={folder.key} className="rounded border border-edge px-2 py-1">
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
              <dt className="text-dim">{PERIOD_LABELS[key]}</dt>
              <dd className="font-semibold">
                {formatTokens(detail.periodTotals[key].tokens)}{' '}
                <span className="text-xs font-normal text-dim">{formatCost(detail.periodTotals[key].costUsd, currency)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
