import type { WinnieState } from "../../shared/utils/winnie-state";
import type { BriefingChoice } from "../utils/briefing-fold";
// Vue is imported explicitly, as `use-shared-changes.ts` does, so a component test can import this file.
import { computed, ref, watch } from "vue";
import { briefingOpen } from "../utils/briefing-fold";
import { useWinniesMotion } from "./use-winnies-motion";

/**
 * Whether a Briefing shows open (#766, spec #763), for one page and one Winnie: the fold rule (`briefingOpen`) on the
 * Winnie state, live, until the person opens or folds it themselves. Their choice is kept in the page only, until reload.
 *
 * A Winnie that starts while the person watches, who has not chosen, folds it once the start's own moment has played
 * (04-motion-and-sound.md Part 13): R25's ring, `--dur-land`, the longest part of a start. Under reduced motion it folds
 * at once.
 * @param state the Winnie state now
 * @returns whether it is open; `toggle`, the person's press on its head; and `forget`, which lets the rule decide again
 */
export function useBriefingFold(state: () => WinnieState) {
  const m = useWinniesMotion();
  const choice = ref<BriefingChoice>(null);
  // What the rule says, a start's fold held back until its moment has played.
  const ruled = ref(briefingOpen(state(), null));
  let changes = 0;
  watch(() => briefingOpen(state(), null), async (open) => {
    const id = ++changes;
    if (!open)
      await m.wait(m.T().D.land);
    if (id === changes)
      ruled.value = open;
  });
  const open = computed(() => choice.value === null
    ? ruled.value
    : choice.value === "open");
  return {
    open,
    /** The person opens a folded Briefing or folds an open one: their choice from now on. */
    toggle() {
      choice.value = open.value
        ? "folded"
        : "open";
    },
    /** Forgets the person's choice: another Winnie is shown, which the rule decides for at once. */
    forget() {
      changes++;
      choice.value = null;
      ruled.value = briefingOpen(state(), null);
    },
  };
}
