// A Winnie's team in the Players tests (spec #481): the Players as the server answers them, and the Bench's seats as
// a test reads them.
import type { ShownPlayer, Winner } from "../../../app/utils/players";
import { within } from "@testing-library/dom";
import { initials } from "../../../shared/utils/initials";
import { rowOf } from "./run-rows";
import { t } from "./words";

/**
 * A team as the server answers it: the names in the order added, each with the next colour.
 * @param names the Players' names
 * @returns the Players
 */
export function team(names: readonly string[]): ShownPlayer[] {
  return names.map((name, colour) => ({
    id: `player-${colour}`,
    name,
    initials: initials(name),
    colour,
  }));
}

/**
 * One Won Challenge's record of winners, as the reads send it (#799).
 * @param challengeId the Won Challenge
 * @param who each Winner's name at the Won and their Player's id, or null for a Player since removed
 * @param all whether All won it
 * @returns the Winners, in the record's order
 */
export function wonBy(challengeId: string, who: readonly (readonly [string, string | null])[], all = false): Winner[] {
  return who.map(([name, playerId]) => ({
    challengeId,
    playerId,
    name,
    initials: initials(name),
    all,
  }));
}

/**
 * A row's Winners (#799), the group named "Winners".
 * @param row the row
 * @returns the group, or null for none
 */
export function winnersIn(row: HTMLElement): HTMLElement | null {
  return within(row).queryByRole("group", {
    name: t("common.winners"),
  });
}

/**
 * The names a row's Winners say, in their order.
 * @param canvasElement the part's container
 * @param game the row's game
 * @returns each picture's name; none without Winners
 */
export function winnerNames(canvasElement: HTMLElement, game: string): string[] {
  const group = winnersIn(rowOf(canvasElement, game));
  return group
    ? within(group).getAllByRole("img").map(img => img.getAttribute("aria-label") ?? "")
    : [];
}

/**
 * The colours All's disc shows (#798), in order around it from the top: its slices, or the one colour that fills it.
 * @param disc the disc (`[data-all-disc]`)
 * @returns the computed colours, each slice's once
 */
export function discSlices(disc: Element): string[] {
  const style = getComputedStyle(disc);
  if (style.backgroundImage === "none")
    return [style.backgroundColor];
  const colours = style.backgroundImage.match(/rgba?\([^)]*\)/g) ?? [];
  return colours.filter((colour, index) => colours[index - 1] !== colour);
}

/**
 * The Bench, the region named by its title.
 * @param canvasElement the part's container
 * @returns the Bench
 */
export function benchOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("workspace.bench.title"),
  });
}

/**
 * The names the Bench's seats show, in their order: the All seat first, there from 2 Players (#684).
 * @param canvasElement the part's container
 * @param options what to read
 * @param options.all whether the All seat is read too; it is unless false
 * @returns the names
 */
export function seatNames(canvasElement: HTMLElement, { all = true }: { all?: boolean } = {}): string[] {
  const seats = all
    ? "[data-player-seat]"
    : "[data-player-seat]:not([data-chip-player=all])";
  return [
    ...benchOf(canvasElement).querySelectorAll(`${seats} [data-player-name]`),
  ].map(name => name.textContent ?? "");
}
