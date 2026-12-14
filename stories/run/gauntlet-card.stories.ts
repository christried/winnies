import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import { STATE_PILLS } from "../../app/utils/state-pill";
import { finish, parkPointer } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "../support/run-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { pageWithoutCaret } from "../support/ui-kit";
import { HoldClock } from "../support/winniebert-picture";
import { t } from "../support/words";

// The card of a Gauntlet (spec #698, frames 33a–33c, #801): under the name, the Gauntlet chip, the Run it is in and its
// Lives, Shared as shields with the number, Per Challenge named with no pool. The last Life turns Cherry with its tag.
// As compact as a Standard card: the progress bottom left, and one well whose big clock is this Run's time ("This Run"),
// with the Total Timer small under it ("Total 14:32:07"). On a phone the chips sit beside Winniebert under the name and
// the Lives take a line of their own. A Standard Winnie's card has none of it. The card is the product's `WinnieSummary`
// from a fixture Winnie (`summaryHarness`); the clock is frozen, so every timer holds.

const meta = {
  title: "Run/Gauntlet card",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The sample Winnie as a Gauntlet in a Run, its Losses in the Run on the first Challenges.
 * @param run the Run's number
 * @param lives its Lives
 * @param runLosses the first Challenges' Losses in the Run, in list order
 * @param livesPerChallenge whether the Lives are Per Challenge
 * @returns the Winnie
 */
function gauntlet(run: number, lives: number, runLosses: number[], livesPerChallenge = false): FixtureRunWinnie {
  return {
    ...SAMPLE_WINNIE,
    gameMode: "gauntlet",
    lives,
    livesPerChallenge,
    runNumber: run,
    // The Run began an hour into the Total Timer
    runStartSeconds: 3600,
    challenges: SAMPLE_CHALLENGES.map((challenge, index) => ({
      ...challenge,
      runLosses: runLosses[index] ?? 0,
      losses: (runLosses[index] ?? 0) + challenge.losses,
    })),
  };
}

/** Run 1 of a Gauntlet that was never started (frame 33a's first card): every timer at zero. */
const NOT_STARTED: FixtureRunWinnie = {
  ...gauntlet(1, 5, []),
  totalAccumulatedSeconds: 0,
  totalRunningSince: null,
  runStartSeconds: 0,
  challenges: SAMPLE_CHALLENGES.map(challenge => ({
    ...challenge,
    status: "active",
    pinned: false,
    count: 0,
    accumulatedSeconds: 0,
    runningSince: null,
  })),
};

/** Frames 33a–33c's cards and 25c's other cases, top to bottom. */
const CARDS = [
  NOT_STARTED,
  gauntlet(4, 5, [2]),
  gauntlet(4, 5, [3, 1]),
  gauntlet(7, 1, []),
  gauntlet(2, 50, [10, 3]),
  gauntlet(4, 3, [1, 2], true),
  SAMPLE_WINNIE,
];

/**
 * Cards on a story page, as wide as the Workspace's column: on a phone, the page's 16px from each edge (the default
 * layout's), where the story page keeps 24px.
 * @param title the page's heading
 * @param phone whether the story is a phone's
 * @returns the render function
 */
function cardsPage(title: string, phone = false) {
  return () => h(HoldClock, null, () => pageWithoutCaret(title, h("div", {
    style: `box-sizing:border-box;width:${phone ? "calc(100% + 16px);margin-inline:-8px" : "100%"};max-width:1080px;display:flex;flex-direction:column;gap:24px`,
  }, CARDS.map(winnie => h(summaryHarness(winnie))))));
}

/**
 * The timer of a card by its name.
 * @param card the card
 * @param name the timer's accessible name, from the message files
 * @returns the timer
 */
function timerOf(card: HTMLElement, name: string) {
  return within(card).getByRole("timer", {
    name: new RegExp(`^${name}`),
  });
}

/**
 * Checks the cards: each Gauntlet's chip, Run and Lives, its one well with this Run's time big and the Total Timer small
 * under it, and the Standard card without any of it, as compact as the Gauntlet's.
 * @param canvasElement the story's canvas
 */
function expectCards(canvasElement: HTMLElement) {
  const [notStarted, threeOfFive, lastOfFive, oneLife, many, perChallenge, standard] = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
  ];
  // The pool's Lives, one image named as the message files say it ("3 of 5 Lives left")
  const lives = (card: HTMLElement, left: number, of: number) => within(card).getByRole("img", {
    name: t("ui.lives.label", { left, lives: of }, of),
  });

  // The chip and the Run, under the name.
  const card = within(threeOfFive!);
  expect(card.getByText(t("workspace.summary.gauntlet.chip"))).toBeVisible();
  expect(card.getByText(t("workspace.summary.gauntlet.run", { run: 4 }))).toBeVisible();
  // The Run chip opens Runs (#736), and its name says so
  expect(card.getByRole("button", {
    name: t("runs.chip", { run: 4 }),
  })).toBeVisible();
  const name = card.getByRole("heading", { level: 1 });
  const chip = card.getByRole("button", {
    name: t("runs.chip", { run: 4 }),
  });
  expect(chip.getBoundingClientRect().top).toBeGreaterThanOrEqual(name.getBoundingClientRect().bottom - 1);

  // 3 of 5: three full shields, two lost, the number; no tag.
  expect([
    ...lives(threeOfFive!, 3, 5).querySelectorAll("[data-shield]"),
  ].map(s => s.getAttribute("data-shield")))
    .toEqual(["full", "full", "full", "lost", "lost"]);
  expect(within(threeOfFive!).queryByText(t("ui.lives.lastLife"))).toBeNull();

  // The last Life: the one shield in Cherry and the tag; a Gauntlet with 1 Life is always there.
  expect(lives(lastOfFive!, 1, 5).querySelector("[data-shield]")).toHaveAttribute("data-shield", "last");
  expect(within(lastOfFive!).getByText(t("ui.lives.lastLife"))).toBeVisible();
  expect(lives(oneLife!, 1, 1)).toBeVisible();
  expect(within(oneLife!).getByText(t("workspace.summary.gauntlet.run", { run: 7 }))).toBeVisible();

  // Above 10 Lives one shield stands for the pool.
  expect(lives(many!, 37, 50).querySelectorAll("[data-shield]")).toHaveLength(1);

  // Per Challenge: the setting named, no pool.
  expect(perChallenge!.querySelector("[data-lives]")).toBeNull();
  expect(within(perChallenge!).getByText(t("workspace.summary.gauntlet.perChallenge", { lives: 3 }, 3))).toBeVisible();

  // One well: this Run's time is the big clock, the Total Timer less the Run's start, as the rows write it (h:mm:ss)…
  const thisRun = timerOf(threeOfFive!, t("workspace.summary.gauntlet.thisRun"));
  const total = timerOf(threeOfFive!, t("ui.timer.total"));
  const runSeconds = SAMPLE_WINNIE.totalAccumulatedSeconds - 3600;
  expect(thisRun).toHaveTextContent(new RegExp(`^${Math.floor(runSeconds / 3600)}:\\d\\d:\\d\\d`));
  // …and the Total Timer small under it, as the rows say it: "Total 14:32:07"
  expect(total).toHaveTextContent(new RegExp(`^${t("workspace.row.timeTotal", { time: "14:" })}\\d\\d:\\d\\d`));
  expect(total.getBoundingClientRect().top).toBeGreaterThanOrEqual(thisRun.getBoundingClientRect().bottom - 1);
  expect(Number.parseFloat(getComputedStyle(total).fontSize)).toBeLessThan(Number.parseFloat(getComputedStyle(thisRun).fontSize) / 2);
  const wells = threeOfFive!.querySelectorAll<HTMLElement>("[data-variant=workspace]");
  expect(wells, "one well").toHaveLength(1);
  expect(wells[0]).toContainElement(thisRun);
  expect(wells[0]).toContainElement(total);

  // Not started: both at zero, the Standard card's format.
  expect(timerOf(notStarted!, t("workspace.summary.gauntlet.thisRun"))).toHaveTextContent(/^00:00/);
  expect(timerOf(notStarted!, t("ui.timer.total"))).toHaveTextContent(new RegExp(`^${t("workspace.row.timeTotal", { time: "00:00" })}`));
  expect(within(notStarted!).getByText(t("workspace.summary.gauntlet.run", { run: 1 }))).toBeVisible();

  // A Standard card: no chip, no Run, no Lives; the Total Timer is its big clock, and no Run's time.
  expect(standard!.querySelector("[data-gauntlet-line]")).toBeNull();
  expect(within(standard!).queryByText(t("workspace.summary.gauntlet.chip"))).toBeNull();
  expect(within(standard!).queryByRole("timer", {
    name: new RegExp(`^${t("workspace.summary.gauntlet.thisRun")}`),
  })).toBeNull();
  expect(timerOf(standard!, t("ui.timer.total"))).toHaveAttribute("data-variant", "workspace");
}

/**
 * Checks that a desktop card of a Gauntlet is about as compact as a Standard card (33a): its well is the Standard's
 * 100px, and in the Workspace's 1080px column the card is taller only by the Lives, when the Gauntlet line wraps them
 * (`docs/design-deviations.md`, #801).
 * @param canvasElement the story's canvas
 */
function expectCompact(canvasElement: HTMLElement) {
  const cards = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
  ];
  const standard = cards.at(-1)!.getBoundingClientRect().height;
  for (const card of cards.slice(0, -1)) {
    expect(card.querySelector<HTMLElement>("[data-variant=workspace]")!.getBoundingClientRect().height, "the Standard's well").toBe(100);
    expect(card.getBoundingClientRect().height - standard, "at most a line of Lives taller than a Standard card").toBeLessThanOrEqual(44);
  }
}

/**
 * Checks that a card's Winnie menu offers Runs (#736) for a Gauntlet only, after Settings.
 * @param card the card
 * @param gauntlet whether it is a Gauntlet's
 */
async function expectRunsInMenu(card: HTMLElement, gauntlet: boolean) {
  const trigger = t("workspace.winnieMenu.trigger");
  await userEvent.click(within(card).getByRole("button", { name: trigger }));
  const menu = await within(document.body).findByRole("menu", { name: trigger });
  const items = within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim());
  if (gauntlet)
    expect(items[items.indexOf(t("workspace.winnieMenu.settings")) + 1]).toBe(t("workspace.winnieMenu.runs"));
  else
    expect(items).not.toContain(t("workspace.winnieMenu.runs"));
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());
}

export const Cards: Story = {
  name: "33a The compact card of a Gauntlet",
  render: cardsPage("The card of a Gauntlet"),
  async play({ canvasElement }) {
    expectCards(canvasElement);
    expectCompact(canvasElement);
    const cards = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
    ];
    await expectRunsInMenu(cards[1]!, true);
    await expectRunsInMenu(cards.at(-1)!, false);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Checks a phone card of Kawaii (33a-phone): the Gauntlet chip and the Run chip beside Winniebert under the name, the
 * Lives on a line of their own under that block at the card's left, then the progress and the well at the card's width.
 * @param card the card
 */
function expectPhoneCard(card: HTMLElement) {
  const box = (el: Element) => el.getBoundingClientRect();
  const winniebert = card.querySelector<HTMLElement>("[data-winniebert]")!;
  const name = within(card).getByRole("heading", { level: 1 });
  const chip = within(card).getByText(t("workspace.summary.gauntlet.chip"));
  const runChip = card.querySelector<HTMLElement>("[data-run-chip]")!;
  const livesLine = card.querySelector<HTMLElement>("[data-lives], [data-lives-per-challenge]")!;
  for (const el of [chip, runChip]) {
    expect(box(el).left, "beside Winniebert").toBeGreaterThanOrEqual(box(winniebert).right);
    expect(box(el).top, "under the name").toBeGreaterThanOrEqual(box(name).bottom - 1);
  }
  expect(box(livesLine).top, "the Lives under Winniebert's block").toBeGreaterThanOrEqual(Math.max(box(winniebert).bottom, box(runChip).bottom) - 1);
  expect(box(livesLine).left - box(card).left, "the Lives at the card's left").toBeLessThan(30);
  const progress = within(card).getByRole("progressbar");
  expect(box(progress).top).toBeGreaterThanOrEqual(box(livesLine).bottom - 1);
  // The well at the card's width, under the progress; nothing under it but Start Winnie and the menu.
  const well = card.querySelector<HTMLElement>("[data-variant=workspace]")!;
  expect(box(well).top).toBeGreaterThanOrEqual(box(progress).bottom - 1);
  expect(box(well).width).toBeGreaterThan(box(card).width - 40);
  expect(box(well).height).toBe(84);
}

// On a phone (33a-phone, 33b-phone): the chips beside Winniebert, the Lives on their own line, nothing sideways.
export const CardsPhone: Story = {
  name: "33a The compact card of a Gauntlet, phone",
  parameters: PHONE,
  render: cardsPage("The card of a Gauntlet, on a phone", true),
  async play({ canvasElement }) {
    expectPhoneWidth();
    expectCards(canvasElement);
    const cards = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
    ];
    // Each Gauntlet's card: Shared, the last Life with its tag, many Lives and Per Challenge
    for (const card of cards.slice(0, -1))
      expectPhoneCard(card);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};

/**
 * Checks the cards in Minimal (33c): no Winniebert, the state's pill with the progress, and the Gauntlet line under the
 * name, the Lives with the chips.
 * @param canvasElement the story's canvas
 */
function expectMinimalCards(canvasElement: HTMLElement) {
  expectMinimal(canvasElement);
  expectCards(canvasElement);
  const [notStarted, threeOfFive] = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
  ];
  // The pill is drawn for a desktop and for a phone, and one of them shows
  const pillShows = (card: HTMLElement, word: string) => within(card).getAllByText(word).some(pill => pill.checkVisibility());
  expect(pillShows(notStarted!, t(STATE_PILLS["not-started"].word)), "the Not started pill").toBe(true);
  expect(pillShows(threeOfFive!, t(STATE_PILLS.running.word)), "the Running pill").toBe(true);
  const line = threeOfFive!.querySelector<HTMLElement>("[data-gauntlet-line]")!;
  expect(line).toContainElement(threeOfFive!.querySelector<HTMLElement>("[data-lives]"));
  const name = within(threeOfFive!).getByRole("heading", { level: 1 });
  expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(name.getBoundingClientRect().bottom - 1);
}

export const MinimalCards: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "33c The compact card of a Gauntlet, Minimal",
  render: cardsPage("The card of a Gauntlet in Minimal"),
  async play({ canvasElement }) {
    expectMinimalCards(canvasElement);
    expectCompact(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const MinimalCardsPhone: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "33c The compact card of a Gauntlet, Minimal, phone",
  parameters: PHONE,
  render: cardsPage("The card of a Gauntlet in Minimal, on a phone", true),
  async play({ canvasElement }) {
    expectPhoneWidth();
    expectMinimalCards(canvasElement);
    const card = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const line = card.querySelector<HTMLElement>("[data-gauntlet-line]")!;
    expect(line.getBoundingClientRect().left - card.getBoundingClientRect().left).toBeLessThan(30);
    expect(line.getBoundingClientRect().right).toBeLessThanOrEqual(card.getBoundingClientRect().right);
    await parkPointer();
    await finish(canvasElement);
  },
};
