"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { buildRounds, buildSeeds, pickKey, prunePicks } from "@/lib/bracket";
import {
  createBracket,
  deleteBracket,
  getBracket,
  getProfile,
  listTitles,
  replacePicks,
  setTopTen,
  setWatched,
  titleExists,
  topTenIds,
  watchedIds,
} from "@/lib/queries";

// Server Actions are public HTTP endpoints: validate everything, trust nothing
// from the client. (No auth yet, so anyone who can reach the app can edit any
// profile. Keep it on your LAN/VPN until auth exists.)

const slug = z
  .string()
  .max(64)
  .regex(/^[a-z0-9-]+$/);
const id = z.coerce.number().int().positive();
const index = z.coerce.number().int().min(0).max(63);

function parse<T extends z.ZodRawShape>(shape: T, formData: FormData) {
  return z.object(shape).parse(Object.fromEntries(formData));
}

function requireProfile(profileSlug: string) {
  const profile = getProfile(profileSlug);
  if (!profile) throw new Error("Unknown profile");
  return profile;
}

// --- Watchlist ---

export async function toggleWatched(formData: FormData) {
  const input = parse(
    { profile: slug, titleId: id, watched: z.enum(["0", "1"]) },
    formData,
  );
  const profile = requireProfile(input.profile);
  if (!titleExists(input.titleId)) throw new Error("Unknown title");

  setWatched(profile.id, input.titleId, input.watched === "1");
  refresh();
}

// --- Top 10 ---

export async function addToTopTen(formData: FormData) {
  const input = parse({ profile: slug, titleId: id }, formData);
  const profile = requireProfile(input.profile);
  const current = topTenIds(profile.id);

  if (current.length >= 10) throw new Error("Top 10 is full");
  if (current.includes(input.titleId)) throw new Error("Already in Top 10");
  if (!watchedIds(profile.id).has(input.titleId))
    throw new Error("Watch it first");

  setTopTen(profile.id, [...current, input.titleId]);
  refresh();
}

export async function moveInTopTen(formData: FormData) {
  const input = parse(
    { profile: slug, titleId: id, direction: z.enum(["up", "down"]) },
    formData,
  );
  const profile = requireProfile(input.profile);
  const list = topTenIds(profile.id);

  const from = list.indexOf(input.titleId);
  const to = input.direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= list.length) return;

  [list[from], list[to]] = [list[to], list[from]];
  setTopTen(profile.id, list);
  refresh();
}

export async function removeFromTopTen(formData: FormData) {
  const input = parse({ profile: slug, titleId: id }, formData);
  const profile = requireProfile(input.profile);

  setTopTen(
    profile.id,
    topTenIds(profile.id).filter((t) => t !== input.titleId),
  );
  refresh();
}

// --- Bracket ---

// Entrants = every title this profile has watched. Top 10 are seeds 1-10,
// everything else is seeded by release order.
export async function startBracket(formData: FormData) {
  const input = parse({ profile: slug }, formData);
  const profile = requireProfile(input.profile);

  const watched = watchedIds(profile.id);
  const entrants = listTitles("release")
    .filter((t) => watched.has(t.id))
    .map((t) => t.id);
  if (entrants.length < 2) throw new Error("Watch at least 2 titles first");

  createBracket(profile.id, buildSeeds(topTenIds(profile.id), entrants));
  refresh();
}

export async function resetBracket(formData: FormData) {
  const input = parse({ profile: slug }, formData);
  const profile = requireProfile(input.profile);
  deleteBracket(profile.id);
  refresh();
}

export async function pickWinner(formData: FormData) {
  const input = parse(
    { profile: slug, round: index, slot: index, titleId: id },
    formData,
  );
  const profile = requireProfile(input.profile);
  const bracket = getBracket(profile.id);
  if (!bracket) throw new Error("No bracket");

  // The pick must be one of the two titles actually in that match right now.
  const match = buildRounds(bracket.seeds, bracket.picks)[input.round]?.[
    input.slot
  ];
  if (!match || match.isBye) throw new Error("Invalid match");
  if (
    match.a?.titleId !== input.titleId &&
    match.b?.titleId !== input.titleId
  ) {
    throw new Error("Title is not in this match");
  }

  const picks = new Map(bracket.picks);
  picks.set(pickKey(input.round, input.slot), input.titleId);
  replacePicks(bracket.id, prunePicks(bracket.seeds, picks));
  refresh();
}
