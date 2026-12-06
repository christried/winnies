import type { Translate } from "./translate";

// What a blocked clipboard tells the Owner (#396; 06-copy A8 as #187 and #527 amend it): the address is selected, and
// the toast names both keys that copy it, "⌘C" and "Ctrl+C", so it needs no platform to say it. The wording is pure, so
// a node test runs it. The Share menu, the Changelog's release links and the Shared View's Copy link all say it.

/**
 * The sticky error toast of a copy the clipboard refused.
 *
 * @param t the reader's translate function
 * @returns the toast's text, naming both keys
 */
export function clipboardBlockedMessage(t: Translate): string {
  return t("clipboard.blocked");
}

/**
 * The sticky error toast of a copy the clipboard refused where no address field shows the link, so nothing is selected:
 * the Complete area's "Share the win" and its toast's "Copy Overlay link" (#424). The sentence of A8 without its untrue
 * part; the button stays, so trying again is the way left.
 *
 * @param t the reader's translate function
 * @returns the toast's text
 */
export function copyRefusedMessage(t: Translate): string {
  return t("clipboard.refused");
}
