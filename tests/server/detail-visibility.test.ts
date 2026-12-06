import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/server/db/client';
import {
  createProjectGroup,
  getDayDetail,
  getProjectDetail,
  getProjectGroup,
  getProjectSummary,
  updateProjectGroup
} from '@/server/projects/repository';
import { DEFAULT_DETAIL_VISIBILITY, DETAIL_SECTIONS, type DetailSection } from '@/shared/detailVisibility';

describe('공개 항목 설정 저장', () => {
  it('새 프로젝트는 모두 켜짐이고, 만들 때 준 값을 저장한다', () => {
    const db = createDb(':memory:');
    expect(createProjectGroup(db, { name: 'A', folders: ['a'] }).detailVisibility).toEqual(DEFAULT_DETAIL_VISIBILITY);
    createProjectGroup(db, { name: 'B', folders: ['b'], detailVisibility: { cost: false } });
    expect(getProjectGroup(db, 'b')!.detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false });
  });

  it('keeps visibility when patch omits it', () => {
    const db = createDb(':memory:');
    createProjectGroup(db, { name: 'A', folders: ['a'], detailVisibility: { cost: false } });
    const updated = updateProjectGroup(db, 'a', { isPublic: true });
    expect(updated.detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false });
  });

  it('수정 값은 현재 값 위에 합친다', () => {
    const db = createDb(':memory:');
    createProjectGroup(db, { name: 'A', folders: ['a'], detailVisibility: { cost: false } });
    updateProjectGroup(db, 'a', { detailVisibility: { daily: false } });
    expect(getProjectGroup(db, 'a')!.detailVisibility).toEqual({ ...DEFAULT_DETAIL_VISIBILITY, cost: false, daily: false });
  });

  it('migrates an existing project_groups table', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokenstats-migration-'));
    try {
      const file = path.join(dir, 'old.db');
      const old = new Database(file);
      old.exec(`CREATE TABLE project_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        is_public INTEGER NOT NULL DEFAULT 0,
        banner_config TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`);
      old
        .prepare('INSERT INTO project_groups (slug, name, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .run('old', 'Old', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
      old.close();

      const db = createDb(file);
      expect(getProjectGroup(db, 'old')!.detailVisibility).toEqual(DEFAULT_DETAIL_VISIBILITY);
      db.close();
      const again = createDb(file);
      expect(getProjectGroup(again, 'old')!.name).toBe('Old');
      again.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('공개 응답에서 빼기', () => {
  const TODAY = '2026-12-04';
  const UPDATED_AT = '2026-12-04T03:00:00.000Z';
  const now = new Date(UPDATED_AT);
  const ALL_OFF = Object.fromEntries(DETAIL_SECTIONS.map((section) => [section, false]));
  /** 공개 응답에는 설정과 관계없이 없어야 하는 키. */
  const ADMIN_ONLY_KEYS = ['sessionId', 'deviceId', 'folderLabel', 'folders'];

  const HIDDEN_KEYS: Record<DetailSection, string[]> = {
    cost: ['costUsd', 'unpricedTokens'],
    activeTime: ['activeTimeMs'],
    models: ['models', 'modelTrend'],
    clients: ['clients', 'client'],
    tokenComponents: ['tokenComponents'],
    daily: ['daily', 'trend', 'modelTrend'],
    sessions: ['recentSessions'],
    // 하루 상세 항목은 상세 응답에서 지우는 키가 없다(하루 상세 응답에서만 가린다).
    dayDetail: [],
    dayTokenComponents: [],
    dayModels: [],
    dayClients: [],
    daySessions: []
  };
  const HIDDEN_DAY_KEYS: Record<Exclude<DetailSection, 'daily' | 'dayDetail'>, string[]> = {
    cost: ['costUsd', 'unpricedTokens'],
    activeTime: ['activeTimeMs'],
    models: ['models'],
    clients: ['clients', 'client'],
    tokenComponents: ['tokenComponents'],
    sessions: ['sessions', 'messageCount'],
    dayTokenComponents: ['tokenComponents'],
    dayModels: ['models'],
    dayClients: ['clients', 'client'],
    daySessions: ['sessions', 'messageCount']
  };
  const hasKey = (json: string, key: string) => json.includes(`"${key}":`);

  let db: Db;

  beforeEach(() => {
    db = createDb(':memory:');
    createProjectGroup(db, { name: 'App', folders: ['app'], isPublic: true });
    db.prepare(
      `INSERT INTO raw_folder_daily
         (device_id, date, folder_key, label, tokens, cost_usd, unpriced_tokens, clients, models, source, updated_at)
       VALUES ('d1', ?, 'app', 'app', 600, 0.6, 10, ?, ?, 'test', ?)`
    ).run(TODAY, JSON.stringify({ claude: 600 }), JSON.stringify({ 'claude-opus-4': 600 }), UPDATED_AT);
    db.prepare(
      `INSERT INTO raw_sessions
         (device_id, date, session_key, client, session_id, folder_key, folder_label, total_tokens, cost_usd,
          message_count, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens,
          active_time_ms, started_at, last_used_at, models, source, updated_at)
       VALUES ('d1', ?, 'claude:s1', 'claude', 's1', 'app', 'app', 600, 0.6, 5, 100, 200, 250, 50, 30,
          1000, ?, ?, ?, 'test', ?)`
    ).run(TODAY, UPDATED_AT, UPDATED_AT, JSON.stringify({ 'claude-opus-4': 600 }), UPDATED_AT);
  });

  const detail = (includeAdminFields?: boolean) =>
    getProjectDetail(db, 'app', 'allTime', { todayKey: TODAY, now, includeAdminFields })!;
  const day = (includeAdminFields?: boolean) => getDayDetail(db, 'app', TODAY, { todayKey: TODAY, includeAdminFields })!;

  it.each(DETAIL_SECTIONS)('%s를 끄면 공개 상세 JSON에 관련 키가 없다', (section) => {
    updateProjectGroup(db, 'app', { detailVisibility: { [section]: false } });
    const json = JSON.stringify(detail());
    for (const key of HIDDEN_KEYS[section]) expect(hasKey(json, key), key).toBe(false);
    expect(hasKey(json, 'tokens')).toBe(true);
  });

  it.each(DETAIL_SECTIONS.filter((s) => s !== 'daily' && s !== 'dayDetail'))('%s를 끄면 공개 하루 상세 JSON에 관련 키가 없다', (section) => {
    updateProjectGroup(db, 'app', { detailVisibility: { [section]: false } });
    const json = JSON.stringify(day());
    for (const key of HIDDEN_DAY_KEYS[section]) expect(hasKey(json, key), key).toBe(false);
    expect(hasKey(json, 'tokens')).toBe(true);
  });

  it('모두 끄면 공개 응답에는 항상 공개하는 키만 남는다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: ALL_OFF });

    const result = detail();
    expect(Object.keys(result).sort()).toEqual(
      ['iconUpdatedAt', 'isPublic', 'name', 'period', 'periodTotals', 'slug', 'tokens', 'updatedAt'].sort()
    );
    for (const totals of Object.values(result.periodTotals)) expect(Object.keys(totals)).toEqual(['tokens']);
  });

  it('하루 상세는 daily만 켜면 날짜와 토큰만 남는다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { ...ALL_OFF, daily: true, dayDetail: true } });

    expect(Object.keys(day()).sort()).toEqual(['date', 'tokens']);
    expect(Object.keys(detail().daily![0]).sort()).toEqual(['date', 'tokens']);
    expect(Object.keys(detail().trend![0]).sort()).toEqual(['date', 'tokens']);
  });

  it('세션 목록만 켜면 공개 세션에는 항상 공개하는 키만 남는다', () => {
    const expected = ['lastUsedAt', 'messageCount', 'startedAt', 'totalTokens'];
    const expectKeys = (sessions: object[]) => {
      expect(sessions.length).toBeGreaterThan(0);
      for (const session of sessions) expect(Object.keys(session).sort()).toEqual(expected);
    };

    updateProjectGroup(db, 'app', { detailVisibility: { ...ALL_OFF, sessions: true } });
    expectKeys(detail().recentSessions!);

    // 하루 상세는 일별 활동이 꺼지면 거절되므로 여기서는 함께 켠다.
    updateProjectGroup(db, 'app', { detailVisibility: { daily: true, dayDetail: true, daySessions: true } });
    expectKeys(day().sessions!);
  });

  it('모두 켜져 있어도 공개 세션에는 sessionId, deviceId, folderLabel이 없고 상세에는 folders가 없다', () => {
    const detailJson = JSON.stringify(detail());
    const dayJson = JSON.stringify(day());

    for (const json of [detailJson, dayJson]) {
      for (const key of ADMIN_ONLY_KEYS) expect(hasKey(json, key), key).toBe(false);
    }
    for (const keys of Object.values(HIDDEN_KEYS)) {
      for (const key of keys) expect(hasKey(detailJson, key), key).toBe(true);
    }
    for (const keys of Object.values(HIDDEN_DAY_KEYS)) {
      for (const key of keys) expect(hasKey(dayJson, key), key).toBe(true);
    }
  });

  it('관리자 응답은 설정과 관계없이 모든 키를 가진다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: ALL_OFF });

    const detailJson = JSON.stringify(detail(true));
    const dayJson = JSON.stringify(day(true));

    const detailKeys = [...Object.values(HIDDEN_KEYS).flat(), ...ADMIN_ONLY_KEYS];
    for (const key of detailKeys) expect(hasKey(detailJson, key), key).toBe(true);
    const dayKeys = [...Object.values(HIDDEN_DAY_KEYS).flat(), 'sessionId', 'deviceId', 'folderLabel'];
    for (const key of dayKeys) expect(hasKey(dayJson, key), key).toBe(true);
    expect(detail(true).periodTotals.allTime.costUsd).toBeCloseTo(0.6);
    expect(detail(true).daily!.at(-1)!.costUsd).toBeCloseTo(0.6);
  });

  it('모델 추이는 모델과 일별 활동이 모두 켜져 있어야 나간다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { models: true, daily: false } });
    expect(detail()).not.toHaveProperty('modelTrend');
    updateProjectGroup(db, 'app', { detailVisibility: { models: false, daily: true } });
    expect(detail()).not.toHaveProperty('modelTrend');
    updateProjectGroup(db, 'app', { detailVisibility: { models: true, daily: true } });
    expect(detail()).toHaveProperty('modelTrend');
  });

  it('일별 활동이 꺼지면 공개 하루 상세는 날짜 검사보다 먼저 hidden 오류다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { daily: false } });
    const hidden = expect.objectContaining({ code: 'hidden' });

    expect(() => day()).toThrow(hidden);
    expect(() => getDayDetail(db, 'app', 'abc', { todayKey: TODAY })).toThrow(hidden);
  });

  it('저장된 설정에 새 키가 없으면 하루 상세는 지금처럼 모두 공개다', () => {
    db.prepare('UPDATE project_groups SET detail_visibility = ?').run(
      JSON.stringify({ cost: true, activeTime: true, models: true, clients: true, tokenComponents: true, daily: true, sessions: true })
    );
    const json = JSON.stringify(day());
    for (const key of ['tokenComponents', 'models', 'clients', 'sessions', 'messageCount']) expect(hasKey(json, key), key).toBe(true);
    expect(detail()).not.toHaveProperty('dayDetail');
  });

  it('하루 상세를 끄면 잔디는 남고 하루 상세는 hidden이다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { dayDetail: false } });
    expect(detail().daily).toBeDefined();
    expect(detail().dayDetail).toBe(false);
    expect(() => day()).toThrow(expect.objectContaining({ code: 'hidden' }));
  });

  it('위쪽 항목이 꺼지면 하루 상세 키가 켜져 있어도 하루 상세에서 빠진다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { models: false, dayModels: true, sessions: false, daySessions: true } });
    const json = JSON.stringify(day());
    for (const key of ['models', 'sessions', 'messageCount']) expect(hasKey(json, key), key).toBe(false);
  });

  it('일별 활동이 꺼져 있으면 하루 상세 신호도 담지 않는다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { daily: false, dayDetail: false } });
    expect(detail()).not.toHaveProperty('dayDetail');
  });

  it('관리자 응답에는 dayDetail 신호가 없다', () => {
    updateProjectGroup(db, 'app', { detailVisibility: { dayDetail: false } });
    expect(detail(true)).not.toHaveProperty('dayDetail');
    expect(day(true).sessions).toBeDefined();
  });

  it('상세에서 비용과 일별 활동을 꺼도 홈 카드와 배너용 요약은 그대로다', () => {
    const summary = () => getProjectSummary(db, 'app', 'allTime', { todayKey: TODAY, now });
    const before = summary();
    updateProjectGroup(db, 'app', { detailVisibility: ALL_OFF });
    detail();

    expect(summary()).toEqual(before);
  });
});
