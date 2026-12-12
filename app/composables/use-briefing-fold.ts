import type { WinnieState } from "../../shared/utils/winnie-state";
import type { BriefingChoice } from "../utils/briefing-fold";
// Vue is imported explicitly, as `use-shared-changes.ts` does, so a story can import this file.
import { computed, ref } from "vue";
import { briefingOpen } from "../utils/briefing-fold";

/**
 * Whether a Briefing shows open (#766, spec #763), for one page and one Winnie: the fold rule (`briefingOpen`) on the
 * Winnie state, live, until the person opens or folds it themselves. Their choice is kept in the page only, until reload.
 * @param state the Winnie state now
 * @returns whether it is open; `toggle`, the person's press on its head; and `forget`, which lets the rule decide again
 */
export function useBriefingFold(state: () => WinnieState) {
  const choice = ref<BriefingChoice>(null);
  const open = computed(() => briefingOpen(state(), choice.value));
  return {
    open,
    /** The person opens a folded Briefing or folds an open one: their choice from now on. */
    toggle() {
      choice.value = open.value
        ? "folded"
        : "open";
    },
    /** Forgets the person's choice: another Winnie is shown. */
    forget() {
      choice.value = null;
    },
  };
}
