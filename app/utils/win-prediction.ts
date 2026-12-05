import type { WinnableChallenge } from "../../shared/utils/win";
import { stoppedTimer, unwonChallenge, wonChallenge } from "../../shared/utils/win";
import { isWinnieComplete } from "../../shared/utils/winnie-completion";

// What the Workspace shows of a Won or an un-win before the server answered (#521), by the rules the server applies
// (`shared/utils/win.ts`). Explicit imports only, so a node test and a story run it.

/** What a Won or an un-win reads and changes of a Winnie. */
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
  if (!isWinnieComplete(winnie.challenges))
    return;

  for (const other of winnie.challenges)
    Object.assign(other, stoppedTimer(other, now));
  const total = stoppedTimer({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, now);
  winnie.totalAccumulatedSeconds = total.accumulatedSeconds;
  winnie.totalRunningSince = total.runningSince;
}
