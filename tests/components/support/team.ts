// A Winnie's team in the Players tests (spec #481): the Players as the server answers them, and the Bench's seats as
// a test reads them.
import type { ShownPlayer, Winner } from "../../../app/utils/players";
import { within } from "@testing-library/dom";
import { expect } from "vitest";
import { initials } from "../../../shared/utils/initials";
import { rowOf } from "./run-rows";
import { colourOf } from "./ui-kit";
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
  const colours = style.backgroundImage.match(/rgba?\([^)]*\)|color\(srgb[^)]*\)/g) ?? [];
  return colours.filter((colour, index) => colours[index - 1] !== colour);
}

/**
 * A computed colour's red, green and blue, 0 to 255: `rgb()` as the browser writes a plain colour, or `color(srgb …)` as
 * it writes a `color-mix()`.
 * @param colour the computed colour
 * @returns its channels
 */
export function channelsOf(colour: string): [number, number, number] {
  const values = colour.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
  const [r, g, b] = colour.startsWith("color(")
    ? values.map(v => v * 255)
    : values;
  return [r!, g!, b!];
}

/**
 * The contrast ratio of two computed colours, as WCAG reckons it.
 * @param a one colour
 * @param b the other
 * @returns the ratio, 1 to 21
 */
export function contrastOf(a: string, b: string): number {
  const luminance = (colour: string) => {
    const [r, g, b] = channelsOf(colour).map((v) => {
      const c = v / 255;
      return c <= 0.04045
        ? c / 12.92
        : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const [light, dark] = [
    luminance(a),
    luminance(b),
  ].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/**
 * Checks that a Winner's colour is their Player's, faded (#855): neither the colour itself nor the won row's surface,
 * but between the two in every channel, so the hue stays and nothing is drained to grey.
 * @param shown the computed colour the Winner shows
 * @param colour the Player's colour on the surface, computed
 * @param surface the won row's surface, computed
 */
export function expectFaded(shown: string, colour: string, surface: string): void {
  const [mine, full, base] = [shown, colour, surface].map(channelsOf);
  expect(mine, `${shown} is not ${colour} itself`).not.toEqual(full);
  expect(mine, `${shown} is not ${surface} itself`).not.toEqual(base);
  mine!.forEach((value, i) => {
    expect(value, `channel ${i} of ${shown}`).toBeGreaterThanOrEqual(Math.min(full![i]!, base![i]!) - 1);
    expect(value, `channel ${i} of ${shown}`).toBeLessThanOrEqual(Math.max(full![i]!, base![i]!) + 1);
  });
}

/**
 * Checks a Won row's Winners in their Players' colours, faded (#855): each chip's fill is its Player's colour faded
 * toward the won row's surface, under an ink that reads at 4.5:1 on it, with no grey filter; a removed Player's chip,
 * whose colour is gone with them, is the won row's own surface under its won ink. All's pill keeps the surface and ink
 * of a live All chip, its disc's slices faded as the chips are.
 * @param group the row's Winners, the group named "Winners"
 * @param colours each chip's Player's colour index, in order, or null for a removed Player; for All, its disc's slices
 */
export function expectWinnersInColour(group: HTMLElement, colours: readonly (number | null)[]): void {
  const surface = colourOf("--color-won-surface", "backgroundColor");
  const player = (colour: number) => colourOf(`--player-${colour + 1}`, "backgroundColor");
  for (const part of group.querySelectorAll<HTMLElement>("[data-player-chip], [data-all-chip], [data-all-disc]")) {
    expect(part).not.toHaveAttribute("data-greyed");
    expect(getComputedStyle(part).filter).toBe("none");
  }
  const pill = group.querySelector<HTMLElement>("[data-all-chip]");
  if (pill) {
    expect(getComputedStyle(pill).backgroundColor).toBe(colourOf("--color-surface-raised", "backgroundColor"));
    expect(getComputedStyle(pill).color).toBe(colourOf("--color-text"));
    const slices = discSlices(pill.querySelector("[data-all-disc]")!);
    expect(slices).toHaveLength(colours.length);
    slices.forEach((slice, i) => expectFaded(slice, player(colours[i]!), surface));
    return;
  }
  const chips = [
    ...group.querySelectorAll<HTMLElement>("[data-player-chip]"),
  ];
  expect(chips).toHaveLength(colours.length);
  chips.forEach((chip, i) => {
    const colour = colours[i]!;
    const { backgroundColor, color } = getComputedStyle(chip);
    if (colour === null) {
      expect(backgroundColor).toBe(surface);
      expect(color).toBe(colourOf("--color-won-text"));
    }
    else {
      expectFaded(backgroundColor, player(colour), surface);
    }
    expect(contrastOf(color, backgroundColor), chip.textContent).toBeGreaterThanOrEqual(4.5);
  });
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
