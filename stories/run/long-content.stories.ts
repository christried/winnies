import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, waitFor, within } from "storybook/test";
import { finish, parkPointer, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { LONG_CHALLENGES, LONG_GAME, LONG_NAME, LONG_SPEC, LONG_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { rowOf } from "../support/run-rows";
import { holdStill } from "../support/winniebert-picture";

// Frame 12 of the Workspace (`12-long-content-*.jpg`, #427): a Winnie named with its full 30 characters, and two Challenges
// whose game and Win Condition have their full 80. The name wraps in the summary; the texts stay on one line and are cut
// with an ellipsis, and the Counter and the Challenge Timer keep their columns. The clock stands still at the fixtures'
// start. How the cut text brings its tooltip is played in `Run/Challenge row`, `LongContent`.

const meta = {
  title: "Run/Long content frame",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Frame12LongContent: Story = {
  name: "12 Long content",
  render: workspaceFrame(LONG_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(LONG_CHALLENGES.length));

    // The name has its 30 characters and wraps inside the summary: it takes more than one line and stays in the card.
    expect(LONG_NAME).toHaveLength(30);
    const heading = canvas.getByRole("heading", { level: 1, name: LONG_NAME });
    const summary = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const lineHeight = Number.parseFloat(getComputedStyle(heading).lineHeight);
    expect(heading.getBoundingClientRect().height).toBeGreaterThan(lineHeight * 1.5);
    expect(heading.getBoundingClientRect().right).toBeLessThanOrEqual(summary.getBoundingClientRect().right);
    expect(summary.scrollWidth).toBeLessThanOrEqual(summary.clientWidth);

    // The 80-character texts stay on one line each. The games, in Mochiy at 19px, are cut in both rows; Elden Ring's Win
    // Condition, in 14px with no Counter beside it, still fits the row's 632px.
    expect(LONG_GAME).toHaveLength(80);
    expect(LONG_SPEC).toHaveLength(80);
    const row = rowOf(canvasElement, LONG_GAME);
    const game = row.querySelector<HTMLElement>("[data-name]")!;
    const spec = row.querySelector<HTMLElement>("[data-spec]")!;
    expect(game.scrollWidth).toBeGreaterThan(game.clientWidth);
    for (const line of [game, spec])
      expect(line.getBoundingClientRect().height).toBeLessThan(Number.parseFloat(getComputedStyle(line).lineHeight) * 1.5);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

    await parkPointer();
    holdStill(canvasElement);
    await settled();
    await finish(canvasElement);
  },
};
