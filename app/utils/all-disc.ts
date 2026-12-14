import { playerColourVar } from "../../shared/utils/player-colour";

// All's disc (#798, spec #791 story 29): the whole team as one filled disc, matching the Players' own chips. Equal slices,
// one per Player in their colour, in the team's order, clockwise from the top; one Player fills it whole. Explicit
// imports only, so a node test runs it.

/** How many decimals a slice's edge keeps, in percent. */
const PLACES = 4;

/**
 * What fills All's disc.
 * @param colours the team's colour indexes, 0 to 11, in the order the Players were added
 * @param fill the CSS value of a colour on the surface: the Player tokens, or the Overlay's deepened fills
 * @returns the CSS background: one colour, a conic gradient of the slices, or the sunken well without a team
 */
export function allDiscFill(colours: readonly number[], fill: (colour: number) => string = playerColourVar): string {
  if (colours.length === 0)
    return "var(--color-surface-sunken)";
  if (colours.length === 1)
    return fill(colours[0]!);
  const edge = (index: number) => `${Number((index * 100 / colours.length).toFixed(PLACES))}%`;
  const slices = colours.map((colour, index) => `${fill(colour)} ${edge(index)} ${edge(index + 1)}`);
  return `conic-gradient(${slices.join(", ")})`;
}
