import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureRunWinnie } from "../support/run-fixtures";
import { expect, waitFor, within } from "storybook/test";
import { h } from "vue";
import AppFooter from "../../app/components/app-footer.vue";
import AppNav from "../../app/components/app-nav.vue";
import ChallengeHeading from "../../app/components/challenge/challenge-heading.vue";
import { winnieState } from "../../shared/utils/mood";
import { addRowHarness } from "../support/add-row-harness";
import { finish, parkPointer, repaint, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { added, PAUSED_WINNIE, SAMPLE_WINNIE, SAMPLE_WINNIES } from "../support/run-fixtures";
import { challengeList } from "../support/run-rows";
import { OWNER, VERSION } from "../support/shell-fixtures";
import { summaryHarness } from "../support/summary-harness";
import { HoldClock, holdStill } from "../support/winniebert-picture";

// Frames 04, 05 and 06a of the Workspace (`04-mid-run-*.jpg`, `05-everything-paused-*.jpg`,
// `06a-inline-edit-rename-winnie-*.jpg`): the handoff's sample Winnie between the nav and the footer, as
// `app/pages/index.vue` lays it out: the summary (#412), the add row (#414), the list's heading and the eight Challenge
// rows (#416). The clock stands still at the fixtures' start, so the Total Timer reads 14:32:07 and Elden Ring's
// Challenge Timer 3:12:44 in frame 04.

const meta = {
  title: "Run/Workspace frames",
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SHARE_URL = `https://winnies.example/shared/${SAMPLE_WINNIE.shareSlug}`;

const AddRow = addRowHarness(added, { empty: false });

/**
 * The Workspace of the sample Winnie.
 * @param winnie the Winnie on show
 * @param renaming whether its rename is open
 * @returns the render function
 */
function frame(winnie: FixtureRunWinnie, renaming = false) {
  const Summary = summaryHarness(winnie, { renaming });
  return () => h(HoldClock, null, () => h("div", { style: "box-sizing:border-box;width:100%;padding:16px" }, [
    h("div", { class: "mx-auto flex max-w-270 flex-col gap-2" }, [
      h("header", [
        h(AppNav, {
          form: "owner",
          version: VERSION,
          themePreference: "system",
          user: OWNER,
          winnies: SAMPLE_WINNIES,
          currentWinnie: winnie,
          shareUrl: SHARE_URL,
        }),
      ]),
      h("main", { class: "flex flex-col gap-2" }, [
        h(Summary),
        h(AddRow),
        h(ChallengeHeading),
        challengeList(winnie.challenges, winnieState(winnie)),
      ]),
      h(AppFooter, { version: VERSION }),
    ]),
  ]));
}

const summaryOf = (canvasElement: HTMLElement) => within(canvasElement.querySelector<HTMLElement>("[data-hero]")!);

/**
 * The rows both run frames share: eight, in the list's order, three of them Won, and the one running Challenge.
 * @param canvasElement the story's canvas
 * @param running the game whose Challenge Timer runs, if any
 */
async function checkRows(canvasElement: HTMLElement, running: string | null) {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(SAMPLE_WINNIE.challenges.length));
  const games = canvas.getAllByRole("listitem").map(li => li.querySelector("[data-name]")?.textContent);
  expect(games).toEqual(SAMPLE_WINNIE.challenges.map(c => c.game));
  const pauses = canvas.queryAllByRole("button", { name: /^Pause, / });
  expect(pauses.map(b => b.getAttribute("aria-label"))).toEqual(running
    ? [`Pause, ${running}`]
    : []);
  expect(canvas.getAllByRole("switch", { name: /^Won · undo, / })).toHaveLength(3);
}

export const Frame04MidRun: Story = {
  name: "04 Mid-run",
  render: () => frame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    expect(summary.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
    expect(summary.getByText("3 / 8 won · 38%")).toBeVisible();
    expect(summary.getByText("Running", { exact: true })).toBeVisible();
    expect(summary.getByRole("button", { name: "Pause Winnie" })).toBeEnabled();
    await checkRows(canvasElement, "Elden Ring");
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame05EverythingPaused: Story = {
  name: "05 Everything paused",
  render: () => frame(PAUSED_WINNIE),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    expect(summary.getByText("Paused", { exact: true })).toBeVisible();
    expect(summary.getByRole("button", { name: "Start Winnie" })).toBeEnabled();
    await checkRows(canvasElement, null);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame06aRenameWinnie: Story = {
  name: "06a Rename Winnie",
  render: () => frame(SAMPLE_WINNIE, true),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    const input = summary.getByRole("textbox", { name: "Winnie name" });
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue("Kitty vs. the world");
    expect(summary.getByText("Enter saves · Esc cancels")).toBeVisible();
    await checkRows(canvasElement, "Elden Ring");
    await parkPointer();
    // The picture keeps the open rename with its focus ring: `finish` would blur it, and a blur saves. The caret is
    // hidden, as its blink would decide the picture.
    input.style.caretColor = "transparent";
    holdStill(canvasElement);
    await settled();
    await repaint(canvasElement);
  },
};
