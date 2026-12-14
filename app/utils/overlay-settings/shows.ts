import type { Look } from "../../../shared/constants";
import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { MaterialIconName } from "../material-icons";
import type { MessageKey } from "../translate";

/** A part of the Overlay that What shows turns on or off: a setting that is a switch. */
export type OverlayShowField = { [K in keyof OverlaySettings]: OverlaySettings[K] extends boolean ? K : never }[keyof OverlaySettings];

/** One switch of What shows (frame 29a): a row with its icon, its name, a note under it if it has one, and its switch. */
export interface ShowSwitch {
  /** The setting it turns on or off */
  field: OverlayShowField;
  /** The icon on its disc */
  icon: MaterialIconName;
  /** Its name, also the switch's */
  title: MessageKey;
  /** The line under its name */
  note?: MessageKey;
}

/**
 * The switches of What shows, in the hand-off's order (frame 29a): the card's parts (#689), the Players (#695), then
 * Winniebert (#694). The group (`OverlaySettingsShows`) draws them all, and the Won Challenges' choice after them (#688).
 *
 * The hand-off's `title`, `avg_pace`, `keep`, `groups` and `mood` have no cuts: `sell`, `schedule`, `push_pin`, `group`
 * (as on the Winnie settings' Players switch, #682) and `celebration` stand in (docs/design-deviations.md).
 */
export const SHOW_SWITCHES: readonly ShowSwitch[] = [
  { field: "showName", icon: "sell", title: "overlaySettings.shows.name" },
  { field: "showTotal", icon: "timer", title: "overlaySettings.shows.total" },
  {
    field: "showProgress",
    icon: "check_circle",
    title: "overlaySettings.shows.progress",
    note: "overlaySettings.shows.progressNote",
  },
  {
    field: "showTimers",
    icon: "schedule",
    title: "overlaySettings.shows.timers",
    note: "overlaySettings.shows.timersNote",
  },
  { field: "showConditions", icon: "flag", title: "overlaySettings.shows.conditions" },
  { field: "showCounters", icon: "exposure_plus_1", title: "overlaySettings.shows.counters" },
  {
    field: "showLosses",
    icon: "heart_broken",
    title: "overlaySettings.shows.losses",
    note: "overlaySettings.shows.lossesNote",
  },
  { field: "showFaces", icon: "sentiment_satisfied", title: "overlaySettings.shows.faces" },
  { field: "showPinned", icon: "push_pin", title: "overlaySettings.shows.pinned" },
  {
    field: "showPlayers",
    icon: "group",
    title: "overlaySettings.shows.players",
    note: "overlaySettings.shows.playersNote",
  },
  {
    field: "showWinniebert",
    icon: "celebration",
    title: "overlaySettings.shows.winniebert",
    note: "overlaySettings.shows.winniebertNote",
  },
];

/** What the Minimal Look never shows on the Overlay, whatever its switch (spec #653, #720). */
const NOT_IN_MINIMAL: readonly OverlayShowField[] = ["showFaces", "showWinniebert"];

/**
 * The switches of What shows that the Overlay's Look draws (frame 26i): in Minimal not the Faces' and Winniebert's, which
 * it never shows. Hidden, not disabled: their values stay, and Kawaii shows them again.
 * @param look the Overlay's Look in hand
 * @returns the switches, in their order
 */
export function shownSwitches(look: Look): readonly ShowSwitch[] {
  return look === "minimal"
    ? SHOW_SWITCHES.filter(part => !NOT_IN_MINIMAL.includes(part.field))
    : SHOW_SWITCHES;
}
