import type { MaterialIconName } from "./material-icons";

/**
 * The states a pill can show (03-components.md `state-pill`). Only the Overlay's offline chip draws one: the pills of
 * the rows, the summaries and the Complete areas went with 1.1.1 (#499), and their variants with them.
 */
export const STATE_PILL_VARIANTS = ["offline"] as const;

/** One of the states. */
export type StatePillVariant = (typeof STATE_PILL_VARIANTS)[number];

// The icon and the built-in word of each state, so one never reads by colour alone (07-accessibility.md, Non-colour
// cues). The word is 06-copy.md's (section B) and the status card's.
export const STATE_PILLS: Record<StatePillVariant, { icon: MaterialIconName; word: string }> = {
  offline: { icon: "cloud_off", word: "Offline" },
};
