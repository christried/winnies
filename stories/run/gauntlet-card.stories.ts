import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { SAMPLE_CHALLENGES, SAMPLE_WINNIE } from "../support/run-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { pageWithoutCaret } from "../support/ui-kit";
import { HoldClock } from "../support/winniebert-picture";
import { t } from "../support/words";

// The card of a Gauntlet (spec #698, frame 25c): under the name, the Gauntlet chip, the Run it is in and its Lives,
// Shared as shields with the number, Per Challenge named with no pool. The last Life turns Cherry with its tag. Beside
// the Total Timer, the Run's time in a well of its own ("This Run", #735); on a phone a line under it. A Standard
// Winnie's card has none of it. The card is the product's `WinnieSummary` from a fixture Winnie
// (`summaryHarness`); the clock is frozen, so every timer holds.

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

/** Frame 25c's cards, top to bottom. */
const CARDS = [
  gauntlet(4, 5, [2]),
  gauntlet(4, 5, [3, 1]),
  gauntlet(7, 1, []),
  gauntlet(2, 50, [10, 3]),
  gauntlet(4, 3, [1, 2], true),
  SAMPLE_WINNIE,
];

/**
 * Cards on a story page, as wide as the Workspace's column.
 * @param title the page's heading
 * @returns the render function
 */
function cardsPage(title: string) {
  return () => h(HoldClock, null, () => pageWithoutCaret(title, h("div", {
    style: "box-sizing:border-box;width:100%;max-width:1080px;display:flex;flex-direction:column;gap:24px",
  }, CARDS.map(winnie => h(summaryHarness(winnie))))));
}

/**
 * Checks frame 25c's cards: each Gauntlet's chip, Run and Lives, and the Standard card without them.
 * @param canvasElement the story's canvas
 */
function expectCards(canvasElement: HTMLElement) {
  const [threeOfFive, lastOfFive, oneLife, many, perChallenge, standard] = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
  ];
  const lives = (card: HTMLElement) => within(card).getByRole("img", { name: / left$| übrig$/ });

  // The chip and the Run, under the name.
  const card = within(threeOfFive!);
  expect(card.getByText(t("workspace.summary.gauntlet.chip"))).toBeVisible();
  expect(card.getByText(t("workspace.summary.gauntlet.run", { run: 4 }))).toBeVisible();
  // The Run chip opens Runs (#736), and its name says so
  expect(card.getByRole("button", {
    name: t("runs.chip", { run: 4 }),
  })).toBeVisible();
  const name = card.getByRole("heading", { level: 1 });
  const line = threeOfFive!.querySelector<HTMLElement>("[data-gauntlet-line]")!;
  expect(line.getBoundingClientRect().top).toBeGreaterThanOrEqual(name.getBoundingClientRect().bottom - 1);

  // 3 of 5: three full shields, two lost, the number; no tag.
  expect(lives(threeOfFive!)).toHaveAccessibleName(t("ui.lives.label", { left: 3, lives: 5 }, 5));
  expect([
    ...lives(threeOfFive!).querySelectorAll("[data-shield]"),
  ].map(s => s.getAttribute("data-shield")))
    .toEqual(["full", "full", "full", "lost", "lost"]);
  expect(within(threeOfFive!).queryByText(t("ui.lives.lastLife"))).toBeNull();

  // The last Life: the one shield in Cherry and the tag; a Gauntlet with 1 Life is always there.
  expect(lives(lastOfFive!)).toHaveAccessibleName(t("ui.lives.label", { left: 1, lives: 5 }, 5));
  expect(lives(lastOfFive!).querySelector("[data-shield]")).toHaveAttribute("data-shield", "last");
  expect(within(lastOfFive!).getByText(t("ui.lives.lastLife"))).toBeVisible();
  expect(lives(oneLife!)).toHaveAccessibleName(t("ui.lives.label", { left: 1, lives: 1 }, 1));
  expect(within(oneLife!).getByText(t("workspace.summary.gauntlet.run", { run: 7 }))).toBeVisible();

  // Above 10 Lives one shield stands for the pool.
  expect(lives(many!)).toHaveAccessibleName(t("ui.lives.label", { left: 37, lives: 50 }, 50));
  expect(lives(many!).querySelectorAll("[data-shield]")).toHaveLength(1);

  // Per Challenge: the setting named, no pool.
  expect(within(perChallenge!).queryByRole("img", { name: / left$| übrig$/ })).toBeNull();
  expect(within(perChallenge!).getByText(t("workspace.summary.gauntlet.perChallenge", { lives: 3 }, 3))).toBeVisible();

  // The Run's time beside the Total Timer: the Total Timer less the Run's start
  const well = threeOfFive!.querySelector<HTMLElement>("[data-run-well]")!;
  expect(within(well).getByRole("timer", {
    name: new RegExp(`^${t("workspace.summary.gauntlet.thisRun")}`),
  })).toBeVisible();
  const runSeconds = SAMPLE_WINNIE.totalAccumulatedSeconds - 3600;
  const hours = Math.floor(runSeconds / 3600);
  expect(within(well).getByRole("timer")).toHaveTextContent(new RegExp(`^${hours}:`));

  // A Standard card: no chip, no Run, no Lives, no Run's time.
  expect(standard!.querySelector("[data-gauntlet-line]")).toBeNull();
  expect(standard!.querySelector("[data-run-well]")).toBeNull();
  expect(within(standard!).queryByText(t("workspace.summary.gauntlet.chip"))).toBeNull();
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
  name: "25c The card of a Gauntlet",
  render: cardsPage("The card of a Gauntlet"),
  async play({ canvasElement }) {
    expectCards(canvasElement);
    const cards = [
      ...canvasElement.querySelectorAll<HTMLElement>("[data-hero]"),
    ];
    await expectRunsInMenu(cards[0]!, true);
    await expectRunsInMenu(cards.at(-1)!, false);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25c-phone): the line spans the card under Winniebert's row and wraps, nothing sideways.
export const CardsPhone: Story = {
  name: "25c The card of a Gauntlet, phone",
  parameters: PHONE,
  render: cardsPage("The card of a Gauntlet, on a phone"),
  async play({ canvasElement }) {
    expectPhoneWidth();
    expectCards(canvasElement);
    const card = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const line = card.querySelector<HTMLElement>("[data-gauntlet-line]")!;
    const cardBox = card.getBoundingClientRect();
    const lineBox = line.getBoundingClientRect();
    expect(lineBox.left - cardBox.left).toBeLessThan(30);
    expect(lineBox.right).toBeLessThanOrEqual(cardBox.right);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};
