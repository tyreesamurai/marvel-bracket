// Pure single-elimination bracket logic. No DB, no React: easy to unit test.
//
// - `seeds` is an array of title ids in seed order (index 0 = seed 1).
// - Bracket size rounds up to the next power of two; missing seeds are byes,
//   which always land against the top seeds.
// - Picks are keyed by "round:slot". A pick only counts if that title is
//   actually in the match, so changing an early pick naturally invalidates
//   later ones (and `prunePicks` removes them).

export type Entrant = { titleId: number; seed: number };

export type Match = {
  round: number;
  slot: number;
  a: Entrant | null;
  b: Entrant | null;
  winner: Entrant | null;
  isBye: boolean;
};

export type Picks = Map<string, number>;

export const pickKey = (round: number, slot: number) => `${round}:${slot}`;

export function bracketSize(entrants: number): number {
  let size = 2;
  while (size < entrants) size *= 2;
  return size;
}

// Standard seeding layout: [1,2] → [1,4,2,3] → [1,8,4,5,2,7,3,6] ...
// Each adjacent pair is a first-round match; 1 and 2 can only meet in the final.
export function seedOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const n = order.length * 2;
    order = order.flatMap((s) => [s, n + 1 - s]);
  }
  return order;
}

export function buildRounds(seeds: number[], picks: Picks): Match[][] {
  if (seeds.length < 2) return [];

  const size = bracketSize(seeds.length);
  const order = seedOrder(size);
  const entrant = (seed: number): Entrant | null =>
    seed <= seeds.length ? { titleId: seeds[seed - 1], seed } : null;

  const decide = (
    round: number,
    slot: number,
    a: Entrant | null,
    b: Entrant | null,
  ) => {
    const pick = picks.get(pickKey(round, slot));
    if (a && pick === a.titleId) return a;
    if (b && pick === b.titleId) return b;
    return null;
  };

  const rounds: Match[][] = [];

  const first: Match[] = [];
  for (let slot = 0; slot < size / 2; slot++) {
    const a = entrant(order[slot * 2]);
    const b = entrant(order[slot * 2 + 1]);
    const isBye = !a || !b;
    const winner = isBye ? (a ?? b) : decide(0, slot, a, b);
    first.push({ round: 0, slot, a, b, winner, isBye });
  }
  rounds.push(first);

  for (let round = 1; rounds[round - 1].length > 1; round++) {
    const prev = rounds[round - 1];
    const matches: Match[] = [];
    for (let slot = 0; slot < prev.length / 2; slot++) {
      const a = prev[slot * 2].winner;
      const b = prev[slot * 2 + 1].winner;
      const winner = a && b ? decide(round, slot, a, b) : null;
      matches.push({ round, slot, a, b, winner, isBye: false });
    }
    rounds.push(matches);
  }

  return rounds;
}

export function champion(rounds: Match[][]): Entrant | null {
  return rounds.at(-1)?.[0]?.winner ?? null;
}

// Returns only picks that still apply to the current bracket state.
export function prunePicks(seeds: number[], picks: Picks): Picks {
  const valid: Picks = new Map();
  for (const round of buildRounds(seeds, picks)) {
    for (const m of round) {
      if (!m.isBye && m.winner)
        valid.set(pickKey(m.round, m.slot), m.winner.titleId);
    }
  }
  return valid;
}

// Seeds 1..N from the Top 10 (in rank order), then the rest of the
// entrants in the order given (release order by default).
export function buildSeeds(topTen: number[], entrants: number[]): number[] {
  const inTop = new Set(topTen);
  return [
    ...topTen.filter((id) => entrants.includes(id)),
    ...entrants.filter((id) => !inTop.has(id)),
  ];
}

export function roundName(round: number, totalRounds: number): string {
  const fromEnd = totalRounds - round;
  if (fromEnd === 1) return "Final";
  if (fromEnd === 2) return "Semifinals";
  if (fromEnd === 3) return "Quarterfinals";
  return `Round ${round + 1}`;
}
