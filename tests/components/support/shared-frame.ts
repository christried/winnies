import type { VNode } from "vue";
import type { FreshnessLook } from "../../../app/utils/freshness-line";
import type { SharedWinnie } from "../../../app/utils/shared-view";
import type { Translate } from "../../../app/utils/translate";
import { h, ref } from "vue";
import AppFooter from "../../../app/components/app-footer.vue";
import SharedFreshnessLine from "../../../app/components/shared/shared-freshness-line.vue";
import SharedView from "../../../app/components/shared/shared-view.vue";
import UiToastStack from "../../../app/components/ui/toast-stack.vue";
import { clipboardBlockedMessage } from "../../../app/utils/clipboard-copy";
import { freshnessLine } from "../../../app/utils/freshness-line";
import { i18n } from "./i18n";
import { SHARE_URL, VERSION } from "./shell-fixtures";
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

/** What a Shared View frame's story hands it: the spies of the page's events, any of them. */
export interface SharedFrameArgs {
  onTheme?: (preference: string) => void;
  onMotion?: (reduce: boolean) => void;
  /** A Gauntlet's Run chip (#737) */
  onRuns?: () => void;
}

/**
 * The freshness line just after an answer, in the language the story speaks.
 * @param t the story's translate function
 * @returns its look
 */
export const JUST_NOW = (t: Translate) => freshnessLine(t, 0, "live");

/**
 * The Shared View of a Winnie, on the layout's page.
 * @param winnie the snapshot's Winnie, or where to read it as a play changes it
 * @param freshness what the freshness line shows, in the language the story speaks
 * @returns the render function
 */
export function sharedFrame(winnie: SharedWinnie | (() => SharedWinnie), freshness: (t: Translate) => FreshnessLook = JUST_NOW) {
  return (args: unknown) => {
    // The toast the page shows when Copy link is refused (`pages/s/[segment]/index.vue`), in the layout's stack.
    const toasts = ref<{ id: string; kind: "error"; message: string }[]>([]);
    return () => sharedPage(() => [
      h(SharedView, {
        winnie: typeof winnie === "function"
          ? winnie()
          : winnie,
        shareUrl: SHARE_URL,
        themePreference: "system",
        systemTheme: "light",
        reduceMotion: false,
        deviceReducesMotion: false,
        language: i18n.global.locale.value,
        onTheme: (args as SharedFrameArgs).onTheme,
        onMotion: (args as SharedFrameArgs).onMotion,
        onRuns: (args as SharedFrameArgs).onRuns,
        onCopyRefused: () => toasts.value.push({
          id: crypto.randomUUID(),
          kind: "error",
          message: clipboardBlockedMessage(i18n.global.t),
        }),
      }, {
        footer: () => h(SharedFreshnessLine, {
          look: freshness(i18n.global.t),
        }),
      }),
      h(UiToastStack, {
        toasts: toasts.value,
        onDismiss: (id: string) => (toasts.value = toasts.value.filter(t => t.id !== id)),
      }),
    ]);
  };
}
