import type { ShowSwitch } from "./show-switch";

/**
 * What shows: Winniebert (#694, frame 29a), small in the header, off by default. The hand-off's `mood` icon has no cut
 * among its icon files: the disc takes `celebration` (docs/design-deviations.md).
 */
export const WINNIEBERT_SWITCHES: readonly ShowSwitch[] = [
  {
    field: "showWinniebert",
    icon: "celebration",
    title: "overlaySettings.shows.winniebert",
    note: "overlaySettings.shows.winniebertNote",
  },
];
