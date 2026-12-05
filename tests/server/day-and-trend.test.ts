import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/server/db/client';
import {
  RepositoryError,
  createProjectGroup,
  getDayDetail,
  getProjectDetail,
  isValidDayKey
} from '@/server/projects/repository';
import { setModelAliasSettings } from '@/server/sync/modelAliasSettings';
import type { PeriodKey } from '@/shared/types';

const TODAY = '2026-12-04';
const UPDATED_AT = '2026-12-04T03:00:00.000Z';
const now = new Date(UPDATED_AT);

interface DailyInput {
  device?: string;
  date: string;
  folder?: string;
  tokens?: number;
  costUsd?: number;
  unpriced?: number;
  clients?: Record<string, number>;
  models?: Record<string, number>;
}

function insertDaily(
  db: Db,
  { device = 'd1', date, folder = 'app', tokens = 0, costUsd = 0, unpriced = 0, clients = {}, models = {} }: DailyInput
): void {
  db.prepare(
    `INSERT INTO raw_folder_daily
       (device_id, date, folder_key, label, tokens, cost_usd, unpriced_tokens, clients, models, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'test', ?)`
  ).run(device, date, folder, folder, tokens, costUsd, unpriced, JSON.stringify(clients), JSON.stringify(models), UPDATED_AT);
}

interface SessionInput {
  device?: string;
  date: string;
  sessionKey?: string;
  client?: string;
  sessionId?: string;
  folder?: string;
  totalTokens?: number;
  costUsd?: number;
  messageCount?: number;
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  reasoningTokens?: number;
  activeTimeMs?: number | null;
  startedAt?: string | null;
  lastUsedAt?: string | null;
  models?: Record<string, number>;
}

function insertSession(
  db: Db,
  {
    device = 'd1',
    date,
    sessionId = 's1',
    client = 'claude',
    sessionKey = `${client}:${sessionId}`,
    folder = 'app',
    totalTokens = 0,
    costUsd = 0,
    messageCount = 0,
    inputTokens = 0,
    outputTokens = 0,
    cacheReadTokens = 0,
    cacheWriteTokens = 0,
    reasoningTokens = 0,
    activeTimeMs = null,
    startedAt = null,
    lastUsedAt = null,
    models = {}
  }: SessionInput
): void {
  db.prepare(
    `INSERT INTO raw_sessions
       (device_id, date, session_key, client, session_id, folder_key, folder_label, total_tokens, cost_usd,
        message_count, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens,
        active_time_ms, started_at, last_used_at, models, source, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'test', ?)`
  ).run(
    device,
    date,
    sessionKey,
    client,
    sessionId,
    folder,
    folder,
    totalTokens,
    costUsd,
    messageCount,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    reasoningTokens,
    activeTimeMs,
    startedAt,
    lastUsedAt,
    JSON.stringify(models),
    UPDATED_AT
  );
}

describe('모델별 일별 추이', () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(':memory:');
    createProjectGroup(db, { name: 'App', folders: ['app'], isPublic: true });
  });

  function detailFor(period: PeriodKey) {
    return getProjectDetail(db, 'app', period, { todayKey: TODAY, now })!;
  }

  function valuesOn(period: PeriodKey, date: string) {
    return detailFor(period).modelTrend!.points.find((p) => p.date === date)!.values;
  }

  it('상위 5개 모델과 기타를 차트 범위 합계로 나눈다', () => {
    insertDaily(db, {
      date: '2026-12-01',
      tokens: 2150,
      models: { m7: 50, m3: 400, m1: 600, m6: 100, m5: 200, m2: 500, m4: 300 }
    });

    const detail = detailFor('last30');

    expect(detail.modelTrend!.models).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', '기타']);
    expect(detail.modelTrend!.points.map((p) => p.date)).toEqual(detail.trend!.map((p) => p.date));
    expect(valuesOn('last30', '2026-12-01')).toEqual([600, 500, 400, 300, 200, 150]);
    expect(valuesOn('last30', '2026-12-02')).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('모델이 정확히 5개면 기타가 없다', () => {
    insertDaily(db, { date: '2026-12-01', models: { m1: 500, m2: 400, m3: 300, m4: 200, m5: 100, m6: 0 } });

    const { models } = detailFor('last30').modelTrend!;

    expect(models).toHaveLength(5);
    expect(models).not.toContain('기타');
    expect(valuesOn('last30', '2026-12-01')).toEqual([500, 400, 300, 200, 100]);
  });

  it('합계가 같으면 이름순으로 고른다', () => {
    insertDaily(db, { date: '2026-12-01', models: { f: 10, e: 10, d: 10, c: 10, b: 10, a: 10 } });

    expect(detailFor('last30').modelTrend!.models).toEqual(['a', 'b', 'c', 'd', 'e', '기타']);
  });

  it("'오늘'을 골라도 30일 범위 합계로 순위를 정한다", () => {
    insertDaily(db, { date: '2026-11-20', models: { m9: 10_000 } });
    insertDaily(db, { date: TODAY, models: { m1: 100 } });

    const detail = detailFor('today');

    expect(detail.modelTrend!.models).toEqual(['m9', 'm1']);
    expect(detail.modelTrend!.points).toHaveLength(30);
    expect(detail.modelTrend!.points.map((p) => p.date)).toEqual(detail.trend!.map((p) => p.date));
  });

  it("'전체 기간'은 추이 차트와 같은 날짜 범위를 쓴다", () => {
    insertDaily(db, { date: '2026-09-01', tokens: 700, models: { old: 700 } });
    insertDaily(db, { date: '2024-01-01', tokens: 9000, models: { ancient: 9000 } });

    const detail = detailFor('allTime');

    expect(detail.modelTrend!.models).toEqual(['old']);
    expect(detail.modelTrend!.points.map((p) => p.date)).toEqual(detail.trend!.map((p) => p.date));
  });

  it('여러 기기의 같은 날짜를 더하고 다른 폴더와 세션 데이터는 섞지 않는다', () => {
    insertDaily(db, { device: 'd1', date: TODAY, models: { m1: 100 } });
    insertDaily(db, { device: 'd2', date: TODAY, models: { m1: 50 } });
    insertDaily(db, { date: TODAY, folder: 'other', models: { m2: 999 } });
    insertSession(db, { date: TODAY, totalTokens: 999, models: { m3: 999 } });

    expect(detailFor('last30').modelTrend!.models).toEqual(['m1']);
    expect(valuesOn('last30', TODAY)).toEqual([150]);
  });

  it('모델 별칭을 적용해 합친다', () => {
    insertDaily(db, { date: '2026-12-01', models: { m1: 100, 'm1-old': 40, m2: 120, m3: 30, m4: 20, m5: 10 } });
    setModelAliasSettings(db, { revision: 1, modelAliases: { 'm1-old': 'm1' }, modelAliasGrouping: 'off' });

    expect(detailFor('last30').modelTrend!.models).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
    expect(valuesOn('last30', '2026-12-01')).toEqual([140, 120, 30, 20, 10]);
  });

  it('사용량이 없으면 모델 없이 날짜만 채운다', () => {
    const detail = detailFor('last30');

    expect(detail.modelTrend!.models).toEqual([]);
    expect(detail.modelTrend!.points).toEqual(detail.trend!.map((p) => ({ date: p.date, values: [] })));
  });
});

describe('하루 상세', () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(':memory:');
    createProjectGroup(db, { name: 'App', folders: ['app'], isPublic: true });
    insertDaily(db, {
      device: 'd1',
      date: '2026-12-01',
      tokens: 600,
      costUsd: 0.6,
      clients: { claude: 600 },
      models: { 'claude-opus-4': 600 }
    });
    insertDaily(db, {
      device: 'd2',
      date: '2026-12-01',
      tokens: 400,
      costUsd: 0.4,
      unpriced: 100,
      clients: { codex: 400 },
      models: { 'gpt-5': 400 }
    });
    insertSession(db, {
      device: 'd1',
      date: '2026-12-01',
      sessionId: 's1',
      client: 'claude',
      totalTokens: 600,
      messageCount: 5,
      inputTokens: 100,
      outputTokens: 200,
      cacheReadTokens: 250,
      cacheWriteTokens: 50,
      reasoningTokens: 30
    });
    insertSession(db, {
      device: 'd2',
      date: '2026-12-01',
      sessionId: 's2',
      client: 'codex',
      totalTokens: 400,
      messageCount: 3,
      inputTokens: 300,
      outputTokens: 100
    });
  });

  function dayFor(date: string, includeAdminFields?: boolean) {
    return getDayDetail(db, 'app', date, { todayKey: TODAY, includeAdminFields })!;
  }

  it('하루 합계, 토큰 종류, 모델, 클라이언트, 세션을 돌려준다', () => {
    const day = dayFor('2026-12-01', true);

    expect(day.date).toBe('2026-12-01');
    expect(day.tokens).toBe(1000);
    expect(day.costUsd).toBeCloseTo(1);
    expect(day.unpricedTokens).toBe(100);
    expect(day.messageCount).toBe(8);
    expect(day.tokenComponents).toEqual({
      inputTokens: 400,
      outputTokens: 300,
      cacheReadTokens: 250,
      cacheWriteTokens: 50,
      reasoningTokens: 30,
      measuredTokens: 1000
    });
    expect(day.models).toEqual([
      { model: 'claude-opus-4', tokens: 600, share: 0.6 },
      { model: 'gpt-5', tokens: 400, share: 0.4 }
    ]);
    expect(day.clients!.map((c) => c.client)).toEqual(['claude', 'codex']);
    expect(day.sessions).toHaveLength(2);
    expect(day.sessions!.some((s) => s.folderLabel === 'app')).toBe(true);
  });

  it('모델 별칭을 적용해 합친다', () => {
    setModelAliasSettings(db, { revision: 1, modelAliases: { 'gpt-5': 'claude-opus-4' }, modelAliasGrouping: 'off' });

    expect(dayFor('2026-12-01').models).toEqual([{ model: 'claude-opus-4', tokens: 1000, share: 1 }]);
  });

  it('관리자가 아니면 세션의 폴더와 기기를 지운다', () => {
    const { sessions } = dayFor('2026-12-01');

    expect(sessions).toHaveLength(2);
    for (const session of sessions!) {
      expect(session).not.toHaveProperty('sessionId');
      expect(session).not.toHaveProperty('folderLabel');
      expect(session).not.toHaveProperty('deviceId');
    }
  });

  it('기록이 없는 날은 0과 빈 목록이다', () => {
    expect(dayFor('2026-11-20')).toEqual({
      date: '2026-11-20',
      tokens: 0,
      costUsd: 0,
      unpricedTokens: 0,
      messageCount: 0,
      tokenComponents: {
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        reasoningTokens: 0,
        measuredTokens: 0
      },
      models: [],
      clients: [],
      sessions: []
    });
  });

  it('없는 프로젝트는 null이다', () => {
    expect(getDayDetail(db, 'nope', '2026-12-01', { todayKey: TODAY })).toBeNull();
  });

  it('날짜 경계를 검사한다', () => {
    expect(isValidDayKey('2026-12-04', TODAY)).toBe(true);
    expect(isValidDayKey('2025-11-29', TODAY)).toBe(true); // 370일 전
    expect(isValidDayKey('2025-11-28', TODAY)).toBe(false);
    expect(isValidDayKey('2026-12-05', TODAY)).toBe(false);
    expect(isValidDayKey('2026-02-30', TODAY)).toBe(false);
    expect(isValidDayKey('2026-13-01', TODAY)).toBe(false);
    expect(isValidDayKey('abc', TODAY)).toBe(false);
    expect(() => getDayDetail(db, 'app', '2026-12-05', { todayKey: TODAY })).toThrow(RepositoryError);
  });
});
