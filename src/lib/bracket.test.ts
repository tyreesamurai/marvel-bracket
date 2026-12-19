import { describe, expect, test } from "bun:test";
import {
  bracketSize,
  buildRounds,
  buildSeeds,
  champion,
  type Picks,
  pickKey,
  prunePicks,
  seedOrder,
} from "./bracket";

describe("bracketSize", () => {
  test("rounds up to a power of two", () => {
    expect(bracketSize(2)).toBe(2);
    expect(bracketSize(3)).toBe(4);
    expect(bracketSize(10)).toBe(16);
    expect(bracketSize(39)).toBe(64);
  });
});

describe("seedOrder", () => {
  test("standard layout", () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe("buildRounds", () => {
  test("top seeds get byes and auto-advance", () => {
    // 3 entrants (ids 10, 20, 30) → size 4, seed 1 gets the bye
    const rounds = buildRounds([10, 20, 30], new Map());
    expect(rounds).toHaveLength(2);
    expect(rounds[0][0].isBye).toBe(true);
    expect(rounds[0][0].winner?.titleId).toBe(10);
    expect(rounds[1][0].a?.titleId).toBe(10);
    expect(rounds[1][0].b).toBeNull(); // 2 vs 3 undecided
  });

  test("picks advance winners to a champion", () => {
    const seeds = [1, 2, 3, 4];
    const picks: Picks = new Map([
      [pickKey(0, 0), 4], // upset: 4 beats 1
      [pickKey(0, 1), 2],
      [pickKey(1, 0), 4],
    ]);
    const rounds = buildRounds(seeds, picks);
    expect(champion(rounds)?.titleId).toBe(4);
  });

  test("picks for titles not in the match are ignored", () => {
    const rounds = buildRounds([1, 2, 3, 4], new Map([[pickKey(0, 0), 2]]));
    expect(rounds[0][0].winner).toBeNull();
  });
});

describe("prunePicks", () => {
  test("changing an early pick drops dependent later picks", () => {
    const seeds = [1, 2, 3, 4];
    const picks: Picks = new Map([
      [pickKey(0, 0), 1],
      [pickKey(0, 1), 2],
      [pickKey(1, 0), 1],
    ]);
    picks.set(pickKey(0, 0), 4); // change mind: 4 beats 1
    const pruned = prunePicks(seeds, picks);
    expect(pruned.get(pickKey(0, 0))).toBe(4);
    expect(pruned.has(pickKey(1, 0))).toBe(false);
  });
});

describe("buildSeeds", () => {
  test("top ten first, then the rest in given order", () => {
    expect(buildSeeds([5, 3], [1, 2, 3, 4, 5])).toEqual([5, 3, 1, 2, 4]);
  });
  test("ignores top-ten ids that aren't entrants", () => {
    expect(buildSeeds([9, 3], [1, 3])).toEqual([3, 1]);
  });
});
