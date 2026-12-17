import type { BackWinner, WinnersBackTeam } from "./winners-back";
import { describe, expect, it } from "vitest";
import { winnersBack } from "./winners-back";

// Un-winning a Challenge puts its Winners back on it as Players, where the Winnie's rules let them (spec #849 stories
// 13–16, #856): the rule the server applies before it forgets the Winners, and the Workspace's prediction of an un-win.

const KITTY = { id: "kitty", name: "Kitty" };
const MO = { id: "mo", name: "Mo" };
const LU = { id: "lu", name: "Lu" };

/** A Player as the rule reads the team. */
type TeamPlayer = typeof KITTY;

/**
 * A team of three, Kitty, Mo and Lu, on a Winnie whose Challenge Hades is un-won, all on the Bench under the
 * one-Challenge rule unless told otherwise.
 * @param standing where they stand, the team and the setting
 * @returns the team as the rule reads it
 */
function team(standing: Partial<WinnersBackTeam<TeamPlayer>> = {}): WinnersBackTeam<TeamPlayer> {
  return {
    severalAtOnce: false,
    players: [KITTY, MO, LU],
    assignments: [],
    all: [],
    ...standing,
  };
}

/**
 * Hades' Winners: single Players, in the record's order, by the names they had at the Won.
 * @param winners each one's Player (null for a removed one) and name
 * @returns them as the rule reads them
 */
function won(...winners: [string | null, string][]): BackWinner[] {
  return winners.map(([playerId, name]) => ({ playerId, name, all: false }));
}

/**
 * Hades' Winners when it was Won with All: every Player of the team then.
 * @param winners each one's Player (null for a removed one) and name
 * @returns them as the rule reads them
 */
function wonByAll(...winners: [string | null, string][]): BackWinner[] {
  return winners.map(([playerId, name]) => ({ playerId, name, all: true }));
}

describe("winnersBack with several at once", () => {
  it("puts every Winner back as their Player, in the record's order, also one who plays another Challenge now", () => {
    expect(winnersBack("hades", won(["mo", "Mo"], ["kitty", "Kitty"]), team({
      severalAtOnce: true,
      assignments: [
        { challengeId: "celeste", playerId: "kitty" },
      ],
      all: ["elden"],
    }))).toEqual({
      players: [MO, KITTY],
      all: false,
    });
  });

  it("leaves a removed Player out, and puts a renamed one back under the current name", () => {
    const renamed = { id: "kitty", name: "Big Kitty" };

    // The server's record keeps no Player for a removed one; the Workspace's may still name one the team has lost
    expect(winnersBack("hades", won([null, "Lu"], ["kitty", "Kitty"], ["bear", "Big Bear"]), team({
      severalAtOnce: true,
      players: [renamed, MO],
    }))).toEqual({
      players: [renamed],
      all: false,
    });
  });
});

describe("winnersBack under the one-Challenge rule", () => {
  it("puts back the Winners who stand on the Bench; one on another Challenge now stays there", () => {
    expect(winnersBack("hades", won(["mo", "Mo"], ["kitty", "Kitty"], ["lu", "Lu"]), team({
      assignments: [
        { challengeId: "celeste", playerId: "kitty" },
      ],
    }))).toEqual({
      players: [MO, LU],
      all: false,
    });
  });

  it("puts nobody back while All on another Challenge has the whole team", () => {
    expect(winnersBack("hades", won(["mo", "Mo"]), team({
      all: ["elden"],
    }))).toEqual({ players: [], all: false });
  });
});

describe("winnersBack of a Winning All", () => {
  const WON_BY_ALL = wonByAll(["kitty", "Kitty"], ["mo", "Mo"], ["lu", "Lu"]);

  it("puts All back with several at once, wherever the team stands, and no single Player", () => {
    expect(winnersBack("hades", WON_BY_ALL, team({
      severalAtOnce: true,
      assignments: [
        { challengeId: "celeste", playerId: "kitty" },
      ],
      all: ["elden"],
    }))).toEqual({ players: [], all: true });
  });

  it("puts All back under the one-Challenge rule while the whole team stands on the Bench", () => {
    expect(winnersBack("hades", WON_BY_ALL, team())).toEqual({ players: [], all: true });
  });

  it("leaves All off under the one-Challenge rule while a Player stands on an Open Challenge, or another has All", () => {
    expect(winnersBack("hades", WON_BY_ALL, team({
      assignments: [
        { challengeId: "celeste", playerId: "lu" },
      ],
    }))).toEqual({ players: [], all: false });
    expect(winnersBack("hades", WON_BY_ALL, team({
      all: ["elden"],
    }))).toEqual({ players: [], all: false });
  });

  it("puts All back on a team that changed since, and never on a Winnie without Players", () => {
    const BEAR = { id: "bear", name: "Big Bear" };

    expect(winnersBack("hades", wonByAll([null, "Kitty"], ["mo", "Mo"]), team({
      players: [MO, BEAR],
    }))).toEqual({ players: [], all: true });
    expect(winnersBack("hades", wonByAll([null, "Kitty"]), team({
      severalAtOnce: true,
      players: [],
    }))).toEqual({ players: [], all: false });
  });
});
