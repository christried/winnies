import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";

/**
 * How wide the Overlay is (#690, frame 29c): its width at M in px, any step of 10 from 540 to 800 (#827); Normal's 660
 * is today's. The frame is always the corner card top left in its 1920 × 1080 stage (spec #807, #826;
 * `overlay-look.css`), and carries its width as `--overlay-card-w`; the size's `zoom` scales it with the rest of the card.
 * @param settings the Overlay settings
 * @returns the frame's attributes and custom properties
 */
export function widthLook(settings: OverlaySettings): OverlayLook {
  return {
    attrs: {
      "data-ov-width": String(settings.width),
    },
    vars: { "--overlay-card-w": `${settings.width}px` },
  };
}
