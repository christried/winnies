import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { finish, parkPointer, repaint, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { PAUSED_WINNIE, SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { holdStill } from "../support/winniebert-picture";
import { control, endsWith, startsWith, t } from "../support/words";

// Frames 04, 05, 06a and 08d of the Workspace (`04-mid-run-*.jpg`, `05-everything-paused-*.jpg`,
// `06a-inline-edit-rename-winnie-*.jpg`, `08d-menu-winnie-overflow-*.jpg`): the handoff's sample Winnie between the nav and the footer, as
// `app/pages/index.vue` lays it out (`workspaceFrame`): the summary (#412), the add row (#414), the list's heading and the eight Challenge
// rows (#416). The clock stands still at the fixtures' start, so the Total Timer reads 14:32:07 and Elden Ring's
// Challenge Timer 3:12:44 in frame 04.

const meta = {
  title: "Run/Workspace frames",
  tags: ["frame:workspace"],
  decorators: [withMotionSurface],
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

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
  const pauses = canvas.queryAllByRole("button", {
    name: startsWith(control("ui.playToggle.pause", "")),
  });
  expect(pauses.map(b => b.getAttribute("aria-label"))).toEqual(running
    ? [
        control("ui.playToggle.pause", running),
      ]
    : []);
  expect(canvas.getAllByRole("switch", {
    name: startsWith(control("ui.winToggle.wonUndo", "")),
  })).toHaveLength(3);
}

export const Frame04MidRun: Story = {
  name: "04 Mid-run",
  render: () => workspaceFrame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    expect(summary.getByRole("heading", { level: 1, name: "Kitty vs. the world" })).toBeVisible();
    expect(summary.getByText(t("workspace.summary.progressLine", { won: 3, total: 8, percent: 38 }))).toBeVisible();
    expect(summary.getByRole("timer", {
      name: t("ui.timer.total"),
    })).toHaveTextContent(endsWith(`, ${t("ui.timer.state.running")}`));
    expect(summary.getByRole("button", {
      name: t("workspace.summary.pause"),
    })).toBeEnabled();
    await checkRows(canvasElement, "Elden Ring");
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame05EverythingPaused: Story = {
  name: "05 Everything paused",
  render: () => workspaceFrame(PAUSED_WINNIE),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    expect(summary.getByRole("timer", {
      name: t("ui.timer.total"),
    })).toHaveTextContent(endsWith(`, ${t("ui.timer.state.paused")}`));
    expect(summary.getByRole("button", {
      name: t("workspace.summary.start"),
    })).toBeEnabled();
    await checkRows(canvasElement, null);
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

export const Frame06aRenameWinnie: Story = {
  name: "06a Rename Winnie",
  render: () => workspaceFrame(SAMPLE_WINNIE, {}, { renaming: true }),
  async play({ canvasElement }) {
    const summary = summaryOf(canvasElement);
    const input = summary.getByRole("textbox", {
      name: t("workspace.summary.nameLabel"),
    });
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue("Kitty vs. the world");
    expect(summary.getByText(t("ui.keys.saveCancel"))).toBeVisible();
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

/**
 * Opens the Winnie's menu from its trigger in the summary and waits for its entrance to end.
 * @param canvasElement the story's canvas
 * @returns the open menu
 */
async function openWinnieMenu(canvasElement: HTMLElement) {
  await userEvent.click(summaryOf(canvasElement).getByRole("button", {
    name: t("workspace.winnieMenu.trigger"),
  }));
  const menu = await within(document.body).findByRole("menu", {
    name: t("workspace.winnieMenu.trigger"),
  });
  await settled();
  return menu;
}

export const Frame08dWinnieMenu: Story = {
  name: "08d Winnie menu",
  render: () => workspaceFrame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    let menu = await openWinnieMenu(canvasElement);
    // Reset all timers is cut (#177).
    expect(within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim()))
      .toEqual([
        t("workspace.winnieMenu.rename"),
        t("workspace.winnieMenu.duplicate"),
        t("workspace.winnieMenu.settings"),
        t("workspace.winnieMenu.delete"),
      ]);

    // Rename opens the summary's rename; Esc closes it again.
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.rename"),
    }));
    const input = await summaryOf(canvasElement).findByRole("textbox", {
      name: t("workspace.summary.nameLabel"),
    });
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(summaryOf(canvasElement).queryByRole("textbox", {
      name: t("workspace.summary.nameLabel"),
    })).toBeNull());
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());

    // The picture is the open menu over the running Winnie.
    menu = await openWinnieMenu(canvasElement);
    expect(menu).toBeVisible();
    await checkRows(canvasElement, "Elden Ring");
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
