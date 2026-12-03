// The Challenge rows of the run's stories (#416): the app's presentational `ChallengeRow` with its slots filled as the
// Workspace fills them, without the store. The Counter is today's pill (`CounterPill`, until #417); the menu's trigger is
// the one `ChallengeOverflowMenu` draws (its menu reads the store, so the stories draw the trigger alone, until #418).
import type { VNode } from "vue";
import type { WinnieState } from "../../shared/utils/mood";
import type { FixtureChallenge } from "./run-fixtures";
import { h } from "vue";
import ChallengeRow from "../../app/components/challenge/challenge-row.vue";
import CounterPill from "../../app/components/counter-pill.vue";
import UiIconButton from "../../app/components/ui/icon-button.vue";

/** What a story hears from a row. */
export interface RowListeners {
  onPlay?: (id: string, next: boolean) => void;
  onWin?: (id: string, next: boolean) => void;
}

/** What a list that reorders its rows gives each of them (`ChallengeRows`' slot, #421). */
export interface RowDrag {
  dragging: boolean;
  grab: (event: PointerEvent) => void;
}

/**
 * One Challenge row as the Workspace draws it.
 * @param challenge the Challenge
 * @param state the Winnie state, which makes every Face Party when Complete
 * @param on what the story hears of the play and Win toggles
 * @param drag the reordering list's part, for a row that can be picked up
 * @returns the row
 */
export function challengeRow(challenge: FixtureChallenge, state: WinnieState, on: RowListeners = {}, drag?: RowDrag): VNode {
  return h(ChallengeRow, {
    challenge,
    winnieState: state,
    dragging: drag?.dragging,
    onGrab: drag?.grab,
    onPlay: (next: boolean) => on.onPlay?.(challenge.id, next),
    onWin: (next: boolean) => on.onWin?.(challenge.id, next),
  }, {
    counter: challenge.target > 0
      ? () => h(CounterPill, {
          class: "flex items-center",
          value: challenge.count,
          target: challenge.target,
          label: challenge.game,
        })
      : undefined,
    menu: () => h(UiIconButton, {
      icon: "more_vert",
      label: `More options for ${challenge.game}`,
      variant: "ghost",
      size: "sm",
    }),
  });
}

/**
 * The list of a Winnie's rows, as `ChallengeList` lays it out: one item per Challenge, `--row-gap` apart.
 * @param challenges the Challenges, already in the list's order
 * @param state the Winnie state
 * @param on what the story hears of the toggles
 * @returns the list
 */
export function challengeList(challenges: readonly FixtureChallenge[], state: WinnieState, on: RowListeners = {}): VNode {
  return h("ul", { class: "flex flex-col gap-(--row-gap)" }, challenges.map(c => h("li", { key: c.id }, [
    challengeRow(c, state, on),
  ])));
}
