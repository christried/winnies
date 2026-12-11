import type { PlayedBy, ResetPostFacts } from "../../shared/utils/discord-posts";
import { elapsedSeconds } from "../../shared/utils/timer";

// The preview of the Reset post in the Discord notifications (spec #698, #738, frame 25j): this Winnie's numbers as if
// the Reset happened now, for the post's own words (`discordResetPost`). The Challenge that takes the last Life is the
// one running, else the topmost Open one; a Winnie with no Open Challenge has none to preview. Pure, so a node test
// reads it.

/** A Challenge as the preview reads it. */
export interface PreviewChallenge {
  id: string;
  game: string;
  spec: string;
  status: "todo" | "active" | "won";
  runningSince: string | Date | null;
  allPlayers: boolean;
}

/** The Winnie as the preview reads it, as the Workspace holds it. */
export interface PreviewWinnie {
  name: string;
  runNumber: number;
  runStartSeconds: number;
  totalAccumulatedSeconds: number;
  totalRunningSince: string | Date | null;
  playersOn: boolean;
  players: readonly { id: string; name: string }[];
  /** Who plays what, in the order they were put on. */
  assignments: readonly { challengeId: string; playerId: string }[];
  /** Its Challenges in their order. */
  challenges: readonly PreviewChallenge[];
}

/**
 * What the Reset post would name if the Run ended now.
 * @param winnie the Gauntlet as it stands
 * @param now the surface's clock, in milliseconds
 * @param link the Winnie's Share Link
 * @returns the post's facts, or null when no Open Challenge could take the last Life
 */
export function resetPreviewFacts(winnie: PreviewWinnie, now: number, link: string): ResetPostFacts | null {
  const open = winnie.challenges.filter(each => each.status !== "won");
  const lost = open.find(each => each.runningSince !== null) ?? open[0];
  if (!lost)
    return null;

  const totalSeconds = elapsedSeconds({ accumulatedSeconds: winnie.totalAccumulatedSeconds, runningSince: winnie.totalRunningSince }, now);
  return {
    game: lost.game,
    condition: lost.spec,
    winnie: winnie.name,
    run: winnie.runNumber,
    runSeconds: Math.max(totalSeconds - winnie.runStartSeconds, 0),
    wonInRun: winnie.challenges.length - open.length,
    total: winnie.challenges.length,
    totalSeconds,
    totalRunning: winnie.totalRunningSince !== null,
    link,
    playedBy: playedBy(winnie, lost),
  };
}

/**
 * Who plays the Challenge, as the post names them: nobody while Players is off.
 * @param winnie the Gauntlet, with its Players and who plays what
 * @param lost the Challenge that takes the last Life
 * @returns the names in the order they were put on, or "all"
 */
function playedBy(winnie: PreviewWinnie, lost: PreviewChallenge): PlayedBy {
  if (!winnie.playersOn)
    return [];
  if (lost.allPlayers)
    return "all";
  return winnie.assignments
    .filter(each => each.challengeId === lost.id)
    .flatMap(each => winnie.players.find(player => player.id === each.playerId)?.name ?? []);
}
