// A Winnie's team in the Players stories (spec #481): the Players as the server answers them, and the Bench's seats as
// a story reads them.
import type { ShownPlayer } from "../../app/utils/players";
import { within } from "storybook/test";
import { initials } from "../../shared/utils/initials";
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
 * @param canvasElement the story's canvas
 * @returns the Bench
 */
export function benchOf(canvasElement: HTMLElement) {
  return within(canvasElement).getByRole("region", {
    name: t("workspace.bench.title"),
  });
}

/**
 * The names the Bench's seats show, in their order: the All seat first, there from 2 Players (#684).
 * @param canvasElement the story's canvas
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
