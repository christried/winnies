import type { AdminWinCondition } from "../../shared/utils/admin-catalog";
import { describe, expect, it } from "vitest";
import { catalogMergeAddress, mergeableWinCondition, winConditionChoices } from "./admin-catalog-merge";

/**
 * A Win Condition as the Game's page has it, with only what a merge's choice reads.
 * @param id what the choice picks it by
 * @param name its name, empty for "No Win Condition"
 * @returns the Win Condition, played once by one Owner, with nothing counted
 */
function row(id: string, name: string): AdminWinCondition {
  return {
    id,
    name,
    nameFixed: false,
    review: "unreviewed",
    ownerCount: 1,
    challengeCount: 1,
    countedTimeCount: 0,
    medianSeconds: null,
    adminExpectedSeconds: null,
    expectedSeconds: null,
  };
}

describe("catalogMergeAddress", () => {
  it("is the merge of the Game or of the Win Condition", () => {
    expect(catalogMergeAddress({ kind: "game", id: "g1", name: "CS2" })).toBe("/api/admin/catalog/games/g1/merge");
    expect(catalogMergeAddress({ kind: "win-condition", id: "w1", name: "No hit" })).toBe("/api/admin/catalog/win-conditions/w1/merge");
  });
});

describe("winConditionChoices", () => {
  const ROWS = [
    row("hitless", "Hitless"),
    row("none", ""),
    row("no-hit", "No hit"),
    row("all-bosses", "All bosses"),
    row("bosses-hitless", "Bosses, hitless"),
  ];

  it("offers the Game's other Win Conditions with a name, in the page's order", () => {
    expect(winConditionChoices(ROWS, "no-hit", "")).toEqual([
      { id: "hitless", name: "Hitless" },
      { id: "all-bosses", name: "All bosses" },
      { id: "bosses-hitless", name: "Bosses, hitless" },
    ]);
  });

  it("keeps those a word of whose name starts with each typed word, as the suggestions match", () => {
    expect(winConditionChoices(ROWS, "no-hit", "HIT")).toEqual([
      { id: "hitless", name: "Hitless" },
      { id: "bosses-hitless", name: "Bosses, hitless" },
    ]);
    expect(winConditionChoices(ROWS, "no-hit", "hitless bos")).toEqual([
      { id: "bosses-hitless", name: "Bosses, hitless" },
    ]);
    expect(winConditionChoices(ROWS, "hitless", "less")).toEqual([]);
  });

  it("offers at most eight", () => {
    const many = Array.from({ length: 12 }, (_, index) => row(`w${index}`, `Route ${index}`));
    expect(winConditionChoices(many, "w0", "route").map(({ id }) => id)).toEqual([
      "w1",
      "w2",
      "w3",
      "w4",
      "w5",
      "w6",
      "w7",
      "w8",
    ]);
  });
});

describe("mergeableWinCondition", () => {
  it("is one with a name, in a Game with another that has one", () => {
    expect(mergeableWinCondition([
      row("a", "Hitless"),
      row("b", "No hit"),
    ], row("a", "Hitless"))).toBe(true);
    expect(mergeableWinCondition([
      row("a", "Hitless"),
      row("none", ""),
    ], row("a", "Hitless"))).toBe(false);
    expect(mergeableWinCondition([
      row("a", "Hitless"),
      row("none", ""),
    ], row("none", ""))).toBe(false);
  });
});
