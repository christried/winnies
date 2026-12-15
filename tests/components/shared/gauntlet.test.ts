import type { Mock } from "vitest";
import type { SharedWinnie } from "../../../app/utils/shared-view";
import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { shallowRef } from "vue";
import { finish, parkPointer } from "../support/component-checks";
import { frames, withMotion } from "../support/motion-play";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { rowOf } from "../support/run-rows";
import { SHARED_GAUNTLET, SHARED_GAUNTLET_PER_CHALLENGE, sharedReset } from "../support/shared-fixtures";
import { sharedFrame } from "../support/shared-frame";
import { step } from "../support/step";
import { holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

// A Gauntlet on the Shared View (spec #698, #737; frames 25h and 25h-phone): the summary carries the Workspace card's
// Gauntlet chip, Run chip and Lives and the "This Run" well; the rows show the Run's Losses and time large and their
// totals small. A Reset drops its banner under the summary for about 20 seconds, then leaves its line in the summary
// until the next Run is played. The clock stands still at the fixtures' start.

/**
 * The summary of the test's page.
 * @param canvasElement the test's canvas
 * @returns its queries
 */
const heroOf = (canvasElement: HTMLElement) => within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);

/**
 * Checks the line under the name: the Gauntlet chip, the Run chip and the Lives.
 * @param canvasElement the test's canvas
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

/**
 * Checks the Reset's banner: which Run ended, who took the last Life, and the next Run with its Lives full.
 * @param canvasElement the test's canvas
 */
function expectBanner(canvasElement: HTMLElement) {
  const banner = within(canvasElement.querySelector<HTMLElement>("[data-reset-banner]")!);
  expect(banner.getByText(t("shared.reset.title", { run: 4 }))).toBeVisible();
  expect(banner.getByText(t("shared.reset.sub", { game: "Elden Ring", next: 5 }))).toBeVisible();
  expectGauntletLine(canvasElement, 5, 5, 5);
  expect(canvasElement.querySelector("[data-reset-line]")).toBeNull();
}

/** The snapshot on show, and then the next one. */
const update = shallowRef<SharedWinnie>(SHARED_GAUNTLET);

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

/** What every test passes its part, with fresh spies each time. */
function metaArgs() {
  return {
    onRuns: vi.fn(),
  };
}

describe("Shared/Gauntlet", {
  tags: ["frame:broadcast"],
}, () => {
  it("25h A Gauntlet mid-Run", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_GAUNTLET)(args), { motion: MOTION });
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
      expect((args as { onRuns: Mock }).onRuns).toHaveBeenCalledTimes(1);
    });

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("25h A Gauntlet mid-Run, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_GAUNTLET)(args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    expectGauntletLine(canvasElement, 4, 3, 5);
    // The totals take a line of their own under the game
    const totals = rowOf(canvasElement, "Elden Ring").querySelector<HTMLElement>("[data-row-totals]")!;
    expect(totals).toBeVisible();
    expect(totals).toHaveTextContent(t("workspace.row.totals", { time: "3:12:44", count: 9 }, 9));
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("25h A Gauntlet with Lives Per Challenge", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount(sharedFrame(SHARED_GAUNTLET_PER_CHALLENGE)(args), { motion: MOTION });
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
  });

  it("25h The Reset banner", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount((sharedFrame(sharedReset(6)))(args), { motion: MOTION });
    expectBanner(canvasElement);
    // The Win is gone and every row starts over
    expect(canvasElement.querySelector("[data-state=won]")).toBeNull();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("25h The Reset banner, phone", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount((sharedFrame(sharedReset(6)))(args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    expectBanner(canvasElement);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  it("25h Then a line in the summary", async () => {
    const args = {
      ...metaArgs(),
    };
    const canvasElement = await mount((sharedFrame(sharedReset(190)))(args), { motion: MOTION });
    expect(canvasElement.querySelector("[data-reset-banner]")).toBeNull();
    expect(heroOf(canvasElement).getByText(t("shared.reset.lineMinutes", { run: 4, game: "Elden Ring", minutes: 3 }, 3))).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // A Reset arrives with a poll: the summary takes one change highlight with the chip "Run 5", and no row gets one of its
  // own, though every row changed with it. The banner drops in. The picture is B01's reduced end state.
  it("25h A Reset arrives", async () => {
    const args = {
      ...metaArgs(),
    };
    update.value = SHARED_GAUNTLET;
    const canvasElement = await mount(sharedFrame(() => update.value)(args), { motion: MOTION });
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
  });
});
