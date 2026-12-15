import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

// 서버에 올릴 때는 지워지지 않는 디스크의 경로를 DATA_DIR로 준다
export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password TEXT, nickname TEXT NOT NULL UNIQUE,
  is_example INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bands (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, aliases TEXT NOT NULL DEFAULT '[]', slug TEXT NOT NULL UNIQUE,
  ink INTEGER NOT NULL, is_example INTEGER NOT NULL DEFAULT 0, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
  venue TEXT NOT NULL, created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shows (
  id TEXT PRIMARY KEY, band_id TEXT NOT NULL REFERENCES bands(id), date TEXT NOT NULL, venue TEXT NOT NULL, title TEXT,
  event_id TEXT REFERENCES events(id), created_by TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL,
  UNIQUE (band_id, date, venue));
CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY, show_id TEXT NOT NULL REFERENCES shows(id), user_id TEXT NOT NULL REFERENCES users(id),
  photos TEXT NOT NULL DEFAULT '[]', ticket_photo TEXT, setlist TEXT NOT NULL DEFAULT '[]', review TEXT NOT NULL DEFAULT '',
  card_style TEXT NOT NULL DEFAULT 'ticket', seat TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS records_show ON records(show_id);
CREATE TABLE IF NOT EXISTS reactions (
  user_id TEXT NOT NULL REFERENCES users(id), record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, record_id));
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY, record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id), body TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attendances (
  user_id TEXT NOT NULL REFERENCES users(id), show_id TEXT NOT NULL REFERENCES shows(id), PRIMARY KEY (user_id, show_id));
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), band_id TEXT NOT NULL REFERENCES bands(id),
  show_id TEXT REFERENCES shows(id) ON DELETE SET NULL, date TEXT NOT NULL, time TEXT, venue TEXT NOT NULL, title TEXT,
  photo TEXT, created_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS tickets_user ON tickets(user_id);
CREATE TABLE IF NOT EXISTS videos (
  name TEXT PRIMARY KEY, user_id TEXT NOT NULL, source TEXT NOT NULL, size INTEGER NOT NULL, upload_id TEXT,
  status TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reports (
  user_id TEXT NOT NULL REFERENCES users(id), target_id TEXT NOT NULL, PRIMARY KEY (user_id, target_id));
CREATE TABLE IF NOT EXISTS metrics (
  id INTEGER PRIMARY KEY, type TEXT NOT NULL, record_id TEXT, created_at TEXT NOT NULL);
`;

function open() {
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, "app.db"));
  db.exec("PRAGMA busy_timeout = 4000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // 나중에 생긴 칸: 공연 시간, 밴드 로고(주소)와 로고 바탕색, 티켓 사진 위치("x,y,확대")
  for (const [t, c] of [["shows", "time"], ["bands", "logo"], ["bands", "logo_bg"], ["tickets", "pos"]]) {
    const has = db.prepare(`SELECT 1 x FROM pragma_table_info('${t}') WHERE name = ?`).get(c);
    if (!has) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} TEXT`);
  }
  return db;
}
const g = globalThis as unknown as { __db?: DatabaseSync };
export const db = () => (g.__db ??= open());

// node:sqlite의 행은 프로토타입이 없는 객체라서, 화면으로 넘길 수 있게 일반 객체로 바꾼다.
export const all = <T>(sql: string, ...p: SQLInputValue[]) => db().prepare(sql).all(...p).map((r) => ({ ...r }) as T);
export const get = <T>(sql: string, ...p: SQLInputValue[]) => {
  const r = db().prepare(sql).get(...p);
  return r ? ({ ...r } as T) : undefined;
};
export const run = (sql: string, ...p: SQLInputValue[]) => db().prepare(sql).run(...p);

export function tx<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db().exec("COMMIT");
    return out;
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}
export const newId = () => randomBytes(8).toString("base64url").replace(/[-_]/g, "x");
export const now = () => new Date().toISOString();
