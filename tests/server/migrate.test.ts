import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type Db } from '@/server/db/client';

describe('DB 마이그레이션', () => {
  let dir: string;
  let file: string;
  const opened: Db[] = [];

  function open(): Db {
    const db = createDb(file);
    opened.push(db);
    return db;
  }

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokenstats-'));
    file = path.join(dir, 'old.db');
    const old = new Database(file);
    old.exec(`
      CREATE TABLE project_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        is_public INTEGER NOT NULL DEFAULT 0,
        banner_config TEXT NOT NULL DEFAULT '{}',
        detail_visibility TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE project_group_folders (
        folder_key TEXT PRIMARY KEY,
        group_id INTEGER NOT NULL REFERENCES project_groups(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_group_folders_group ON project_group_folders(group_id);
      INSERT INTO project_groups (id, slug, name, created_at, updated_at) VALUES (1, 'a', 'a', 't', 't'), (2, 'b', 'b', 't', 't');
      INSERT INTO project_group_folders (folder_key, group_id) VALUES ('x', 1), ('y', 2);
    `);
    old.close();
  });

  afterEach(() => {
    for (const db of opened.splice(0)) db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('옛 단일 연결 DB를 옮겨도 연결이 모두 남는다', () => {
    const db = open();
    expect(db.prepare('SELECT folder_key, group_id FROM project_group_folders ORDER BY folder_key').all())
      .toEqual([{ folder_key: 'x', group_id: 1 }, { folder_key: 'y', group_id: 2 }]);
    expect(db.prepare('SELECT listed FROM project_groups ORDER BY id').all()).toEqual([{ listed: 1 }, { listed: 1 }]);
  });

  it('옮긴 뒤에는 한 폴더를 여러 프로젝트에 넣을 수 있다', () => {
    const db = open();
    db.prepare('INSERT INTO project_group_folders (folder_key, group_id) VALUES (?, ?)').run('x', 2);
    expect(db.prepare("SELECT COUNT(*) AS n FROM project_group_folders WHERE folder_key = 'x'").get()).toEqual({ n: 2 });
  });

  it('마이그레이션은 여러 번 실행해도 안전하다', () => {
    createDb(file).close();
    const db = open();
    expect(db.prepare('SELECT COUNT(*) AS n FROM project_group_folders').get()).toEqual({ n: 2 });
  });

  it('프로젝트를 지우면 연결도 지워진다', () => {
    const db = open();
    db.prepare('DELETE FROM project_groups WHERE id = 1').run();
    expect(db.prepare('SELECT folder_key FROM project_group_folders').all()).toEqual([{ folder_key: 'y' }]);
  });
});
