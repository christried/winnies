// The Winnie's summary as the run's stories render it (#412): the product's `WinnieSummary` fed from a fixture Winnie,
// with the product's rename rule (`renameOutcome`) and a fixture for the rename's request. The container in the app is
// `WorkspaceWinnieSummary`; this is its stand-in for a story, which has no store. The Winnie's menu is the product's
// `WinnieOverflowMenu` (#413): its Rename opens the rename, as the app's container does.

import type { FixtureRunWinnie } from "./run-fixtures";
import { defineComponent, h, ref } from "vue";
import WinnieOverflowMenu from "../../app/components/winnie/winnie-overflow-menu.vue";
import WinnieSummary from "../../app/components/winnie/winnie-summary.vue";
import { useSurfaceClock } from "../../app/composables/use-surface-clock";
import { renameOutcome } from "../../app/utils/winnie-name";
import { winniebertMood } from "../../shared/utils/mood";
import { winnieState } from "../../shared/utils/winnie-state";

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
}

/**
 * The summary of one fixture Winnie, as the Workspace's container draws it.
 * @param winnie the Winnie, read at the surface clock's time
 * @param options the rename's answer, whether it starts open, and a spy for Start or Pause Winnie
 * @returns the component
 */
export function summaryHarness(winnie: FixtureRunWinnie, options: SummaryHarnessOptions = {}) {
  return defineComponent({
    name: "SummaryHarness",
    setup() {
      const clock = useSurfaceClock();
      const name = ref(winnie.name);
      const renaming = ref(options.renaming ?? false);
      const saving = ref(false);
      const error = ref<string>();

      async function rename(draft: string) {
        const outcome = renameOutcome(draft, name.value);
        if (outcome.action === "cancel") {
          renaming.value = false;
          return;
        }
        if (outcome.action === "refuse") {
          error.value = outcome.message;
          return;
        }
        saving.value = true;
        error.value = undefined;
        try {
          name.value = await (options.rename ?? renamed)(outcome.name);
          renaming.value = false;
        }
        catch (failure) {
          error.value = (failure as Error).message;
        }
        finally {
          saving.value = false;
        }
      }

      return () => h(WinnieSummary, {
        "name": name.value,
        "createdAt": winnie.createdAt,
        "state": winnieState(winnie),
        "mood": winniebertMood(winnie, clock.now.value),
        "total": { accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince },
        "won": winnie.challenges.filter(c => c.status === "won").length,
        "challengeCount": winnie.challenges.length,
        "runningCount": winnie.challenges.filter(c => c.runningSince !== null).length,
        "renaming": renaming.value,
        "renameSaving": saving.value,
        "renameError": error.value,
        "onUpdate:renaming": (open: boolean) => {
          renaming.value = open;
          error.value = undefined;
        },
        "onRename": rename,
        "onToggle": () => options.onToggle?.(),
      }, {
        menu: () => h(WinnieOverflowMenu, {
          onRename: () => {
            renaming.value = true;
          },
        }),
      });
    },
  });
}
