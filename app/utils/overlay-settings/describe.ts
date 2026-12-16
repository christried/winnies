import type { OverlaySettings, OverlaySizePreset, OverlayWidthPreset } from "../../../shared/schemas/overlay-settings";
import type { MessageKey, Translate } from "../translate";
import { OVERLAY_FONT_FACES } from "../overlay-look/font";

// The words for the Overlay settings that a screen reader hears where the eye sees a picture (spec #477 story 58): the
// sizes' full names behind their letters, and the preview's look in one sentence, since the preview itself is inert.

/** Each width tile's name. */
export const WIDTH_NAMES: Readonly<Record<OverlayWidthPreset, MessageKey>> = {
  narrow: "overlaySettings.width.narrow",
  normal: "overlaySettings.width.normal",
  wide: "overlaySettings.width.wide",
};

/** The size tiles' letters, the same in every language (frame 29a). */
export const SIZE_LETTERS: Readonly<Record<OverlaySizePreset, string>> = { s: "S", m: "M", l: "L", xl: "XL" };

/** The size tiles' full names, which their letters stand for. */
export const SIZE_NAMES: Readonly<Record<OverlaySizePreset, MessageKey>> = {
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
 * The preview's look in one sentence, for a screen reader (story 58): its Look (spec #653, #720), width,
 * size, font, background and motion.
 * @param settings the settings in hand
 * @param t the translate function
 * @returns the sentence
 */
export function previewDescription(settings: OverlaySettings, t: Translate): string {
  return t("overlaySettings.preview.description", {
    look: t(`settings.look.${settings.look}`),
    width: t("overlaySettings.width.spoken", { px: settings.width }),
    size: t("overlaySettings.size.spoken", { percent: settings.size }),
    font: OVERLAY_FONT_FACES[settings.font].family,
    background: backgroundWords(settings, t),
    motion: t(`overlaySettings.motion.${settings.motion}`),
  });
}
