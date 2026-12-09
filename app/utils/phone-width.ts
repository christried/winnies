/**
 * The phone layouts' media query (spec #165 "Widths"): below 640 px, Tailwind's `sm`, which the classes' `max-sm:`
 * variant writes the same way. From 640 px up the desktop layout applies.
 */
export const PHONE_QUERY = "(width < 40rem)";

/**
 * Whether the window is as narrow as a phone now. For what a class cannot say, such as opening a dialog as a sheet or
 * the C05 rain's particle count. False on the server, which has no window.
 * @returns true below 640 px
 */
export function isPhoneWidth(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(PHONE_QUERY).matches;
}
