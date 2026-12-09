import type { MaterialIconName } from "./material-icons";
import type { MessageKey } from "./translate";

/**
 * The states a pill can show (03-components.md `state-pill`): the Overlay's offline chip, and Given up wherever a Given up
 * Winnie is summed up (spec #165, `phone-part5.md` `state-pill`). The pills of the rows, the summaries' other states and
 * the Complete areas went with 1.1.1 (#499), and their variants with them.
 */
export const STATE_PILL_VARIANTS = ["offline", "given-up"] as const;

/** One of the states. */
export type StatePillVariant = (typeof STATE_PILL_VARIANTS)[number];

// The icon and the built-in word of each state, so one never reads by colour alone (07-accessibility.md, Non-colour
// cues). The word is 06-copy.md's (sections B and F) and the status card's, as its message key.
export const STATE_PILLS: Record<StatePillVariant, { icon: MaterialIconName; word: MessageKey }> = {
  "offline": { icon: "cloud_off", word: "overlay.offline" },
  "given-up": { icon: "flag", word: "common.givenUp" },
};
