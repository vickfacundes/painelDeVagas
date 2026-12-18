import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

/**
 * Banco local (SQLite nativo do Node). Um arquivo só: data/vagas.db.
 * Sem usuários, sem login — o app é só seu e roda em 127.0.0.1.
 */

type DB = DatabaseSync;
const g = globalThis as unknown as { __vagasDb?: DB };

const MIGRATIONS: [string, string][] = [
  [
    "001_inicial",
    `
    CREATE TABLE jobs (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL CHECK (source IN ('linkedin','manual')),
      external_id TEXT,
      url TEXT NOT NULL DEFAULT '',
      url_key TEXT UNIQUE,
      title TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      work_model TEXT NOT NULL DEFAULT '' CHECK (work_model IN ('','remote','hybrid','onsite')),
      description TEXT NOT NULL DEFAULT '',
      salary TEXT NOT NULL DEFAULT '',
      posted_text TEXT NOT NULL DEFAULT '',
      applicant_info TEXT NOT NULL DEFAULT '',
      details_loaded INTEGER NOT NULL DEFAULT 0,
      meta TEXT NOT NULL DEFAULT '{}',
      found_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX jobs_found ON jobs(found_at);

    CREATE TABLE feedback (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
      verdict TEXT NOT NULL CHECK (verdict IN ('relevante','irrelevante','descartada')),
      reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE applications (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
      stage TEXT NOT NULL CHECK (stage IN ('preparando','enviada','primeiro_contato','entrevista','encerrada','proposta')),
      priority TEXT NOT NULL DEFAULT 'media' CHECK (priority IN ('alta','media','baixa')),
      applied_at TEXT,
      registered_manually INTEGER NOT NULL DEFAULT 0,
      next_action TEXT NOT NULL DEFAULT '',
      next_action_at TEXT,
      deadline_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE stage_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      from_stage TEXT,
      to_stage TEXT NOT NULL,
      at TEXT NOT NULL
    );

    CREATE TABLE materials (
      job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE,
      suggestions TEXT NOT NULL DEFAULT '[]',
      resume TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      origin TEXT NOT NULL DEFAULT 'modelo' CHECK (origin IN ('modelo','claude')),
      generated_at TEXT,
      edited_at TEXT
    );

    CREATE TABLE search_runs (
      id TEXT PRIMARY KEY,
      trigger TEXT NOT NULL CHECK (trigger IN ('manual','agendada')),
      status TEXT NOT NULL CHECK (status IN ('rodando','ok','parcial','erro')),
      queries INTEGER NOT NULL DEFAULT 0,
      queries_done INTEGER NOT NULL DEFAULT 0,
      found INTEGER NOT NULL DEFAULT 0,
      created INTEGER NOT NULL DEFAULT 0,
      duplicates INTEGER NOT NULL DEFAULT 0,
      skipped INTEGER NOT NULL DEFAULT 0,
      error TEXT NOT NULL DEFAULT '',
      started_at TEXT NOT NULL,
      finished_at TEXT
    );

    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `,
  ],
  [
    // a Gupy vira fonte de busca: o CHECK de jobs.source precisa aceitar 'gupy'.
    // SQLite não altera CHECK; a tabela é recriada (as chaves estrangeiras ficam desligadas durante as migrações).
    "002_fonte_gupy",
    `
    CREATE TABLE jobs_new (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL CHECK (source IN ('linkedin','gupy','manual')),
      external_id TEXT,
      url TEXT NOT NULL DEFAULT '',
      url_key TEXT UNIQUE,
      title TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      work_model TEXT NOT NULL DEFAULT '' CHECK (work_model IN ('','remote','hybrid','onsite')),
      description TEXT NOT NULL DEFAULT '',
      salary TEXT NOT NULL DEFAULT '',
      posted_text TEXT NOT NULL DEFAULT '',
      applicant_info TEXT NOT NULL DEFAULT '',
      details_loaded INTEGER NOT NULL DEFAULT 0,
      meta TEXT NOT NULL DEFAULT '{}',
      found_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO jobs_new SELECT id, source, external_id, url, url_key, title, level, company, location, work_model, description, salary,
      posted_text, applicant_info, details_loaded, meta, found_at, last_seen_at, updated_at FROM jobs;
    DROP TABLE jobs;
    ALTER TABLE jobs_new RENAME TO jobs;
    CREATE INDEX jobs_found ON jobs(found_at);
    `,
  ],
  [
    // a InHire vira fonte de busca (páginas públicas de carreira das empresas): o CHECK precisa aceitar 'inhire'.
    "003_fonte_inhire",
    `
    CREATE TABLE jobs_new (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL CHECK (source IN ('linkedin','gupy','inhire','manual')),
      external_id TEXT,
      url TEXT NOT NULL DEFAULT '',
      url_key TEXT UNIQUE,
      title TEXT NOT NULL,
      level TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      work_model TEXT NOT NULL DEFAULT '' CHECK (work_model IN ('','remote','hybrid','onsite')),
      description TEXT NOT NULL DEFAULT '',
      salary TEXT NOT NULL DEFAULT '',
      posted_text TEXT NOT NULL DEFAULT '',
      applicant_info TEXT NOT NULL DEFAULT '',
      details_loaded INTEGER NOT NULL DEFAULT 0,
      meta TEXT NOT NULL DEFAULT '{}',
      found_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO jobs_new SELECT id, source, external_id, url, url_key, title, level, company, location, work_model, description, salary,
      posted_text, applicant_info, details_loaded, meta, found_at, last_seen_at, updated_at FROM jobs;
    DROP TABLE jobs;
    ALTER TABLE jobs_new RENAME TO jobs;
    CREATE INDEX jobs_found ON jobs(found_at);
    `,
  ],
];

export function dbPath() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATABASE_PATH || "./data/vagas.db");
}

export function openDb(file = dbPath()): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const d = new DatabaseSync(file);
  // chaves estrangeiras desligadas durante as migrações: recriar "jobs" não pode apagar candidaturas em cascata
  d.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF; PRAGMA busy_timeout = 5000;");
  d.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const done = new Set((d.prepare("SELECT version FROM schema_migrations").all() as { version: string }[]).map((r) => r.version));
  for (const [version, sql] of MIGRATIONS) {
    if (done.has(version)) continue;
    d.exec("BEGIN");
    try {
      d.exec(sql);
      d.prepare("INSERT INTO schema_migrations VALUES (?, ?)").run(version, new Date().toISOString());
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  }
  const quebradas = d.prepare("PRAGMA foreign_key_check").all();
  if (quebradas.length) throw new Error(`Banco com ${quebradas.length} referência(s) quebrada(s) depois das migrações.`);
  d.exec("PRAGMA foreign_keys = ON");
  return d;
}

export function db(): DB {
  if (!g.__vagasDb) g.__vagasDb = openDb();
  return g.__vagasDb;
}

/** Testes: banco em memória. */
export function useMemoryDb() {
  g.__vagasDb = openDb(":memory:");
}

type Param = string | number | null;
// node:sqlite devolve objetos com protótipo nulo; o React só serializa objetos simples
export const all = <T,>(sql: string, ...p: Param[]) => db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
export const get = <T,>(sql: string, ...p: Param[]) => {
  const r = db().prepare(sql).get(...p);
  return r ? ({ ...r } as T) : undefined;
};
export const run = (sql: string, ...p: Param[]) => db().prepare(sql).run(...p);

export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

export const newId = () => randomUUID();
export const now = () => new Date().toISOString();

export function json<T>(v: string | null | undefined, fallback: T): T {
  if (!v) return fallback;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}
