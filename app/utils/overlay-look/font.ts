import type { OverlayFont, OverlaySettings } from "../../../shared/schemas/overlay-settings";
import type { OverlayLook } from "./look";

/** A font of the Overlay: its family, as `fonts.css` declares it, and the one weight it is drawn at. */
export interface OverlayFontFace {
  /** The family's name in `app/assets/fonts/fonts.css` */
  family: string;
  /** Its one weight, set as `--font-weight-display` */
  weight: number;
}

/**
 * The twelve fonts, each self-hosted at one weight: the hand-off's six (`02-tokens.md` "Overlay fonts", frame 29d) and
 * #828's six. Every timer digit sits in a fixed slot (`UiTotalTimer`), so no font's digits wobble, whatever its figures'
 * widths: each of the new six has digits no wider than the slot, 0.7em.
 */
export const OVERLAY_FONT_FACES: Readonly<Record<OverlayFont, OverlayFontFace>> = {
  mochiy: { family: "Mochiy Pop One", weight: 400 },
  fredoka: { family: "Fredoka", weight: 600 },
  baloo: { family: "Baloo 2", weight: 700 },
  nunito: { family: "Nunito", weight: 800 },
  lexend: { family: "Lexend", weight: 600 },
  atkinson: { family: "Atkinson Hyperlegible", weight: 700 },
  inter: { family: "Inter", weight: 700 },
  poppins: { family: "Poppins", weight: 600 },
  montserrat: { family: "Montserrat", weight: 700 },
  rubik: { family: "Rubik", weight: 600 },
  outfit: { family: "Outfit", weight: 600 },
  spacegrotesk: { family: "Space Grotesk", weight: 700 },
};

/**
 * The display stack of a font: the font, then the body face for what it lacks, then the device's fonts, which draw the
 * emoji as everywhere else in the app (`docs/design-deviations.md`, #691). Neither Mochiy nor another of the twelve stands
 * in it, so a browser downloads only the chosen font.
 * @param font the chosen one of the twelve
 * @returns the CSS font-family list
 */
export function overlayFontStack(font: OverlayFont): string {
  return `'${OVERLAY_FONT_FACES[font].family}', 'M PLUS Rounded 1c', ui-rounded, system-ui, sans-serif`;
}

/** Kawaii's timer slots (`winnies-tokens.css` layer 2), which Minimal narrows to Lexend's. */
const KAWAII_TIMER_SLOTS = { "--timer-digit-w": "0.7em", "--timer-colon-w": "0.36em" };

/**
 * The Overlay's font (#691): the display face of its names, games, timers, pills, the WON! stamp and the Complete
 * banner, which read `--font-display` and `--font-weight-display`; the Variants keep the body face. Mochiy Pop One,
 * the default, is today's display stack, which the frame leaves as it is in Kawaii.
 *
 * In Minimal (spec #653, #720) the font stays the Streamer's: Minimal's Lexend on <html> is set back on the frame, Mochiy
 * too, and the timers keep Kawaii's slots for every font but Lexend, whose width Minimal's slots are made for.
 * @param settings the Overlay settings
 * @returns the frame's attributes and custom properties
 */
export function fontLook(settings: OverlaySettings): OverlayLook {
  const attrs = { "data-ov-font": settings.font };
  const minimal = settings.look === "minimal";
  const slots = minimal && settings.font !== "lexend"
    ? KAWAII_TIMER_SLOTS
    : {};
  if (settings.font === "mochiy") {
    return {
      attrs,
      vars: minimal
        ? {
            "--font-display": "var(--p-font-display)",
            "--font-weight-display": String(OVERLAY_FONT_FACES.mochiy.weight),
            ...slots,
          }
        : {},
    };
  }
  return {
    attrs,
    vars: {
      "--font-display": overlayFontStack(settings.font),
      "--font-weight-display": String(OVERLAY_FONT_FACES[settings.font].weight),
      ...slots,
    },
  };
}
