import type { OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";
import { coloursLook } from "./colours";
import { fontLook } from "./font";
import { showsLook } from "./shows";
import { overlayScale, sizeLook } from "./size";
import { widthLook } from "./width";

// How the Overlay's card looks by its Owner's settings (#688, spec #477): one module per group of the settings page,
// each `(settings) => { attrs, vars }`, merged here for the card's frame, which sets them as its `data-*` attributes and
// its CSS custom properties. `app/assets/css/overlay-look.css` holds the rules that read them, one section a group. A
// group's ticket writes its own module and its own section, and this file does not change:
//
// - `shows.ts`: what shows (#689, #694, #695); the card and its rows leave a hidden part out of their templates.
// - `width.ts`: how wide it is (#690); it always sits top left, the corner card (spec #807, #826).
// - `size.ts`: the size, as one scale factor of the whole card (#690): `overlayScale`, set as `--ov-scale`, which the
//   card's frame takes as its `zoom` and divides its 48 px safe margin by, so proportions hold and the margin stays.
// - `font.ts`: the font of the display face (#691).
// - `colours.ts`: the background, opacity, palette and accent (#692), which set the card's `--ov-*` colours
//   (`winnies-tokens.css`, layer 3: today's tokens until a palette sets them).
//
// Two groups are no look of the frame. Motion is the surface's (#693): `overlayMotion` in `motion.ts` gives the
// attributes its host puts on the surface root. The paging is the pages': `paging.ts` hands them the settings' count,
// seconds and Won Challenges.

export type { OverlayLook } from "./look";
export { overlayScale } from "./size";

/**
 * The card's look by the Owner's Overlay settings.
 * @param settings the Owner's choices, or the defaults
 * @returns the frame's `data-*` attributes, and its style: the CSS custom properties of every group
 */
export function overlayLook(settings: OverlaySettings): { attrs: Record<string, string>; style: Record<string, string> } {
  const looks: OverlayLook[] = [
    showsLook(settings),
    widthLook(settings),
    sizeLook(settings),
    fontLook(settings),
    coloursLook(settings),
  ];
  return {
    attrs: Object.assign({}, ...looks.map(look => look.attrs)),
    style: Object.assign({
      "--ov-scale": String(overlayScale(settings)),
    }, ...looks.map(look => look.vars)),
  };
}
