// The Challenge rows of the run's stories (#416): the app's presentational `ChallengeRow` with its slots filled as the
// Workspace fills them, without the store. The Loss counter is the app's `UiLossCounter` on a Winnie that tracks Losses
// (#619). The Counter is the app's `UiCounter`, which asks the story for a count. The
// menu is the app's presentational `ChallengeOverflowMenu` (#418) when the story listens to it (`onMenu`); else its
// trigger alone, as the stories drawn before #418 have it (its `UiMenu` wraps the trigger in a box). A Gauntlet's rows
// (spec #698, #735) read the Run and, Per Challenge, carry their own Lives, by the app's Gauntlet rule, as
// `WorkspaceChallengeRow` and `ChallengeLosses` have them. In order (#739), the row Up now, the rows locked behind it
// with their Losses and Counter off, the locked order and the menu without Pin, by the same rule.
import type { VNode } from "vue";
import type { GroupPlace } from "../../../app/utils/reorder";
import type { GauntletLives } from "../../../shared/utils/gauntlet";
import type { FaceMood } from "../../../shared/utils/mood";
import type { WinnieState } from "../../../shared/utils/winnie-state";
import type { FixtureChallenge } from "./run-fixtures";
import { within } from "@testing-library/dom";
import { expect } from "vitest";
import { h } from "vue";
import ChallengeOverflowMenu from "../../../app/components/challenge/challenge-overflow-menu.vue";
import ChallengeRow from "../../../app/components/challenge/challenge-row.vue";
import UiCounter from "../../../app/components/ui/counter.vue";
import UiIconButton from "../../../app/components/ui/icon-button.vue";
import UiLossCounter from "../../../app/components/ui/loss-counter.vue";
import { nextCount } from "../../../shared/utils/counter";
import { isResetLoss, livesLeft, orderLocked, outOfOrder, playsInOrder, upNow } from "../../../shared/utils/gauntlet";
import { realPointer } from "./real-pointer";
import { SAMPLE_CHALLENGES } from "./run-fixtures";

/** A choice in a row's overflow menu: the menu's event, and Pin's and Unpin's as two. */
export type MenuChoice = "edit" | "addCounter" | "removeCounter" | "editNote" | "pin" | "unpin" | "resetTimer" | "duplicate" | "delete";

/** What a story hears from a row. */
export interface RowListeners {
  onPlay?: (id: string, next: boolean) => void;
  onWin?: (id: string, next: boolean) => void;
  /** A count asked for by the Counter's step (already by `nextCount`) or typed (not clamped); the story applies the rule. */
  onCount?: (id: string, count: number) => void;
  onMenu?: (id: string, choice: MenuChoice) => void;
  /** The Winnie tracks Losses (#619): every row has its Loss counter */
  trackLosses?: boolean;
  /** A press on a Loss counter asked for one Loss; the story records it */
  onLoss?: (id: string) => void;
  /** A click on the row's game, which opens the edit card (#419) */
  onEdit?: (id: string) => void;
  /** The edit card a row draws in place of itself (#419; `editCardSlot`), or undefined for the plain row. */
  editor?: (challenge: FixtureChallenge) => ((props: { mood: FaceMood }) => VNode) | undefined;
  /** The change highlight a row lays over itself (#671), or undefined for none. */
  highlight?: (challenge: FixtureChallenge) => (() => VNode) | undefined;
  /** The chips of who plays a row (#683), or undefined for none. */
  players?: (challenge: FixtureChallenge) => (() => VNode) | undefined;
  /** A Gauntlet's Lives and Run (spec #698): the rows read the Run, and every Loss counter is on */
  gauntlet?: RowGauntlet;
}

/** What a Gauntlet's rows read of it: its Lives, its Run and every Challenge's Losses in the Run. */
export interface RowGauntlet extends GauntletLives {
  runNumber: number;
  challenges: readonly FixtureChallenge[];
  /** In order (#739); off when left out */
  inOrder?: boolean;
  /** The Run has been played, which locks the order In order */
  runPlayed?: boolean;
}

/**
 * What In order (#739) makes of a row, as `WorkspaceChallengeRow` reads it off the Gauntlet rule.
 * @param challenge the row's Challenge
 * @param gauntlet the Gauntlet, or none
 * @returns whether the row is Up now, the game it is locked behind, and whether the order is locked
 */
export function inOrderOf(challenge: FixtureChallenge, gauntlet?: RowGauntlet) {
  const winnie = { gameMode: gauntlet?.gameMode ?? "standard", inOrder: gauntlet?.inOrder ?? false, runPlayed: gauntlet?.runPlayed ?? false };
  const first = gauntlet && upNow(winnie, gauntlet.challenges);
  return {
    upNow: first?.id === challenge.id,
    lockedBy: first && outOfOrder(winnie, gauntlet.challenges, challenge.id)
      ? first.game
      : undefined,
    orderLocked: orderLocked(winnie),
    pinOffered: !playsInOrder(winnie),
  };
}

/** What a list that reorders its rows gives each of them (`ChallengeRows`' slot, #421). */
export interface RowDrag {
  dragging: boolean;
  grab: (event: PointerEvent) => void;
  /** A pointer went down on the row, not on its grip: a drag once it moves (#663) */
  press?: (event: PointerEvent) => void;
  /** Picked up with the keyboard (#422): where the row stands in its Group */
  pickedUp?: GroupPlace | null;
  gripDescription?: string;
}

/**
 * One Challenge row as the Workspace draws it.
 * @param challenge the Challenge
 * @param state the Winnie state, which makes every Face Party when Complete
 * @param on what the story hears of the play and Win toggles, the Counter and the menu
 * @param drag the reordering list's part, for a row that can be picked up
 * @returns the row
 */
export function challengeRow(challenge: FixtureChallenge, state: WinnieState, on: RowListeners = {}, drag?: RowDrag): VNode {
  // A Given up Winnie's row stands still (spec #165): its slots' controls are off, as the Workspace's container has them.
  const still = state === "given-up";
  const order = inOrderOf(challenge, on.gauntlet);
  const off = still || order.lockedBy !== undefined;
  return h(ChallengeRow, {
    challenge,
    winnieState: state,
    dragging: drag?.dragging,
    pickedUp: drag?.pickedUp,
    gripDescription: drag?.gripDescription,
    onGrab: drag?.grab,
    onPress: drag?.press,
    onPlay: (next: boolean) => on.onPlay?.(challenge.id, next),
    onWin: (next: boolean) => on.onWin?.(challenge.id, next),
    onEdit: () => on.onEdit?.(challenge.id),
    inRun: Boolean(on.gauntlet),
    lives: on.gauntlet?.livesPerChallenge
      ? {
          lives: on.gauntlet.lives,
          left: livesLeft(on.gauntlet, on.gauntlet.challenges, challenge.id),
        }
      : undefined,
    upNow: order.upNow,
    lockedBy: order.lockedBy,
    orderLocked: order.orderLocked,
  }, {
    players: on.players?.(challenge),
    losses: on.trackLosses || on.gauntlet
      ? rowLosses(challenge, on.onLoss, off, on.gauntlet)
      : undefined,
    counter: rowCounter(challenge, on.onCount, off),
    menu: () => on.onMenu
      ? h(ChallengeOverflowMenu, {
          challenge,
          disabled: still,
          pinOffered: order.pinOffered,
          onEdit: () => on.onMenu?.(challenge.id, "edit"),
          onAddCounter: () => on.onMenu?.(challenge.id, "addCounter"),
          onRemoveCounter: () => on.onMenu?.(challenge.id, "removeCounter"),
          onEditNote: () => on.onMenu?.(challenge.id, "editNote"),
          onPin: (next: boolean) => on.onMenu?.(challenge.id, next
            ? "pin"
            : "unpin"),
          onResetTimer: () => on.onMenu?.(challenge.id, "resetTimer"),
          onDuplicate: () => on.onMenu?.(challenge.id, "duplicate"),
          onDelete: () => on.onMenu?.(challenge.id, "delete"),
        })
      : h(UiIconButton, {
          icon: "more_vert",
          label: `More options for ${challenge.game}`,
          variant: "ghost",
          size: "sm",
        }),
    editor: on.editor?.(challenge),
    highlight: on.highlight?.(challenge),
  });
}

/**
 * A row's Loss counter as the Workspace fills the `losses` slot (#619): the app's `UiLossCounter` named after the game,
 * locked while the Challenge is Won. A Gauntlet's shows the Run's Losses with the total, and the ring on the Loss that
 * would be the Reset.
 * @param challenge the Challenge
 * @param onLoss hears a press that asks for one Loss
 * @param disabled its Winnie is Given up: the counter is off
 * @param gauntlet the Gauntlet the row is of, or none
 * @returns the slot
 */
export function rowLosses(challenge: FixtureChallenge, onLoss?: RowListeners["onLoss"], disabled = false, gauntlet?: RowGauntlet): () => VNode {
  const endsRun = gauntlet && challenge.status !== "won" && isResetLoss(gauntlet, gauntlet.challenges, challenge.id)
    ? gauntlet.runNumber
    : undefined;
  return () => h(UiLossCounter, {
    losses: gauntlet
      ? challenge.runLosses
      : challenge.losses,
    total: gauntlet
      ? challenge.losses
      : undefined,
    endsRun,
    subject: challenge.game,
    locked: challenge.status === "won",
    disabled,
    onRecord: () => onLoss?.(challenge.id),
  });
}

/**
 * A row's Counter as the Workspace fills the `counter` slot: the app's `UiCounter` named after the game, none without a
 * Target.
 * @param challenge the Challenge
 * @param onCount hears the count asked for: a step already by `nextCount`, a typed one not clamped
 * @param disabled its Winnie is Given up: the Counter is off
 * @returns the slot, or undefined for a Challenge without a Counter
 */
export function rowCounter(challenge: FixtureChallenge, onCount?: RowListeners["onCount"], disabled = false): (() => VNode) | undefined {
  if (challenge.target <= 0)
    return undefined;
  return () => h(UiCounter, {
    value: challenge.count,
    target: challenge.target,
    subject: challenge.game,
    disabled,
    onStep: (delta: 1 | -1) => onCount?.(challenge.id, nextCount(challenge, delta)),
    onSet: (count: number) => onCount?.(challenge.id, count),
  });
}

/**
 * The list of a Winnie's rows, as `ChallengeList` lays it out: one item per Challenge, `--row-gap` apart.
 * @param challenges the Challenges, already in the list's order
 * @param state the Winnie state
 * @param on what the story hears of the toggles and the menus
 * @returns the list
 */
export function challengeList(challenges: readonly FixtureChallenge[], state: WinnieState, on: RowListeners = {}): VNode {
  return h("ul", { class: "flex flex-col gap-(--row-gap)" }, challenges.map(c => h("li", { key: c.id }, [
    challengeRow(c, state, on),
  ])));
}

/**
 * A Challenge of the sample Winnie.
 * @param game its game
 * @returns the fixture
 */
export function sample(game: string): FixtureChallenge {
  const found = SAMPLE_CHALLENGES.find(c => c.game === game);
  if (!found)
    throw new Error(`No sample Challenge "${game}".`);
  return found;
}

/**
 * The row of a game.
 * @param canvasElement the story's canvas
 * @param game the row's game
 * @returns its list item
 */
export function rowOf(canvasElement: HTMLElement, game: string): HTMLElement {
  const item = within(canvasElement).getAllByRole("listitem").find(li => li.querySelector("[data-name]")?.textContent === game);
  expect(item, game).toBeDefined();
  return item!;
}

/**
 * The Mood a row's Face shows.
 * @param row the row
 * @returns the Face's Mood
 */
export const moodOf = (row: HTMLElement) => row.querySelector("[data-face]")?.getAttribute("data-mood");

/**
 * The states a row says to a screen reader now that it draws no pill (#499), on the Workspace and the Shared View: the
 * visually hidden "Pinned" after the game, then "running" or "won" from the Challenge Timer's spoken state. It also
 * checks that no state shows as text: the Pinned word takes no room, and the row holds no pill.
 * @param row the row
 * @returns the words, joined by a comma: e.g. "Pinned, running", "won" or ""
 */
export function spokenStates(row: HTMLElement): string {
  expect(row.querySelector("[data-words]")).toBeNull();
  expect(row.querySelectorAll("[data-mid] [data-state]:not([role=timer])")).toHaveLength(0);
  const pinned = row.querySelector<HTMLElement>("[data-pinned]");
  // Its layout width, not its drawn box: the row's hover pose (lift and tilt, held while its menu is open, #501) turns
  // the 1px box, and a turned box is a hair wider than the room it takes.
  if (pinned)
    expect(pinned.offsetWidth).toBeLessThanOrEqual(1);
  const timer = /, (running|won)$/.exec(row.querySelector("[role=timer]")?.textContent.trim() ?? "")?.[1];
  return [
    pinned?.textContent.trim(),
    timer,
  ].filter(Boolean).join(", ");
}

/**
 * Rests the runner's real mouse on the page's heading. `parkPointer` leaves it in the middle of the body, which here can
 * be the edge of a row: the row lifts away from it on hover (the Showcase lifts by 8px) and comes back under it, and the
 * story never settles.
 * @param canvasElement the story's canvas
 */
export async function pointerOnHeading(canvasElement: HTMLElement) {
  const pointer = await realPointer();
  await pointer?.hover(within(canvasElement).getByRole("heading", { level: 1 }));
}

/**
 * Checks the tape of a row, if it has one (#500): it reads "Pinned" and is hidden from a screen reader, which hears the
 * visually hidden word after the game instead (`spokenStates`), so the pin is said once.
 * @param row the row
 */
export function expectTapeWord(row: HTMLElement) {
  const tape = row.querySelector<HTMLElement>("[data-tape]");
  if (!tape)
    return;
  expect(tape).toHaveTextContent(/^Pinned$/);
  expect(tape).toHaveAttribute("aria-hidden", "true");
}

/**
 * How far a running ring (`[data-ring]`) reaches past the box it surrounds, on each side: the layout's, so the row's
 * hover lift and tilt do not change it.
 * @param ring the ring
 * @returns the gaps at the top, right, bottom and left, in px
 */
export function ringGaps(ring: HTMLElement): [number, number, number, number] {
  const box = ring.offsetParent as HTMLElement;
  return [
    -ring.offsetTop,
    ring.offsetLeft + ring.offsetWidth - box.offsetWidth,
    ring.offsetTop + ring.offsetHeight - box.offsetHeight,
    -ring.offsetLeft,
  ];
}
