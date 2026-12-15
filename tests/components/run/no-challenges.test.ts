import { waitFor, within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import AppNav from "../../../app/components/app-nav.vue";
import { shareLinks } from "../../../shared/utils/share-links";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS } from "../support/minimal";
import { mount } from "../support/mount";
import { added, EMPTY_WINNIE, RUN_WINNIES } from "../support/run-fixtures";
import { OWNER, STORY_ORIGIN, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

const SHARE_URL = shareLinks(STORY_ORIGIN, EMPTY_WINNIE).view;
const List = addRowHarness(added);
const Summary = summaryHarness(EMPTY_WINNIE);
/**
 * The Workspace of a Winnie without Challenges.
 * @returns the render function
 */
function frame() {
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: RUN_WINNIES,
          currentWinnie: EMPTY_WINNIE,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(List),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

// Frame 03, a Winnie without Challenges (#414, `03-no-challenges-*.jpg`): the nav, the summary (#412), the add row, the
// list's heading and the empty state, then the footer, as `app/pages/index.vue` lays them out. The empty state's Face is
// #408's, Ready at 72 px. The clock is frozen at FAKE_START.

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/No challenges", {
  tags: ["frame:workspace"],
}, () => {
  it("03 No Challenges", async () => {
    const canvasElement = await mount(frame(), { motion: MOTION });
    const canvas = within(canvasElement);
    // The summary of a Winnie without Challenges: no pill, and nothing to start.
    const summary = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
    expect(summary.getByText(t("workspace.summary.noChallenges"))).toBeVisible();
    expect(summary.getByRole("button", {
      name: t("workspace.summary.start"),
    })).toBeDisabled();
    expect(canvas.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
    expect(canvas.getByRole("heading", {
      level: 3,
      name: t("workspace.empty.title"),
    })).toBeVisible();
    expect(canvas.getByText(t("workspace.empty.lead"))).toBeVisible();
    // The Face, Ready and decorative.
    const face = canvasElement.querySelector<HTMLElement>("[data-face]")!;
    expect(face).toHaveAttribute("aria-hidden", "true");
    expect(face.getBoundingClientRect().width).toBe(72);
    // No cap anywhere (#185).
    expect(canvas.getByRole("main").textContent).not.toMatch(/\/ 50|Limit/);

    // "Add your first Challenge" puts the caret in the add row's Game.
    const game = canvas.getByRole("combobox", {
      name: t("workspace.fields.game"),
    });
    await userEvent.click(canvas.getByRole("button", {
      name: t("workspace.empty.add"),
    }));
    await waitFor(() => expect(game).toHaveFocus());

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });

  // Frame 03 in Minimal (spec #653, frame 26b): the empty state's icon, a muted 56px sunken circle, in the Face's place,
  // and no state pill while there are no Challenges.
  it("03 No challenges, Minimal", {
    tags: ["look:minimal"],
  }, async () => {
    const canvasElement = await mount(frame(), { globals: MINIMAL_GLOBALS, motion: MOTION });
    expectMinimal(canvasElement);
    const icon = canvasElement.querySelector<HTMLElement>("[data-empty-icon]")!;
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon.getBoundingClientRect().width).toBe(56);
    expect(canvasElement.querySelector("[data-hero] [data-state=\"not-started\"]")).toBeNull();
    await parkPointer();
    await finish(canvasElement);
  });
});
