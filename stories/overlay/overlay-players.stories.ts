import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayRowChallenge } from "../../app/utils/overlay-card";
import type { Winner } from "../../app/utils/players";
import type { OverlaySettings } from "../../shared/schemas/overlay-settings";
import type { OverlayFixtureWinnie } from "../support/overlay-frame";
import { expect, within } from "storybook/test";
import { OVERLAY_SETTINGS_DEFAULTS } from "../../shared/schemas/overlay-settings";
import { withMotionSurface } from "../support/motion-surface";
import { dots, enteredCard, gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import { OVERLAY_GLOBALS, overlayFrame, PAGES_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { discSlices, team } from "../support/team";
import { speaking } from "../support/words";

// The Players on the Overlay (#695, spec #477 story 24; frame 29e): a 1920 × 1080 browser source over the busy stand-in,
// light and Broadcast whatever the toolbar says. While the Winnie has Players on and the settings show them, each row's
// chips sit under its game in the order they were put on, overlapping from the sixth; All is one pill; a Won row has
// none. The Winnie is frame 18b's page with a team of seven: Kitty and Mo on Elden Ring, All on Super Mario 64, all
// seven on Cuphead, and Lu on Hollow Knight, which is Won. With its record of winners (#799), a Won row shows its
// Winners instead: greyed, by the names of the Won, or the greyed All.

const meta = {
  title: "Overlay/Players",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const TEAM = team([
  "Kitty",
  "Lu",
  "Mo",
  "Jo",
  "Sam",
  "Emma",
  "Tim",
]);
const [KITTY, LU, MO] = TEAM;

/** A Challenge of the fixtures' Winnies: what the row reads, and the position that orders it. */
type Challenge = OverlayRowChallenge & { position: number };

/**
 * The Challenges of a fixture's Winnie.
 * @param winnie the Winnie
 * @returns its Challenges
 */
function challengesOf(winnie: OverlayFixtureWinnie): Challenge[] {
  return winnie.challenges as Challenge[];
}

/**
 * The id of one of the page's Challenges.
 * @param winnie the Winnie
 * @param game its game
 * @returns its id
 */
function idOf(winnie: OverlayFixtureWinnie, game: string): string {
  return challengesOf(winnie).find(c => c.game === game)!.id;
}

/**
 * A Winnie with the team on its Challenges, as the Overlay's snapshot carries it while Players is on.
 * @param winnie the Winnie without Players
 * @returns it with the team, who plays what and All
 */
function withTeam(winnie: OverlayFixtureWinnie): OverlayFixtureWinnie {
  const on = (game: string, playerIds: string[]) => challengesOf(winnie).some(c => c.game === game)
    ? playerIds.map(playerId => ({
        challengeId: idOf(winnie, game),
        playerId,
      }))
    : [];
  return {
    ...winnie,
    players: TEAM,
    assignments: [
      ...on("Elden Ring", [KITTY!.id, MO!.id]),
      ...on("Cuphead", TEAM.map(p => p.id)),
      ...on("Hollow Knight", [LU!.id]),
    ],
    challenges: challengesOf(winnie).map(c => ({ ...c, allPlayers: c.game === "Super Mario 64" })),
  };
}

const WINNIE = withTeam(SINGLE_PAGE_WINNIE);

function FIRST_PAGE() {
  return {
    page: 0,
    turn: 0,
    fill: { from: 0, ms: 0 },
  };
}

/**
 * The frame with some settings changed from the defaults.
 * @param winnie the Winnie on show
 * @param changes the settings that differ
 * @returns the render function
 */
function frame(winnie: OverlayFixtureWinnie, changes: Partial<OverlaySettings> = {}) {
  return overlayFrame(winnie, "busy", FIRST_PAGE, {}, "en", {
    ...OVERLAY_SETTINGS_DEFAULTS,
    ...changes,
  });
}

/**
 * A row on show, by its game.
 * @param canvasElement the story's canvas
 * @param game its game
 * @returns the row
 */
function rowOf(canvasElement: HTMLElement, game: string): HTMLElement {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row]"),
  ].find(row => row.querySelector("[data-game]")!.textContent!.trim().startsWith(game))!;
}

/**
 * The names of a row's chips, in their order.
 * @param row the row
 * @returns the names a screen reader hears
 */
function chipNames(row: HTMLElement): string[] {
  return within(row).queryAllByRole("img").map(chip => chip.getAttribute("aria-label") ?? "");
}

/**
 * Checks the chips and All on the page's open rows, wherever the card sits: under the game, in the order put on, the
 * sixth and later overlapping, All one pill.
 * @param canvasElement the story's canvas
 */
function expectTeamOnRows(canvasElement: HTMLElement) {
  const en = speaking("en");
  // Elden Ring: Kitty then Mo, 34px, 6px apart, under the game, on Kitty's deepened blue.
  const elden = rowOf(canvasElement, "Elden Ring");
  expect(chipNames(elden)).toEqual(["Kitty", "Mo"]);
  const chips = [
    ...elden.querySelectorAll<HTMLElement>("[data-overlay-chip]"),
  ];
  const [first, second] = chips.map(chip => chip.getBoundingClientRect());
  expect(first!.width).toBe(34);
  expect(first!.height).toBe(34);
  expect(second!.left - first!.right).toBe(6);
  expect(first!.top).toBeGreaterThanOrEqual(elden.querySelector("[data-game]")!.getBoundingClientRect().bottom);
  expect(getComputedStyle(chips[0]!).backgroundColor).toBe("rgb(53, 80, 180)");
  expect(chips.map(chip => chip.textContent)).toEqual(["K", "M"]);
  // Super Mario 64: the one All pill, named for the whole team.
  const mario = rowOf(canvasElement, "Super Mario 64");
  expect(chipNames(mario)).toEqual([
    en("workspace.bench.allName"),
  ]);
  expect(within(mario).getByText(en("workspace.bench.all"))).toBeVisible();
  // Cuphead: all seven in the order put on, overlapping by 14px.
  const cuphead = rowOf(canvasElement, "Cuphead");
  expect(chipNames(cuphead)).toEqual(TEAM.map(p => p.name));
  const seven = [
    ...cuphead.querySelectorAll<HTMLElement>("[data-overlay-chip]"),
  ];
  const lefts = seven.map(chip => chip.getBoundingClientRect().left);
  expect(lefts[1]! - lefts[0]!).toBe(20);
  // All's disc (#798): the team's colours in the order added, deepened as the chips' are, so Cuphead's seven fills
  expect(discSlices(mario.querySelector("[data-all-disc]")!)).toEqual(seven.map(chip => getComputedStyle(chip).backgroundColor));
}

/**
 * Checks that the Won rows show no chips without Winners: Hollow Knight, though Lu stood on it, and Hades.
 * @param canvasElement the story's canvas
 */
function expectNoneWhenWon(canvasElement: HTMLElement) {
  expect(rowOf(canvasElement, "Hollow Knight").querySelector("[data-overlay-players]")).toBeNull();
  expect(rowOf(canvasElement, "Hades").querySelector("[data-overlay-players]")).toBeNull();
}

export const ChipsAndAll: Story = {
  name: "Chips and All",
  render: frame(WINNIE),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(gamesOnShow(canvasElement)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Hollow Knight",
      "Hades",
    ]);
    expectTeamOnRows(canvasElement);
    expectNoneWhenWon(canvasElement);
    await picture(canvasElement);
  },
};

export const WithWinConditions: Story = {
  name: "Chips under the Variant",
  render: frame(WINNIE, { showConditions: true }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expectTeamOnRows(canvasElement);
    expectNoneWhenWon(canvasElement);
    // The chips' line follows the Variant's.
    const elden = rowOf(canvasElement, "Elden Ring");
    expect(elden.querySelector("[data-overlay-chip]")!.getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(elden.querySelector("[data-condition]")!.getBoundingClientRect().bottom);
    await picture(canvasElement);
  },
};

export const Sidebar: Story = {
  name: "Chips and All in the sidebar",
  render: frame(WINNIE, { placement: "sidebar-right" }),
  async play({ canvasElement }) {
    // The sidebar at the right (#690): docked 24px from the top, right and bottom, 520px wide.
    await enteredCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-card]")!.getBoundingClientRect().width).toBe(520);
    // The sidebar's two-line rows with their chips' line fit 4 at M: the five deal 3 and 2, the Won ones on page 2.
    expect(dots(canvasElement).count).toBe(2);
    expect(gamesOnShow(canvasElement)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
    ]);
    expectTeamOnRows(canvasElement);
    await picture(canvasElement);
  },
};

export const SwitchOff: Story = {
  name: "Players switched off",
  render: frame(WINNIE, { showPlayers: false }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    expect(within(canvasElement).queryByText("Kitty")).toBeNull();
    await picture(canvasElement);
  },
};

/**
 * One Won Challenge's record of winners, as the snapshot carries it (#799).
 * @param game the Challenge's game
 * @param who each Winner's id, or null for a Player since removed, and their name at the Won
 * @param all whether All won it
 * @returns the Winners, in the record's order
 */
function won(game: string, who: [string | null, string][], all = false): Winner[] {
  return who.map(([playerId, name]) => ({
    challengeId: idOf(WINNIE, game),
    playerId,
    name,
    initials: name.slice(0, 1),
    all,
  }));
}

/**
 * The Winnie with its Won rows' Winners (#799): Hollow Knight won by Lu and Al, since removed; Hades by All while the
 * team was Kitty, Lu, Mo and Al.
 */
const WINNERS_WINNIE: OverlayFixtureWinnie = {
  ...WINNIE,
  winners: [
    ...won("Hollow Knight", [
      [LU!.id, "Lu"],
      [null, "Al"],
    ]),
    ...won("Hades", [
      [KITTY!.id, "Kitty"],
      [LU!.id, "Lu"],
      [MO!.id, "Mo"],
      [null, "Al"],
    ], true),
  ],
};

/**
 * Checks the Won rows' Winners: one group named "Winners" each, greyed 34px chips 6px apart by the names of the Won on
 * the well's fill, and All's greyed pill whose disc keeps the deepened colours of Kitty, Lu and Mo, still on the team.
 * @param canvasElement the story's canvas
 */
function expectWinnersOnRows(canvasElement: HTMLElement) {
  const en = speaking("en");
  const hollow = rowOf(canvasElement, "Hollow Knight");
  const group = within(hollow).getByRole("group", {
    name: en("workspace.bench.winners"),
  });
  expect(chipNames(hollow)).toEqual(["Lu", "Al"]);
  const chips = [
    ...group.querySelectorAll<HTMLElement>("[data-overlay-chip]"),
  ];
  expect(chips.map(chip => chip.textContent)).toEqual(["L", "A"]);
  const [lu, al] = chips.map(chip => chip.getBoundingClientRect());
  expect(lu!.width).toBe(34);
  expect(al!.left - lu!.right).toBe(6);
  expect(lu!.top).toBeGreaterThanOrEqual(hollow.querySelector("[data-game]")!.getBoundingClientRect().bottom);
  // Greyed: one fill for both, not a Player's deepened colour
  const kitty = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-overlay-chip]")!;
  for (const chip of chips) {
    expect(chip).toHaveAttribute("data-greyed");
    expect(getComputedStyle(chip).backgroundColor).toBe(getComputedStyle(chips[0]!).backgroundColor);
  }
  expect(getComputedStyle(chips[0]!).backgroundColor).not.toBe(getComputedStyle(kitty).backgroundColor);
  // Hades: All's greyed pill, named for the whole team; Al's slice is gone with him
  const hades = rowOf(canvasElement, "Hades");
  within(hades).getByRole("group", {
    name: en("workspace.bench.winners"),
  });
  expect(chipNames(hades)).toEqual([
    en("workspace.bench.allName"),
  ]);
  const pill = hades.querySelector("[data-overlay-all]")!;
  expect(pill).toHaveAttribute("data-greyed");
  expect(within(hades).getByText(en("workspace.bench.all"))).toBeVisible();
  const disc = pill.querySelector("[data-all-disc]")!;
  expect(disc).toHaveAttribute("data-greyed");
  const seven = [
    ...rowOf(canvasElement, "Cuphead").querySelectorAll<HTMLElement>("[data-overlay-chip]"),
  ];
  expect(discSlices(disc)).toEqual(seven.slice(0, 3).map(chip => getComputedStyle(chip).backgroundColor));
  // Read-only
  for (const part of canvasElement.querySelectorAll("[data-winners] *")) {
    expect(part.closest("button")).toBeNull();
    expect(part.getAttribute("title")).toBeNull();
    expect(part.getAttribute("tabindex")).toBeNull();
  }
}

export const WinnersOnWonRows: Story = {
  name: "Winners on the Won rows",
  render: frame(WINNERS_WINNIE),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(gamesOnShow(canvasElement)).toEqual([
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Hollow Knight",
      "Hades",
    ]);
    expectTeamOnRows(canvasElement);
    expectWinnersOnRows(canvasElement);
    await picture(canvasElement);
  },
};

export const WinnersSwitchedOff: Story = {
  name: "Winners with Players switched off",
  render: frame(WINNERS_WINNIE, { showPlayers: false }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    expect(within(canvasElement).queryByRole("group")).toBeNull();
    await picture(canvasElement);
  },
};

export const PlayersOff: Story = {
  name: "A Winnie with Players off",
  render: frame(SINGLE_PAGE_WINNIE),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    // The rows keep their least height: nothing makes room for chips.
    for (const row of canvasElement.querySelectorAll<HTMLElement>("[data-row]"))
      expect(row.getBoundingClientRect().height).toBe(66);
    await picture(canvasElement);
  },
};

export const FewerAPage: Story = {
  name: "Fewer a page with chips",
  render: frame(withTeam(PAGES_WINNIE), { perPage: 8 }),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    // 8 a page are chosen, which fit without Players; with the chips' line 6 fit the 1080px source at M, so the eight
    // take two pages, dealt evenly as 4 and 4 (#504).
    expect(dots(canvasElement).count).toBe(2);
    expect(gamesOnShow(canvasElement)).toHaveLength(4);
    const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!.getBoundingClientRect();
    expect(card.top).toBeGreaterThanOrEqual(48);
    await picture(canvasElement);
  },
};
