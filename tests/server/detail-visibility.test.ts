import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { createDb } from '@/server/db/client';
import { createProjectGroup, getProjectGroup, updateProjectGroup } from '@/server/projects/repository';
import { DEFAULT_DETAIL_VISIBILITY } from '@/shared/detailVisibility';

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
