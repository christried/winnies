/** A sigh under way: the Mood it holds, whether it may go on, and what it plays. */
export interface GlumSigh<Mood extends string> {
  /** The Mood the part had before it turned Glum, which it shows again until its turn */
  from: Mood;
  /** Whether the sigh may go on: the part is still mounted and its Mood has not changed since */
  still: () => boolean;
  /**
   * Keeps an animation of the sigh, so a change of Mood cancels it.
   * @param played what a recipe played: an animation, several, or none
   * @returns what it was given
   */
  keep: <Played extends Animation | Animation[] | null>(played: Played) => Played;
}

/**
 * The Mood hold of the give-up moment (C06, C07; spec #763), which `UiWinniebert` and `UiFace` share: a part that has
 * just turned Glum shows the Mood it had until its turn in the moment. Any change of Mood ends the hold (`release`) and
 * cancels what the sigh plays, so a give up the server refuses leaves the part at rest in the Mood it goes back to.
 * @param mood the part's Mood now
 * @param release lets go of what the part holds
 * @returns `begin`, which starts a sigh: null under reduced motion, with the Celebratory tier off, or when the part has
 *   not just turned Glum
 */
export function useGlumHold<Mood extends string>(mood: () => Mood, release: () => void) {
  const m = useWinniesMotion();
  // The Mood before the latest change, and which sigh is the latest.
  let before: Mood | null = null;
  let sighs = 0;
  let mounted = true;
  let played: Animation[] = [];
  const stop = () => {
    const playing = played;
    played = [];
    playing.forEach(a => a.cancel());
  };
  onBeforeUnmount(() => {
    mounted = false;
  });
  watch(mood, (_, prev) => {
    before = prev;
    sighs++;
    stop();
    release();
  }, { flush: "sync" });

  return {
    /**
     * Starts a sigh, called in the render that turned the part Glum.
     * @returns the sigh, or null when none plays
     */
    begin(): GlumSigh<Mood> | null {
      const from = before;
      if (!m.on("cel") || mood() !== "glum" || from === null || from === "glum")
        return null;
      stop();
      const id = ++sighs;
      return {
        from,
        still: () => mounted && id === sighs,
        keep(result) {
          for (const a of [result].flat()) {
            if (!a)
              continue;
            played.push(a);
            // A finished animation leaves the list: only one still playing is cancelled.
            void a.finished.then(() => {
              played = played.filter(p => p !== a);
            }, () => {});
          }
          return result;
        },
      };
    },
  };
}
