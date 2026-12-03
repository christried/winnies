import type { WinnieState } from "../../shared/utils/winnie-state";
import type { MaterialIconName } from "./material-icons";

/** The nine states a pill can show, in the handoff's order (03-components.md `state-pill`). */
export const STATE_PILL_VARIANTS = [
  "running",
  "paused",
  "complete",
  "won",
  "pinned",
  "gone",
  "error",
  "offline",
  "loading",
] as const;

/** One of the nine states. */
export type StatePillVariant = (typeof STATE_PILL_VARIANTS)[number];

// The icon and the built-in word of each state, so one never reads by colour alone (07-accessibility.md, Non-colour
// cues). The words are 06-copy.md's (A4 and section B) and the status card's; "Gone" and "Error" are the human's copy
// decision (#321), as the handoff has none for them. "Loading…" carries the real ellipsis.
export const STATE_PILLS: Record<StatePillVariant, { icon: MaterialIconName; word: string }> = {
  running: { icon: "timer", word: "Running" },
  paused: { icon: "pause", word: "Paused" },
  complete: { icon: "emoji_events", word: "Complete" },
  won: { icon: "check_circle", word: "Won" },
  pinned: { icon: "push_pin", word: "Pinned" },
  gone: { icon: "link_off", word: "Gone" },
  error: { icon: "error", word: "Error" },
  offline: { icon: "cloud_off", word: "Offline" },
  loading: { icon: "progress_activity", word: "Loading…" },
};

/** The summary's pill: which variant, and the word it shows in place of the built-in one. */
export interface WinniePill {
  /** The pill's colour and icon. */
  variant: Extract<StatePillVariant, "running" | "paused" | "complete">;
  /** What it says, in place of the built-in word. */
  word: string;
}

/**
 * The pill of a Winnie's summary (#176, #180): the Winnie state as a word.
 * @param state where the Winnie stands: Not started, Running, Paused or Complete
 * @param runningCount how many of its Challenges run
 * @returns "Running", "Running · N" from two running Challenges, "Paused" or "Complete"; none while Not started
 */
export function winniePill(state: WinnieState, runningCount: number): WinniePill | null {
  switch (state) {
    case "not-started":
      return null;
    case "running":
      return {
        variant: "running",
        word: runningCount >= 2
          ? `Running · ${runningCount}`
          : STATE_PILLS.running.word,
      };
    case "paused":
      return { variant: "paused", word: STATE_PILLS.paused.word };
    case "complete":
      return { variant: "complete", word: STATE_PILLS.complete.word };
  }
}
