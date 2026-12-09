// A phone's width (#673): below 640px, Tailwind's `max-sm`, the Workspace takes the layouts the hand-off draws at 390px.

/** The media query of a phone's width. */
export const PHONE_QUERY = "(max-width: 639.98px)";

/**
 * Whether the window is a phone's width right now. False on the server.
 * @returns true below 640px
 */
export function isPhoneWidth(): boolean {
  return typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches;
}
