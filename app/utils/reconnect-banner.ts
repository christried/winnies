import type { MaterialIconName } from "./material-icons";
import type { Translate } from "./translate";
import { lastSavedAgo } from "./connection";

// The Shared View's banner over its header (#441, spec #432, #173; B02 and B03, frame 17e, 03-components.md
// `reconnect-banner`): what it says in each of its two phases, as a pure function the node tests drive.

/** How long Back live holds before the banner slides out (B03). */
export const BACK_LIVE_HOLD_MS = 1600;

/** reconnecting: Mist with a spinner (B02); back-live: Matcha, for 1.6 s before it slides out (B03). */
export type ReconnectPhase = "reconnecting" | "back-live";

/** What the banner shows. */
export interface ReconnectBannerLook {
  tone: ReconnectPhase;
  /** The icon at its start: the spinner while Reconnecting */
  icon: MaterialIconName;
  /** "Reconnecting…" or "Back live" */
  text: string;
  /** "Last update {m:ss} ago" while Reconnecting with a snapshot on show, else null */
  detail: string | null;
  /** It offers Retry now */
  retry: boolean;
}

/**
 * The banner of a phase.
 *
 * @param t the Viewer's translate function
 * @param phase Reconnecting or Back live
 * @param lastGoodAt when the last good answer came, in the server clock's milliseconds; null while the page has no
 *   snapshot yet, so there is no last update to name
 * @param now the surface clock's time
 * @returns the banner's look
 */
export function reconnectBanner(t: Translate, phase: ReconnectPhase, lastGoodAt: number | null, now: number): ReconnectBannerLook {
  if (phase === "back-live") {
    return {
      tone: phase,
      icon: "check_circle",
      text: t("shared.connection.backLive"),
      detail: null,
      retry: false,
    };
  }

  return {
    tone: phase,
    icon: "progress_activity",
    text: t("shared.connection.reconnecting"),
    detail: lastGoodAt === null
      ? null
      : t("shared.connection.lastUpdate", {
          time: lastSavedAgo(lastGoodAt, now),
        }),
    retry: true,
  };
}
