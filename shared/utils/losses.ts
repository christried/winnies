import type { GameMode } from "../constants";
import type { ApiErrorCode } from "./api-error";
import { MAX_LOSSES } from "../constants";
import { lossesTracked } from "./gauntlet";

// The Loss rule (#619, spec #603): a Challenge's Losses go up by one press at a time and back down only by the toast's
// Undo, between 0 and `MAX_LOSSES`, only while its Winnie tracks Losses and only while it is not Won. A Gauntlet always
// tracks them (spec #698, `lossesTracked`), and its Undo takes back only a Loss of the current Run, so none after a Reset
// (#735). A Gauntlet's total Losses grow across Runs and have no bound: its Lives bound each Run. The server refuses by
// it, and the Workspace predicts by it.

/** Which way a Loss goes: recorded (+1) or undone (−1). */
export type LossStep = 1 | -1;

/** Why a Loss is refused. */
export type LossRefusal = Extract<ApiErrorCode, "losses-not-tracked" | "losses-locked" | "losses-at-most" | "no-loss-to-undo">;

/**
 * Whether a Loss may be recorded or undone on a Challenge, and why not.
 * @param winnie the Challenge's Winnie
 * @param winnie.gameMode its Game Mode: a Gauntlet always tracks Losses
 * @param winnie.trackLosses whether Track losses is on
 * @param challenge the Challenge a Loss is for
 * @param challenge.status its status: a Won one's Losses are locked
 * @param challenge.losses its Losses in total
 * @param challenge.runLosses its Losses in the current Run, which a Gauntlet's Undo reads
 * @param step 1 records a Loss, −1 undoes one
 * @returns null when it may, else the refusal: not tracking first, then Won, then the bound (a Standard Winnie's only)
 */
export function lossRefusal(
  winnie: { gameMode: GameMode; trackLosses: boolean },
  challenge: { status: string; losses: number; runLosses: number },
  step: LossStep,
): LossRefusal | null {
  if (!lossesTracked(winnie))
    return "losses-not-tracked";
  if (challenge.status === "won")
    return "losses-locked";
  const gauntlet = winnie.gameMode === "gauntlet";
  if (step > 0 && !gauntlet && challenge.losses >= MAX_LOSSES)
    return "losses-at-most";
  const undoable = gauntlet
    ? challenge.runLosses
    : challenge.losses;
  if (step < 0 && undoable <= 0)
    return "no-loss-to-undo";
  return null;
}
