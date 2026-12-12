import type { RowHighlight } from "./change-highlight";
import type { Snapshot } from "./snapshot-comparison";
import type { Translate } from "./translate";
import { rowHighlights } from "./change-highlight";
import { compareSnapshots } from "./snapshot-comparison";

// A change that reaches the live Workspace from another device (#671, spec #165 stories 59–67): the Shared View's
// snapshot comparison (`compareSnapshots`) between what the Workspace shows and a poll's answer. This device's own
// changes are already in what it shows, so they compare equal and are no change. No Nuxt and no browser in it.

/** What another device changed on the open Winnie, as the Workspace plays it. */
export interface ElsewhereChange {
  /** The rows that get the gold ring, each with its chip or none, in Workspace order (`rowHighlights`) */
  rows: RowHighlight[];
  /** The Challenges that became Won: each plays the Workspace's Won moment */
  wons: string[];
  /**
   * The summary gets its highlight, the ring alone: the progress (Won of all) changed, or the Winnie was given up or
   * picked up again (#722), which the live region already says
   */
  summary: boolean;
  /** The Winnie became Complete for the first time: its celebration plays */
  firstCompletion: boolean;
  /** The Winnie was given up: its moment plays (C06, spec #763) */
  givenUp: boolean;
}

/** A Winnie as the Workspace shows it: a snapshot, and when it was given up, if it was (#722). */
export type ShownWinnie = Snapshot & { givenUpAt?: string | Date | null };

/**
 * Counts what the progress shows.
 * @param winnie a Winnie
 * @returns its Won Challenges and all of them
 */
function progressOf(winnie: Snapshot): { won: number; total: number } {
  return {
    won: winnie.challenges.filter(c => c.status === "won").length,
    total: winnie.challenges.length,
  };
}

/**
 * What another device changed, between what the Workspace shows and a poll's answer about the same Winnie. A rename, a
 * reorder and a pin are no highlight; they show as the answer brings them.
 * @param shown the open Winnie as the Workspace shows it
 * @param answer the same Winnie as the poll answered it
 * @returns the change, or null when there is nothing to highlight or celebrate
 */
export function changeElsewhere(shown: ShownWinnie, answer: ShownWinnie): ElsewhereChange | null {
  const comparison = compareSnapshots(shown, answer);
  const before = progressOf(shown);
  const after = progressOf(answer);
  const givenUp = (winnie: ShownWinnie) => (winnie.givenUpAt ?? null) !== null;
  const change: ElsewhereChange = {
    rows: rowHighlights(comparison),
    wons: comparison.wons,
    summary: before.won !== after.won || before.total !== after.total || givenUp(shown) !== givenUp(answer),
    firstCompletion: comparison.firstCompletion,
    givenUp: !givenUp(shown) && givenUp(answer),
  };
  return change.rows.length || change.summary || change.firstCompletion
    ? change
    : null;
}

/**
 * What the Workspace's live region says about a change from another device (F13, D57): the topmost changed row's game,
 * with its count of its Target for a Counter step, else the Winnie's Won Challenges of all of them.
 * @param t the Owner's translate function
 * @param change what another device changed (`changeElsewhere`)
 * @param answer the Winnie as the poll answered it
 * @returns "Changed on another device: {game}, {from} of {to}.", or null when no row changed
 */
export function elsewhereSentence(t: Translate, change: ElsewhereChange, answer: Snapshot): string | null {
  const first = change.rows[0];
  const challenge = first && answer.challenges.find(c => c.id === first.id);
  if (!first || !challenge)
    return null;

  const { won, total } = progressOf(answer);
  const counted = first.chip?.kind === "count";
  return t("workspace.live.elsewhere", {
    game: challenge.game,
    from: counted
      ? challenge.count
      : won,
    to: counted
      ? challenge.target
      : total,
  });
}
