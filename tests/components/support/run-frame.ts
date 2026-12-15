// A full-screen frame of the run (spec #406): the Workspace of a Winnie between the nav and the footer, as
// `app/pages/index.vue` lays it out: the summary (#412), the add row (#414), the list's heading and the Challenge rows
// (#416), from the run's fixtures. The page sits in `HoldClock`, so a play can stop the clock with `holdStill` before the
// picture. Every frame of the Workspace draws it: 04, 05, 06a and 08d (`tests/components/run/workspace-frames.test.ts`), 07
// (`reorder.test.ts`), 10a, 06b/06c, 08e and 12.
import type { Component, VNode } from "vue";
import type { Catalog } from "../../../app/composables/use-catalog";
import type { FixtureRunWinnie } from "./run-fixtures";
import type { RowListeners } from "./run-rows";
import { h } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import AppNav from "../../../app/components/app-nav.vue";
import ChallengeHeading from "../../../app/components/challenge/challenge-heading.vue";
import { shareLinks } from "../../../shared/utils/share-links";
import { winnieState } from "../../../shared/utils/winnie-state";
import { addRowHarness } from "./add-row-harness";
import { added, SAMPLE_WINNIES } from "./run-fixtures";
import { challengeList } from "./run-rows";
import { OWNER, STORY_ORIGIN, VERSION } from "./shell-fixtures";
import { summaryHarness } from "./summary-harness";
import { HoldClock } from "./winniebert-picture";

/** How a frame differs from the plain Workspace. */
export interface WorkspaceFrameOptions {
  /** The list in place of the plain rows, such as the reordering one (`reorderHarness`) */
  rows?: Component;
  /** The summary's rename starts open (frame 06a) */
  renaming?: boolean;
  /** The Winnie's Discord notifications are paused: the menu's warning dot shows (#624) */
  attention?: boolean;
  /** Hears the Give up dialog held to the end (spec #165) */
  onGiveUp?: () => void;
  /** Hears Pick up again, the summary's or the menu's (spec #165) */
  onPickUp?: () => void;
  /** Where the add row's game suggestions come from (spec #213); none without one */
  catalog?: Catalog;
}

/**
 * The Workspace of a Winnie.
 * @param winnie the Winnie on show
 * @param on what the story hears of the rows
 * @param options the list in place of the plain rows, and whether the rename starts open
 * @returns the render function
 */
export function workspaceFrame(winnie: FixtureRunWinnie, on: RowListeners = {}, options: WorkspaceFrameOptions = {}): () => VNode {
  const { rows, renaming = false, attention = false, onGiveUp, onPickUp, catalog } = options;
  const Summary = summaryHarness(winnie, {
    renaming,
    attention,
    onGiveUp,
    onPickUp,
  });
  const AddRow = addRowHarness(added, { empty: false, givenUp: winnieState(winnie) === "given-up", catalog });
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          themePreference: "system",
          user: OWNER,
          winnies: SAMPLE_WINNIES,
          currentWinnie: winnie,
          shareUrl: shareLinks(STORY_ORIGIN, winnie).view,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(AddRow),
        h(ChallengeHeading),
        rows
          ? h(rows)
          : challengeList(winnie.challenges, winnieState(winnie), { trackLosses: winnie.trackLosses, ...on }),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}
