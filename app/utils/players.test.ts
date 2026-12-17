import type { TeamWinnie, Winner, WinnersWinnie } from "./players";
import { describe, expect, it } from "vitest";
import { allOn, benchOf, chipsOn, placesOf, predictAssign, predictRemovePlayer, predictResetPlayers, predictUnwonPlayers, predictWonPlayers, winnersOn } from "./players";

// Who plays what, as the Workspace shows it before and after the server answers (#683, #684, spec #481).

const CHRIS = {
  id: "chris",
  name: "Chris",
  initials: "C",
  colour: 0,
};
const LARS = {
  id: "lars",
  name: "Lars",
  initials: "L",
  colour: 1,
};
const STEFFI = {
  id: "steffi",
  name: "Steffi",
  initials: "S",
  colour: 2,
};

/**
 * A Winnie with three Players and three Challenges, the last of them Won.
 * @param assignments which Player is on which Challenge
 * @param fields what differs: "several at once", or the Challenges with All
 * @param fields.severalAtOnce whether a Player can be on several Challenges at once
 * @param fields.all the Challenges marked All
 * @returns its team, its Challenges and who plays what
 */
function winnie(assignments: TeamWinnie["assignments"] = [], { severalAtOnce = false, all = [] }: { severalAtOnce?: boolean; all?: string[] } = {}): WinnersWinnie {
  return {
    severalAtOnce,
    players: [
      CHRIS,
      LARS,
      STEFFI,
    ],
    challenges: [
      {
        id: "elden",
        status: "active",
        allPlayers: all.includes("elden"),
      },
      {
        id: "celeste",
        status: "todo",
        allPlayers: all.includes("celeste"),
      },
      {
        id: "hades",
        status: "won",
        allPlayers: all.includes("hades"),
      },
    ],
    assignments,
  };
}

/**
 * The Challenges a Winnie shows with All.
 * @param shown the Winnie
 * @returns their ids
 */
const withAll = (shown: TeamWinnie) => shown.challenges.filter(c => allOn(shown, c.id)).map(c => c.id);

const ADD = { mode: "add" } as const;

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

describe("benchOf and placesOf", () => {
  it("seats the Players who are on no Open Challenge, in the team's order", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "hades", playerId: "steffi" },
    ]);

    expect(benchOf(shown)).toEqual([
      LARS,
      STEFFI,
    ]);
    expect(placesOf(shown, "chris")).toEqual(["elden"]);
    expect(placesOf(shown, "steffi")).toEqual([]);
    expect(placesOf(shown, "lars")).toEqual([]);
  });

  it("lists every Open Challenge a Player stands on, and those of All (#684)", () => {
    const shown = winnie([
      { challengeId: "celeste", playerId: "chris" },
      { challengeId: "elden", playerId: "chris" },
    ], {
      all: ["celeste", "hades"],
    });

    expect(placesOf(shown, "chris")).toEqual(["celeste", "elden"]);
    expect(placesOf(shown, "all")).toEqual(["celeste"]);
  });

  it("seats nobody while All is on an Open Challenge under the one-Challenge rule (#798)", () => {
    expect(benchOf(winnie([], {
      all: ["elden"],
    }))).toEqual([]);
  });

  it("seats the Players again when All's Challenge is Won (#798)", () => {
    expect(benchOf(winnie([], {
      all: ["hades"],
    }))).toEqual([
      CHRIS,
      LARS,
      STEFFI,
    ]);
  });

  it("seats every Player with \"several at once\", on Challenges or not and whatever All is on (spec #849 story 7)", () => {
    expect(benchOf(winnie([
      { challengeId: "celeste", playerId: "lars" },
      { challengeId: "elden", playerId: "steffi" },
    ], {
      severalAtOnce: true,
      all: ["elden"],
    }))).toEqual([
      CHRIS,
      LARS,
      STEFFI,
    ]);
  });
});

describe("allOn", () => {
  it("marks an Open Challenge with All, never a Won one", () => {
    const shown = winnie([], {
      all: ["elden", "hades"],
    });

    expect(allOn(shown, "elden")).toBe(true);
    expect(allOn(shown, "celeste")).toBe(false);
    expect(allOn(shown, "hades")).toBe(false);
  });
});

describe("predictAssign", () => {
  it("puts a Player from the Bench last on a Challenge", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "lars", { target: "elden", ...ADD });

    expect(chipsOn(shown, "elden")).toEqual([
      CHRIS,
      LARS,
    ]);
  });

  it("moves a Player: they leave the Challenge they were on", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "chris", { target: "celeste", ...ADD });

    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "chris" },
    ]);
  });

  it("sends a Player back to the Bench", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
    ]);

    predictAssign(shown, "chris", { target: "bench", ...ADD });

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

    predictAssign(shown, "chris", { target: "elden", ...ADD });

    expect(shown.assignments).toBe(before);
  });

  it("replaces the list instead of changing it, so a refused write can put the old one back", () => {
    const before: TeamWinnie["assignments"] = [];
    const shown = winnie(before);

    predictAssign(shown, "lars", { target: "elden", ...ADD });

    expect(before).toEqual([]);
    expect(shown.assignments).not.toBe(before);
  });
});

describe("predictAssign with \"several at once\" (#684)", () => {
  it("an add keeps the Player where they were; put where they stand, nothing changes", () => {
    const before = [
      { challengeId: "elden", playerId: "chris" },
    ];
    const shown = winnie(before, { severalAtOnce: true });

    predictAssign(shown, "chris", { target: "celeste", ...ADD });

    expect(placesOf(shown, "chris")).toEqual(["elden", "celeste"]);
    const after = shown.assignments;
    predictAssign(shown, "chris", { target: "elden", ...ADD });
    expect(shown.assignments).toBe(after);
  });

  it("a move takes the Player off the Challenge it leaves alone", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "chris" },
    ], { severalAtOnce: true });

    predictAssign(shown, "chris", { target: "hades", mode: "move", from: "elden" });

    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "chris" },
      { challengeId: "hades", playerId: "chris" },
    ]);
  });

  it("a remove takes the Player off one Challenge; the Bench off every one", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "chris" },
      { challengeId: "celeste", playerId: "lars" },
    ], { severalAtOnce: true });

    predictAssign(shown, "chris", { target: "elden", mode: "remove" });
    expect(placesOf(shown, "chris")).toEqual(["celeste"]);

    predictAssign(shown, "chris", { target: "bench", ...ADD });
    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "lars" },
    ]);
  });

  it("off, an add takes the Player off every other Challenge, also those from while it was on", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "chris" },
    ]);

    predictAssign(shown, "chris", { target: "celeste", ...ADD });

    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "chris" },
    ]);
  });
});

describe("predictAssign of All (#684)", () => {
  it("with \"several at once\", goes on a Challenge, sends its own Players off it and moves nobody else", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "lars" },
    ], {
      severalAtOnce: true,
      all: ["celeste"],
    });

    predictAssign(shown, "all", { target: "elden", ...ADD });

    expect(withAll(shown)).toEqual(["elden", "celeste"]);
    expect(shown.assignments).toEqual([
      { challengeId: "celeste", playerId: "lars" },
    ]);
  });

  it("without \"several at once\", puts every Player on its Challenge: off every other Challenge, and All off every other one (#798)", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "chris" },
      { challengeId: "celeste", playerId: "lars" },
      { challengeId: "celeste", playerId: "steffi" },
    ], {
      all: ["elden"],
    });

    predictAssign(shown, "all", { target: "celeste", ...ADD });

    expect(withAll(shown)).toEqual(["celeste"]);
    expect(shown.assignments).toEqual([]);
  });

  it("with \"several at once\", ends where a single Player is put, and only there", () => {
    const shown = winnie([], {
      severalAtOnce: true,
      all: ["elden", "celeste"],
    });

    predictAssign(shown, "lars", { target: "elden", ...ADD });

    expect(withAll(shown)).toEqual(["celeste"]);
    expect(chipsOn(shown, "elden")).toEqual([LARS]);
  });

  it("without \"several at once\", ends wherever it is when a single Player is put on a Challenge: the others are on the Bench (#798)", () => {
    const shown = winnie([
      { challengeId: "elden", playerId: "steffi" },
    ], {
      all: ["celeste"],
    });

    predictAssign(shown, "lars", { target: "elden", ...ADD });

    expect(withAll(shown)).toEqual([]);
    expect(chipsOn(shown, "elden")).toEqual([
      STEFFI,
      LARS,
    ]);
    expect(benchOf(shown)).toEqual([CHRIS]);
  });

  it("moves, comes off one Challenge, and the Bench takes it off every one", () => {
    const shown = winnie([], {
      severalAtOnce: true,
      all: ["elden"],
    });

    predictAssign(shown, "all", { target: "celeste", mode: "move", from: "elden" });
    expect(withAll(shown)).toEqual(["celeste"]);

    predictAssign(shown, "all", { target: "celeste", mode: "remove" });
    expect(withAll(shown)).toEqual([]);

    predictAssign(shown, "all", { target: "elden", ...ADD });
    predictAssign(shown, "all", { target: "celeste", ...ADD });
    predictAssign(shown, "all", { target: "bench", ...ADD });
    expect(withAll(shown)).toEqual([]);
  });
});

describe("predictAssign of All without Players (#798)", () => {
  it("puts All on no Challenge of a Winnie without Players, with \"several at once\" or without", () => {
    for (const severalAtOnce of [false, true]) {
      const shown = {
        ...winnie([], { severalAtOnce }),
        players: [],
      };

      predictAssign(shown, "all", { target: "elden", ...ADD });
      predictAssign(shown, "all", { target: "celeste", mode: "move", from: "elden" });

      expect(withAll(shown)).toEqual([]);
    }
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

  it("a Won ends All on its Challenge alone", () => {
    const shown = winnie([], {
      all: ["elden", "celeste"],
    });

    predictWonPlayers(shown, "elden");

    expect(shown.challenges.find(c => c.id === "elden")?.allPlayers).toBe(false);
    expect(withAll(shown)).toEqual(["celeste"]);
  });
});

describe("the Winners (spec #791, #799)", () => {
  const KITTY = {
    id: "kitty",
    name: "Kitty",
    initials: "K",
    colour: 4,
  };
  const BEAR = {
    id: "bear",
    name: "Big Bear",
    initials: "BB",
    colour: 0,
  };
  const MO = {
    id: "mo",
    name: "Mo",
    initials: "M",
    colour: 9,
  };

  /**
   * A Winnie with a team of three and two Challenges, Elden Ring Open and Hades Won by Mo and a Player since removed.
   * @param fields what differs: who plays what, the Challenges with All, the Winners
   * @param fields.assignments who plays what
   * @param fields.all the Challenges marked All
   * @param fields.winners the Winners as the read sent them
   * @returns a Winnie with that team, those Challenges and their Winners
   */
  function wonWinnie({ assignments = [], all = [], winners }: { assignments?: TeamWinnie["assignments"]; all?: string[]; winners?: Winner[] } = {}): WinnersWinnie {
    return {
      players: [
        KITTY,
        BEAR,
        MO,
      ],
      challenges: [
        {
          id: "elden",
          status: "active",
          allPlayers: all.includes("elden"),
        },
        {
          id: "hades",
          status: "won",
          allPlayers: false,
        },
      ],
      assignments,
      winners: winners ?? [
        {
          challengeId: "hades",
          playerId: "mo",
          name: "Mo",
          initials: "M",
          all: false,
        },
        {
          challengeId: "hades",
          playerId: null,
          name: "Lu",
          initials: "L",
          all: false,
        },
      ],
    };
  }

  it("a Won Challenge shows its Winners in the record's order, with the names of the Won and their Players' colours, also of a removed Player, who has none", () => {
    expect(winnersOn(wonWinnie(), "hades")).toEqual({
      all: false,
      players: [
        { name: "Mo", initials: "M", colour: 9 },
        { name: "Lu", initials: "L", colour: null },
      ],
      colours: [9],
    });
  });

  it("an Open Challenge shows none, whatever the Workspace still holds", () => {
    const shown = wonWinnie({
      winners: [
        {
          challengeId: "elden",
          playerId: "kitty",
          name: "Kitty",
          initials: "K",
          all: false,
        },
      ],
    });

    expect(winnersOn(shown, "elden")).toBeNull();
    expect(winnersOn(wonWinnie({ winners: [] }), "hades")).toBeNull();
  });

  it("a Won records the Challenge's Players as its Winners, in the order they were put on, before they go back to the Bench", () => {
    const shown = wonWinnie({
      assignments: [
        { challengeId: "elden", playerId: "mo" },
        { challengeId: "elden", playerId: "kitty" },
      ],
    });
    shown.challenges[0]!.status = "won";

    predictWonPlayers(shown, "elden");

    expect(shown.assignments).toEqual([]);
    expect(winnersOn(shown, "elden")).toEqual({
      all: false,
      players: [
        { name: "Mo", initials: "M", colour: 9 },
        { name: "Kitty", initials: "K", colour: 4 },
      ],
      colours: [9, 4],
    });
    // Hades keeps its own
    expect(winnersOn(shown, "hades")?.players.map(p => p.name)).toEqual(["Mo", "Lu"]);
  });

  it("a Won with All records the whole team, in the team's order, as All; its disc takes their colours", () => {
    const shown = wonWinnie({
      all: ["elden"],
    });
    shown.challenges[0]!.status = "won";

    predictWonPlayers(shown, "elden");

    expect(winnersOn(shown, "elden")).toEqual({
      all: true,
      players: [
        { name: "Kitty", initials: "K", colour: 4 },
        { name: "Big Bear", initials: "BB", colour: 0 },
        { name: "Mo", initials: "M", colour: 9 },
      ],
      colours: [4, 0, 9],
    });
  });

  it("the faded All disc keeps the colours of the Winners still on the team, and none of a Player added since", () => {
    const shown = wonWinnie({
      winners: [
        {
          challengeId: "hades",
          playerId: null,
          name: "Lu",
          initials: "L",
          all: true,
        },
        {
          challengeId: "hades",
          playerId: "mo",
          name: "Mo",
          initials: "M",
          all: true,
        },
      ],
    });

    expect(winnersOn(shown, "hades")?.colours).toEqual([9]);
  });

  it("the Won's answer, once its Players are back on the Bench, leaves the Winners it recorded", () => {
    const shown = wonWinnie({
      assignments: [
        { challengeId: "elden", playerId: "bear" },
      ],
    });
    shown.challenges[0]!.status = "won";
    predictWonPlayers(shown, "elden");

    predictWonPlayers(shown, "elden");

    expect(winnersOn(shown, "elden")?.players.map(p => p.name)).toEqual(["Big Bear"]);
  });

  it("an un-win puts back the Winners who stand on the Bench, a removed Player not, and forgets its Winners (#856)", () => {
    const shown = wonWinnie({
      assignments: [
        { challengeId: "elden", playerId: "kitty" },
      ],
    });
    const before = shown.winners;
    const placed = shown.assignments;

    predictUnwonPlayers(shown, "hades");

    expect(shown.winners).toEqual([]);
    expect(shown.assignments).toEqual([
      { challengeId: "elden", playerId: "kitty" },
      { challengeId: "hades", playerId: "mo" },
    ]);
    // New lists, so a refused write can put the old ones back
    expect(before).toHaveLength(2);
    expect(placed).toHaveLength(1);
  });

  it("an un-win leaves a Winner who plays another Challenge now there, under the one-Challenge rule, and not with \"several at once\" (#856)", () => {
    const shown = wonWinnie({
      assignments: [
        { challengeId: "elden", playerId: "mo" },
      ],
    });

    predictUnwonPlayers(shown, "hades");

    expect(shown.assignments).toEqual([
      { challengeId: "elden", playerId: "mo" },
    ]);

    const several = wonWinnie({
      assignments: [
        { challengeId: "elden", playerId: "mo" },
      ],
    });
    several.severalAtOnce = true;
    predictUnwonPlayers(several, "hades");
    expect(several.assignments).toEqual([
      { challengeId: "elden", playerId: "mo" },
      { challengeId: "hades", playerId: "mo" },
    ]);
  });

  it("an un-win puts a Winning All back while the whole team stands on the Bench, and not while one plays (#856)", () => {
    const team = (["kitty", "bear", "mo"] as const).map(playerId => ({
      challengeId: "hades",
      playerId,
      name: playerId,
      initials: "X",
      all: true,
    }));
    const shown = wonWinnie({ winners: team });

    predictUnwonPlayers(shown, "hades");

    expect(shown.challenges[1]!.allPlayers).toBe(true);
    expect(shown.assignments).toEqual([]);
    expect(shown.winners).toEqual([]);

    const playing = wonWinnie({
      winners: team,
      assignments: [
        { challengeId: "elden", playerId: "bear" },
      ],
    });
    predictUnwonPlayers(playing, "hades");
    expect(playing.challenges[1]!.allPlayers).toBe(false);
  });

  it("a Reset forgets every Challenge's Winners and puts nobody back", () => {
    const reset = wonWinnie();

    predictResetPlayers(reset);

    expect(reset.winners).toEqual([]);
    expect(reset.assignments).toEqual([]);
  });
});
