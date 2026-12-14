import type { Meta, StoryObj } from "@storybook/vue3-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { finish, parkPointer, repaint, settled } from "../support/component-checks";
import { expectMinimal, MINIMAL_GLOBALS, stateMarksOf } from "../support/minimal";
import { withMotionSurface } from "../support/motion-surface";
import { PHONE } from "../support/phone";
import { GIVEN_UP_WINNIE, LOSSES_WINNIE, OVERSHOOT_WINNIE, PAUSED_WINNIE, SAMPLE_WINNIE } from "../support/run-fixtures";
import { workspaceFrame } from "../support/run-frame";
import { moodOf, rowOf } from "../support/run-rows";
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

/**
 * The words of a menu's items, in order.
 * @param menu the open menu
 * @returns each item's text
 */
function menuWords(menu: HTMLElement) {
  return within(menu).getAllByRole("menuitem").map(item => item.textContent?.trim());
}

export const Frame08dWinnieMenu: Story = {
  name: "08d Winnie menu",
  render: () => workspaceFrame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    let menu = await openWinnieMenu(canvasElement);
    // Reset all timers is cut (#177). A Running Winnie can be given up (spec #165).
    expect(menuWords(menu)).toEqual([
      t("workspace.winnieMenu.rename"),
      // Add Briefing follows Rename (#766, frame 31a): this Winnie has none.
      t("workspace.winnieMenu.addBriefing"),
      t("workspace.winnieMenu.duplicate"),
      t("workspace.winnieMenu.settings"),
      t("workspace.winnieMenu.giveUp"),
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

    // And on Settings, whose name says it too.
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

// Giving up (spec #165, frames 23a and 23c, `phone-part5.md`). The Winnie menu of a Running or Paused Winnie offers Give
// up after the divider, before Delete, and it asks first in the Give up dialog; a Given up Winnie's menu offers Pick up
// again in its place, which acts at once. A Given up Winnie stands still: the summary says Given up with Pick up again,
// the add row is locked and says why, every row's controls are off, and Winniebert and every Face sleep.

export const Frame23aWinnieMenuGiveUp: Story = {
  name: "23a Winnie menu, Give up",
  render: () => workspaceFrame(PAUSED_WINNIE),
  async play({ canvasElement }) {
    let menu = await openWinnieMenu(canvasElement);
    expect(menuWords(menu)).toEqual([
      t("workspace.winnieMenu.rename"),
      // Add Briefing follows Rename (#766, frame 31a): this Winnie has none.
      t("workspace.winnieMenu.addBriefing"),
      t("workspace.winnieMenu.duplicate"),
      t("workspace.winnieMenu.settings"),
      t("workspace.winnieMenu.giveUp"),
      t("workspace.winnieMenu.delete"),
    ]);
    // Nothing is lost: Give up is no danger item, Delete is.
    const giveUp = within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.giveUp"),
    });
    const remove = within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.delete"),
    });
    expect(getComputedStyle(giveUp).color).not.toBe(getComputedStyle(remove).color);

    // It asks first, in the Give up dialog, whose Cancel gives nothing up.
    await userEvent.click(giveUp);
    const dialog = await within(canvasElement).findByRole("dialog", {
      name: t("workspace.giveUp.title", { name: PAUSED_WINNIE.name }),
    });
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    await waitFor(() => expect(cancel).toHaveFocus());
    await userEvent.click(cancel);
    await waitFor(() => expect(canvasElement.querySelector("dialog")?.open).toBe(false));

    // The picture is the open menu over the Paused Winnie.
    menu = await openWinnieMenu(canvasElement);
    expect(menu).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

const pickedUp = fn();

export const Frame23aWinnieMenuPickUp: Story = {
  name: "23a Winnie menu, Pick up again",
  render: () => workspaceFrame(GIVEN_UP_WINNIE, {}, { onPickUp: pickedUp }),
  async play({ canvasElement }) {
    pickedUp.mockClear();
    let menu = await openWinnieMenu(canvasElement);
    // Pick up again stands in Give up's place; Rename, Duplicate, Settings and Delete still work.
    expect(menuWords(menu)).toEqual([
      t("workspace.winnieMenu.rename"),
      // Add Briefing follows Rename (#766, frame 31a): this Winnie has none.
      t("workspace.winnieMenu.addBriefing"),
      t("workspace.winnieMenu.duplicate"),
      t("workspace.winnieMenu.settings"),
      t("workspace.winnieMenu.pickUp"),
      t("workspace.winnieMenu.delete"),
    ]);
    for (const item of within(menu).getAllByRole("menuitem"))
      expect(item).toBeEnabled();

    // It acts at once: no dialog.
    await userEvent.click(within(menu).getByRole("menuitem", {
      name: t("workspace.winnieMenu.pickUp"),
    }));
    expect(pickedUp).toHaveBeenCalledTimes(1);
    expect(within(canvasElement).queryByRole("dialog")).toBeNull();

    menu = await openWinnieMenu(canvasElement);
    expect(menu).toBeVisible();
    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

const onRow = {
  onPlay: fn(),
  onWin: fn(),
  onCount: fn(),
  onLoss: fn(),
  onEdit: fn(),
  onMenu: fn(),
};

/** Celeste's Note in frame 23c. */
const CELESTE_NOTE = GIVEN_UP_WINNIE.challenges.find(c => c.game === "Celeste")!.note!;

/**
 * What a Given up Winnie's Workspace shows in every width: the summary's Given up with Pick up again, the locked add
 * row, and the rows standing still.
 * @param canvasElement the story's canvas
 */
async function checkGivenUp(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getAllByRole("listitem")).toHaveLength(GIVEN_UP_WINNIE.challenges.length));
  const summary = summaryOf(canvasElement);
  expect(summary.getByRole("button", {
    name: t("workspace.summary.pickUp"),
  })).toBeEnabled();
  expect(summary.queryByRole("button", {
    name: t("workspace.summary.start"),
  })).toBeNull();
  expect(summary.getByRole("timer", {
    name: t("ui.timer.total"),
  }))
    .toHaveTextContent(endsWith(`, ${t("ui.timer.state.givenUp")}`));
  expect(canvasElement.querySelector("[data-hero] [data-winniebert]")).toHaveAttribute("data-mood", "glum");

  // The add row is locked and says why.
  expect(canvas.getByText(t("workspace.add.givenUp"))).toBeVisible();
  expect(canvas.queryByRole("textbox", {
    name: t("workspace.fields.game"),
  })).toBeNull();

  // Every row stands still: its controls are off, and every Face is Glum (32b), Won ones included.
  for (const challenge of GIVEN_UP_WINNIE.challenges) {
    const row = rowOf(canvasElement, challenge.game);
    expect(moodOf(row), challenge.game).toBe("glum");
    // Every control but the menu's trigger and the Note, which only reads: the grip, the toggles, the Counter and the
    // Loss counter.
    const controls = [
      ...row.querySelectorAll<HTMLElement>("button, input"),
    ].filter(el => !el.matches("[aria-haspopup=menu], [data-note-button]"));
    expect(controls.length, challenge.game).toBeGreaterThanOrEqual(4);
    for (const off of controls) {
      const name = `${challenge.game}: ${off.getAttribute("aria-label") ?? off.tagName}`;
      expect(off, name).toBeDisabled();
      // The not-allowed cursor on the control, the add row's line saying why (#726).
      expect(getComputedStyle(off).cursor, name).toMatch(/not-allowed$/);
    }
    // The row itself is no drag: the arrow.
    expect(getComputedStyle(row.querySelector("[data-mid] > div")!).cursor, challenge.game).not.toMatch(/grab/);
    // The game opens no edit card and offers none.
    expect(row.querySelector("[data-edit]")).toBeNull();
  }
  // A Note is still read (spec #165 stands the run still, it hides nothing): its button opens it.
  const note = within(rowOf(canvasElement, "Celeste")).getByRole("button", {
    name: t("workspace.row.note", { note: CELESTE_NOTE }),
  });
  expect(canvasElement.querySelectorAll("[data-note-button]")).toHaveLength(1);
  expect(note).toBeEnabled();
  await userEvent.click(note);
  expect(await within(document.body).findByRole("note")).toHaveTextContent(CELESTE_NOTE);
  await userEvent.click(note);
  await waitFor(() => expect(within(document.body).queryByRole("note")).toBeNull());

  // The game's click asks for nothing, and neither does anything else of a row.
  await userEvent.click(within(rowOf(canvasElement, "Celeste")).getByText("Celeste"));
  for (const spy of Object.values(onRow))
    expect(spy).not.toHaveBeenCalled();
}

export const Frame23cGivenUp: Story = {
  name: "23c Given up",
  render: () => workspaceFrame(GIVEN_UP_WINNIE, onRow, { onPickUp: pickedUp }),
  async play({ canvasElement }) {
    pickedUp.mockClear();
    for (const spy of Object.values(onRow))
      spy.mockClear();
    await checkGivenUp(canvasElement);
    // The desktop has the pill alone, before the progress line.
    const summary = summaryOf(canvasElement);
    const pills = summary.getAllByText(t("common.givenUp")).filter(pill => pill.checkVisibility());
    expect(pills).toHaveLength(1);
    // Before the progress line, on its row.
    const progress = summary.getByRole("progressbar");
    expect(pills[0]!.getBoundingClientRect().right).toBeLessThanOrEqual(progress.getBoundingClientRect().left);
    expect(summary.getByText(t("workspace.summary.givenUpLine"))).not.toBeVisible();

    // A row's menu still opens, with every item off.
    await userEvent.click(within(rowOf(canvasElement, "Elden Ring")).getByRole("button", {
      name: t("workspace.challengeMenu.trigger", { game: "Elden Ring" }),
    }));
    const menu = await within(document.body).findByRole("menu", {
      name: t("workspace.challengeMenu.trigger", { game: "Elden Ring" }),
    });
    const items = within(menu).getAllByRole("menuitem");
    expect(items.length).toBeGreaterThan(0);
    for (const item of items)
      expect(item, item.textContent ?? "").toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(within(document.body).queryByRole("menu")).toBeNull());

    // Pick up again acts at once.
    await userEvent.click(summary.getByRole("button", {
      name: t("workspace.summary.pickUp"),
    }));
    expect(pickedUp).toHaveBeenCalledTimes(1);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

// On a phone (spec #165 story 95): the pill sits above Winniebert's row with its line.
export const Frame23cGivenUpPhone: Story = {
  name: "23c Given up, phone",
  parameters: PHONE,
  render: () => workspaceFrame(GIVEN_UP_WINNIE, onRow, { onPickUp: pickedUp }),
  async play({ canvasElement }) {
    for (const spy of Object.values(onRow))
      spy.mockClear();
    const root = document.documentElement;
    expect(root.clientWidth).toBe(390);
    await checkGivenUp(canvasElement);
    const summary = summaryOf(canvasElement);
    const line = summary.getByText(t("workspace.summary.givenUpLine"));
    expect(line).toBeVisible();
    const pills = summary.getAllByText(t("common.givenUp")).filter(pill => pill.checkVisibility());
    expect(pills).toHaveLength(1);
    // Above Winniebert's row, beside its line.
    const winniebert = canvasElement.querySelector<HTMLElement>("[data-hero] [data-winniebert]")!;
    expect(pills[0]!.getBoundingClientRect().bottom).toBeLessThanOrEqual(winniebert.getBoundingClientRect().top);
    // Both lie inside the phone, and so does the add row's: the rest of the run on a phone is #673's.
    for (const part of [
      line.parentElement!,
      canvasElement.querySelector<HTMLElement>("[data-add-locked]")!,
    ])
      expect(part.getBoundingClientRect().right).toBeLessThanOrEqual(root.clientWidth);

    await parkPointer();
    holdStill(canvasElement);
    await finish(canvasElement);
  },
};

/**
 * What Minimal draws of frame 04 (spec #653, frames 26b and 26b-phone): no Winniebert and no Face; the summary's state
 * pill says Running; each row's Face slot holds its state mark, a timer on the running row and a check on each Won one;
 * no glow round the running ring and no ★ sticker; the wordmark is live text. The rows keep their functions.
 * @param canvasElement the story's canvas
 * @param wordmarkSize the wordmark's font size, 26px on a desktop and 21px on a phone
 */
async function checkMinimalMidRun(canvasElement: HTMLElement, wordmarkSize: string) {
  expectMinimal(canvasElement);
  await checkRows(canvasElement, "Elden Ring");
  const summary = summaryOf(canvasElement);
  expect(summary.getAllByText(t("profile.winnies.state.running")).filter(pill => pill.checkVisibility())).toHaveLength(1);
  const marks = stateMarksOf(canvasElement);
  expect(marks).toHaveLength(SAMPLE_WINNIE.challenges.length);
  expect(marks.filter(mark => mark === "running")).toHaveLength(1);
  expect(marks.filter(mark => mark === "won")).toHaveLength(3);
  expect(marks.filter(mark => mark === "")).toHaveLength(4);
  for (const mark of canvasElement.querySelectorAll<HTMLElement>("[data-state-mark]"))
    expect(mark.getBoundingClientRect().width).toBe(24);
  expect(canvasElement.querySelector("[data-mid] > div > [data-ring]"), "the running row's glow").toBeNull();
  expect(canvasElement.querySelector("[data-sticker]"), "the Won row's sticker").toBeNull();
  const wordmark = within(canvasElement).getByRole("link", {
    name: t("nav.wordmarkHome"),
  });
  expect(wordmark).toHaveTextContent("winnies");
  expect(getComputedStyle(wordmark.querySelector("[data-wordmark-min]")!).fontSize).toBe(wordmarkSize);
  expect(getComputedStyle(document.body).fontFamily).toMatch(/^Lexend,/);
}

export const MinimalMidRun: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "04 Mid-run, Minimal",
  render: () => workspaceFrame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    await checkMinimalMidRun(canvasElement, "26px");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const MinimalMidRunPhone: Story = {
  tags: ["look:minimal"],
  globals: MINIMAL_GLOBALS,
  name: "04-phone Mid-run, Minimal",
  parameters: PHONE,
  render: () => workspaceFrame(SAMPLE_WINNIE),
  async play({ canvasElement }) {
    expect(document.documentElement.clientWidth).toBe(390);
    await checkMinimalMidRun(canvasElement, "21px");
    // The pill has its own line under the progress line, inside the phone.
    const pill = summaryOf(canvasElement).getAllByText(t("profile.winnies.state.running")).find(p => p.checkVisibility())!;
    const bar = canvasElement.querySelector<HTMLElement>("[data-hero] [role=\"progressbar\"]")!;
    expect(pill.getBoundingClientRect().top).toBeGreaterThanOrEqual(bar.getBoundingClientRect().bottom);
    expect(pill.getBoundingClientRect().right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};
