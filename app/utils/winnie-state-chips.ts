import type { WinnieState } from "../../shared/utils/winnie-state";
import type { MaterialIconName } from "./material-icons";
import type { Translate } from "./translate";
import { PROFILE_FILTER_STATES } from "../../shared/utils/winnie-sorts";

// The Profile's Winnie states (#612, #725): each state's word and icon, on its cards and its filter chips. The admin
// panel's list of Winnies filters by the same chips (spec #808 story 31, #833).

/** Each Winnie state's word on the Profile. */
export const PROFILE_STATE_WORDS = {
  "not-started": "profile.winnies.state.notStarted",
  "running": "profile.winnies.state.running",
  "paused": "profile.winnies.state.paused",
  "given-up": "profile.winnies.state.givenUp",
  "complete": "profile.winnies.state.complete",
} as const satisfies Record<WinnieState, string>;

/** Each Winnie state's icon on the Profile. */
export const PROFILE_STATE_ICONS = {
  "not-started": "radio_button_unchecked",
  "running": "timer",
  "paused": "pause",
  "given-up": "flag",
  "complete": "emoji_events",
} as const satisfies Record<WinnieState, MaterialIconName>;

/**
 * The filter chips of the Winnie states, in the chips' order, for `UiFilterChips`.
 * @param t the reader's translate function
 * @returns each chip's state, word and icon
 */
export function winnieStateChips(t: Translate): { value: WinnieState; label: string; icon: MaterialIconName }[] {
  return PROFILE_FILTER_STATES.map(state => ({
    value: state,
    label: t(PROFILE_STATE_WORDS[state]),
    icon: PROFILE_STATE_ICONS[state],
  }));
}
