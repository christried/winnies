import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { EndedRun, Runs } from "../../shared/utils/runs";
import type { ModalApi } from "../support/modal-frame";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { defineComponent, h, ref } from "vue";
import WinnieRunsDialog from "../../app/components/winnie/runs-dialog.vue";
import { currentRunCard, endedRunCard, runPartLine, runsSubtitle } from "../../app/utils/runs";
import { finish, parkPointer } from "../support/component-checks";
import { modalFrame } from "../support/modal-frame";
import { withMotionSurface } from "../support/motion-surface";
import { expectDockedSheet, expectPhoneWidth, PHONE } from "../support/phone";
import { inLanguage, speaking, t } from "../support/words";

// Runs (spec #698, #736, frame 25g): the record of a Gauntlet's Runs, newest first. The current Run on top, ringed with
// "Now", its Lives left and its time; each ended Run with the game that ended it and when, "2 / 4 won" and its length;
// the newest ended Run open with its Challenges' table. With none ended it says so. On the Shared View it is the same
// dialog with "View only". The dialog is the product's (`WinnieRunsDialog`); the harness hands it the Runs as the
// containers do once they are loaded.

const meta = {
  title: "Run/Runs",
  decorators: [withMotionSurface],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const NAME = "Kitty vs. the world";
const GAMES = [
  "Elden Ring",
  "Super Mario 64",
  "Celeste",
  "Cuphead",
];

/**
 * An ended Run of frame 25g's Gauntlet.
 * @param number its number
 * @param ended which game took its last Life
 * @param won the games Won in it
 * @returns the Run
 */
function ended(number: number, ended: string, won: string[]): EndedRun {
  return {
    number,
    seconds: 1800 + number * 431,
    endedAt: new Date(Date.UTC(2026, 11, 10, 19, 58) + number * 3_600_000).toISOString(),
    endedBy: ended,
    challenges: GAMES.map((game, i) => ({
      challengeId: `c${i}`,
      game,
      seconds: 300 + i * 251 + number * 17,
      losses: game === ended
        ? 3
        : i % 2,
      outcome: game === ended
        ? "ended"
        : won.includes(game)
          ? "won"
          : "open",
    })),
  };
}

/**
 * Frame 25g's Gauntlet: 5 Lives, Shared, at a Run after the ended ones.
 * @param endedRuns its ended Runs, newest first
 * @returns its Runs
 */
function runs(endedRuns: EndedRun[]): Runs {
  return {
    lives: 5,
    livesPerChallenge: false,
    current: {
      number: endedRuns.length + 1,
      seconds: 5500,
      runningSince: null,
      livesLeft: 3,
      challenges: GAMES.map((game, i) => ({
        challengeId: `c${i}`,
        game,
        seconds: 600 + i * 120,
        runningSince: null,
        losses: i === 0
          ? 2
          : 0,
        outcome: game === "Cuphead"
          ? "won"
          : "open",
      })),
    },
    ended: endedRuns,
  };
}

const NONE = runs([]);
const THREE = runs([
  ended(3, "Elden Ring", ["Celeste", "Cuphead"]),
  ended(2, "Celeste", ["Cuphead"]),
  ended(1, "Super Mario 64", []),
]);
// Long game names, with the last Life taken by the longest (spec #791): the table still fits its chips and its header
const LONG_GAMES = [
  "The Legend of Zelda: Tears of the Kingdom",
  "Super Mario 64",
  "Hollow Knight: Pantheon of Hallownest",
  "Cuphead",
];
const LONG = runs([
  {
    ...ended(1, "Super Mario 64", ["Cuphead"]),
    endedBy: LONG_GAMES[0]!,
    challenges: LONG_GAMES.map((game, i) => ({
      challengeId: `c${i}`,
      game,
      seconds: 3_600 + i * 251,
      losses: i === 0
        ? 12
        : i,
      outcome: i === 0
        ? "ended"
        : game === "Cuphead"
          ? "won"
          : "open",
    })),
  },
]);
const THIRTY = runs(Array.from({ length: 30 }, (_, i) => ended(30 - i, GAMES[i % 4]!, GAMES.slice(0, i % 3))));

/**
 * The harness: the dialog over the Runs the story gives.
 * @param shown the Runs
 * @param viewOnly on the Shared View
 * @returns the component
 */
function harness(shown: Runs, viewOnly = false) {
  return defineComponent({
    name: "RunsHarness",
    setup(_, { expose }) {
      const dialog = ref<ModalApi | null>(null);
      expose({
        open: () => dialog.value?.open(),
        close: () => dialog.value?.close(),
      } satisfies ModalApi);
      return () => h(WinnieRunsDialog, {
        ref: dialog,
        name: NAME,
        runs: shown,
        viewOnly,
      });
    },
  });
}

/**
 * The page with its Runs button and the dialog.
 * @param shown the Runs
 * @param viewOnly on the Shared View
 * @returns the render function
 */
function frame(shown: Runs, viewOnly = false) {
  return modalFrame(NAME, {
    label: () => t("runs.open"),
    icon: "history",
  }, harness(shown, viewOnly));
}

/**
 * Opens Runs with the page's button and waits for it.
 * @param canvasElement the story's canvas
 * @returns the dialog
 */
async function open(canvasElement: HTMLElement) {
  await userEvent.click(within(canvasElement).getByRole("button", {
    name: t("runs.open"),
  }));
  const dialog = await within(canvasElement).findByRole("dialog", {
    name: t("runs.title"),
  });
  await waitFor(() => expect(dialog.querySelector("[data-runs]")).toBeVisible());
  return dialog;
}

/**
 * Each Run's card in the dialog, top to bottom.
 * @param dialog the open dialog
 * @returns the cards
 */
function cards(dialog: HTMLElement) {
  return [
    ...dialog.querySelectorAll<HTMLElement>("[data-run]"),
  ];
}

/**
 * When a Run ended, as the story's language writes it.
 * @param run the Run
 * @returns "Ended by Elden Ring · 10 Dec, 21:14"
 */
function endedMeta(run: EndedRun) {
  return inLanguage({
    en: endedRunCard(speaking("en"), "en", run).meta,
    de: endedRunCard(speaking("de"), "de", run).meta,
  });
}

/**
 * Checks the current Run on top: ringed with "Now", its Lives left and "won".
 * @param dialog the open dialog
 * @param shown the Runs it shows
 */
function expectCurrent(dialog: HTMLElement, shown: Runs) {
  const now = cards(dialog)[0]!;
  expect(now).toHaveAttribute("data-now");
  const words = currentRunCard(t, shown.current, shown);
  expect(now).toHaveTextContent(words.title);
  expect(now).toHaveTextContent(t("runs.now"));
  expect(now).toHaveTextContent(words.meta);
  expect(within(now).getByRole("button", { name: words.show })).toHaveAttribute("aria-expanded", "false");
}

/**
 * Checks that a Run's table fits: every outcome's chip inside its cell, and every column's header on one line inside
 * its column (spec #791).
 * @param table the open Run's table
 */
function expectTableFits(table: HTMLElement) {
  for (const cell of table.querySelectorAll<HTMLElement>("[role=cell]:has(> [data-outcome])")) {
    const chip = cell.querySelector<HTMLElement>("[data-outcome]")!.getBoundingClientRect();
    const box = cell.getBoundingClientRect();
    expect(chip.left).toBeGreaterThanOrEqual(box.left - 0.5);
    expect(chip.right).toBeLessThanOrEqual(box.right + 0.5);
  }
  for (const header of within(table).queryAllByRole("columnheader")) {
    expect(header.scrollWidth).toBeLessThanOrEqual(header.clientWidth);
    expect(header.getBoundingClientRect().height).toBeLessThan(2 * Number.parseFloat(getComputedStyle(header).fontSize));
  }
}

/**
 * Checks that Runs opened as the phone's sheet: docked with its grabber, and its two Close, the header's and the
 * footer's, as 25g-phone draws them.
 * @param dialog the open dialog
 */
async function expectFullSheet(dialog: HTMLElement) {
  await expectDockedSheet(dialog);
  expect(dialog.querySelector("[data-sheet-grabber]")).not.toBeNull();
  expect(within(dialog).getAllByRole("button", {
    name: t("common.close"),
  })).toHaveLength(2);
}

export const Empty: Story = {
  name: "25g Runs, none yet",
  render: frame(NONE),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent(runsSubtitle(t, { name: NAME, ...NONE }, false));
    expect(cards(dialog)).toHaveLength(1);
    expectCurrent(dialog, NONE);
    expect(within(dialog).getByText(t("runs.empty"))).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Three: Story = {
  name: "25g Runs, three ended",
  render: frame(THREE),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(within(dialog).queryByText(t("runs.empty"))).toBeNull();
    expectCurrent(dialog, THREE);

    // Newest first, each with the game that ended it and how many were Won
    const [, run3, run2, run1] = cards(dialog);
    expect(run3).toHaveTextContent(endedMeta(THREE.ended[0]!));
    expect(run3).toHaveTextContent(t("runs.won", { won: 2, total: 4 }));
    expect(run2).toHaveTextContent(endedMeta(THREE.ended[1]!));
    expect(run1).toHaveTextContent(t("runs.won", { won: 0, total: 4 }));

    // The newest ended Run is open: each Challenge's time, Losses and how it ended
    const table = within(run3!).getByRole("table", {
      name: t("runs.table", { run: 3 }),
    });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(5);
    expect(rows[1]).toHaveTextContent("Elden Ring");
    expect(rows[1]).toHaveTextContent(t("runs.outcome.lastLife"));
    expect(rows[3]).toHaveTextContent(t("runs.outcome.won"));
    expect(rows[2]).toHaveTextContent(t("runs.outcome.open"));
    expect(within(run2!).queryByRole("table")).toBeNull();

    // Its chevron hides it, and another's shows that one
    await userEvent.click(within(run3!).getByRole("button", {
      name: t("runs.hide", { run: 3 }),
    }));
    expect(within(run3!).queryByRole("table")).toBeNull();
    const show2 = within(run2!).getByRole("button", {
      name: t("runs.show", { run: 2 }),
    });
    await userEvent.click(show2);
    expect(show2).toHaveAttribute("aria-expanded", "true");
    expect(within(run2!).getByRole("table")).toHaveTextContent("Celeste");
    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNames: Story = {
  name: "25g Runs, long game names",
  render: frame(LONG),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    const table = within(cards(dialog)[1]!).getByRole("table", {
      name: t("runs.table", { run: 1 }),
    });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
    expect(within(table).getByRole("row", {
      name: new RegExp(`^${LONG_GAMES[0]}`),
    })).toHaveTextContent(t("runs.outcome.lastLife"));
    expectTableFits(table);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const Thirty: Story = {
  name: "25g Runs, thirty ended",
  render: frame(THIRTY),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(cards(dialog)).toHaveLength(31);
    // The body scrolls, the header and Close stay put
    const card = dialog.querySelector<HTMLElement>("[data-card]")!;
    expect(card.getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight);
    const last = cards(dialog).at(-1)!;
    expect(last.getBoundingClientRect().top).toBeGreaterThan(card.getBoundingClientRect().bottom);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const SharedView: Story = {
  name: "25g Runs on the Shared View",
  render: frame(THREE, true),
  async play({ canvasElement }) {
    const dialog = await open(canvasElement);
    expect(dialog).toHaveTextContent(runsSubtitle(t, { name: NAME, ...THREE }, true));
    expect(cards(dialog)).toHaveLength(4);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25g-phone): a full sheet; each card's length and "won" on a line under the title, and each Challenge's
// time and Losses on a line under its game.
export const EmptyPhone: Story = {
  name: "25g Runs, none yet, phone",
  parameters: PHONE,
  render: frame(NONE),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const dialog = await open(canvasElement);
    await expectFullSheet(dialog);
    expect(within(dialog).getByText(t("runs.empty"))).toBeVisible();
    await parkPointer();
    await finish(canvasElement);
  },
};

export const ThreePhone: Story = {
  name: "25g Runs, three ended, phone",
  parameters: PHONE,
  render: frame(THREE),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const dialog = await open(canvasElement);
    await expectFullSheet(dialog);
    const run3 = cards(dialog)[1]!;
    const table = within(run3).getByRole("table");
    const elden = THREE.ended[0]!.challenges[0]!;
    expect(within(table).getByText(runPartLine(t, elden))).toBeVisible();
    for (const card of cards(dialog))
      expect(card.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    await parkPointer();
    await finish(canvasElement);
  },
};

export const LongNamesPhone: Story = {
  name: "25g Runs, long game names, phone",
  parameters: PHONE,
  render: frame(LONG),
  async play({ canvasElement }) {
    expectPhoneWidth();
    const dialog = await open(canvasElement);
    await expectFullSheet(dialog);
    const table = within(cards(dialog)[1]!).getByRole("table");
    expect(within(table).getByRole("row", {
      name: new RegExp(`^${LONG_GAMES[0]}`),
    })).toHaveTextContent(t("runs.outcome.lastLife"));
    expectTableFits(table);
    expect(table.getBoundingClientRect().right).toBeLessThanOrEqual(390);
    await parkPointer();
    await finish(canvasElement);
  },
};
