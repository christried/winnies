import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge } from "../support/run-fixtures";
import type { RowGauntlet } from "../support/run-rows";
import { expect, within } from "storybook/test";
import { h } from "vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList, moodOf, rowOf } from "../support/run-rows";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// The rows of a Gauntlet (spec #698, #735, frame 25d): each row reads the current Run first, its Losses and its time
// large with their totals across all Runs small under them, in a timer column of 128px; its Face reads the Run's time,
// so Celeste, with time in total but none in Run 4, is Ready. With Lives Per Challenge each row has its own Lives pill.
// The Loss that would be the Reset wears the danger ring and says that it ends the Run. On a phone the totals and the
// pill take a line of their own. The rows are the app's `ChallengeRow` by the app's Gauntlet rule (`challengeList`).

const meta = {
  title: "Run/Gauntlet rows",
  decorators: [withMotionSurface],
  // The clock barely moves: the timers stay on their fixtures' time.
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** `h:mm:ss` as seconds, for reading the frame's times. */
const hms = (hours: number, minutes: number, seconds: number) => (hours * 60 + minutes) * 60 + seconds;

/**
 * A row of frame 25d: its time and Losses in total and in Run 4.
 * @param n its place
 * @param fields its game and status
 * @param total its time in all Runs
 * @param run its time in Run 4
 * @param losses its Losses in all Runs
 * @param runLosses its Losses in Run 4
 * @returns the row
 */
function row(n: number, fields: Partial<FixtureChallenge> & Pick<FixtureChallenge, "game">, total: number, run: number, losses: number, runLosses: number): FixtureChallenge {
  return challenge(40 + n, SAMPLE_WINNIE.id, {
    status: "active",
    accumulatedSeconds: total,
    runStartSeconds: total - run,
    losses,
    runLosses,
    ...fields,
  });
}

/**
 * Frame 25d's four rows, with each Challenge's Losses in Run 4.
 * @param runLosses Elden Ring's, Mario's, Celeste's and Cuphead's
 * @returns the rows
 */
function rowsOfRun4(runLosses: readonly [number, number, number, number]): FixtureChallenge[] {
  const [elden, mario, celeste, cuphead] = runLosses;
  return [
    row(0, { game: "Elden Ring", spec: "Malenia, no summons", pinned: true }, hms(3, 12, 44), hms(0, 41, 20), 7 + elden, elden),
    row(1, {
      game: "Super Mario 64",
      spec: "All stars",
      target: 120,
      count: 87,
    }, hms(4, 1, 10), hms(0, 26, 52), 3 + mario, mario),
    row(2, { game: "Celeste", spec: "Farewell, golden strawberry" }, hms(1, 12, 40), 0, 2 + celeste, celeste),
    row(3, { game: "Cuphead", spec: "Expert, every boss", status: "won" }, hms(1, 48, 2), hms(0, 18, 5), 4 + cuphead, cuphead),
  ];
}

/** Shared, 3 Lives, Elden Ring has lost two in Run 4: the last Life is left, so every Open row's Loss would be the Reset. */
const SHARED: RowGauntlet = {
  gameMode: "gauntlet",
  lives: 3,
  livesPerChallenge: false,
  runNumber: 4,
  challenges: rowsOfRun4([2, 0, 0, 0]),
};

/** Per Challenge, 3 each: Elden Ring on its last. */
const PER_CHALLENGE: RowGauntlet = {
  gameMode: "gauntlet",
  lives: 3,
  livesPerChallenge: true,
  runNumber: 4,
  challenges: rowsOfRun4([2, 0, 1, 1]),
};

/** Per Challenge, 8 each: one shield and the number. */
const PER_CHALLENGE_MANY: RowGauntlet = {
  ...PER_CHALLENGE,
  lives: 8,
  challenges: rowsOfRun4([7, 0, 1, 1]),
};

/**
 * The rows of a Gauntlet on a story page.
 * @param title the page's heading
 * @param gauntlets the Gauntlets whose rows show, one list each
 * @returns the render function
 */
function rowsPage(title: string, gauntlets: readonly RowGauntlet[]) {
  return () => () => page(title, h("div", {
    style: "max-width:1080px;padding-top:12px;display:flex;flex-direction:column;gap:40px",
  }, gauntlets.map(gauntlet => challengeList(gauntlet.challenges, "paused", { gauntlet }))));
}

/**
 * The Loss counter of a row.
 * @param item the row's list item
 * @returns its button
 */
const counterOf = (item: HTMLElement) => item.querySelector<HTMLElement>("[data-loss-counter] button")!;

/**
 * Frame 25d's numbers: the Run's Losses and time large with their totals, and the Face that reads the Run's time.
 * @param canvasElement the story's canvas
 */
function expectRunAndTotals(canvasElement: HTMLElement) {
  const elden = rowOf(canvasElement, "Elden Ring");
  expect(counterOf(elden)).toHaveAccessibleName(t("ui.lossCounter.recordForRun", { subject: "Elden Ring", count: 2, total: 9 }, 2));
  expect(within(elden).getByRole("timer")).toHaveTextContent("0:41:20");
  expect(counterOf(rowOf(canvasElement, "Cuphead"))).toHaveAccessibleName(t("ui.lossCounter.lockedForRun", { subject: "Cuphead", count: 0, total: 4 }, 0));

  // Celeste has time in total but none in Run 4: Ready, and her timer reads as never started in the Run
  const celeste = rowOf(canvasElement, "Celeste");
  expect(moodOf(celeste)).toBe("ready");
  expect(within(celeste).getByRole("timer")).toHaveTextContent("00:00");
  expect(moodOf(elden)).toBe("snooze");
}

/**
 * The desktop's timer column: 16px wider than a Standard Winnie's, for the total under the timer.
 * @param canvasElement the story's canvas
 */
function expectWideTimerColumn(canvasElement: HTMLElement) {
  const grid = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-mid] > div")!;
  expect(getComputedStyle(grid).gridTemplateColumns.split(" ")).toContain("128px");
}

export const RowsShared: Story = {
  name: "25d Rows of a Gauntlet, Shared",
  render: rowsPage("Rows of a Gauntlet", [SHARED]),
  async play({ canvasElement }) {
    expectRunAndTotals(canvasElement);
    expectWideTimerColumn(canvasElement);
    const elden = rowOf(canvasElement, "Elden Ring");
    expect(within(elden).getByText(t("workspace.row.lossesTotal", { count: 9 }))).toBeVisible();
    expect(elden.querySelector("[data-time-total]")).toHaveTextContent(t("workspace.row.timeTotal", { time: "3:12:44" }));
    expect(elden.querySelector("[data-row-totals]")).not.toBeVisible();

    // One Life left: every Open row's Loss would end Run 4; the Won row's is locked
    for (const game of ["Elden Ring", "Super Mario 64", "Celeste"]) {
      expect(counterOf(rowOf(canvasElement, game))).toHaveAccessibleDescription(t("workspace.reset.endsRun", { run: 4 }));
      expect(counterOf(rowOf(canvasElement, game))).toHaveAttribute("data-ends-run", "4");
    }
    expect(counterOf(rowOf(canvasElement, "Cuphead"))).not.toHaveAttribute("data-ends-run");
    // Shared: no row has Lives of its own
    expect(canvasElement.querySelector("[data-life-pill]")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const RowsPerChallenge: Story = {
  name: "25d Rows of a Gauntlet, Per Challenge",
  render: rowsPage("Rows of a Gauntlet, Lives Per Challenge", [PER_CHALLENGE, PER_CHALLENGE_MANY]),
  async play({ canvasElement }) {
    const [three, eight] = [
      ...canvasElement.querySelectorAll<HTMLElement>("ul"),
    ];
    const pill = (list: HTMLElement, game: string) => rowOf(list, game).querySelector<HTMLElement>("[data-life-pill]")!;

    // 3 each: Elden Ring on its last, in Cherry with its tag; the others their shields and the number
    expect(pill(three!, "Elden Ring")).toHaveAccessibleName(t("ui.lives.label", { left: 1, lives: 3 }, 3));
    expect(within(pill(three!, "Elden Ring")).getByText(t("ui.lives.lastLife"))).toBeVisible();
    expect(pill(three!, "Super Mario 64")).toHaveAccessibleName(t("ui.lives.label", { left: 3, lives: 3 }, 3));
    expect(pill(three!, "Celeste")).toHaveTextContent(t("ui.lives.short", { left: 2, lives: 3 }));
    expect([
      ...pill(three!, "Celeste").querySelectorAll("[data-shield]"),
    ].map(s => s.getAttribute("data-shield"))).toEqual(["full", "full", "lost"]);
    // Only the row on its last Life would end the Run
    expect(counterOf(rowOf(three!, "Elden Ring"))).toHaveAccessibleDescription(t("workspace.reset.endsRun", { run: 4 }));
    expect(counterOf(rowOf(three!, "Celeste"))).not.toHaveAttribute("data-ends-run");

    // 8 each: one shield and the number
    expect(pill(eight!, "Super Mario 64").querySelectorAll("[data-shield]")).toHaveLength(1);
    expect(pill(eight!, "Super Mario 64")).toHaveTextContent(t("ui.lives.short", { left: 8, lives: 8 }));
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25d-phone): the totals and the Lives pill take a line of their own between the game and the play bar, and
// the heart shows the Run's Losses.
export const RowsPhone: Story = {
  name: "25d Rows of a Gauntlet, phone",
  parameters: PHONE,
  render: rowsPage("Rows of a Gauntlet, on a phone", [SHARED, PER_CHALLENGE]),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const [shared, perChallenge] = [
      ...canvasElement.querySelectorAll<HTMLElement>("ul"),
    ];
    expectRunAndTotals(shared!);
    const elden = rowOf(shared!, "Elden Ring");
    const totals = elden.querySelector<HTMLElement>("[data-row-totals]")!;
    expect(totals).toBeVisible();
    expect(totals).toHaveTextContent(t("workspace.row.totals", { time: "3:12:44", count: 9 }, 9));
    expect(elden.querySelector("[data-time-total]")).not.toBeVisible();

    // The line sits between the game and the play bar
    const game = elden.querySelector<HTMLElement>("[data-name]")!.getBoundingClientRect();
    const timer = within(elden).getByRole("timer").getBoundingClientRect();
    expect(totals.getBoundingClientRect().top).toBeGreaterThanOrEqual(game.bottom - 1);
    expect(totals.getBoundingClientRect().bottom).toBeLessThanOrEqual(timer.top + 1);

    // Per Challenge, the pill is on that line
    const pill = rowOf(perChallenge!, "Elden Ring").querySelector<HTMLElement>("[data-row-totals] [data-life-pill]");
    expect(pill).toBeVisible();
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};
