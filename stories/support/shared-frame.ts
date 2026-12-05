import type { VNode } from "vue";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import { VERSION } from "./shell-fixtures";
import { HoldClock } from "./winniebert-picture";

/**
 * A Shared View frame's page as `layouts/shared.vue` lays it out: up to 1440px wide (16px beside it on a phone), the page's parts, then the footer.
 * Under the clock of the motion surface it renders on.
 * @param parts what the page shows above the footer
 * @returns the page
 */
export function sharedPage(parts: () => VNode[]) {
  return h(HoldClock, null, () => h("div", { class: "mx-auto box-border flex max-w-[1440px] flex-col gap-6 px-8 pt-6 max-sm:px-4" }, [
    ...parts(),
    h(AppFooter, { version: VERSION }),
  ]));
}
