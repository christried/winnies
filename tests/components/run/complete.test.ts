import type { Mock } from "vitest";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import AppNav from "../../../app/components/app-nav.vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import WinnieCompleteArea from "../../../app/components/winnie/winnie-complete-area.vue";
import { shareLinks } from "../../../shared/utils/share-links";
import { sortChallenges } from "../../../shared/utils/sort-challenge";
import { finish, parkPointer, settled } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { expectPhoneWidth } from "../support/phone";
import { COMPLETE_WINNIE, SAMPLE_WINNIES } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { OWNER, TEST_ORIGIN, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { control, endsWith, startsWith, t } from "../support/words";

interface Spied {
  onShare: Mock<(...args: unknown[]) => void>;
  onRunAgain: Mock<(...args: unknown[]) => void>;
}
const WINNIE = {
  ...COMPLETE_WINNIE,
  challenges: sortChallenges(COMPLETE_WINNIE.challenges),
};
/**
 * The Workspace of the Complete Winnie.
 * @param args the test's props, whose spies record the area's two buttons
 * @returns the render function
 */
function frame(args: unknown) {
  const spied = args as Spied;
  const Summary = summaryHarness(WINNIE);
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: SAMPLE_WINNIES,
          currentWinnie: WINNIE,
          shareUrl: shareLinks(TEST_ORIGIN, WINNIE).view,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(WinnieCompleteArea, {
          won: WINNIE.challenges.length,
          totalSeconds: WINNIE.totalAccumulatedSeconds,
          onShare: spied.onShare,
          onRunAgain: spied.onRunAgain,
        }),
        h(ChallengeHeading),
        challengeList(WINNIE.challenges, "complete"),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}
/**
 * What Minimal draws of frame 10 (spec #653, frames 26b and 26b-phone): the `done` card in the Complete area's place,
 * with the trophy's disc, the same title, line and actions and a 1px line in the Complete colour, no lip; no state pill
 * on the summary (#820); no Winniebert and no Face.
 * @param canvasElement the part's container
 * @param args the test's props, whose spies record the card's two buttons
 * @returns the card's two buttons, once their press jellies have ended: a jelly scales its button, and a box read
 * halfway through it is not the layout's
 */
async function checkMinimalComplete(canvasElement: HTMLElement, args: unknown) {
  const spied = args as Spied;
  expectMinimal(canvasElement);
  const region = within(canvasElement).getByRole("region", {
    name: t("workspace.complete.label"),
  });
  const card = within(region);
  expect(card.getByRole("heading", {
    level: 2,
    name: t("workspace.complete.title"),
  })).toBeVisible();
  expect(card.getByText(t("workspace.complete.line", { n: 8, time: "14:31:57" }, 8))).toBeVisible();
  expect(getComputedStyle(region).boxShadow).toMatch(/0px 0px 0px 1px inset$/);
  expect(getComputedStyle(region).borderRadius).toBe(document.documentElement.clientWidth < 640
    ? "16px"
    : "20px");
  const disc = region.querySelector<HTMLElement>("[aria-hidden=\"true\"]")!;
  expect(disc.getBoundingClientRect().width).toBe(52);
  expect(disc.querySelector("svg")).not.toBeNull();
  const summary = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
  // No state pill (#820): the Total Timer says Complete, to a screen reader too.
  expect(summary.queryAllByText(t("profile.winnies.state.complete")), "the state pill").toHaveLength(0);
  expect(summary.getByRole("timer", {
    name: t("ui.timer.total"),
  })).toHaveTextContent(endsWith(`, ${t("ui.timer.state.complete")}`));
  const share = card.getByRole("button", {
    name: t("workspace.complete.share"),
  });
  const again = card.getByRole("button", {
    name: t("workspace.complete.runAgain"),
  });
  await userEvent.click(share);
  expect(spied.onShare).toHaveBeenCalledTimes(1);
  await userEvent.click(again);
  expect(spied.onRunAgain).toHaveBeenCalledTimes(1);
  await settled();
  return [share, again] as const;
}

/**
 * Checks frame 10: the Complete area, the summary and the Won rows, and presses the area's two buttons.
 * @param canvasElement the part's container
 * @param spied the spies of the area's two buttons
 */
async function checkComplete(canvasElement: HTMLElement, spied: Spied) {
  const canvas = within(canvasElement);
  const area = within(canvas.getByRole("region", {
    name: t("workspace.complete.label"),
  }));

  // No "Complete" pill (#499): the region's name and its heading say it.
  expect(area.queryByText("Complete", { exact: true })).toBeNull();
  expect(area.getByRole("heading", {
    level: 2,
    name: t("workspace.complete.title"),
  })).toBeVisible();
  expect(area.getByText(t("workspace.complete.line", { n: 8, time: "14:31:57" }, 8))).toBeVisible();
  // The summary agrees, and a Complete Winnie cannot start.
  const summary = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
  expect(summary.getByText(t("workspace.summary.progressLine", { won: 8, total: 8, percent: 100 }))).toBeVisible();
  expect(summary.queryByRole("button", { name: /^(Start|Pause) Winnie$/ })).toBeNull();
  // No add row, and every row is Won.
  expect(canvas.queryByRole("form", {
    name: t("workspace.add.label"),
  })).toBeNull();
  expect(canvas.getAllByRole("switch", {
    name: startsWith(control("ui.winToggle.wonUndo", "")),
  })).toHaveLength(8);

  await userEvent.click(area.getByRole("button", {
    name: t("workspace.complete.share"),
  }));
  expect(spied.onShare).toHaveBeenCalledTimes(1);
  await userEvent.click(area.getByRole("button", {
    name: t("workspace.complete.runAgain"),
  }));
  expect(spied.onRunAgain).toHaveBeenCalledTimes(1);

  await parkPointer();
  holdStill(canvasElement);
  await finish(canvasElement);
}

// Frame 10, a Complete Winnie (#424, `10-complete-*.jpg`): the nav, the summary (#412), the Complete area in the add
// row's place, the list's heading and the eight Won rows (#416), then the footer, as `app/pages/index.vue` lays them out.
// The area has no block reserved for statistics (`docs/design-deviations.md`). The Total Timer stands at 14:31:57.

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Complete", {
  tags: ["frame:workspace"],
}, () => {
  it("10 Complete", async () => {
    const args = {
      onShare: vi.fn(),
      onRunAgain: vi.fn(),
    };
    const canvasElement = await mount(frame(args), { motion: MOTION });
    await checkComplete(canvasElement, args);
  });

  // Frame 10 on a phone (#673, 10-phone): the Complete area under the summary, before the list, so Share the win is on the
  // first screen; the page never scrolls sideways.
  it("10-phone Complete", async () => {
    const args = {
      onShare: vi.fn(),
      onRunAgain: vi.fn(),
    };
    const canvasElement = await mount(frame(args), { motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const canvas = within(canvasElement);
    const area = canvas.getByRole("region", {
      name: t("workspace.complete.label"),
    });
    const share = within(area).getByRole("button", {
      name: t("workspace.complete.share"),
    });
    expect(area.getBoundingClientRect().top, "before the list").toBeLessThan(canvas.getAllByRole("listitem")[0]!.getBoundingClientRect().top);
    expect(share.getBoundingClientRect().bottom, "Share the win on the first screen").toBeLessThanOrEqual(844 + window.scrollY);
    await checkComplete(canvasElement, args);
  });

  it("10 Complete, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onShare: vi.fn(),
      onRunAgain: vi.fn(),
    };
    const canvasElement = await mount(frame(args), { globals: MINIMAL_GLOBALS, motion: MOTION });
    const [share, again] = await checkMinimalComplete(canvasElement, args);
    // The actions sit at the card's end, side by side.
    expect(share.getBoundingClientRect().top).toBe(again.getBoundingClientRect().top);
    await parkPointer();
    await finish(canvasElement);
  });

  it("10-phone Complete, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const args = {
      onShare: vi.fn(),
      onRunAgain: vi.fn(),
    };
    const canvasElement = await mount(frame(args), { globals: MINIMAL_GLOBALS, motion: MOTION, viewport: "phone" });
    expectPhoneWidth();
    const [share, again] = await checkMinimalComplete(canvasElement, args);
    // Stacked: the actions under the title, one under the other at the same width.
    const title = within(canvasElement).getByRole("heading", {
      level: 2,
      name: t("workspace.complete.title"),
    });
    expect(share.getBoundingClientRect().top).toBeGreaterThan(title.getBoundingClientRect().bottom);
    expect(again.getBoundingClientRect().top).toBeGreaterThan(share.getBoundingClientRect().bottom);
    expect(share.getBoundingClientRect().width).toBe(again.getBoundingClientRect().width);
    await parkPointer();
    await finish(canvasElement);
  });
});
