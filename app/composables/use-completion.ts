/**
 * Handles a Winnie completion: Timer stopping and celebration
 */
export function useCompletion() {
  const winnieStore = useWinnieStore();

  watch(
    () => [winnieStore.currentWinnieId, winnieStore.isComplete] as const,
    ([winnieId, complete], [previousId, previousComplete]) => {
      if (winnieId !== previousId)
        return;

      // Completing stops every timer on the server
      if (complete && previousComplete === false)
        winnieStore.refreshCurrentWinnie();
    },
  );

  // Only the first Complete of a Winnie is celebrated, and only where the Owner's own action caused it (#182)
  watch(() => winnieStore.firstCompletions, () => celebrate());
}

/** Runs the celebration unless the visitor asked for less motion. */
async function celebrate() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;

  const { default: confetti } = await import("canvas-confetti");
  // TODO: Make more fancy firework stuff: https://www.kirilv.com/canvas-confetti/
  confetti({ particleCount: 400, spread: 250 });
}
