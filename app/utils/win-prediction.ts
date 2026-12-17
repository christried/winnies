import type { GameMode } from "../../shared/constants";
import type { CountedChallenge } from "../../shared/utils/counter";
import type { GauntletLives, ResettingChallenge } from "../../shared/utils/gauntlet";
import type { LossStep } from "../../shared/utils/losses";
import type { WinnableChallenge } from "../../shared/utils/win";
import type { Winner, WinnersWinnie } from "./players";
import { retargetedChallenge } from "../../shared/utils/counter";
import { isGauntlet, isResetLoss, playedRun, resetChallenge, resetWinnie } from "../../shared/utils/gauntlet";
import { lossRefusal } from "../../shared/utils/losses";
import { stoppedTimer, unwonChallenge, wonChallenge } from "../../shared/utils/win";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";
import { predictResetPlayers, predictWinners } from "./players";

// What the Workspace shows of a Won, an un-win (#521), a Pin, a Reset timer, a Remove counter (#522), a Delete Challenge
// (#524), a Loss (#619) or a Gauntlet's Reset (#735) before the server answered, by the rules the server applies (`shared/utils/win.ts`, `shared/utils/counter.ts`).
// Each makes its change in place and reads nothing but the Winnie, so the optimistic write can make it again
// (`optimistic-write.ts`). Explicit imports only, so a node test and a component test run it.

/**
 * Writes what a play writes on the Winnie (`playedRun`), in place, as the server does on a Challenge Timer start, a Won,
 * a Counter change or a Loss (#739): a Gauntlet's Run is played, and In order its order is locked from then on until the
 * Reset.
 * @param winnie the Winnie that is shown
 * @param winnie.gameMode its Game Mode
 * @param winnie.runPlayed whether its Run has been played
 */
export function predictPlayed(winnie: { gameMode: GameMode; runPlayed: boolean }): void {
  Object.assign(winnie, playedRun(winnie));
}

/** What a Won, an un-win or a delete reads and changes of a Winnie. */
export interface PredictedWinnie {
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  challenges: (WinnableChallenge & { id: string; runningSince: string | null; resumeOnStart: boolean })[];
}

/** What a Won or an un-win reads and changes of a Winnie: its timers and Challenges, and its team and Winners (#799). */
export type WinPredictedWinnie = PredictedWinnie & WinnersWinnie;

/**
 * Makes a Won or an un-win on a Winnie, in place, as the server will: a Won stops its Challenge's timer, records its
 * Winners and sends its Players back to the Bench (#683, #799), and a Won that makes every Challenge Won stops every
 * timer. An un-win puts a Counter at its Target one below, restarts nothing, puts its Winners back where the rules let
 * them and forgets them (#856).
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge to win or un-win
 * @param won whether it is to be Won
 * @param now the moment of the press, by the server's clock
 */
export function predictWin(winnie: WinPredictedWinnie, challengeId: string, won: boolean, now: number): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (!challenge)
    return;
  predictWinners(winnie, challengeId, won);

  if (!won) {
    Object.assign(challenge, unwonChallenge(challenge));
    return;
  }

  Object.assign(challenge, wonChallenge(challenge, now));
  stopIfComplete(winnie, now);
}

/**
 * Stops every timer of a Winnie that is Complete, as the server does when a write completes it.
 * @param winnie the Winnie that is shown, after the change
 * @param now the moment of the change, by the server's clock
 */
function stopIfComplete(winnie: PredictedWinnie, now: number): void {
  if (!isWinnieComplete(winnie.challenges))
    return;

  for (const other of winnie.challenges)
    Object.assign(other, stoppedTimer(other, now));
  const total = stoppedTimer({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, now);
  winnie.totalAccumulatedSeconds = total.accumulatedSeconds;
  winnie.totalRunningSince = total.runningSince;
}

/**
 * Deletes a Challenge from a Winnie, in place, as the server will (#524): its timer and Counter go with it, and a delete
 * that leaves every other Challenge Won stops every timer.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge to delete
 * @param now the moment of the confirm, by the server's clock
 */
export function predictDelete(winnie: PredictedWinnie, challengeId: string, now: number): void {
  const index = winnie.challenges.findIndex(c => c.id === challengeId);
  if (index === -1)
    return;

  winnie.challenges.splice(index, 1);
  stopIfComplete(winnie, now);
}

/**
 * Pins or unpins a Challenge, in place (#522): its Group changes, its place inside the Group does not.
 * @param winnie the Winnie that is shown
 * @param winnie.challenges its Challenges
 * @param challengeId the Challenge to pin or unpin
 * @param pinned whether it is to be Pinned
 */
export function predictPin(winnie: { challenges: { id: string; pinned: boolean }[] }, challengeId: string, pinned: boolean): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (challenge)
    challenge.pinned = pinned;
}

/**
 * Stops a Challenge Timer and sets it back to the start of the Run, in place (#522): the Challenge reads as never started
 * in it. A Standard Winnie's Run begins at zero; a Gauntlet's earlier Runs keep their time (spec #698).
 * @param winnie the Winnie that is shown
 * @param winnie.challenges its Challenges
 * @param challengeId the Challenge whose timer is reset
 */
export function predictTimerReset(
  winnie: { challenges: { id: string; accumulatedSeconds: number; runningSince: string | null; runStartSeconds: number }[] },
  challengeId: string,
): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (!challenge)
    return;
  challenge.accumulatedSeconds = challenge.runStartSeconds;
  challenge.runningSince = null;
}

/**
 * Takes a Challenge's Counter away, in place, as the server will (#522): a Won Challenge is Open again.
 * @param winnie the Winnie that is shown
 * @param winnie.challenges its Challenges
 * @param challengeId the Challenge whose Counter goes
 */
export function predictCounterRemoved(winnie: { challenges: (CountedChallenge & { id: string })[] }, challengeId: string): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (challenge)
    Object.assign(challenge, retargetedChallenge(challenge, 0));
}

/**
 * Records a Loss on a Challenge or takes one back, in place, as the server will (#619): only where the Loss rule lets it.
 * In a Gauntlet (spec #698) the Loss counts in the Run too. The Loss that would take the last Life is the Reset, which
 * the Owner confirms first (`predictReset`): unconfirmed, the server refuses it, and it changes nothing.
 * @param winnie the Winnie that is shown
 * @param winnie.trackLosses whether it tracks Losses
 * @param winnie.challenges its Challenges
 * @param challengeId the Challenge whose Losses change
 * @param step 1 records a Loss, −1 undoes one
 */
export function predictLoss(
  winnie: GauntletLives & { trackLosses: boolean; challenges: { id: string; status: string; losses: number; runLosses: number }[] },
  challengeId: string,
  step: LossStep,
): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (!challenge || lossRefusal(winnie, challenge, step))
    return;
  if (step > 0 && isResetLoss(winnie, winnie.challenges, challengeId))
    return;
  challenge.losses += step;
  if (isGauntlet(winnie))
    challenge.runLosses += step;
}

/** What the Reset reads and changes of a Gauntlet. */
export interface ResetPredictedWinnie extends GauntletLives {
  trackLosses: boolean;
  runNumber: number;
  runStartSeconds: number;
  runPlayed: boolean;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  /** Each Won Challenge's Winners (#799); absent is none */
  winners?: Winner[];
  challenges: (ResettingChallenge & {
    id: string;
    runningSince: string | null;
    losses: number;
    runLosses: number;
    resumeOnStart: boolean;
    runStartSeconds: number;
  })[];
}

/**
 * Makes the Reset on a Gauntlet, in place, as the server will (#735): the confirmed Loss that takes the last Life is
 * counted, every Challenge is Open with its Counter at zero, its timer paused with nothing to resume and its Run begun
 * at its time now, and the next Run begins at the Total Timer's time, which runs on. Made again on a Gauntlet past that
 * Run, or on a Loss that is no Reset (Lives given back meanwhile), it changes nothing: the server refuses such a
 * confirmation.
 * @param winnie the Gauntlet that is shown
 * @param challengeId the Challenge whose Loss takes the last Life
 * @param run the Run the Owner confirmed to end
 * @param now the moment of the confirm, by the server's clock
 */
export function predictReset(winnie: ResetPredictedWinnie, challengeId: string, run: number, now: number): void {
  const lost = winnie.challenges.find(c => c.id === challengeId);
  if (!lost || winnie.runNumber !== run || lossRefusal(winnie, lost, 1) || !isResetLoss(winnie, winnie.challenges, challengeId))
    return;
  lost.losses += 1;
  for (const challenge of winnie.challenges)
    Object.assign(challenge, resetChallenge(challenge, now));
  Object.assign(winnie, resetWinnie(winnie, now));
  // Every Challenge is Open again: who won them is forgotten (#799), and nobody is put back (#856)
  predictResetPlayers(winnie);
}
