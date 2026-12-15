import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect } from "storybook/test";
import { h } from "vue";
import UiAllChip from "../../app/components/ui/all-chip.vue";
import UiAllDisc from "../../app/components/ui/all-disc.vue";
import { finish } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { discSlices } from "../support/team";
import { colourOf, labelled, page } from "../support/ui-kit";

// All's disc (#798, spec #791 story 29): the whole team as one filled disc, equal slices in the Players' colours in the
// team's order, clockwise from the top; one Player fills it whole. It is the dot of the All pill on a row (30px and
// 36px), the chip of the All seat on the Bench (36px and 44px, with the lip), and, greyed, All among a Won Challenge's
// Winners (#799). Each story draws a team of 1, 4 or 12 Players, the team's colours not in their index order, as a team
// that has lost and gained Players has them.

const meta = {
  title: "UI/All disc",
  decorators: [withMotionSurface],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ONE = [5];
const FOUR = [4, 0, 9, 2];
const TWELVE = [11, 3, 0, 7, 1, 10, 2, 8, 5, 9, 4, 6];

/**
 * Every place All's disc shows, for one team.
 * @param title the story's heading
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
    labelled("greyed", h(UiAllDisc, { colours, size: 36, greyed: true })),
  );
}

/**
 * Checks every disc of the story: round, as wide as tall, each the team's colours in its order, and only the greyed one
 * drained.
 * @param canvasElement the story's canvas
 * @param colours the team's colour indexes, in the order added
 */
async function expectDiscs(canvasElement: HTMLElement, colours: readonly number[]) {
  const discs = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-all-disc]"),
  ];
  // The two pills' dots, the two seats' chips and the greyed one
  expect(discs.map(disc => disc.getBoundingClientRect().width)).toEqual([18, 22, 36, 44, 36]);
  const team = colours.map(colour => colourOf(`--player-${colour + 1}`, "backgroundColor"));
  for (const disc of discs) {
    const { width, height } = disc.getBoundingClientRect();
    expect(height).toBe(width);
    expect(getComputedStyle(disc).borderRadius).not.toBe("0px");
    expect(discSlices(disc)).toEqual(team);
    // The Player ring all round; the seat's chip also the lip under it
    expect(getComputedStyle(disc).boxShadow).toMatch(/0px 0px 0px 2px/);
  }
  const [, , seat36, seat44, greyed] = discs;
  for (const seat of [seat36!, seat44!])
    expect(getComputedStyle(seat).boxShadow).toMatch(/0px 4px 0px 0px/);
  expect(discs.map(disc => getComputedStyle(disc).filter)).toEqual([
    "none",
    "none",
    "none",
    "none",
    "grayscale(1)",
  ]);
  expect(greyed).toHaveAttribute("data-greyed");
  // Only the picture: the seat or the chip's button names All
  for (const disc of discs)
    expect(disc.closest("[aria-hidden=true]")).not.toBeNull();
  await finish(canvasElement);
}

export const OnePlayer: Story = {
  name: "One Player",
  render: discs("All's disc, one Player", ONE),
  async play({ canvasElement }) {
    // One Player is a full disc of their colour
    await expectDiscs(canvasElement, ONE);
  },
};

export const FourPlayers: Story = {
  name: "Four Players",
  render: discs("All's disc, four Players", FOUR),
  async play({ canvasElement }) {
    await expectDiscs(canvasElement, FOUR);
  },
};

export const TwelvePlayers: Story = {
  name: "Twelve Players",
  render: discs("All's disc, twelve Players", TWELVE),
  async play({ canvasElement }) {
    await expectDiscs(canvasElement, TWELVE);
  },
};
