import type { GauntletLives, LivesFloor, LivesRefusal, RunChallenge, SwitchingWinnie } from "../../shared/utils/gauntlet";
import type { Translate } from "./translate";
import { DEFAULT_LIVES } from "../../shared/constants";
import { livesLeft } from "../../shared/utils/gauntlet";
import { fieldErrorMessage } from "./api-error";

// A Gauntlet's Lives as the Workspace draws and words them (spec #698, frames 25a–25c): the shields, the Lives field's
// refusal and the Loss's toast and announcements. Pure, so a node test runs it in both languages.

/** A Challenge as a Gauntlet's Lives read it, with its game for the floor's message. */
export interface RunChallengeGame extends RunChallenge {
  /** Its game, as the Owner typed it */
  game: string;
}

/** What the card of a Gauntlet shows under its name (`WinnieGauntletLine`). */
export interface GauntletLine {
  /** The current Run's number, from 1 */
  runNumber: number;
  /** The Lives of a Run */
  lives: number;
  /** Each Challenge has the Lives on its own: no pool on the card */
  livesPerChallenge: boolean;
  /** The pool's Lives not yet lost in the Run */
  left: number;
}

/**
 * What the card of a Gauntlet shows under its name, by the Gauntlet rule: its Run, its Lives and the pool's Lives left.
 * The Workspace's card and the Shared View's summary both draw it.
 * @param winnie the Gauntlet: its Lives, Shared or Per Challenge, its current Run and its Challenges
 * @returns the Run, the Lives and the pool's Lives left, as `WinnieGauntletLine` draws them
 */
export function gauntletLine(winnie: GauntletLives & { runNumber: number; challenges: readonly RunChallenge[] }): GauntletLine {
  return {
    runNumber: winnie.runNumber,
    lives: winnie.lives,
    livesPerChallenge: winnie.livesPerChallenge,
    left: livesLeft(winnie, winnie.challenges),
  };
}

/** How one shield is drawn: a Life left, a Life lost, or the last Life left. */
export type ShieldState = "full" | "lost" | "last";

/** The most shields drawn one per Life: above it one shield stands for the pool and the number carries it. */
export const MAX_SHIELDS = 10;

/** The most shields a row's Lives pill draws one per Life (frame 25d): above it one shield and the number. */
export const MAX_PILL_SHIELDS = 5;

/**
 * The shields of a pool of Lives: one per Life up to 10 (a row's pill: 5), the Lives left first, the lost ones after
 * them, the only one left drawn as the last Life; above that many Lives one shield for all.
 * @param lives the Lives of a Run
 * @param left the Lives not yet lost
 * @param max the most shields drawn one per Life
 * @returns each shield's state, in order
 */
export function shieldsOf(lives: number, left: number, max = MAX_SHIELDS): ShieldState[] {
  const lit = (index: number): ShieldState => index >= left
    ? "lost"
    : left === 1
      ? "last"
      : "full";
  return lives > max
    ? [
        lit(0),
      ]
    : Array.from({ length: lives }, (_, index) => lit(index));
}

/**
 * What the Lives field says of Lives it refuses (frame 25b): the range, or the floor with the Losses that set it.
 * @param refusal the refusal, from `livesRefusal`
 * @param floor the floor now, Per Challenge with the Challenge it comes from
 * @param t the reader's translate function
 * @returns the message under the field
 */
export function livesFieldMessage(refusal: LivesRefusal, floor: LivesFloor<RunChallengeGame>, t: Translate): string {
  if (refusal === "lives-below-floor" && floor.challenge) {
    return t("errors.fields.livesBelowFloorPerChallenge", {
      min: floor.min,
      lost: floor.lost,
      challenge: floor.challenge.game,
    });
  }
  return refusal === "lives-below-floor"
    ? fieldErrorMessage(refusal, t, { min: floor.min, lost: floor.lost })
    : fieldErrorMessage(refusal, t);
}

/** A Winnie as the Loss's sentences read it. */
interface LossWinnie extends GauntletLives {
  challenges: readonly { id: string; game: string; losses: number; runLosses: number }[];
}

/**
 * What a Loss says, of the Winnie as it stands: the toast after a recorded Loss, its announcement, and the announcement
 * of its Undo. A Standard Winnie's say the Challenge's Losses, as before; a Gauntlet's the Lives left (frame 25c), of the
 * pool or, Per Challenge, of the Challenge.
 * @param winnie its Game Mode, Lives and Challenges, with the Loss or its Undo made
 * @param challengeId which Challenge was lost
 * @param t the reader's translate function
 * @returns the three sentences
 */
export function lossSentences(winnie: LossWinnie, challengeId: string, t: Translate) {
  const challenge = winnie.challenges.find(c => c.id === challengeId);
  const game = challenge?.game ?? "";
  if (winnie.gameMode !== "gauntlet") {
    const count = challenge?.losses ?? 0;
    return {
      recorded: t("workspace.losses.recorded", { game, count }, count),
      announced: t("workspace.live.lossRecorded", { game, count }),
      undone: t("workspace.live.lossUndone", { game, count }),
    };
  }
  const values = {
    game,
    left: livesLeft(winnie, winnie.challenges, challengeId),
    lives: winnie.lives,
  };
  return {
    recorded: t("workspace.losses.gauntletRecorded", values, winnie.lives),
    announced: t("workspace.live.gauntletLossRecorded", values, winnie.lives),
    undone: t("workspace.live.gauntletLossUndone", values, winnie.lives),
  };
}

/**
 * What switching a Gauntlet to Standard drops, as the dialog before it lists it (frame 25b), with this Winnie's
 * numbers: Lives that are not the default and Per Challenge, and the ended Runs. Empty when it drops nothing
 * (`switchDrops`).
 * @param winnie the Gauntlet as it stands
 * @param t the reader's translate function
 * @returns one line per thing that goes
 */
export function switchGoes(winnie: SwitchingWinnie, t: Translate): string[] {
  const goes: string[] = [];
  if (winnie.livesPerChallenge)
    goes.push(t("workspace.winnieSettings.switchToStandard.livesPerChallenge", { lives: winnie.lives }, winnie.lives));
  else if (winnie.lives !== DEFAULT_LIVES)
    goes.push(t("workspace.winnieSettings.switchToStandard.lives", { lives: winnie.lives }, winnie.lives));
  if (winnie.inOrder)
    goes.push(t("workspace.winnieSettings.switchToStandard.inOrder"));
  const ended = winnie.runNumber - 1;
  if (ended > 0)
    goes.push(t("workspace.winnieSettings.switchToStandard.runs", { count: ended }, ended));
  return goes;
}
