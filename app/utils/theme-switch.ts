import type { ThemePreference } from "../../shared/constants";
import type { IconName } from "./icons";
import type { MaterialIconName } from "./material-icons";
import type { MessageKey } from "./translate";

/** A theme the page can be in: what `data-theme` holds. A preference adds "system" on top. */
export type ResolvedTheme = "light" | "dark";

/**
 * A radio's glyph: a Material icon (`UiIcon`), or a tabler one (`UiTablerIcon`) where the app draws what the handoff has
 * no Material icon for: System's monitor (#568, `docs/design-deviations.md`).
 */
export type ThemeSwitchIcon
  = | { set: "material"; name: MaterialIconName }
    | { set: "tabler"; name: IconName };

/** One radio of the theme switch. */
export interface ThemeSwitchOption {
  value: ThemePreference;
  icon: ThemeSwitchIcon;
  /** The message key of the radio's visible word, which is its accessible name (06-copy.md, A3). */
  label: MessageKey;
}

/** The radios in the handoff's order: the explicit choices first, System last. Not `THEME_PREFERENCE`'s order. */
export const THEME_OPTIONS: readonly ThemeSwitchOption[] = [
  {
    value: "light",
    icon: { set: "material", name: "light_mode" },
    label: "settings.theme.light",
  },
  {
    value: "dark",
    icon: { set: "material", name: "dark_mode" },
    label: "settings.theme.dark",
  },
  {
    value: "system",
    icon: { set: "tabler", name: "themeSystem" },
    label: "settings.theme.system",
  },
];

/**
 * The theme a preference puts the page in.
 * @param preference what the person chose
 * @param system what the system prefers
 * @returns the preference itself, or the system's theme for "system"
 */
export function resolveTheme(preference: ThemePreference, system: ResolvedTheme): ResolvedTheme {
  return preference === "system"
    ? system
    : preference;
}

/**
 * The radio an arrow key moves to, wrapping at both ends. Home, End, Enter, Space and every other key are not steps:
 * Enter and Space are the button's own click, and the group handles no Home or End.
 * @param index the focused radio
 * @param key a `KeyboardEvent.key`
 * @param count how many radios there are
 * @returns the new index, or `null` when the key is not an arrow
 */
export function stepIndex(index: number, key: string, count: number): number | null {
  if (key === "ArrowRight" || key === "ArrowDown")
    return (index + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp")
    return (index - 1 + count) % count;
  return null;
}

/** How long `themeShown` waits for the page at most: a reveal holds the page still meanwhile. */
export const THEME_SHOWN_TIMEOUT_MS = 200;

/**
 * Resolves once `<html data-theme>` shows a theme. The theme reveal takes its new picture of the page when the swap
 * is done, and the app writes the attribute a moment after the Preference changes (the head's writes are batched), so
 * the swap is only done when the attribute is there. Where nothing ever writes it (a story's stage) the wait gives up.
 * @param html the document's root element
 * @param theme the theme the page is about to show
 * @param timeout how long to wait at most, in ms
 * @returns a promise that never rejects
 */
export function themeShown(html: HTMLElement, theme: ResolvedTheme, timeout = THEME_SHOWN_TIMEOUT_MS): Promise<void> {
  if (html.dataset.theme === theme || typeof MutationObserver === "undefined")
    return Promise.resolve();
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver(() => {
      if (html.dataset.theme === theme)
        done();
    });
    function done() {
      observer.disconnect();
      clearTimeout(timer);
      resolve();
    }
    observer.observe(html, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    timer = setTimeout(done, timeout);
  });
}
