// What a blocked clipboard tells the Owner (#396; 06-copy A8 as #187 amends it): the address is selected, and the toast
// names the key that copies it, "⌘C" on macOS and "Ctrl+C" everywhere else. The wording is pure, so a node
// test runs it; `browserPlatform` reads the platform for it. The Share menu and the Shared View's Copy link both say it.

/**
 * The copy shortcut of a platform.
 *
 * @param platform the browser's platform string, e.g. "MacIntel", "macOS", "Win32"
 * @returns "⌘C" on macOS, "Ctrl+C" elsewhere
 */
export function copyShortcut(platform: string): "⌘C" | "Ctrl+C" {
  return /^mac/i.test(platform)
    ? "⌘C"
    : "Ctrl+C";
}

/**
 * The sticky error toast of a copy the clipboard refused.
 *
 * @param platform the browser's platform string
 * @returns the toast's text, naming the platform's shortcut
 */
export function clipboardBlockedMessage(platform: string): string {
  return `Couldn’t copy, the link is selected, press ${copyShortcut(platform)} yourself or don’t, whatever.`;
}

/**
 * The sticky error toast of a copy the clipboard refused where no address field shows the link, so nothing is selected:
 * the Complete area's "Share the win" and its toast's "Copy Overlay link" (#424). A8's sentence without its untrue
 * part; the button stays, so trying again is the way left.
 */
export const COPY_REFUSED_MESSAGE = "Couldn’t copy the link. Try again, or don’t, whatever.";

/** `navigator.userAgentData`, which Chromium has and the DOM types do not. */
interface UserAgentData {
  /** e.g. "macOS", "Windows". */
  platform?: string;
}

/** The navigator, with what Chromium has beyond the DOM types. */
interface PlatformNavigator extends Navigator {
  /** Absent outside Chromium. */
  userAgentData?: UserAgentData;
}

/**
 * The browser's platform, for the toast's key.
 *
 * @returns e.g. "macOS", "MacIntel", "Win32"
 */
export function browserPlatform(): string {
  const nav = navigator as PlatformNavigator;
  return nav.userAgentData?.platform || nav.platform || "";
}
