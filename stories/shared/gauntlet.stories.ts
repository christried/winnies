import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { SharedWinnie } from "../../app/utils/shared-view";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { shallowRef } from "vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { rowOf } from "../support/run-rows";
import { SHARED_GAUNTLET, SHARED_GAUNTLET_PER_CHALLENGE, sharedReset } from "../support/shared-fixtures";
import { sharedFrame } from "../support/shared-frame";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// A Gauntlet on the Shared View (spec #698, #737; frames 25h and 25h-phone): the summary carries the Workspace card's
// Gauntlet chip, Run chip and Lives and the "This Run" well; the rows show the Run's Losses and time large and their
// totals small. A Reset drops its banner under the summary for about 20 seconds, then leaves its line in the summary
// until the next Run is played. The clock stands still at the fixtures' start.

const meta = {
  title: "Shared/Gauntlet",
  tags: ["frame:broadcast"],
  globals: { dialect: "broadcast" },
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
  args: {
    onRuns: fn(),
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The summary of the story's page.
 * @param canvasElement the story's canvas
 * @returns its queries
 */
const heroOf = (canvasElement: HTMLElement) => within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);

/**
 * Checks the line under the name: the Gauntlet chip, the Run chip and the Lives.
 * @param canvasElement the story's canvas
 * @param run the Run
 * @param left the pool's Lives left
 * @param lives the Lives of a Run
 */
function expectGauntletLine(canvasElement: HTMLElement, run: number, left: number, lives: number) {
  const hero = heroOf(canvasElement);
  expect(hero.getByText(t("workspace.summary.gauntlet.chip"))).toBeVisible();
  expect(hero.getByRole("button", {
    name: t("runs.chip", { run }),
  })).toBeVisible();
  expect(hero.getByRole("img", {
    name: t("ui.lives.label", { left, lives }, lives),
  })).toBeVisible();
  expect(hero.getByRole("timer", {
    name: new RegExp(`^${t("workspace.summary.gauntlet.thisRun")}`),
  })).toBeVisible();
}

export const Frame25hMidRun: Story = {
  name: "25h A Gauntlet mid-Run",
  render: sharedFrame(SHARED_GAUNTLET),
  async play({ canvasElement, args, step }) {
    await step("the summary has the chip, Run 4, 3 of 5 Lives and the Run's time", () => {
      expectGauntletLine(canvasElement, 4, 3, 5);
      expect(canvasElement.querySelector("[data-reset-banner]")).toBeNull();
      expect(canvasElement.querySelector("[data-reset-line]")).toBeNull();
    });

    await step("a row shows the Run's Losses and time, with the totals under them", () => {
      const row = within(rowOf(canvasElement, "Elden Ring"));
      expect(row.getByText("2", { selector: "[data-losses]" })).toBeVisible();
      expect(row.getByText(t("workspace.row.lossesTotal", { count: 9 }))).toBeVisible();
      expect(rowOf(canvasElement, "Elden Ring").querySelector("[data-time-total]")).toHaveTextContent("3:12:44");
    });

    await step("the Run chip opens Runs", async () => {
      await userEvent.click(heroOf(canvasElement).getByRole("button", {
        name: t("runs.chip", { run: 4 }),
      }));
      expect((args as { onRuns: ReturnType<typeof fn> }).onRuns).toHaveBeenCalledTimes(1);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame25hMidRunPhone: Story = {
  name: "25h A Gauntlet mid-Run, phone",
  parameters: PHONE,
  render: sharedFrame(SHARED_GAUNTLET),
  async play({ canvasElement }) {
    expectPhoneWidth(canvasElement);
    expectGauntletLine(canvasElement, 4, 3, 5);
    // The totals take a line of their own under the game
    const totals = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-row-totals]")!;
    expect(totals).toBeVisible();
    expect(totals).toHaveTextContent(t("workspace.row.totals", { time: "3:12:44", count: 9 }, 9));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame25hPerChallenge: Story = {
  name: "25h A Gauntlet with Lives Per Challenge",
  render: sharedFrame(SHARED_GAUNTLET_PER_CHALLENGE),
  async play({ canvasElement }) {
    const hero = heroOf(canvasElement);
    expect(hero.getByText(t("workspace.summary.gauntlet.perChallenge", { lives: 3 }, 3))).toBeVisible();
    expect(within(rowOf(canvasElement, "Elden Ring")).getByRole("img", {
      name: t("ui.lives.label", { left: 1, lives: 3 }, 3),
    })).toBeVisible();
    expect(within(rowOf(canvasElement, "Celeste")).getByRole("img", {
      name: t("ui.lives.label", { left: 3, lives: 3 }, 3),
    })).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * Checks the Reset's banner: which Run ended, who took the last Life, and the next Run with its Lives full.
 * @param canvasElement the story's canvas
 */
function expectBanner(canvasElement: HTMLElement) {
  const banner = within(canvasElement.querySelector<HTMLElement>("[data-reset-banner]")!);
  expect(banner.getByText(t("shared.reset.title", { run: 4 }))).toBeVisible();
  expect(banner.getByText(t("shared.reset.sub", { game: "Elden Ring", next: 5 }))).toBeVisible();
  expectGauntletLine(canvasElement, 5, 5, 5);
  expect(canvasElement.querySelector("[data-reset-line]")).toBeNull();
}

export const Frame25hResetBanner: Story = {
  name: "25h The Reset banner",
  render: sharedFrame(sharedReset(6)),
  async play({ canvasElement }) {
    expectBanner(canvasElement);
    // The Win is gone and every row starts over
    expect(canvasElement.querySelector("[data-state=won]")).toBeNull();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame25hResetBannerPhone: Story = {
  name: "25h The Reset banner, phone",
  parameters: PHONE,
  render: sharedFrame(sharedReset(6)),
  async play({ canvasElement }) {
    expectPhoneWidth(canvasElement);
    expectBanner(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame25hResetLine: Story = {
  name: "25h Then a line in the summary",
  render: sharedFrame(sharedReset(190)),
  async play({ canvasElement }) {
    expect(canvasElement.querySelector("[data-reset-banner]")).toBeNull();
    expect(heroOf(canvasElement).getByText(t("shared.reset.lineMinutes", { run: 4, game: "Elden Ring", minutes: 3 }, 3))).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/** The snapshot on show, and then the next one. */
const update = shallowRef<SharedWinnie>(SHARED_GAUNTLET);

// A Reset arrives with a poll: the summary takes one change highlight with the chip "Run 5", and no row gets one of its
// own, though every row changed with it. The banner drops in. The picture is B01's reduced end state.
export const ResetArrives: Story = {
  name: "25h A Reset arrives",
  render: (args) => {
    update.value = SHARED_GAUNTLET;
    return sharedFrame(() => update.value)(args);
  },
  async play({ canvasElement }) {
    await withMotion("reduce", async () => {
      update.value = sharedReset(1);
      await frames();
      await waitFor(() => expect(canvasElement.querySelector("[data-hero] [data-chip]")?.textContent.trim()).toBe(t("shared.highlight.run", { run: 5 })));
      expect(canvasElement.querySelectorAll("[data-highlight]")).toHaveLength(1);
      expect(canvasElement.querySelector("[data-reset-banner]")).not.toBeNull();
    });
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
