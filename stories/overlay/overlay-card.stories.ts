import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { OverlayFixtureWinnie, OverlayFramePaging } from "../support/overlay-frame";
import { expect, waitFor, within } from "storybook/test";
import { h, ref } from "vue";
import { FATIGUE_STAGES } from "../../shared/utils/mood";
import { animations, frames, isLoop, particleCount, runningLoops, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { picture, restingCard } from "../support/overlay-checks";
import { COMPLETE_OVERLAY_WINNIE, EMPTY_OVERLAY_WINNIE, GIVEN_UP_OVERLAY_WINNIE, JUST_WON_ID, JUST_WON_SINGLE_PAGE_WINNIE, JUST_WON_WINNIE, LONG_NAMES_WINNIE, LOSSES_OVERLAY_WINNIE, OVERLAY_GLOBALS, overlayFrame, OVERSHOOT_OVERLAY_WINNIE, PAGES_WINNIE, SINGLE_PAGE_WINNIE, UNEVEN_PAGES_WINNIE } from "../support/overlay-frame";
import { colourOf } from "../support/ui-kit";
import { speaking } from "../support/words";

// The Overlay's corner card (#447): frames 18a, 18b, 18c (#448), 18d (#449) and 18i (`18*-corner-light-card.jpg`), each a 1920 × 1080 browser
// source over the handoff's busy gameplay stand-in, 18b also over the bright and the dark one, and the Winnie with no
// Challenges, which has no frame (docs/design-deviations.md). Light and Broadcast whatever the toolbar says.

const meta = {
  title: "Overlay/Card",
  tags: ["frame:broadcast"],
  decorators: [withMotionSurface],
  globals: OVERLAY_GLOBALS,
  parameters: {
    motion: { rate: 0.000001, reducedIsCalm: true },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The checks of frame 18b, over any stand-in: the name, the Total, the pill and the five rows with their Faces and marks.
 * @param canvasElement the story's canvas
 */
async function singlePage(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await restingCard(canvasElement);
  expect(canvas.getByRole("heading", { name: "Kitty vs. the world" })).toBeVisible();
  expect(canvas.getByText("2 / 5 won")).toBeVisible();
  expect(canvas.getByRole("timer", { name: "Total Timer" })).toHaveAttribute("data-state", "running");
  const rows = canvas.getAllByRole("listitem");
  expect(rows.map(r => r.dataset.state)).toEqual([
    "running",
    "open",
    "open",
    "won",
    "won",
  ]);
  // No Win Condition and no Pinned word: Elden Ring is Pinned and its row says neither.
  expect(canvas.queryByText("Malenia, no summons")).toBeNull();
  expect(canvas.queryByText("Pinned")).toBeNull();
  // The running row's ring and Fatigue Face, the paused rows' Snooze, the Won rows' Won Faces and badges.
  const mood = (row: HTMLElement) => row.querySelector<HTMLElement>("[data-face]")!.dataset.mood;
  expect(rows[0]!.querySelector("[data-ring]")).not.toBeNull();
  expect(FATIGUE_STAGES).toContain(mood(rows[0]!));
  expect(mood(rows[1]!)).toBe("snooze");
  expect(["too-easy", "won", "finally"]).toContain(mood(rows[3]!));
  expect(rows[3]!.querySelector("[data-badge]")).not.toBeNull();
  expect(within(rows[1]!).getByText("87")).toBeVisible();
  expect(within(rows[1]!).getByText("/ 120")).toBeVisible();
  // One page: no dots.
  expect(canvasElement.querySelector("[data-page-dots]")).toBeNull();
  // A Winnie that does not track Losses shows none (#620).
  expect(canvasElement.querySelector("[data-losses-pill]")).toBeNull();
}

export const Frame18aLoading: Story = {
  name: "18a Loading",
  render: overlayFrame(null),
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("Loading…")).toBeVisible();
    // The Overlay announces nothing: no live region and no busy state.
    expect(canvas.queryByRole("status")).toBeNull();
    expect(canvasElement.querySelector("[aria-busy]")).toBeNull();
    expect(canvas.queryByRole("heading")).toBeNull();

    await step("the skeleton shimmers and the spinner turns", () => withMotion("full", async () => {
      await waitFor(async () => expect((await runningLoops(canvasElement)).length).toBeGreaterThan(0));
    }));
    await step("under reduced motion nothing shimmers or spins", () => withMotion("reduce", async () => {
      await waitFor(async () => expect(await runningLoops(canvasElement)).toHaveLength(0));
    }));
    await picture(canvasElement);
  },
};

export const Frame18bSinglePage: Story = {
  name: "18b Single page",
  render: overlayFrame(SINGLE_PAGE_WINNIE),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18bSinglePageBright: Story = {
  name: "18b Single page, bright gameplay",
  render: overlayFrame(SINGLE_PAGE_WINNIE, "bright"),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18bSinglePageDark: Story = {
  name: "18b Single page, dark gameplay",
  render: overlayFrame(SINGLE_PAGE_WINNIE, "dark"),
  async play({ canvasElement }) {
    await singlePage(canvasElement);
    await picture(canvasElement);
  },
};

// Frame 07a on the Overlay (#621, OverlayFrameP6.dc.html): Super Mario 64 past its Target, 132 / 120, a Butter well with
// the gold sticker of its Overshoot inside it; Tetris Effect at its Target, Matcha and no sticker.
export const Frame07aCounterOvershoot: Story = {
  name: "07a Counter past its Target",
  render: overlayFrame(OVERSHOOT_OVERLAY_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("4 / 5 won")).toBeVisible();
    const rows = canvas.getAllByRole("listitem");
    const mario = rows.find(row => row.querySelector("[data-game]")?.textContent?.startsWith("Super Mario 64"))!;
    const tetris = rows.find(row => row.querySelector("[data-game]")?.textContent?.startsWith("Tetris Effect"))!;

    const well = mario.querySelector<HTMLElement>("[data-counter]")!;
    expect(well).toHaveTextContent(/^132\s*\/ 120/);
    const sticker = well.querySelector<HTMLElement>("[data-over]")!;
    expect(sticker).toHaveTextContent("+12");
    expect(sticker).toBeVisible();
    expect(sticker).toHaveAttribute("aria-hidden", "true");
    // The Overshoot's words are for a screen reader: the stream reads the sticker.
    expect(within(well).getByText("12 over target")).toHaveClass("sr-only");
    expect(getComputedStyle(well).backgroundColor).toBe(colourOf("--color-complete", "backgroundColor"));
    expect(mario).toHaveAttribute("data-state", "won");
    // The sticker makes the well wider, never the card: the row stays inside it and the game keeps its column.
    const card = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
    expect(mario.getBoundingClientRect().right).toBeLessThanOrEqual(card.right);
    expect(well.scrollWidth).toBeLessThanOrEqual(well.clientWidth);

    const full = tetris.querySelector<HTMLElement>("[data-counter]")!;
    expect(full.querySelector("[data-over]")).toBeNull();
    expect(getComputedStyle(full).backgroundColor).toBe(colourOf("--color-won", "backgroundColor"));
    await picture(canvasElement);
  },
};

// Losses on the Overlay (#620; frame 06a draws none there): while the Winnie tracks them every row shows its Challenge's
// before its Counter, `heart_broken` and the count on the Shared View's danger pill, the word for a screen reader only.
// Super Mario 64 holds its Losses beside its Overshoot, inside the card.
export const LossesShown: Story = {
  name: "06a Losses",
  render: overlayFrame(LOSSES_OVERLAY_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    const rows = canvas.getAllByRole("listitem");
    const rowFor = (game: string) => rows.find(row => row.querySelector("[data-game]")?.textContent?.startsWith(game))!;
    expect(canvasElement.querySelectorAll("[data-losses-pill]")).toHaveLength(rows.length);

    const elden = rowFor("Elden Ring").querySelector<HTMLElement>("[data-losses-pill]")!;
    expect(elden.querySelector("[data-losses]")).toHaveTextContent(/^31$/);
    expect(elden).toBeVisible();
    // "31 losses" to a screen reader: the word is for it only, the stream reads the icon.
    expect(elden).toHaveTextContent(/^31 losses$/);
    expect(elden.querySelector("[data-losses-word]")).toHaveClass("sr-only");
    expect(getComputedStyle(elden).backgroundColor).toBe(colourOf("--color-danger-surface", "backgroundColor"));
    expect(rowFor("Hades").querySelector("[data-losses]")).toHaveTextContent(/^17$/);
    expect(rowFor("Cuphead").querySelector("[data-losses]")).toHaveTextContent(/^0$/);

    // The pill and the Overshoot's sticker make the row's right side wider, never the card, and every game still shows
    // whole within its two lines.
    const card = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
    for (const row of rows) {
      expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(card.right);
      const game = row.querySelector<HTMLElement>("[data-game]")!;
      expect(game.scrollHeight).toBeLessThanOrEqual(game.clientHeight);
    }
    const mario = rowFor("Super Mario 64");
    expect(mario.querySelector("[data-over]")).toHaveTextContent("+12");
    expect(mario.querySelector("[data-losses]")).toHaveTextContent(/^0$/);
    await picture(canvasElement);
  },
};

export const Frame18iLongGameNames: Story = {
  name: "18i Long game names",
  render: overlayFrame(LONG_NAMES_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("3 / 8 won")).toBeVisible();
    const rows = canvas.getAllByRole("listitem");
    // Eight Challenges deal evenly as 4 and 4 (#504).
    expect(rows).toHaveLength(4);

    // A long game takes two lines and is cut; the timer and the Counter keep their width.
    const game = rows[0]!.querySelector<HTMLElement>("[data-game]")!;
    const lineHeight = Number.parseFloat(getComputedStyle(game).lineHeight);
    expect(Math.round(game.clientHeight / lineHeight)).toBe(2);
    expect(game.scrollHeight).toBeGreaterThan(game.clientHeight);
    for (const row of rows) {
      const counter = row.querySelector<HTMLElement>("[data-counter]");
      if (counter)
        expect(counter.scrollWidth).toBeLessThanOrEqual(counter.clientWidth);
      // Every slot of the 26px row timer keeps its 0.66em (a digit) or 0.34em (a colon).
      for (const slot of row.querySelectorAll<HTMLElement>("[role=\"timer\"] [data-pos]")) {
        expect(slot.getBoundingClientRect().width).toBeCloseTo(26 * (slot.textContent === ":"
          ? 0.34
          : 0.66), 1);
      }
    }

    // Celeste was never started: a muted 00:00.
    const celeste = canvas.getByRole("timer", { name: "Challenge Timer, Celeste" });
    expect(celeste).toHaveAttribute("data-state", "notStarted");
    expect(celeste.querySelector("[data-digits]")).toHaveTextContent("00:00");

    // Eight Challenges: two pages, two dots.
    expect(canvasElement.querySelector("[data-page-dots]")!.children).toHaveLength(2);
    await picture(canvasElement);
  },
};

/**
 * The names of the rows on show.
 * @param canvasElement the story's canvas
 * @returns each row's game
 */
function gamesOnShow(canvasElement: HTMLElement): string[] {
  // Without the state word a screen reader hears after the game (", Running", ", Won").
  return [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-row] [data-game]"),
  ].map(g => g.textContent!.trim().replace(/, (?:Running|Won)$/, ""));
}

/**
 * The page dots, and which of them is the page on show.
 * @param canvasElement the story's canvas
 * @returns the dots and the index of the active one
 */
function dots(canvasElement: HTMLElement) {
  const all = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-page-dots] [data-dot]"),
  ];
  return {
    count: all.length,
    active: all.findIndex(d => d.hasAttribute("data-dot-active")),
  };
}

// Eight Challenges deal evenly as 4 and 4 (#504).
const PAGE_1 = [
  "Elden Ring",
  "Super Mario 64",
  "Cuphead",
  "Celeste",
];
const PAGE_2 = [
  "Dark Souls III",
  "Hollow Knight",
  "Hades",
  "Tetris Effect",
];

export const Frame18cPage1Of2: Story = {
  name: "18c Page 1 of 2",
  // The prototype's `pages`: the active dot 65% full, with 3.5 s of its 10 s to go, held still for the picture.
  render: overlayFrame(PAGES_WINNIE, "busy", () => ({
    page: 0,
    turn: 0,
    fill: { from: 0.65, ms: 0 },
  })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByText("3 / 8 won")).toBeVisible();
    // Four rows in the Workspace's order: Pinned, open, then Won; Elden Ring runs, and is first because it is Pinned.
    expect(gamesOnShow(canvasElement)).toEqual(PAGE_1);
    expect(dots(canvasElement)).toEqual({ count: 2, active: 0 });
    const fill = canvasElement.querySelector<HTMLElement>("[data-dot-fill]")!;
    expect(fill.getBoundingClientRect().width).toBeCloseTo(48 * 0.65, 0);
    await picture(canvasElement);
  },
};

/** The flip story's pages, which its play turns. */
const flipPaging = ref<OverlayFramePaging>({ page: 0, turn: 0, fill: null });

export const PageFlip: Story = {
  name: "Page flip",
  render: () => {
    flipPaging.value = {
      page: 0,
      turn: 0,
      fill: { from: 0, ms: 10_000 },
    };
    return overlayFrame(PAGES_WINNIE, "busy", () => flipPaging.value)();
  },
  async play({ canvasElement, step }) {
    await restingCard(canvasElement);
    expect(gamesOnShow(canvasElement)).toEqual(PAGE_1);

    await step("the active dot fills over the page's 10 s, also under reduced motion on the Overlay", async () => {
      const fill = canvasElement.querySelector<HTMLElement>("[data-dot-fill]")!;
      const [filling] = fill.getAnimations();
      expect(filling?.effect?.getComputedTiming().duration).toBe(10_000);
    });

    await step("the card flips to page 2: the rows on show leave, the next four arrive, the second dot is active", async () => {
      const leaving = canvasElement.querySelector<HTMLElement>("[data-row]")!;
      flipPaging.value = {
        page: 1,
        turn: 1,
        fill: { from: 0, ms: 0 },
      };
      // The rows on show stay while they flip out (or fade, under reduced motion), then make way.
      await waitFor(() => expect(leaving.getAnimations().length).toBeGreaterThan(0));
      expect(gamesOnShow(canvasElement)).toEqual(PAGE_1);
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(PAGE_2));
      const arriving = canvasElement.querySelector<HTMLElement>("[data-row]")!;
      expect(arriving.getAnimations().length).toBeGreaterThan(0);
      expect(dots(canvasElement)).toEqual({ count: 2, active: 1 });
    });

    await step("a page that changes without a flip changes in place", async () => {
      flipPaging.value = {
        page: 0,
        turn: 1,
        fill: { from: 0, ms: 0 },
      };
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(PAGE_1));
      flipPaging.value = {
        page: 1,
        turn: 1,
        fill: { from: 0, ms: 0 },
      };
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(PAGE_2));
    });
    await picture(canvasElement);
  },
};

/** The uneven story's pages, which its play turns. */
const unevenPaging = ref<OverlayFramePaging>({ page: 0, turn: 0, fill: null });

export const UnevenPages: Story = {
  name: "Uneven pages",
  // Seven Challenges deal as 4 and 3 (#504); the card is as tall as its fullest page on both.
  render: () => {
    unevenPaging.value = {
      page: 0,
      turn: 0,
      fill: { from: 0, ms: 0 },
    };
    return overlayFrame(UNEVEN_PAGES_WINNIE, "busy", () => unevenPaging.value)();
  },
  async play({ canvasElement, step }) {
    await restingCard(canvasElement);
    const frame = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!;
    const list = canvasElement.querySelector<HTMLElement>("[data-rows]")!;
    expect(gamesOnShow(canvasElement)).toEqual(PAGE_1);
    expect(dots(canvasElement)).toEqual({ count: 2, active: 0 });
    const height = frame.getBoundingClientRect().height;

    await step("page 2 holds three rows at the top, and the card keeps its height", async () => {
      unevenPaging.value = {
        page: 1,
        turn: 1,
        fill: { from: 0, ms: 0 },
      };
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(["Dark Souls III", "Hollow Knight", "Hades"]));
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
      expect(frame.getBoundingClientRect().height).toBeCloseTo(height, 0);
      const rows = [
        ...list.querySelectorAll<HTMLElement>("[data-row]"),
      ];
      const listBox = list.getBoundingClientRect();
      // The rows sit at the top; the free room of the fourth row is below them, above the dots.
      expect(rows[0]!.getBoundingClientRect().top).toBeCloseTo(listBox.top, 0);
      expect(listBox.bottom - rows[2]!.getBoundingClientRect().bottom).toBeGreaterThan(60);
    });
    await picture(canvasElement);
  },
};

export const Frame18dJustWon: Story = {
  name: "18d A Challenge just Won",
  // The prototype's `won`: Elden Ring Won on page 1, its stamp held, the dot's fill frozen where the rotation paused.
  render: overlayFrame(JUST_WON_WINNIE, "busy", () => ({
    page: 0,
    turn: 0,
    fill: { from: 0.4, ms: 0 },
    stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
  })),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    const stamp = canvasElement.querySelector<HTMLElement>("[data-won-stamp]")!;
    // B05 has landed, or under reduced motion its calm fade.
    await Promise.all(stamp.getAnimations().map(a => a.finished));
    expect(within(stamp).getByText("WON!")).toBeVisible();
    expect(within(stamp).getByText("WON · Elden Ring")).toBeVisible();
    // Over the card, in its middle, turned 8° to the left, and no live region: the Overlay announces nothing.
    const cardBox = canvasElement.querySelector<HTMLElement>("[data-overlay-card]")!.getBoundingClientRect();
    const stampBox = stamp.getBoundingClientRect();
    expect((stampBox.left + stampBox.right) / 2).toBeCloseTo((cardBox.left + cardBox.right) / 2, 0);
    expect((stampBox.top + stampBox.bottom) / 2).toBeCloseTo((cardBox.top + cardBox.bottom) / 2, 0);
    const turn = new DOMMatrix(getComputedStyle(stamp).transform);
    expect(Math.atan2(turn.b, turn.a) * 180 / Math.PI).toBeCloseTo(-8, 3);
    expect(canvas.queryByRole("status")).toBeNull();

    // The pill counts the Won, the Total has stopped, and the row is Won in the slot it had while it ran.
    expect(canvas.getByText("4 / 8 won")).toBeVisible();
    expect(canvas.getByRole("timer", { name: "Total Timer" })).toHaveAttribute("data-state", "paused");
    expect(gamesOnShow(canvasElement)).toEqual(PAGE_1);
    expect(canvas.getAllByRole("listitem")[0]).toHaveAttribute("data-state", "won");
    await picture(canvasElement);
  },
};

/** Elden Ring waits for its stamp, its row still open. */
const WAITING: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: null,
  queue: [JUST_WON_ID],
};

/** The stamp story's pages and stamp, which its play moves on. */
const stampPaging = ref<OverlayFramePaging>(WAITING);

/**
 * Moves the stamp story on to a phase of Elden Ring's stamp, or past it.
 * @param phase the stamp's phase, or null once it has left
 */
function stampPhase(phase: "show" | "leave" | null) {
  stampPaging.value = {
    page: 0,
    turn: 0,
    fill: null,
    stamp: phase && { id: JUST_WON_ID, phase, until: 0 },
  };
}

const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-row="${id}"]`)!;
const stampOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-won-stamp]");

export const WonStamp: Story = {
  name: "Won stamp",
  render: () => {
    stampPaging.value = WAITING;
    return overlayFrame(JUST_WON_SINGLE_PAGE_WINNIE, "busy", () => stampPaging.value)();
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    const card = await restingCard(canvasElement);
    const AFTER = [
      "Super Mario 64",
      "Cuphead",
      "Elden Ring",
      "Hollow Knight",
      "Hades",
    ];
    const BEFORE = [
      "Elden Ring",
      "Super Mario 64",
      "Cuphead",
      "Hollow Knight",
      "Hades",
    ];

    await step("a Won that waits for its stamp is still open and not counted", async () => {
      expect(gamesOnShow(canvasElement)).toEqual(BEFORE);
      expect(rowOf(canvasElement, JUST_WON_ID)).toHaveAttribute("data-state", "open");
      expect(canvas.getByText("2 / 5 won")).toBeVisible();
      expect(stampOf(canvasElement)).toBeNull();
    });

    await step("the stamp lands: the card hops, the row jellies with its fountain, the pill rolls", () => withMotion("full", async () => {
      const before = particleCount();
      stampPhase("show");
      await waitFor(() => expect(stampOf(canvasElement)).not.toBeNull());
      const stamp = stampOf(canvasElement)!;
      expect(stamp).toHaveTextContent("WON · Elden Ring");
      const row = rowOf(canvasElement, JUST_WON_ID);
      // The row is Won, in the slot it had.
      expect(row).toHaveAttribute("data-state", "won");
      expect(gamesOnShow(canvasElement)).toEqual(BEFORE);
      const pill = canvas.getByText("3 / 5 won");
      // B05: the stamp comes down from 2.4 times its size over --dur-stamp.
      const [landing] = stamp.getAnimations();
      expect(landing?.effect?.getComputedTiming().duration).toBe(900);
      expect(card.getAnimations().length).toBeGreaterThan(0);
      expect(row.getAnimations().length).toBeGreaterThan(0);
      expect(pill.getAnimations().length).toBeGreaterThan(0);
      expect(particleCount()).toBeGreaterThan(before);

      stampPhase("leave");
      await waitFor(() => expect(stamp.getAnimations().some(a => a.effect?.getComputedTiming().duration === 240)).toBe(true));
      // The row holds its slot until the stamp has left.
      expect(gamesOnShow(canvasElement)).toEqual(BEFORE);

      stampPhase(null);
      await waitFor(() => expect(stampOf(canvasElement)).toBeNull());
      // Then it travels down to the Won Group (R17).
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(AFTER));
      expect(rowOf(canvasElement, JUST_WON_ID).getAnimations().length).toBeGreaterThan(0);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));

    await step("under reduced motion the stamp fades in: no hop, no jelly, no particles, and the row changes place", () => withMotion("reduce", async () => {
      stampPaging.value = WAITING;
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(BEFORE));
      const before = particleCount();
      stampPhase("show");
      await waitFor(() => expect(stampOf(canvasElement)).not.toBeNull());
      const stamp = stampOf(canvasElement)!;
      const fades = stamp.getAnimations();
      expect(fades).toHaveLength(1);
      expect(fades[0]!.effect?.getComputedTiming().duration).toBe(240);
      expect((fades[0]!.effect as KeyframeEffect).getKeyframes().map(k => k.opacity)).toEqual(["0", "1"]);
      expect(card.getAnimations()).toHaveLength(0);
      expect(rowOf(canvasElement, JUST_WON_ID).getAnimations()).toHaveLength(0);
      expect(particleCount()).toBe(before);
      expect(canvas.getByText("3 / 5 won")).toBeVisible();

      stampPhase("leave");
      stampPhase(null);
      await waitFor(() => expect(stampOf(canvasElement)).toBeNull());
      await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(AFTER));
      expect(rowOf(canvasElement, JUST_WON_ID).getAnimations()).toHaveLength(0);
    }));

    stampPhase(null);
    await waitFor(() => expect(gamesOnShow(canvasElement)).toEqual(AFTER));
    await picture(canvasElement);
  },
};

/** The Complete banner's element that C03 drops in, or null while it does not show. */
const bannerOf = (canvasElement: HTMLElement) => canvasElement.querySelector<HTMLElement>("[data-complete-banner]");

/** Frame 18e before its moment: every Challenge Won, Elden Ring's stamp still to come, its row open. */
const BEFORE_COMPLETE: OverlayFramePaging = {
  page: 0,
  turn: 0,
  fill: { from: 0.4, ms: 0 },
  queue: [JUST_WON_ID],
};

/** The 18e story's pages, stamp and entrance, which its play moves on. */
const completePaging = ref<OverlayFramePaging>(BEFORE_COMPLETE);

/**
 * Plays the last Won of the Winnie as the paging does: its stamp shows, leaves, and the Complete entrance begins.
 * @param canvasElement the story's canvas
 * @returns the banner, once it shows
 */
async function completeTheWinnie(canvasElement: HTMLElement) {
  completePaging.value = BEFORE_COMPLETE;
  await waitFor(() => expect(bannerOf(canvasElement)).toBeNull());
  completePaging.value = {
    ...BEFORE_COMPLETE,
    queue: [],
    stamp: { id: JUST_WON_ID, phase: "show", until: 0 },
  };
  await waitFor(() => expect(stampOf(canvasElement)).not.toBeNull());
  // No banner while the stamp shows.
  expect(bannerOf(canvasElement)).toBeNull();
  completePaging.value = { ...BEFORE_COMPLETE, queue: [], entrance: true };
  await waitFor(() => expect(bannerOf(canvasElement)).not.toBeNull());
  return bannerOf(canvasElement)!;
}

/**
 * The checks of the resting Complete of frames 18e and 18f: the banner and its line, the trophy pill and Total, the
 * keyline.
 * @param canvasElement the story's canvas
 */
function restingComplete(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const banner = bannerOf(canvasElement)!;
  expect(within(banner).getByText("Complete!")).toBeVisible();
  expect(within(banner).getByText("Every Challenge Won · 8 / 8 won")).toBeVisible();
  // 24px over the card, centred on it, and no live region: the Overlay announces nothing.
  const cardBox = canvasElement.querySelector<HTMLElement>("[data-pose=\"card-enter\"]")!.getBoundingClientRect();
  const bannerBox = banner.getBoundingClientRect();
  expect(cardBox.top - bannerBox.bottom).toBeCloseTo(24, 0);
  expect((bannerBox.left + bannerBox.right) / 2).toBeCloseTo((cardBox.left + cardBox.right) / 2, 0);
  expect(canvas.queryByRole("status")).toBeNull();
  const pill = canvasElement.querySelector<HTMLElement>("[data-won-pill]")!;
  expect(pill).toHaveTextContent("8 / 8 won");
  // The pill turns the banner's Butter.
  expect(getComputedStyle(pill).backgroundColor).toBe(getComputedStyle(banner.firstElementChild!).backgroundColor);
  expect(canvas.getByRole("timer", { name: "Total Timer" })).toHaveAttribute("data-state", "complete");
  expect(canvasElement.querySelector("[data-complete-glow]")).not.toBeNull();
}

export const Frame18eCompleteEntrance: Story = {
  name: "18e Complete, entrance",
  // The prototype's `complete-in`: Elden Ring's stamp, then C03 once it has left. The picture is where C03 lands.
  render: () => {
    completePaging.value = BEFORE_COMPLETE;
    return overlayFrame(COMPLETE_OVERLAY_WINNIE, "busy", () => completePaging.value)();
  },
  async play({ canvasElement, step }) {
    const card = await restingCard(canvasElement);

    await step("the last Won's stamp, then C03: the banner drops, the card jellies, the Total's digits wave, cannons and rain", () => withMotion("full", async () => {
      const before = particleCount();
      const banner = await completeTheWinnie(canvasElement);
      expect(stampOf(canvasElement)).toBeNull();
      // The banner drops from 220px above over --dur-land × 1.5, and the rotation stays held until it has landed.
      const [drop] = banner.getAnimations();
      expect(drop?.effect?.getComputedTiming().duration).toBe(900);
      expect((drop?.effect as KeyframeEffect).getKeyframes()[0]?.transform).toBe("translateY(-220px) rotate(-12deg)");
      expect(card.getAnimations().length).toBeGreaterThan(0);
      const digits = [
        ...card.querySelectorAll<HTMLElement>("[data-digits] [data-pos]"),
      ];
      expect(digits.some(d => d.getAnimations().length > 0)).toBe(true);
      // Two cannons from the card's top corners and the rain over the whole source.
      expect(particleCount()).toBeGreaterThan(before);
      const rain = [
        ...document.querySelectorAll<HTMLElement>("[data-particle-layer] > *"),
      ].filter(p => p.style.top === "-40px");
      expect(rain.length).toBeGreaterThan(0);
      await Promise.all(animations().filter(a => !isLoop(a)).map(a => a.finished.catch(() => {})));
    }));

    await step("under reduced motion the banner fades in: no jelly, no wave, no particles", () => withMotion("reduce", async () => {
      const before = particleCount();
      const banner = await completeTheWinnie(canvasElement);
      const fades = banner.getAnimations();
      expect(fades).toHaveLength(1);
      expect(fades[0]!.effect?.getComputedTiming().duration).toBe(240);
      expect((fades[0]!.effect as KeyframeEffect).getKeyframes().map(k => k.opacity)).toEqual(["0", "1"]);
      expect(card.getAnimations()).toHaveLength(0);
      expect(particleCount()).toBe(before);
      await Promise.all(fades.map(a => a.finished));
    }));

    if (!bannerOf(canvasElement))
      await completeTheWinnie(canvasElement);
    restingComplete(canvasElement);
    await picture(canvasElement);
  },
};

export const Frame18fCompleteSustained: Story = {
  name: "18f Complete, sustained",
  // The prototype's `complete`: a load of the Complete Winnie, on page 1 of 2, with no entrance.
  render: overlayFrame(COMPLETE_OVERLAY_WINNIE),
  async play({ canvasElement, step }) {
    await restingCard(canvasElement);
    restingComplete(canvasElement);
    expect(gamesOnShow(canvasElement)).toHaveLength(4);
    expect(dots(canvasElement).count).toBe(2);
    const banner = bannerOf(canvasElement)!;
    const sparkles = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-sparkle]"),
    ];
    expect(sparkles).toHaveLength(4);

    await step("C04: the banner wobbles, the keyline breathes, four sparkles twinkle, the gloss sweeps, and no particles", () => withMotion("full", async () => {
      // A load plays no entrance.
      expect(banner.getAnimations().filter(a => !isLoop(a))).toHaveLength(0);
      expect(particleCount()).toBe(0);
      const loops = await runningLoops(canvasElement);
      const names = (el: Element | null) => loops.filter(a => (a.effect as KeyframeEffect).target === el).length;
      expect(names(banner.firstElementChild)).toBe(1);
      expect(names(canvasElement.querySelector("[data-complete-glow]")!.firstElementChild)).toBe(1);
      expect(sparkles.every(s => names(s) === 1)).toBe(true);
      expect(sparkles.every(s => getComputedStyle(s).display !== "none")).toBe(true);
    }));

    await step("under reduced motion the calm Complete stands: banner and keyline, no loops, no sparkles, no sweep", () => withMotion("reduce", async () => {
      await waitFor(async () => expect(await runningLoops(canvasElement)).toHaveLength(0));
      expect(banner).toBeVisible();
      expect(sparkles.every(s => getComputedStyle(s).display === "none")).toBe(true);
      expect(canvasElement.querySelector("[data-complete-glow]")).not.toBeNull();
    }));

    await picture(canvasElement);
  },
};

export const NoChallenges: Story = {
  name: "No Challenges",
  render: overlayFrame(EMPTY_OVERLAY_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await restingCard(canvasElement);
    expect(canvas.getByRole("heading", { name: "Speedrun Saturday" })).toBeVisible();
    expect(canvas.getByText("No Challenges yet")).toBeVisible();
    expect(canvas.getByText("0 / 0 won")).toBeVisible();
    expect(canvas.getByRole("timer", { name: "Total Timer" }).querySelector("[data-digits]")).toHaveTextContent("00:00");
    expect(canvas.queryByRole("list")).toBeNull();
    await picture(canvasElement);
  },
};

/** The Winnie the Given up story's card shows: a play picks it up again and gives it up anew. */
const givenUpShown = ref<OverlayFixtureWinnie>(GIVEN_UP_OVERLAY_WINNIE);

/**
 * The header's parts, in order: the name, the Given up chip and the won-count pill.
 * @param canvasElement the story's canvas
 * @returns each part's kind
 */
function headerParts(canvasElement: HTMLElement): string[] {
  const header = within(canvasElement).getByRole("heading", { level: 1 }).parentElement!;
  return [...header.children].map(c => c.hasAttribute("data-given-up-chip")
    ? "given up"
    : c.hasAttribute("data-won-pill")
      ? "pill"
      : c.tagName);
}

// Frame 23e (spec #165, #723): a Given up Winnie's Total well has a Mist disc with the flag and Mist digits, and the
// card's chip slot says "Given up" in words, popping in as the offline chip does. Nothing else changes: no stamp, banner
// or particles, and the rows show their stopped times with sleeping Faces. Picked up again, the chip goes and the well
// shows Paused.
export const Frame23eGivenUp: Story = {
  name: "23e Given up",
  render: () => {
    givenUpShown.value = GIVEN_UP_OVERLAY_WINNIE;
    return () => h(overlayFrame(givenUpShown.value));
  },
  async play({ canvasElement, step }) {
    const canvas = within(canvasElement);
    // The card speaks its Owner's language, English here, whatever the story's (#545).
    const t = speaking("en");
    await restingCard(canvasElement);
    const chip = () => canvasElement.querySelector<HTMLElement>("[data-given-up-chip]");
    const timer = () => canvas.getByRole("timer", {
      name: t("overlay.totalTimer"),
    });

    expect(headerParts(canvasElement)).toEqual(["H1", "given up", "pill"]);
    expect(chip()).toHaveTextContent(t("common.givenUp"));
    expect(chip()!.querySelector("svg")).not.toBeNull();
    expect(getComputedStyle(chip()!).fontSize).toBe("20px");
    expect(timer()).toHaveAttribute("data-state", "givenUp");
    expect(getComputedStyle(timer().querySelector("[data-digits] [data-pos='0']")!).color).toBe(colourOf("--color-gone-text"));
    expect(getComputedStyle(timer().querySelector("[data-disc]")!).backgroundColor).toBe(colourOf("--color-gone-surface", "backgroundColor"));
    // Nothing else: every Face is Glum, Won ones included (32d), its tear still, and there is no banner, stamp or particle.
    const rows = canvas.getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.querySelector<HTMLElement>("[data-face]")!.dataset.mood).toBe("glum");
      expect(row.querySelector<HTMLElement>("[data-face-accent]")!.getAnimations()).toHaveLength(0);
    }
    expect(canvasElement.querySelector("[data-complete-banner]")).toBeNull();
    expect(particleCount()).toBe(0);

    await step("picked up again, the chip goes and the well shows Paused", async () => {
      givenUpShown.value = { ...GIVEN_UP_OVERLAY_WINNIE, givenUpAt: null };
      await waitFor(() => expect(chip()).toBeNull());
      expect(timer()).toHaveAttribute("data-state", "paused");
    });

    await step("under reduced motion the chip appears without its pop", () => withMotion("reduce", async () => {
      givenUpShown.value = GIVEN_UP_OVERLAY_WINNIE;
      await waitFor(() => expect(chip()).not.toBeNull());
      await frames(3);
      expect(chip()!.getAnimations({ subtree: true })).toHaveLength(0);
      givenUpShown.value = { ...GIVEN_UP_OVERLAY_WINNIE, givenUpAt: null };
      await waitFor(() => expect(chip()).toBeNull());
    }));

    await step("given up anew, the chip scale-pops in", () => withMotion("full", async () => {
      givenUpShown.value = GIVEN_UP_OVERLAY_WINNIE;
      await waitFor(() => expect(chip()).not.toBeNull());
      const [pop] = chip()!.getAnimations();
      expect(pop).toBeDefined();
      await pop!.finished;
    }));

    await picture(canvasElement);
  },
};

// Frame 23e's chip in German (#545: the card speaks its Owner's language).
export const Frame23eGivenUpGerman: Story = {
  name: "23e Given up, German",
  render: overlayFrame(GIVEN_UP_OVERLAY_WINNIE, "busy", undefined, {}, "de"),
  async play({ canvasElement }) {
    await restingCard(canvasElement);
    expect(canvasElement.querySelector("[data-given-up-chip]")).toHaveTextContent(speaking("de")("common.givenUp"));
    await picture(canvasElement);
  },
};
