// The Winnie's summary as the run's stories render it (#412): the product's `WinnieSummary` fed from a fixture Winnie,
// with the product's rename rule (`renameOutcome`) and a fixture for the rename's request. As in the app (#523), a new
// name shows at once with the rename closed, and a failed save puts the old one back and reopens with the typed text. The container in the app is
// `WorkspaceWinnieSummary`; this is its stand-in for a story, which has no store. The Winnie's menu is the product's
// `WinnieOverflowMenu` (#413): its Rename opens the rename, as the app's container does, and its Give up opens the
// product's Give up dialog (spec #165), whose hold reports to the story and closes it. A Winnie with a Briefing (#766)
// shows its panel under the fold rule (`useBriefingFold`); its pencil and the menu's Add or Edit Briefing report to the
// story.

import type { FixtureRunWinnie } from "./run-fixtures";
import { defineComponent, h, ref } from "vue";
import UiBriefing from "../../../app/components/ui/briefing.vue";
import UiIconButton from "../../../app/components/ui/icon-button.vue";
import GiveUpModal from "../../../app/components/winnie/give-up-modal.vue";
import WinnieOverflowMenu from "../../../app/components/winnie/winnie-overflow-menu.vue";
import WinnieSummary from "../../../app/components/winnie/winnie-summary.vue";
import { useBriefingFold } from "../../../app/composables/use-briefing-fold";
import { useSurfaceClock } from "../../../app/composables/use-surface-clock";
import { renameOutcome } from "../../../app/utils/winnie-name";
import { livesLeft, runTimer } from "../../../shared/utils/gauntlet";
import { winniebertMood } from "../../../shared/utils/mood";
import { winnieState } from "../../../shared/utils/winnie-state";
import { i18n } from "./i18n";

/** The server's answer to a rename: the name it keeps, or a throw with the message to show. */
export type RenameAnswer = (name: string) => Promise<string>;

/** The server keeps the name it was sent. */
export const renamed: RenameAnswer = async name => name;

/** Every rename fails as an offline one does, with the message `apiErrorMessage` gives it. */
export const renameFails: RenameAnswer = async () => {
  throw new Error("You appear to be offline, that change was not saved.");
};

/** What a harness is told: the Winnie, the rename's answer, and whether the rename starts open. */
export interface SummaryHarnessOptions {
  rename?: RenameAnswer;
  renaming?: boolean;
  /** Called with every press of Start or Pause Winnie. */
  onToggle?: () => void;
  /** The Winnie's Discord notifications are paused: the menu's warning dot shows (#624). */
  attention?: boolean;
  /** Called when the Give up dialog was held to the end (spec #165). */
  onGiveUp?: () => void;
  /** Called with every press of Pick up again, the summary's or the menu's (spec #165). */
  onPickUp?: () => void;
  /** The change highlight the summary lays over itself (#671), or undefined for none. */
  highlight?: () => unknown;
  /** Called with every press of the Briefing's pencil, and of the menu's Add or Edit Briefing (#766). */
  onBriefing?: () => void;
}

/**
 * The summary of one fixture Winnie, as the Workspace's container draws it.
 * @param winnie the Winnie, read at the surface clock's time
 * @param options the rename's answer, whether it starts open, a spy for Start or Pause Winnie, and the menu's warning dot
 * @returns the component
 */
export function summaryHarness(winnie: FixtureRunWinnie, options: SummaryHarnessOptions = {}) {
  return defineComponent({
    name: "SummaryHarness",
    setup() {
      const clock = useSurfaceClock();
      const name = ref(winnie.name);
      const renaming = ref(options.renaming ?? false);
      const error = ref<string>();
      const failedDraft = ref<string>();
      const giveUp = ref<{ open: () => void; close: () => void } | null>(null);
      const state = winnieState(winnie);
      const briefing = useBriefingFold(() => state);

      async function rename(draft: string) {
        const outcome = renameOutcome(i18n.global.t, draft, name.value);
        if (outcome.action === "cancel") {
          renaming.value = false;
          return;
        }
        if (outcome.action === "refuse") {
          error.value = outcome.message;
          return;
        }
        const before = name.value;
        name.value = outcome.name;
        renaming.value = false;
        try {
          name.value = await (options.rename ?? renamed)(outcome.name);
        }
        catch (failure) {
          name.value = before;
          renaming.value = true;
          failedDraft.value = draft;
          error.value = (failure as Error).message;
        }
      }

      return () => [
        h(WinnieSummary, {
          "name": name.value,
          "state": state,
          "mood": winniebertMood(winnie, clock.now.value),
          "total": { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
          "won": winnie.challenges.filter(c => c.status === "won").length,
          "challengeCount": winnie.challenges.length,
          // A Gauntlet's line under the name (spec #698), as `WorkspaceWinnieSummary` makes it
          "gauntlet": winnie.gameMode === "gauntlet"
            ? {
                runNumber: winnie.runNumber,
                lives: winnie.lives,
                livesPerChallenge: winnie.livesPerChallenge,
                left: livesLeft(winnie, winnie.challenges),
              }
            : undefined,
          // Its Run by the Total Timer (#735)
          "run": winnie.gameMode === "gauntlet"
            ? runTimer({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, winnie.runStartSeconds)
            : undefined,
          "renaming": renaming.value,
          "renameError": error.value,
          "renameDraft": failedDraft.value,
          "onUpdate:renaming": (open: boolean) => {
            renaming.value = open;
            if (!open) {
              error.value = undefined;
              failedDraft.value = undefined;
            }
          },
          "onRename": rename,
          "onToggle": () => options.onToggle?.(),
          "onPickUp": () => options.onPickUp?.(),
        }, {
          menu: () => h(WinnieOverflowMenu, {
            state,
            attention: options.attention ?? false,
            gauntlet: winnie.gameMode === "gauntlet",
            briefed: Boolean(winnie.briefing),
            onRename: () => {
              renaming.value = true;
            },
            onBriefing: () => options.onBriefing?.(),
            onGiveUp: () => giveUp.value?.open(),
            onPickUp: () => options.onPickUp?.(),
          }),
          highlight: options.highlight,
          briefing: winnie.briefing
            ? () => h(UiBriefing, {
                variant: "panel",
                class: "w-full basis-full max-sm:col-span-2",
                text: winnie.briefing!,
                open: briefing.open.value,
                onToggle: () => briefing.toggle(),
              }, {
                edit: () => h(UiIconButton, {
                  class: "size-11!",
                  icon: "edit",
                  variant: "ghost",
                  size: "sm",
                  label: i18n.global.t("briefing.edit"),
                  onClick: () => options.onBriefing?.(),
                }),
              })
            : undefined,
        }),
        h(GiveUpModal, {
          ref: giveUp,
          name: name.value,
          onConfirm: () => {
            options.onGiveUp?.();
            giveUp.value?.close();
          },
        }),
      ];
    },
  });
}
