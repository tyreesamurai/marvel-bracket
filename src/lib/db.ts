import "server-only";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { TITLES } from "@/data/titles";
import { databasePath, profileSeeds } from "./config";

// Node's built-in SQLite (no native npm module to compile for Docker).
// It's synchronous, so callers in Server Components must `await io()` first
// (see node_modules/next/dist/docs/app/api-reference/functions/io.md).

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profiles (
  id   INTEGER PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS titles (
  id            INTEGER PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('film', 'series')),
  phase         INTEGER NOT NULL,
  release_date  TEXT NOT NULL,
  chrono_order  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS watch_progress (
  profile_id  INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_id    INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  watched_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (profile_id, title_id)
);

CREATE TABLE IF NOT EXISTS top_ten (
  profile_id  INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title_id    INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  rank        INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 10),
  PRIMARY KEY (profile_id, rank),
  UNIQUE (profile_id, title_id)
);

-- seeds: JSON array of title ids in seed order, snapshotted at creation so
-- later Top 10 edits don't corrupt existing picks.
CREATE TABLE IF NOT EXISTS brackets (
  id          INTEGER PRIMARY KEY,
  profile_id  INTEGER NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  seeds       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bracket_picks (
  bracket_id       INTEGER NOT NULL REFERENCES brackets(id) ON DELETE CASCADE,
  round            INTEGER NOT NULL,
  slot             INTEGER NOT NULL,
  winner_title_id  INTEGER NOT NULL REFERENCES titles(id),
  PRIMARY KEY (bracket_id, round, slot)
);
`;

function open(): DatabaseSync {
  const path = databasePath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  seed(db);
  return db;
}

function seed(db: DatabaseSync) {
  const upsertTitle = db.prepare(`
    INSERT INTO titles (slug, name, type, phase, release_date, chrono_order)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name, type = excluded.type, phase = excluded.phase,
      release_date = excluded.release_date, chrono_order = excluded.chrono_order
  `);
  const upsertProfile = db.prepare(`
    INSERT INTO profiles (slug, name) VALUES (?, ?)
    ON CONFLICT(slug) DO UPDATE SET name = excluded.name
  `);

  transaction(db, () => {
    for (const t of TITLES) {
      upsertTitle.run(
        t.slug,
        t.name,
        t.type,
        t.phase,
        t.releaseDate,
        t.chronoOrder,
      );
    }
    for (const p of profileSeeds()) {
      upsertProfile.run(p.slug, p.name);
    }
  });
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// Reuse one connection across dev hot reloads.
const globalForDb = globalThis as unknown as { __mcuDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (!globalForDb.__mcuDb) {
    globalForDb.__mcuDb = open();
  }
  return globalForDb.__mcuDb;
}
