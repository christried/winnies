import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import { describe, expect, it } from "vitest";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../../shared/schemas/overlay-settings";
import { overlayPlayerFill, overlayShowsPlayers, overlayTeam } from "./players";

// The Players on the Overlay (#695, spec #477 story 24; frame 29e): while the Winnie has Players on and the Owner's
// settings show them (off by default since spec #807, so these settings turn them on), each row shows its Players' chips in the order they were put on, or All; a Won row
// its Winners, faded (#799, #855). The Overlay's snapshot carries the team only while the Winnie has Players on.

function settings(changes: Partial<OverlaySettings> = {}): OverlaySettings {
  return {
    ...OVERLAY_SETTINGS_DEFAULTS,
    showPlayers: true,
    ...changes,
  };
}

const KITTY = {
  id: "kitty",
  name: "Kitty",
  initials: "K",
  colour: 0,
};
const MO = {
  id: "mo",
  name: "Mo Salah",
  initials: "MS",
  colour: 2,
};
const LU = {
  id: "lu",
  name: "Lu",
  initials: "L",
  colour: 1,
};

const ROWS = [
  { id: "elden", status: "active", allPlayers: false },
  { id: "mario", status: "todo", allPlayers: true },
  { id: "celeste", status: "won", allPlayers: false },
  { id: "hades", status: "todo", allPlayers: false },
];

const TEAM_WINNIE = {
  challenges: ROWS,
  players: [KITTY, LU, MO],
  assignments: [
    { challengeId: "elden", playerId: "mo" },
    { challengeId: "elden", playerId: "kitty" },
    { challengeId: "celeste", playerId: "lu" },
  ],
};

describe("whether the rows carry Players", () => {
  it("they do while the Winnie has Players and the settings show them", () => {
    expect(overlayShowsPlayers(TEAM_WINNIE, settings())).toBe(true);
  });

  it("they do not with the switch off", () => {
    expect(overlayShowsPlayers(TEAM_WINNIE, settings({ showPlayers: false }))).toBe(false);
  });

  it("they do for the Winners of a Won Challenge once every Player was removed (#799)", () => {
    const winners = [
      {
        challengeId: "celeste",
        playerId: null,
        name: "Lu",
        initials: "L",
        all: false,
      },
    ];
    expect(overlayShowsPlayers({
      challenges: ROWS,
      players: [],
      assignments: [],
      winners,
    }, settings())).toBe(true);
    expect(overlayShowsPlayers({
      challenges: ROWS,
      players: [],
      assignments: [],
      winners,
    }, settings({ showPlayers: false }))).toBe(false);
  });

  it("they do not while the Winnie has Players off, whose snapshot carries no team, or a team of nobody", () => {
    expect(overlayShowsPlayers({ challenges: ROWS }, settings())).toBe(false);
    expect(overlayShowsPlayers({ challenges: ROWS, players: [], assignments: [] }, settings())).toBe(false);
    expect(overlayShowsPlayers(null, settings())).toBe(false);
  });
});

describe("a row's Players", () => {
  it("are its Players in the order they were put on", () => {
    expect(overlayTeam(TEAM_WINNIE, ROWS, settings()).get("elden")).toEqual({
      all: false,
      players: [MO, KITTY],
    });
  });

  it("are All on a Challenge the whole team plays, with the team in the order added for All's disc (#798)", () => {
    expect(overlayTeam(TEAM_WINNIE, ROWS, settings()).get("mario")).toEqual({
      all: true,
      players: [KITTY, LU, MO],
    });
  });

  it("are its Winners on a Won row, by the names of the Won with their Players' colours; All's disc with the colours of those still on the team (#799)", () => {
    const won = {
      ...TEAM_WINNIE,
      challenges: ROWS.map(row => ({ ...row, status: "won" })),
      winners: [
        {
          challengeId: "celeste",
          playerId: "lu",
          name: "Lu",
          initials: "L",
          all: false,
        },
        {
          challengeId: "celeste",
          playerId: null,
          name: "Jo",
          initials: "J",
          all: false,
        },
        {
          challengeId: "hades",
          playerId: "mo",
          name: "Mo",
          initials: "M",
          all: true,
        },
        {
          challengeId: "hades",
          playerId: null,
          name: "Jo",
          initials: "J",
          all: true,
        },
      ],
    };

    const team = overlayTeam(won, won.challenges, settings());

    expect(team.get("celeste")).toEqual({
      all: false,
      players: [],
      winners: {
        all: false,
        players: [
          { name: "Lu", initials: "L", colour: 1 },
          { name: "Jo", initials: "J", colour: null },
        ],
        colours: [1],
      },
    });
    expect(team.get("hades")?.winners).toEqual({
      all: true,
      players: [
        { name: "Mo", initials: "M", colour: 2 },
        { name: "Jo", initials: "J", colour: null },
      ],
      colours: [2],
    });
    // A Won row without a record has none
    expect(team.has("elden")).toBe(false);
    expect(overlayTeam(won, won.challenges, settings({ showPlayers: false })).size).toBe(0);
  });

  it("are none on a Won row without Winners, nor on a row nobody plays", () => {
    const team = overlayTeam(TEAM_WINNIE, ROWS, settings());
    expect(team.has("celeste")).toBe(false);
    expect(team.has("hades")).toBe(false);
  });

  it("are none anywhere with the switch off, or while the Winnie has Players off", () => {
    expect(overlayTeam(TEAM_WINNIE, ROWS, settings({ showPlayers: false })).size).toBe(0);
    expect(overlayTeam({ challenges: ROWS }, ROWS.map(({ allPlayers: _, ...row }) => row), settings()).size).toBe(0);
  });
});

describe("a chip's fill", () => {
  it("is the Overlay's deepened fill of the Player's colour", () => {
    expect(overlayPlayerFill(0)).toBe("var(--ov-player-1)");
    expect(overlayPlayerFill(11)).toBe("var(--ov-player-12)");
  });
});
