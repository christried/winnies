// A Player's colour (spec #481): an index into the twelve `--player-1` … `--player-12` tokens. Shared, so the server's
// add and the client's prediction of it pick the same one.

/**
 * The colour of a new Player: the lowest index none of the team has.
 * @param taken the colour indexes of the Players the Winnie has
 * @returns the index, 0 to 11 for a team below its limit
 */
export function firstFreeColour(taken: readonly number[]): number {
  let colour = 0;
  while (taken.includes(colour))
    colour += 1;
  return colour;
}

/**
 * The token a colour index fills a chip with.
 * @param colour the Player's colour index, 0 to 11
 * @returns the CSS value, such as `var(--player-1)` for index 0
 */
export function playerColourVar(colour: number): string {
  return `var(--player-${colour + 1})`;
}
