import type { OverlayPlacement, OverlaySettings, OverlaySize, OverlayWidth } from "../../../shared/schemas/overlay-settings";
import type { MessageKey, Translate } from "../translate";
import { OVERLAY_FONT_FACES } from "../overlay-look/font";

// The words for the Overlay settings that a screen reader hears where the eye sees a picture (spec #477 story 58): the
// sizes' full names behind their letters, and the preview's look in one sentence, since the preview itself is inert.

/** Each place's name (frame 29a). */
export const PLACEMENT_NAMES: Readonly<Record<OverlayPlacement, MessageKey>> = {
  "bottom-right": "overlaySettings.placement.bottomRight",
  "bottom-left": "overlaySettings.placement.bottomLeft",
  "top-right": "overlaySettings.placement.topRight",
  "top-left": "overlaySettings.placement.topLeft",
  "sidebar-left": "overlaySettings.placement.sidebarLeft",
  "sidebar-right": "overlaySettings.placement.sidebarRight",
};

/** Each width's name. */
export const WIDTH_NAMES: Readonly<Record<OverlayWidth, MessageKey>> = {
  narrow: "overlaySettings.width.narrow",
  normal: "overlaySettings.width.normal",
  wide: "overlaySettings.width.wide",
};

/** The sizes' letters, the same in every language (frame 29a). */
export const SIZE_LETTERS: Readonly<Record<OverlaySize, string>> = { s: "S", m: "M", l: "L", xl: "XL" };

/** The sizes' full names, which their letters stand for. */
export const SIZE_NAMES: Readonly<Record<OverlaySize, MessageKey>> = {
  s: "overlaySettings.size.s",
  m: "overlaySettings.size.m",
  l: "overlaySettings.size.l",
  xl: "overlaySettings.size.xl",
};

/**
 * The card's background in words: its kind, and its opacity unless it is transparent.
 * @param settings the settings in hand
 * @param t the translate function
 * @returns "Light card, 100 percent", or "Transparent"
 */
function backgroundWords(settings: OverlaySettings, t: Translate): string {
  const kind = t(`overlaySettings.background.${settings.background}`);
  return settings.background === "transparent"
    ? kind
    : `${kind}, ${t("overlaySettings.background.opacitySpoken", { percent: settings.opacity })}`;
}

/**
 * The preview's look in one sentence, for a screen reader (story 58): its Look (spec #653, #720), placement and width,
 * size, font, background and motion.
 * @param settings the settings in hand
 * @param t the translate function
 * @returns the sentence
 */
export function previewDescription(settings: OverlaySettings, t: Translate): string {
  return t("overlaySettings.preview.description", {
    look: t(`settings.look.${settings.look}`),
    placement: t(PLACEMENT_NAMES[settings.placement]),
    width: t(WIDTH_NAMES[settings.width]),
    size: t(SIZE_NAMES[settings.size]),
    font: OVERLAY_FONT_FACES[settings.font].family,
    background: backgroundWords(settings, t),
    motion: t(`overlaySettings.motion.${settings.motion}`),
  });
}
