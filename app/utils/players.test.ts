import type { TeamWinnie } from "./players";
import { describe, expect, it } from "vitest";
import { benchOf, chipsOn, placeOf, predictAssign, predictRemovePlayer, predictWonPlayers } from "./players";

// Who plays what, as the Workspace shows it before and after the server answers (#683, spec #481).

const CHRIS = { id: "chris", name: "Chris" };
const LARS = { id: "lars", name: "Lars" };
const STEFFI = { id: "steffi", name: "Steffi" };

/**
 * A Winnie with three Players and three Challenges, the last of them Won.
 * @param assignments which Player is on which Challenge
 * @returns its team, its Challenges and who plays what
 */
function winnie(assignments: TeamWinnie["assignments"] = []): TeamWinnie {
  return {
    players: [
      CHRIS,
      LARS,
      STEFFI,
    ],
    challenges: [
      { id: "elden", status: "active" },
      { id: "celeste", status: "todo" },
      { id: "hades", status: "won" },
    ],
    assignments,
  };
}

describe("chipsOn", () => {
  it("lists a Challenge's Players in the order they were put on", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "steffi" },
      { challengeId: "celeste", playerId: "lars" },
      { challengeId: "elden", playerId: "chris" },
    ]);

    expect(chipsOn(shown, "elden")).toEqual([
      STEFFI,
      CHRIS,
    ]);
    expect(chipsOn(shown, "celeste")).toEqual([
      LARS,
    ]);
  });

  it("shows no chips on a Won Challenge, whatever the Workspace still holds", () => {
    expect(chipsOn(winnie([
      { challengeId: "hades", playerId: "lars" },
    ]), "hades")).toEqual([]);
  });
});

describe("benchOf and placeOf", () => {
  it("seats the Players who are on no Open Challenge, in the team's order", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "hades", playerId: "steffi" },
    ]);

    expect(benchOf(shown)).toEqual([
      LARS,
      STEFFI,
    ]);
    expect(placeOf(shown, "chris")).toBe("elden");
    expect(placeOf(shown, "steffi")).toBeNull();
    expect(placeOf(shown, "lars")).toBeNull();
  });
});

describe("predictAssign", () => {
  it("puts a Player from the Bench last on a Challenge", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "lars", "elden");

    expect(chipsOn(shown, "elden")).toEqual([
      CHRIS,
      LARS,
    ]);
  });

  it("moves a Player: they leave the Challenge they were on", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "chris", "celeste");

    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "chris" },
    ]);
  });

  it("sends a Player back to the Bench", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "chris", "bench");

    expect(benchOf(shown)).toEqual([
      CHRIS,
      LARS,
      STEFFI,
    ]);
  });

  it("changes nothing for a Player put where they stand, so their chip keeps its place", () => {
    const before = [
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "elden", playerId: "lars" },
    ];
    const shown = winnie(before);

    predictAssign(shown, "chris", "elden");

    expect(shown.assignments).toBe(before);
  });

  it("replaces the list instead of changing it, so a refused write can put the old one back", () => {
    const before: TeamWinnie["assignments"] = [];
    const shown = winnie(before);

    predictAssign(shown, "lars", "elden");

    expect(before).toEqual([]);
    expect(shown.assignments).not.toBe(before);
  });
});

describe("predictRemovePlayer and predictWonPlayers", () => {
  it("a removed Player leaves the Challenge they were on", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "elden", playerId: "lars" },
    ]);

    predictRemovePlayer(shown, "chris");

    expect(shown.assignments).toEqual([
      { challengeId: "elden", playerId: "lars" },
    ]);
  });

  it("a Won Challenge's Players go back to the Bench and nobody else moves", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "lars" },
    ]);

    predictWonPlayers(shown, "elden");

    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "lars" },
    ]);
  });
});
