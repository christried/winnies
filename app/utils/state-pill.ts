import type { MaterialIconName } from "./material-icons";
import type { MessageKey } from "./translate";

/**
 * The states a pill can show (03-components.md `state-pill`): the Overlay's offline chip, Given up wherever a Given up
 * Winnie is summed up (spec #165, `phone-part5.md` `state-pill`), and every Winnie state on a Winnie card of the
 * Profile on a phone (#675, `phone-part2.md` `winnie-card`). The pills of the rows, the summaries and the Complete
 * areas went with 1.1.1 (#499).
 */
export const STATE_PILL_VARIANTS = [
  "offline",
  "not-started",
  "running",
  "paused",
  "given-up",
  "complete",
] as const;

/** One of the states. */
export type StatePillVariant = (typeof STATE_PILL_VARIANTS)[number];

// The icon and the built-in word of each state, so one never reads by colour alone (07-accessibility.md, Non-colour
// cues). The word is 06-copy.md's (sections B and F), the status card's and the Profile's, as its message key.
export const STATE_PILLS: Record<StatePillVariant, { icon: MaterialIconName; word: MessageKey }> = {
  "offline": { icon: "cloud_off", word: "overlay.offline" },
  "not-started": { icon: "radio_button_unchecked", word: "profile.winnies.state.notStarted" },
  "running": { icon: "timer", word: "profile.winnies.state.running" },
  "paused": { icon: "pause", word: "profile.winnies.state.paused" },
  "given-up": { icon: "flag", word: "common.givenUp" },
  "complete": { icon: "emoji_events", word: "profile.winnies.state.complete" },
};

/** A state's colours: a pill's (`StatePillVariant`), or a status chip's on the Shared View's rows, which adds Won. */
export type StateTone = StatePillVariant | "won";

/**
 * The colours of each state, tokens only: light, dark and the Dialects come with them. The Winnie states are frame
 * 21a-phone's: Running Pink, Complete Butter, Paused and Not started sunken, Not started muted; a Won Challenge's chip is
 * Won's green. In Minimal (spec #653, the kit's `chip--*`) each carries a 1px line in its edge colour. `UiStatePill` and
 * the Shared View rows' status chip both read it.
 */
export const STATE_TONES: Record<StateTone, string> = {
  "offline": "bg-offline-surface text-offline-text",
  "not-started": "bg-surface-sunken text-text-muted minimal:shadow-[inset_0_0_0_1px_var(--color-border)]",
  "running": "bg-accent text-on-accent minimal:shadow-[inset_0_0_0_1px_var(--color-accent-lip)]",
  "paused": "bg-surface-sunken text-text minimal:shadow-[inset_0_0_0_1px_var(--color-border)]",
  "given-up": "bg-gone-surface text-gone-text shadow-[inset_0_0_0_2px_var(--color-gone-border)] minimal:shadow-[inset_0_0_0_1px_var(--color-gone-border)]",
  "complete": "bg-complete text-on-accent minimal:shadow-[inset_0_0_0_1px_var(--color-complete-lip)]",
  "won": "bg-won text-on-accent minimal:shadow-[inset_0_0_0_1px_var(--color-won-lip)]",
};
