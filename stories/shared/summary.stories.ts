import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, within } from "storybook/test";
import { h } from "vue";
import SharedSummary from "../../app/components/shared/shared-summary.vue";
import { sharedSummary } from "../../app/utils/shared-view";
import { winniebertMood } from "../../shared/utils/mood";
import { finish, parkPointer } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { FAKE_START, withMotionSurface } from "../support/motion-surface";
import { PHONE } from "../support/phone";
import { LONG_NAME } from "../support/run-fixtures";
import { SHARED_COMPLETE, SHARED_EMPTY, SHARED_GIVEN_UP, SHARED_LONG, SHARED_PAUSED, SHARED_SAMPLE } from "../support/shared-fixtures";
import { OWNER } from "../support/shell-fixtures";
import { page } from "../support/ui-kit";
import { endsWith, t } from "../support/words";

// The Shared View's summary (#435, frame 17b): the name, the progress bar and line and the Total Timer. No state pill
// and no "created" (#499) and no Owner name (#184). Winniebert sits before the name in the Winnie's Mood (#537), the
// "Boop Winniebert" button. The clock stands still at the fixtures' start.

const meta = {
  title: "Shared/Summary",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The summary of a Winnie on a page.
 * @param title the page's heading
 * @param winnie the snapshot's Winnie
 * @param width the summary's width, in pixels
 * @returns the render function
 */
function summary(title: string, winnie: SharedWinnie, width = 1376) {
  const s = sharedSummary(winnie);
  return () => () => page(title, h("div", { style: `max-width:${width}px;padding-top:12px` }, [
    h(SharedSummary, {
      name: winnie.name,
      state: s.state,
      total: { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
      won: s.won,
      challengeCount: s.count,
      mood: winniebertMood(winnie, FAKE_START),
    }),
  ]));
}

/**
 * Checks what every summary shows, Winniebert in his Mood among it, and that nothing of the Owner is on it.
 * @param canvasElement the story's canvas
 * @param winnie the Winnie on show
 * @param state the Winnie state the Total Timer says, as no pill shows it (#499)
 * @param line the progress line
 * @param mood Winniebert's Mood
 */
function checkSummary(canvasElement: HTMLElement, winnie: SharedWinnie, state: string, line: string, mood: string) {
  const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
  const inHero = within(hero);
  expect(inHero.getByRole("heading", { level: 1, name: winnie.name })).toBeVisible();
  expect(inHero.queryByText(/^created /)).toBeNull();
  expect(inHero.getByText(line)).toBeVisible();
  expect(inHero.getByRole("progressbar", { name: "Progress" })).toBeVisible();
  // No "Total Timer" label above the timer (#572); the timer keeps its accessible name.
  expect(inHero.queryByText("Total Timer")).toBeNull();
  const timer = inHero.getByRole("timer", { name: "Total Timer" });
  expect(timer).toBeVisible();
  expect(timer).toHaveTextContent(new RegExp(`, ${state}$`));
  expect(hero.querySelectorAll("[data-state]:not([role=timer])")).toHaveLength(0);
  expect(inHero.queryByText(/^(Running|Paused|Complete)/)).toBeNull();
  const boop = inHero.getByRole("button", { name: "Boop Winniebert" });
  expect(boop).toBeVisible();
  expect(boop.querySelector("[data-winniebert]")).toHaveAttribute("data-mood", mood);
  // He and the name share one row.
  const top = (el: Element) => el.getBoundingClientRect().top;
  const name = inHero.getByRole("heading", { level: 1 });
  expect(Math.abs(top(boop) - top(name))).toBeLessThan(boop.getBoundingClientRect().height);
  expect(boop.getBoundingClientRect().right).toBeLessThanOrEqual(name.getBoundingClientRect().left);
  // The Workspace's stories' Owner: the snapshot carries no Owner, so the summary never names one.
  expect(hero.textContent).not.toContain(OWNER.name);
}

/**
 * Ends a summary's play: the progress bar's stripes stopped, as the server draws them.
 * @param canvasElement the story's canvas
 */
async function end(canvasElement: HTMLElement) {
  stillLoops(canvasElement);
  await parkPointer();
  await finish(canvasElement);
}

export const Running: Story = {
  render: summary("Shared View summary, running", SHARED_SAMPLE),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_SAMPLE, "running", "3 / 8 won · 38%", "grumpy");
    expect(canvasElement.querySelector("[role=timer]")).toHaveTextContent("14:32:07");
    await end(canvasElement);
  },
};

export const Paused: Story = {
  render: summary("Shared View summary, paused", SHARED_PAUSED),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_PAUSED, "paused", "3 / 8 won · 38%", "snooze");
    await end(canvasElement);
  },
};

export const NotStarted: Story = {
  render: summary("Shared View summary, not started", SHARED_EMPTY),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_EMPTY, "not started", "No Challenges yet", "ready");
    expect(canvasElement.querySelector("[role=timer]")).toHaveTextContent("00:00");
    await end(canvasElement);
  },
};

export const Complete: Story = {
  render: summary("Shared View summary, Complete", SHARED_COMPLETE),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_COMPLETE, "complete", "8 / 8 won · 100%", "party");
    await end(canvasElement);
  },
};

// A name of the full 30 characters wraps, never cut (spec #432). At 720px it takes two lines.
export const LongName: Story = {
  render: summary("Shared View summary, long name", SHARED_LONG, 720),
  async play({ canvasElement }) {
    expect(LONG_NAME).toHaveLength(30);
    checkSummary(canvasElement, SHARED_LONG, "running", "3 / 8 won · 38%", "grumpy");
    const name = within(canvasElement).getByRole("heading", { level: 1, name: LONG_NAME });
    const lineHeight = Number.parseFloat(getComputedStyle(name).lineHeight);
    expect(Math.round(name.getBoundingClientRect().height / lineHeight)).toBeGreaterThanOrEqual(2);
    expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    expect(getComputedStyle(name).textOverflow).not.toBe("ellipsis");
    await end(canvasElement);
  },
};

// On a phone (the floor's 390px, 16px beside the page) Winniebert and the name keep their one row (#537); the Total
// Timer wraps under them as before.
export const Phone: Story = {
  parameters: {
    viewport: {
      options: {
        phone: {
          name: "Phone",
          styles: { width: "390px", height: "844px" },
        },
      },
      defaultViewport: "phone",
    },
  },
  render: summary("Shared View summary, phone", SHARED_LONG, 358),
  async play({ canvasElement }) {
    checkSummary(canvasElement, SHARED_LONG, "running", "3 / 8 won · 38%", "grumpy");
    const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    // Winniebert, the name and the progress row stay inside the card. (The Total Timer's width is its own: #446's
    // phone floor checks the whole page.)
    const right = hero.getBoundingClientRect().right;
    for (const part of [
      hero.querySelector("[data-winniebert]")!,
      hero.querySelector("h1")!,
      hero.querySelector("[data-progress-line]")!,
    ])
      expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(right);
    await end(canvasElement);
  },
};

/**
 * Checks a Given up Winnie's summary (spec #165, #723; frame 23d): the one Given up pill that shows, Mist with its flag,
 * the Total Timer standing still and saying Given up, Winniebert at Snooze.
 * @param canvasElement the story's canvas
 * @returns the summary and its visible pill
 */
function checkGivenUp(canvasElement: HTMLElement) {
  const hero = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
  const inHero = within(hero);
  expect(inHero.getByRole("heading", { level: 1, name: SHARED_GIVEN_UP.name })).toBeVisible();
  const pills = inHero.getAllByText(t("common.givenUp")).filter(pill => pill.checkVisibility());
  expect(pills).toHaveLength(1);
  const pill = pills[0]!.closest<HTMLElement>("[data-state]")!;
  expect(pill).toHaveAttribute("data-state", "given-up");
  expect(pill.querySelector("svg")).not.toBeNull();
  const timer = inHero.getByRole("timer", {
    name: t("ui.timer.total"),
  });
  expect(timer).toHaveTextContent(endsWith(`, ${t("ui.timer.state.givenUp")}`));
  expect(inHero.getByRole("button", {
    name: t("common.boopWinniebert"),
  }).querySelector("[data-winniebert]")).toHaveAttribute("data-mood", "snooze");
  expect(hero.textContent).not.toContain(OWNER.name);
  return { hero, pill, inHero };
}

// A Given up Winnie on a desktop (frame 23d, 1440): the Given up pill leads the progress row, before the bar.
export const GivenUp: Story = {
  render: summary("Shared View summary, Given up", SHARED_GIVEN_UP),
  async play({ canvasElement }) {
    const { pill, inHero } = checkGivenUp(canvasElement);
    const bar = inHero.getByRole("progressbar", {
      name: t("shared.summary.progress"),
    }).getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    expect(box.right).toBeLessThanOrEqual(bar.left);
    expect(Math.abs((box.top + box.bottom) / 2 - (bar.top + bar.bottom) / 2)).toBeLessThan(4);
    await end(canvasElement);
  },
};

// On a phone (frame 23d, 390): the pill sits on its own line under the progress, above the Total Timer's well.
export const GivenUpPhone: Story = {
  parameters: PHONE,
  render: summary("Shared View summary, Given up, phone", SHARED_GIVEN_UP, 358),
  async play({ canvasElement }) {
    const { hero, pill, inHero } = checkGivenUp(canvasElement);
    const line = hero.querySelector("[data-progress-line]")!.getBoundingClientRect();
    const timer = inHero.getByRole("timer", {
      name: t("ui.timer.total"),
    }).getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    expect(box.top).toBeGreaterThanOrEqual(line.bottom);
    expect(box.bottom).toBeLessThanOrEqual(timer.top);
    expect(box.left).toBeLessThan(timer.left + 24);
    expect(box.right).toBeLessThanOrEqual(hero.getBoundingClientRect().right);
    await end(canvasElement);
  },
};
