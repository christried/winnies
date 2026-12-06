import type { ReconnectPhase } from "~/utils/reconnect-banner";
import type { PollConnection } from "~/utils/shared-poll";
import type { SharedWinnie } from "~/utils/shared-view";
import { rowHighlights } from "~/utils/change-highlight";
import { connectionSentence } from "~/utils/live-sentences";
import { BACK_LIVE_HOLD_MS } from "~/utils/reconnect-banner";
import { snapshotComparison } from "~/utils/snapshot-comparison";

/** What the page hands the banner's moment. */
export interface ReconnectBannerInput {
  /** The poll's current snapshot */
  winnie: () => SharedWinnie | undefined;
  /** The poll's connection */
  connection: () => PollConnection;
  /** When the last Back live came (`useSharedPoll().backLiveAt`) */
  backLiveAt: () => number | null;
  /** The banner's pill, which Back live slides out */
  banner: () => HTMLElement | null;
}

/**
 * Reconnecting and Back live on the Shared View (#441, spec #432, #173; B02 and B03, frame 17e). Reconnecting shows the
 * banner and mutes the content. The first good answer after it is Back live: the banner turns Matcha, holds 1.6 s and
 * slides out, and only then is the new snapshot shown, so the change highlight (#438) plays the catch-up against the
 * snapshot shown before the outage. A page with no snapshot on show (its first load failed) has nothing to hold: Back
 * live brings its first one at once. The page's one polite live region says Reconnecting and Back live.
 *
 * @param o the poll's snapshot, connection and last Back live, and the banner's element
 * @returns `phase`, the banner's phase or null when it is away; `missed`, something changed while the page was away;
 *   and `shown`, the snapshot the page shows
 */
export function useReconnectBanner(o: ReconnectBannerInput) {
  const m = useWinniesMotion();
  const { t } = useI18n();
  const { announce } = useLiveRegion();
  const phase = ref<ReconnectPhase | null>(null);
  const missed = ref(false);
  const shown = shallowRef(o.winnie());
  let hold: ReturnType<typeof setTimeout> | undefined;

  watch(o.connection, (to, from) => {
    const sentence = connectionSentence(t, from, to);
    if (sentence)
      announce(sentence);

    if (to !== "live") {
      clearTimeout(hold);
      phase.value = to === "reconnecting"
        ? "reconnecting"
        : null;
    }
  });

  // One watcher for both: the answer that ends Reconnecting brings the snapshot and Back live in the same flush.
  watch([o.winnie, o.backLiveAt], ([winnie, at], [, atBefore]) => {
    if (at !== null && at !== atBefore) {
      const before = shown.value;
      missed.value = !!before && !!winnie && rowHighlights(snapshotComparison(before, winnie)).length > 0;
      phase.value = "back-live";
      if (!before)
        shown.value = winnie;
      clearTimeout(hold);
      hold = setTimeout(async () => {
        await m.bannerOut(o.banner());
        if (phase.value !== "back-live")
          return;
        phase.value = null;
        shown.value = o.winnie();
      }, BACK_LIVE_HOLD_MS);
      return;
    }

    if (phase.value === null)
      shown.value = winnie;
  });

  onUnmounted(() => clearTimeout(hold));

  return {
    phase,
    missed,
    shown,
  };
}
