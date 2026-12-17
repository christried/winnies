import type { Mock } from "vitest";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { within } from "@testing-library/dom";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import AppNav from "../../../app/components/app-nav.vue";
import { shareLinks } from "../../../shared/utils/share-links";
import { sortChallenges } from "../../../shared/utils/sort-challenge";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { mount } from "../support/mount";
import { added, FULL_CHALLENGES, FULL_RUN_WINNIES, FULL_WINNIE, PAUSED_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { OWNER, TEST_ORIGIN, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";
import { t } from "../support/words";

interface Spied { onCreate: Mock<(...args: unknown[]) => void> }
const SHARE_URL = shareLinks(TEST_ORIGIN, FULL_WINNIE).view;
/** Frame 09's Winnie with its 50 Challenges in the list's order, Paused as frame 05's, so none runs. */
const WINNIE: FixtureRunWinnie = {
  ...FULL_WINNIE,
  totalAccumulatedSeconds: PAUSED_WINNIE.totalAccumulatedSeconds,
  totalRunningSince: null,
  challenges: sortChallenges(FULL_CHALLENGES.map(c => ({ ...c, runningSince: null }))),
};
/**
 * The Workspace of a Winnie with 50 Challenges.
 * @param args the test's props, whose `onCreate` records "start a new Winnie"
 * @returns the render function
 */
function frame(args: unknown) {
  const List = addRowHarness(added, { full: true, onCreate: (args as Spied).onCreate });
  const Summary = summaryHarness(WINNIE);
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: FULL_RUN_WINNIES,
          currentWinnie: WINNIE,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(List),
        challengeList(WINNIE.challenges, "paused"),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

// Frame 09, a full Winnie (#415, `09-limit-reached-*.jpg`): the nav, the summary (#412), the locked add row, the list's
// heading and the 50 rows (#416), then the footer, as `app/pages/index.vue` lays them out. The Winnie is Paused, so no
// timer moves; the clock stands still at the fixtures' start.

/** The motion surface's parameters for every test here. */
const MOTION = { rate: 0.000001 };

describe("Run/Limit reached", {
  tags: ["frame:workspace"],
}, () => {
  it("09 Limit reached", async () => {
    const args = {
      onCreate: vi.fn(),
    };
    const canvasElement = await mount(frame(args), { motion: MOTION });
    const spy = (args as unknown as Spied).onCreate;
    const canvas = within(canvasElement);
    const form = canvas.getByRole("form", {
      name: t("workspace.add.label"),
    });
    const row = within(form);

    // Locked: its fields, Add and the die take nothing, and no Counter switch is drawn.
    for (const name of [
      t("workspace.fields.game"),
      t("workspace.fields.winCondition"),
    ]) {
      const field = row.getByRole("combobox", { name });
      expect(field).toBeDisabled();
      expect(field).toHaveAttribute("aria-disabled", "true");
    }
    expect(row.getByRole("button", {
      name: t("workspace.add.submit"),
    })).toBeDisabled();
    expect(row.getByRole("button", {
      name: t("workspace.add.suggest"),
    })).toBeDisabled();
    expect(row.queryByRole("switch", {
      name: t("workspace.fields.counter"),
    })).toBeNull();
    expect(form).toHaveTextContent(t("workspace.add.full", {
      limit: 50,
      link: t("workspace.add.fullLink"),
    }));
    // The summary counts the 50, and every one has its row; the empty state is not drawn.
    expect(within(canvasElement.querySelector<HTMLElement>("[data-hero]")!).getByText(t("workspace.summary.progressLine", { won: 17, total: 50, percent: 34 }))).toBeVisible();
    expect(canvas.getAllByRole("listitem")).toHaveLength(50);
    expect(canvas.queryByRole("heading", {
      name: t("workspace.empty.title"),
    })).toBeNull();

    // The link is the row's one stop for Tab, and it asks for Create Winnie.
    const link = row.getByRole("button", {
      name: t("workspace.add.fullLink"),
    });
    link.focus();
    await userEvent.tab({ shift: true });
    expect(form.contains(document.activeElement)).toBe(false);
    await userEvent.tab();
    expect(link).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(spy).toHaveBeenCalledTimes(1);
    await userEvent.click(link);
    expect(spy).toHaveBeenCalledTimes(2);

    link.blur();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  });
});
