import "server-only";
import { type Picks, pickKey } from "./bracket";
import { getDb, transaction } from "./db";

// All SQL uses `?` placeholders: values are never concatenated into queries.

export type Profile = { id: number; slug: string; name: string };
export type Title = {
  id: number;
  slug: string;
  name: string;
  type: "film" | "series";
  phase: number;
  releaseDate: string;
  chronoOrder: number;
};
export type Order = "release" | "chrono";

export function listProfiles(): Profile[] {
  return getDb()
    .prepare("SELECT id, slug, name FROM profiles ORDER BY id")
    .all() as Profile[];
}

export function getProfile(slug: string): Profile | undefined {
  return getDb()
    .prepare("SELECT id, slug, name FROM profiles WHERE slug = ?")
    .get(slug) as Profile | undefined;
}

export function listTitles(order: Order = "release"): Title[] {
  const orderBy = order === "chrono" ? "chrono_order" : "release_date";
  return getDb()
    .prepare(
      `SELECT id, slug, name, type, phase, release_date AS releaseDate, chrono_order AS chronoOrder
       FROM titles ORDER BY ${orderBy}`,
    )
    .all() as Title[];
}

export function titleExists(titleId: number): boolean {
  return (
    getDb().prepare("SELECT 1 FROM titles WHERE id = ?").get(titleId) !==
    undefined
  );
}

// --- Watch progress ---

export function watchedIds(profileId: number): Set<number> {
  const rows = getDb()
    .prepare("SELECT title_id AS id FROM watch_progress WHERE profile_id = ?")
    .all(profileId) as { id: number }[];
  return new Set(rows.map((r) => r.id));
}

export function setWatched(
  profileId: number,
  titleId: number,
  watched: boolean,
) {
  const db = getDb();
  if (watched) {
    db.prepare(
      "INSERT OR IGNORE INTO watch_progress (profile_id, title_id) VALUES (?, ?)",
    ).run(profileId, titleId);
  } else {
    transaction(db, () => {
      db.prepare(
        "DELETE FROM watch_progress WHERE profile_id = ? AND title_id = ?",
      ).run(profileId, titleId);
      // Can't rank what you haven't watched.
      const remaining = topTenIds(profileId).filter((id) => id !== titleId);
      writeTopTen(profileId, remaining);
    });
  }
}

// --- Top 10 ---

export function topTenIds(profileId: number): number[] {
  const rows = getDb()
    .prepare(
      "SELECT title_id AS id FROM top_ten WHERE profile_id = ? ORDER BY rank",
    )
    .all(profileId) as { id: number }[];
  return rows.map((r) => r.id);
}

// Replaces the whole list; caller validates length/uniqueness.
export function setTopTen(profileId: number, titleIds: number[]) {
  transaction(getDb(), () => writeTopTen(profileId, titleIds));
}

function writeTopTen(profileId: number, titleIds: number[]) {
  const db = getDb();
  db.prepare("DELETE FROM top_ten WHERE profile_id = ?").run(profileId);
  const insert = db.prepare(
    "INSERT INTO top_ten (profile_id, title_id, rank) VALUES (?, ?, ?)",
  );
  titleIds.forEach((id, i) => {
    insert.run(profileId, id, i + 1);
  });
}

// --- Bracket ---

export type BracketRow = { id: number; seeds: number[]; picks: Picks };

export function getBracket(profileId: number): BracketRow | undefined {
  const db = getDb();
  const row = db
    .prepare("SELECT id, seeds FROM brackets WHERE profile_id = ?")
    .get(profileId) as { id: number; seeds: string } | undefined;
  if (!row) return undefined;

  const pickRows = db
    .prepare(
      "SELECT round, slot, winner_title_id AS winner FROM bracket_picks WHERE bracket_id = ?",
    )
    .all(row.id) as { round: number; slot: number; winner: number }[];

  return {
    id: row.id,
    seeds: JSON.parse(row.seeds) as number[],
    picks: new Map(pickRows.map((p) => [pickKey(p.round, p.slot), p.winner])),
  };
}

// One bracket per profile: creating a new one replaces the old one.
export function createBracket(profileId: number, seeds: number[]) {
  const db = getDb();
  transaction(db, () => {
    db.prepare("DELETE FROM brackets WHERE profile_id = ?").run(profileId);
    db.prepare("INSERT INTO brackets (profile_id, seeds) VALUES (?, ?)").run(
      profileId,
      JSON.stringify(seeds),
    );
  });
}

export function deleteBracket(profileId: number) {
  getDb().prepare("DELETE FROM brackets WHERE profile_id = ?").run(profileId);
}

export function replacePicks(bracketId: number, picks: Picks) {
  const db = getDb();
  transaction(db, () => {
    db.prepare("DELETE FROM bracket_picks WHERE bracket_id = ?").run(bracketId);
    const insert = db.prepare(
      "INSERT INTO bracket_picks (bracket_id, round, slot, winner_title_id) VALUES (?, ?, ?, ?)",
    );
    for (const [key, winner] of picks) {
      const [round, slot] = key.split(":").map(Number);
      insert.run(bracketId, round, slot, winner);
    }
  });
}

export function ping() {
  getDb().prepare("SELECT 1").get();
}
