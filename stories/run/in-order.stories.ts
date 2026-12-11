import type { Meta, StoryObj } from "@storybook/vue3-vite";
import type { FixtureChallenge } from "../support/run-fixtures";
import type { RowGauntlet } from "../support/run-rows";
import { expect, within } from "storybook/test";
import { h } from "vue";
import ChallengeHeading from "../../app/components/challenge/challenge-heading.vue";
import { orderLocked, playsInOrder } from "../../shared/utils/gauntlet";
import { finish, parkPointer } from "../support/component-checks";
import { withMotionSurface } from "../support/motion-surface";
import { expectPhoneWidth, PHONE } from "../support/phone";
import { challenge, SAMPLE_WINNIE } from "../support/run-fixtures";
import { challengeList, rowOf } from "../support/run-rows";
import { page } from "../support/ui-kit";
import { t } from "../support/words";

// In order (#739, frame 25e): a Gauntlet whose Challenges are won top to bottom. The topmost Open row is Up now, with the
// sticker where the Pinned tape sits; every other Open row is locked behind it: the sunken lock in place of Start, Won,
// the Counter and the Losses off, the Face and the text faded, More still there. Beside "Challenges" a chip says In order
// and that the order is free until the Run is played; once it is, the chip turns Cocoa and every grip is a lock. Won rows
// sort to the bottom and are never locked. The rows are the app's `ChallengeRow` by the app's Gauntlet rule.

const meta = {
  title: "Run/In order",
  decorators: [withMotionSurface],
  // The clock barely moves: the timers stay on their fixtures' time.
  parameters: {
    motion: { rate: 0.000001 },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Frame 25e's rows: Super Mario 64 on top, Celeste, Hollow Knight and Elden Ring behind it, Cuphead Won. */
function rowsOfRun5(played: boolean): FixtureChallenge[] {
  return [
    challenge(50, SAMPLE_WINNIE.id, {
      game: "Super Mario 64",
      spec: "All stars",
      target: 120,
      count: played ? 12 : 0,
      status: played ? "active" : "todo",
      accumulatedSeconds: 14_470,
      runStartSeconds: played ? 14_000 : 14_470,
      runningSince: played ? "2026-12-11T12:00:00.000Z" : null,
    }),
    challenge(51, SAMPLE_WINNIE.id, { game: "Celeste", spec: "Farewell, golden strawberry", losses: 2 }),
    challenge(52, SAMPLE_WINNIE.id, {
      game: "Hollow Knight",
      spec: "Pantheon of Hallownest",
      target: 5,
      losses: 6,
    }),
    challenge(53, SAMPLE_WINNIE.id, { game: "Elden Ring", spec: "Malenia, no summons", losses: 9 }),
    challenge(54, SAMPLE_WINNIE.id, {
      game: "Cuphead",
      spec: "Expert, every boss",
      status: "won",
      accumulatedSeconds: 6_482,
    }),
  ];
}

/**
 * Frame 25e's Gauntlet in Run 5, In order.
 * @param played whether Run 5 has been played
 * @returns the Gauntlet
 */
function run5(played: boolean): RowGauntlet {
  return {
    gameMode: "gauntlet",
    lives: 5,
    livesPerChallenge: false,
    inOrder: true,
    runNumber: 5,
    runPlayed: played,
    challenges: rowsOfRun5(played),
  };
}

/**
 * The heading and rows of an In order Gauntlet.
 * @param gauntlet the Gauntlet
 * @returns its list with its heading
 */
function inOrderList(gauntlet: RowGauntlet) {
  const winnie = { ...gauntlet, inOrder: gauntlet.inOrder ?? false, runPlayed: gauntlet.runPlayed ?? false };
  return h("div", { "style": "display:flex;flex-direction:column;gap:16px", "data-list": "" }, [
    h(ChallengeHeading, {
      order: playsInOrder(winnie)
        ? (orderLocked(winnie)
            ? "locked"
            : "free")
        : null,
    }),
    challengeList(gauntlet.challenges, gauntlet.runPlayed ? "running" : "paused", { gauntlet }),
  ]);
}

/**
 * The page: both states of frame 25e, one list each.
 * @param title the page's heading
 * @returns the render function
 */
function inOrderPage(title: string) {
  return () => () => page(title, h("div", {
    style: "max-width:1080px;padding-top:12px;display:flex;flex-direction:column;gap:48px",
  }, [
    inOrderList(run5(false)),
    inOrderList(run5(true)),
  ]));
}

/** The locked rows' Start button's name: "Locked: win Super Mario 64 first", with the row's game. */
function lockName(game: string) {
  return t("ui.controlName", {
    label: t("ui.playToggle.locked", { first: "Super Mario 64" }),
    game,
  });
}

/**
 * Frame 25e's two states: the playable row, the locked ones, the chip and, once played, the locked grips.
 * @param canvasElement the story's canvas
 */
function expectInOrder(canvasElement: HTMLElement) {
  const [unplayed, played] = [
    ...canvasElement.querySelectorAll<HTMLElement>("[data-list]"),
  ];

  // Not played yet: the top row plays, the others are locked behind it; the order is free
  const mario = rowOf(unplayed!, "Super Mario 64");
  expect(mario.querySelector("[data-up-now]")).toHaveTextContent(t("workspace.row.upNow"));
  expect(within(mario).getByRole("button", {
    name: t("ui.controlName", {
      label: t("ui.playToggle.start"),
      game: "Super Mario 64",
    }),
  })).toBeEnabled();
  for (const game of ["Celeste", "Hollow Knight", "Elden Ring"]) {
    const row = rowOf(unplayed!, game);
    expect(row.querySelector("[data-up-now]")).toBeNull();
    expect(within(row).getByRole("button", {
      name: lockName(game),
    })).toHaveAttribute("aria-disabled", "true");
    expect(within(row).getByRole("switch", {
      name: t("ui.controlName", {
        label: t("ui.winToggle.markWon"),
        game,
      }),
    })).toBeDisabled();
    expect(row.querySelector("[data-loss-counter] button")).toBeDisabled();
  }
  expect(within(rowOf(unplayed!, "Hollow Knight")).getByRole("button", {
    name: t("ui.counter.increaseFor", { subject: "Hollow Knight" }),
  })).toBeDisabled();
  // A Won row is never locked
  expect(rowOf(unplayed!, "Cuphead").querySelector("[data-locked]")).toBeNull();
  expect(within(unplayed!).getByText(t("workspace.inOrder.free"))).toBeVisible();
  expect(unplayed!.querySelector("[data-order-chip]")).toHaveTextContent(t("workspace.inOrder.chip"));
  expect(unplayed!.querySelectorAll("[data-grip][data-locked]")).toHaveLength(0);

  // Played: the order is locked until the Reset, every grip is the lock; the top row runs and still pauses
  expect(played!.querySelector("[data-order-chip]")).toHaveTextContent(t("workspace.inOrder.locked"));
  expect(within(played!).queryByText(t("workspace.inOrder.free"))).toBeNull();
  const grips = [
    ...played!.querySelectorAll<HTMLElement>("[data-grip]"),
  ];
  expect(grips).toHaveLength(5);
  for (const grip of grips) {
    expect(grip).toHaveAttribute("aria-disabled", "true");
    expect(grip.getAttribute("aria-label")).toMatch(new RegExp(`^${t("workspace.row.orderLocked")}`));
  }
  expect(within(rowOf(played!, "Super Mario 64")).getByRole("button", {
    name: t("ui.controlName", {
      label: t("ui.playToggle.pause"),
      game: "Super Mario 64",
    }),
  })).toBeEnabled();
}

export const InOrder: Story = {
  name: "25e Workspace, In order",
  tags: ["frame:workspace"],
  render: inOrderPage("In order"),
  async play({ canvasElement }) {
    expectInOrder(canvasElement);
    await parkPointer();
    await finish(canvasElement);
  },
};

// On a phone (25e-phone): the same two states; the chip's line wraps under the heading.
export const InOrderPhone: Story = {
  name: "25e Workspace, In order, phone",
  tags: ["frame:workspace"],
  parameters: PHONE,
  render: inOrderPage("In order, on a phone"),
  async play({ canvasElement }) {
    expectPhoneWidth();
    expectInOrder(canvasElement);
    const root = document.documentElement;
    expect(root.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(root.clientWidth);
    await parkPointer();
    await finish(canvasElement);
  },
};
