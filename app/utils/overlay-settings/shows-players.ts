import type { ShowSwitch } from "./show-switch";

/**
 * What shows: the Players (#695, frame 29a): their chips, or All, on the Winnies that have Players on. The hand-off's
 * `groups` has no cut: `group` stands in, as on the Winnie settings' Players switch (#682, docs/design-deviations.md).
 */
export const PLAYER_SWITCHES: readonly ShowSwitch[] = [
  {
    field: "showPlayers",
    icon: "group",
    title: "overlaySettings.shows.players",
    note: "overlaySettings.shows.playersNote",
  },
];
