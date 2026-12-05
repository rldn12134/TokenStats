import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export type Db = Database.Database;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS project_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 0,
  banner_config TEXT NOT NULL DEFAULT '{}',
  detail_visibility TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_group_folders (
  folder_key TEXT PRIMARY KEY,
  group_id INTEGER NOT NULL REFERENCES project_groups(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_group_folders_group ON project_group_folders(group_id);

-- 기기·폴더별 Hub 기간 합계 (today / month / allTime).
CREATE TABLE IF NOT EXISTS raw_folder_periods (
  device_id TEXT NOT NULL,
  period TEXT NOT NULL,
  folder_key TEXT NOT NULL,
  label TEXT NOT NULL,
  tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  unpriced_tokens INTEGER NOT NULL DEFAULT 0,
  clients TEXT NOT NULL DEFAULT '{}',
  models TEXT NOT NULL DEFAULT '{}',
  expires_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (device_id, period, folder_key)
);
CREATE INDEX IF NOT EXISTS idx_folder_periods_folder ON raw_folder_periods(folder_key, period);

-- 기기·폴더별 일별 합계. 시간이 지나도 계속 누적된다.
CREATE TABLE IF NOT EXISTS raw_folder_daily (
  device_id TEXT NOT NULL,
  date TEXT NOT NULL,
  folder_key TEXT NOT NULL,
  label TEXT NOT NULL,
  tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  unpriced_tokens INTEGER NOT NULL DEFAULT 0,
  clients TEXT NOT NULL DEFAULT '{}',
  models TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (device_id, date, folder_key)
);
CREATE INDEX IF NOT EXISTS idx_folder_daily_folder ON raw_folder_daily(folder_key, date);

-- 기기별 세션의 일별 데이터.
CREATE TABLE IF NOT EXISTS raw_sessions (
  device_id TEXT NOT NULL,
  date TEXT NOT NULL,
  session_key TEXT NOT NULL,
  client TEXT NOT NULL,
  session_id TEXT NOT NULL,
  folder_key TEXT NOT NULL,
  folder_label TEXT NOT NULL,
  total_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  message_count INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0,
  reasoning_tokens INTEGER NOT NULL DEFAULT 0,
  timed_duration_ms INTEGER NOT NULL DEFAULT 0,
  active_time_ms INTEGER,
  started_at TEXT,
  last_used_at TEXT,
  models TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (device_id, date, session_key)
);
CREATE INDEX IF NOT EXISTS idx_sessions_folder ON raw_sessions(folder_key, date);

CREATE TABLE IF NOT EXISTS sync_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_group_icons (
  group_id INTEGER PRIMARY KEY REFERENCES project_groups(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  updated_at TEXT NOT NULL
);
`;

/** `CREATE TABLE IF NOT EXISTS`로는 생기지 않는, 나중에 추가한 칸을 예전 DB에 더한다. */
function migrate(db: Db): void {
  const columns = db.prepare('PRAGMA table_info(project_groups)').all() as { name: string }[];
  if (!columns.some((column) => column.name === 'detail_visibility')) {
    try {
      db.exec("ALTER TABLE project_groups ADD COLUMN detail_visibility TEXT NOT NULL DEFAULT '{}'");
    } catch (error) {
      // 확인과 추가 사이에 다른 프로세스가 같은 칸을 먼저 더한 경우만 넘어간다.
      if (!(error instanceof Error && error.message.includes('duplicate column name'))) throw error;
    }
  }
}

export function createDb(file: string = ':memory:'): Db {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(/* turbopackIgnore: true */ file)), { recursive: true });
  }
  const db = new Database(file);
  if (file !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

const globalForDb = globalThis as unknown as { __tokenStatsDb?: Db };

export function getDb(): Db {
  if (!globalForDb.__tokenStatsDb) {
    globalForDb.__tokenStatsDb = createDb(process.env.DATABASE_PATH || './data/tokenstats.db');
  }
  return globalForDb.__tokenStatsDb;
}

export function getSyncState<T>(db: Db, key: string): T | null {
  const row = db.prepare('SELECT value FROM sync_state WHERE key = ?').get(key) as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

export function setSyncState(db: Db, key: string, value: unknown, now = new Date().toISOString()): void {
  db.prepare(
    `INSERT INTO sync_state (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), now);
}
