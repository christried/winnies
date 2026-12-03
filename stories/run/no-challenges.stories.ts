import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { added, EMPTY_WINNIE, RUN_WINNIES } from "../support/run-fixtures";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";

// Frame 03, a Winnie without Challenges (#414, `03-no-challenges-*.jpg`): the nav, the summary (#412), the add row, the
// list's heading and the empty state, then the footer, as `app/pages/index.vue` lays them out. The empty state's Face is
// #408's, Ready at 72 px. The clock is frozen at FAKE_START.

const meta = {
  title: "Run/No challenges",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SHARE_URL = `https://winnies.example/shared/${EMPTY_WINNIE.shareSlug}`;

const List = addRowHarness(added);
const Summary = summaryHarness(EMPTY_WINNIE);

/**
 * The Workspace of a Winnie without Challenges.
 * @returns the render function
 */
function frame() {
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: RUN_WINNIES,
          currentWinnie: EMPTY_WINNIE,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(List),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

const BODY = "Type a game in the field above. Add a Win Condition if you like, such as “All stars” or “No deaths”. Every Challenge gets its own timer.";

export const Frame03NoChallenges: Story = {
  name: "03 No Challenges",
  render: frame,
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    // The summary of a Winnie without Challenges: no pill, and nothing to start.
    const summary = within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);
    expect(summary.getByText("No Challenges yet")).toBeVisible();
    expect(summary.getByRole("button", { name: "Start Winnie" })).toBeDisabled();
    expect(canvas.getByRole("heading", { level: 2, name: "Challenges" })).toBeVisible();
    expect(canvas.getByRole("heading", { level: 3, name: "Create your first Challenge" })).toBeVisible();
    expect(canvas.getByText(BODY)).toBeVisible();
    // The Face, Ready and decorative.
    const face = canvasElement.querySelector<HTMLElement>("[data-face]")!;
    expect(face).toHaveAttribute("aria-hidden", "true");
    expect(face.getBoundingClientRect().width).toBe(72);
    // No cap anywhere (#185).
    expect(canvas.getByRole("main").textContent).not.toMatch(/\/ 50|Limit/);

    // "Add your first Challenge" puts the caret in the add row's Game.
    const game = canvas.getByRole("textbox", { name: "Game" });
    await userEvent.click(canvas.getByRole("button", { name: "Add your first Challenge" }));
    await waitFor(() => expect(game).toHaveFocus());

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
