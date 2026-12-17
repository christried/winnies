import type { OverlayRowChallenge } from "../../../app/utils/overlay-card";
import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayFixtureWinnie } from "../support/overlay-frame";
import { within } from "@testing-library/dom";
import { describe, expect, it } from "vitest";
import { mount } from "../support/mount";
import { dots, gamesOnShow, picture, restingCard } from "../support/overlay-checks";
import { FRAME_SETTINGS, OVERLAY_MOUNT, overlayFrame, PAGES_WINNIE, SINGLE_PAGE_WINNIE } from "../support/overlay-frame";
import { contrastOf, discSlices, expectFaded, team, wonBy } from "../support/team";
import { speaking } from "../support/words";

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001, reducedIsCalm: true };

// The Players on the Overlay (#695, spec #477 story 24; frame 29e): a 1920 × 1080 browser source over the busy stand-in,
// light and Broadcast whatever the variant says. While the Winnie has Players on and the settings show them, each row's
// chips sit under its game in the order they were put on, overlapping from the sixth; All is one pill; a Won row has
// none. The Winnie is frame 18b's page with a team of seven: Kitty and Mo on Elden Ring, All on Super Mario 64, all
// seven on Cuphead, and Lu on Hollow Knight, which is Won. With its record of winners (#799), a Won row shows its
// Winners instead: in their Players' colours, faded (#855), by the names of the Won, or All.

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
    ...FRAME_SETTINGS,
    ...changes,
  });
}

/**
 * A row on show, by its game.
 * @param canvasElement the part's container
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
 * @param canvasElement the part's container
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
 * @param canvasElement the part's container
 */
function expectNoneWhenWon(canvasElement: HTMLElement) {
  expect(rowOf(canvasElement, "Hollow Knight").querySelector("[data-overlay-players]")).toBeNull();
  expect(rowOf(canvasElement, "Hades").querySelector("[data-overlay-players]")).toBeNull();
}

/**
 * The Winnie with its Won rows' Winners (#799): Hollow Knight won by Lu and Al, since removed; Hades by All while the
 * team was Kitty, Lu, Mo and Al.
 */
const WINNERS_WINNIE: OverlayFixtureWinnie = {
  ...WINNIE,
  winners: [
    ...wonBy(idOf(WINNIE, "Hollow Knight"), [
      ["Lu", LU!.id],
      ["Al", null],
    ]),
    ...wonBy(idOf(WINNIE, "Hades"), [
      ["Kitty", KITTY!.id],
      ["Lu", LU!.id],
      ["Mo", MO!.id],
      ["Al", null],
    ], true),
  ],
};

/**
 * The computed value of a colour token where an element stands: on the Overlay the card's own theme decides it.
 * @param within the element
 * @param token the token, such as `--color-won-surface`
 * @param property the property it is read as
 * @returns the computed colour
 */
function colourIn(within: HTMLElement, token: string, property: "color" | "backgroundColor" = "color"): string {
  const probe = document.createElement("span");
  within.append(probe);
  probe.style[property] = `var(${token})`;
  const colour = getComputedStyle(probe)[property];
  probe.remove();
  return colour;
}

/**
 * Checks the Won rows' Winners: one group named "Winners" each, 34px chips 6px apart by the names of the Won in their
 * Players' deepened colours, faded toward the won row's surface under an ink at 7:1, with no grey filter; Al, since
 * removed, on the won row's own surface in its won ink; and All's pill whose disc keeps the deepened colours of Kitty, Lu
 * and Mo, still on the team, faded the same way.
 * @param canvasElement the part's container
 */
function expectWinnersOnRows(canvasElement: HTMLElement) {
  const en = speaking("en");
  const hollow = rowOf(canvasElement, "Hollow Knight");
  const group = within(hollow).getByRole("group", {
    name: en("common.winners"),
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
  // Lu in her deepened colour, faded; Al's colour is gone with him
  const surface = colourIn(hollow, "--color-won-surface", "backgroundColor");
  for (const chip of chips) {
    expect(chip).not.toHaveAttribute("data-greyed");
    expect(getComputedStyle(chip).filter).toBe("none");
    expect(contrastOf(getComputedStyle(chip).color, getComputedStyle(chip).backgroundColor), chip.textContent).toBeGreaterThanOrEqual(7);
  }
  expectFaded(getComputedStyle(chips[0]!).backgroundColor, colourIn(hollow, "--ov-player-2", "backgroundColor"), surface);
  expect(getComputedStyle(chips[1]!).backgroundColor).toBe(surface);
  expect(getComputedStyle(chips[1]!).color).toBe(colourIn(hollow, "--color-won-text"));
  // Hades: All's pill, named for the whole team; Al's slice is gone with him
  const hades = rowOf(canvasElement, "Hades");
  within(hades).getByRole("group", {
    name: en("common.winners"),
  });
  expect(chipNames(hades)).toEqual([
    en("workspace.bench.allName"),
  ]);
  const pill = hades.querySelector<HTMLElement>("[data-overlay-all]")!;
  expect(pill).not.toHaveAttribute("data-greyed");
  expect(getComputedStyle(pill).filter).toBe("none");
  expect(within(hades).getByText(en("workspace.bench.all"))).toBeVisible();
  expect(contrastOf(getComputedStyle(pill).color, getComputedStyle(pill).backgroundColor)).toBeGreaterThanOrEqual(7);
  const disc = pill.querySelector("[data-all-disc]")!;
  expect(getComputedStyle(disc).filter).toBe("none");
  const seven = [
    ...rowOf(canvasElement, "Cuphead").querySelectorAll<HTMLElement>("[data-overlay-chip]"),
  ];
  const slices = discSlices(disc);
  expect(slices).toHaveLength(3);
  slices.forEach((slice, i) => expectFaded(slice, getComputedStyle(seven[i]!).backgroundColor, surface));
  // Read-only
  for (const part of canvasElement.querySelectorAll("[data-winners] *")) {
    expect(part.closest("button")).toBeNull();
    expect(part.getAttribute("title")).toBeNull();
    expect(part.getAttribute("tabindex")).toBeNull();
  }
}

describe("Overlay/Players", {
  tags: ["frame:broadcast"],
}, () => {
  it("chips and All", async () => {
    const canvasElement = await mount(frame(WINNIE), { ...OVERLAY_MOUNT, motion: MOTION });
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
  });

  it("chips under the Variant", async () => {
    const canvasElement = await mount(frame(WINNIE, { showConditions: true }), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expectTeamOnRows(canvasElement);
    expectNoneWhenWon(canvasElement);
    // The chips' line follows the Variant's.
    const elden = rowOf(canvasElement, "Elden Ring");
    expect(elden.querySelector("[data-overlay-chip]")!.getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(elden.querySelector("[data-condition]")!.getBoundingClientRect().bottom);
    await picture(canvasElement);
  });

  it("players switched off", async () => {
    const canvasElement = await mount(frame(WINNIE, { showPlayers: false }), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    expect(within(canvasElement).queryByText("Kitty")).toBeNull();
    await picture(canvasElement);
  });

  it("winners on the Won rows", async () => {
    const canvasElement = await mount(frame(WINNERS_WINNIE), { ...OVERLAY_MOUNT, motion: MOTION });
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
  });

  // The Overlay's Look and background are its Owner's Overlay settings, whatever the variant says (#855)
  for (const look of ["kawaii", "minimal"] as const) {
    for (const background of ["light", "dark"] as const) {
      it(`winners on the Won rows, ${look}, ${background} card`, async () => {
        const canvasElement = await mount(frame(WINNERS_WINNIE, { look, background }), { ...OVERLAY_MOUNT, motion: MOTION });
        await restingCard(canvasElement);
        expectWinnersOnRows(canvasElement);
        await picture(canvasElement);
      });
    }
  }

  it("winners with Players switched off", async () => {
    const canvasElement = await mount(frame(WINNERS_WINNIE, { showPlayers: false }), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    expect(within(canvasElement).queryByRole("group")).toBeNull();
    await picture(canvasElement);
  });

  it("a Winnie with Players off", async () => {
    const canvasElement = await mount(frame(SINGLE_PAGE_WINNIE), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-overlay-players]")).toBeNull();
    // The rows keep their least height: nothing makes room for chips.
    for (const row of canvasElement.querySelectorAll<HTMLElement>("[data-row]"))
      expect(row.getBoundingClientRect().height).toBe(66);
    await picture(canvasElement);
  });

  it("fewer a page with chips", async () => {
    const canvasElement = await mount(frame(withTeam(PAGES_WINNIE), { perPage: 8 }), { ...OVERLAY_MOUNT, motion: MOTION });
    await restingCard(canvasElement);
    // 8 a page are chosen, which fit without Players; with the chips' line 6 fit the 1080px source at M, so the eight
    // take two pages, dealt evenly as 4 and 4 (#504).
    expect(dots(canvasElement).count).toBe(2);
    expect(gamesOnShow(canvasElement)).toHaveLength(4);
    const card = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!.getBoundingClientRect();
    expect(card.top).toBeGreaterThanOrEqual(48);
    await picture(canvasElement);
  });
});
