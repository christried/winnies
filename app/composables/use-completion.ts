import { playCompleteBurst } from "~/utils/complete-burst";
import { isPhoneWidth } from "~/utils/phone-width";

/** What the Workspace hands its Complete moment: the two containers it plays on. */
export interface CompletionParts {
  /** The summary's container: Winniebert's jump and burst, the progress flash, the Total Timer's jelly */
  summary: () => { celebrate: () => void } | null | undefined;
  /** The Complete area's container: the area that unfurls */
  area: () => { el: () => HTMLElement | null } | null | undefined;
}

/**
 * Handles a Winnie completion: Timer stopping and the first Complete's burst (C02, #425).
 * @param parts the summary and the Complete area the burst plays on
 */
export function useCompletion(parts: CompletionParts) {
  const winnieStore = useWinnieStore();
  const m = useWinniesMotion();
  const look = useLook();

  watch(
    () => [winnieStore.currentWinnieId, winnieStore.isComplete] as const,
    ([winnieId, complete], [previousId, previousComplete]) => {
      if (winnieId !== previousId)
        return;

      // Completing stops every timer on the server. For a Winnie that only reads Complete, in a change the server has
      // not answered yet (#521), the store makes this reload once the answer is there: it could show the Winnie as it was.
      if (complete && previousComplete === false)
        void winnieStore.refreshCurrentWinnie();
    },
  );

  // Only the first Complete of a Winnie is celebrated, and only where the Owner's own action caused it (#182): the
  // counter moves on a response that set first completed at, never on a load. After the render, so the area is there.
  watch(() => winnieStore.firstCompletions, () => {
    const id = winnieStore.currentWinnieId;
    void playCompleteBurst(m, {
      area: parts.area()?.el(),
      celebrate: () => parts.summary()?.celebrate(),
      // A switch begun during the wait stops it, already while its exit plays (#428).
      shown: () => winnieStore.currentWinnieId === id && winnieStore.isComplete && !winnieStore.switching,
      phone: isPhoneWidth(),
      minimal: look.value === "minimal",
    });
  }, { flush: "post" });
}
