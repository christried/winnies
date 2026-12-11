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
