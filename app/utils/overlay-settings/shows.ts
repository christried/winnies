import type { ShowSwitch } from "./show-switch";
import { PART_SWITCHES } from "./shows-parts";
import { PLAYER_SWITCHES } from "./shows-players";
import { WINNIEBERT_SWITCHES } from "./shows-winniebert";

export type { OverlayShowField, ShowSwitch } from "./show-switch";

/**
 * The switches of What shows, in the hand-off's order (frame 29a): the card's parts (#689), the Players (#695), then
 * Winniebert (#694). Each ticket fills its own list in its own file; the group (`OverlaySettingsShows`) draws them all,
 * and the Won Challenges' choice after them (#688).
 */
export const SHOW_SWITCHES: readonly ShowSwitch[] = [
  ...PART_SWITCHES,
  ...PLAYER_SWITCHES,
  ...WINNIEBERT_SWITCHES,
];
