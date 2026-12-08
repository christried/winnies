import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { finish, parkPointer, repaint, settled } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { LOSSES_WINNIE, OVERSHOOT_WINNIE, PAUSED_WINNIE, SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { rowOf } from "../support/run-rows";
import { colourOf } from "../support/ui-kit";
import { holdStill } from "../support/winniebert-picture";
import { control, endsWith, startsWith, t } from "../support/words";

// Frames 04, 05, 06a (rename and Loss counter), 07a and 08d of the Workspace (`04-mid-run-*.jpg`, `05-everything-paused-*.jpg`,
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

// Frame 07a (`07a-counter-overshoot-*.jpg`, #621): Tetris Effect sits at its Target, a Matcha well; Super Mario 64 is
// past its Target, 132 / 120, with a Butter well and the gold sticker of its Overshoot, and is Won.
export const Frame07aCounterOvershoot: Story = {
  name: "07a Counter past its Target",
  render: () => workspaceFrame(OVERSHOOT_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(OVERSHOOT_WINNIE.challenges.length));
    expect(summaryOf(canvasElement).getByText(t("workspace.summary.progressLine", { won: 4, total: 8, percent: 50 }))).toBeVisible();

    const mario = rowOf(canvasElement, "Super Mario 64");
    const marioCount = within(mario).getByRole("textbox", {
      name: t("ui.counter.countFor", { subject: "Super Mario 64" }),
    });
    expect(marioCount).toHaveValue("132");
    expect(within(mario).getByText("/ 120")).toBeVisible();
    // The Overshoot: the sticker for the eye, the field's description for a screen reader.
    expect(marioCount).toHaveAccessibleDescription(t("ui.counter.over", { count: 12 }));
    const sticker = mario.querySelector<HTMLElement>("[data-over]")!;
    expect(sticker).toHaveTextContent("+12");
    expect(sticker).toBeVisible();
    expect(sticker).toHaveAttribute("aria-hidden", "true");
    expect(getComputedStyle(mario.querySelector("[data-well]")!).backgroundColor).toBe(colourOf("--color-complete", "backgroundColor"));
    // Past its Target the Challenge is Won, and + still counts.
    expect(within(mario).getByRole("switch", {
      name: control("ui.winToggle.wonUndo", "Super Mario 64"),
    })).toHaveAttribute("aria-checked", "true");

    // At its Target: Matcha, no sticker, and the description says so.
    const tetris = rowOf(canvasElement, "Tetris Effect");
    expect(within(tetris).getByRole("textbox", {
      name: t("ui.counter.countFor", { subject: "Tetris Effect" }),
    })).toHaveAccessibleDescription(t("ui.counter.atTarget"));
    expect(tetris.querySelector("[data-over]")).toBeNull();
    expect(getComputedStyle(tetris.querySelector("[data-well]")!).backgroundColor).toBe(colourOf("--color-won", "backgroundColor"));

    // Below its Target: neither.
    const cuphead = rowOf(canvasElement, "Cuphead");
    expect(within(cuphead).getByRole("textbox", {
      name: t("ui.counter.countFor", { subject: "Cuphead" }),
    })).toHaveAccessibleDescription("");
    expect(canvasElement.querySelectorAll("[data-over]")).toHaveLength(1);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// Frame 06a's Loss counter (`06a-loss-counter-*.jpg`, #619): the Winnie tracks Losses, so every row has its Loss counter
// beside its Counter, named by its count and its game. Hades is Won: its counter shows its count, locked.
export const Frame06aLossCounter: Story = {
  name: "06a Loss counter",
  render: () => workspaceFrame(LOSSES_WINNIE),
  async play({ canvasElement }) {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(LOSSES_WINNIE.challenges.length));
    expect(canvasElement.querySelectorAll("[data-loss-counter]")).toHaveLength(LOSSES_WINNIE.challenges.length);

    const record = (subject: string, count: number) => t("ui.lossCounter.recordFor", { subject, count }, count);
    expect(within(rowOf(canvasElement, "Elden Ring")).getByRole("button", {
      name: record("Elden Ring", 31),
    })).toBeEnabled();
    expect(within(rowOf(canvasElement, "Celeste")).getByRole("button", {
      name: record("Celeste", 22),
    })).toBeEnabled();
    expect(within(rowOf(canvasElement, "Cuphead")).getByRole("button", {
      name: record("Cuphead", 0),
    })).toBeEnabled();
    const hades = within(rowOf(canvasElement, "Hades")).getByRole("button", {
      name: t("ui.lossCounter.lockedFor", { subject: "Hades", count: 17 }, 17),
    });
    expect(hades).toHaveAttribute("aria-disabled", "true");
    expect(hades).toHaveAccessibleDescription(t("ui.lossCounter.locked"));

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

export const WinnieMenuDiscordPaused: Story = {
  name: "Winnie menu, Discord notifications paused",
  render: () => workspaceFrame(SAMPLE_WINNIE, {}, { attention: true }),
  async play({ canvasElement }) {
    // The warning dot sits on the menu's trigger, and a screen reader hears why (#624).
    const trigger = summaryOf(canvasElement).getByRole("button", {
      name: t("workspace.winnieMenu.trigger"),
    });
    expect(trigger).toHaveAccessibleDescription(t("workspace.winnieMenu.attention"));
    expect(trigger.parentElement?.querySelector("[data-attention-dot]")).toBeVisible();

    // And on Winnie settings…, whose name says it too.
    const menu = await openWinnieMenu(canvasElement);
    const settings = within(menu).getByRole("menuitem", {
      name: `${t("workspace.winnieMenu.settings")} ${t("workspace.winnieMenu.attention")}`,
    });
    expect(settings.querySelector("[data-attention-dot]")).toBeVisible();
    expect(within(menu).getAllByRole("menuitem").filter(item => item.querySelector("[data-attention-dot]"))).toEqual([settings]);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};
