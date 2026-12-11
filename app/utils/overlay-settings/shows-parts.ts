import type { ShowSwitch } from "./show-switch";

/**
 * What shows: the card's parts (#689, frame 29a), in this order: the Winnie name, Total Timer, Progress, Challenge
 * Timers, Win Conditions, Counters, Losses, Faces and the Pinned marker. The hand-off's `title`, `avg_pace` and `keep`
 * have no cuts: `sell`, `schedule` and `push_pin` stand in (docs/design-deviations.md).
 */
export const PART_SWITCHES: readonly ShowSwitch[] = [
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
];
