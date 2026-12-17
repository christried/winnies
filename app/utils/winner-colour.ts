// A Winner's colour (#855, spec #849 stories 11–12): a Won row's chip, or a slice of All's disc on it, keeps its Player's
// colour, faded toward the won row's surface by the `--winner-fade` token, its initials in the colour deepened in light
// and white in dark (`--winner-ink-tint`, `--winner-ink-base`; docs/design-deviations.md #855). Explicit imports only, so
// a node test runs it.

/**
 * The fill of a Winner's chip or of their slice of All's disc.
 * @param colour the CSS value of the Player's colour on the surface: a Player token, or the Overlay's deepened fill
 * @returns the CSS colour: the Player's colour faded toward the won row's surface
 */
export function winnerFill(colour: string): string {
  return `color-mix(in srgb, ${colour} var(--winner-fade), var(--color-won-surface))`;
}

/**
 * The ink of a Winner's initials on their faded fill.
 * @param colour the CSS value of the Player's colour on the surface, as for `winnerFill`
 * @returns the CSS colour: the Player's colour deepened in light, white in dark
 */
export function winnerInk(colour: string): string {
  return `color-mix(in srgb, ${colour} var(--winner-ink-tint), var(--winner-ink-base))`;
}
