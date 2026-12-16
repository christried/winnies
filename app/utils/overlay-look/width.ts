import type { OverlaySettings, OverlayWidth } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";

/** The card's width at M, in px (`02-tokens.md` "Overlay sizes"). Normal is today's. */
const WIDTH_PX = { narrow: 540, normal: 660, wide: 800 } as const satisfies Record<OverlayWidth, number>;

/**
 * How wide the Overlay is (#690, frame 29c): narrow, normal or wide. The frame is always the corner card top left in its
 * 1920 × 1080 stage (spec #807, #826; `overlay-look.css`), and carries its width at M as `--overlay-card-w`; the size's
 * `zoom` scales it with the rest of the card.
 * @param settings the Overlay settings
 * @returns the frame's attributes and custom properties
 */
export function widthLook(settings: OverlaySettings): OverlayLook {
  return {
    attrs: { "data-ov-width": settings.width },
    vars: { "--overlay-card-w": `${WIDTH_PX[settings.width]}px` },
  };
}
