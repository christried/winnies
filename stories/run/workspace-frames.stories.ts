import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { WinnieState } from "../../shared/utils/mood";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { expect, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import { finish, parkPointer } from "../support/component-checks";
import { stillLoops } from "../support/motion-play";
import { withMotionSurface } from "../support/motion-surface";
import { PAUSED_WINNIE, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { OWNER, SHARE_URL, VERSION, WINNIES } from "../support/shell-fixtures";

// Frames 04 and 05 of the Workspace (`04-mid-run-*.jpg`, `05-everything-paused-*.jpg`): the handoff's sample Winnie with
// its eight Challenge rows (#416), between the nav and the footer as `app/pages/index.vue` lays them out. The summary and
// the add row above the list read the store and join these frames with their own tickets (#412, #414). The clock stands
// still at the fixtures' start, so Elden Ring's Challenge Timer reads 3:12:44 in frame 04.

const meta = {
  title: "Run/Workspace frames",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The Workspace of a Winnie with its Challenges.
 * @param winnie the Winnie
 * @param state its Winnie state
 * @returns the render function
 */
function frame(winnie: FixtureRunWinnie, state: WinnieState) {
  return () => () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: WINNIES,
          currentWinnie: winnie,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2 pt-4" }, [
        challengeList(winnie.challenges, state),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]);
}

/**
 * The play both frames share: eight rows, in the list's order, and a picture with no loop caught halfway.
 * @param canvasElement the story's canvas
 * @param running the game whose Challenge Timer runs, if any
 */
async function checkFrame(canvasElement: HTMLElement, running: string | null) {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE_WINNIE.challenges.length));
  const games = canvas.getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
  expect(games).toEqual(SAMPLE_WINNIE.challenges.map(c => c.game));
  const pauses = canvas.queryAllByRole("button", { name: /^Pause, / });
  expect(pauses.map(b => b.getAttribute("aria-label"))).toEqual(running
    ? [`Pause, ${running}`]
    : []);
  expect(canvas.getAllByRole("switch", { name: /^Won · undo, / })).toHaveLength(3);

  stillLoops(canvasElement);
  await parkPointer();
  await finish(canvasElement);
}

export const Frame04MidRun: Story = {
  name: "04 Mid-run",
  render: frame(SAMPLE_WINNIE, "running"),
  play: ({ canvasElement }) => checkFrame(canvasElement, "Elden Ring"),
};

export const Frame05EverythingPaused: Story = {
  name: "05 Everything paused",
  render: frame(PAUSED_WINNIE, "paused"),
  play: ({ canvasElement }) => checkFrame(canvasElement, null),
};
