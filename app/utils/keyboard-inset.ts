/** The two viewports' heights and offset, in CSS px, as `window.innerHeight` and `window.visualViewport` give them. */
export interface Viewports {
  /** The layout viewport's height, which a fixed or top-layer box spans. */
  layoutHeight: number;
  /** The visual viewport's height: what is left above the on-screen keyboard. */
  visualHeight: number;
  /** How far the visual viewport is scrolled down inside the layout viewport. */
  visualTop: number;
}

/** How much of a fixed box's height lies out of sight, above and below what the person sees. */
export interface KeyboardInset {
  /** Above the visual viewport, in px. */
  top: number;
  /** Below it, under the on-screen keyboard, in px. */
  bottom: number;
}

/**
 * What a box fixed to the layout viewport has out of sight while the on-screen keyboard is up (#674): a phone's browser
 * shrinks only the visual viewport for its keyboard, and may scroll it, so a sheet docked to the bottom edge would sit
 * under the keyboard with its actions. Padding the sheet's frame by these keeps it, its field and its actions in sight.
 * @param viewports the two viewports
 * @param viewports.layoutHeight the layout viewport's height
 * @param viewports.visualHeight the visual viewport's height
 * @param viewports.visualTop how far the visual viewport is scrolled down
 * @returns the part above and the part below, never negative
 */
export function keyboardInset({ layoutHeight, visualHeight, visualTop }: Viewports): KeyboardInset {
  const top = Math.max(0, Math.round(visualTop));
  const bottom = Math.max(0, Math.round(layoutHeight - visualHeight - visualTop));
  return { top, bottom };
}
