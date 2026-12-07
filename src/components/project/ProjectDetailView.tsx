'use client';

import { useEffect, useState } from 'react';
import { RankingList } from '@/components/charts/RankingList';
import { ModelMark } from '@/components/ModelMark';
import { TokenMixBar } from '@/components/charts/TokenMixBar';
import { useIntroPhase } from '@/components/motion/useIntroPhase';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SegmentedControl } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { CURRENCY_CODES, formatTokens, isCurrencyCode, type CurrencyCode } from '@/shared/formatters';
import { modelCssColor } from '@/shared/modelColors';
import { PERIOD_KEYS, PERIOD_LABELS, type DayDetail, type PeriodKey, type ProjectDetail } from '@/shared/types';
import { ActivityPanel } from './ActivityPanel';
import { DayBreakdownPanel } from './DayBreakdownPanel';
import { ModelTrendPanel } from './ModelTrendPanel';
import { Panel } from './Panel';
import { ProjectHero } from './ProjectHero';
import { SessionTable } from './SessionTable';
import { Concealed, VisibilitySection } from './visibilityEditor';

const CURRENCY_STORAGE_KEY = 'tokenstats:currency';
const PERIOD_OPTIONS = PERIOD_KEYS.map((key) => ({ value: key, label: PERIOD_LABELS[key] }));

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** 화면에 보여줄 오류 문구. 오류 객체를 그대로 문자열로 바꾸면 영어 접두어가 붙는다. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다';
}

/** 요청을 보내 JSON으로 받는다. 실패하면 상태 코드를 담은 오류를 던진다. */
async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`요청 실패 (${response.status})`);
  return (await response.json()) as T;
}

export function ProjectDetailView({
  initial,
  initialDay,
  initialDate,
  todayKey,
  isAdmin,
  heroMorphNames = true,
  forcePublicBadge = false
}: {
  initial: ProjectDetail;
  initialDay: DayDetail | null;
  initialDate: string;
  todayKey: string;
  isAdmin: boolean;
  /** 머리말 아이콘과 이름의 전환 이름. 같은 화면에 프로젝트 머리글이 따로 있으면 끈다. */
  heroMorphNames?: boolean;
  /** 기간을 바꿔 다시 불러온 상세에도 머리말 배지를 공개로 보인다. 관리자 미리보기용. */
  forcePublicBadge?: boolean;
}) {
  // 이 컴포넌트는 기간과 날짜가 바뀌어도 그대로 남아 있으므로 진입 연출은 페이지를 열 때 한 번만 재생된다.
  const intro = useIntroPhase();
  const slug = initial.slug;

  const [detail, setDetail] = useState(initial);
  const [period, setPeriod] = useState<PeriodKey>(initial.period);
  const [periodChanged, setPeriodChanged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [dateChanged, setDateChanged] = useState(false);
  const [day, setDay] = useState(initialDay);
  const [dayLoading, setDayLoading] = useState(false);
  // 하루 상세 오류는 기간 오류와 따로 둔다. 기간을 바꿔도 지워지지 않고 하루 상세 패널 안에 보인다.
  const [dayError, setDayError] = useState<string | null>(null);
  // 같은 날짜를 다시 불러올 때 올리는 번호. 다시 시도할 때 effect를 다시 실행하는 데 쓴다.
  const [dayAttempt, setDayAttempt] = useState(0);
  const [heatmapMode, setHeatmapMode] = useState<'2d' | '3d'>('2d');
  // 2D와 3D는 다른 컴포넌트라 바꾸면 새로 그려진다. 사용자가 바꾼 뒤에는 물결 연출을 다시 재생하지 않는다.
  const [modeChanged, setModeChanged] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (isCurrencyCode(saved)) setCurrency(saved);
  }, []);

  // 기간을 바꾸면 상세를 다시 불러온다. 이전 요청은 취소해 늦은 응답이 새 선택을 덮지 않게 한다.
  useEffect(() => {
    if (!periodChanged) return;
    const controller = new AbortController();
    fetchJson<ProjectDetail>(`/api/projects/${encodeURIComponent(slug)}?period=${period}`, controller.signal)
      .then((next) => {
        if (!controller.signal.aborted) setDetail(next);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted && !isAbortError(err)) setError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [period, periodChanged, slug]);

  // 날짜를 바꾸면 그날 상세를 불러온다. 이전 요청은 같은 방식으로 취소한다.
  useEffect(() => {
    if (!dateChanged) return;
    const controller = new AbortController();
    fetchJson<DayDetail>(
      `/api/projects/${encodeURIComponent(slug)}/days/${encodeURIComponent(selectedDate)}`,
      controller.signal
    )
      .then((next) => {
        if (!controller.signal.aborted) setDay(next);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted && !isAbortError(err)) setDayError(errorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDayLoading(false);
      });
    return () => controller.abort();
  }, [selectedDate, dateChanged, dayAttempt, slug]);

  function changePeriod(next: PeriodKey) {
    if (next === period) return;
    setPeriod(next);
    setPeriodChanged(true);
    setLoading(true);
    setError(null);
  }

  function selectDate(next: string) {
    // 이미 보고 있는 날짜는 다시 부르지 않는다. 다만 불러오기에 실패한 날짜는 다시 시도한다.
    if (next === selectedDate && dayError === null) return;
    if (next === selectedDate) setDayAttempt((n) => n + 1);
    setSelectedDate(next);
    setDateChanged(true);
    setDayLoading(true);
    setDayError(null);
  }

  function changeMode(next: '2d' | '3d') {
    setHeatmapMode(next);
    setModeChanged(true);
  }

  function changeCurrency(value: CurrencyCode) {
    setCurrency(value);
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, value);
  }

  // 기간을 바꾼 뒤의 차트와 막대는 진입 연출 대신 교차 전환만 한다.
  const chartIntro = intro && !periodChanged;
  const { tokenComponents: components, models, clients } = detail;
  // 아래쪽 패널이 모두 가려지면 묶음도 두지 않는다. 빈 묶음은 위아래 간격만 남긴다.
  // 공개 응답에서 잔디만 공개하고 하루 상세를 숨긴 경우에는 날짜를 고를 수 없다.
  const dayDetailShown = detail.dayDetail !== false;
  const hasLowerPanels = Boolean(detail.modelTrend || components || models || clients || detail.recentSessions);

  return (
    <div className="space-y-4">
      <div className={cn('transition-opacity', loading && 'opacity-60')}>
        <ProjectHero detail={forcePublicBadge ? { ...detail, isPublic: true } : detail} todayKey={todayKey} currency={currency} intro={intro} morphNames={heroMorphNames} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl value={period} options={PERIOD_OPTIONS} onValueChange={changePeriod} aria-label="기간" />
        {detail.costUsd !== undefined && (
          <Concealed section="cost" block>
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
          </Concealed>
        )}
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {detail.daily && (
        <>
          <VisibilitySection sections={['daily']} toggle="daily">
            <ActivityPanel
              daily={detail.daily}
              todayKey={todayKey}
              mode={heatmapMode}
              onModeChange={changeMode}
              selectedDate={selectedDate}
              onSelectDate={dayDetailShown ? selectDate : undefined}
              intro={intro && !modeChanged}
            />
          </VisibilitySection>

          {dayDetailShown && (
            <VisibilitySection sections={['daily', 'dayDetail']} toggle="dayDetail">
              <DayBreakdownPanel
                day={day}
                date={selectedDate}
                loading={dayLoading}
                currency={currency}
                isAdmin={isAdmin}
                error={dayError}
                onRetry={() => selectDate(selectedDate)}
              />
            </VisibilitySection>
          )}
        </>
      )}

      {hasLowerPanels && (
        <div className={cn('space-y-4 transition-opacity', loading && 'opacity-60')}>
          {detail.modelTrend && (
            <VisibilitySection sections={['models', 'daily']} hint="모델과 일별 활동이 모두 공개되어야 표시됩니다">
              <ModelTrendPanel trend={detail.modelTrend} period={detail.period} intro={chartIntro} />
            </VisibilitySection>
          )}

          {components && (
            <VisibilitySection sections={['tokenComponents']} toggle="tokenComponents">
              <Panel
                title="토큰 구성"
                description="입력, 출력, 캐시, 추론 토큰의 비율"
                right={
                  <span className="text-xs text-muted-foreground">
                    세션 데이터 {formatTokens(components.measuredTokens)} 토큰 기준
                  </span>
                }
              >
                <div key={detail.period} className="animate-fade-in">
                  <TokenMixBar components={components} intro={chartIntro} />
                </div>
              </Panel>
            </VisibilitySection>
          )}

          {(models || clients) && (
            <div className={cn('grid gap-4', models && clients && 'lg:grid-cols-2')}>
              {models && (
                <VisibilitySection sections={['models']} toggle="models">
                  <Panel title="모델">
                    <RankingList
                      items={models.map((m) => ({
                        name: m.model,
                        tokens: m.tokens,
                        share: m.share,
                        color: modelCssColor(m.model),
                        mark: <ModelMark name={m.model} />
                      }))}
                      emptyText="이 기간의 데이터가 없습니다."
                      intro={chartIntro}
                    />
                  </Panel>
                </VisibilitySection>
              )}
              {clients && (
                <VisibilitySection sections={['clients']} toggle="clients">
                  <Panel title="클라이언트">
                    <RankingList
                      items={clients.map((c) => ({ name: c.client, tokens: c.tokens, share: c.share }))}
                      emptyText="이 기간의 데이터가 없습니다."
                      intro={chartIntro}
                    />
                  </Panel>
                </VisibilitySection>
              )}
            </div>
          )}

          {detail.recentSessions && (
            <VisibilitySection sections={['sessions']} toggle="sessions">
              <Panel title="최근 세션">
                <SessionTable
                  sessions={detail.recentSessions}
                  currency={currency}
                  isAdmin={isAdmin}
                  emptyText="이 기간에 기록된 세션이 없습니다."
                />
              </Panel>
            </VisibilitySection>
          )}
        </div>
      )}

      {isAdmin && detail.folders && (
        <Panel title="원본 폴더 (관리자 전용)">
          <ul className="flex flex-wrap gap-2 text-sm">
            {detail.folders.map((folder) => (
              <li key={folder.key} className="rounded-md border border-border px-2 py-1">
                {folder.label}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
