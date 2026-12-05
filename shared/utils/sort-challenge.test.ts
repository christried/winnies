import type { SortableChallenge } from "./sort-challenge";
import { describe, expect, it } from "vitest";
import { groupOf, sortChallenges } from "./sort-challenge";

// A challenge carrying an id to identify its position after the test case ran
interface TestChallenge extends SortableChallenge {
  id: string;
}

// Turns the sorted result into a list of ids
function mapToIds(challenges: TestChallenge[]): string[] {
  return challenges.map(challenge => challenge.id);
}

describe("sortChallenges", () => {
  it("puts pinned first, then open, then won", () => {
    const challenges: TestChallenge[] = [
      {
        id: "won",
        pinned: false,
        status: "won",
        position: 0,
      },
      {
        id: "open",
        pinned: false,
        status: "todo",
        position: 0,
      },
      {
        id: "pinned",
        pinned: true,
        status: "todo",
        position: 0,
      },
    ];

    expect(mapToIds(sortChallenges(challenges))).toEqual(["pinned", "open", "won"]);
  });

  it("orders by position inside a block", () => {
    const challenges: TestChallenge[] = [
      {
        id: "third",
        pinned: false,
        status: "todo",
        position: 3,
      },
      {
        id: "first",
        pinned: false,
        status: "todo",
        position: 1,
      },
      {
        id: "second",
        pinned: false,
        status: "todo",
        position: 2,
      },
    ];

    expect(mapToIds(sortChallenges(challenges))).toEqual(["first", "second", "third"]);
  });

  it("treats an active challenge as open rather than won", () => {
    const challenges: TestChallenge[] = [
      {
        id: "won",
        pinned: false,
        status: "won",
        position: 0,
      },
      {
        id: "active",
        pinned: false,
        status: "active",
        position: 1,
      },
    ];

    expect(mapToIds(sortChallenges(challenges))).toEqual(["active", "won"]);
  });

  it("sorts a won pinned challenge into the won group, by position, and leaves it pinned", () => {
    const challenges: TestChallenge[] = [
      {
        id: "won",
        pinned: false,
        status: "won",
        position: 2,
      },
      {
        id: "pinned-won",
        pinned: true,
        status: "won",
        position: 1,
      },
      {
        id: "pinned-open",
        pinned: true,
        status: "todo",
        position: 3,
      },
      {
        id: "open",
        pinned: false,
        status: "todo",
        position: 0,
      },
    ];

    const sorted = sortChallenges(challenges);

    expect(mapToIds(sorted)).toEqual([
      "pinned-open",
      "open",
      "pinned-won",
      "won",
    ]);
    expect(sorted.find(challenge => challenge.id === "pinned-won")?.pinned).toBe(true);
  });

  it("puts a challenge back into its old place in the pinned group when it is un-won", () => {
    const pinnedFirst: TestChallenge = {
      id: "a",
      pinned: true,
      status: "todo",
      position: 0,
    };
    const pinnedSecond: TestChallenge = {
      id: "b",
      pinned: true,
      status: "won",
      position: 1,
    };
    const pinnedThird: TestChallenge = {
      id: "c",
      pinned: true,
      status: "todo",
      position: 2,
    };

    expect(mapToIds(sortChallenges([pinnedFirst, pinnedSecond, pinnedThird]))).toEqual(["a", "c", "b"]);
    expect(mapToIds(sortChallenges([
      pinnedFirst,
      { ...pinnedSecond, status: "todo" },
      pinnedThird,
    ]))).toEqual(["a", "b", "c"]);
  });

  it("handles an empty list without throwing", () => {
    expect(sortChallenges([])).toEqual([]);
  });

  it("does not modify the array it was given", () => {
    const challenges: TestChallenge[] = [
      {
        id: "won",
        pinned: false,
        status: "won",
        position: 0,
      },
      {
        id: "open",
        pinned: false,
        status: "todo",
        position: 0,
      },
    ];

    sortChallenges(challenges);

    expect(mapToIds(challenges)).toEqual(["won", "open"]);
  });

  it("returns the challenges it was given, fields and all", () => {
    const challenges = [
      {
        id: "a",
        game: "Counter-Strike 2",
        pinned: false,
        status: "todo",
        position: 0,
      },
    ] satisfies (TestChallenge & { game: string })[];

    const [firstChallenge] = sortChallenges(challenges);

    expect(firstChallenge).toMatchObject({ id: "a", game: "Counter-Strike 2" });
  });

  it("sorts by the Group the caller places a Challenge in: a Won row held among the Open ones keeps its place", () => {
    const challenges = [
      {
        id: "a",
        pinned: false,
        status: "won",
        position: 0,
      },
      {
        id: "b",
        pinned: false,
        status: "todo",
        position: 1,
      },
      {
        id: "c",
        pinned: false,
        status: "won",
        position: 2,
      },
    ] satisfies TestChallenge[];

    const sorted = sortChallenges(challenges, challenge => challenge.id === "a"
      ? "open"
      : groupOf(challenge));

    expect(mapToIds(sorted)).toEqual(["a", "b", "c"]);
    expect(mapToIds(sortChallenges(challenges))).toEqual(["b", "a", "c"]);
  });
});
