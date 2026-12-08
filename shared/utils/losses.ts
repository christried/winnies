import type { ApiErrorCode } from "./api-error";
import { MAX_LOSSES } from "../constants";

// The Loss rule (#619, spec #603): a Challenge's Losses go up by one press at a time and back down only by the toast's
// Undo, between 0 and `MAX_LOSSES`, only while its Winnie tracks Losses and only while it is not Won. The server refuses
// by it, and the Workspace predicts by it.

/** Which way a Loss goes: recorded (+1) or undone (−1). */
export type LossStep = 1 | -1;

/** Why a Loss is refused. */
export type LossRefusal = Extract<ApiErrorCode, "losses-not-tracked" | "losses-locked" | "losses-at-most" | "no-loss-to-undo">;

/**
 * Whether a Loss may be recorded or undone on a Challenge, and why not.
 * @param winnie the Challenge's Winnie
 * @param winnie.trackLosses whether Track losses is on
 * @param challenge the Challenge a Loss is for
 * @param challenge.status its status: a Won one's Losses are locked
 * @param challenge.losses its Losses
 * @param step 1 records a Loss, −1 undoes one
 * @returns null when it may, else the refusal: not tracking first, then Won, then the bound
 */
export function lossRefusal(
  winnie: { trackLosses: boolean },
  challenge: { status: string; losses: number },
  step: LossStep,
): LossRefusal | null {
  if (!winnie.trackLosses)
    return "losses-not-tracked";
  if (challenge.status === "won")
    return "losses-locked";
  if (step > 0 && challenge.losses >= MAX_LOSSES)
    return "losses-at-most";
  if (step < 0 && challenge.losses <= 0)
    return "no-loss-to-undo";
  return null;
}
