import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge, FixtureRunWinnie } from "../support/run-fixtures";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import ChallengeLastLifeModal from "../../app/components/challenge/last-life-modal.vue";
import UiButton from "../../app/components/ui/button.vue";
import WinnieResetNote from "../../app/components/winnie/reset-note.vue";
import { lastLifeDialog, resetNote } from "../../app/utils/reset";
import { finish, parkPointer } from "../support/component-checks";
import { holdButton } from "../support/hold";
import { withMotionSurface } from "../support/motion-surface";
import { expectHoldLine, expectPhoneWidth, expectSheet, expectStackedActions, PHONE } from "../support/phone";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList, moodOf, rowOf } from "../support/run-rows";
import { summaryHarness } from "../support/summary-harness";
import { colourOf, page } from "../support/ui-kit";
import { HoldClock } from "../support/winniebert-picture";
import { t } from "../support/words";

// The last Life and the Reset (spec #698, #735, frame 25f). The Loss that would take a Gauntlet's last Life opens the
// last-Life dialog: the Lives left, "This ends Run 4 and resets everything", what resets and what stays with this
// Winnie's names (Players where they stand while Players is on), Cancel, and "End Run 4", held for a second, in the
// kit's Cocoa. After the Reset the card is at Run 5 with its Lives full and its Run's time at zero, the rows are Ready,
// and the note under the card says what happened until it is dismissed. The dialog and the note are the app's
// presentational components with the app's words (`lastLifeDialog`, `resetNote`); a small harness plays the container.

const meta = {
  title: "Run/The Reset",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

/** The clock barely moves after the Reset: the timers stay on their fixtures' time. The dialog's own motion plays. */
const STILL = {
  motion: { rate: 0.000001 },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * A Challenge of frame 25f's Gauntlet.
 * @param n its place
 * @param fields its game and what differs from an Open one with time in total
 * @returns the Challenge
 */
function row(n: number, fields: Partial<FixtureChallenge> & Pick<FixtureChallenge, "game">): FixtureChallenge {
  return challenge(50 + n, SAMPLE_WINNIE.id, {
    status: "active",
    accumulatedSeconds: 600,
    runStartSeconds: 0,
    ...fields,
  });
}

/** Frame 25f's Gauntlet in Run 4: 5 Lives, Shared, one left; Cuphead Won; Players on. */
const LAST_LIFE: FixtureRunWinnie = {
  ...SAMPLE_WINNIE,
  gameMode: "gauntlet",
  lives: 5,
  runNumber: 4,
  playersOn: true,
  totalAccumulatedSeconds: 52_327,
  totalRunningSince: "2026-01-01T09:59:50.000Z",
  challenges: [
    row(0, {
      game: "Elden Ring",
      spec: "Malenia, no summons",
      pinned: true,
      runLosses: 2,
      losses: 9,
    }),
    row(1, {
      game: "Super Mario 64",
      spec: "All stars",
      target: 120,
      count: 87,
      runLosses: 1,
      losses: 3,
    }),
    row(2, {
      game: "Celeste",
      spec: "Farewell, golden strawberry",
      runLosses: 1,
      losses: 2,
    }),
    row(3, {
      game: "Cuphead",
      spec: "Expert, every boss",
      status: "won",
      losses: 4,
    }),
  ],
};

/** The same Gauntlet after the Reset of Run 4: Run 5, every Challenge Open and Ready, the Run's time at zero. */
const AFTER_RESET: FixtureRunWinnie = {
  ...LAST_LIFE,
  runNumber: 5,
  totalRunningSince: null,
  runStartSeconds: 52_327,
  challenges: LAST_LIFE.challenges.map(c => ({
    ...c,
    status: "active",
    count: 0,
    runLosses: 0,
    losses: c.game === "Elden Ring"
      ? c.losses + 1
      : c.losses,
    runStartSeconds: c.accumulatedSeconds,
  })),
};

/** What the harness hands out: the dialog's `open`, and how many Resets were confirmed. */
interface HarnessApi { open: () => void; confirms: () => number }

let current: HarnessApi | null = null;

const Harness = defineComponent({
  name: "LastLifeHarness",
  setup(_, { expose }) {
    const confirms = ref(0);
    const dialog = ref<{ open: () => void; close: () => void } | null>(null);
    expose({
      open: () => dialog.value?.open(),
      confirms: () => confirms.value,
    });
    return () => h(ChallengeLastLifeModal, {
      ref: dialog,
      words: lastLifeDialog(LAST_LIFE, t),
      lives: LAST_LIFE.lives,
      left: 1,
      onConfirm: () => {
        confirms.value++;
        dialog.value?.close();
      },
    });
  },
});

const TRIGGER = "Record a Loss on Celeste";

/**
 * The frame: the Gauntlet's card and rows behind the dialog's scrim, and the button that opens it.
 * @returns the page
 */
function dialogFrame() {
  return h(HoldClock, null, () => h("main", {
    style: "min-height:100vh;display:flex;flex-direction:column;gap:20px;padding:16px;box-sizing:border-box",
  }, [
    h(summaryHarness(LAST_LIFE)),
    h(UiButton, {
      class: "self-start",
      onClick: () => current?.open(),
    }, () => TRIGGER),
    challengeList(LAST_LIFE.challenges, "running", { gauntlet: LAST_LIFE }),
    h(Harness, {
      ref: (instance: unknown) => {
        current = instance as HarnessApi | null;
      },
    }),
  ]));
}

/**
 * The confirm's name: held, not clicked, and its name says so.
 * @returns "End Run 4, hold to confirm" in the story's language
 */
function confirmName() {
  return t("ui.hold.label", {
    label: t("workspace.reset.dialog.action", { run: 4 }),
  });
}

/**
 * Opens the dialog with the trigger and waits for it.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", { name: TRIGGER }));
  return within(canvasElement).findByRole("dialog", {
    name: t("workspace.reset.dialog.title"),
  });
}

/**
 * Frame 25f's dialog: its words with this Winnie's names, the Lives left, and the confirm in the kit's Cocoa, not
 * Delete's danger.
 * @param dialog the open dialog
 * @param confirm its confirm
 */
async function expectDialog(dialog: HTMLElement, confirm: HTMLElement) {
  // Once its entrance has played
  const lives = within(dialog).getByRole("img", {
    name: t("ui.lives.label", { left: 1, lives: 5 }, 5),
  });
  await waitFor(() => expect(lives).toBeVisible());
  expect(dialog).toHaveTextContent(t("workspace.reset.dialog.body", { run: 4 }));
  expect(dialog).toHaveTextContent(t("workspace.reset.dialog.undoable"));
  const resets = dialog.querySelector<HTMLElement>("[data-last-life-resets]")!;
  expect(within(resets).getByText(t("workspace.reset.dialog.reopensOne", { game: "Cuphead" }))).toBeVisible();
  expect(within(resets).getByText(t("workspace.reset.dialog.livesAgain", { lives: 5, run: 5 }, 5))).toBeVisible();
  const stays = dialog.querySelector<HTMLElement>("[data-last-life-stays]")!;
  expect(within(stays).getByText(t("workspace.reset.dialog.totalTimerRunning"))).toBeVisible();
  expect(within(stays).getByText(t("workspace.reset.dialog.players"))).toBeVisible();
  expect(getComputedStyle(confirm).backgroundColor).toBe(colourOf("--color-text", "backgroundColor"));
}

export const LastLife: Story = {
  name: "25f The last Life",
  render: () => () => dialogFrame(),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    // The safe action takes the first focus
    await waitFor(() => expect(cancel).toHaveFocus());
    const confirm = within(dialog).getByRole("button", {
      name: confirmName(),
    });
    await expectDialog(dialog, confirm);
    expect(dialog.querySelector<HTMLElement>("[data-card]")!.getBoundingClientRect().width).toBeLessThanOrEqual(600);

    // A click resets nothing: it shows the hint
    await userEvent.click(confirm);
    expect(await within(dialog).findByText(t("ui.hold.hint"))).toBeInTheDocument();
    expect(current?.confirms()).toBe(0);

    // Cancel leaves everything as it was
    await userEvent.click(cancel);
    await waitFor(() => expect(canvasElement.querySelector("dialog")!.open).toBe(false));
    expect(current?.confirms()).toBe(0);

    // Held for a second, it confirms once
    const again = await open(canvasElement);
    await holdButton(within(again).getByRole("button", {
      name: confirmName(),
    }));
    expect(current?.confirms()).toBe(1);

    // The picture is of the open dialog
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25f-phone): a sheet, Cancel over the held confirm at full width with the hold line under it.
export const LastLifePhone: Story = {
  name: "25f The last Life, phone",
  parameters: PHONE,
  render: () => () => dialogFrame(),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const dialog = await open(canvasElement);
    const card = await expectSheet(dialog);
    const cancel = within(dialog).getByRole("button", {
      name: t("ui.modal.cancel"),
    });
    const confirm = within(dialog).getByRole("button", {
      name: confirmName(),
    });
    await waitFor(() => expect(cancel).toHaveFocus());
    expectStackedActions(card, [cancel, confirm]);
    expectHoldLine(dialog, confirm);
    await expectDialog(dialog, confirm);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);

    await holdButton(confirm);
    expect(current?.confirms()).toBe(1);
    await open(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

/** How often the note's Dismiss was pressed. */
let dismissed = 0;

/**
 * The Workspace after the Reset: the card at Run 5, the note under it, and the rows Ready.
 * @param title the page's heading
 * @returns the render function
 */
function afterFrame(title: string) {
  return () => () => h(HoldClock, null, () => page(title, h("div", {
    style: "box-sizing:border-box;width:100%;max-width:1080px;display:flex;flex-direction:column;gap:20px",
  }, [
    h(summaryHarness(AFTER_RESET)),
    h(WinnieResetNote, {
      note: resetNote({ endedRun: 4, game: "Elden Ring" }, t),
      onDismiss: () => dismissed++,
    }),
    challengeList(AFTER_RESET.challenges, "paused", { gauntlet: AFTER_RESET }),
  ])));
}

/**
 * The Workspace after the Reset: Run 5 with every Life, the Run's time at zero, every row Ready with its totals, and the
 * note that says what happened, which Dismiss takes away.
 * @param canvasElement the story's canvas
 */
async function expectAfter(canvasElement: HTMLElement) {
  const card = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
  expect(within(card).getByText(t("workspace.summary.gauntlet.run", { run: 5 }))).toBeVisible();
  expect(within(card).getByRole("img", {
    name: t("ui.lives.label", { left: 5, lives: 5 }, 5),
  })).toBeVisible();
  const well = card.querySelector<HTMLElement>("[data-run-well]")!;
  expect(well).toHaveTextContent(t("workspace.summary.gauntlet.thisRun"));
  expect(within(well).getByRole("timer")).toHaveTextContent("0:00:00");

  const note = canvasElement.querySelector<HTMLElement>("[data-reset-note]")!;
  expect(note).toHaveTextContent(t("workspace.reset.noteTitle", { run: 4, game: "Elden Ring" }));
  expect(note).toHaveTextContent(t("workspace.reset.noteBody", { next: 5 }));
  expect(note.getBoundingClientRect().top).toBeGreaterThanOrEqual(card.getBoundingClientRect().bottom);

  for (const game of [
    "Elden Ring",
    "Super Mario 64",
    "Celeste",
    "Cuphead",
  ])
    expect(moodOf(rowOf(canvasElement, game))).toBe("ready");

  const before = dismissed;
  await userEvent.click(within(note).getByRole("button", {
    name: t("common.dismiss"),
  }));
  expect(dismissed).toBe(before + 1);
}

export const AfterReset: Story = {
  name: "25f After the Reset",
  parameters: STILL,
  render: afterFrame("After the Reset"),
  async play({ canvasElement }) {
    await expectAfter(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const AfterResetPhone: Story = {
  name: "25f After the Reset, phone",
  parameters: {
    ...PHONE,
    ...STILL,
  },
  render: afterFrame("After the Reset, on a phone"),
  async play({ canvasElement }) {
    expectPhoneWidth();
    await expectAfter(canvasElement);
    // The Run's time is a line under the Total Timer
    const card = canvasElement.querySelector<HTMLElement>("[data-hero]")!;
    const well = card.querySelector<HTMLElement>("[data-run-well]")!;
    const total = card.querySelector<HTMLElement>("[role=timer][data-variant=workspace]")!;
    expect(well.getBoundingClientRect().top).toBeGreaterThanOrEqual(total.getBoundingClientRect().bottom - 1);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};
