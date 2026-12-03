// A full-screen frame of the run (spec #406): the Workspace of a Winnie between the nav and the footer, as
// `app/pages/index.vue` lays it out: the summary (#412), the add row (#414), the list's heading and the Challenge rows
// (#416), from the run's fixtures. The page sits in `HoldClock`, so a play can stop the clock with `holdStill` before the
// picture. Frames 04, 05 and 06a draw the same page in `stories/run/workspace-frames.stories.ts`.
import type { Component, VNode } from "vue";
import type { FixtureRunWinnie } from "./run-fixtures";
import type { RowListeners } from "./run-rows";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import ChallengeHeading from "../../app/components/challenge/challenge-heading.vue";
import { winnieState } from "../../shared/utils/mood";
import { addRowHarness } from "./add-row-harness";
import { added, SAMPLE_WINNIES } from "./run-fixtures";
import { challengeList } from "./run-rows";
import { OWNER, VERSION } from "./shell-fixtures";
import { summaryHarness } from "./summary-harness";
import { HoldClock } from "./winniebert-picture";

/**
 * The Workspace of a Winnie.
 * @param winnie the Winnie on show
 * @param on what the story hears of the rows
 * @param rows the list in place of the plain rows, such as the reordering one (`reorderHarness`)
 * @returns the render function
 */
export function workspaceFrame(winnie: FixtureRunWinnie, on: RowListeners = {}, rows?: Component): () => VNode {
  const Summary = summaryHarness(winnie);
  const AddRow = addRowHarness(added, { empty: false });
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: SAMPLE_WINNIES,
          currentWinnie: winnie,
          shareUrl: `https://winnies.example/shared/${winnie.shareSlug}`,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(AddRow),
        h(ChallengeHeading),
        rows
          ? h(rows)
          : challengeList(winnie.challenges, winnieState(winnie), on),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}
