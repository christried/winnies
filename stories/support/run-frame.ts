// A full-screen frame of the run (spec #406): the Workspace between the nav and the footer, as `app/pages/index.vue`
// lays it out, with the run's fixtures. The frame's middle is the story's own: the rows, and the summary and the add row
// once their tickets draw them.
import type { VNode } from "vue";
import type { FixtureRunWinnie } from "./run-fixtures";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import { OWNER, SHARE_URL, VERSION, WINNIES } from "./shell-fixtures";

/**
 * The Workspace of a Winnie, its middle given.
 * @param winnie the selected Winnie, named in the nav
 * @param middle what `main` holds
 * @returns the page
 */
export function workspaceFrame(winnie: FixtureRunWinnie, middle: VNode[]): VNode {
  return h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: WINNIES,
          currentWinnie: winnie,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2 pt-4" }, middle),
      h(AppFooter, { version: VERSION }),
    ]),
  ]);
}
