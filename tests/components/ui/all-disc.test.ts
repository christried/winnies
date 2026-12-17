import { describe, expect, it } from "vitest";
import { h } from "vue";
import UiAllChip from "../../../app/components/ui/all-chip.vue";
import UiAllDisc from "../../../app/components/ui/all-disc.vue";
import { finish } from "../support/component-checks";
import { mount } from "../support/mount";
import { discSlices, expectFaded } from "../support/team";
import { colourOf, labelled, page } from "../support/ui-kit";

const ONE = [5];
const FOUR = [4, 0, 9, 2];
const TWELVE = [11, 3, 0, 7, 1, 10, 2, 8, 5, 9, 4, 6];

/**
 * Every place All's disc shows, for one team.
 * @param title the test's heading
 * @param colours the team's colour indexes, in the order added
 * @returns the render function
 */
function discs(title: string, colours: readonly number[]) {
  return () => () => page(
    title,
    labelled("pill 30", h(UiAllChip, { colours, size: 30 })),
    labelled("pill 36", h(UiAllChip, { colours, size: 36 })),
    labelled("seat 36", h(UiAllChip, { colours, size: 36, word: false })),
    labelled("seat 44", h(UiAllChip, { colours, size: 44, word: false })),
    labelled("winner", h(UiAllDisc, { colours, size: 36, winner: true })),
  );
}

/**
 * Checks every disc of the test: round, as wide as tall, each the team's colours in its order, the Winners' one faded
 * toward the won row's surface (#855), and none of them grey.
 * @param canvasElement the part's container
 * @param colours the team's colour indexes, in the order added
 */
async function expectDiscs(canvasElement: HTMLElement, colours: readonly number[]) {
  const discs = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-all-disc]"),
  ];
  // The two pills' dots, the two seats' chips and the Winners' one
  expect(discs.map(disc => disc.getBoundingClientRect().width)).toEqual([18, 22, 36, 44, 36]);
  const team = colours.map(colour => colourOf(`--player-${colour + 1}`, "backgroundColor"));
  for (const disc of discs) {
    const { width, height } = disc.getBoundingClientRect();
    expect(height).toBe(width);
    expect(getComputedStyle(disc).borderRadius).not.toBe("0px");
    if (disc.hasAttribute("data-winner")) {
      const slices = discSlices(disc);
      expect(slices).toHaveLength(team.length);
      slices.forEach((slice, i) => expectFaded(slice, team[i]!, colourOf("--color-won-surface", "backgroundColor")));
    }
    else {
      expect(discSlices(disc)).toEqual(team);
    }
    // The Player ring all round; the seat's chip also the lip under it
    expect(getComputedStyle(disc).boxShadow).toMatch(/0px 0px 0px 2px/);
  }
  const [, , seat36, seat44, winner] = discs;
  for (const seat of [seat36!, seat44!])
    expect(getComputedStyle(seat).boxShadow).toMatch(/0px 4px 0px 0px/);
  expect(discs.map(disc => getComputedStyle(disc).filter)).toEqual([
    "none",
    "none",
    "none",
    "none",
    "none",
  ]);
  expect(winner).toHaveAttribute("data-winner");
  // Only the picture: the seat or the chip's button names All
  for (const disc of discs)
    expect(disc.closest("[aria-hidden=true]")).not.toBeNull();
  await finish(canvasElement);
}

describe("UI/All disc", () => {
  it("one Player", async () => {
    const canvasElement = await mount({
      setup: discs("All's disc, one Player", ONE),
    }, {
      motion: {},
    });
    // One Player is a full disc of their colour
    await expectDiscs(canvasElement, ONE);
  });

  it("four Players", async () => {
    const canvasElement = await mount({
      setup: discs("All's disc, four Players", FOUR),
    }, {
      motion: {},
    });
    await expectDiscs(canvasElement, FOUR);
  });

  it("twelve Players", async () => {
    const canvasElement = await mount({
      setup: discs("All's disc, twelve Players", TWELVE),
    }, {
      motion: {},
    });
    await expectDiscs(canvasElement, TWELVE);
  });
});
