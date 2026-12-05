import type { WinnableChallenge } from "../../shared/utils/win";
import { stoppedTimer, unwonChallenge, wonChallenge } from "../../shared/utils/win";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";

// What the Workspace shows of a Won, an un-win (#521) or a Delete Challenge (#524) before the server answered, by the rules
// the server applies (`shared/utils/win.ts`). Explicit imports only, so a node test and a story run it.

/** What a Won, an un-win or a delete reads and changes of a Winnie. */
export interface PredictedWinnie {
  totalAccumulatedSeconds: number;
  totalRunningSince: string | null;
  challenges: (WinnableChallenge & { id: string; runningSince: string | null; resumeOnStart: boolean })[];
}

/**
 * Makes a Won or an un-win on a Winnie, in place, as the server will: a Won stops its Challenge's timer, and a Won that
 * makes every Challenge Won stops every timer. An un-win puts a Counter at its Target one below and restarts nothing.
 * @param winnie the Winnie that is shown
 * @param challengeId the Challenge to win or un-win
 * @param won whether it is to be Won
 * @param now the moment of the press, by the server's clock
 */
export function predictWin(winnie: PredictedWinnie, challengeId: string, won: boolean, now: number): void {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  if (!challenge)
    return;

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
