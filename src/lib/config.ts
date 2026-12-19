import "server-only";

// All runtime config comes from env vars, so a Kubernetes ConfigMap/Secret can
// set them. Only read these at request time (never NEXT_PUBLIC_*), or the value
// gets baked in at build.

export function databasePath(): string {
  return process.env.DATABASE_PATH ?? "./data/mcu.db";
}

export type ProfileSeed = { slug: string; name: string };

// PROFILES="Tyree,Nikki,Daphne" → slugs tyree, nikki, daphne
export function profileSeeds(): ProfileSeed[] {
  const raw = process.env.PROFILES ?? "Tyree,Nikki,Daphne";
  return raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name, slug: slugify(name) }))
    .filter((p) => p.slug.length > 0);
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
